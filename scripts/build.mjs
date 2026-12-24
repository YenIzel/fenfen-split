import {mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8');
const assets=Object.fromEntries(['index.html','app.js','style.css','trip.svg','mark.svg'].map(f=>[f,read('public/'+f)]));
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
else writeFileSync('dist/.openai/hosting.json','{"d1":"DB"}');
writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+read('worker/index.js'));
