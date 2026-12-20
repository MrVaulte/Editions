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
    'heartlocket-1284':999900,'heartlocket-263':890000,'heartlocket-820':1090000,
    'durovscap-2766':68550,'astralshard-7':124000,'plushpepe-751':425000,
    'lootbag-13236':18900,'toybear-2':3480,'jellybunny-88380':1275,
    'diamondring-10':8920,'swisswatch-12422':14800,'rarebird-5':7900,
    'preciouspeach-1744':36500,'heartlocket-1':2360000
  };
  // Stable sample prices, never used for valuation or real orders.
  const asks=new Map([...feed.keys()].map((key,i)=>[key,samples[key]??(425+((i*97+53)%389)*25)]));
  const price=x=>asks.get(x.key);
  let entries=[],balance=start,owned=new Map(),storageOK=true,privateView=false;
  const formatter=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
  const amount=n=>formatter.format(n/100).replaceAll(',',"'");
  const gram=n=>amount(n)+' GRAM';
  const diamond=size=>`<svg width="${size}" height="${size}" aria-hidden="true"><use href="#gramMark"/></svg>`;
  const unit=n=>`<span class="gramUnit" aria-label="${gram(n)}">${diamond(16)}${amount(n)}</span>`;
  const cash=()=>privateView?'••••••':gram(balance);
  function parse(input){
    if(!/^(?:\d{1,6}|\d{1,3}['’]\d{3})(?:[.,]\d{1,2})?$/.test(input))return NaN;
    return Math.round(Number(input.replace(/['’]/g,'').replace(',','.'))*100);
  }
  function applySnapshot(data){
    cursor=data.cursor;
    balance=data.balance;entries=data.events;owned=new Map();
    versions.clear();asks.clear();resale.clear();
    for(const g of data.gifts){
      if(!feed.has(g.key))continue;
      versions.set(g.key,g.rev);asks.set(g.key,g.price);
      if(g.mine)owned.set(g.key,{paid:g.paid,listing:g.price});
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
  const skipSync=()=>busy||sheet.open||document.hidden||document.activeElement?.matches('input,textarea');
  async function sync(){
    if(!shared||syncing||skipSync())return;
    const seq=generation;
    syncing=true;
    try{
      const response=await send({headers:{...headers,'X-Editions-Cursor':String(cursor)}});
      if(!response.ok||response.status===204)return;
      const data=await response.json();
      if(seq!==generation||skipSync()||data.cursor===cursor)return;
      applySnapshot(data);saveBasket();refresh();
    }catch{/* Retry on resume or next poll. Writes always validate the displayed quote. */}
    finally{syncing=false}
  }
  async function submitTrade(order){
    const command=JSON.stringify(order);
    if(!pending||pending.command!==command){
      const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      pending={command,body:JSON.stringify({...order,nonce})};
    }
    generation++;
    busy=true;
    const controls=sheet.querySelectorAll('button,input');
    for(const c of controls)c.disabled=true;
    fail('');
    const content=sheet.querySelector('.panelBody');
    const active=()=>sheet.open && content.isConnected;
    try{
      const r=await send({method:'POST',headers,body:pending.body});
      const data=await r.json();
      if(r.ok||r.status===409){
        pending=null;
        applySnapshot(r.ok?data:data.snapshot);
        saveBasket();refresh();
        if(!active())return false;
        if(!r.ok){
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
    entries.push(e);
    return true;
  }
  function load(){
    if(!storageOK)return;
    try{
      const data=JSON.parse(localStorage.getItem(storeKey)||'[]');
      if(!Array.isArray(data))throw Error();
      const old=[entries,owned,balance];
      entries=[];owned=new Map();balance=start;
      if(!data.every(e=>e && record(e))){
        [entries,owned,balance]=old;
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
    applySnapshot(JSON.parse(initial.textContent));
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
    basket:'<path d="M7 9 10.2 3.5M17 9l-3.2-5.5M3 9h18a1 1 0 0 1 .96 1.3l-2.22 8a3.1 3.1 0 0 1-3 2.2H7.26a3.1 3.1 0 0 1-3-2.2l-2.22-8A1 1 0 0 1 3 9ZM9.4 13l.5 3.5m4.7-3.5-.5 3.5"/>',
    add:'<path d="M5 12h14M12 5v14"/>',
    eye:'<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    hide:'<path d="M3 3l18 18M9 5.5Q16 3 22 12l-3 3.8M6 7Q3 10 2 12q5.5 9 14 6M10 10a3 3 0 0 0 4 4"/>'
  };
  Object.assign(icons,symbols);
  function wallet(includeNotice=true){
    return `<button class="vaultPill vaultTotal" data-market="activity" aria-label="Demo balance ${cash()}. View activity">${diamond(21)}<b>${privateView?'••••••':amount(balance)}</b></button>
      ${storageOK||!includeNotice?'':'<p class="localNotice">Demo activity lasts only for this session.</p>'}`;
  }
  function quote(x,inPortfolio=false){
    const item=owned.get(x.key);
    if(!item)return price(x)?unit(price(x)):'<span class="ownedText">Not listed</span>';
    if(inPortfolio)return `<span class="ownedText"><small>${item.listing?'Listed':'Paid'}</small>${gram(item.listing||item.paid)}</span>`;
    return item.listing?`<span class="ownedText">Listed · ${gram(item.listing)}</span>`:'<span class="ownedText">In portfolio</span>';
  }
  function controls(x){
    const id=x.key, name=titleOf(x), item=owned.get(id);
    if(item)return `<div class="tileActions"><button class="tilePrice portfolioPrice" data-market="list" data-key="${id}" aria-label="Manage ${name}">${item.listing?'Listed '+unit(item.listing):'In portfolio'}</button></div>`;
    if(!price(x))return '';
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
    const label=item?(item.listing?'Demo listing':'Demo purchase'):listed(x)?'Tester listing':'Demo price';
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
  function activity(){
    const transactions=entries.slice().reverse().map(e=>{
      const x=feed.get(e.key);
      const note=({credit:'Added demo GRAM',buy:'Purchased',sell:'Sold',list:'Listed',remove:'Unlisted'})[e.kind];
      const when=new Date(e.time).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
      return `<div class="eventRow">${e.kind==='credit'?icon('add',22):art(x)}<div><b>${e.kind==='credit'?note:titleOf(x)}</b><small>${e.kind==='credit'?'':note+' · '}${when}</small></div><strong>${e.kind==='buy'?'−':['sell','credit'].includes(e.kind)?'+':''}${e.cost?gram(e.cost):''}</strong></div>`;
    }).join('');
    panel('activity','Activity',`<div class="receipt">${line(`<button class="privacyToggle" data-market="privacy" aria-label="${privateView?'Show':'Hide'} demo balance">Demo balance ${icon(privateView?'hide':'eye',16)}</button>`,cash())}${line('In portfolio',owned.size)}</div>
      <div class="journal">${transactions}<div class="eventRow">${diamond(22)}<div><b>Opening balance</b><small>Demo wallet</small></div><strong>+${gram(start)}</strong></div></div>
      <p class="tradeNote">${shared?'Shared demo · simulated GRAM. This account is tied to this browser. Clearing cookies loses access.':'Local demo · purchases and listings stay on this device.'}</p>${action('credit','Add demo GRAM')}`);
  }
  function review(x){
    if(owned.has(x.key)){panel('owned','Already in portfolio',summary(x)+action('close','Done'));return}
    if(!price(x)){panel('unavailable','Not listed',summary(x)+action('close','Done'));return}
    const cost=price(x),diff=balance-cost;
    panel('buy','Review purchase',`${summary(x)}<div class="receipt">
      ${line(listed(x)?'Tester listing':'Demo price',gram(cost))}${line('Available',cash())}
      ${line(diff>=0?'Balance after purchase':'Additional funds needed',privateView?'••••••':gram(Math.abs(diff)))}</div>
      <p class="tradeNote">Demo only. No real GRAM or Telegram gift will change hands.</p>
      ${diff<0?action('credit','Add demo GRAM'):action('confirm','Confirm · '+gram(cost))}`);
  }
  function reviewBasket(){
    if(!basket.size){sheet.close();app.querySelector('.findGift')?.focus({preventScroll:true});return}
    const cost=total(), count=basket.size;
    const rows=[...basket].map(id=>{
      const x=feed.get(id);
      return `<div class="basketRow"><span class="dealArt" style="${tint(x)}">${art(x)}</span>
        <div><b>${titleOf(x)}</b>${unit(price(x))}</div>
        <button data-market="drop" data-key="${id}" aria-label="Remove ${titleOf(x)} from basket">${icon('close',17)}</button></div>`;
    }).join('');
    panel('basket','Basket',`<div class="basketRows">${rows}</div>
      <div class="receipt">${line('Available',cash())}${line('Total · '+count+(count===1?' collectible':' collectibles'),gram(cost))}</div>
      <p class="tradeNote">Demo only. No real GRAM or gifts will change hands.</p>
      ${cost>balance?action('credit','Add demo GRAM'):action('checkout','Confirm · '+gram(cost))}`);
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
    panel('done','Added to portfolio',`<div class="successIcon">${icon('check',28)}</div>
      <div class="receipt">${line(ids.length===1?'1 collectible':ids.length+' collectibles',gram(cost))}${line('Demo balance',cash())}</div>
      ${storageOK?'':'<p class="tradeNote">Changes last for this session only.</p>'}
      ${action('portfolio','View portfolio')}`);
  }
  function previousPanel(){
    if(prior==='basket')reviewBasket();
    else if(prior==='buy')review(target);
    else activity();
  }
  function amountPanel(kind,previous){
    const item=owned.get(target?.key),listing=kind==='list';
    if(listing&&!item)return;
    const due=previous==='basket'?total():previous==='buy'?price(target):0;
    const gap=Math.max(0,due-balance);
    const startValue=listing?((item.listing||item.paid)/100).toString():gap?(gap/100).toString():'';
    panel(kind,listing?(item.listing?'Edit listing':'List for sale'):'Add demo GRAM',`
      ${listing?summary(target):line('Available',cash())}
      <form class="valueForm">
        <label>${listing?'Asking price':'Amount'}<span><input name="amount" inputmode="decimal" autocomplete="off" maxlength="10" placeholder="0.00" value="${startValue}"><b>GRAM</b></span></label>
        ${listing?'':`<div class="quickAmounts">${[100,500,1000,5000].map(n=>`<button type="button" data-amount="${n}">${amount(n*100)}</button>`).join('')}</div>`}
        <p class="tradeNote">${listing?(shared?'Other testers can buy this demo gift at your asking price. You receive the full amount in demo GRAM.':'Local demo. Only you can see this listing.'):'Simulated funds only. No payment or wallet connection is required.'}</p>
        <button class="actionSolid" type="submit">${listing?(item.listing?'Update listing':'Create demo listing'):'Add to demo balance'}</button>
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
    if(kind==='credit'&&balance+cost>limit){fail(`The demo balance limit is ${gram(limit)}.`);return}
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
    const label={buy:'Added to portfolio',credit:'Demo funds added',list:'Demo listing saved',remove:'Listing removed'}[kind];
    const message={buy:'Your demo purchase is saved in Profile.',credit:'Added '+gram(cost)+' to your demo wallet.',list:(shared?'Listed for other testers at ':'Your demo asking price is ')+gram(cost)+'.',remove:'This collectible stays in your demo portfolio.'}[kind];
    panel('done',label,`<div class="successIcon">${icon('check',28)}</div>
      ${key?summary(target):''}
      <p class="tradeNote">${message}${storageOK?'':' Changes last for this session only.'}</p>
      ${kind==='buy'||kind==='credit'?line('Demo balance',cash()):''}
      ${kind==='credit'&&origin==='basket'?action('basket','Return to basket'):kind==='credit'&&origin==='buy'?action('buy','Return to purchase'):kind==='buy'?action('portfolio','View portfolio'):action('close','Done')}`);
  }
  let prefs={sort:0,cap:null,affordable:false};
  const sorts=['Featured','Lowest price','Highest price','Lowest number','Highest number','A – Z'];
  function filters(){
    panel('filters','Market filters',`
      <form class="valueForm">
        <fieldset><legend>Sort by</legend><div class="sortChoices">${sorts.map((label,i)=>`<label><input type="radio" name="sort" value="${i}" ${prefs.sort===i?'checked':''}><span>${label}</span></label>`).join('')}</div></fieldset>
        <label>Maximum price<span><input inputmode="decimal" name="amount" maxlength="10" autocomplete="off" placeholder="Any price" value="${prefs.cap===null?'':prefs.cap/100}"><b>GRAM</b></span></label>
        <label class="balanceCheck">Within demo balance<input type="checkbox" name="affordable" ${prefs.affordable?'checked':''}></label>
        <div class="filterActions"><button type="button" data-market="reset">Reset</button><button type="submit" class="actionSolid">Apply filters</button></div>
      </form>`);
  }
  function apply(next){
    prefs=next;sheet.close();applyFilters();
  }
  function visible(x){
    if(!owned.has(x.key)&&!price(x))return false;
    const limit=prefs.affordable?Math.min(balance,prefs.cap??Infinity):prefs.cap;
    if(limit===null)return true;
    return !owned.has(x.key)&&price(x)<=limit;
  }
  function sortedCost(x){
    const item=owned.get(x.key);
    return item?item.listing||item.paid:price(x);
  }
  function filterLabel(){
    return [prefs.sort?sorts[prefs.sort]:'',prefs.cap!==null?'≤ '+gram(prefs.cap):'',prefs.affordable?'Within balance':''].filter(Boolean).join(' · ');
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
        app.querySelector('.vaultTotal').outerHTML=wallet(false);
        activity();
        sheet.querySelector('[data-market=privacy]').focus({preventScroll:true});
        break;
      case 'activity':activity();break;
      case 'filters':filters();break;
      case 'reset':apply({sort:0,cap:null,affordable:false});break;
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
      case 'portfolio':sheet.close();go('#/profile');break;
      case 'prev':previousPanel();break;
      case 'close':sheet.close();break;
    }
  }
  sheet.addEventListener('click',e=>{
    if(e.target===sheet && e.clientY<sheet.getBoundingClientRect().top){sheet.close();return}
    const btn=e.target.closest('button');
    if(btn?.dataset.amount){
      sheet.querySelector('[name=amount]').value=btn.dataset.amount;
      fail('');return;
    }
    if(btn)dispatch(btn);
  });
  sheet.addEventListener('submit',e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    const input=String(data.get('amount')||'').trim();
    const cost=parse(input);
    if((current!=='filters'||input)&&!(cost>0)){fail('Enter a positive amount with up to two decimal places.');return}
    if(current==='filters')apply({sort:Number(data.get('sort')),cap:input?cost:null,affordable:data.has('affordable')});
    else if(current==='list'||current==='credit')commit(current,cost);
  });
  sheet.addEventListener('cancel',e=>{
    if(busy){e.preventDefault();return}
    if(prior){e.preventDefault();previousPanel()}
  });
  app.addEventListener('click',e=>{
    const btn=e.target.closest('[data-market]');
    if(btn)dispatch(btn);
  });
  return {wallet,quote,trade,shared,listed,controls,syncBasket,get owned(){return owned},visible,sortedCost,filterLabel,
    fitsBudget(x,max){return !owned.has(x.key)&&price(x)>0&&price(x)<=max},
    get sort(){return prefs.sort},
    reset(){prefs={sort:0,cap:null,affordable:false}},
    close(){if(sheet.open)sheet.close()}
  };
}
