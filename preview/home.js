'use strict';

function createSections(){
  const nav=document.querySelector('#sections');
  const names=['Home','Concierge','Poker','Profile'];
  const paths={
    home:'<path d="M3 11.1c0-1.6.27-2.32 1.53-3.32l5.2-4.1c1.69-1.32 2.85-1.32 4.54 0l5.2 4.1c1.26 1 1.53 1.72 1.53 3.32V18c0 2.2-.8 3-3 3h-3.2v-3.55a2.8 2.8 0 0 0-5.6 0V21H6c-2.2 0-3-.8-3-3Z"/>',
    mic:'<rect x="8.1" y="2" width="7.8" height="13" rx="3.9"/><path d="M4.6 11a7.4 7.4 0 0 0 14.8 0M12 18.4V22"/>',
    concierge:icons.spark,
    poker:'<path d="M11.24 2.94a1.14 1.14 0 0 1 1.52 0l6.03 5.28c5.85 5.15.6 12.35-5.34 8.19.2 1.73.84 3.29 1.97 4.74H8.58c1.13-1.45 1.77-3.01 1.97-4.74-5.94 4.16-11.19-3.04-5.34-8.19Z"/>',
    profile:'<circle cx="12" cy="7.05" r="4.25"/><path d="M5.12 21c-1.38 0-2.02-.87-1.62-2.18.92-3.02 4.06-4.79 8.5-4.79s7.58 1.77 8.5 4.79c.4 1.31-.24 2.18-1.62 2.18Z"/>',
    order:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
    up:'<path d="M12 20V4m-7 7 7-7 7 7"/>'
  };
  Object.assign(icons,paths);
  const tabs=names.map(n=>n.toLowerCase());
  nav.innerHTML=names.map((name,i)=>`<button data-section="${tabs[i]}" aria-label="${name}">${icon(tabs[i],tabs[i]==='concierge'?20:23)}</button>`).join('');
  let active='',homeSearch='',onlySaved=false,answer='',hold,originY=0;
  let hand=[],deck=[],drawn=false,held=new Set();
  // Collection preferences from the guide rank the feed. A heart belongs to one serial only.
  const local=new Set('nekohelmet electricskull lovepotion plushpepe durovscap jellybunny preciouspeach tophat lootbag swisswatch starnotepad tamagadget signetring santahat'.split(' '));
  const locket=collectionBySlug.get('heartlocket');
  const wolves=[
    [1284,'Hunter Green','Shinto Shrine'],[263,'Roman Silver','Celtic Wolf'],[820,'Dark Lilac','Twin Koi']
  ].map(([serial,backdrop,symbol])=>({...locket,sample:{serial,model:'White Wolf',backdrop,symbol}}));
  const feed=new Map([...wolves,...collections].map(x=>{
    const key=x.slug+'-'+x.sample.serial;
    return [key,{...x,key}];
  }));
  const featured='heartlocket-1284 durovscap-2766 astralshard-7 plushpepe-751 lootbag-13236 toybear-2 jellybunny-88380 diamondring-10 swisswatch-12422 rarebird-5 preciouspeach-1744 electricskull-3441 heartlocket-263 tamagadget-75893 starnotepad-9684 nekohelmet-601 tophat-21232 lovepotion-5682 heartlocket-820'.split(' ');
  const orderMap=new Map(featured.map((id,i)=>[id,i]));
  const favoriteKey='editions.savedTokens.v1';
  const favorites=new Set();
  try{
    const ids=JSON.parse(localStorage.getItem(favoriteKey));
    if(Array.isArray(ids))for(const id of ids)if(feed.has(id))favorites.add(id);
  }catch{}
  function favorite(id){
    if(favorites.has(id))favorites.delete(id);else favorites.add(id);
    try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]))}catch{}
    telegram?.HapticFeedback?.selectionChanged?.();
  }
  const poster=x=>x.slug==='heartlocket' && x.sample.model==='White Wolf'?'highlights/heartlocket.png':
    local.has(x.slug)?'collage/'+x.slug+'.png':modelArt(x,x.sample.model,256);
  const art=x=>`<img class="miniArt" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(poster(x))}" data-art="${x.key}" draggable="false" alt="">`;
  // Basket and delivery artwork lives outside #app. Give it the same fallback.
  document.addEventListener('error',e=>{
    const img=e.target,x=feed.get(img.dataset?.art);
    if(!x)return;
    if(!img.dataset.retry){img.dataset.retry='1';img.src=tokenArt(x)}
    else img.outerHTML=`<span class="miniArt fallbackLetter">${esc(x.title[0])}</span>`;
  },true);
  let selectedGift;
  const titleOf=x=>esc(x.title)+' #'+x.sample.serial;
  // Telegram backdrop colors in center, edge and pattern order.
  const palettes={"Persimmon":["#e7a75a","#c5675f","#ad0e00"],
    "Grape":["#9d74c1","#794da0","#3e0a6b"],
    "Gunmetal":["#4c5d63","#2f3b42","#04080a"],
    "Electric Purple":["#ca70c6","#9662d4","#620fb4"],
    "Indigo Dye":["#537991","#416479","#031b29"],
    "French Blue":["#5c9bc4","#37739a","#073b5c"],
    "Chocolate":["#a46e58","#74443b","#3e0a02"],
    "Ivory White":["#bab6b1","#a19d97","#665f52"],
    "Orange":["#d19a3a","#c06f47","#9d3907"],
    "Strawberry":["#dd8e6f","#b75a60","#a90c0c"],
    "Navy Blue":["#6c9edd","#5c6ec9","#1239a2"],
    "Rifle Green":["#64695c","#4b5241","#0f120b"],
    "Cyberpunk":["#858ff3","#865fd3","#4318a6"],
    "Midnight Blue":["#5c6985","#354057","#030a18"],
    "Emerald":["#78c585","#42a171","#006532"],
    "Mexican Pink":["#e36692","#c9497c","#750230"],
    "Carmine":["#e0574a","#a8383b","#4f0100"],
    "Gunship Green":["#558a65","#3d6657","#07261d"],
    "Pistachio":["#97b07c","#5c814c","#28471b"],
    "Lemongrass":["#aeb85a","#559345","#466a07"],
    "Caramel":["#d09932","#b77431","#7d3600"],
    "Moonstone":["#7eb1b4","#588390","#164552"],
    "Khaki Green":["#adb070","#6b7d54","#39501b"],
    "Onyx Black":["#4d5254","#313638","#000000"],
    "Tomato":["#e6793e","#d44e3f","#800b00"],
    "Black":["#363738","#0e0f0f","#6c6868"],
    "Light Olive":["#c2af64","#887e45","#594c04"],
    "Burgundy":["#a35e66","#6d414a","#340307"],
    "Mint Green":["#7ecb82","#459e5a","#026b22"],
    "Fire Engine":["#f05f4f","#c43949","#690009"],
    "Dark Lilac":["#b17da5","#8c577a","#652852"],
    "Silver Blue":["#80a4b8","#607c91","#15374b"],
    "Fandango":["#e28ab6","#a4588b","#8e054e"],
    "Burnt Sienna":["#d66f3c","#b54b2d","#6b0902"],
    "Azure Blue":["#5db1cb","#448bab","#025074"],
    "Sapphire":["#58a3c8","#5379c2","#0d45b6"],
    "Satin Gold":["#bf9b47","#8d7739","#5d3b00"],
    "Celtic Blue":["#45b8ed","#3886d9","#003e85"],
    "Roman Silver":["#a3a8b5","#7c808a","#3f4550"],
    "Pure Gold":["#ccab41","#987b32","#703c00"],
    "Deep Cyan":["#31b5aa","#189599","#004f4f"],
    "Raspberry":["#e07b85","#b65980","#890638"],
    "Camo Green":["#75944d","#547341","#163701"],
    "Rosewood":["#b77a77","#814c52","#551c22"],
    "Hunter Green":["#8fae78","#4b825b","#1c491f"],
    "Seal Brown":["#664d45","#47362e","#0a0605"],
    "Jade Green":["#55c49c","#3b9977","#044931"],
    "Copper":["#d08656","#9d6531","#602901"],
    "Amber":["#dab345","#b1802a","#7a3100"],
    "Pine Green":["#6ba97c","#3e7970","#0b4833"],
    "Cobalt Blue":["#6088cf","#5162b8","#13247c"],
    "Purple":["#ae6cae","#844784","#470c47"],
    "Pacific Green":["#6fc793","#3b9c84","#006149"],
    "English Violet":["#b186bb","#875a91","#54225f"],
    "Carrot Juice":["#db9867","#c76f4f","#8e2100"],
    "Coral Red":["#da896b","#c4654f","#891200"],
    "Cappuccino":["#b1907e","#7c6356","#4a3226"],
    "Mystic Pearl":["#d08b6d","#b05770","#9b0526"],
    "Feldgrau":["#899288","#5e6b63","#1c261f"],
    "Malachite":["#95b457","#3d9755","#046b06"],
    "Battleship Grey":["#8c8c85","#6c6c66","#2b2a20"]};
  function tint(x){
    const [center,edge,pattern]=palettes[x.sample.backdrop]||palettes.Black;
    return `--center:${center};--edge:${edge};--pattern:${pattern}`;
  }
  // Request symbol masks only for art that is about to scroll into view.
  function showPattern(el){
    const x=feed.get(el.dataset.pattern);
    const url='https://api.changes.tg/symbol/'+x.id+'/'+encodeURIComponent(x.sample.symbol)+'.png?size=64';
    el.style.setProperty('--motif',`url("${url}")`);
  }
  const patterns=window.IntersectionObserver && new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      showPattern(entry.target);
      patterns.unobserve(entry.target);
    }
  },{rootMargin:'190px'});
  function watchArt(){
    for(const el of app.querySelectorAll('[data-pattern]')){
      if(patterns)patterns.observe(el);else showPattern(el);
    }
  }
  const market=createMarket({feed,art,titleOf,tint,
    refresh(){
      if(active==='poker'){pokerTables.refresh();return}
      if(active==='home'||active==='gift'||active==='profile'||active==='concierge'){
        const offset=scrollY;
        ({home,gift,profile,concierge})[active]();
        scrollTo(0,offset);
      }
    },
    applyFilters(){home();scrollTo(0,0)}
  });
  const pokerTables=createPoker(practice,market);
  function gift(){
    const x=selectedGift, t=x.sample;
    app.innerHTML=`
      <header class="detailhead">${button('back','Back','back')}${logo}
        <button class="circle" data-home="favorite" aria-label="Save ${titleOf(x)}" aria-pressed="${favorites.has(x.key)}">${icon('heart')}</button></header>
      <section class="detail tokenDetail" style="${tint(x)}">
        <div class="tokenScene giftPrint" data-pattern="${x.key}">${art(x)}</div>
        <h1 tabindex="-1">${titleOf(x)}</h1>
        ${market.trade(x)}
        <dl>${['Model','Backdrop','Symbol'].map(k=>`<div><dt>${k}</dt><dd>${esc(t[k.toLowerCase()])}</dd></div>`).join('')}</dl>
        <a class="deskAction" data-tg href="${tokenUrl(x)}" target="_blank" rel="noopener noreferrer">Open in Telegram</a>
        <button class="deskLink" data-home="collection">View ${esc(x.title)} collection</button>
      </section>`;
    watchArt();
    app.querySelector('h1').focus({preventScroll:true});
  }
  // iOS overlays the keyboard on the layout viewport. Keep the active field above it.
  function fitField(){
    const view=window.visualViewport;
    const inset=view && document.activeElement?.matches('.deskAsk input,.homeSearch input')
      ? Math.max(0,innerHeight-view.height-view.offsetTop):0;
    document.body.classList.toggle('editingField',inset>90);
    if(inset>90)document.body.style.setProperty('--keyboard',inset+'px');
  }
  window.visualViewport?.addEventListener('resize',fitField);
  window.visualViewport?.addEventListener('scroll',fitField);
  app.addEventListener('focusin',fitField);
  app.addEventListener('focusout',()=>requestAnimationFrame(fitField));
  // Ignore tiny changes in direction and rubber-band scrolling at the top.
  let scrollAnchor=0;
  function compactDock(compact){
    app.classList.toggle('compactDock',compact);
    nav.inert=compact;
  }
  window.addEventListener('scroll',()=>{
    if(active!=='home')return;
    const y=Math.max(0,scrollY);
    const compact=app.classList.contains('compactDock');
    if(y<8 || document.activeElement?.matches('.homeSearch input,#sections button:focus-visible')){
      if(compact)compactDock(false);
      scrollAnchor=y;
    }else if(compact){
      scrollAnchor=Math.max(scrollAnchor,y);
      if(scrollAnchor-y>=16){compactDock(false);scrollAnchor=y}
    }else{
      scrollAnchor=Math.min(scrollAnchor,y);
      if(y-scrollAnchor>=28){compactDock(true);scrollAnchor=y}
    }
  },{passive:true});
  function route(id,item){
    pokerTables.stop();
    compactDock(false);
    cancelVoice();
    market.close();
    cancelHold();
    patterns?.disconnect();
    document.body.classList.remove('editingField');
    selectedGift=feed.get(location.hash.match(/^#\/gift\/([a-z0-9]+-\d+)$/)?.[1]);
    const tab=selectedGift?'gift':item?'':tabs.includes(id)?id:(!id?'home':'');
    if(active==='home')originY=scrollY;
    active=tab;
    app.dataset.section=tab;
    nav.hidden=Boolean(item||selectedGift);
    document.body.classList.toggle('hasSections',!nav.hidden);
    const selected=tab||'home';
    nav.style.setProperty('--tab',Math.max(0,tabs.indexOf(selected)));
    for(const child of nav.children){
      if(child.dataset.section===selected)child.setAttribute('aria-current','page');
      else child.removeAttribute('aria-current');
    }
    return tab;
  }
  nav.onclick=e=>{
    const name=e.target.closest('button')?.dataset.section;
    if(!name)return;
    if(name===active){
      if(name==='home' && (homeSearch||onlySaved||market.filterLabel()))resetHome()
      scrollTo(0,0);
    }else go('#/'+name);
  };
  function open(tab){
    ({home,concierge,poker,profile,gift})[tab]();
    scrollTo(0,tab==='home'?originY:0);
    scrollAnchor=scrollY;
  }
  function top(title){
    return `<header class="sectionHead">${logo}</header><h1 class="pageName">${title}</h1>`;
  }
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  let voice=null;
  function cancelVoice(){
    if(!voice)return;
    const {rec,btn,field}=voice;
    voice=null;
    btn.removeAttribute('data-listening');
    btn.setAttribute('aria-label','Voice search');
    field.placeholder='Search';
    rec.onend=rec.onerror=rec.onresult=null;
    rec.abort();
  }
  window.addEventListener('pagehide',cancelVoice);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelVoice()});
  function listen(btn,field){
    if(voice){cancelVoice();return}
    const unavailable=()=>{
      cancelVoice();
      if(!field.isConnected)return;
      field.focus({preventScroll:true});
      field.placeholder='Type to search';
      field.closest('.homeSearch').querySelector('[role=status]').textContent='Voice unavailable. Type to search.';
    };
    try{
      const rec=new Speech();
      voice={rec,btn,field};
      rec.lang=document.documentElement.lang;
      rec.onresult=e=>{
        const text=e.results[0][0].transcript.trim();
        cancelVoice();
        if(text && field.isConnected){field.value=text;field.oninput()}
      };
      rec.onerror=unavailable;
      rec.onend=cancelVoice;
      btn.dataset.listening='true';
      btn.setAttribute('aria-label','Stop listening');
      field.placeholder='Listening…';
      rec.start();
    }catch{unavailable()}
  }
  function home(){
    cancelVoice();
    const filterButton=`<button class="homeOrder" data-market="filters" data-sorted="${!!market.filterLabel()}" aria-label="Market filters">${icon('order',21)}</button>`;
    app.innerHTML=`<div class="homeTop">
      <header class="homeHead">${logo}</header>
      <div class="marketHeader">
        <div class="inventoryTools" role="group" aria-label="Collectible controls">
          ${filterButton}
          <button data-home="gallery" title="Collection gallery" aria-label="Collection gallery">${icon('grid',19)}</button>
          <button data-home="saved" aria-pressed="${onlySaved}" title="Saved collectibles" aria-label="Saved collectibles">${icon('heart',20)}</button>
        </div>
        ${market.wallet()}
      </div>
    </div>
    <div class="homeDock">
      <div class="homeSearch" role="search">
        <button class="findGift" aria-label="Focus search">${icon('search',22)}</button>
        <input type="search" enterkeyhint="search" autocomplete="off" placeholder="Search" aria-label="Search collectibles by name, number, or trait">
        ${Speech?`<button class="voiceSearch" aria-label="Voice search">${icon('mic',22)}</button>`:'<span class="searchSpacer" aria-hidden="true"></span>'}
        <span role="status"></span>
      </div>
      <button class="basketTotal" data-market="basket" aria-live="polite" disabled></button>
    </div>
    <div class="homeHint" role="status"></div>
    <section class="homeGrid" aria-label="${onlySaved?'Saved collectibles':'Collectibles'}"></section>
    ${credits()}`;
    market.syncBasket();
    const field=app.querySelector('.homeSearch input');
    app.querySelector('.findGift').onclick=()=>field.focus({preventScroll:true});
    const mic=app.querySelector('.voiceSearch');
    if(mic)mic.onclick=()=>listen(mic,field);
    field.onfocus=()=>{compactDock(false);cancelVoice();field.placeholder='Search'};
    field.onblur=()=>{field.placeholder='Search'};
    field.value=homeSearch;
    field.oninput=()=>{cancelVoice();homeSearch=field.value;drawHome();scrollTo(0,0)};
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()};
    drawHome();
  }
  function results(q){
    return [...feed.values()].filter(x=>!q || matchesCollection(x,q) || clean(x.key).includes(q));
  }
  function drawHome(){
    const q=clean(homeSearch);
    const serial=homeSearch.trim().match(/^#([0-9]+)$/)?.[1];
    const order=market.sort;
    const rows=results(q).filter(x=>market.visible(x) && (!serial || String(x.sample.serial)===serial) && (!onlySaved || favorites.has(x.key)));
    if(order===0){
      rows.sort((a,b)=>Number(market.listed(b))-Number(market.listed(a))||
        Number(favorites.has(b.key))-Number(favorites.has(a.key))||
        Number(saved.has(b.slug))-Number(saved.has(a.slug))||
        (orderMap.get(a.key)??999)-(orderMap.get(b.key)??999));
      // Spread different serials of a collection through the default feed only.
      if(!q && !onlySaved && !rows.some(market.listed)){
        const recent=[];
        for(let i=0;i<rows.length;i++){
          let j=i;
          while(j<rows.length && recent.includes(rows[j].slug))j++;
          if(j===rows.length)break;
          if(j!==i)rows.splice(i,0,rows.splice(j,1)[0]);
          recent.push(rows[i].slug);
          if(recent.length===10)recent.shift();
        }
      }
    }
    if(order===1||order===2)rows.sort((a,b)=>(order===1?1:-1)*(market.sortedCost(a)-market.sortedCost(b)));
    if(order===3||order===4)rows.sort((a,b)=>(order===3?1:-1)*(a.sample.serial-b.sample.serial));
    if(order===5)rows.sort((a,b)=>a.title.localeCompare(b.title,'en'));
    const info=app.querySelector('.homeHint');
    const filters=market.filterLabel();
    info.textContent=q||onlySaved||filters?
      rows.length+(onlySaved?' saved':'')+' collectible'+(rows.length===1?'':'s')+(filters?' · '+filters:''):'';
    patterns?.disconnect();
    app.querySelector('.homeGrid').innerHTML=rows.map(x=>
      `<div class="editionEntry">
        <button class="homeTile" data-open="${x.key}" aria-label="${titleOf(x)}, ${esc(x.sample.model)}">
          <span class="giftPrint" data-pattern="${x.key}" style="${tint(x)}">${art(x)}<small>#${x.sample.serial}</small></span>
        </button>
        <button class="saveEdition" data-save="${x.key}" aria-pressed="${favorites.has(x.key)}" aria-label="Save ${titleOf(x)}">${icon('heart',18)}</button>
        ${market.controls(x)}
      </div>`
    ).join('') || `<div class="homeEmpty"><h2>${q||filters?'No matches':'No saved collectibles'}</h2><p>${q||filters?'Try another gift or change your filters.':'Tap a heart to save a collectible.'}</p><button class="deskAction" data-home="all">Show all collectibles</button></div>`;
    watchArt();
  }
  function cancelHold(){clearTimeout(hold?.timer);hold=null}
  let suppressed;
  function toggleSaved(tile){
    const id=tile.dataset.open;
    favorite(id);
    if(onlySaved)drawHome();
    else {
      const heart=tile.nextElementSibling;
      heart.setAttribute('aria-pressed',favorites.has(id));
      if(!reducedMotion.matches)heart.animate([{transform:'scale(.83)'},{transform:'scale(1.14)'},{transform:'none'}],230);
    }
  }
  app.addEventListener('pointerdown',e=>{
    suppressed=null;
    cancelHold();
    const tile=e.target.closest('.homeTile');
    if(!tile || e.button!==0 || !e.isPrimary)return;
    hold={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
      suppressed=tile;cancelHold();toggleSaved(tile);
    },440)};
  });
  app.addEventListener('pointermove',e=>{if(hold && Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)cancelHold()});
  for(const name of ['pointerup','pointercancel','scroll','blur'])window.addEventListener(name,cancelHold,{passive:true});
  app.addEventListener('contextmenu',e=>{
    const tile=e.target.closest('.homeTile');
    if(tile){e.preventDefault();if(e.pointerType==='mouse' && !suppressed)toggleSaved(tile)}
  });
  app.addEventListener('keydown',e=>{
    if(e.target.matches('.homeTile') && e.key.toLowerCase()==='s' && !e.ctrlKey && !e.metaKey){
      e.preventDefault();toggleSaved(e.target);
      app.querySelector(`[data-open="${e.target.dataset.open}"]`)?.focus({preventScroll:true});
    }
  });
  function row(x){
    return `<button class="deskRow" data-open="${x.key}">${art(x)}<span>${titleOf(x)}<small>${esc(x.sample.model)} · ${esc(x.sample.backdrop)}</small></span>${market.quote(x)}</button>`;
  }
  function searchTerm(){
    const budget=answer.match(/\b(under|below|up to)\s+(\d{1,3}(?:[,'’]\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(?:ton|grams?)?\b/i);
    const term=(budget?answer.replace(budget[0],''):answer).replace(/\b(find|show|search|for|me|some|gifts?|collectibles?|models?|backdrops?|symbols?|collections?|please|with|the|a|an|in|of|set|want|i|looking)\b/gi,' ');
    const q=clean(term).replace(/^wolves$/,'wolf')||(budget?'':clean(answer));
    const cap=budget?Number(budget[2].replace(/[,'’]/g,''))*100+Number((budget[3]||'').padEnd(2,'0'))-(budget[1].toLowerCase()==='up to'?0:1):null;
    return {q,cap};
  }
  function concierge(){
    app.innerHTML=top('Concierge')+`<section class="assistantDesk">
      <div class="conversation" aria-live="polite"></div>
      <form class="deskAsk"><input type="text" maxlength="100" placeholder="Find a gift, model or trait" aria-label="Ask Concierge" autocomplete="off" required><button aria-label="Send">${icon('up',20)}</button></form></section>`;
    const form=app.querySelector('.deskAsk');
    form.onsubmit=e=>{
      e.preventDefault();
      const value=form.querySelector('input').value.trim();
      if(value){form.querySelector('input').blur();answer=value;concierge();scrollTo(0,0)}
    };
    const thread=app.querySelector('.conversation');
    if(!answer){
      thread.innerHTML=`<div class="askIntro">${icon('spark',35)}<h2>What are you looking for?</h2>
      <p>Search ${feed.size} collectibles by name, model, backdrop or symbol.</p></div>
      <div class="prompts">${['Find White Wolf','Gifts under 15 GRAM','Show me silver gifts'].map(v=>`<button data-ask="${v}">${v}</button>`).join('')}</div>`;
      return;
    }
    const {q,cap}=searchTerm();
    const matches=cap!==null?results(q).filter(x=>market.fitsBudget(x,cap)):q?results(q):[];
    if(cap!==null)matches.sort((a,b)=>market.sortedCost(a)-market.sortedCost(b));
    else matches.sort((a,b)=>Number(clean(b.title)===q)-Number(clean(a.title)===q));
    thread.innerHTML=`<div class="question">${esc(answer)}</div>
      <p>${matches.length?'I found '+matches.length+' matching collectible'+(matches.length===1?'':'s')+'.':'I couldn’t find that in the catalog. Try a gift or model name.'}</p>
      ${matches.length?'<small class="simLabel">Prices in GRAM</small>':''}
      <div class="deskRows">${matches.map(row).join('')}</div><button class="deskLink" data-home="clear">New search</button>`;
  }
  function showAvatar(src){
    if(!src)return;
    let url;
    try{url=new URL(src)}catch{return}
    // Telegram launch data is for display only. Keep the initials on missing or private photos.
    if(url.protocol!=='https:' || !/(^|\.)(t\.me|telegram\.org|telegram-cdn\.org|telesco\.pe)$/.test(url.hostname))return;
    const frame=app.querySelector('.profileAvatar');
    const photo=new Image();
    photo.alt='';
    photo.referrerPolicy='no-referrer';
    photo.onload=()=>frame.replaceChildren(photo);
    photo.src=url.href;
  }
  function profileTile(x){
    return `<button class="giftPrint profileTile" data-open="${x.key}" data-pattern="${x.key}" style="${tint(x)}">
      <span class="giftLabel">${titleOf(x)}, ${esc(x.sample.model)}, ${esc(x.sample.backdrop)}</span>
      ${art(x)}<span class="tileSerial" aria-hidden="true">#${x.sample.serial}</span>
      ${market.owned.get(x.key)?.listing?'<span class="listedMark" aria-hidden="true"></span>':''}
      <span class="tileQuote">${market.quote(x,true)}</span>
    </button>`;
  }
  function profile(){
    patterns?.disconnect();
    const user=telegram?.initDataUnsafe?.user;
    const names=[user?.first_name,user?.last_name].filter(Boolean);
    const name=names.join(' ')||user?.username||'Guest';
    const initials=(names.length?names:[name]).map(part=>[...part][0]).join('').toUpperCase();
    const portfolio=market.portfolioKeys().map(key=>feed.get(key));
    const items=[...favorites].map(id=>feed.get(id));
    app.innerHTML=top('Profile')+`<section class="person">
      <div class="profileAvatar" aria-hidden="true">${esc(initials)}</div>
      <h2 dir="auto">${esc(name)}</h2>
      ${user?.username && names.length?'<small>@'+esc(user.username)+'</small>':''}
    </section>
      ${market.profileFunds()}
      <div class="profileHead"><h2>Portfolio</h2><span>${portfolio.length}</span></div>
      <div class="profileGrid portfolioList">${portfolio.map(profileTile).join('')||'<button class="deskLink" data-home="all">Explore the market</button>'}</div>
      <div class="profileHead"><h2>Saved collectibles</h2><span>${items.length}</span></div>
      <div class="profileGrid savedGrid">${items.map(profileTile).join('')||'<button class="deskLink" data-home="all">Browse collectibles</button>'}</div>
      <button class="deskAction" data-act="tour">Replay guide</button>`;
    showAvatar(user?.photo_url);
    watchArt();
  }
  // Five-card draw practice. A single exchange, no chips or balances.
  function deal(){
    deck=Array.from({length:52},(_,i)=>i);
    for(let i=51;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    held.clear();drawn=false;hand=deck.splice(0,5);
  }
  function poker(){
    pokerTables.open();
  }
  const examples=['AJ752','KKJ75','AA883','777K2','87654','AQ942','QQQ88','9999J','98765','AKQJT'];
  function practice(){
    if(!hand.length)deal();
    const currentRank=handName(hand);
    const ranks=hands.map((name,i)=>{
      const suits=[5,8,9].includes(i)?'00000':'01230';
      const cards=[...examples[i]].map((r,j)=>`<b>${r==='T'?'10':r}<i class="suit${suits[j]}">${'♠♥♦♣'[suits[j]]}</i></b>`).join('');
      return `<li class="pkScore ${currentRank===name?'won':''}">${name}<div class="pkFive">${cards}</div></li>`;
    }).reverse().join('');
    app.innerHTML=`<header class="sectionHead">${logo}</header><section class="practice">
       <div class="pkHeading"><h1>Solo practice</h1><button class="pkGlass" data-home="tables">Tables</button></div>
       <div class="pkStudio">
        <div class="practiceLabel">${drawn?'Final hand':'Five-card draw'}</div>
        <h2>${currentRank}</h2>
        <div class="cards">${hand.map((id,i)=>{
          const rank='23456789TJQKA'[id%13].replace('T','10'),suit=Math.floor(id/13);
          return `<button data-card="${i}" style="--i:${i}" aria-label="${rank} of ${['spades','hearts','diamonds','clubs'][suit]}" aria-pressed="${held.has(i)}" ${drawn?'disabled':''}>${pokerTables.cardFace(id)}</button>`;
        }).join('')}</div>
        <p>${drawn?'Practice hands use no chips.':'Tap the cards you want to keep.'}</p>
       </div>
       <button class="deskAction" data-home="draw"></button>
       <details><summary>Hand rankings</summary><ol>${ranks}</ol></details>
    </section>`;
    updateDraw();
  }
  function updateDraw(){
    app.querySelector('[data-home="draw"]').textContent=drawn?'Deal again':held.size===5?'Keep all five':'Draw '+(5-held.size);
  }
  function resetHome(){
    market.reset();onlySaved=false;homeSearch='';originY=0;
    if(active!=='home')go('#/home');else {home();scrollTo(0,0)}
  }
  app.addEventListener('click',e=>{
    if(!active)return;
    const b=e.target.closest('button');
    if(!b)return;
    if(b===suppressed){suppressed=null;return}
    if(b.dataset.save){toggleSaved(b.previousElementSibling);return}
    if(b.dataset.open){go('#/gift/'+b.dataset.open);return}
    if(b.dataset.ask){answer=b.dataset.ask;concierge();return}
    if(b.dataset.card!==undefined && !drawn){
      const i=Number(b.dataset.card);
      if(held.has(i))held.delete(i);else held.add(i);
      b.setAttribute('aria-pressed',held.has(i));updateDraw();return;
    }
    switch(b.dataset.home){
      case 'tables':poker();break;
      case 'favorite':
        favorite(selectedGift.key);
        b.setAttribute('aria-pressed',favorites.has(selectedGift.key));
        break;
      case 'collection':
        query='';searching=false;
        go('#/'+selectedGift.slug);break;
      case 'draw':
        if(drawn)deal();
        else {hand=hand.map((card,i)=>held.has(i)?card:deck.pop());drawn=true;held.clear()}
        practice();break;
      case 'saved':onlySaved=!onlySaved;homeSearch='';home();scrollTo(0,0);break;
      case 'all':resetHome();break;
      case 'gallery':
        query="";searching=false;viewSaved=false;sort=0;galleryY=0;lastGift=null;
        go('#/collections');break;
      case 'clear':answer='';concierge();scrollTo(0,0);break;
    }
  });
  return {route,open,syncProfile(){if(active==='profile')profile()},
    refresh(){if(!active)return false;open(active);return true},
    escape(){
      if(active==='gift'){back();return true}
      if(active==='home' && (homeSearch||onlySaved))resetHome();
      else if(active==='concierge' && answer){answer='';concierge()}
      else if(active && active!=='home')go('#/home');
      return Boolean(active);
    }};
}

const hands=['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush','Royal flush'];
function handName(cards){
  const values=cards.map(n=>n%13).sort((a,b)=>a-b);
  const counts=[...new Set(values)].map(n=>values.filter(x=>x===n).length).sort((a,b)=>b-a);
  const flush=cards.every(n=>Math.floor(n/13)===Math.floor(cards[0]/13));
  const straight=counts.length===5 && (values[4]-values[0]===4 || values.join()==='0,1,2,3,12');
  if(flush && straight)return hands[values[0]===8?9:8];
  if(counts[0]===4)return hands[7];
  if(counts[0]===3 && counts[1]===2)return hands[6];
  if(flush)return hands[5];
  if(straight)return hands[4];
  return hands[counts[0]===3?3:counts[1]===2?2:counts[0]===2?1:0];
}
