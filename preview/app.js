'use strict';
const app = document.querySelector('#app');
const sheet = document.querySelector('#sheet');
const icons = {
  heart:'<path d="M12 20.5 4 13C-2 7 6 0 12 6.7 18 0 26 7 20 13Z"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  back:'<path d="m14.5 5-7 7 7 7"/>',
  close:'<path d="M6 6 18 18 M6 18 18 6"/>',
  sort:'<path d="M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"/>',
  spark:'<path fill="currentColor" stroke="none" d="M10 3Q11.4 11 19 13Q11.4 14 10 23Q8.6 14 1 13Q8.6 11 10 3ZM18 0Q18.6 5 23 5.5Q18.6 6 18 11Q17.4 6 13 5.5Q17.4 5 18 0ZM20 15Q20.4 18 23 18.5Q20.4 19 20 22Q19.6 19 17 18.5Q19.6 18 20 15Z"/>',
  send:'<path d="M3 10 21 3 14 21 10 14Z M10 14 21 3"/>',
  ton:'<path d="M4 4h16q2 0 1 2L13 20q-1 1.8-2 0L3 6Q2 4 4 4ZM12 4v16" stroke-width="2.6"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  check:'<path d="m4 12 5 5L20 6"/>'
};
const icon = (name,size=21)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const button = (action,label,symbol,cls='circle',attr='')=>
  `<button class="${cls}" data-act="${action}" aria-label="${label}" ${attr}>${icon(symbol)}</button>`;
const badge = '<span class="badge">Demo</span>';
const money = p=>Number.isInteger(p) ? (p/100).toFixed(2).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1')+' TON' : 'Unknown';
const price = x=>`<span class="price">${x.available ? icon('ton',16)+money(x.price) : 'Unavailable'}</span>`;
const giftById = id=>listings.find(x=>x.serial===Number(id));
const saved = new Set();
const heart = x=> button('save',(saved.has(x.serial)?'Unsave ':'Save ')+x.model+' #'+x.serial,'heart','heart',
  `data-id="${x.serial}" aria-pressed="${saved.has(x.serial)}"`);
// Keep the drawn ε on the same baseline as the actual typeface on this device.
const mark = document.querySelector('.epsilon');
const measure = document.createElement('canvas').getContext('2d');
measure.font = 'bold 1000px "Courier New", monospace';
const d = measure.measureText('d');
if (d.actualBoundingBoxAscent) {
  const height = (d.actualBoundingBoxAscent + d.actualBoundingBoxDescent) / 1000;
  document.documentElement.style.setProperty('--d-height', height + 'em');
  document.documentElement.style.setProperty('--d-bottom', -d.actualBoundingBoxDescent / 1000 + 'em');
}
const staticMark = mark.cloneNode(false);
staticMark.append(mark.querySelector('g > path').cloneNode(true));
const logo = `<button class="logo" data-act="replay" aria-label="Replay εditions intro and guide"><span class="initial">${staticMark.outerHTML}</span><span>ditions</span></button>`;
const sortNames = ['Featured','Lowest price','Highest price'];
let current, viewSaved=false, searching=false, query='', sort=0, galleryY=0, lastGift;
const example = 'Get me a full house at floor price.';

function renderGrid(){
  if(!demo)return catalogGrid();
  const q = query.trim().toLowerCase();
  const shown = listings.filter(x=>(!viewSaved || saved.has(x.serial)) &&
    [x.model,x.collection,x.backdrop,x.symbol,'#'+x.serial].some(v=>v.toLowerCase().includes(q)));
  if(sort) shown.sort((a,b)=>(sort===1?1:-1)*(a.price-b.price));
  document.querySelector('#grid').innerHTML = shown.map(x=>`
    <article>
      <button class="card" data-act="detail" data-id="${x.serial}">
        <span class="art">${artwork(x)}<span class="serial">#${x.serial}</span></span>
        <strong>${x.model}</strong>${price(x)}
      </button>
      ${heart(x)}
    </article>`).join('') || `<div class="empty"><h2>${q?'No matching gifts':'No saved gifts yet'}</h2>
      <p>${q?'Try another model, number or trait.':'Tap a heart to keep a gift here.'}</p>
      <button data-act="reset" class="secondary">Show all gifts</button></div>`;
}
function gallery(){
  const options=demo?sortNames:collectionSort;
  app.innerHTML=`
    <header>${logo}<div class="tools">${button('search',searching?'Close search':'Search gifts',searching?'close':'search')}
    ${button('saved','Saved gifts','heart','circle', 'aria-pressed="'+viewSaved+'"')}</div></header>
    ${searching?`<input id="search" type="search" aria-label="Search catalog" placeholder="${demo?'Search by model, number or trait':'Search collections, models or traits'}">`:''}
    <div class="heading"><h1>${viewSaved?'Saved':demo?'Gift gallery':'Collections'}</h1>${demo?badge:'<span class="badge" id="collectionCount"></span>'}
      <label class="sorting" data-sort="${sort}">${icon('sort',16)}<span>${options[sort]}</span>
        <select aria-label="Sort gifts">${options.map((name,i)=>`<option value="${i}" ${i===sort?'selected':''}>${name}</option>`).join('')}</select>
      </label>
    </div>
    <nav class="tabs" aria-label="Gift catalog">
      <button data-act="catalog" aria-pressed="${!demo}">Telegram gifts</button>
      <button data-act="demo" aria-pressed="${demo}">Demo</button>
    </nav>
    <div id="grid"></div>
    ${demo?'<footer>Demo collection · Original artwork · Sample prices</footer>':credits()}`;
  if(searching) {
    const field = document.querySelector('#search');
    field.value=query;
    field.oninput=()=>{query=field.value; renderGrid()};
  }
  document.querySelector('select').onchange=e=>{
    sort=Number(e.target.value);gallery();document.querySelector('select').focus({preventScroll:true});
  };
  renderGrid();
}
function detail(x){
  app.innerHTML=`
    <header class="detailhead">${button('back','Back to gallery','back')}${logo}${badge}</header>
    <section class="detail">
      <div class="art">${artwork(x)}${heart(x)}</div>
      <div class="name"><h1 tabindex="-1">${x.model}</h1><span>#${x.serial}</span></div>
      <div class="listing">${price(x)}<span>${x.available?'For sale':'Unavailable'}</span></div>
      <dl>${['Collection','Model','Backdrop','Symbol'].map(k=>`<div><dt>${k}</dt><dd>${k==='Backdrop'?'<i style="background:#'+x.colors[0]+'"></i>':''}${x[k.toLowerCase()]}</dd></div>`).join('')}</dl>
      <p class="note">Demo listing · Sample price</p>
    </section>
    <button class="bubble" data-act="open" aria-label="Open Concierge">${icon('spark',28)}</button>`;
}
function route(){
  const [,id,panel]=location.hash.match(/^#\/([a-z0-9]+)(?:\/(concierge))?$/) || [];
  const next=collectionBySlug.get(id)||giftById(id);
  const isDemo=id==='demo'||Boolean(next && !next.slug);
  if(demo!==isDemo){
    demo=isDemo; sort=0; query=''; searching=false; viewSaved=false; galleryY=0; lastGift=null;
  }
  if(sheet.open && (!panel || next!==current)) sheet.close();
  const tab=sections.route(id,next);
  if(tab){
    current=null;
    sections.open(tab);
    return;
  }
  if(next) {
    if(current!==next) {
      current=next;lastGift=id;resetSession();
      if(next.slug)paintCollection(next);else detail(next);
      scrollTo(0,0);app.querySelector('h1').focus({preventScroll:true});
    }
    if(panel==='concierge' && !sheet.open) openSheet();
  } else {
    current=null;gallery();scrollTo(0,galleryY);
    if(lastGift) app.querySelector(`.card[data-${demo?'id':'slug'}="${lastGift}"]`)?.focus({preventScroll:true});
  }
}
function go(hash){
  history.pushState({inside:true},'',hash);route();
}
function back(){
  if(sheet.dataset.model){sheet.close();return}
  if(history.state?.inside) history.back();
  else {
    history.replaceState(null,'',sheet.open?'#/'+(current.slug||current.serial):(demo?'#/demo':'#'));
    route();
  }
}
window.addEventListener('popstate',route);
app.addEventListener('click',e=>{
  const link=e.target.closest('a[data-tg]');
  if(link && telegram?.isVersionAtLeast?.('6.1') && telegram.openTelegramLink){e.preventDefault();openGift(link.href);return}
  const b=e.target.closest('button');
  if(!b)return;
  const id=b.dataset.slug||Number(b.dataset.id);
  switch(b.dataset.act){
    case 'replay':guide.open();playIntro();break;
    case 'tour':guide.open();break;
    case 'catalog':if(demo)go('#/collections');break;
    case 'demo':if(!demo)go('#/demo');break;
    case 'model':modelPreview(current,Number(b.dataset.index));break;
    case 'collection':
    case 'detail':galleryY=scrollY;go('#/'+id);break;
    case 'back':back();break;
    case 'open':go('#/'+(current.slug||current.serial)+'/concierge');break;
    case 'favorite':
    case 'save':
      if(saved.has(id))saved.delete(id);else saved.add(id);
      if(!demo)guide.persist();
      if(viewSaved && !current){renderGrid();app.querySelector('.heart, .secondary')?.focus({preventScroll:true});}
      else {
        b.setAttribute('aria-pressed',String(saved.has(id)));
        b.setAttribute('aria-label',(saved.has(id)?'Unsave ':'Save ')+(demo?giftById(id).model+' #'+id:collectionBySlug.get(id).title));
      }
      break;
    case 'saved':viewSaved=!viewSaved;gallery();app.querySelector('[data-act=saved]').focus();break;
    case 'search':searching=!searching;query='';gallery();app.querySelector('#search, input')?.focus();break;
    case 'reset':viewSaved=false;searching=false;query='';gallery();break;
  }
});


let step, draft, rule, proposal, snapshot, timer, feedback;
function resetSession(){
  clearTimeout(timer);
  step='ask';draft='';rule=null;feedback='';proposal=null;
  snapshot=listings.map(x=>({...x}));
}
function context(x) {
  return `<div class="context"><div class="thumb">${artwork(x)}</div>
    <div><strong>${x.model}</strong> <span>#${x.serial}</span><small>${x.backdrop} · ${x.symbol}</small></div>
    ${price(x)}</div>`;
}
const primary = (action,text)=>`<button class="primary" data-act="${action}">${text}</button>`;
function ask(){
  return `${context(current)}
    <h2>What can I find for you?</h2>
    <p>Build a matching set around this gift using demo listings.</p>
    <button class="example" data-act="example">${example}</button>
    <form><input id="prompt" aria-label="Ask Concierge" placeholder="Ask Concierge…" autocomplete="off" maxlength="240" required>
    <button class="send" aria-label="Submit request">${icon('send')}</button></form>
    <p class="note" role="status">${feedback||'Local demo · No live offers'}</p>`;
}
function clarify(){
  return `${context(current)}<h2>What makes a full house?</h2>
    <p>Choose one rule for your five gifts.</p>
    ${Object.entries(rules).map(([k,r])=>`<button class="option" data-act="choose" data-value="${k}">${r}</button>`).join('')}`;
}
const floorText='<p class="note">Floor is the lowest available demo price for each model. Only listings at that price qualify.</p>';
function rows(review){
  return proposal.items.map(x=>`<div class="piece">
    <div class="thumb">${artwork(x)}</div>
    <div><strong>${x.model}</strong> <span>#${x.serial}</span>
    ${review?'<small>Seller · '+(x.seller||'Unknown')+'</small>':''}</div>
    ${price(x)}</div>`).join('');
}
function results(){
  const {items,missing,total}=proposal;
  if(missing) return `<h2>No complete match</h2>
    <p>Found ${items.length} of 5 at floor. Missing ${missing}.</p>
    ${rows(false)}${floorText}${primary('clarify','Try another rule')}`;
  const models=[...new Set(items.map(x=>x.model))];
  const colors=[...new Set(items.map(x=>x.backdrop))];
  const includes=items.some(x=>x.serial===current.serial);
  return `<h2>${rule==='split'?'Three of a kind + a pair':'Five matching '+rule+'s'}</h2>
    <p>${rule==='backdrop'?'All five share the '+current.backdrop+' backdrop.':models.join(' and ')+' share the '+current.symbol+' symbol across '+colors.join(' and ')+' backdrops.'}
    ${includes?'':'Your original gift is outside the available floor listings.'}</p>
    ${rows(false)}<div class="total">5 gifts <strong>${money(total)}</strong></div>
    ${floorText}
    ${primary('review','Review proposal')}
    <details><summary>Test demo changes</summary><p>Change the first listing for this session, then review again.</p>
      <button class="option" data-act="raise">Raise price by 1 TON</button>
      <button class="option" data-act="remove">Mark unavailable</button>
      <button class="option" data-act="restore">Reset sample listings</button></details>`;
}
function changes(){
  for(const x of proposal.items){
    const live=snapshot.find(y=>y.serial===x.serial);
    const name=x.model+' #'+x.serial;
    if(!live?.available) return [name+' is unavailable','This listing was removed from the demo catalog.'];
    if(live.price!==x.price) return ['Price changed',name+' changed from '+money(x.price)+' to '+money(live.price)+'.'];
  }
}
function review(){
  const changed=changes();
  if(changed) return `<h2>${changed[0]}</h2><p>${changed[1]} The previous total is out of date. No offer was sent.</p>
    ${primary('refresh','Find a new match')}<button class="option" data-act="restore">Reset sample listings</button>`;
  return `<h2>Review proposal</h2><p>Demo only. No offer will be sent.</p>
    ${rows(true)}
    <dl class="fees">
      <div><dt>5 gifts</dt><dd>${money(proposal.total)}</dd></div>
      <div><dt>Platform fee · 0%</dt><dd>0 TON</dd></div>
      <div><dt>Network fee</dt><dd>0 TON</dd></div>
      <div><dt>Telegram fee</dt><dd>0 TON</dd></div>
      <div><dt>Export fee</dt><dd>0 TON</dd></div>
    </dl><div class="total">Demo total <strong>${money(proposal.total)}</strong></div>
    <p class="note">No transfers or exports occur in this demo. Live fees are unknown.</p>
    <button class="primary" data-act="close">Close preview</button>`;
}
function show(next){
  step=next;
  const content={catalogConcierge,ask,clarify,results,review,loading:()=>'<p role="status">Checking local demo listings…</p>'};
  sheet.innerHTML=`<div class="grip"></div><header>
    ${step==='ask'||current.slug ? icon('spark',23) : button('prev','Previous step','back')}
    <h2 id="sheetTitle" tabindex="-1">Concierge</h2>${current.slug?'':badge}
    ${button('close','Close Concierge','close')}</header>
    <div class="body">${content[next]()}</div>`;
  if(step==='ask'){
    const input=sheet.querySelector('input');
    input.value=draft;
    const sync=()=>{draft=input.value;sheet.querySelector('.send').disabled=!draft.trim()};
    input.oninput=sync;sync();
  }
  if(sheet.open)sheet.querySelector('h2').focus({preventScroll:true});
}
function findSet(){
  show('loading');
  clearTimeout(timer);
  // A short, visible demo delay. No request leaves this page.
  timer=setTimeout(()=>{
    proposal=propose(current,rule,snapshot);
    if(sheet.open)show('results');
  },350);
}
function openSheet(){
  show(current.slug?'catalogConcierge':step==='loading'?'clarify':step);
  sheet.showModal();fitKeyboard();
}
function fitKeyboard(){
  const v=window.visualViewport;
  if(!v || !sheet.open)return;
  sheet.style.setProperty('--visible',v.height+'px');
  sheet.style.bottom=Math.max(0,innerHeight-v.height-v.offsetTop)+'px';
  if(document.activeElement.id==='prompt')document.activeElement.scrollIntoView({block:'nearest'});
}
window.visualViewport?.addEventListener('resize',fitKeyboard);
window.visualViewport?.addEventListener('scroll',fitKeyboard);
sheet.oncancel=e=>{e.preventDefault();back()};
sheet.onclose=()=>{
  if(sheet.dataset.model){delete sheet.dataset.model;return}
  clearTimeout(timer);
  if(current?.slug && sheet.dataset.target==='models'){
    delete sheet.dataset.target;
    app.querySelector('.modelSearch')?.scrollIntoView({block:'center'});
    return;
  }
  if(current) app.querySelector('.bubble')?.focus({preventScroll:true})};
sheet.onsubmit=e=>{
  e.preventDefault();
  if(!draft.trim())return;
  const request=draft.toLowerCase();
  if(!/full[ -]?house|matching|set\b|five|5|набор|фул[л]?[ -]?хаус|комплект/.test(request)){
    feedback='This demo supports matching sets at floor. Try the example above.';
    show('ask');return;
  }
  feedback='';
  rule=/backdrop|background|фон/.test(request)?'backdrop':
    /symbol|символ/.test(request)?'symbol':/3.*2|three.*two|три.*дв/.test(request)?'split':null;
  if(rule)findSet();else show('clarify');
};
sheet.onclick=e=>{
  if(e.target===sheet && e.clientY<sheet.getBoundingClientRect().top){back();return}
  const b=e.target.closest('button');
  if(!b)return;
  const a=b.dataset.act;
  switch(a){
    case 'closeModel':
    case 'close':back();break;
    case 'browseModels':sheet.dataset.target='models';back();break;
    case 'related':
      history.replaceState(history.state,'','#/'+b.dataset.slug);route();break;
    case 'prev':clearTimeout(timer);show(({review:'results',results:'clarify',loading:'clarify',clarify:'ask'})[step]);break;
    case 'example':{
      const input=sheet.querySelector('input');
      input.value=example;input.oninput();input.focus();break;
    }
    case 'clarify':show('clarify');break;
    case 'choose':rule=b.dataset.value;findSet();break;
    case 'review':show('review');break;
    case 'raise':
    case 'remove':{
      const target=snapshot.find(x=>x.serial===proposal.items[0].serial);
      if(a==='raise')target.price+=100;else target.available=false;
      show('review');break;
    }
    case 'restore':snapshot=listings.map(x=>({...x}));findSet();break;
    case 'refresh':findSet();break;
  }
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !document.getElementById('marketSheet').open && !sheet.open && !document.querySelector('#guide').open){
    if(current) back();
    else if(sections.escape())return;
    else if(searching)app.querySelector('[data-act=search]').click();
  }
});
const intro=document.querySelector('#intro');
const flight=intro.querySelector('.flight');
const wordmark=flight.querySelector('.wordmark');
function measureFlight(){
  if(!intro.open)return;
  const scale=parseFloat(getComputedStyle(flight).fontSize)/parseFloat(getComputedStyle(wordmark).fontSize);
  intro.style.setProperty('--flight-scale',String(scale));
}
window.addEventListener('resize',measureFlight);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let introTimeout, lastPulse, strokeFrame;
function finishIntro(){
  cancelAnimationFrame(strokeFrame);
  clearTimeout(introTimeout);
  if(intro.open) intro.close();
  intro.remove();
}
function playIntro(){
  finishIntro();
  lastPulse=-Infinity;
  syncDock();
  document.body.prepend(intro);
  intro.showModal();
  measureFlight();
  // Start at zero on first launch or explicit replay.
  for(const a of intro.getAnimations({subtree:true})) a.currentTime=0;
  // With reduced motion the mark stays still. Also recover if animationend is lost.
  introTimeout=setTimeout(finishIntro,reducedMotion.matches ? 1250 : 6300);
}
intro.addEventListener('animationend',e=>{if(e.animationName==='out')finishIntro()});
intro.addEventListener('click',finishIntro);
intro.addEventListener('cancel',e=>{e.preventDefault();finishIntro()});
document.addEventListener('keydown',e=>{
  if(intro.open && ['Enter',' ','Escape'].includes(e.key)){
    e.preventDefault();e.stopImmediatePropagation();finishIntro();
  }
},true);
reducedMotion.addEventListener('change',finishIntro);

let telegram, suspended=false;

function pulse(style){
  if((!intro.open && !document.querySelector('#guide').open) || reducedMotion.matches || suspended || document.hidden || telegram?.isActive===false)return;
  // Keep the entire shrink silent, including overlapping pen and letter beats.
  if(intro.open && mark.getAnimations().some(a=>
    a.animationName==='resize-mark' && a.effect.getComputedTiming().progress>0 &&
    a.effect.getComputedTiming().progress<1))return;
  const now=performance.now();
  if(now-lastPulse<60)return; // Avoid bursts when a slow WebView batches animation events.
  lastPulse=now;
  try {
    if(telegram?.HapticFeedback && telegram.isVersionAtLeast?.('6.1')){
      telegram.HapticFeedback.impactOccurred(style);
    }else if(!telegramLaunch && navigator.maxTouchPoints>0 && navigator.userActivation?.hasBeenActive){
      navigator.vibrate?.({light:12,medium:20,heavy:30}[style]);
    }
  } catch {
    // The animation must continue on devices without haptic support.
  }
}

// Track the eased pen position through the two curves of ε, including SDK pauses.
const strokeBeats=[[.16,'light'],[.42,'medium'],[.65,'light'],[.84,'light'],[.98,'medium']];
function trackStroke(ink){
  const stroke=ink.getAnimations().find(a=>a.animationName==='write');
  if(!stroke)return;
  let next=0;
  function follow(){
    if(!intro.open || suspended || stroke.playState==='idle')return;
    const progress=stroke.effect.getComputedTiming().progress;
    let beat;
    while(next<strokeBeats.length && progress>=strokeBeats[next][0]){
      beat=strokeBeats[next++][1];
    }
    if(beat)pulse(beat);
    if(next<strokeBeats.length && stroke.playState!=='finished')strokeFrame=requestAnimationFrame(follow);
  }
  strokeFrame=requestAnimationFrame(follow);
}
intro.addEventListener('animationstart',event=>{
  if(event.animationName==='write' && event.target.matches('.ink')){
    pulse('medium');
    trackStroke(event.target);
  }else if(event.animationName==='resolve' && event.target.matches('.letters span')){
    pulse('light');
  }
});
intro.addEventListener('animationend',event=>{
  if(event.animationName==='resolve' && event.target.matches('.letters span:last-child'))pulse('heavy');
});

function retryFullscreen(){
  if(!telegram.isFullscreen && telegram.isActive!==false) telegram.requestFullscreen?.();
}
function cancelRetry(){
  document.removeEventListener('click',retryFullscreen,true);
}
function syncDock(){
  const tour=document.querySelector('#guide');
  intro.classList.toggle('docking',tour.open || (document.documentElement.classList.contains('tg-fullscreen') && !sheet.open));
}
function syncInset(){
  document.documentElement.classList.toggle('missing-inset',!telegram.safeAreaInset?.top);
}
function syncTelegramHeader(){
  syncInset();
  document.documentElement.classList.toggle('tg-fullscreen',Boolean(telegram.isFullscreen));
  if(intro.open){syncDock();measureFlight()}
}
function prepareWindow(){
  if(!telegram || telegram.isActive===false) return;
  syncTelegramHeader();
  if(telegram.isVersionAtLeast('7.7')) telegram.disableVerticalSwipes?.();
  cancelRetry();
  if(!telegram.isVersionAtLeast('8.0') || typeof telegram.requestFullscreen!=='function'){
    telegram.expand?.();
    return;
  }
  if(!telegram.isFullscreen){
    // One gesture fallback per opening, never force re-entry after a manual exit.
    document.addEventListener('click',retryFullscreen,{once:true,capture:true});
    telegram.requestFullscreen();
  }
}
function suspend(){
  if(suspended)return;
  suspended=true;
  document.dispatchEvent(new Event('editions-suspend'));
  cancelRetry();
}
function resume(){
  if(!suspended || document.hidden || telegram?.isActive===false) return;
  suspended=false;
  // Telegram restores the same WebView when a minimized app is expanded.
  prepareWindow();
  document.dispatchEvent(new Event('editions-resume'));
}
function connectTelegram(){
  if(telegram || !window.Telegram?.WebApp) return;
  telegram=window.Telegram.WebApp;
  document.documentElement.classList.toggle('tg-ios',telegram.platform==='ios' || /iPhone|iPod/.test(navigator.userAgent));
  guide.welcomeName();
  sections.syncProfile();
  telegram.onEvent('deactivated',suspend);
  telegram.onEvent('activated',resume);
  telegram.onEvent('safeAreaChanged',syncInset);
  telegram.onEvent('fullscreenChanged',()=>{
    cancelRetry();
    syncTelegramHeader();
  });
  telegram.onEvent('fullscreenFailed',({error}={})=>{
    if(error==='UNSUPPORTED'){
      cancelRetry();
      telegram.expand?.();
    }else if(error==='ALREADY_FULLSCREEN') cancelRetry();
  });
  if(telegram.isVersionAtLeast('6.1')) telegram.setBackgroundColor?.('#090a0d');
  if(telegram.isVersionAtLeast('6.9')) telegram.setHeaderColor?.('#090a0d');
  if(telegram.isVersionAtLeast('7.10')) telegram.setBottomBarColor?.('#090a0d');
  if(telegram.isActive===false || document.hidden) suspend();
  telegram.ready();
  if(!suspended) prepareWindow();
}
const sections=createSections();
const guide=createGuide();
history.scrollRestoration='manual';
route();
guide.firstRun();
playIntro();
if(telegramLaunch){
  const sdk=document.getElementById('telegram-sdk');
  if(sdk && !window.Telegram?.WebApp){
    // Telegram can cover the WebView until ready(). Keep the opening frame
    // while the SDK loads, with a bounded fallback for offline clients.
    const animations=[...intro.getAnimations({subtree:true}),...app.getAnimations()];
    animations.forEach(a=>a.pause());
    clearTimeout(introTimeout);
    const start=()=>{
      clearTimeout(waitForSdk);
      if(!intro.open || !animations.every(a=>a.playState==='paused')) return;
      animations.forEach(a=>a.play());
      introTimeout=setTimeout(finishIntro,reducedMotion.matches ? 1250 : 6300);
    };
    const waitForSdk=setTimeout(start,1800);
    sdk.addEventListener('load',()=>{start();connectTelegram()},{once:true});
    sdk.addEventListener('error',start,{once:true});
  }else connectTelegram();
  // Older clients may only report changes to the WebView's visibility.
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
  if(document.hidden) suspend();
}
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',e=>{if(e.persisted) resume()});
