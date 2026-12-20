// Cloudflare Pages advanced mode. A shared, low-entropy beta code, not user authentication.
// The static fallback is the locked page. Only a valid POST returns the app document.
const verifier = 'ed1621d2f799636083e087d6a90f2de7abe67600f5b6d789e635501bbf2113ca';
const encoder = new TextEncoder();
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

async function screen(env, url, status = 200, message = '', market = null) {
  const source = new URL(status === 200 ? '/app-shell' : '/', url);
  const asset = await env.ASSETS.fetch(new Request(source));
  if (asset.status !== 200) return new Response('Editions is temporarily unavailable.', {status:503});
  let html = await asset.text();
  if(market){
    const data=JSON.stringify(market.snapshot).replaceAll('<','\\u003c');
    html=html.replace('</head>','<script type="application/json" id="demoState">'+data+'</script></head>');
  }
  const headers = {
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'private, no-store',
    'Referrer-Policy':'same-origin',
    'X-Robots-Tag':'noindex, nofollow'
  };
  if(market){
    headers['Set-Cookie']=market.cookie;
    headers['Vary']='Cookie';
  }
  if (status === 429) headers['Retry-After'] = '60';
  return new Response(message ? html.replace('<!--feedback-->', message) : html, {status, headers});
}

async function check(request, env, ctx) {
  const url = new URL(request.url);
  if (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin)
    return new Response('Forbidden', {status:403});
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') ||
      Number(request.headers.get('Content-Length')) > 64)
    return new Response('Invalid submission', {status:400});

  // Best-effort cooldown per edge location. Neither codes nor raw IPs are cached.
  const key = new URL('/_beta_attempts/' + await digest(request.headers.get('CF-Connecting-IP') || 'local'), url);
  const cache = caches.default;
  const previous = await cache.match(key.href);
  const failures = previous ? Number(await previous.text()) : 0;
  if (failures >= 6) return screen(env, url, 429, 'Too many attempts. Try again in a minute.');
  const code = new URLSearchParams(await request.text()).get('code') || '';
  if (/^[0-9]{4}$/.test(code) && await digest('editions:beta:v1:' + code) === verifier) {
    if (failures) ctx.waitUntil(cache.delete(key.href));
    if(!env.DB)return screen(env,url);
    try{return await screen(env,url,200,'',await enterMarket(request,env.DB))}
    catch(error){
      console.error('Demo market initialization failed');
      return screen(env,url,503,'Market unavailable. Please try again.');
    }
  }
  ctx.waitUntil(cache.put(key.href, new Response(String(failures + 1), {
    headers:{'Cache-Control':'public, max-age=60'}
  })));
  return screen(env, url, 403, 'Incorrect code. Try again.');
}

const catalog=[["heartlocket-1284",999900],["heartlocket-263",890000],["heartlocket-820",1090000],["nekohelmet-601",9025],["electricskull-3441",1725],["lovepotion-5682",4150],["plushpepe-751",425000],["durovscap-2766",68550],["jellybunny-88380",1275],["preciouspeach-1744",36500],["tophat-21232",6550],["lootbag-13236",18900],["swisswatch-12422",14800],["starnotepad-9684",4100],["tamagadget-75893",6525],["heartlocket-1",2360000],["astralshard-7",124000],["magicpotion-1",4075],["snoopdogg-1",6500],["toybear-2",3480],["diamondring-10",8920],["kissedfrog-1",4050],["rarebird-5",7900],["eternalrose-1",8900],["santahat-1",1600],["signetring-7",4025],["spicedwine-3",6450],["perfumebottle-1",8875],["berrybox-2",1575],["vintagecigar-50",4000],["hexpot-3",6425],["evileye-42",8850],["sharptongue-99",1550],["trappedheart-111",3975],["skullflower-12",6400],["scaredcat-77",8825],["spyagaric-5",1525],["homemadecake-21",3950],["genielamp-2",6375],["lunarsnake-50",8800],["partysparkler-2",1500],["jesterhat-1",3925],["witchhat-2",6350],["hangingstar-2",8775],["lovecandle-2",1475],["cookieheart-111",3900],["deskcalendar-1",6325],["jinglebells-77",8750],["snowmittens-10",1450],["voodoodoll-21",3875],["madpumpkin-1",6300],["hypnolollipop-50",8725],["bdaycandle-100",1425],["bunnymuffin-2",3850],["flyingbroom-42",6275],["crystalball-99",8700],["eternalcandle-1",1400],["gingercookie-77",3825],["minioscar-10",6250],["lolpop-21",8675],["iongem-33",1375],["sakuraflower-1",3800],["sleighbell-111",6225],["recordplayer-2",8650],["winterwreath-2",1350],["snowglobe-21",3775],["candycane-100",6200],["jackinthebox-7",8625],["easteregg-2",1325],["bondedring-99",3750],["petsnake-1",6175],["snakebox-12",8600],["xmasstocking-2",1300],["bigyear-5",3725],["holidaydrink-3",6150],["gemsignet-2",8575],["lightsword-50",1275],["restlessjar-1",3700],["nailbracelet-3",6125],["heroichelmet-1",8550],["bowtie-42",1250],["lushbouquet-2",3675],["whipcupcake-12",6100],["joyfulbundle-77",8525],["cupidcharm-5",1225],["valentinebox-21",3650],["swagbag-6",6075],["snoopcigar-777",8500],["lowrider-10",1200],["westsidesign-2",3625],["stellarrocket-1",6050],["jollychimp-99",8475],["moonpendant-111",1175],["ionicdryer-1",3600],["inputkey-77",6025],["mightyarm-1",8450],["artisanbrick-21",1150],["cloverpin-1",3575],["skystilettos-1",6000],["freshsocks-1",8425],["happybrownie-1",1125],["icecream-1",3550],["springbasket-1",5975],["instantramen-1",8400],["faithamulet-111",1100],["moussecake-1",3525],["blingbinky-1",5950],["moneypot-1",8375],["prettyposy-21",1075],["khabibspapakha-1",3500],["ufcstrike-20",5925],["victorymedal-100",8350],["moodpack-888",1050],["poolfloat-20",3475],["timelessbook-1234",5900],["chillflame-111",8325],["vicecream-888",1025],["surgeboard-10",3450],["libertyfigure-20",5875],["durovsglasses-2",8300],["finepen-33",1000],["intelligencecup-20",3425],["algorithmcup-100",5850],["miragelamp-4",8275],["luckylocket-20",975],["resistancedog-321",3400],["mythmask-50",5825],["hoarsehorse-111",8250]];
// The demo wallet is a per-browser capability. Only its digest reaches D1.
// No Telegram profile fields or real wallet details participate in settlement.
const cookieName='__Host-editions-demo';
const lifetime=90*24*3600;
const maxMoney=99999999;
const now=()=>Math.floor(Date.now()/1000);
const bytesHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const randomToken=()=>bytesHex(crypto.getRandomValues(new Uint8Array(32)));
function tokenOf(request){
  const pair=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='));
  const token=pair?.slice(cookieName.length+1);
  return /^[a-f0-9]{64}$/.test(token)?token:null;
}
const actorFor=token=>digest('editions:account:v1:'+token);
const schema=[
  `CREATE TABLE IF NOT EXISTS ed_wallet(
    id TEXT PRIMARY KEY, expires INTEGER NOT NULL,
    balance INTEGER NOT NULL DEFAULT 1250000 CHECK(balance BETWEEN 0 AND 99999999)) STRICT`,
  `CREATE TABLE IF NOT EXISTS ed_gift(
    id TEXT PRIMARY KEY, owner TEXT REFERENCES ed_wallet(id),
    price INTEGER NOT NULL CHECK(price BETWEEN 0 AND 99999999),
    paid INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL DEFAULT 0 CHECK(rev BETWEEN 0 AND 9007199254740991), acquired INTEGER NOT NULL DEFAULT 0) STRICT`,
  `CREATE TABLE IF NOT EXISTS ed_request(
    actor TEXT NOT NULL REFERENCES ed_wallet(id), nonce TEXT NOT NULL, fingerprint TEXT NOT NULL,
    valid INTEGER NOT NULL CHECK(valid=1), PRIMARY KEY(actor,nonce)) STRICT`,
  `CREATE TABLE IF NOT EXISTS ed_event(
    seq INTEGER PRIMARY KEY, actor TEXT NOT NULL REFERENCES ed_wallet(id), kind TEXT NOT NULL,
    gift TEXT REFERENCES ed_gift(id), cost INTEGER NOT NULL, time INTEGER NOT NULL) STRICT`,
  'CREATE INDEX IF NOT EXISTS ed_history ON ed_event(actor,seq)'
];
let initialized;
async function setup(db){
  if(!initialized){
    initialized=db.batch([...schema.map(sql=>db.prepare(sql)),db.prepare(
      `INSERT OR IGNORE INTO ed_gift(id,price)
       SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?)`
    ).bind(JSON.stringify(catalog))]).then(()=>true).catch(err=>{initialized=undefined;throw err});
  }
  await initialized;
}
function monthStart(date=new Date(),offset=0){
  return Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+offset,1);
}
async function state(db,actor){
  const date=new Date(), month=monthStart(date);
  const [wallet,items,events]=await db.batch([
    db.prepare(`SELECT balance,(SELECT IFNULL(max(seq),0) FROM ed_event) AS cursor,
      totals.turnover,totals.previousTurnover,totals.largestTrade
      FROM ed_wallet CROSS JOIN (
        SELECT COALESCE(SUM(cost),0) AS turnover,
          COALESCE(SUM(CASE WHEN time>=? AND time<? THEN cost ELSE 0 END),0) AS previousTurnover,
          COALESCE(MAX(cost),0) AS largestTrade
        FROM ed_event WHERE actor=? AND kind IN ('buy','sell')
      ) totals WHERE id=? AND expires>?`).bind(monthStart(date,-1),month,actor,actor,now()),
    db.prepare(`SELECT id AS key,price,rev,owner IS NOT NULL AS secondary,
      owner IS ?1 AS mine,CASE WHEN owner=?1 THEN paid ELSE 0 END AS paid
      FROM ed_gift ORDER BY acquired,id`).bind(actor),
    db.prepare('SELECT kind,gift AS key,cost,time FROM ed_event WHERE actor=? ORDER BY seq DESC LIMIT 100').bind(actor)
  ]);
  if(!wallet.results.length)return null;
  return {...wallet.results[0],month,gifts:items.results,events:events.results.reverse()};
}
async function enterMarket(request,db){
  await setup(db);
  let token=tokenOf(request), actor=token && await actorFor(token);
  const expires=now()+lifetime;
  const existing=actor && await db.prepare('UPDATE ed_wallet SET expires=? WHERE id=? AND expires>? RETURNING id')
    .bind(expires,actor,now()).first();
  if(!existing){
    token=randomToken();
    actor=await actorFor(token);
    await db.prepare('INSERT INTO ed_wallet(id,expires) VALUES(?,?)').bind(actor,expires).run();
  }
  return {snapshot:await state(db,actor),
    cookie:cookieName+'='+token+'; Path=/; Max-Age='+lifetime+'; Secure; HttpOnly; SameSite=None; Partitioned'};
}
const response=(body,status=200)=>Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}});
const problem=(error,status)=>response({error},status);
const money=n=>Number.isSafeInteger(n)&&n>=1&&n<=maxMoney;
const quote=x=>typeof x?.key==='string' && /^[a-z0-9]{1,60}-[0-9]{1,12}$/.test(x.key)
  && Number.isSafeInteger(x.rev) && x.rev>=0;
function validOrder(order){
  if(typeof order?.nonce!=='string'||!/^[a-f0-9]{32}$/.test(order.nonce))return false;
  switch(order.kind){
    case 'credit':return money(order.cost);
    case 'remove':return quote(order)&&order.cost===0;
    case 'list':return quote(order)&&money(order.cost);
    case 'buy':return Array.isArray(order.items)&&order.items.length>0&&order.items.length<=catalog.length &&
      order.items.every(x=>quote(x)&&money(x.cost)) && new Set(order.items.map(x=>x.key)).size===order.items.length;
    default:return false;
  }
}
async function settle(db,actor,order){
  const sql=(q,...args)=>db.prepare(q).bind(...args);
  const time=Date.now(), {kind,nonce,cost,key,rev}=order;
  const fingerprint=await digest(JSON.stringify(order));
  const statements=[];
  // D1 executes a batch as one transaction. Invalid quotes and invalid balances
  // violate CHECK constraints and roll back all writes, including the receipt.
  function reserve(condition,...args){
    statements.push(sql(`INSERT INTO ed_request(actor,nonce,fingerprint,valid)
      VALUES (?,?,?,EXISTS(SELECT 1 FROM ed_wallet WHERE id=? AND expires>?) AND (${condition}))`,
      actor,nonce,fingerprint,actor,now(),...args));
  }
  if(kind==='buy'){
    const items=JSON.stringify(order.items.map(x=>[x.key,x.cost,x.rev]));
    const sum=order.items.reduce((s,x)=>s+x.cost,0);
    const selection="SELECT json_extract(value,'$[0]') FROM json_each(?)";
    reserve(`(SELECT COUNT(*) FROM json_each(?) AS cart JOIN ed_gift g
      ON g.id=json_extract(cart.value,'$[0]') AND g.price=json_extract(cart.value,'$[1]')
      AND g.rev=json_extract(cart.value,'$[2]') WHERE g.price>0 AND g.owner IS NOT ?) = ?`,
      items,actor,order.items.length);
    statements.push(
      sql('UPDATE ed_wallet SET balance=balance-? WHERE id=?',sum,actor),
      sql(`INSERT INTO ed_event(actor,kind,gift,cost,time)
        SELECT owner,'sell',id,price,? FROM ed_gift WHERE owner IS NOT NULL AND id IN (${selection})`,time,items),
      sql(`UPDATE ed_wallet SET balance=balance+sales.proceeds
        FROM (SELECT owner,SUM(price) proceeds FROM ed_gift WHERE id IN (${selection}) GROUP BY owner) sales
        WHERE ed_wallet.id=sales.owner`,items),
      sql(`INSERT INTO ed_event(actor,kind,gift,cost,time)
        SELECT ?,'buy',id,price,? FROM ed_gift WHERE id IN (${selection})`,actor,time,items),
      sql(`UPDATE ed_gift SET owner=?,paid=price,price=0,rev=rev+1,acquired=? WHERE id IN (${selection})`,actor,time,items)
    );
  }else{
    if(kind==='credit'){
      reserve('1');
      statements.push(sql('UPDATE ed_wallet SET balance=balance+? WHERE id=?',cost,actor));
    }else{
      reserve('EXISTS(SELECT 1 FROM ed_gift WHERE id=? AND owner=? AND rev=? AND price<>?)',key,actor,rev,cost);
      statements.push(sql('UPDATE ed_gift SET price=?,rev=rev+1 WHERE id=?',cost,key));
    }
    statements.push(sql('INSERT INTO ed_event(actor,kind,gift,cost,time) VALUES(?,?,?,?,?)',
      actor,kind,kind==='credit'?null:key,cost,time));
  }
  try{await db.batch(statements)}
  catch(e){
    const receipt=await sql('SELECT fingerprint FROM ed_request WHERE actor=? AND nonce=?',actor,nonce).first();
    if(receipt)return receipt.fingerprint===fingerprint;
    if(/constraint/i.test(e.message))return false;
    throw e;
  }
  return true;
}
async function marketAPI(request,db){
  if(!db)return problem('Shared market is not connected.',503);
  const origin=new URL(request.url).origin;
  if(request.headers.get('X-Editions')!=='demo-v1' ||
     (request.headers.has('Origin') && request.headers.get('Origin')!==origin) ||
     (request.headers.has('Sec-Fetch-Site') && request.headers.get('Sec-Fetch-Site')!=='same-origin'))
    return problem('Use the Editions app.',403);
  const token=tokenOf(request);
  if(!token)return problem('Reopen Editions to sign in.',401);
  const actor=await actorFor(token);
  if(request.method==='GET'){
    // A normal poll reads only the account and the newest event.
    const cursor=request.headers.get('X-Editions-Cursor');
    const month=request.headers.get('X-Editions-Month');
    if(cursor && (!month || month===String(monthStart()))){
      const row=await db.prepare(`SELECT (SELECT IFNULL(max(seq),0) FROM ed_event) AS cursor
        FROM ed_wallet WHERE id=? AND expires>?`).bind(actor,now()).first();
      if(!row)return problem('Session expired. Reopen Editions.',401);
      if(String(row.cursor)===cursor)return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
    }
    const snapshot=await state(db,actor);
    return snapshot?response(snapshot):problem('Session expired. Reopen Editions.',401);
  }
  if(request.method!=='POST')return problem('Unsupported method.',405);
  if(request.headers.get('Origin')!==origin || request.headers.get('Content-Type')!=='application/json')
    return problem('Invalid request.',403);
  if(!request.headers.has('Content-Length')||Number(request.headers.get('Content-Length'))>24576)
    return problem('Invalid order size.',413);
  const order=await request.json().catch(()=>null);
  if(!validOrder(order))return problem('Invalid order.',400);
  const success=await settle(db,actor,order);
  const snapshot=await state(db,actor);
  if(!snapshot)return problem('Session expired. Reopen Editions.',401);
  return success?response(snapshot):response({error:'Listing or balance changed. Review the current price and try again.',snapshot},409);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(url.pathname==='/api/market'){
      try{return await marketAPI(request,env.DB)}
      catch(error){
        console.error('Demo market request failed');
        return problem('Market unavailable. Please try again.',503);
      }
    }
    if (request.method === 'POST' && url.pathname === '/') return check(request, env, ctx);
    if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status:405});
    if (url.pathname.startsWith('/_beta_attempts/') || url.pathname === '/_worker.js')
      return new Response(null, {status:404});
    if (/\.(css|js|json|png|txt)$/i.test(url.pathname)) {
      const file = await env.ASSETS.fetch(request);
      if (!file.headers.get('Content-Type')?.includes('text/html')) return file;
    }
    if (url.pathname !== '/') {
      url.pathname = '/';
      return Response.redirect(url.href, 302);
    }
    const asset = await env.ASSETS.fetch(new Request(new URL('/', url)));
    return new Response(request.method === 'HEAD' ? null : asset.body, {
      status:asset.status,
      headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}
    });
  }
};
