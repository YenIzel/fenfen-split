const $=s=>globalThis.document?.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const app=$('#app'),modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>'NT$ '+Number(n).toLocaleString('en-US');
const pretty=s=>s.slice(0,5)+'-'+s.slice(5);
const day=t=>new Date(t).toLocaleDateString('zh-TW',{month:'numeric',day:'numeric'});
const icons={
 plus:'M5 12h14M12 5v14',join:'M3 5h18v14H3z M7 10h3m-3 4h3m4-4h3m-3 4h3',
 people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4q6 3 0 7m2 4q4 1 4 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 .7-2 1-2 3m0 3v.1',
 account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
 close:'M6 6l12 12M6 18 18 6',copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 book:'M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6m-6 5h4',
 check:'M4 12l5 5L20 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
 list:'M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3',refresh:'M20 10a8.2 8.2 0 1 0-1 7M20 4v6h-6',
 trip:'M3 7h18v13H3zM9 7V4h6v3M7 7v13M17 7v13',meal:'M3 3v6q3 5 6 0V3M6 3v18M19 3q-6 3-5 11h5m0-11v18',
 home:'M3 11l9-8 9 8v10h-7v-7h-4v7H3z',bag:'M4 7h16l1 14H3zM8 10V6a4 4 0 0 1 8 0v4',
 remove:'M5 7h14M9 4h6M7 7l1 14h8l1-14M11 11v6m3-6v6'
};
const icon=(key,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${icons[key]}"/></svg>`;
const cats=['trip','meal','home','bag','book'],titles=['旅行','聚餐','住宿','購物','其他'];
const art=i=>`<span class="art a${i}">${icon(cats[i],26)}</span>`;
const btn=(id,name,symbol='',type='primary')=>`<button type="button" data-act="${id}" class="${type}">${symbol?icon(symbol):''}${name}</button>`;
const badge=c=>`<span class="badge ${c?'done':''}">${c?'已結算':'進行中'}</span>`;
const button=(s)=>`<button class="primary full" type="submit">${s}</button>`;
const field=(label,name,placeholder,len,value='')=>`<label>${label}<input name="${name}" autocomplete="off" maxlength="${len}" placeholder="${placeholder}" value="${esc(value)}" required></label>`;
const rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const nick=()=>localStorage.getItem("fen-name")||'';
let key,room=null,filter=0,pane=0,serial=0,timer,rooms=[],last='',busy=false;
function notify(s){
  const toast=$('#toast');toast.textContent=s;toast.classList.add("show");clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove("show"),3000);
}
function showError(e){
  if(modal.open)$('#error').textContent=e.message;
  else notify(e.message);
}
async function api(action,data={},k=key){
  let res;
  try{
    res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Fenfen-Key':k},body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(15000)});
  }catch{throw Error("連線中斷，請確認網路後重新整理。")}
  if(!res.headers.get("content-type")?.includes("application/json"))throw Error("目前無法連上分帳服務。");
  const out=await res.json();
  if(!res.ok)throw Error(out.error);
  return out;
}
function pop(title,content,submit){
  modal.innerHTML=`<form><div class="between"><h2 id="caption">${title}</h2><button type="button" data-act="x" class="square" aria-label="關閉">${icon('close')}</button></div>${content}<div id="error" role="alert"></div></form>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  modal.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    if(!submit||busy)return;
    const target=e.target,send=target.querySelector('[type=submit]');
    $('#error').textContent='';busy=true;send.disabled=true;
    try{await submit(Object.fromEntries(new FormData(target)))}
    catch(err){showError(err)}
    finally{send.disabled=false;busy=false}
  };
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);notify('已複製到剪貼簿')}
  catch{pop('請手動複製',`<textarea readonly>${esc(text)}</textarea>`);$('textarea').select()}
}
const emptyPic=`<svg width="126" height="94" viewBox="0 0 126 94" fill="none" aria-hidden="true">
<ellipse cx="62" cy="84" rx="47" ry="5" fill="#e7effc"/>
<g stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
<path d="M28 43V26q0-4 5-4h21l9 9h34v45H28Z" fill="#accaff" stroke="#4673cb"/>
<path d="m51 8 38 7 6 12-10 48-45-8Z" fill="white" stroke="#4673cb"/>
<path d="m88 16-2 10 8 1M58 25l18 3m-19 5 24 4m-26 4 9 2" stroke="#95b4ef"/>
<path d="M23 42q-2 0-2 4l5 30q0 6 7 6h62q6 0 6-6l5-31q0-3-4-3Z" fill="#d9e8ff" stroke="#4673cb"/>
<path d="M58 62h12m-6-6v12" stroke="#4673cb" stroke-width="3"/>
<path d="m13 28 4 1m1-12 3 4m86 11 5-3M107 12v10m-5-5h10" stroke="#7a9fe7"/></g></svg>`;
function home(){
  room=null;
  const filtered=rooms.filter(r=>filter===0||(filter===1?!r.closed:r.closed));
  app.innerHTML=`<section class="hero"><div><h1>一起出遊，<em>輕鬆分帳</em></h1><p>記下每筆代墊，結算時就知道誰該付給誰。</p>
    <div class="row">${btn("create","建立主題","plus")}${btn("join","輸入 ID 加入","join","secondary")}</div></div></section>
    <div class="between sect"><h2>我的主題 <small>${rooms.length}</small></h2><div class="segments">${['全部','進行中','已結算'].map((s,i)=>`<button data-act="filter${i}" aria-pressed="${filter===i}">${s}</button>`).join('')}</div></div>
    ${filtered.length?`<div class="cards">${filtered.map(r=>`<a class="card" href="#r/${r.code}"><div class="between">${art(r.kind)}${badge(r.closed)}</div><h3>${esc(r.title)}</h3>
    <div class="muted row">${icon('people',16)} ${r.count} 人 · ${r.owner?'我建立的':'我加入的'}</div><div class="between total"><span>總支出</span><strong>${fmt(r.total)}</strong></div></a>`).join('')}</div>`:
    `<section class="empty">${emptyPic}<h3>${!rooms.length?'還沒有分帳主題':filter===1?'沒有進行中的主題':'還沒有已結算的主題'}</h3><p>${filter===2?'完成結算後，帳目會保留在這裡。':'建立新主題，或輸入朋友分享的 ID 加入。'}</p>${!rooms.length?btn("example","看看分帳範例","","link"):""}</section>`}`;
}
function nameField(){return field('你的暱稱','name','朋友怎麼稱呼你？',16,nick())}
function openRoom(code){
  modal.close();pane=0;
  if(location.hash==='#r/'+code)load();else location.hash='r/'+code;
}
function create(){
  pop('建立主題',field('主題名稱','title','例如，台南兩天一夜',32)+`<fieldset><legend>主題圖示</legend><div class="between">${titles.map((s,i)=>`<label class="pick"><input type="radio" name="kind" value="${i}" ${i===0?'checked':''}>${art(i)}${s}</label>`).join('')}</div></fieldset>`+nameField()+`<p class="hint">建立後會產生專屬 ID，分享給朋友就能一起記帳。</p>`+button("建立主題"),async d=>{
    const r=await api('create',{...d,kind:Number(d.kind)});
    localStorage.setItem('fen-name',d.name.trim());openRoom(r.code);notify("主題已建立，現在可以邀請朋友了！");
  });
}
function join(code=''){
  pop("加入主題",field("主題 ID","code","請輸入 10 碼 ID",80,code)+button("查找主題"),async d=>lookup(d.code));
}
async function lookup(value){
  const code=value.trim().split('#join/').pop().replace(/[\s-]/g,'').toUpperCase();
  const r=await api('lookup',{code});
  if(r.joined)return openRoom(code);
  pop('加入主題',`<div class="topic row">${art(r.kind)}<div><h3>${esc(r.title)}</h3><small>${r.count} 位成員 · ${pretty(code)}</small></div></div>`+(r.closed?'<p>這個主題已結算，不再接受新成員。</p>':nameField()+button("確認加入")),async d=>{
    await api('join',{...d,code});localStorage.setItem('fen-name',d.name.trim());openRoom(code);notify('已加入主題');
  });
}
function help(){
  pop("使用說明",`<h3>建立或加入主題</h3><p>輸入暱稱就能開始。把主題 ID 或邀請連結私下傳給朋友，持有 ID 的人都能加入並查看整本帳。</p>
  <h3>誰先付款，誰來記帳</h3><p>填入自己實付的總金額，勾選分攤成員並均分，或自訂每人負擔的金額。若你也有消費，記得算入自己。</p>
  <h3>確認帳目再結算</h3><p>記錯時，可展開明細刪除自己的支出再重填。建立者結算後，所有人都能查看轉帳清單，帳目永久鎖定。實際轉帳由你們自行完成。</p>
  <h3>換裝置前請備份</h3><p>身分保存在瀏覽器，請先到「我的身分」複製個人備份碼。清除瀏覽資料後需要用它恢復權限。</p>`);
}
function identity(){
  pop("我的身分",`<p>目前使用${nick()?`的最近暱稱為「${esc(nick())}」`:'此瀏覽器的專屬身分'}。個人備份碼可在另一台裝置恢復所有主題及建立者權限。</p><p class="warn">備份碼等同密碼，切勿傳給朋友。邀請朋友請使用主題 ID。</p>${btn('backup','複製個人備份碼','copy','secondary full')}<hr><h3>恢復其他身分</h3><label>備份碼<input type="password" name="token" autocomplete="off" required maxlength="64" placeholder="貼上 64 碼個人備份碼"></label><p class="hint">切換前請先備份目前身分。</p>${button("檢查備份碼")}`,async d=>{
    const token=d.token.trim();const r=await api('list',{},token);
    if(!r.rooms.length)throw Error("找不到主題，請檢查備份碼。");
    pop("切換身分",`<p>找到 ${r.rooms.length} 個主題。請確認已妥善保存原本的備份碼，才能再切換回來。</p>${button('確認切換')}`,async()=>{
      key=token;localStorage.setItem("fen-key",key);localStorage.setItem('fen-name',r.rooms[0].name);modal.close();location.hash='';load();
    });
  });
}

function split(r){
  const rows=r.members.map(m=>({...m,paid:0,owed:0,net:0}));
  const person=id=>rows.find(p=>p.id===id);
  let sum=0;
  for(const e of r.entries){
    sum+=e.amount;person(e.payer).paid+=e.amount;
    for(const [id,v] of Object.entries(e.shares))person(id).owed+=v;
  }
  for(const p of rows)p.net=p.paid-p.owed;
  const queue=sign=>rows.filter(p=>p.net*sign>0).map(p=>({name:p.name,n:Math.abs(p.net)})).sort((a,b)=>b.n-a.n);
  const pay=queue(-1),get=queue(1),transfers=[];
  while(pay.length&&get.length){
    const from=pay[0],to=get[0],amount=Math.min(from.n,to.n);
    transfers.push({from:from.name,to:to.name,amount});
    if(!(from.n-=amount))pay.shift();
    if(!(to.n-=amount))get.shift();
  }
  return {sum,rows,person,transfers};
}
function equal(ids,n){
  return Object.fromEntries(ids.map((id,i)=>[id,Math.floor(n/ids.length)+(i<n%ids.length?1:0)]).filter(([,v])=>v>0));
}
function result(transfers){
  return transfers.map(t=>`<div class="between line"><span><b>${esc(t.from)}</b>　付給　<b>${esc(t.to)}</b></span><strong>${fmt(t.amount)}</strong></div>`).join('')||'<p>每個人的帳都平了，無須轉帳。</p>';
}
function members(rows){
  return `<div class="table"><div class="tr muted"><span>成員</span><span>已付</span><span>應分攤</span><span>應收／付</span></div>${rows.map((m,i)=>`<div class="tr"><span>${esc(m.name)}${m.me?'（我）':''}${i?'':'<small>建立者</small>'}</span><span>${m.paid.toLocaleString()}</span><span>${m.owed.toLocaleString()}</span><b class="${m.net<0?'red':'blue'}">${m.net>0?'+':''}${m.net.toLocaleString()}</b></div>`).join('')}</div><p class="hint">單位為新台幣元，正數應收，負數應付。</p>`;
}
function example(){
  const s=split({members:[{id:'a',name:'小安'},{id:'b',name:'阿凱'},{id:'c',name:'小晴'}],entries:[{payer:'a',amount:900,shares:{a:300,b:300,c:300}},{payer:'b',amount:200,shares:{a:100,c:100}}]});
  pop('分帳範例',`<p>小安付了 900 元晚餐，三人均分。阿凱另外幫小安和小晴各付 100 元車資。</p>${members(s.rows)}<h3>抵銷後的轉帳清單</h3>${result(s.transfers)}${btn('create','建立我的主題','plus','primary full')}`);
}
function agenda(){
  const r=room,{rows,person,sum,transfers}=split(r),me=rows.find(m=>m.me);
  const items=r.entries.map(e=>`<details><summary><div class="row"><span class="art a0">${icon('book')}</span><div><b>${esc(e.memo)}</b><small>${esc(person(e.payer).name)} 付款 · ${day(e.created)} · ${Object.keys(e.shares).length} 人分攤</small></div></div><strong>${fmt(e.amount)}</strong></summary>
  <div class="breakdown">${Object.entries(e.shares).map(([id,v])=>`<div class="between"><span>${esc(person(id).name)}</span><b>${fmt(v)}</b></div>`).join('')}${!r.closed&&e.payer===me.id?btn('remove'+e.id,'刪除這筆支出','remove','plain red'):''}</div></details>`).join('');
  app.innerHTML=`<div class="between back"><a href="#">所有主題</a>${btn('reload','重新整理','refresh','plain')}</div>
  <section class="summary"><div class="between"><div class="row">${art(r.kind)}<h2>${esc(r.title)}</h2></div>${badge(r.closed)}</div>
  <div class="row sub">${rows.length} 位成員 · ${esc(me.name)}${rows[0].me?'（建立者）':''}</div>
  <div class="stats"><div>總支出<h2>${fmt(sum)}</h2></div><div>我已付<h2>${fmt(me.paid)}</h2></div><div>${me.net<0?'我應付':'我應收'}<h2 class="${me.net<0?'red':'blue'}">${fmt(Math.abs(me.net))}</h2></div></div>
  ${r.closed?`<div class="row hint">${icon('lock',17)} 帳目已鎖定 · ${new Date(r.closed).toLocaleDateString('zh-TW')} 結算</div>`:`<div class="between controls"><button class="plain" data-act="invite">ID ${pretty(r.code)} ${icon('copy',16)}</button><div class="row">${btn('invite','邀請朋友','people','secondary')}${btn('add','新增支出','plus')}</div></div>`}</section>
  ${r.closed?`<section class="box"><div class="between"><h2>轉帳清單</h2>${btn('report','複製結果','copy','plain')}</div>${result(transfers)}<p class="hint">請自行完成轉帳，網站不會代扣款。</p></section>`:''}
  <div class="between sect"><div class="tabs">${['支出明細 '+r.entries.length,'成員 '+rows.length].map((s,i)=>`<button data-act="pane${i}" aria-pressed="${pane===i}">${s}</button>`).join('')}</div>${!r.closed&&rows[0].me&&items?btn('settle','結算','check','secondary'):''}</div>
  ${pane?members(rows):items||`<section class="empty">${emptyPic}<h3>還沒有支出</h3><p>${rows.length===1?'先邀請朋友加入，就能指定分攤對象。':'由先付款的人新增第一筆支出。'}</p></section>`}`;
}
function invite(){
  const code=room.code;
  pop('邀請朋友',`<p>分享 ID 或邀請連結，讓朋友加入「${esc(room.title)}」。</p><div class="code">${pretty(code)}</div><div class="row">${btn('id','複製 ID','copy','secondary full')}${btn('link','複製邀請連結','','primary full')}</div><p class="hint">知道 ID 的人可以查看所有帳目，請只與同行朋友分享。</p>`);
}
function add(){
  const r=room,id=rnd(18);
  let mode=0;
  const inputs=()=>$$('.share');
  const update=()=>{
    const n=Number($('#amount').value);
    if(!mode){
      const picked=$$('.pickbox:checked').map(x=>x.value),shares=equal(picked,n);
      inputs().forEach(i=>{i.value=shares[i.dataset.id]||''});
    }
    const left=n-inputs().reduce((s,x)=>s+Number(x.value),0);
    $('#remain').textContent=!n?'請輸入實付金額':left===0?'已分攤全部金額':left>0?'尚未分攤 '+fmt(left):'超出 '+fmt(-left);
    $('#remain').className=left?'red':'blue';
  };
  pop('新增支出',`<label>我實付的金額（NT$）<input id="amount" name="amount" type="number" inputmode="numeric" min="1" max="99999999" step="1" placeholder="0" required></label>
    <label>支出項目（選填）<input name="memo" maxlength="40" placeholder="例如，午餐、車資"></label>
    <div class="between"><b>分攤對象</b><div class="segments"><button type="button" id="equal" aria-pressed="true">均分</button><button type="button" id="custom" aria-pressed="false">自訂</button></div></div>
    <div id="portion">${r.members.map(m=>`<label class="between shareline"><span class="row"><input type="checkbox" class="pickbox" checked value="${m.id}">${esc(m.name)}${m.me?'（我）':''}</span><input type="number" inputmode="numeric" min="0" max="99999999" step="1" class="share" aria-label="${esc(m.name)} 分攤金額" data-id="${m.id}" readonly placeholder="0"></label>`).join('')}</div>
    <small id="tip">勾選有消費的人，餘數依成員順序逐人多分 1 元。</small><div id="remain" role="status"></div>${button("儲存支出")}`,async d=>{
    const shares=Object.fromEntries(inputs().filter(i=>+i.value>0).map(i=>[i.dataset.id,+i.value]));
    if(Object.values(shares).reduce((a,x)=>a+x,0)!==+d.amount)throw Error("分攤總和必須等於實付金額。");
    await api('add',{...d,amount:+d.amount,code:r.code,id,shares,memo:d.memo.trim()});
    pane=0;modal.close();notify("已新增支出");load();
  });
  function switchMode(custom){
    mode=custom;
    $('#custom').setAttribute('aria-pressed',String(!!mode));$('#equal').setAttribute('aria-pressed',String(!mode));
    inputs().forEach(i=>i.readOnly=!mode);$$('.pickbox').forEach(i=>i.hidden=!!mode);
    $('#tip').textContent=mode?'請填寫每人的負擔金額，不分攤的人填 0 或留白。':'勾選有消費的人，餘數依成員順序逐人多分 1 元。';
    update();
  }
  $('#equal').onclick=()=>switchMode(0);$('#custom').onclick=()=>switchMode(1);
  $('#amount').oninput=update;$('#portion').oninput=update;update();$('#amount').focus();
}
function settle(){
  const r=room,s=split(r);
  pop('確認結算',`<p>${esc(r.title)} · ${s.rows.length} 人 · ${r.entries.length} 筆支出</p><h2>${fmt(s.sum)}</h2>${result(s.transfers)}<p class="warn">結算後無法復原，將停止加入、記帳與刪除。請先確認每個人都已記完。</p>${button("確認結算並鎖定")}`,async()=>{
    await api("settle",{code:r.code,count:r.members.length,ids:r.entries.map(e=>e.id)});modal.close();pane=0;load();
  });
}
function removeEntry(id){
  const code=room.code;
  pop('刪除支出',`<p>確定要刪除「${esc(room.entries.find(e=>e.id===id).memo)}」嗎？這項操作無法復原。</p>${button('確認刪除')}`,async()=>{
    await api('remove',{code,id});modal.close();load();
  });
}
const actions={join:()=>join(),create,example,invite,settle,add,x:()=>modal.close(),reload:()=>load(),backup:()=>copy(key),id:()=>copy(room.code),link:()=>copy(location.origin+location.pathname+'#join/'+room.code),
report:()=>copy([room.title+'｜結算結果',...split(room).transfers.map(t=>`${t.from} 付給 ${t.to} ${fmt(t.amount)}`),'共計 '+fmt(split(room).sum)].join('\n'))};
globalThis.document?.addEventListener("click",e=>{
  const a=e.target.closest('[data-act]')?.dataset.act;
  if(!a||busy)return;
  if(a.startsWith('filter')){filter=+a.slice(-1);home()}
  else if(a.startsWith('pane')){pane=+a.slice(-1);agenda()}
  else if(a.startsWith('remove'))removeEntry(a.slice(6));
  else actions[a]?.();
});
async function load(quiet=false){
  if(quiet&&(modal.open||document.hidden||busy))return;
  const seq=++serial,hash=location.hash,code=hash.match(/^#r\/([A-Z2-9]{10})$/)?.[1];
  try{
    const data=await api(code?'read':'list',code?{code}:{});
    if(seq!==serial||location.hash!==hash||(quiet&&modal.open))return;
    $('#offline')?.remove();
    const snapshot=JSON.stringify(data);
    if(quiet&&last===snapshot)return;
    last=snapshot;
    if(code){room=data;agenda()}
    else{
      rooms=data.rooms;home();
      if(hash.startsWith('#join/')){
        history.replaceState(null,'',location.pathname);
        join(hash.slice(6));await lookup(hash.slice(6));
      }
    }
  }catch(e){
    if(seq!==serial)return;
    if(modal.open)return showError(e);
    if(quiet){if(!$('#offline'))app.insertAdjacentHTML('afterbegin','<p id="offline" class="warn">暫時無法同步，正在重試。</p>');return}
    last='';app.innerHTML=`<div class="empty"><h3>${esc(e.message)}</h3><a href="#">返回首頁</a>${btn('reload','重試','refresh','secondary')}</div>`;
  }
}
function start(){
  try{
    key=localStorage.getItem('fen-key')||rnd(32);localStorage.setItem('fen-key',key);
  }catch{app.innerHTML='<p>請允許瀏覽器儲存網站資料，再重新載入。</p>';return}
  $('#help').innerHTML=icon('help')+'使用說明';$('#help').onclick=help;
  $('#account').innerHTML=icon('account')+'我的身分';$('#account').onclick=identity;
  window.onhashchange=()=>{modal.close();pane=0;filter=0;scrollTo(0,0);load()};
  window.addEventListener('storage',e=>{if(e.key==='fen-key')location.reload()});
  setInterval(()=>{if(room&&!room.closed)load(true)},7000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(true)});
  load();
}
if(typeof document!=="undefined")start();

export {split,equal};
