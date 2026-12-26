const fs=require('fs'),vm=require('vm');
const source=file=>fs.readFileSync(file,'utf8');
const x=vm.runInNewContext(source('gifts.js')+';collections.map(x=>x.slug+"-"+x.sample.serial)');
const additional=JSON.parse(source('home.js').match(/const additional=(.*);/)[1]);
const keys=[...new Set(['heartlocket-1284','heartlocket-263','heartlocket-820',...x,...additional.map(([slug,n])=>slug+'-'+n)])];
const samples=vm.runInNewContext('('+source('market.js').match(/const samples=(\{[^;]+\});/)[1]+')');
const catalog=keys.map((key,i)=>[key,samples[key]??(425+((i*97+53)%389)*25)]);
if(catalog.length!==128+additional.length)throw Error('catalog');
fs.writeFileSync('../backend/seed.txt','const catalog='+JSON.stringify(catalog)+';\n');
