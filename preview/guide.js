'use strict';

// First-run preferences never include Telegram account details.
function createGuide(){
  const dialog=document.querySelector('#guide');
  const storageKey='editions.welcome.v1';
  const revision=6;
  let finished=false, page=0, slide=0, picks, filter='', stopView;
  // The serial, model, backdrop and symbol match t.me/nft/<slug>-<serial>.
  // Prices are listed asks on Fragment, checked 15 Dec 2026.
  const featured=[
    {"slug":"heartlocket","color":"57 172 121","price":9999,"sample":{"serial":1284,"model":"White Wolf","backdrop":"Hunter Green","symbol":"Shinto Shrine"},"odds":["1%","1.2%","0.5%"]},
    {"slug":"magicpotion","color":"214 65 130","price":140,"sample":{"serial":1780,"model":"Quicksilver","backdrop":"Raspberry","symbol":"Nice Ghost"},"odds":["2%","1.5%","2%"]},
    {"slug":"lootbag","color":"232 163 58","price":350,"sample":{"serial":8106,"model":"White Pony","backdrop":"Pure Gold","symbol":"Heraldic Lily"},"odds":["1.5%","2%","0.5%"]},
    {"slug":"electricskull","color":"127 147 188","price":777,"sample":{"serial":3040,"model":"Bone White","backdrop":"Roman Silver","symbol":"Coonskin Cap"},"odds":["4%","1.5%","0.4%"]}
  ].map(item=>({...collectionBySlug.get(item.slug),...item}));
  const track=dialog.querySelector('.tourTrack');
  const body=dialog.querySelector('.tourBody');
  const next=dialog.querySelector('.tourNext');
  const skip=dialog.querySelector('.tourSkip');
  const backButton=dialog.querySelector('.tourBack');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  try {
    const data=JSON.parse(localStorage.getItem(storageKey));
    finished=data?.revision===revision && data.complete===true;
    if(Array.isArray(data?.likes))for(const slug of data.likes)if(collectionBySlug.has(slug))saved.add(slug);
    if(data && data.revision!==revision)persist();
  }catch{ /* Storage can be disabled in a private WebView. */ }
  function persist(){
    const likes=[...saved].filter(slug=>collectionBySlug.has(slug));
    try{localStorage.setItem(storageKey,JSON.stringify({revision,complete:finished,likes}))}catch{}
  }
  function welcomeName(){
    const heading=dialog.querySelector('.welcomeScene h1');
    if(!heading)return;
    const first=telegram?.initDataUnsafe?.user?.first_name;
    const name=(typeof first==='string'?first.trim():'') || (telegramLaunch?'':'Switz');
    const prefix=name?'Welcome, ':'Welcome';
    if(heading.textContent===prefix+name)return;
    const segmenter=Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
    const letters=segmenter?Array.from(segmenter.segment(name),x=>x.segment):Array.from(name);
    const step=Math.min(80,1250/(prefix.length+letters.length));
    function typed(chars,start){
      return chars.map((ch,i)=>`<span class="glyph" style="--at:${Math.round((start+i)*step)}ms">${esc(ch)}</span>`).join('');
    }
    heading.innerHTML=typed([...prefix],0)+(name?`<bdi class="hello">${typed(letters,prefix.length)}</bdi>`:'');
    heading.setAttribute('aria-label',prefix+name);
    heading.closest('.welcomeScene').style.setProperty('--typing',Math.round(step*(prefix.length+letters.length))+'ms');
  }
  function copy(title,subtitle){
    return `<div class="tourCopy"><h1 id="tourTitle" tabindex="-1">${title}</h1><p>${subtitle}</p></div>`;
  }
  // Preserve the actual wordmark metrics through the handoff from the splash.
  const dock=dialog.querySelector('.dockLogo');
  dock.innerHTML=`<span class="initial">${staticMark.outerHTML}</span><span class="letters">ditions</span>`;
  function makeCollage(){
    const gifts=['astralshard','durovscap','electricskull','jellybunny','lootbag','lovecandle',
      'lovepotion','nekohelmet','petsnake','preciouspeach','recordplayer','sakuraflower',
      'signetring','starnotepad','swisswatch','tamagadget','tophat','toybear',
      'magicpotion','diamondring','eternalrose','jinglebells','hangingstar','rarebird',
      'santahat','genielamp','snowglobe','easteregg','valentinebox','eternalcandle','witchhat'];
    for(let i=gifts.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [gifts[i],gifts[j]]=[gifts[j],gifts[i]];
    }
    gifts.splice(4,0,'heartlocket');
    // Twelve full-bleed tiles, with the largest foreground pieces arriving last.
    // Each taller screen uses three columns, each wider one uses four.
    const slots=[
      [  4,12,  8,14,100,-13, 4], [49, 9,36,13, 94, 10, 0], [92,12,62,18,106, -9, 6],
      [ 11,36, 90,11,101, 12, 8], [55,35,13,50,104,-12, 2], [98,38,38,48, 96, 14,10],
      [  1,62, 65,52, 97, -8, 1], [46,61,94,49,102, 12,11], [88,64, 6,85,105,-14, 5],
      [ 10,89, 34,84,108, 11, 3], [56,87,61,88, 98, -9, 9], [99,89,89,86,101, 10, 7]
    ];
    const tiles=[], reflections=[];
    slots.forEach(([x,y,u,v,size,tilt,order],i)=>{
      const delay=55+order*105;
      const beat=order%2===1 ? `data-impact="${order===11?'medium':'light'}"`:'';
      const style=`--x:${x}%;--y:${y}%;--wide-x:${u}%;--wide-y:${v}%;--size:${size};--tilt:${tilt}deg;z-index:${order}`;
      const src='collage/'+gifts[i]+'.png';
      tiles.push(`<span class="glassGift" data-token="${gifts[i]}" ${beat} style="${style};--delay:${delay}ms">
        <img src="${src}" width="256" height="256" alt="" draggable="false">
      </span>`);
      // A static copy under a soft mask avoids WebKit's backdrop-filter issues in modal dialogs.
      reflections.push(`<span class="imprint" data-reflection="${gifts[i]}" style="${style};background-image:url(${src})"></span>`);
    });
    return `<div class="giftGlass" aria-hidden="true">${tiles.join('')}</div>
      <div class="focusHalo" aria-hidden="true"><div class="softArt">${reflections.join('')}</div></div>`;
  }
  // One impact per wave. CSS pauses and navigation also stop the feedback.
  body.addEventListener('animationend',event=>{
    const impact=event.target.dataset.impact;
    if(event.animationName==='touchDown' && impact && page===0 && dialog.open && !intro.open)
      pulse(impact);
  });
  // A transient network failure should never show a broken-image icon on the glass.
  body.addEventListener('error',event=>{
    const img=event.target;
    if(!img.matches?.('.giftGlass img'))return;
    img.style.visibility='hidden';
    if(img.dataset.retried)return;
    img.dataset.retried='1';
    img.addEventListener('load',()=>{img.style.visibility='visible'},{once:true});
    setTimeout(()=>{if(img.isConnected)img.src=img.src+'?retry=1'},400);
  },true);
  let collage;
  function welcome(){
    collage??=makeCollage();
    body.innerHTML=`<section class="welcomeScene">
      <h1 id="tourTitle" tabindex="-1"></h1>
      ${collage}
    </section>`;
    welcomeName();
  }
  function discover(origin){
    const fromWelcome=Boolean(origin);
    if(fromWelcome)slide=0;
    body.innerHTML=`<section class="showcase" aria-label="Featured gifts" aria-roledescription="carousel">
      <div class="exhibit">
        <button data-step="-1" aria-label="Previous gift">${icon('back',20)}</button>
        <div class="specimen"></div>
        <button data-step="1" aria-label="Next gift">${icon('back',20)}</button>
      </div>
      <div class="glassDetails">
        <div class="record" aria-live="polite"></div>
      </div>
      <div class="sequencer">
        <div class="ticks">${featured.map((x,i)=>`<button data-index="${i}" aria-label="Show ${esc(x.title)}"><i></i></button>`).join('')}</div>
        <button class="playToggle" aria-label="Pause slideshow"></button>
      </div>
    </section>`;
    const panel=body.querySelector('.showcase'), record=panel.querySelector('.record');
    const stage=panel.querySelector('.specimen'), toggle=panel.querySelector('.playToggle');
    const ticks=[...panel.querySelectorAll('[data-index]')];
    const sky=document.createElement('div');
    sky.className='exhibitLight';
    dialog.prepend(sky);
    let timer, paused=reduce.matches, finger, pending;
    const playIcon='<path d="M6 4l13 8-13 8z"/>';
    const pauseIcon='<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>';
    // Preload the reverse sides while the first gift is visible.
    const faces=featured.map((gift,i)=>{
      const face=i===0 && origin ? origin.tile : document.createElement('span');
      face.className='giftFace';
      face.removeAttribute('style');
      face.removeAttribute('data-impact');
      face.dataset.token=gift.slug;
      const image=face.querySelector('img')||new Image();
      image.className='current'; image.draggable=false; image.alt='';
      image.onerror=()=>{image.onerror=null;image.src='collage/'+gift.slug+'.png'};
      image.src='highlights/'+gift.slug+'.png';
      face.replaceChildren(image);
      return face;
    });
    let turn, midpoint;
    function schedule(delay=3800){
      clearTimeout(timer);
      toggle.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow');
      toggle.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">'+(paused?playIcon:pauseIcon)+'</svg>';
      if(!pending && !paused && !document.hidden && !intro.open && !suspended)
        timer=setTimeout(()=>change(1),delay);
    }
    // Reserve the complete text layout, then reveal letters in reading order.
    function typeDetails(first){
      const step=first?24:15;
      let delay=first?190:40;
      for(const row of record.querySelectorAll('header, dl div')){
        const walker=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
        const nodes=[];
        while(walker.nextNode())if(walker.currentNode.data.trim())nodes.push(walker.currentNode);
        for(const node of nodes){
          const chip=node.parentElement.closest('.tonPrice, dd > span');
          if(chip){
            chip.style.animationDelay=Math.max(0,delay-70)+'ms';
            chip.classList.add('inkChip');
          }
          const fragment=document.createElement('span');fragment.className='inkRun';
          for(const char of node.data){
            const glyph=document.createElement('span');
            glyph.className='typedInk';
            glyph.textContent=char;
            glyph.style.animationDelay=delay+'ms';
            fragment.append(glyph);
            delay+=step;
          }
          node.replaceWith(fragment);
        }
        delay+=first?55:30;
      }
      record.querySelector('footer').style.animationDelay=delay+'ms';
    }
    function render(dir=0){
      const gift=featured[slide], s=gift.sample;
      const tint=document.createElement('div');
      tint.style.setProperty('--beam',gift.color);
      sky.prepend(tint);
      if(sky.children.length>1){
        const prev=tint.nextElementSibling;
        if(reduce.matches)prev.remove();
        else prev.animate([{opacity:1},{opacity:0}],{duration:620,fill:'forwards'}).onfinish=()=>prev.remove();
      }
      panel.style.setProperty('--beam',gift.color);
      ticks.forEach((t,i)=>t.setAttribute('aria-current',String(i===slide)));
      record.innerHTML=`<header><div><h1 id="tourTitle" tabindex="-1">${esc(gift.title)}</h1><span class="issue">#${s.serial}</span></div>
        <a class="tonPrice" href="https://fragment.com/gift/${gift.slug}-${s.serial}" target="_blank" rel="noopener noreferrer" aria-label="Asking price ${gift.price} TON on Fragment, 15 December 2026">
         <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4.6 4h14.8q2.4 0 1.1 2.2L12 21 3.5 6.2Q2.2 4 4.6 4ZM12 4v17"/></svg>${gift.price.toLocaleString('en-US')} TON</a></header>
         <dl>${['model','backdrop','symbol'].map((key,i)=>`<div><dt>${key}</dt><dd>${esc(s[key])}<span>${gift.odds[i]}</span></dd></div>`).join('')}</dl>
         <footer>Asking price · Fragment · 15 Dec 2026</footer>`;
      if(!reduce.matches && (dir || fromWelcome))typeDetails(!dir);
    }
    function change(dir,manual=false){
      if(manual)pulse('light');
      if(pending)return;
      turn?.finish();
      const last=slide, target=(last+dir+featured.length)%featured.length;
      const direction=Math.sign(dir);
      const reveal=()=>{
        if(slide===target)return;
        slide=target;
        render(direction);
      };
      if(reduce.matches){
        stage.replaceChildren(faces[target]);
        reveal();
      }else{
        // Show the reverse face at the edge of a single, continuous half-turn.
        const back=faces[target];
        back.classList.add('reverse');
        stage.append(back);
        const spin=stage.animate([
          {transform:'rotateY(0deg)'},
          {transform:'rotateY('+(-90*direction)+'deg) scale(.96)',offset:.5},
          {transform:'rotateY('+(-180*direction)+'deg)'}
        ],{duration:860,easing:'cubic-bezier(.42,.03,.58,.97)',fill:'forwards'});
        record.animate([{opacity:1},{opacity:.55}],{delay:240,duration:190,easing:'ease-in'});
        midpoint=setTimeout(reveal,430);
        turn={finish(){
          clearTimeout(midpoint);
          spin.onfinish=null;
          spin.cancel();
          stage.replaceChildren(back);
          back.classList.remove('reverse');
          reveal();
          turn=null;
        }};
        spin.onfinish=turn.finish;
      }
      schedule();
    }
    // Keep the real collage tile above both pages until its bottom edge lands.
    function liftTile(){
      const box=stage.getBoundingClientRect();
      const cx=box.left+box.width/2, cy=box.top+box.height/2;
      const frame=document.createElement('div');
      frame.className='liftRig';
      frame.setAttribute('aria-hidden','true');
      frame.style.cssText=`left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
      const reverse=document.createElement('span');
      reverse.className='giftFace reverse seal';
      reverse.append(staticMark.cloneNode(true));
      const exhibit=stage.parentElement;
      const leaving=dialog.querySelector('.departing');
      stage.append(reverse);
      frame.append(stage);
      dialog.append(frame);
      dialog.classList.add('airborne');
      const lift=480, hold=380, spin=1780, fall=310;
      const total=lift+hold+spin+fall;
      const hoverX=dialog.clientWidth/2-cx;
      const hoverY=dialog.clientHeight*.47-cy;
      const zoom=Math.min(1.15,dialog.clientWidth*.76/box.width);
      const above=-Math.min(145,cy*.49);
      const point=(x,y,k)=>`translate3d(${x}px,${y}px,0) scale(${k})`;
      const pose=(z,x,y)=>`rotateZ(${z}deg) rotateX(${x}deg) rotateY(${y}deg)`;
      const moves=[];
      function animate(node,frames,duration=total,delay=0){
        const motion=node.animate(frames,{duration,delay,fill:'both'});
        moves.push(motion);
        return motion;
      }
      const liftEnd=lift/total, spinStart=(lift+hold)/total, summit=1-fall/total;
      const flight=animate(frame,[
        {transform:point(origin.x-cx,origin.y-cy,origin.width/box.width),easing:'cubic-bezier(.15,.64,.27,1)'},
        {transform:point(hoverX,hoverY,zoom),offset:liftEnd},
        {transform:point(hoverX,hoverY-5,zoom),offset:spinStart,easing:'ease-in-out'},
        {transform:point(hoverX,hoverY-17,zoom*.97),offset:.63,easing:'cubic-bezier(.33,.04,.25,1)'},
        {transform:point(0,above,1),offset:summit,easing:'cubic-bezier(.53,0,.85,.58)'},
        {transform:point(0,0,1)}
      ]);
      // Match the visible side explicitly. WebKit can paint a mirrored back
      // when a child SVG or a filtered image creates its own compositing layer.
      const tilt=[
        {transform:pose(parseFloat(origin.angle),0,0),easing:'ease-out'},
        {transform:pose(-3,-8,8),offset:liftEnd}
      ];
      for(let i=0;i<=90;i++){
        const t=i/90, u=(1-Math.cos(t*Math.PI))/2;
        tilt.push({transform:pose(-2+4*u,-6+13*u,-1080*u),offset:spinStart+(summit-spinStart)*t});
      }
      tilt.push({transform:pose(0,0,-1080),offset:1});
      animate(stage,tilt);
      const switches=Array.from({length:6},(_,i)=>{
        const t=Math.acos(1-2*(90+180*i)/1080)/Math.PI;
        return spinStart+(summit-spinStart)*t;
      });
      [faces[0],reverse].forEach((side,i)=>{
        const frames=[0,...switches].map((offset,j)=>({
          offset,opacity:Number(j%2===i),easing:'steps(1,end)'
        }));
        frames.push({offset:1,opacity:Number(i===0)});
        animate(side,frames);
      });
      animate(leaving,[
        {opacity:1,transform:'scale(1)'},{opacity:.46,transform:'scale(.96)',offset:.23},
        {opacity:.33,transform:'scale(.94)',offset:.74},{opacity:0,transform:'scale(.88)'}
      ],total-fall);
      animate(leaving.querySelector('h1'),[{opacity:1},{opacity:0}],220);
      animate(sky,[{opacity:0},{opacity:1}],690,total-fall-640);
      function release(){
        flight.onfinish=null;
        moves.forEach(a=>a.cancel());
        reverse.remove();leaving.remove();
        exhibit.append(stage);
        frame.remove();
        dialog.classList.remove('airborne');
        pending=null;
      }
      function land(withImpact){
        release();
        if(withImpact){
          pulse('heavy');
          exhibit.classList.add('struck');
          panel.animate([
            {transform:'translateY(0)'},{transform:'translateY(7px)',offset:.13},
            {transform:'translateY(-3px)',offset:.36},{transform:'translateY(1px)',offset:.62},
            {transform:'translateY(0)'}
          ],{duration:285,easing:'ease-out'});
          stage.animate([
            {transform:'translateY(0)'},{transform:'translateY(-6px)',offset:.38},
            {transform:'translateY(0)'}
          ],{duration:215,easing:'ease-out'});
        }
        record.querySelector('h1').focus({preventScroll:true});
        schedule(4650);
      }
      flight.onfinish=()=>land(true);
      pending={finish:()=>land(false),cancel:release};
    }
    stage.append(faces[slide]);
    render();
    if(origin && !reduce.matches)liftTile();
    for(const a of panel.querySelectorAll('[data-step]'))a.onclick=()=>change(Number(a.dataset.step),true);
    ticks.forEach((t,i)=>t.onclick=()=>{if(slide!==i)change(i-slide,true)});
    toggle.onclick=()=>{paused=!paused;schedule();pulse('light')};
    panel.addEventListener('touchstart',e=>{finger=e.touches[0];clearTimeout(timer)},{passive:true});
    panel.addEventListener('touchend',e=>{
      if(!finger)return;
      const dx=e.changedTouches[0].clientX-finger.clientX, dy=e.changedTouches[0].clientY-finger.clientY;
      finger=null;
      if(Math.abs(dx)>36 && Math.abs(dx)>Math.abs(dy)*1.3)change(dx<0?1:-1,true);
      else schedule();
    },{passive:true});
    panel.ontouchcancel=()=>{finger=null;schedule()};
    const key=e=>{
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();change(e.key==='ArrowRight'?1:-1,true)}
    };
    const visibility=()=>schedule();
    const halt=()=>{pending?.finish();clearTimeout(timer)};
    document.addEventListener('keydown',key);
    document.addEventListener('visibilitychange',visibility);
    document.addEventListener('editions-suspend',halt);
    intro.addEventListener('close',visibility);
    schedule(3900);
    stopView=()=>{
      clearTimeout(timer);clearTimeout(midpoint);pending?.cancel();stage.getAnimations().forEach(a=>a.cancel());sky.remove();dialog.querySelector('.departing')?.remove();
      document.removeEventListener('keydown',key);
      document.removeEventListener('visibilitychange',visibility);
      document.removeEventListener('editions-suspend',halt);
      intro.removeEventListener('close',visibility);
    };
  }
  function concierge(){
    const anchor=featured[slide], sample=anchor.sample;
    const match=featured.find(x=>x!==anchor && x.sample.backdrop===sample.backdrop)
      ||collections.find(x=>x.slug!==anchor.slug && (x.sample.backdrop===sample.backdrop || x.sample.symbol===sample.symbol));
    const trait=match.sample.backdrop===sample.backdrop?'backdrop':'symbol';
    body.innerHTML=`<div class="tourScene"><div class="tourStage">
      <div class="tourDemo">
        <button class="bubble" aria-label="Replay match">${icon('spark',32)}</button>
        <div class="promptDemo">Find a match for ${esc(anchor.title)}.</div>
        <div class="matchDemo">
          <span class="thumb">${nftImage(match,'eager')}</span>
          <div><strong>${esc(match.title)} #${match.sample.serial}</strong>
          <small>Same ${esc(sample[trait])} ${trait}</small></div>
        </div>
      </div></div>
      ${copy('Meet Concierge','Tap the sparkle on a gift to find others with a matching backdrop or symbol.')}
      </div>`;
    body.querySelector('.bubble').onclick=()=>{
      pulse('light');
      for(const el of body.querySelectorAll('.promptDemo,.matchDemo')){
        for(const a of el.getAnimations()){a.currentTime=0;a.play()}
      }
    };
  }
  function personalize(){
    body.innerHTML=`<div class="tourChoose">
      ${copy('Make it yours','Pick your favorites to see them first. You can change them later with the heart.')}
      <input class="modelSearch" type="search" aria-label="Search all collections" placeholder="Search ${collections.length} collections">
      <div class="pickGrid"></div></div>`;
    const input=body.querySelector('input');
    const grid=body.querySelector('.pickGrid');
    function counter(){
      next.textContent='Enter εditions'+(picks.size?' · '+picks.size:'');
    }
    function render(){
      const items=collections.filter(x=>clean(x.title).includes(clean(filter)));
      grid.innerHTML=items.map(x=>`<button type="button" class="pick" data-slug="${x.slug}" aria-pressed="${picks.has(x.slug)}">
        <span class="art nft">${nftImage(x)}<i>${icon('check',16)}</i></span>
        <span>${esc(x.title)}</span></button>`).join('') || '<p class="emptyModels">No collections found.</p>';
      grid.scrollTop=0;
    }
    grid.onclick=e=>{
      const pick=e.target.closest('button');
      if(!pick)return;
      const key=pick.dataset.slug;
      if(picks.has(key))picks.delete(key);else picks.add(key);
      pick.setAttribute('aria-pressed',String(picks.has(key)));
      pulse(picks.has(key)?'medium':'soft');
      counter();
    };
    input.value=filter;
    input.oninput=()=>{filter=input.value;render()};
    counter();render();
  }
  function show(i){
    let origin;
    if(page===0 && i===1){
      const leaving=body.querySelector('.welcomeScene');
      const wolf=leaving.querySelector('[data-token="heartlocket"]');
      const b=wolf.getBoundingClientRect();
      origin={tile:wolf,x:b.x+b.width/2,y:b.y+b.height/2,width:wolf.offsetWidth,angle:wolf.style.getPropertyValue('--tilt')};
      if(!reduce.matches){
        wolf.remove();
        leaving.querySelector('[data-reflection="heartlocket"]').remove();
        leaving.classList.add('departing');
        leaving.setAttribute('aria-hidden','true');
        leaving.querySelector('h1').removeAttribute('id');
        dialog.append(leaving);
      }
    }
    stopView?.();stopView=null;page=i;
    dialog.dataset.page=i;
    backButton.hidden=i===0;
    skip.hidden=i===3;
    next.textContent=['Get started','Continue','Choose favorites','Enter εditions'][i];
    track.setAttribute('aria-label','Step '+(i+1)+' of 4');
    track.innerHTML=Array.from({length:4},(_,j)=>`<span class="${i===j?'now':i>j?'done':''}"></span>`).join('');
    [welcome,discover,concierge,personalize][page](origin);
    body.scrollTop=0;
    if(!intro.open && !dialog.classList.contains('airborne'))body.querySelector('h1').focus({preventScroll:true});
  }
  function close(commit){
    stopView?.();stopView=null;
    if(commit){
      for(const id of saved)if(collectionBySlug.has(id))saved.delete(id);
      for(const id of picks)saved.add(id);
    }
    finished=true;
    persist();
    dialog.close();
    body.replaceChildren();
    if(!current && !demo)catalogGrid();
  }
  function open(){
    if(dialog.open)return;
    collage=null;
    picks=new Set([...saved].filter(slug=>collectionBySlug.has(slug)));
    filter='';slide=0;
    dialog.showModal();
    show(0);
  }
  next.onclick=()=>{pulse('light');if(page===3)close(true);else show(page+1)};
  backButton.onclick=()=>{pulse('soft');show(page-1)};
  skip.onclick=()=>close(false);
  dialog.oncancel=e=>{e.preventDefault();if(page)show(page-1);else close(false)};
  backButton.innerHTML=icon('back',22);
  function firstRun(){
    const url=new URL(location.href);
    const replay=url.searchParams.get('guide')==='1';
    if(replay){
      url.searchParams.delete('guide');
      history.replaceState(history.state,'',url);
    }
    if(!finished || replay)open();
  }
  return {open,persist,welcomeName,firstRun};
}
