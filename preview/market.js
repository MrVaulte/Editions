'use strict';

// D1 supplies the shared demo. Isolated previews without a binding use a separate local journal.
// All amounts are integer hundredths of demo GRAM. No wallet or signing calls.
function createMarket({feed,art,titleOf,tint,refresh,applyFilters}){
  const sheet=document.getElementById('marketSheet');
  const start=1250000, limit=99999999;
  const storeKey='editions.market.demo.v1';
  const initial=document.querySelector('#demoState');
  const shared=Boolean(initial);
  const versions=new Map(),resale=new Set();
  let cursor=0,syncing=false,generation=0,pending=null;
  const listed=x=>resale.has(x.key);
  const samples={
    'jellybunny-45':1550,
    'lootbag-45':20700,
    'durovscap-45':71200,
    'plushpepe-45':490000,
    'heartlocket-45':1120000,
    'heartlocket-1284':999900,'heartlocket-263':890000,'heartlocket-820':1090000,
    'durovscap-2766':68550,'astralshard-7':124000,'plushpepe-751':425000,
    'lootbag-13236':18900,'toybear-2':3480,'jellybunny-88380':1275,
    'diamondring-10':8920,'swisswatch-12422':14800,'rarebird-5':7900,
    'preciouspeach-1744':36500,'heartlocket-1':2360000
  };
  // Stable sample prices, never used for valuation or real orders.
  const asks=new Map([...feed.keys()].map((key,i)=>[key,samples[key]??(425+((i*97+53)%389)*25)]));
  const price=x=>asks.get(x.key);
  let chips=0,entries=[],balance=start,turnover=0,owned=new Map(),storageOK=true,privateView=false;
  let stats;
  const formatter=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
  const amount=n=>formatter.format(n/100).replaceAll(',',"'");
  // Profile drops fractional GRAM. Show small positive amounts distinctly from zero.
  const profileAmount=n=>n>0 && n<100?'&lt;1':amount(n-n%100);
  const gram=n=>amount(n)+' GRAM';
  const diamond=size=>`<svg width="${size}" height="${size}" aria-hidden="true"><use href="#gramMark"/></svg>`;
  const unit=(n,format=amount)=>`<span class="gramUnit" aria-label="${gram(n)}">${diamond(16)}${format(n)}</span>`;
  const cash=()=>privateView?'••••••':gram(balance);
  function parse(input){
    if(!/^(?:\d{1,6}|\d{1,3}['’]\d{3})(?:[.,]\d{1,2})?$/.test(input))return NaN;
    return Math.round(Number(input.replace(/['’]/g,'').replace(',','.'))*100);
  }
  function applySnapshot(data){
    cursor=data.cursor;
    stats={month:data.month,previousTurnover:data.previousTurnover,largestTrade:data.largestTrade};
    chips=data.chips??0;balance=data.balance;turnover=data.turnover;entries=data.events;owned=new Map();
    versions.clear();asks.clear();resale.clear();
    for(const g of data.gifts){
      if(!feed.has(g.key))continue;
      versions.set(g.key,g.rev);asks.set(g.key,g.price);
      if(g.mine)owned.set(g.key,{paid:g.paid,listing:g.price,floor:g.floor,catalogFloor:g.catalogFloor});
      else if(g.secondary&&g.price)resale.add(g.key);
    }
    for(const key of basket)if(!asks.get(key)||owned.has(key))basket.delete(key);
  }
  const headers={'X-Editions':'demo-v1','Content-Type':'application/json'};
  const api='/api/market';
  async function send(options){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{return await fetch(api,{...options,signal:controller.signal,cache:'no-store'})}
    finally{clearTimeout(timer)}
  }
  const skipSync=()=>busy||stopFlight||sheet.open||document.hidden||document.activeElement?.matches('input,textarea');
  async function sync(){
    if(!shared||syncing||skipSync())return;
    const seq=generation;
    syncing=true;
    try{
      const response=await send({headers:{...headers,'X-Editions-Cursor':String(cursor),'X-Editions-Month':String(stats.month)}});
      if(!response.ok||response.status===204)return;
      const data=await response.json();
      if(seq!==generation||skipSync()||(data.cursor===cursor && data.month===stats.month))return;
      applySnapshot(data);saveBasket();refresh();
    }catch{/* Retry on resume or next poll. Writes always validate the displayed quote. */}
    finally{syncing=false}
  }
  // Save only an opaque receipt reference. Recovery never replays a spend.
  let receiptKey,receipt=null,checking=null,sending=false;
  function saveReceipt(value){
    receipt=value;
    try{
      if(value)sessionStorage.setItem(receiptKey,JSON.stringify(value));
      else sessionStorage.removeItem(receiptKey);
    }catch{}
  }
  function beginPayment(kind,nonce){
    if(receipt)return false;
    sending=true;
    saveReceipt({kind,nonce});
    return true;
  }
  function finishPayment(nonce,definite){
    if(receipt?.nonce!==nonce)return;
    sending=false;
    if(definite)saveReceipt(null);
  }
  function recoverPayment(){
    if(checking)return checking;
    if(!receipt||sending||busy)return Promise.resolve(null);
    const {nonce,kind}=receipt;
    checking=(async()=>{
      try{
        const r=await send({method:'POST',headers,body:JSON.stringify({kind:'resolve',nonce})});
        if(!r.ok)return null;
        const data=await r.json();
        if(typeof data.applied!=='boolean'||!data.snapshot)return null;
        tableSnapshot(data.snapshot);
        saveReceipt(null);
        return data.applied?(kind==='table'?'Table fee paid':'Chips added'):'No charge made';
      }catch{return null}
      finally{checking=null}
    })();
    return checking;
  }
  function paymentStatus(){
    panel('receipt','Check payment',`<p class="tradeNote">We lost the connection. Check whether the payment went through before trying again.</p>${action('resolve','Check status')}`);
    const check=sheet.querySelector('[data-market=resolve]');
    check.onclick=async()=>{
      check.disabled=true;check.textContent='Checking…';
      const result=await recoverPayment();
      if(!check.isConnected||!sheet.open)return;
      if(result){
        panel('receiptDone',result,`<div class="receipt">${line('Balance',privateView?'••••••':unit(balance))}${line('Chip balance',chipValue())}</div>${action('close','Done')}`);
      }else{
        check.disabled=false;check.textContent='Check again';
        fail('Couldn’t reach Editions. Reconnect and check again.');
      }
    };
    if(checking)check.click();
  }
  async function submitTrade(order){
    const command=JSON.stringify(order);
    if(!pending||pending.command!==command){
      const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      pending={nonce,command,body:JSON.stringify({...order,nonce})};
    }
    const funding=order.kind==='chipload'||order.kind==='chipgift';
    const {nonce}=pending;
    if(funding&&!beginPayment(order.kind,nonce)){pending=null;paymentStatus();return false}
    generation++;
    busy=true;
    const pay=sheet.querySelector('[data-market="checkout"], [data-market="confirm"]');
    if(pay)pay.textContent='Purchasing…';
    const fund=funding&&sheet.querySelector('.actionSolid');
    const caption=fund?.textContent;
    if(fund)fund.textContent='Adding chips…';
    const controls=sheet.querySelectorAll('button,input');
    for(const c of controls)c.disabled=true;
    fail('');
    const content=sheet.querySelector('.panelBody');
    const active=()=>sheet.open && content.isConnected;
    try{
      const r=await send({method:'POST',headers,body:pending.body});
      const data=await r.json();
      if(funding && (r.ok||r.status===400||r.status===409))finishPayment(nonce,true);
      if(r.ok||r.status===409){
        pending=null;
        applySnapshot(r.ok?data:data.snapshot);
        saveBasket();refresh();
        if(!active())return false;
        if(!r.ok){
          if(order.kind.startsWith('chip')){
            const gift=order.kind==='chipgift';
            panel('conflict',gift?'Quote changed':'Balance changed',
              '<p class="tradeNote">'+(gift?'Review the current gift and floor price.':'Check your available balance and choose an amount.')+'</p>'+
              action(gift?'chipgift':'chipgram','Review'));
            return false;
          }
          panel('conflict','Market updated','<p class="tradeNote">The listing or balance changed. Check the latest price before confirming again.</p>'+action('close','Back to market'));
          return false;
        }
        return true;
      }
      if(active())fail(data.error||'Unable to trade. Please try again.');
    }catch{
      if(active())fail('Could not confirm the result. Retry this order or check Activity.');
    }finally{
      busy=false;
      if(fund)fund.textContent=caption;
      if(funding){
        pending=null;
        if(receipt?.nonce===nonce){
          finishPayment(nonce,false);
          if(active())paymentStatus();
        }
      }
      if(pay)pay.textContent='Purchase';
      for(const c of controls)c.disabled=false;
    }
    return false;
  }
  const purchase=ids=>({kind:'buy',items:ids.map(key=>({key,rev:versions.get(key),cost:asks.get(key)}))});
  function record(e){
    const {kind,key,cost,time}=e;
    if(!Number.isSafeInteger(time)||time<=0||time>8640000000000000||!Number.isSafeInteger(cost)||cost<0||cost>limit)return false;
    const holding=owned.get(key);
    if(kind==='credit' && cost && balance+cost<=limit)balance+=cost;
    else if(kind==='buy' && feed.has(key) && !holding && cost && cost<=balance){
      balance-=cost;
      owned.set(key,{paid:cost,listing:0});
    }else if(kind==='list' && holding && cost && holding.listing!==cost)holding.listing=cost;
    else if(kind==='remove' && holding?.listing && !cost)holding.listing=0;
    else return false;
    if(kind==='buy')turnover+=cost;
    entries.push(e);
    return true;
  }
  function load(){
    if(!storageOK)return;
    try{
      const data=JSON.parse(localStorage.getItem(storeKey)||'[]');
      if(!Array.isArray(data))throw Error();
      const old=[entries,owned,balance,turnover];
      entries=[];owned=new Map();balance=start;turnover=0;
      if(!data.every(e=>e && record(e))){
        [entries,owned,balance,turnover]=old;
        throw Error();
      }
    }catch{storageOK=false}
  }
  if(!shared)load();
  try{privateView=localStorage.getItem(storeKey+'.hide')==='1'}catch{}
  const basketKey=storeKey+(shared?'.sharedBasket':'.basket');
  const basket=new Set();
  function loadBasket(){
    try{
      const data=JSON.parse(localStorage.getItem(basketKey)||'[]');
      basket.clear();
      if(Array.isArray(data))for(const id of data)if(feed.has(id)&&!owned.has(id))basket.add(id);
    }catch{}
  }
  loadBasket();
  if(shared){
    const snapshot=JSON.parse(initial.textContent);
    receiptKey=storeKey+'.receipt.'+snapshot.receiptScope;
    try{
      const saved=JSON.parse(sessionStorage.getItem(receiptKey));
      if(['chipload','chipgift','table'].includes(saved?.kind)&&/^[a-f0-9]{32}$/.test(saved.nonce))receipt=saved;
    }catch{}
    applySnapshot(snapshot);
    initial.remove();
    setInterval(sync,8000);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('focus',sync);
    sheet.addEventListener('close',sync);
  }
  window.addEventListener('storage',e=>{
    if(shared){
      if(!busy && !sheet.open && (e.key===basketKey||e.key===null)){
        loadBasket();
        for(const key of basket)if(!asks.get(key))basket.delete(key);
        syncBasket();
      }
      return;
    }
    if(e.key===storeKey||e.key===null){load();loadBasket();refresh()}
    else if(e.key===basketKey){loadBasket();syncBasket()}
    else return;
    if(sheet.open && current==='basket')reviewBasket();
  });
  const symbols={
    lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    basket:'<path d="M7 9 10.2 3.5M17 9l-3.2-5.5M3 9h18a1 1 0 0 1 .96 1.3l-2.22 8a3.1 3.1 0 0 1-3 2.2H7.26a3.1 3.1 0 0 1-3-2.2l-2.22-8A1 1 0 0 1 3 9ZM9.4 13l.5 3.5m4.7-3.5-.5 3.5"/>',
    add:'<path d="M5 12h14M12 5v14"/>',
    eye:'<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    hide:'<path d="M3 3l18 18M9 5.5Q16 3 22 12l-3 3.8M6 7Q3 10 2 12q5.5 9 14 6M10 10a3 3 0 0 0 4 4"/>'
  };
  Object.assign(icons,symbols);
  function wallet(includeNotice=true,format=amount){
    return `<button class="vaultPill vaultTotal" data-market="balance" aria-label="Balance ${cash()}">${diamond(21)}<b>${privateView?'••••••':format(balance)}</b></button>
      ${storageOK||!includeNotice?'':'<p class="localNotice">Activity lasts only for this session.</p>'}`;
  }
  // Thresholds use the same integer hundredths as trades.
  const tiers=[
    {name:'Collector',start:0,feature:'Gifts owned'},
    {name:'Curator',start:100000,feature:'Cost of gifts owned'},
    {name:'Patron',start:1000000,feature:'Total asking price'},
    {name:'Legend',start:10000000,feature:'Largest single trade'}
  ];
  const rank=()=>tiers.reduce((current,t,i)=>turnover>=t.start?i:current,0);
  function tradeStats(){
    if(shared)return stats;
    const date=new Date(),y=date.getUTCFullYear(),m=date.getUTCMonth();
    const month=Date.UTC(y,m,1),previous=Date.UTC(y,m-1,1);
    let previousTurnover=0,largestTrade=0;
    for(const e of entries){
      if(e.kind!=='buy' && e.kind!=='sell')continue;
      if(e.time>=previous && e.time<month)previousTurnover+=e.cost;
      largestTrade=Math.max(largestTrade,e.cost);
    }
    return {month,previousTurnover,largestTrade};
  }
  function profileFunds(){
    const level=tiers[rank()].name;
    const value=privateView?'••••••':profileAmount(turnover);
    return `<section class="profileFunds" aria-label="Account">
      ${wallet(true,profileAmount)}
      <div class="profileStats">
        <button class="profileLevel" data-market="level" aria-haspopup="dialog" aria-label="Level ${level}">${level}</button>
        <button class="profileVolume" data-market="volume" aria-haspopup="dialog" aria-label="Turnover ${privateView?'hidden':gram(turnover)}"><strong>${diamond(16)}${value}</strong></button>
      </div>
    </section>`;
  }
  function quote(x,inPortfolio=false){
    const item=owned.get(x.key);
    if(!item)return price(x)?unit(price(x),inPortfolio?profileAmount:amount):'<span class="ownedText">Not listed</span>';
    if(inPortfolio)return `<span class="ownedText"><span class="giftLabel">${item.listing?'Listed':'Paid'}</span>${unit(item.listing||item.paid,profileAmount)}</span>`;
    return item.listing?`<span class="ownedText">Listed · ${gram(item.listing)}</span>`:'<span class="ownedText">In portfolio</span>';
  }
  function controls(x){
    const id=x.key, name=titleOf(x);
    return `<div class="tileActions">
      <button class="tilePrice" data-market="buy" data-key="${id}" aria-label="Review ${name} for ${gram(price(x))}">${unit(price(x))}</button>
      <button class="basketToggle" data-market="toggle" data-key="${id}" aria-label="Add ${name} to basket" aria-pressed="${basket.has(id)}">${icon('basket',21)}${icon('check',20)}</button>
    </div>`;
  }
  const total=()=>[...basket].reduce((sum,id)=>sum+asks.get(id),0);
  function syncBasket(){
    const btn=app.querySelector('.basketTotal');
    if(!btn)return;
    const count=basket.size;
    btn.disabled=!count;
    if(count){
      btn.setAttribute('aria-label',`View basket, ${count} ${count===1?'collectible':'collectibles'}, ${gram(total())}`);
      btn.innerHTML=unit(total());
    }
    for(const toggle of app.querySelectorAll('.basketToggle')){
      const pressed=basket.has(toggle.dataset.key);
      if(pressed!==(toggle.getAttribute('aria-pressed')==='true'))toggle.setAttribute('aria-pressed',String(pressed));
    }
  }
  function saveBasket(){
    try{localStorage.setItem(basketKey,JSON.stringify([...basket]))}catch{}
    syncBasket();
  }
  function changeBasket(id,remove){
    if(remove||owned.has(id))basket.delete(id);
    else if(feed.has(id))basket.add(id);
    saveBasket();
    telegram?.HapticFeedback?.selectionChanged?.();
  }
  function trade(x){
    const item=owned.get(x.key);
    if(!item&&!price(x))return '<div class="tradeBar">Not listed for sale</div>';
    const label=item?(item.listing?'Asking price':'Paid'):'Price';
    return `<div class="tradeBar"><div><small>${label}</small>${unit(item?.listing||item?.paid||price(x))}</div>
      <button class="actionSolid" data-market="${item?'list':'buy'}" data-key="${x.key}">${item?(item.listing?'Edit listing':'List for sale'):'Buy now'}</button></div>`;
  }
  let current='',target=null,prior='',busy=false;
  const action=(key,text)=>`<button class="actionSolid" data-market="${key}">${text}</button>`;
  const line=(k,v)=>`<div class="receiptLine"><span>${k}</span><b>${v}</b></div>`;
  function summary(x){
    return `<div class="dealItem"><span class="dealArt" style="${tint(x)}">${art(x)}</span><div><b>${titleOf(x)}</b>
      <small>${esc(x.sample.model)} · ${esc(x.sample.backdrop)}</small></div></div>`;
  }
  function panel(mode,title,html,backTo=''){
    sheet.dataset.mode=mode;
    current=mode; prior=backTo;
    sheet.innerHTML=`<div class="panelHead">${backTo?`<button data-market="prev" aria-label="Previous">${icon('back')}</button>`:'<span></span>'}
      <h2 id="marketHeading" tabindex="-1">${title}</h2><button data-market="close" aria-label="Close">${icon('close',18)}</button></div>
      <div class="panelBody">${html}<p class="tradeError" role="alert"></p></div>`;
    if(!sheet.open)sheet.showModal();
    sheet.querySelector('h2').focus({preventScroll:true});
    sheet.scrollTop=0;fit();
  }
  function fit(){
    if(!sheet.open)return;
    const v=window.visualViewport;
    const keyboard=v?Math.max(0,innerHeight-v.height-v.offsetTop):0;
    sheet.style.setProperty('--kb',keyboard+'px');
    sheet.style.setProperty('--vh',(v?.height||innerHeight)+'px');
  }
  window.visualViewport?.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('scroll',fit);
  function detailAmount(n){
    return privateView?'<span class="masked">••••••</span>':unit(n,profileAmount);
  }
  function turnoverPanel(){
    const {month,previousTurnover}=tradeStats();
    const label=new Date(month-1).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
    panel('volume','Turnover',`
      <div class="volumeHero">${detailAmount(turnover)}<small>All time · GRAM</small></div>
      <div class="monthLine"><div>Last month<small>${label} · UTC</small></div>${detailAmount(previousTurnover)}</div>
      <p class="statNote">Turnover adds up your completed purchases and sales. Top-ups and listings don’t count.</p>`);
  }
  function levelPanel(){
    const index=rank(),tier=tiers[index],next=tiers[index+1];
    const fraction=next?(turnover-tier.start)/(next.start-tier.start):1;
    const percent=next?Math.floor(fraction*10000)/100:100;
    const holdings=[...owned.values()];
    const metrics=[owned.size,
      holdings.reduce((sum,g)=>sum+g.paid,0),
      holdings.reduce((sum,g)=>sum+g.listing,0),
      tradeStats().largestTrade];
    const features=tiers.slice(0,index+2).map((t,i)=>{
      const locked=i>index;
      return `<div class="levelFeature${locked?' locked':''}">
        <span>${locked?icon('lock',15):icon('check',15)}${t.feature}</span>
        ${locked?`<small>At ${t.name}</small>`:i===0?`<b>${metrics[i]}</b>`:detailAmount(metrics[i])}
      </div>`;
    }).join('');
    const caption=privateView?'Turnover is hidden':next?
      `${amount(Math.ceil((next.start-turnover)/100)*100)} GRAM to ${next.name}`:'Highest level reached';
    panel('level','Level',`
      <div class="tierNames"><b>${tier.name}</b><span>${next?.name||'Max'}</span></div>
      ${privateView?'':`<div class="tierTrack" role="progressbar" aria-label="Level progress" aria-valuenow="${percent}" aria-valuetext="${caption}">
        <span style="width:${percent}%"></span></div>`}
      <div class="tierCaption"><span>${caption}</span>${next&&!privateView?detailAmount(next.start):''}</div>
      <h3 class="featuresTitle">Features</h3>${features}
      <p class="statNote">Your level is based on all-time turnover.</p>`);
  }
  const chipText=n=>formatter.format(n).replaceAll(',',"'");
  const chipAmount=n=>chipText(n)+(n===1?' chip':' chips');
  const chipValue=()=>privateView?'••••••':chipText(chips);
  function addChips(source='gram',needed=10000){
    if(receipt)return paymentStatus();
    if(!shared){panel('chips','Add chips','<p class="tradeNote">Open Editions online to add chips.</p>');return}
    const gifts=[...owned].filter(([,g])=>!g.listing&&g.floor>0);
    const tabs=`<div class="chipTabs">${['gram','gift'].map(id=>`<button data-market="chip${id}" aria-pressed="${source===id}">${id==='gram'?diamond(17)+' Balance':'Gifts'}</button>`).join('')}</div>`;
    const list=gifts.map(([id,g])=>{
      const x=feed.get(id);
      return `<button type="button" class="chipGift" data-market="chipQuote" data-key="${id}">
        <span class="dealArt" style="${tint(x)}">${art(x)}</span>
        <span><b>${titleOf(x)}</b><small>${g.catalogFloor?'Catalog floor':'Floor'} · ${unit(g.floor)}</small></span>
        <strong>+${chipText(g.floor)}</strong></button>`;
    }).join('');
    const message=owned.size?'Unlist a gift in your portfolio to convert it.':'Your unlisted gifts will appear here.';
    panel('chips','Add chips',tabs+(source==='gift'?
      `<div class="chipGifts">${list||`<p class="tradeNote">${message}</p>`}</div>`:
      `<form class="valueForm chipForm">
        <label>Amount<span>${diamond(20)}<input name="amount" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="10" aria-label="GRAM to convert" value="${needed/100}" required></span></label>
        <div class="quickAmounts">${[10,100,200,500].map(n=>`<button type="button" data-amount="${n}">${n}</button>`).join('')}</div>
        <div class="receipt">${line('Available',privateView?'••••••':unit(balance))}${line('You receive','<span id="chipPreview" aria-live="polite"></span>')}</div>
        <p class="tradeNote">${unit(100)} = 100 chips<br>Play chips can’t be converted back.</p>
        <button class="actionSolid" type="submit">Add chips</button>
      </form>`));
    const input=sheet.querySelector('.chipForm input');
    if(input){
      input.oninput=()=>{
        const cost=parse(input.value);
        sheet.querySelector('#chipPreview').textContent=cost>0?chipAmount(cost):'—';
        fail(input.value && !(cost>0)?'Enter a positive amount with up to two decimal places.':cost>balance?'Choose an amount within your balance.':'');
        sheet.querySelector('.chipForm button[type=submit]').disabled=!(cost>0&&cost<=balance);
      };
      input.oninput();
    }
  }
  function giftQuote(x){
    const g=owned.get(x.key);
    if(!g?.floor||g.listing)return addChips('gift');
    const order={kind:'chipgift',key:x.key,rev:versions.get(x.key),cost:g.floor};
    panel('chipQuote','Convert gift',`${summary(x)}<div class="receipt">
      ${line(g.catalogFloor?'Catalog floor':'Collection floor',unit(g.floor))}${line('You receive',chipAmount(g.floor))}</div>
      <p class="tradeNote">${g.catalogFloor?'No other listing is available. The catalog floor applies.':'Based on the lowest listing from another seller.'} This gift will leave your portfolio and return to the market. Conversion is final.</p>
      ${action('convertGift','Convert for '+chipAmount(g.floor))}`,'chipgift');
    sheet.querySelector('[data-market=convertGift]').onclick=()=>fundChips(order);
  }
  async function fundChips(order){
    if(busy||!shared)return;
    if(!await submitTrade(order))return;
    panel('chipsAdded','Chips added',`<div class="successIcon">${icon('check',28)}</div>
      <div class="receipt">${line('Added','+'+chipAmount(order.cost)) }${line('Chip balance',chipValue())}</div>${action('close','Done')}`);
  }

  function prizeArt(key){
    const x=feed.get(key);
    return x?`<span class="dealArt" title="${titleOf(x)}" style="${tint(x)}">${art(x)}</span>`:'';
  }
  const bonusField=value=>`<label class="pkBonus"><span>Extra prize</span><span>${diamond(18)}<input name="bonus" aria-label="Extra GRAM prize" autocomplete="off" inputmode="decimal" maxlength="10" value="${value?value/100:''}" placeholder="0"></span></label>`;
  function contributionLimit(available){
    const value=sheet.querySelector('[name=bonus]').value.trim();
    const bonus=value?parse(value):0;
    const error=!Number.isFinite(bonus)?'Use up to two decimal places.':bonus>available?'Insufficient balance for this prize.':'';
    sheet.querySelector('.tradeError').textContent=error;
    return error?null:bonus;
  }
  function prizePanel(t,save){
    const editable=t.phase==='waiting';
    const mine=t.gifts.filter(g=>g.mine).map(g=>g.key);
    const chosen=new Set(mine);
    const gifts=[...owned].filter(([,g])=>!g.listing);
    const rows=t.gifts.map(g=>`<div class="chipGift">${prizeArt(g.key)}
      <span><b>${feed.has(g.key)?titleOf(feed.get(g.key)):'Gift'}</b><small>${g.mine?'Your contribution':'Seat '+(g.seat+1)}</small></span></div>`).join('');
    const list=gifts.map(([key])=>`<button class="chipGift pkPick" data-gift="${key}" aria-pressed="${chosen.has(key)}">
      ${prizeArt(key)}<span><b>${titleOf(feed.get(key))}</b><small>${esc(feed.get(key).sample.model)}</small></span><i aria-hidden="true"><svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M2.5 8.5 6 12 13.5 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>`).join('');
    const payout=t.phase==='complete'?'Winner receives':'First prize';
    panel('prizes','Prize pool',`<div class="pkEventName">${esc(t.name||'Tournament')}</div><div class="receipt">${line('Entries',chipAmount(t.prize+t.fee-t.bonus))}${line('Commission · 5%',chipAmount(t.fee))}${line('Converted entries',unit(t.prize-t.bonus))}${t.bonus?line('Extra prizes',unit(t.bonus)):''}${line(payout,t.awardUnit==='chips'?chipAmount(t.prize):unit(t.prize))}</div>
      ${rows?`<div class="chipGifts">${rows}</div>`:''}
      ${editable?`${bonusField(t.myBonus)}<h3 class="featuresTitle">Your gifts</h3><p class="tradeNote">Add an amount, up to three gifts, or both. Your contribution locks when play starts.</p>
      <div class="chipGifts">${list||'<p class="tradeNote">Your unlisted gifts will appear here.</p>'}</div>
      ${action('savePool','Update pool')}`:
      '<p class="tradeNote">The last player with chips wins the pool. Blinds rise every five hands.</p>'+action('close','Done')}`);
    const submit=sheet.querySelector('[data-market=savePool]');
    if(!submit)return;
    const update=()=>{
      const unlisted=[...chosen].filter(key=>gifts.some(([id])=>id===key));
      const bonus=contributionLimit(balance);
      const same=bonus===t.myBonus&&unlisted.length===mine.length&&unlisted.every(key=>mine.includes(key));
      submit.textContent=same?'Done':bonus||unlisted.length?'Update prize pool':'Remove contribution';
      submit.disabled=bonus===null;
      submit.dataset.unchanged=String(same);
      for(const row of sheet.querySelectorAll('.pkPick')){
        const on=chosen.has(row.dataset.gift);
        row.setAttribute('aria-pressed',String(on));
        row.disabled=!on&&unlisted.length>=3;
      }
    };
    for(const row of sheet.querySelectorAll('.pkPick')){
      const key=row.dataset.gift;
      row.onclick=()=>{if(chosen.has(key))chosen.delete(key);else chosen.add(key);update()};
    }
    sheet.querySelector('[name=bonus]').oninput=update;
    update();
    submit.onclick=()=>{
      const bonus=contributionLimit(balance);
      if(bonus===null)return;
      sheet.close();
      if(submit.dataset.unchanged==='true')return;
      save(gifts.filter(([key])=>chosen.has(key)).map(([key])=>({key,rev:versions.get(key)})),bonus);
    };
  }
  function reviewTable(fee,variant,confirm){
    if(receipt)return paymentStatus();
    if(!shared){panel('table','Private table','<p class="tradeNote">Reopen Editions to connect to multiplayer.</p>');return}
    const left=balance-fee;
    const options=globalThis.EditionRules.tournaments;
    const gifts=[...owned].filter(([,g])=>!g.listing).map(([key])=>({key,rev:versions.get(key)}));
    const pick=gifts.map(({key})=>`<button type="button" class="pkOffer" aria-pressed="false" aria-label="${titleOf(feed.get(key))}">${prizeArt(key)}<span>#${feed.get(key).sample.serial}</span></button>`).join('');
    panel('table','Private tournament',`
      <label class="pkName">Tournament name<input name="tournament" maxlength="24" autocomplete="off" placeholder="Emerald Open"></label>
      <fieldset class="pkStakes"><legend>Buy-in · chips</legend>
        ${options.map(({stake:v})=>`<label><input type="radio" name="stake" value="${v}" ${v===10000?'checked':''}><span>${chipText(v)}</span></label>`).join('')}
      </fieldset>
      <div class="pkForecast"></div>
      ${bonusField(0)}
      <div class="pkOfferTitle">Gift prizes <small>Optional · <b>0</b> / 3</small></div>
      ${pick?`<div class="pkOffers">${pick}</div>`:'<div class="pkNone">Unlisted gifts from your profile will appear here.</div>'}
      <div class="receipt">
      ${line('Game',variant==='omaha'?'Pot-limit Omaha':'No-limit Hold’em')}${line('Creation fee',unit(fee))}
      ${line(left>=0?'Balance after creation':'Additional funds needed',privateView?'••••••':unit(Math.abs(left)))}</div>
      <p class="tradeNote">100 chips = ${unit(100)}. The winner gets 95% of entries in simulated funds, plus all extras. Extras lock at the start.</p>
      ${left<0?action('credit','Add funds'):action('createTable','Create Table '+unit(fee))}`);
    const name=sheet.querySelector('[name=tournament]');
    const selected=()=>Number(sheet.querySelector('[name=stake]:checked').value);
    const forecast=()=>{
      const stake=selected();
      name.placeholder=options.find(t=>t.stake===stake).name;
      const bonus=left>=0?contributionLimit(left):0;
      const submit=sheet.querySelector('[data-market=createTable]');
      if(submit)submit.disabled=bonus===null;
      sheet.querySelector('.pkForecast').innerHTML=(stake/200)+' big blinds · '+unit(stake*6*95/100+(bonus||0))+' at 6 seats';
    };
    sheet.querySelector('[name=bonus]').oninput=forecast;
    sheet.querySelector('.pkStakes').onchange=forecast;
    forecast();
    const chosen=new Set(),buttons=sheet.querySelectorAll('.pkOffer');
    buttons.forEach((b,i)=>b.onclick=()=>{
      if(chosen.has(i))chosen.delete(i);else if(chosen.size<3)chosen.add(i);
      sheet.querySelector('.pkOfferTitle b').textContent=chosen.size;
      for(const [j,btn] of buttons.entries()){
        btn.setAttribute('aria-pressed',String(chosen.has(j)));
        btn.disabled=chosen.size===3&&!chosen.has(j);
      }
    });
    const create=sheet.querySelector('[data-market=createTable]');
    if(create)create.onclick=()=>{
      if(/[<>]/.test(name.value)){sheet.querySelector('.tradeError').textContent='Remove angle brackets from the name.';name.focus();return}
      const bonus=contributionLimit(left);
      if(bonus===null)return;
      create.disabled=true;
      const stake=selected(),title=name.value.trim();
      sheet.close();
      confirm(stake,title,[...chosen].map(i=>gifts[i]),bonus);
    };
  }
  function tableSnapshot(data){
    if(busy||data.cursor<cursor)return;
    generation++;
    applySnapshot(data);saveBasket();refresh();
  }
  function activity(){
    const transactions=entries.slice().reverse().map(e=>{
      const x=feed.get(e.key);
      const note=({chipload:'GRAM to chips',chipgift:'Gift to chips',chipstake:'Poker buy-in',chipwin:'Poker prize',prizeFund:'Extra prize',prizeIn:'Tournament entry',prizeWon:'Tournament prize',ante:'Poker stake',payout:'Poker payout',table:'Private poker table',credit:'Added GRAM',buy:'Purchased',sell:'Sold',list:'Listed',remove:'Unlisted'})[e.kind];
      const when=new Date(e.time).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
      const symbol=['table','ante','payout','prizeFund','chipload','chipstake','chipwin'].includes(e.kind)?icon('poker',22):e.kind==='credit'?icon('add',22):art(x);
      const value=e.kind.startsWith('chip')&&e.kind!=='chipload'?
        (e.kind==='chipstake'?'−':'+')+chipAmount(e.cost):
        (['buy','table','ante','chipload','prizeFund'].includes(e.kind)?'−':['sell','credit','payout'].includes(e.kind)?'+':'')+(e.cost?gram(e.cost):'');
      return `<div class="eventRow">${symbol}<div><b>${x?titleOf(x):note}</b><small>${x?note+' · ':''}${when}</small></div><strong>${value}</strong></div>`;
    }).join('');
    panel('activity','Activity',`<div class="receipt">${line(`<button class="privacyToggle" data-market="privacy" aria-label="${privateView?'Show':'Hide'} balance">Balance ${icon(privateView?'hide':'eye',16)}</button>`,cash())}${line('In portfolio',owned.size)}</div>
      <div class="journal">${transactions}<div class="eventRow">${diamond(22)}<div><b>Opening balance</b></div><strong>+${gram(start)}</strong></div></div>
      <p class="tradeNote">${shared?'This account is tied to this browser. Clearing cookies removes access.':'Purchases and listings stay on this device.'}</p>${action('credit','Add GRAM')}`);
  }
  const purchaseNote='<p class="tradeNote">Simulated purchase. No real funds or gifts move.</p>';
  function review(x){
    if(owned.has(x.key)){panel('owned','Already in portfolio',summary(x)+action('close','Done'));return}
    if(!price(x)){panel('unavailable','Not listed',summary(x)+action('close','Done'));return}
    const cost=price(x),diff=balance-cost;
    panel('buy','Review purchase',`${summary(x)}<div class="receipt">
      ${line('Price',gram(cost))}${line('Available',cash())}
      ${line(diff>=0?'Balance after purchase':'Additional funds needed',privateView?'••••••':gram(Math.abs(diff)))}</div>
      ${purchaseNote}
      ${diff<0?action('credit','Add GRAM'):action('confirm','Purchase')}`);
  }
  function reviewBasket(){
    if(!basket.size){sheet.close();app.querySelector('.findGift')?.focus({preventScroll:true});return}
    const cost=total();
    const rows=[...basket].map(id=>{
      const x=feed.get(id);
      return `<div class="basketRow"><span class="dealArt" style="${tint(x)}">${art(x)}</span>
        <div><b>${titleOf(x)}</b>${unit(price(x))}</div>
        <button data-market="drop" data-key="${id}" aria-label="Remove ${titleOf(x)} from basket">${icon('close',17)}</button></div>`;
    }).join('');
    panel('basket','Basket',`<div class="basketRows">${rows}</div>
      <div class="basketSum"><span>Total</span>${unit(cost)}</div>
      ${purchaseNote}
      ${cost>balance?action('credit','Add GRAM'):action('checkout','Purchase')}`);
  }
  async function checkout(){
    if(busy||current!=='basket'||!basket.size)return;
    const cost=total(), ids=[...basket];
    if(shared){
      if(!await submitTrade(purchase(ids)))return;
    }else{
      load();
      if(ids.some(id=>owned.has(id))||cost>balance){
        for(const id of owned.keys())basket.delete(id);
        saveBasket();refresh();reviewBasket();return;
      }
      const time=Date.now();
      for(const key of ids)record({kind:'buy',key,cost:asks.get(key),time});
      basket.clear();
      persist();
    }
    deliver(ids);
  }
  // Preserve checkout order even when the ledger returns the batch in catalog order.
  let recent=[],stopFlight=null;
  function portfolioKeys(){
    return [...new Set([...recent.filter(key=>owned.has(key)),...[...owned.keys()].reverse()])];
  }
  function deliver(ids){
    recent=ids;
    const animate=!reducedMotion.matches && Element.prototype.animate && !document.hidden;
    const sources=animate?[...sheet.querySelectorAll('.dealArt')]:[];
    const bounds=sheet.querySelector('.basketRows')?.getBoundingClientRect();
    const starts=sources.map(node=>node.getBoundingClientRect());
    sheet.close();
    go('#/profile');
    const heading=app.querySelector('.profileHead h2');
    heading.tabIndex=-1;
    heading.setAttribute('aria-label',`Portfolio, ${ids.length} ${ids.length===1?'gift':'gifts'} added`);
    heading.focus({preventScroll:true});
    try{telegram?.HapticFeedback?.notificationOccurred?.('success')}catch{}
    const rows=app.querySelectorAll('.portfolioList .profileTile');
    // Keep the first purchased square above the tab bar on short screens.
    const bottom=document.querySelector('#sections').getBoundingClientRect().top;
    const overflow=rows[0]?.getBoundingClientRect().bottom+12-bottom;
    if(overflow>0)scrollBy(0,overflow);
    if(!animate)return;

    // Limit composited layers on small phones. Additional gifts arrive with the grid.
    const tiles=[];
    for(let i=0;i<ids.length && tiles.length<6;i++){
      const row=rows[i],from=starts[i];
      if(!from || row?.dataset.open!==ids[i])continue;
      const to=row.getBoundingClientRect();
      tiles.push({row,from,to,node:sources[i].cloneNode(true)});
    }
    if(!tiles.length)return;
    const layer=document.createElement('div');
    layer.className='purchaseFlight';
    layer.setAttribute('aria-hidden','true');
    const veil=document.createElement('div');
    layer.append(veil);
    document.body.append(layer);
    const animations=[];
    const finish=()=>{
      if(stopFlight!==finish)return;
      stopFlight=null;
      for(const a of animations)a.cancel();
      layer.remove();
      window.removeEventListener('resize',finish);
      document.removeEventListener('visibilitychange',finish);
    };
    stopFlight=finish;
    window.addEventListener('resize',finish);
    document.addEventListener('visibilitychange',finish);
    try{
      animations.push(veil.animate([{opacity:.95},{opacity:.82,offset:.36},{opacity:0}],{duration:880,fill:'both'}));
      const spacing=Math.min(84,(innerWidth-106)/Math.max(1,tiles.length-1));
      tiles.forEach(({node,from,to,row},i)=>{
        const slot=i-(tiles.length-1)/2;
        const x=from.left+from.width/2;
        const y=bounds?Math.max(bounds.top,Math.min(bounds.bottom,from.top+from.height/2)):from.top+from.height/2;
        const cx=innerWidth/2+slot*spacing,cy=innerHeight*.36+Math.abs(slot)*11;
        const dx=to.left+to.width/2,dy=Math.min(innerHeight+45,to.top+to.height/2);
        // Long orders travel as a stack with a count for the remaining items.
        if(i===tiles.length-1 && ids.length>tiles.length){
          const extra=document.createElement('span');
          extra.className='flightCount';
          extra.textContent='+'+(ids.length-tiles.length);
          node.append(extra);
        }
        const delay=i*65,scale=to.width/from.width;
        node.style.width=node.style.height=from.width+'px';
        const img=node.querySelector('img');
        if(img)img.loading='eager';
        layer.append(node);
        const pose=(x,y,s,angle=0)=>`translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(${angle}deg) scale(${s})`;
        const ease='cubic-bezier(.22,.75,.22,1)';
        const lift=Math.min(1.34,spacing/54+.24);
        animations.push(node.animate([
          {transform:pose(x,y,1),easing:ease},
          {transform:pose(cx,cy,lift,slot*8-3),offset:.40,easing:'ease-in-out'},
          {transform:pose(cx,cy-7,lift*.96,slot*7+1),offset:.52,easing:'cubic-bezier(.42,0,.2,1)'},
          {transform:pose(dx,dy+3,scale*.93),offset:.9,easing:'ease-out'},
          {transform:pose(dx,dy,scale)}
        ],{duration:980,delay,fill:'both'}));
        animations.push(row.animate([
          {opacity:0,transform:'scale(.89)'},
          {opacity:1,transform:'scale(1.015)',offset:.74},
          {opacity:1,transform:'none'}
        ],{duration:310,delay:delay+765,fill:'backwards',easing:'ease-out'}));
        animations.push(node.animate([{opacity:1},{opacity:0}],{delay:delay+858,duration:125,fill:'forwards'}));
      });
      Promise.all(animations.map(a=>a.finished)).then(finish,finish);
    }catch{finish()}
  }
  function previousPanel(){
    if(prior==='chipgift')addChips('gift');
    else if(prior==='balance')showBalance();
    else if(prior==='basket')reviewBasket();
    else if(prior==='buy')review(target);
    else activity();
  }
  function amountPanel(kind,previous){
    const item=owned.get(target?.key),listing=kind==='list';
    if(listing&&!item)return;
    const due=previous==='basket'?total():previous==='buy'?price(target):0;
    const gap=Math.max(0,due-balance);
    const startValue=listing?((item.listing||item.paid)/100).toString():gap?(gap/100).toString():'';
    panel(kind,listing?(item.listing?'Edit listing':'List for sale'):'Add GRAM',`
      ${listing?summary(target):line('Available',cash())}
      <form class="valueForm">
        <label>${listing?'Asking price':'Amount'}<span><input name="amount" inputmode="decimal" autocomplete="off" maxlength="10" placeholder="0.00" value="${startValue}"><b>GRAM</b></span></label>
        ${listing?'':`<div class="quickAmounts">${[100,500,1000,5000].map(n=>`<button type="button" data-amount="${n}">${amount(n*100)}</button>`).join('')}</div>`}
        <p class="tradeNote">${listing?(shared?'Anyone in the beta can buy this gift at your asking price. Sales use simulated GRAM.':'Only you can see this listing.'):'Simulated funds only. No payment or wallet connection is required.'}</p>
        <button class="actionSolid" type="submit">${listing?(item.listing?'Update listing':'Create listing'):'Add to balance'}</button>
      </form>${listing&&item.listing?'<button class="withdrawListing" data-market="remove">Remove listing</button>':''}`,previous);
  }
  const fail=text=>{sheet.querySelector('.tradeError').textContent=text};
  function persist(){
    busy=true;
    try{localStorage.setItem(storeKey,JSON.stringify(entries))}catch{storageOK=false}
    saveBasket();
    refresh();
    busy=false;
  }
  async function commit(kind,cost){
    if(busy)return;
    const key=kind==='credit'?null:target?.key;
    const origin=prior;
    if(!shared)load();
    if(kind==='credit'&&balance+cost>limit){fail(`The balance limit is ${gram(limit)}.`);return}
    if(shared){
      const order=kind==='buy'?purchase([key]):kind==='credit'?{kind,cost}:{kind,key,cost,rev:versions.get(key)};
      if(!await submitTrade(order))return;
    }else{
      if(!record({kind,cost,key,time:Date.now()})){
        fail('This action is unavailable. Check your balance or change the amount.');
        return;
      }
      if(kind==='buy')basket.delete(key);
      persist();
    }
    if(kind==='buy')return deliver([key]);
    const label={credit:'Funds added',list:'Listing saved',remove:'Listing removed'}[kind];
    const message={credit:'Added '+gram(cost)+' to your balance.',list:(shared?'Listed for ':'Your asking price is ')+gram(cost)+'.',remove:'This collectible stays in your portfolio.'}[kind];
    panel('done',label,`<div class="successIcon">${icon('check',28)}</div>
      ${key?summary(target):''}
      <p class="tradeNote">${message}${storageOK?'':' Changes last for this session only.'}</p>
      ${kind==='credit'?line('Balance',cash()):''}
      ${kind==='credit'&&origin==='basket'?action('basket','Return to basket'):kind==='credit'&&origin==='buy'?action('buy','Return to purchase'):action('close','Done')}`);
  }
  const defaults={sort:0,low:100,cap:100000000,slug:'',model:'',backdrop:'',symbol:''};
  let prefs={...defaults};

  function showBalance(){
    panel('balance','Balance',`<output class="bigBalance">${amount(balance)}</output>${action('credit','Top Up +')}`);
    const value=sheet.querySelector('.bigBalance');
    if(value.scrollWidth>value.clientWidth)value.style.fontSize=Math.floor(parseFloat(getComputedStyle(value).fontSize)*value.clientWidth/value.scrollWidth)+'px';
  }
  function filters(){
    const items=[...feed.values()].filter(x=>price(x)&&!owned.has(x.key));
    const draft={...prefs}, labels={slug:'Collection',backdrop:'Backdrop',symbol:'Symbol',model:'Model'};
    panel('filters','Filters',`<form class="marketFilter">
      <div class="facets"></div>
      <div class="priceTitle">Price <small>GRAM</small></div>
      <div class="rangeEnds">${['low','cap'].map((key,i)=>`<input aria-label="${i?'Maximum':'Minimum'} price" name="${key}" inputmode="decimal" required value="${amount(draft[key])}">`).join('')}</div>
      <div class="priceRail">${['low','cap'].map((key,i)=>`<input type="range" min="0" max="6000" aria-label="${i?'Upper':'Lower'} limit">`).join('')}</div>
      <div class="filterActions"><button type="submit" class="actionSolid">Apply Filters</button><button type="button" disabled data-market="reset">Reset</button></div>
    </form>`);
    const form=sheet.querySelector('form'),group=form.querySelector('.facets'),rail=form.querySelector('.priceRail');
    const sliders=[...rail.children],ends=[...form.querySelectorAll('.rangeEnds input')];
    const changed=()=>form.querySelector('[data-market=reset]').disabled=!Object.keys(defaults).some(k=>draft[k]!==defaults[k]);
    function preview(key,x){
      const src=key==='symbol'?'https://api.changes.tg/symbol/'+x.id+'/'+encodeURIComponent(x.sample.symbol)+'.png?size=64':modelArt(x,x.sample.model,128);
      return `<span class="facetIcon" style="${tint(x)}">${key==='backdrop'?'':key!=='symbol'?art(x):`<img loading="lazy" alt="" referrerpolicy="no-referrer" src="${esc(src)}">`}</span>`;
    }
    function render(open=''){
      group.replaceChildren();
      for(const [key,label] of Object.entries(labels)){
        if(key==='model'&&!draft.slug)continue;
        const options=new Map();
        for(const x of items){
          if(key==='model'&&x.slug!==draft.slug)continue;
          const val=key==='slug'?x.slug:x.sample[key];
          if(val&&!options.has(val))options.set(val,x);
        }
        const name=v=>key==='slug'?collectionBySlug.get(v)?.title||v:v;
        const head=document.createElement('button'),v=draft[key];
        head.type='button';head.className='facet';head.dataset.key=key;
        head.setAttribute('aria-expanded',key===open);
        head.innerHTML=`${label}${v?`<span>${options.has(v)?preview(key,options.get(v)):''}${esc(name(v))}</span>`:''}`;
        head.onclick=()=>render(open===key?'':key);
        group.append(head);
        if(open!==key)continue;
        const list=document.createElement('div');
        list.className='facetList';
        for(const [value,x] of [...options].sort(([a],[b])=>name(a).localeCompare(name(b)))){
          const row=document.createElement('button');
          row.type='button';row.setAttribute('aria-pressed',v===value);
          row.innerHTML=preview(key,x)+esc(name(value));
          row.onclick=()=>{
            draft[key]=value===v?'':value;
            if(key==='slug')draft.model='';
            render();changed();
          };
          list.append(row);
        }
        group.append(list);
        head.scrollIntoView({block:'nearest'});
      }
    }
    group.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&!e.target.dataset.art)e.target.hidden=true},true);
    function update(){
      ['low','cap'].forEach((key,i)=>{
        const pos=Math.round(Math.log10(draft[key]/100)*1000);
        rail.style.setProperty('--'+key,pos/60+'%');
        sliders[i].value=pos;
        sliders[i].setAttribute('aria-valuetext',gram(draft[key]));
        ends[i].value=amount(draft[key]);
      });
      sliders[0].style.zIndex=draft.cap===defaults.cap&&draft.low>50000000?'2':'0';
      changed();
    }
    function set(i,n){
      if(i)draft.cap=Math.min(defaults.cap,Math.max(draft.low,n));
      else draft.low=Math.max(defaults.low,Math.min(draft.cap,n));
      update();
    }
    sliders.forEach((s,i)=>{
      s.oninput=()=>set(i,100*Math.round(10**(s.value/1000)));
      const field=ends[i];
      field.onfocus=()=>{field.value=String(draft[i?'cap':'low']/100);field.select()};
      field.onchange=()=>{
        const n=Number(field.value.replaceAll("'","").replace(',','.'));
        if(Number.isFinite(n)&&n>0)set(i,Math.round(n*100));
        else update();
      };
    });
    rail.onclick=e=>{
      if(e.target!==rail)return;
      const pos=6000*(e.clientX-rail.getBoundingClientRect().left)/rail.clientWidth;
      set(pos<(+sliders[0].value + +sliders[1].value)/2?0:1,100*Math.round(10**(pos/1000)));
    };
    form.onsubmit=e=>{e.preventDefault();e.stopPropagation();apply(draft)};
    render();update();
  }
  function apply(next){
    prefs=next;sheet.close();applyFilters();
  }
  function visible(x){
    const p=price(x);
    return !owned.has(x.key)&&p>=prefs.low&&p<=prefs.cap
      &&(!prefs.slug||prefs.slug===x.slug)&&['model','backdrop','symbol'].every(k=>!prefs[k]||prefs[k]===x.sample[k]);
  }
  function sortedCost(x){
    const item=owned.get(x.key);
    return item?item.listing||item.paid:price(x);
  }
  function filterLabel(){
    return [prefs.slug?[...feed.values()].find(x=>x.slug===prefs.slug)?.title:'',prefs.model,prefs.backdrop,prefs.symbol,prefs.low!==defaults.low||prefs.cap!==defaults.cap?amount(prefs.low)+' – '+gram(prefs.cap):''].filter(Boolean).join(' · ');
  }
  function dispatch(btn){
    if(busy)return;
    const mode=btn.dataset.market;
    if(!mode)return;
    if(btn.dataset.key)target=feed.get(btn.dataset.key);
    switch(mode){
      case 'privacy':
        privateView=!privateView;
        try{localStorage.setItem(storeKey+'.hide',privateView?'1':'0')}catch{}
        const funds=app.querySelector('.profileFunds');
        if(funds)funds.outerHTML=profileFunds();
        else if(app.querySelector('.vaultTotal'))app.querySelector('.vaultTotal').outerHTML=wallet(false);
        activity();
        sheet.querySelector('[data-market=privacy]').focus({preventScroll:true});
        break;
      case 'chipgram':addChips();break;
      case 'chipgift':addChips('gift');break;
      case 'chipQuote':giftQuote(target);break;
      case 'level':levelPanel();break;
      case 'volume':turnoverPanel();break;
      case 'balance':showBalance();break;
      case 'activity':activity();break;
      case 'filters':filters();break;
      case 'reset':apply({...defaults});break;
      case 'toggle':changeBasket(target.key,basket.has(target.key));break;
      case 'basket':reviewBasket();break;
      case 'drop':{
        const list=sheet.querySelector('.basketRows');
        const offset=list.scrollTop, index=[...list.querySelectorAll('button')].indexOf(btn);
        changeBasket(target.key,true);reviewBasket();
        if(sheet.open){
          const rows=sheet.querySelector('.basketRows');
          rows.scrollTop=offset;
          rows.querySelectorAll('button')[Math.min(index,basket.size-1)].focus({preventScroll:true});
        }
        break;
      }
      case 'checkout':checkout();break;
      case 'buy':review(target);break;
      case 'list':amountPanel('list','');break;
      case 'credit':amountPanel('credit',sheet.open?current:'');break;
      case 'remove':if(current==='list')commit('remove',0);break;
      case 'confirm':if(current==='buy')commit('buy',price(target));break;
      case 'prev':previousPanel();break;
      case 'close':sheet.close();break;
    }
  }
  sheet.addEventListener('click',e=>{
    if(busy)return;
    if(e.target===sheet){
      const r=sheet.getBoundingClientRect();
      if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)sheet.close();
      return;
    }
    const btn=e.target.closest('button');
    if(btn?.dataset.amount){
      sheet.querySelector('[name=amount]').value=btn.dataset.amount;
      fail('');sheet.querySelector('[name=amount]').dispatchEvent(new Event('input'));return;
    }
    if(btn)dispatch(btn);
  });
  sheet.addEventListener('submit',e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    const input=String(data.get('amount')||'').trim();
    const cost=parse(input);
    if(!(cost>0)){fail('Enter a positive amount with up to two decimal places.');return}
    if(current==='chips'){
      if(cost>balance){fail('Choose an amount within your balance.');return}
      fundChips({kind:'chipload',cost});return;
    }
    if(current==='list'||current==='credit')commit(current,cost);
  });
  sheet.addEventListener('cancel',e=>{
    if(busy){e.preventDefault();return}
    if(prior){e.preventDefault();previousPanel()}
  });
  app.addEventListener('click',e=>{
    const btn=e.target.closest('[data-market]');
    if(btn)dispatch(btn);
  });
  return {beginPayment,finishPayment,recoverPayment,
    get unresolved(){return !!receipt&&!sending&&!sheet.open},
    prizePanel,prizeArt,closePrizes(){if(sheet.open&&current==='prizes')sheet.close()},
    chipValue,addChips,get chips(){return chips},reviewTable,tableSnapshot,wallet,profileFunds,quote,trade,shared,listed,portfolioKeys,controls,syncBasket,get owned(){return owned},visible,sortedCost,filterLabel,
    fitsBudget(x,max){return !owned.has(x.key)&&price(x)>0&&price(x)<=max},
    get sort(){return prefs.sort},
    reset(slug=''){prefs={...defaults,slug}},
    close(){stopFlight?.();if(sheet.open)sheet.close()}
  };
}
