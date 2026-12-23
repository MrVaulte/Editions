const upstream = 'https://editions-blackwater.pages.dev';
module.exports = async function bridge(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  const path = new Map([['gate','/'],['market','/api/market'],['poker','/api/poker']]).get(req.query.route);
  if(!path || !['GET','POST','HEAD'].includes(req.method)) return res.status(404).end();
  const origin=req.headers.origin;
  if((origin && origin!=='https://'+req.headers.host) || (req.method==='POST'&&!origin) || (req.headers['sec-fetch-site']==='cross-site'&&path!=='/')) return res.status(403).end();
  const headers={origin:upstream};
  for(const key of ['content-type','x-editions','x-editions-cursor','x-editions-month']){
    if(req.headers[key]) headers[key]=req.headers[key];
  }
  const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>/^__Host-editions-demo=[a-f0-9]{64}$/.test(x));
  if(cookie) headers.cookie=cookie;
  const body=req.method!=='POST'?undefined:path==='/'?new URLSearchParams({code:req.body?.code||''}).toString():JSON.stringify(req.body);
  const r=await fetch(upstream+path,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(9000)});
  for(const key of ['content-type','set-cookie','retry-after','x-robots-tag','referrer-policy']){
    const value=r.headers.get(key);
    if(value) res.setHeader(key,value);
  }
  res.statusCode=r.status;
  res.end(Buffer.from(await r.arrayBuffer()));
};
