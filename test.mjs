import './scripts/build.mjs';
import {database} from './local.mjs';
import {split,equal} from './public/app.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const {default:worker}=await import('./dist/server/index.js');
const url='http://localhost/api';
function make(){
  const env={DB:database()};
  return async (n,action,data={},status=200)=>{
    const req=new Request(url,{method:'POST',headers:{'content-type':'application/json','X-Fenfen-Key':n.repeat(64)},body:JSON.stringify({action,...data})});
    const res=await worker.fetch(req,env);
    const out=await res.json();
    assert.equal(res.status,status,action+' '+JSON.stringify(out));return out;
  };
}
const create={name:'小安',kind:1,title:'台南散步'};
test('Multiple groups, discovery, membership and private fields',async()=>{
  const api=make(),r=await api('a','create',create);
  const r2=await api('a','create',create);
  assert.notEqual(r.code,r2.code);
  assert.equal((await api('a','list')).rooms.length,2);
  assert.equal((await api('b','list')).rooms.length,0);
  await api('b','read',r,403);
  const lookup=await api('b','lookup',r);
  assert.equal(lookup.title,create.title);assert.ok(!lookup.members);
  await api('b','join',{...r,name:create.name},409);
  await api('b','join',{...r,name:'阿凱'});
  assert.equal((await api('b','list')).rooms.length,1);
  const members=(await api('b','read',r)).members;
  assert.equal(members.length,2);assert.ok(members[1].me&&!members[0].me);
  assert.ok(!JSON.stringify(members).includes('identity'));
  await api('a','lookup',{code:'xyz'},400);
});
test('Three-way advances, invalid shares, idempotency, lock and settlement permissions',async()=>{
  const api=make(),r=await api('a','create',create);
  await api('b','join',{...r,name:'阿凱'});await api('c','join',{...r,name:'小晴'});
  const [a,b,c]=(await api('a','read',r)).members.map(m=>m.id);
  const dinner={...r,id:crypto.randomUUID(),amount:900,shares:equal([a,b,c],900)};
  await api('a','add',{...dinner,amount:899},400);
  await api('a','add',{...dinner,shares:{other:900}},400);
  await api('a','add',{...dinner,amount:1.2,shares:{[a]:1.2}},400);
  await api('a','add',{...dinner,shares:{[b]:-10,[a]:910}},400);
  await api('a','add',{...dinner,payer:c});
  await api('a','add',dinner,409);
  await api('b','remove',dinner,403);
  const first={...r,count:3,ids:[dinner.id]};
  await api('b','settle',first,403);
  const taxi={...r,id:crypto.randomUUID(),amount:200,shares:{[a]:100,[c]:100}};
  await api('b','add',taxi);await api('a','settle',first,409);
  const state=await api('c','read',r);
  const s=split(state);
  assert.deepEqual(s.rows.map(m=>m.net),[500,-100,-400]);
  assert.deepEqual(s.transfers,[{from:'小晴',to:'小安',amount:400},{from:'阿凱',to:'小安',amount:100}]);
  assert.equal((await api('a','list')).rooms[0].total,1100);
  await api('a','settle',{...first,ids:state.entries.map(e=>e.id)});
  assert.ok((await api('b','read',r)).closed);
  await api('d','join',{...r,name:'小何'},409);
  await api('b','add',{...taxi,id:crypto.randomUUID()},409);
  await api('a','remove',dinner,409);await api('a','settle',first,409);
});
test('Remove own entry, prevent stale settlement, split remainders',async()=>{
  const api=make(),r=await api('a','create',create);
  const a=(await api('a','read',r)).members[0].id;
  const e={...r,id:crypto.randomUUID(),amount:100,shares:{[a]:100}};
  await api('a','add',e);await api('a','remove',e);
  await api('a','settle',{...r,count:1,ids:[e.id]},409);
  assert.deepEqual(equal(['a','b','c'],100),{a:34,b:33,c:33});
  assert.deepEqual(equal(['a','b','c'],1),{a:1});
});
test('Settlement balances 500 generated ledgers exactly',()=>{
  for(let t=1;t<=500;t++){
    const members=Array.from({length:2+t%15},(_,id)=>({id:String(id),name:String(id)}));
    const entries=Array.from({length:18},(_,i)=>({amount:t*i+1,payer:String((t+i*i)%members.length),shares:equal(members.slice(i%members.length).map(m=>m.id),t*i+1)}));
    const s=split({members,entries});const net=s.rows.map(x=>x.net);
    for(const tr of s.transfers){net[tr.from]+=tr.amount;net[tr.to]-=tr.amount}
    assert.ok(net.every(n=>n===0));
  }
});
