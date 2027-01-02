const { chromium } = require('playwright'); const http=require('http'); const fs=require('fs'); const path=require('path');
const root=__dirname; const types={'.html':'text/html','.js':'text/javascript','.png':'image/png','.mjs':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d);});}).listen(+process.env.PORT||8765);
(async()=>{
 const [mode,a,b,step,outDir]=process.argv.slice(2); // mode: test times | frames start end
 const br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await br.newPage({viewport:{width:1080,height:1920}});
 p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text())}); p.on('pageerror',e=>console.log('PAGEERR',e.message));
 await p.goto(`http://localhost:${process.env.PORT||8765}/scene.html`); await p.waitForFunction('window.ready===true',{timeout:120000});
 fs.mkdirSync(outDir,{recursive:true});
 if(mode==='test'){ for(const t of a.split(',').map(Number)){const s=Date.now();await p.evaluate(t=>renderAt(t),t);await p.screenshot({path:`${outDir}/t${t.toFixed(2)}.jpg`,type:'jpeg',quality:85});console.log(t,Date.now()-s,'ms');} }
 else { const f0=+a,f1=+b; for(let f=f0;f<f1;f++){await p.evaluate(t=>renderAt(t),f/24);await p.screenshot({path:`${outDir}/f${String(f).padStart(5,'0')}.jpg`,type:'jpeg',quality:92}); if(f%48==0)console.log('frame',f);} }
 await br.close(); srv.close();
})();
