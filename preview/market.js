'use strict';

// Local simulation. One journal drives cash, purchases and active asking prices.
// All amounts are integer hundredths of demo TON. No wallet or signing calls.
function createMarket({feed,art,titleOf,tint,refresh,applyFilters}){
  const sheet=document.getElementById('marketSheet');
  const start=1250000, limit=99999999;
  const storeKey='editions.market.demo.v1';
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
  const amount=n=>(n/100).toLocaleString('en-US',{maximumFractionDigits:2});
  const ton=n=>amount(n)+' TON';
  const unit=(n)=>`<span class="tonUnit">${icon('ton',16)}${amount(n)}<span>TON</span></span>`;
  const cash=()=>privateView?'••••••':ton(balance);
  const parse=v=>/^\d{1,6}([.,]\d{1,2})?$/.test(v.trim())?Math.round(Number(v.trim().replace(',','.'))*100):NaN;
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
  load();
  try{privateView=localStorage.getItem(storeKey+'.hide')==='1'}catch{}
  window.addEventListener('storage',e=>{
    if(e.key===storeKey||e.key===null){load();refresh()}
  });
  const symbols={
    add:'<path d="M5 12h14M12 5v14"/>',
    clock:'<path d="M3 11a9 9 0 1 1 2.4 7.1M3 5.7V11h5.3M12 7v5l3 2"/>',
    eye:'<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    hide:'<path d="M3 3l18 18M9 5.5Q16 3 22 12l-3 3.8M6 7Q3 10 2 12q5.5 9 14 6M10 10a3 3 0 0 0 4 4"/>'
  };
  Object.assign(icons,symbols);
  // Fine, overlapping contour lines stay static while the feed scrolls.
  const ribbon=`<svg class="ribbon" aria-hidden="true" viewBox="0 0 380 106" preserveAspectRatio="none">
    <g fill="none" stroke="currentColor" stroke-width=".58">${Array.from({length:34},(_,i)=>
      `<path d="M ${65+i*3} 124 C 218 ${114-i*4} 270 ${-76+i*6} 403 ${38-i*2.7}"/>`).join('')}</g></svg>`;
  function wallet(includeNotice=true){
    const a=privateView?'••••••':(balance/100).toLocaleString('en-US',{minimumFractionDigits:2}).split('.');
    return `<section class="vault" aria-label="Demo wallet">${ribbon}
      <div class="vaultLabel">Demo balance<button data-market="privacy" aria-label="${privateView?'Show':'Hide'} balance">${icon(privateView?'hide':'eye',16)}</button></div>
      <button class="vaultTotal" data-market="activity" aria-label="Balance ${cash()}. View activity">${icon('ton',25)}<b>${privateView?a:a[0]}</b>${privateView?'':'<span>.'+a[1]+'</span>'}<small>TON</small></button>
      <div class="vaultActions">
        <button data-market="activity" title="Activity" aria-label="Wallet activity">${icon('clock',21)}</button>
        <button data-market="credit" title="Add demo TON" aria-label="Add demo TON">${icon('add',23)}</button>
      </div></section>${storageOK||!includeNotice?'':'<p class="localNotice">Demo activity lasts only for this session.</p>'}`;
  }
  function quote(x,inPortfolio=false){
    const item=owned.get(x.key);
    if(!item)return unit(price(x));
    if(inPortfolio)return `<span class="ownedText"><small>${item.listing?'Listed':'Paid'}</small>${ton(item.listing||item.paid)}</span>`;
    return item.listing?`<span class="ownedText">Listed · ${ton(item.listing)}</span>`:'<span class="ownedText">In portfolio</span>';
  }
  function trade(x){
    const item=owned.get(x.key);
    const label=item?(item.listing?'Demo listing':'Demo purchase'):'Demo price';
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
      const note=({credit:'Added demo TON',buy:'Purchased',list:'Listed',remove:'Unlisted'})[e.kind];
      const when=new Date(e.time).toLocaleString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
      return `<div class="eventRow">${e.kind==='credit'?icon('add',22):art(x)}<div><b>${e.kind==='credit'?note:titleOf(x)}</b><small>${e.kind==='credit'?'':note+' · '}${when}</small></div><strong>${e.kind==='buy'?'−':e.kind==='credit'?'+':''}${e.cost?ton(e.cost):''}</strong></div>`;
    }).join('');
    panel('activity','Activity',`<div class="receipt">${line('Demo balance',cash())}${line('In portfolio',owned.size)}</div>
      <div class="journal">${transactions}<div class="eventRow">${icon('ton',22)}<div><b>Opening balance</b><small>Demo wallet</small></div><strong>+${ton(start)}</strong></div></div>
      <p class="tradeNote">This wallet uses simulated TON. Activity stays on this device.</p>${action('credit','Add demo TON')}`);
  }
  function review(x){
    if(owned.has(x.key)){panel('owned','Already in portfolio',summary(x)+action('close','Done'));return}
    const cost=price(x),diff=balance-cost;
    panel('buy','Review purchase',`${summary(x)}<div class="receipt">
      ${line('Demo price',ton(cost))}${line('Available',cash())}
      ${line(diff>=0?'Balance after purchase':'Additional funds needed',privateView?'••••••':ton(Math.abs(diff)))}</div>
      <p class="tradeNote">Demo only. No real TON or Telegram gift will change hands.</p>
      ${diff<0?action('credit','Add demo TON'):action('confirm','Confirm · '+ton(cost))}`);
  }
  function amountPanel(kind,previous){
    const item=owned.get(target?.key),listing=kind==='list';
    if(listing&&!item)return;
    const gap=previous==='buy'?Math.max(0,price(target)-balance):0;
    const startValue=listing?amount(item.listing||item.paid).replaceAll(',',''):gap?(gap/100).toString():'';
    panel(kind,listing?(item.listing?'Edit listing':'List for sale'):'Add demo TON',`
      ${listing?summary(target):line('Available',cash())}
      <form class="valueForm">
        <label>${listing?'Asking price':'Amount'}<span><input name="amount" inputmode="decimal" autocomplete="off" maxlength="9" placeholder="0.00" value="${startValue}"><b>TON</b></span></label>
        ${listing?'':`<div class="quickAmounts">${[100,500,1000,5000].map(n=>`<button type="button" data-amount="${n}">${amount(n*100)}</button>`).join('')}</div>`}
        <p class="tradeNote">${listing?'Only you can see this demo listing. No gift will be transferred.':'Simulated funds only. No payment or wallet connection is required.'}</p>
        <button class="actionSolid" type="submit">${listing?(item.listing?'Update listing':'Create demo listing'):'Add to demo balance'}</button>
      </form>${listing&&item.listing?'<button class="withdrawListing" data-market="remove">Remove listing</button>':''}`,previous);
  }
  const fail=text=>{sheet.querySelector('.tradeError').textContent=text};
  function commit(kind,cost){
    if(busy)return;
    const key=kind==='credit'?null:target?.key;
    const origin=prior;
    load();
    if(kind==='credit'&&balance+cost>limit){fail('The demo balance limit is 999,999.99 TON.');return}
    if(!record({kind,cost,key,time:Date.now()})){
      fail('This action is unavailable. Check your balance or change the amount.');
      return;
    }
    busy=true;
    try{localStorage.setItem(storeKey,JSON.stringify(entries))}catch{storageOK=false}
    refresh();
    busy=false;
    const label={buy:'Added to portfolio',credit:'Demo funds added',list:'Demo listing saved',remove:'Listing removed'}[kind];
    const message={buy:'Your demo purchase is saved in Profile.',credit:'Added '+ton(cost)+' to your demo wallet.',list:'Your demo asking price is '+ton(cost)+'.',remove:'This collectible stays in your demo portfolio.'}[kind];
    panel('done',label,`<div class="successIcon">${icon('check',28)}</div>
      ${key?summary(target):''}
      <p class="tradeNote">${message}${storageOK?'':' Changes last for this session only.'}</p>
      ${kind==='buy'||kind==='credit'?line('Demo balance',cash()):''}
      ${kind==='credit'&&origin==='buy'?action('buy','Return to purchase'):kind==='buy'?action('portfolio','View portfolio'):action('close','Done')}`);
  }
  let prefs={sort:0,cap:null,affordable:false};
  const sorts=['Featured','Lowest price','Highest price','Lowest number','Highest number','A – Z'];
  function filters(){
    panel('filters','Market filters',`
      <form class="valueForm">
        <fieldset><legend>Sort by</legend><div class="sortChoices">${sorts.map((label,i)=>`<label><input type="radio" name="sort" value="${i}" ${prefs.sort===i?'checked':''}><span>${label}</span></label>`).join('')}</div></fieldset>
        <label>Maximum price<span><input inputmode="decimal" name="amount" maxlength="9" autocomplete="off" placeholder="Any price" value="${prefs.cap===null?'':prefs.cap/100}"><b>TON</b></span></label>
        <label class="balanceCheck">Within demo balance<input type="checkbox" name="affordable" ${prefs.affordable?'checked':''}></label>
        <div class="filterActions"><button type="button" data-market="reset">Reset</button><button type="submit" class="actionSolid">Apply filters</button></div>
      </form>`);
  }
  function apply(next){
    prefs=next;sheet.close();applyFilters();
  }
  function visible(x){
    const limit=prefs.affordable?Math.min(balance,prefs.cap??Infinity):prefs.cap;
    if(limit===null)return true;
    return !owned.has(x.key)&&price(x)<=limit;
  }
  function sortedCost(x){
    const item=owned.get(x.key);
    return item?item.listing||item.paid:price(x);
  }
  function filterLabel(){
    return [prefs.sort?sorts[prefs.sort]:'',prefs.cap!==null?'≤ '+ton(prefs.cap):'',prefs.affordable?'Within balance':''].filter(Boolean).join(' · ');
  }
  function dispatch(btn){
    const mode=btn.dataset.market;
    if(!mode)return;
    if(btn.dataset.key)target=feed.get(btn.dataset.key);
    switch(mode){
      case 'privacy':
        privateView=!privateView;
        try{localStorage.setItem(storeKey+'.hide',privateView?'1':'0')}catch{}
        app.querySelector('.vault').outerHTML=wallet(false);
        break;
      case 'activity':activity();break;
      case 'filters':filters();break;
      case 'reset':apply({sort:0,cap:null,affordable:false});break;
      case 'buy':review(target);break;
      case 'list':amountPanel('list','');break;
      case 'credit':amountPanel('credit',sheet.open?current:'');break;
      case 'remove':if(current==='list')commit('remove',0);break;
      case 'confirm':if(current==='buy')commit('buy',price(target));break;
      case 'portfolio':sheet.close();go('#/profile');break;
      case 'prev':if(prior==='buy')review(target);else activity();break;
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
    if(prior){e.preventDefault();if(prior==='buy')review(target);else activity()}
  });
  app.addEventListener('click',e=>{
    const btn=e.target.closest('[data-market]');
    if(btn)dispatch(btn);
  });
  return {wallet,quote,trade,get owned(){return owned},visible,sortedCost,filterLabel,
    fitsBudget(x,max){return !owned.has(x.key)&&price(x)<=max},
    get sort(){return prefs.sort},
    reset(){prefs={sort:0,cap:null,affordable:false}},
    close(){if(sheet.open)sheet.close()}
  };
}
