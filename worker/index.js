const allowed="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'"};
const json=(obj,status=200)=>Response.json(obj,{status,headers});
const uuid=()=>crypto.randomUUID();
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>allowed[x%32]).join("");
function check(ok,message,status=400){
  if(!ok)throw Object.assign(new Error(message),{status});
}
const clean=(x,n)=>{
  check(typeof x==='string' && x.trim().length>0 && x.trim().length<=n && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(x),'請確認名稱與字數。');
  return x.trim().normalize('NFC');
};
const totalOK=x=>Number.isSafeInteger(x)&&x>0&&x<=99999999;
async function digest(s){
  const data=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
  return Array.from(new Uint8Array(data),b=>b.toString(16).padStart(2,"0")).join("");
}
async function api(req,db){
  check(req.method==="POST"&&req.headers.get('content-type')?.split(';')[0]==="application/json","不支援此請求。",405);
  const key=req.headers.get('X-Fenfen-Key');
  check(/^[a-f0-9]{64}$/.test(key||""),"請重新載入頁面。",401);
  const who=await digest(key);
  check(Number(req.headers.get('content-length')||0)<=1048576,"資料過長。");
  let b;
  try{b=await req.json()}catch{}
  check(b&&typeof b==="object","資料格式有誤。");
  const sql=(s,...args)=>db.prepare(s).bind(...args);
  const now=Date.now();
  if(b.action==="list"){
    const q=await sql("SELECT r.*,m.name,m.id= (SELECT id FROM members WHERE code=r.code ORDER BY rowid LIMIT 1) AS owner,(SELECT COUNT(*) FROM members WHERE code=r.code) AS count,(SELECT COALESCE(SUM(amount),0) FROM entries WHERE code=r.code) AS total FROM rooms r JOIN members m ON m.code=r.code WHERE m.identity=? ORDER BY r.closed IS NOT NULL,r.created DESC",who).all();
    return {rooms:q.results};
  }
  if(b.action==="create"){
    const code=newCode(), title=clean(b.title,32),name=clean(b.name,16);
    check(Number.isInteger(b.kind)&&b.kind>=0&&b.kind<5,"請選擇主題圖示。");
    await db.batch([
      sql("INSERT INTO rooms(code,title,kind,created) VALUES(?,?,?,?)",code,title,b.kind,now),
      sql("INSERT INTO members VALUES(?,?,?,?)",uuid(),code,who,name)
    ]);
    return {code};
  }
  const code=b.code;
  check(typeof code==="string"&&/^[A-HJ-NP-Z2-9]{10}$/.test(code),"請輸入 10 碼主題 ID。");
  const room=await sql("SELECT * FROM rooms WHERE code=?",code).first();
  check(room,"找不到主題，請確認 ID。",404);
  let members=(await sql("SELECT id,name,identity=? AS me FROM members WHERE code=? ORDER BY rowid",who,code).all()).results;
  const me=members.find(m=>m.me);
  if(b.action==="lookup")return {...room,count:members.length,joined:!!me};
  if(b.action==="join"){
    if(me)return {code};
    const name=clean(b.name,16);
    const result=await sql("INSERT OR IGNORE INTO members SELECT ?,code,?,? FROM rooms WHERE code=? AND closed IS NULL AND (SELECT COUNT(*) FROM members WHERE code=?)<50",uuid(),who,name,code,code).run();
    check(result.meta.changes,"暱稱已使用、主題已結算或已達 50 人上限。",409);
    return {code};
  }
  check(me,"請先加入主題。",403);
  if(b.action==="read"){
    // Keep member, lock, and payment data on one database snapshot.
    const [r,m,e]=await db.batch([
      sql("SELECT * FROM rooms WHERE code=?",code),
      sql("SELECT id,name,identity=? AS me FROM members WHERE code=? ORDER BY rowid",who,code),
      sql("SELECT * FROM entries WHERE code=? ORDER BY created DESC,rowid DESC",code)
    ]);
    return {...r.results[0],members:m.results,entries:e.results.map(x=>({...x,shares:JSON.parse(x.shares)}))};
  }
  check(!room.closed,"已結算，無法變更帳目。",409);
  if(b.action==="add"){
    check(totalOK(b.amount),"請填寫 1 至 99,999,999 元的整數金額。");
    const shares=b.shares;
    check(shares && typeof shares==="object"&&!Array.isArray(shares)&&Object.entries(shares).every(([k,v])=>members.some(m=>m.id===k)&&totalOK(v))&&Object.values(shares).reduce((a,v)=>a+v,0)===b.amount,"分攤對象或金額有誤，總和須等於付款金額。");
    check(typeof b.id==="string"&&/^[a-f0-9-]{36}$/.test(b.id),"請重新新增。");
    const memo=b.memo?clean(b.memo,40):"共同支出";
    const result=await sql("INSERT OR IGNORE INTO entries SELECT ?,code,?,?,?,?,? FROM rooms WHERE code=? AND closed IS NULL",b.id,me.id,memo,b.amount,JSON.stringify(shares),now,code).run();
    check(result.meta.changes,"此筆已儲存或主題已結算，請重新整理。",409);
    return {code};
  }
  if(b.action==="remove"){
    check(typeof b.id==="string","找不到支出。");
    const result=await sql("DELETE FROM entries WHERE code=? AND id=? AND payer=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND closed IS NULL)",code,b.id,me.id,code).run();
    check(result.meta.changes,"只能刪除自己的未結算支出。",403);
    return {code};
  }
  if(b.action==="settle"){
    check(members[0].me,"只有建立者可結算。",403);
    // Compare all displayed entry IDs under the same write lock. Never close over an unseen payment.
    check(Array.isArray(b.ids)&&b.ids.length>0&&b.ids.every(v=>typeof v==='string')&&Number.isInteger(b.count),"還沒有支出可結算。");
    const result=await sql("UPDATE rooms SET closed=? WHERE code=? AND closed IS NULL AND (SELECT COUNT(*) FROM members WHERE code=?)=? AND (SELECT json_group_array(id) FROM (SELECT id FROM entries WHERE code=? ORDER BY created DESC,rowid DESC))=?",now,code,code,b.count,code,JSON.stringify(b.ids)).run();
    check(result.meta.changes,"帳目或成員有更新，請重新確認後結算。",409);
    return {code};
  }
  check(false,"找不到操作。",404);
}
export default {
  async fetch(request,env){
    try{
      const path=new URL(request.url).pathname;
      if(path==='/api')return json(await api(request,env.DB));
      const file=path==='/'?'index.html':path.slice(1);
      if(!Object.hasOwn(assets,file))return new Response("Not found",{status:404});
      const mime={html:"text/html",js:"text/javascript",css:"text/css",svg:"image/svg+xml"}[file.split('.').pop()];
      return new Response(assets[file],{headers:{...headers,'Content-Type':mime+'; charset=utf-8'}});
    }catch(e){
      if(!e.status)console.error(e.message);
      return json({error:e.status?e.message:"暫時無法讀取資料，請稍後再試。"},e.status||500);
    }
  }
};
