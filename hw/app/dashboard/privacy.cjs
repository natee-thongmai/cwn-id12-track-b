'use strict';
// Hide sensitive fields before every screenshot; the mutation observer protects late-rendered UI.
async function protect(page, nonce = '') {
  await page.addStyleTag({content:`[data-private], [data-sensitive], input, textarea, [class*="email" i], [class*="balance" i], [class*="api-key" i], [class*="apikey" i], [class*="secret" i], [class*="token" i] { filter: blur(12px) !important; }`});
  await page.evaluate((nonce) => {
    const redact = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
      for(const node of nodes){const p=node.parentElement; if(!p || p.closest('[data-redacted]') || p.closest('script,style')) continue;
        const t=node.nodeValue || '';
        if(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(t) || /\b(api[ _-]?key|secret|token|balance|credit|ยอดเงิน|อีเมล)\b/i.test(t)) {
          const span=document.createElement('span');span.dataset.redacted='1';span.style.filter='blur(12px)';node.replaceWith(span);span.append(node);
          // Values may be adjacent siblings or in a neighboring table cell.
          if(p.parentElement && /balance|credit|api[ _-]?key|secret|token|ยอดเงิน/i.test(t)) p.parentElement.style.filter='blur(12px)';
        }
      }
    }; redact(); if(!window.__privacyObserver){window.__privacyObserver=new MutationObserver(redact);window.__privacyObserver.observe(document.body,{childList:true,subtree:true,characterData:true});}
  }, nonce);
}
async function stamp(page, nonce){await page.evaluate(n=>{let e=document.getElementById('__stamp');if(!e){e=document.createElement('div');e.id='__stamp';Object.assign(e.style,{position:'fixed',right:'0',top:'0',zIndex:'2147483647',background:'#000',color:'#fff',padding:'8px',font:'16px monospace'});document.body.append(e)}; const update=()=>e.textContent='UTC '+new Date().toISOString().slice(0,19)+'Z · nonce '+n;update();setInterval(update,1000)},nonce)}
module.exports={protect,stamp};
