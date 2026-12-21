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
// One hundredth of simulated GRAM buys one chip. Chips never redeem for GRAM.
// The journal is authoritative, so old accounts begin at zero without a wallet migration.
const chipBalanceSQL=`(SELECT COALESCE(SUM(CASE WHEN kind='chipstake' THEN -cost ELSE cost END),0)
  FROM ed_event WHERE actor=ed_wallet.id AND kind IN ('chipload','chipgift','chipstake','chipwin'))`;
const collection=id=>id.split('-')[0];
const catalogFloors=new Map();
for(const [id,price] of catalog){
  const key=collection(id);
  catalogFloors.set(key,Math.min(price,catalogFloors.get(key)??Infinity));
}
function attachFloors(gifts){
  const listed=new Map();
  for(const g of gifts){
    if(g.mine||!g.price)continue;
    const k=collection(g.key);
    listed.set(k,Math.min(g.price,listed.get(k)??Infinity));
  }
  for(const g of gifts){
    if(!g.mine||g.price)continue;
    const k=collection(g.key);
    g.floor=listed.get(k)??catalogFloors.get(k);
    g.catalogFloor=!listed.has(k);
  }
  return gifts;
}
async function state(db,actor){
  const date=new Date(), month=monthStart(date);
  const [wallet,items,events]=await db.batch([
    db.prepare(`SELECT balance,${chipBalanceSQL} AS chips,(SELECT IFNULL(max(seq),0) FROM ed_event) AS cursor,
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
  return {...wallet.results[0],month,gifts:attachFloors(items.results),events:events.results.reverse()};
}
async function enterMarket(request,db){
  await setup(db);
  await settlePendingPoker(db);
  let token=tokenOf(request), actor=token && await actorFor(token);
  const expires=now()+lifetime;
  const existing=actor && await db.prepare('UPDATE ed_wallet SET expires=? WHERE id=? AND expires>? RETURNING id')
    .bind(expires,actor,now()).first();
  if(!existing){
    token=randomToken();
    actor=await actorFor(token);
    await db.prepare('INSERT INTO ed_wallet(id,expires) VALUES(?,?)').bind(actor,expires).run();
  }
  // Scope recovery to this browser account without exposing the wallet identifier.
  const snapshot=await state(db,actor);
  snapshot.receiptScope=(await digest('editions:receipts:'+actor)).slice(0,24);
  return {snapshot,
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
    case 'chipgift':return quote(order)&&money(order.cost)&&catalogFloors.has(collection(order.key));
    case 'chipload':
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
  if(kind==='chipload'||kind==='chipgift'){
    if(kind==='chipload'){
      reserve('EXISTS(SELECT 1 FROM ed_wallet WHERE id=? AND balance>=?)',actor,cost);
      statements.push(sql('UPDATE ed_wallet SET balance=balance-? WHERE id=?',cost,actor));
    }else{
      // Price, availability and ownership are rechecked inside the debit transaction.
      const k=collection(key);
      reserve(`EXISTS(SELECT 1 FROM ed_gift WHERE id=? AND owner=? AND price=0 AND rev=?)
        AND ?=COALESCE((SELECT MIN(price) FROM ed_gift
          WHERE id GLOB ? AND owner IS NOT ? AND price>0),?)`,key,actor,rev,cost,k+'-*',actor,catalogFloors.get(k));
      statements.push(sql('UPDATE ed_gift SET owner=NULL,price=?,paid=0,acquired=0,rev=rev+1 WHERE id=?',cost,key));
    }
    statements.push(sql('INSERT INTO ed_event(actor,kind,gift,cost,time) VALUES(?,?,?,?,?)',
      actor,kind,kind==='chipgift'?key:null,cost,time));
  }else if(kind==='buy'){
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
    await settlePendingPoker(db);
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
  if(order?.kind==='resolve'){
    if(typeof order.nonce!=='string'||!/^[a-f0-9]{32}$/.test(order.nonce))return problem('Invalid receipt.',400);
    // If the original write is still in flight, only one batch can claim the nonce.
    // A canceled nonce prevents a late conversion or creation fee after a negative answer.
    const [,receipt]=await db.batch([
      db.prepare(`INSERT INTO ed_request(actor,nonce,fingerprint,valid)
        SELECT id,?,'canceled',1 FROM ed_wallet WHERE id=? AND expires>?
        ON CONFLICT(actor,nonce) DO NOTHING`).bind(order.nonce,actor,now()),
      db.prepare("SELECT fingerprint<>'canceled' AS applied FROM ed_request WHERE actor=? AND nonce=?")
        .bind(actor,order.nonce)
    ]);
    const snapshot=await state(db,actor);
    if(!snapshot||!receipt.results.length)return problem('Reopen Editions to sign in.',401);
    return response({applied:!!receipt.results[0].applied,snapshot});
  }
  if(!validOrder(order))return problem('Invalid order.',400);
  const success=await settle(db,actor,order);
  const snapshot=await state(db,actor);
  if(!snapshot)return problem('Session expired. Reopen Editions.',401);
  return success?response(snapshot):response({error:'Listing or balance changed. Review the current price and try again.',snapshot},409);
}

// Play-only five-card draw. One versioned D1 row owns a table's entire deal.
// Never serialize that row to a browser. Only pokerView may expose cards.
const publicTables=['emerald','garnet','amethyst'];
const inviteChars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const seatLife=90;
const stakes=[100,500,1000]; // chips
const commission=5;
const tableFee=1000; // 10 GRAM in hundredths, charged once per private table
const handNames=['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush','Royal flush'];
function pokerRank(cards){
  const count=Array(13).fill(0);
  for(const card of cards)count[card%13]++;
  const ranks=count.map((_,i)=>i).filter(i=>count[i]).sort((a,b)=>count[b]-count[a]||b-a);
  const flush=cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13));
  const wheel=ranks.join()==='12,3,2,1,0';
  const straight=ranks.length===5 && (wheel || ranks[0]-ranks[4]===4);
  const group=count[ranks[0]], pair=count[ranks[1]]===2;
  const type=straight && flush?(ranks[4]===8?9:8):group===4?7:group===3 && pair?6:
    flush?5:straight?4:group===3?3:pair?2:group===2?1:0;
  // Equal types have the same number of tiebreakers. Groups precede kickers.
  const value=(straight?[wheel?3:ranks[0]]:ranks).reduce((v,n)=>v*13+n,0);
  return {name:handNames[type],score:type*13**5+value};
}
function shuffledDeck(){
  const deck=Array.from({length:52},(_,i)=>i);
  const word=new Uint32Array(1);
  for(let i=51;i>0;i--){
    const bound=2**32-2**32%(i+1);
    do{crypto.getRandomValues(word)}while(word[0]>=bound);
    const j=word[0]%(i+1);
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  return deck;
}
function finishDraw(t,time){
  if(t.players.length<2){
    t.phase='waiting';t.deck=[];t.deadline=0;
    for(const p of t.players){p.cards=[];p.done=false;p.ready=false;p.winner=false}
    return;
  }
  if(t.phase!=='draw')return;
  if(time<t.deadline && !t.players.every(p=>p.done))return;
  const scores=t.players.map(p=>pokerRank(p.cards).score);
  const best=Math.max(...scores);
  t.players.forEach((p,i)=>{
    p.winner=scores[i]===best;
    if(p.winner)p.wins++;
    p.done=true;
  });
  t.phase='result';t.deadline=0;t.deck=[];
  if(t.pot){
    const winners=t.players.filter(p=>p.winner);
    const net=t.pot-t.cut;
    winners.forEach((p,i)=>{p.payout=Math.floor(net/winners.length)+(i<net%winners.length?1:0)});
  }
}
function pokerView(t,actor,time){
  const reveal=t.phase==='result' && t.players.find(p=>p.actor===actor)?.cards.length;
  return {code:t.code,stake:t.stake,commission,pot:t.pot||0,cut:t.cut||0,phase:t.phase,round:t.round,hand:t.hand,deadline:t.deadline,time,
    players:t.players.map(p=>({
      seat:p.seat,payout:p.payout||0,mine:p.actor===actor,done:p.done,wins:p.wins,winner:p.winner,ready:!!p.ready,
      ...(p.cards.length && (reveal || p.actor===actor)?{cards:p.cards,rank:pokerRank(p.cards).name}:{})
    }))};
}
let pokerSetup;
async function pokerStorage(db){
  pokerSetup??=db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS ed_poker(code TEXT PRIMARY KEY, rev TEXT NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL) STRICT'),
    db.prepare('CREATE INDEX IF NOT EXISTS ed_poker_expiry ON ed_poker(expires)'),
    db.prepare("CREATE INDEX IF NOT EXISTS ed_poker_deadline ON ed_poker(json_extract(data,'$.deadline'))"),
    // Keep room for the largest possible win while the pot is in play.
    db.prepare(`CREATE TRIGGER IF NOT EXISTS ed_poker_headroom BEFORE UPDATE OF balance ON ed_wallet
      WHEN NEW.balance>99993999 AND NEW.balance>OLD.balance AND EXISTS(
        SELECT 1 FROM ed_poker r, json_each(r.data,'$.players') p
        WHERE json_extract(r.data,'$.phase')='draw' AND p.value->>'actor'=NEW.id
          AND NEW.balance+json_extract(r.data,'$.pot')>99999999)
      BEGIN SELECT RAISE(ABORT,'constraint: leave room for poker pot'); END`)
  ]).then(()=>true).catch(err=>{pokerSetup=null;throw err});
  await pokerSetup;
}
// The revision guard and all money movements share a single D1 transaction.
// Only the transaction that swaps the revision may post the ante or payouts.
async function commitHand(db,t,previous,opening){
  const sql=(q,...args)=>db.prepare(q).bind(...args);
  const rev=crypto.randomUUID(), time=now();
  const valid='EXISTS(SELECT 1 FROM ed_poker WHERE code=? AND rev=?)';
  const eligible=opening?` AND (SELECT COUNT(*) FROM ed_wallet WHERE id IN
    (SELECT value->>'actor' FROM json_each(?, '$.players')) AND expires>? AND ${chipBalanceSQL}>=?)=?`:'';
  const data=JSON.stringify(t);
  const args=opening?[data,time,t.stake,t.players.length]:[];
  const batch=[sql(`UPDATE ed_poker SET rev=?,data=?,expires=? WHERE code=? AND rev=?${eligible}`,
    rev,data,time+seatLife,t.code,previous,...args)];
  for(const p of t.players){
    const amount=opening?t.stake:p.payout;
    if(!amount)continue;
    // A hand already in progress before the chip release settles in its original unit.
    if(!t.chipMode && !opening)batch.push(sql('UPDATE ed_wallet SET balance=balance+? WHERE id=? AND '+valid,
      amount,p.actor,t.code,rev));
    batch.push(sql('INSERT INTO ed_event(actor,kind,cost,time) SELECT ?,?,?,? WHERE '+valid,
      p.actor,opening?'chipstake':t.chipMode?'chipwin':'payout',amount,Date.now(),t.code,rev));
  }
  const [change]=await db.batch(batch);
  return !!change.meta.changes;
}
async function resolveDue(db){
  const time=now();
  const due=await db.prepare("SELECT rev,data FROM ed_poker WHERE json_extract(data,'$.deadline') BETWEEN 1 AND ?").bind(time).all();
  for(const row of due.results){
    const t=JSON.parse(row.data);
    finishDraw(t,time);
    if(t.phase==='result')await commitHand(db,t,row.rev,false);
  }
}
async function settlePendingPoker(db){
  // A poker outage should not block login or the unrelated marketplace.
  try{await pokerStorage(db);await resolveDue(db)}
  catch{console.error('Poker settlement will retry on next sync')}
}
async function pokerAPI(request,db){
  if(!db)return problem('Tables need a shared session.',503);
  if(request.method!=='POST'||request.headers.get('Origin')!==new URL(request.url).origin||
     request.headers.get('X-Editions')!=='poker-v1'||request.headers.get('Content-Type')!=='application/json')
    return problem('Use the Editions app.',403);
  if(!request.headers.has('Content-Length')||Number(request.headers.get('Content-Length'))>512)return problem('Invalid action.',413);
  const token=tokenOf(request);
  if(!token)return problem('Reopen Editions to sign in.',401);
  const actor=await actorFor(token);
  const q=await request.json().catch(()=>null);
  if(!['sync','create','join','deal','draw','leave'].includes(q?.action))return problem('Invalid action.',400);
  const sql=(s,...args)=>db.prepare(s).bind(...args);
  if(!await sql('SELECT 1 FROM ed_wallet WHERE id=? AND expires>?',actor,now()).first())
    return problem('Reopen Editions to sign in.',401);
  await pokerStorage(db);
  await resolveDue(db);
  const creating=q.action==='create',joining=creating||q.action==='join';
  if(creating && (!stakes.includes(q.stake) || q.fee!==tableFee || typeof q.nonce!=='string' || !/^[a-f0-9]{32}$/.test(q.nonce)))
    return problem('Reopen Poker to review the table fee.',400);
  const code=creating?Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>inviteChars[n%32]).join(''):q.code;
  const isPublic=publicTables.includes(code);
  if(q.action!=='sync' && !isPublic && !(typeof code==='string' && /^[A-HJ-NP-Z2-9]{8}$/.test(code)))return problem('Enter an 8-character table code.',400);
  if(joining)await sql("DELETE FROM ed_poker WHERE expires<=? AND json_extract(data,'$.phase')!='draw'",now()).run();
  for(let retry=0;retry<5;retry++){
    const time=now();
    // Recover a seat on refresh. One browser account can occupy only one table.
    const mine=await sql(`SELECT code,rev,data FROM ed_poker WHERE expires>? AND EXISTS
      (SELECT 1 FROM json_each(data,'$.players') WHERE value->>'actor'=? AND value->>'seen'>?) LIMIT 1`,time,actor,time-seatLife).first();
    if(!mine && !joining){
      if(q.action!=='sync')return problem('Your seat expired. Join again.',409);
      const rows=await sql("SELECT data FROM ed_poker WHERE code IN (?,?,?) AND expires>?",...publicTables,time).all();
      const rooms=rows.results.map(r=>JSON.parse(r.data));
      return response({tables:publicTables.map(id=>{
        const t=rooms.find(t=>t.code===id);
        const count=t?.players.filter(p=>p.seen>time-seatLife).length||0;
        return {code:id,count,stake:stakes[publicTables.indexOf(id)],playing:count>1 && t.phase==='draw' && t.deadline>time};
      })});
    }
    if(creating && mine){
      const receipt=await sql('SELECT fingerprint FROM ed_request WHERE actor=? AND nonce=?',actor,q.nonce).first();
      if(receipt?.fingerprint==='table:'+mine.code)
        return response({table:pokerView(JSON.parse(mine.data),actor,time),snapshot:await state(db,actor)});
    }
    if(mine && q.action!=='sync' && code!==mine.code)return problem('Leave your current table first.',409);
    const row=mine || await sql('SELECT data,rev FROM ed_poker WHERE code=? AND expires>?',code,time).first();
    if(!row && !creating && !isPublic)return problem('Table not found or expired.',404);
    if(creating && row)return problem('Create another table.',409);
    const t=row?JSON.parse(row.data):{code,players:[],phase:'waiting',round:0,hand:'',deadline:0,deck:[]};
    // New stakes require fresh consent. Let any active legacy hand settle first.
    if(!t.chipMode && t.phase!=='draw'){
      for(const p of t.players)p.ready=false;
      t.chipMode=true;
      t.hand=crypto.randomUUID();
    }
    t.stake??=isPublic?stakes[publicTables.indexOf(code)]:(creating?q.stake:stakes[0]);
    if(t.phase==='draw' && t.deadline<=time){await resolveDue(db);continue}
    const before=t.players.length;
    if(t.phase!=='draw'){
      t.players=t.players.filter(p=>p.seen>time-seatLife);
      finishDraw(t,time);
    }
    const resetReady=()=>{t.hand=crypto.randomUUID();for(const p of t.players)p.ready=false};
    if(before!==t.players.length)resetReady();
    let me=t.players.find(p=>p.actor===actor);
    if(!me){
      if(!joining)continue;
      if(t.phase==='draw')return problem('Hand in progress. Try again shortly.',409);
      if(t.players.length>=6)return problem('This table is full.',409);
      const seat=[0,1,2,3,4,5].find(i=>!t.players.some(p=>p.seat===i));
      me={actor,seat,seen:time,wins:0,done:false,winner:false,cards:[]};
      t.players.push(me);resetReady();
    }
    if(time-me.seen>=25 || q.action!=='sync')me.seen=time;
    if(q.action==='leave'){
      if(t.phase==='draw')return problem('Your hand finishes automatically at zero.',409);
      t.players=t.players.filter(p=>p!==me);resetReady();
      finishDraw(t,time);
    }else if(q.action==='deal'){
      if(t.players.length<2||t.phase==='draw'||q.hand!==t.hand)
        return problem('Wait for at least two players.',409);
      if(q.unit!=='chips' || q.stake!==t.stake || q.commission!==commission || typeof q.ready!=='boolean')
        return problem('Review the stake and commission.',409);
      if(q.ready){
        const wallet=await sql(`SELECT ${chipBalanceSQL} AS chips FROM ed_wallet WHERE id=?`,actor).first();
        if(wallet.chips<t.stake)return problem('Add chips to play this hand.',409);
      }
      me.ready=q.ready;
    }else if(q.action==='draw'){
      if(t.phase!=='draw'||me.done||q.hand!==t.hand)return problem('This draw has closed.',409);
      if(!Number.isInteger(q.hold)||q.hold<0||q.hold>31)return problem('Invalid selection.',400);
      if(t.players.length===6 && q.hold.toString(2).split('1').length<3)return problem('Hold at least two cards.',400);
      me.cards=me.cards.map((c,i)=>(q.hold&(1<<i))?c:t.deck.pop());
      me.done=true;
      finishDraw(t,time);
      if(t.phase==='result'){
        if(!await commitHand(db,t,row.rev,false))continue;
        return response({table:pokerView(t,actor,time),snapshot:await state(db,actor)});
      }
    }
    if(q.action==='deal' && t.players.every(p=>p.ready)){
      t.pot=t.players.length*t.stake;
      t.cut=Math.floor(t.pot*commission/100);
      t.phase='draw';t.round++;t.hand=crypto.randomUUID();t.deadline=time+45;
      t.deck=shuffledDeck();
      for(const p of t.players){
        p.cards=t.deck.splice(0,5);p.winner=false;p.done=false;p.ready=false;p.payout=0;p.seen=time;
      }
      if(!await commitHand(db,t,row.rev,true)){
        const current=await sql('SELECT rev FROM ed_poker WHERE code=?',t.code).first();
        if(current?.rev!==row.rev)continue;
        return problem('A player needs more chips. No stakes were taken.',409);
      }
      return response({table:pokerView(t,actor,time),snapshot:await state(db,actor)});
    }
    const data=JSON.stringify(t);
    if(data!==row?.data){
      const rev=crypto.randomUUID(),expires=Math.max(...t.players.map(p=>p.seen+seatLife));
      // Recheck the membership condition in the same statement as a new seat.
      const free=`NOT EXISTS (SELECT 1 FROM ed_poker AS r,json_each(r.data,'$.players') AS p
        WHERE r.expires>? AND p.value->>'actor'=? AND p.value->>'seen'>?)`;
      const args=[time,actor,time-seatLife];
      if(creating){
        // A seat conflict, insufficient funds or a replay rolls back the entire batch.
        try{
          await db.batch([
            sql(`INSERT INTO ed_request(actor,nonce,fingerprint,valid)
              VALUES (?,?,?,EXISTS(SELECT 1 FROM ed_wallet WHERE id=? AND expires>? AND balance>=?) AND ${free})`,
              actor,q.nonce,'table:'+code,actor,time,tableFee,...args),
            sql('INSERT INTO ed_poker(code,rev,data,expires) VALUES (?,?,?,?)',code,rev,data,expires),
            sql('UPDATE ed_wallet SET balance=balance-? WHERE id=?',tableFee,actor),
            sql("INSERT INTO ed_event(actor,kind,cost,time) VALUES (?,'table',?,?)",actor,tableFee,Date.now())
          ]);
        }catch(error){
          if(!/constraint/i.test(error.message))throw error;
          const snapshot=await state(db,actor);
          if(!snapshot)return problem('Reopen Editions to sign in.',401);
          const receipt=await sql('SELECT fingerprint FROM ed_request WHERE actor=? AND nonce=?',actor,q.nonce).first();
          if(receipt && retry===0)continue;
          const message=receipt?'This request has already been processed.':
            snapshot.balance<tableFee?'Your balance is too low for the table fee.':'Table unavailable. Try again.';
          return response({error:message,snapshot},409);
        }
        return response({table:pokerView(t,actor,time),snapshot:await state(db,actor)});
      }
      let write;
      if(!row)write=sql(`INSERT OR IGNORE INTO ed_poker(code,rev,data,expires) SELECT ?,?,?,? WHERE ${free}`,code,rev,data,expires,...args);
      else if(!t.players.length)write=sql('DELETE FROM ed_poker WHERE code=? AND rev=?',t.code,row.rev);
      else write=sql('UPDATE ed_poker SET data=?,rev=?,expires=? WHERE code=? AND rev=?'+(mine?'':' AND '+free),
        data,rev,expires,t.code,row.rev,...(mine?[]:args));
      if(!(await write.run()).meta.changes)continue;
    }
    if(q.action==='leave')return response({left:true});
    const result={table:pokerView(t,actor,time)};
    if(q.action==='sync' && q.version!==t.hand+t.phase)result.snapshot=await state(db,actor);
    return response(result);
  }
  return problem('Table changed. Try again.',409);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(url.pathname==='/api/poker'){
      try{return await pokerAPI(request,env.DB)}
      catch(error){return problem('Tables unavailable. Please reconnect.',503)}
    }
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
