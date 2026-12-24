import {readFileSync as read,writeFileSync as write} from 'node:fs';
const src=n=>read('public/'+n,'utf8');
const img=n=>'data:image/svg+xml;base64,'+read('public/'+n).toString('base64');
function demo(){
  const demoDb={}, identities=[rnd(32),rnd(32),rnd(32)];
  let active=0;
  const choose=document.getElementById('demo-user');
  choose.onchange=()=>{
    active=Number(choose.value);key=identities[active];modal.close();
    history.replaceState(null,'',location.pathname);pane=0;filter=0;load();
  };
  async function api(action,d={}){
    const r=demoDb[d.code],me=r?.members.find(x=>x.id===key);
    const fail=s=>{throw Error(s)};
    const summary=r=>({code:r.code,title:r.title,kind:r.kind,closed:r.closed,count:r.members.length,owner:r.members[0].id===key,total:split(r).sum,joined:r.members.some(m=>m.id===key)});
    const name=(d.name||'').trim();
    if(action==='list')return {rooms:Object.values(demoDb).reverse().map(summary).filter(r=>r.joined)};
    if(action==='create'){
      if(!name||!d.title.trim())fail('請填寫主題和暱稱。');
      const code=Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x%32]).join("");
      demoDb[code]={code,title:d.title,kind:d.kind,members:[{id:key,name}],entries:[],closed:null};
      return {code};
    }
    if(!r||!Object.hasOwn(demoDb,d.code))fail('試用版只能加入本頁已建立的主題。');
    if(action==='lookup')return summary(r);
    if(action==='read'&&me)return {...r,members:r.members.map(x=>({...x,me:x.id===key}))};
    if(r.closed)fail('已結算。');
    if(action==='join'){
      if(!name||r.members.some(x=>x.name===name))fail('請輸入不重複的暱稱。');
      if(!me)r.members.push({id:key,name});
      return {code:r.code};
    }
    if(!me)fail('請先加入。');
    if(action==='add')r.entries.unshift({...d,memo:d.memo||'共同支出',payer:key,created:Date.now()});
    if(action==='remove')r.entries=r.entries.filter(x=>x.id!==d.id||x.payer!==key);
    if(action==='settle'&&r.members[0].id===key)r.closed=Date.now();
    return {code:r.code};
  }
}
let js=src('app.js');
const block=demo.toString();
js=js.slice(0,js.indexOf('async function api('))+block.slice(block.indexOf('{')+1,block.lastIndexOf('}'))+js.slice(js.indexOf('function pop('));
js=js.replace('export {split,equal};','')
.replace(/const nick=.*?;/,"const nick=()=>['小安','阿凱','小晴'][active];")
.replaceAll("localStorage.setItem('fen-name',d.name.trim());","")
.replace(/key=localStorage.getItem\('fen-key'\).*?;/,'key=identities[active];')
.replace("localStorage.setItem('fen-key',key);",'')
.replace("$('#account').onclick=identity;","$('#account').hidden=true;")
.replace(/<h3>換裝置前請備份.*?<\/p>/,'<h3>單機試用版</h3><p>記下建立的 ID，再用頁首選單切換成員加入。重新整理即清空，正式版才有跨裝置功能。</p>')
.replace('分享 ID 或邀請連結，讓朋友加入','記下 ID，再從頁首切換試用成員加入')
.replace(/[$]\{btn\('link'.*?\)\}/,'')
.replace("知道 ID 的人可以查看所有帳目，請只與同行朋友分享。","僅限同一頁面試用，請勿傳給朋友。")
.replace("history.replaceState(null,'',location.pathname);pane=0;filter=0;load();","if(location.hash)location.hash='';else {pane=0;filter=0;load()}")
;
const html=src('index.html').replaceAll('/mark.svg',img('mark.svg'))
.replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+src('style.css').replace('/trip.svg',img('trip.svg'))+'</style>')
.replace('<script src="/app.js" type="module"></script>','')
.replace('<body>','<body><div style="padding:9px 4%;background:#eef5ff;text-align:center;font-size:14px;color:#284769">單機試用 · 重新整理即清空　<label>切換身分 <select id="demo-user" style="font:inherit;padding:3px;color:#2452bc;border:1px solid #b6c9ef;border-radius:6px"><option value="0">成員 A</option><option value="1">成員 B</option><option value="2">成員 C</option></select></label></div>')
.replace('</body>',()=>'<script>'+js+'</script></body>');
new Function(js);
write(process.argv[2]||'dist/FenFen-demo.html',html);
