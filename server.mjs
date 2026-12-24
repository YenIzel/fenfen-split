import './scripts/build.mjs';
import { createServer } from 'node:http';
import { database } from './local.mjs';
const {default:worker}=await import('./dist/server/index.js');
const DB=database(process.env.FENFEN_DB||'fenfen.sqlite');
const port=Number(process.env.PORT||8787),host=process.env.HOST||'127.0.0.1';
createServer(async(req,res)=>{
  try{
    const chunks=[];let size=0;
    for await(const data of req){
      if((size+=data.length)>1024*1024){res.writeHead(413).end();return}
      chunks.push(data);
    }
    const request=new Request(new URL(req.url,'http://localhost'),{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
    const reply=await worker.fetch(request,{DB});
    res.writeHead(reply.status,Object.fromEntries(reply.headers));
    res.end(Buffer.from(await reply.arrayBuffer()));
  }catch{res.writeHead(400).end()}
}).listen(port,host,()=>console.log('FenFen http://'+host+':'+port));
