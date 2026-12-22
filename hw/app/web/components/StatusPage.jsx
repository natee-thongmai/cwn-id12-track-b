// B06 · plain Thai message page (404 / 500 / 403 fallback) that still carries the build-stamp.
import Head from 'next/head';
import BuildStamp from './BuildStamp';

const CSS = `
body{margin:0;font-family:"Sarabun","Noto Sans Thai",Tahoma,system-ui,sans-serif;background:#f5f7f4;color:#1f2a24}
.page{min-height:100vh;display:flex;flex-direction:column}
.main{flex:1;padding:48px 20px;text-align:center}
.main img{border-radius:12px;background:#fff}
.stamp{padding:8px 20px;background:#e4ebe5;color:#34433a;font-family:ui-monospace,Consolas,monospace;font-size:.8rem;text-align:center}
`;

export default function StatusPage({ title, message }) {
  return (
    <>
      <Head><title>{`${title} · ReceiptRush`}</title></Head>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="page">
        <main className="main">
          <img src="/receiptrush-logo.png" alt="ReceiptRush" width="72" height="72" />
          <h1>{message}</h1>
          <p><a href="/">กลับหน้าแรก</a> · <a href="/login">เข้าสู่ระบบ</a></p>
        </main>
        <BuildStamp />
      </div>
    </>
  );
}
