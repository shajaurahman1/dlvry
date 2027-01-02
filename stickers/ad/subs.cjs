const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const S=JSON.parse(fs.readFileSync('subs.json'));const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:300}});
fs.mkdirSync('subs',{recursive:true});
for(let i=0;i<S.length;i++){await p.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@600&display=swap" rel="stylesheet"></head><body style="margin:0;background:transparent;width:1080px;height:300px;display:flex;align-items:center;justify-content:center"><div style="max-width:900px;text-align:center;font:600 46px/1.5 'Noto Sans Malayalam';color:#fff;background:rgba(10,8,8,.62);padding:10px 28px;border-radius:22px;text-shadow:0 1px 3px rgba(0,0,0,.9)">${S[i][2]}</div></body></html>`);
await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);await p.screenshot({path:`subs/s${i}.png`,omitBackground:true});}
await b.close();})();
