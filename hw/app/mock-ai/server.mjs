import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {mockHttpStatus,mockText,mockTokens} from './mock-rules.mjs';
const port=Number(process.env.MOCK_PORT||8001), delay=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms)));
const err=(res,status,message)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify({error:{message,type:'mock_error',code:status}}));};
http.createServer(async(req,res)=>{try{
  if(req.url==='/health'&&req.method==='GET'){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({status:'ok',model:'mock',port}));}
  if(req.url==='/v1/models'&&req.method==='GET'){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({object:'list',data:['baseline','trained'].map(id=>({id,object:'model'}))}));}
  if(process.env.AI_API_KEY&&req.headers.authorization!==`Bearer ${process.env.AI_API_KEY}`)return err(res,401,'unauthorized');
  if(req.url!=='/v1/chat/completions'||req.method!=='POST')return err(res,404,'not found');
  let data='';for await(const chunk of req){data+=chunk;if(data.length>33554432)return err(res,413,'request too large');}
  let body;try{body=JSON.parse(data)}catch{return err(res,400,'invalid JSON')}
  if(!['baseline','trained'].includes(body.model))return err(res,404,'unknown model');
  let name=req.headers['x-item-name']||'';try{name=decodeURIComponent(name)}catch{};
  await delay(Number(process.env.MOCK_DELAY_MS||0));
  if(mockHttpStatus(name,Number.parseInt(req.headers['x-attempt'],10)||1)!==200)return err(res,500,'mock failure');
  const normal=mockText(name),lower=name.toLowerCase(),trunc=lower.includes('mocktrunc');
  const text=lower.includes('mockbadjson')?`MOCK NOT JSON ${name}`:trunc?normal.slice(0,Math.floor(normal.length/2)):normal;
  const tokens=mockTokens(text), completion_tokens=trunc?512:tokens.length, usage={prompt_tokens:1000,completion_tokens,total_tokens:1000+completion_tokens};
  const id=`chatcmpl-${randomUUID().replaceAll('-','')}`, created=Math.floor(Date.now()/1000),model=body.model,finish_reason=trunc?'length':'stop';
  if(!body.stream){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({id,object:'chat.completion',created,model,choices:[{index:0,message:{role:'assistant',content:text},logprobs:{content:tokens},finish_reason}],usage}));}
  res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache','connection':'keep-alive'});
  const send=choice=>res.write(`data: ${JSON.stringify({id,object:'chat.completion.chunk',created,model,choices:[choice]})}\n\n`);
  send({index:0,delta:{role:'assistant',content:''},logprobs:null,finish_reason:null});
  for(const token of tokens){if(res.destroyed)return;send({index:0,delta:{content:token.token},logprobs:{content:[token]},finish_reason:null});if(Number(process.env.MOCK_TOKEN_MS)>0)await delay(Number(process.env.MOCK_TOKEN_MS));}
  send({index:0,delta:{content:''},logprobs:null,finish_reason,stop_reason:null});
  if(body.stream_options?.include_usage)res.write(`data: ${JSON.stringify({id,object:'chat.completion.chunk',created,model,choices:[],usage})}\n\n`);
  res.end('data: [DONE]\n\n');
}catch(e){if(!res.headersSent)err(res,500,'internal error');else res.end();}}).listen(port,'0.0.0.0');
