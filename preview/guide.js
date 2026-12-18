'use strict';

// First-run preferences never include Telegram account details.
function createGuide(){
  const dialog=document.querySelector('#guide');
  const storageKey='editions.welcome.v1';
  const revision=6;
  let finished=false, page=0, picks, filter='', stopView;
  // The serial, model, backdrop and symbol match t.me/nft/<slug>-<serial>.
  // Prices are listed asks on Fragment, checked 15 Dec 2026.
  const gift={...collectionBySlug.get('heartlocket'),color:'57 172 121',price:9999,
    sample:{serial:1284,model:'White Wolf',backdrop:'Hunter Green',symbol:'Shinto Shrine'},odds:['1%','1.2%','0.5%']};
  const track=dialog.querySelector('.tourTrack');
  const body=dialog.querySelector('.tourBody');
  const next=dialog.querySelector('.tourNext');
  const backButton=dialog.querySelector('.tourBack');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let automatic=false, countdown, title;
  // Keep the autoplay holds, motion and CSS countdown on the same timeline.
  const stretch=1.4, replyHold=8000;
  const paced=ms=>automatic?Math.round(ms*stretch):ms;
  const introHold=5600;
  dialog.style.setProperty('--intro-hold',introHold+'ms');
  dialog.style.setProperty('--reply-hold',replyHold+'ms');
  const frozen=new Set();
  const stopped=()=>suspended || document.hidden;
  function syncPlayback(){
    if(!dialog.open)return;
    if(stopped()){
      for(const motion of dialog.getAnimations({subtree:true})){
        if(motion.playState==='running'){
          motion.pause();
          frozen.add(motion);
        }
      }
    }else{
      for(const motion of frozen)if(motion.playState==='paused')motion.play();
      frozen.clear();
    }
  }
  function cancelAdvance(){
    if(countdown){
      countdown.onfinish=null;
      countdown.cancel();
      countdown=null;
    }
  }
  // Use the animation timeline for holds too, so pausing keeps the remaining time.
  function advanceAfter(ms,action){
    cancelAdvance();
    if(!automatic)return;
    const clock=countdown=dialog.animate([],ms);
    clock.onfinish=()=>{
      if(clock!==countdown || !dialog.open || !automatic)return;
      countdown=null;
      action();
    };
    if(stopped())syncPlayback();
  }
  function stopAutoplay(){
    cancelAdvance();
    automatic=false;
    title?.remove();
    title=null;
    dialog.classList.remove('automatic','introducing');
  }
  function startGuide(){
    automatic=true;
    dialog.classList.add('automatic','introducing');
    title=document.createElement('div');
    title.className='openingTitle';
    title.setAttribute('role','status');
    title.innerHTML='<span>Enjoy every</span> <span>detail<sup>™</sup></span>';
    dialog.append(title);
    // Let the wolf rise through the last part of the title fade.
    const opening=title;
    function clearTitle(){
      opening.remove();
      if(title===opening)title=null;
    }
    opening.addEventListener('animationend',clearTitle,{once:true});
    opening.addEventListener('animationcancel',clearTitle,{once:true});
    advanceAfter(introHold-(reduce.matches?0:620),()=>{
      if(reduce.matches)clearTitle();
      dialog.classList.remove('introducing');
      show(1);
    });
  }
  document.addEventListener('editions-suspend',syncPlayback);
  document.addEventListener('editions-resume',syncPlayback);
  document.addEventListener('visibilitychange',syncPlayback);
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
      const delay=40+order*91;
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
    body.innerHTML=`<section class="showcase" aria-label="White Wolf">
      <div class="exhibit">
        <div class="specimen"></div>
      </div>
      <div class="record" aria-live="polite"></div>
    </section>`;
    const panel=body.querySelector('.showcase'), record=panel.querySelector('.record');
    const stage=panel.querySelector('.specimen');
    const sky=document.createElement('div');
    sky.className='exhibitLight';
    dialog.prepend(sky);
    let pending;
    const face=origin?.tile || document.createElement('span');
    face.className='giftFace';
    face.removeAttribute('style');
    face.removeAttribute('data-impact');
    face.dataset.token=gift.slug;
    const image=face.querySelector('img')||new Image();
    image.className='current'; image.draggable=false; image.alt='White Wolf';
    image.onerror=()=>{image.onerror=null;image.src='collage/heartlocket.png'};
    image.src='highlights/heartlocket.png';
    face.replaceChildren(image);
    // Reserve the complete text layout, then reveal letters in reading order.
    function typeDetails(){
      const step=paced(19);
      let delay=paced(190);
      for(const row of record.querySelectorAll('h1, dl div, .tonPrice')){
        const walker=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
        const nodes=[];
        while(walker.nextNode())if(walker.currentNode.data.trim())nodes.push(walker.currentNode);
        for(const node of nodes){
          const chip=node.parentElement.closest('.tonPrice, .rarity, .traitArrow');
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
        delay+=paced(55);
      }
    }
    function render(){
      const s=gift.sample;
      const tint=document.createElement('div');
      tint.style.setProperty('--beam',gift.color);
      sky.append(tint);
      panel.style.setProperty('--beam',gift.color);
      const price=gift.price.toLocaleString('en-US')+' TON';
      record.innerHTML=`<div class="glassDetails">
          <h1 id="tourTitle" tabindex="-1"><a ${giftLink(s.serial)}>${esc(gift.title)} #${s.serial}</a></h1>
          <dl>${['model','backdrop','symbol'].map((key,i)=>`<div>
            <dt>${key}<span class="traitArrow" aria-hidden="true">→</span></dt>
            <dd>${esc(s[key])}<span class="rarity">${gift.odds[i]}</span></dd>
          </div>`).join('')}</dl>
          <a class="tonPrice" href="https://fragment.com/gift/${gift.slug}-${s.serial}" target="_blank" rel="noopener noreferrer"
            title="Asking price on Fragment · 15 Dec 2026" aria-label="${price}, asking price on Fragment, 15 December 2026">${price}</a>
        </div>`;
      if(!reduce.matches && fromWelcome)typeDetails();
    }
    function unbox(pop){
      if(pop){
        const shell=document.createElement('span');
        shell.className='giftFace popShell';
        stage.prepend(shell);
        shell.onanimationend=()=>shell.remove();
      }
      face.classList.add('bareWolf');
      const link=document.createElement('a');
      link.href=wolfUrl(gift.sample.serial);
      link.dataset.tg='';
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.setAttribute('aria-label','Open White Wolf #1284 in Telegram');
      face.append(link);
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
      stage.append(reverse);
      frame.append(stage);
      dialog.append(frame);
      dialog.classList.add('airborne');
      const lift=640, hold=205, spin=1340, fall=310;
      const total=lift+hold+spin+fall;
      const hoverX=dialog.clientWidth/2-cx;
      const hoverY=dialog.clientHeight*.47-cy;
      const zoom=Math.min(1.15,dialog.clientWidth*.76/box.width);
      const above=-Math.min(86,cy*.32);
      const point=(x,y,k)=>`translate3d(${x}px,${y}px,0) scale(${k})`;
      const pose=(z,x,y)=>`rotateZ(${z}deg) rotateX(${x}deg) rotateY(${y}deg)`;
      const moves=[];
      function animate(node,frames,duration=total,delay=0){
        const motion=node.animate(frames,{duration:paced(duration),delay:paced(delay),fill:'both'});
        moves.push(motion);
        return motion;
      }
      if(automatic)animate(frame,[{opacity:0},{opacity:.12,offset:.3},{opacity:1}],640);
      const liftEnd=lift/total, spinStart=(lift+hold)/total, summit=1-fall/total;
      const flight=animate(frame,[
        {transform:point(origin.x-cx,origin.y-cy,origin.width/box.width),easing:'cubic-bezier(.22,.42,.18,1)'},
        {transform:point(hoverX,hoverY,zoom),offset:liftEnd},
        {transform:point(hoverX,hoverY-5,zoom),offset:spinStart,easing:'ease-in-out'},
        {transform:point(hoverX+box.width*.08,hoverY-38,zoom*.94),offset:.63,easing:'cubic-bezier(.33,.04,.25,1)'},
        {transform:point(0,above,1),offset:summit,easing:'cubic-bezier(.53,0,.85,.58)'},
        {transform:point(0,0,1)}
      ]);
      // Match the visible side explicitly. WebKit can paint a mirrored back
      // when a child SVG or a filtered image creates its own compositing layer.
      const turns=2;
      const tilt=[
        {transform:pose(parseFloat(origin.angle),0,0),easing:'ease-out'},
        {transform:pose(-3,-8,8),offset:liftEnd}
      ];
      for(let i=0;i<=64;i++){
        const t=i/64, u=(1-Math.cos(t*Math.PI))/2;
        tilt.push({transform:pose(-3+6*u,-8+15*u,-360*turns*u),offset:spinStart+(summit-spinStart)*t});
      }
      tilt.push({transform:pose(0,0,-360*turns),offset:1});
      animate(stage,tilt);
      const switches=Array.from({length:turns*2},(_,i)=>{
        const t=Math.acos(1-2*(90+180*i)/(360*turns))/Math.PI;
        return spinStart+(summit-spinStart)*t;
      });
      [face,reverse].forEach((side,i)=>{
        const frames=[0,...switches].map((offset,j)=>({
          offset,opacity:Number(j%2===i),easing:'steps(1,end)'
        }));
        frames.push({offset:1,opacity:Number(i===0)});
        animate(side,frames);
      });
      animate(sky,[{opacity:0},{opacity:1}],690,total-fall-640);
      function release(){
        flight.onfinish=null;
        moves.forEach(a=>a.cancel());
        reverse.remove();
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
          const sparks=document.createElement('span');
          sparks.className='sparks';
          sparks.setAttribute('aria-hidden','true');
          const n=document.documentElement.classList.contains('android')?8:13;
          sparks.innerHTML=Array.from({length:n},(_,i)=>
            `<i style="--star:${5+i*7%11}px;--angle:${360*i/n+8}deg;--lag:${55+i*53%140}ms;--reach:${box.width*(.48+i*13%18/100)}px"></i>`).join('');
          stage.append(sparks);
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
        unbox(withImpact && !reduce.matches);
        advanceAfter(paced(5150),()=>show(2));
      }
      flight.onfinish=()=>land(true);
      pending={finish:()=>land(false),cancel:release};
    }
    stage.append(face);
    render();
    if(origin && !reduce.matches)liftTile();
    else {
      unbox(false);
      advanceAfter(paced(4150),()=>show(2));
    }
    const halt=()=>{if(!stopped())pending?.finish()};
    window.addEventListener('resize',halt);
    reduce.addEventListener('change',halt);
    stopView=()=>{
      pending?.cancel();
      sky.remove();
      window.removeEventListener('resize',halt);
      reduce.removeEventListener('change',halt);
    };
  }
  // Use native Telegram links when launched as a Mini App, and regular links on the web.
  function wolfUrl(serial){return `https://t.me/nft/HeartLocket-${serial}`}
  function giftLink(serial){
    return `data-tg href="${wolfUrl(serial)}" target="_blank" rel="noopener noreferrer"`;
  }
  dialog.addEventListener('click',event=>{
    const link=event.target.closest('a[data-tg]');
    if(link && telegram?.isVersionAtLeast?.('6.1') && telegram.openTelegramLink){
      event.preventDefault();
      openGift(link.href);
    }
  });
  function concierge(origin){
    const prompt='Find me a set of wolves';
    const additions=[
      {serial:263,model:'White Wolf',backdrop:'Roman Silver',symbol:'Celtic Wolf',theme:'silverWolf'},
      {serial:820,model:'White Wolf',backdrop:'Dark Lilac',symbol:'Twin Koi',theme:'lilacWolf'}
    ];
    // Demo only. Price the two additions at the sample's reference price.
    const ton=value=>value.toLocaleString('en-US')+' TON';
    const estimate=gift.price*additions.length;
    function post(item){
      return `<a class="wolfPost${item.theme?' '+item.theme:''}" ${giftLink(item.serial)}
        aria-label="Open ${item.model}, Heart Locket #${item.serial}, ${item.backdrop} backdrop, ${item.symbol} symbol in Telegram">
        <div class="wolfArt"><img src="highlights/heartlocket.png" alt=""></div>
        <strong>${item.model}</strong>
        <small>#${item.serial}</small>
        <svg class="giftArrow" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 12 4M4.5 4H12v7.5"/></svg>
      </a>`;
    }
    body.innerHTML=`<section class="wolfChat" aria-label="Concierge demo">
      <div class="chatHead">
        <h1 id="tourTitle" tabindex="-1"><span class="meetLead" aria-hidden="true">Meet the</span><button class="replayChat" aria-label="Concierge · Replay demo">Concierge</button></h1>
      </div>
      <div class="chatThread">
        <div class="exchange">
          ${post(gift.sample)}
          <div class="chatSent">${prompt}</div>
          <div class="wolfMatch" role="group" aria-label="Two more White Wolves to complete the set of three">${additions.map(post).join('')}</div>
          <div class="wolfTraits">
            ${additions.map(item=>`<div class="${item.theme}" role="group" aria-label="Heart Locket #${item.serial}">
              <span class="wolfBackdrop" aria-label="Backdrop: ${item.backdrop}">${item.backdrop}</span>
              <span class="wolfSymbol" aria-label="Symbol: ${item.symbol}">${item.symbol}</span>
            </div>`).join('')}
          </div>
          <div class="answer" aria-live="polite">
            <div class="thinking" aria-label="Concierge is typing"><i></i><i></i><i></i></div>
            <div class="found">
              <p class="conciergeReply">Great pick! These two complete your set.</p>
              <div class="setQuote" role="group" aria-label="Demo estimate for the two additional wolves">
                <span>Total</span><strong>${ton(estimate)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="chatInput">
        <button class="giftDemo" aria-label="Replay gift delivery">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path class="bow" d="M12 7.5C10.8 3.9 9.35 2 7.55 2a2.67 2.67 0 0 0-2.7 2.7c0 1.87 1.55 2.8 4 2.8h6.3c2.45 0 4-.93 4-2.8a2.67 2.67 0 0 0-2.7-2.7C14.65 2 13.2 3.9 12 7.5Z"/>
            <rect x="2.25" y="7.5" width="19.5" height="4.25" rx="1.75"/>
            <path d="M3.9 11.75v6.15q0 3.85 3.85 3.85h8.5q3.85 0 3.85-3.85v-6.15M12 7.5v14.25"/>
          </svg>
        </button>
        <div class="typeGlass" aria-hidden="true">
          <span class="fieldTint"></span>
          <span class="attachment"><span class="giftFace"></span><img src="highlights/heartlocket.png" alt=""></span>
          <span class="draft"></span>
        </div>
        <button class="sendDemo" aria-label="Send demo message" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18.8 2.45 3.14 8.67C1.37 9.38 1.45 11 3.28 11.57L10 13.7l2.26 6.84c.59 1.79 2.24 1.83 2.9.06l6.03-15.81c.69-1.82-.58-3.06-2.39-2.34Z"/>
            <path d="m10 13.7 6.5-6.53"/>
          </svg>
        </button>
      </div>
    </section>`;
    const chat=body.querySelector('.wolfChat');
    const card=chat.querySelector('.wolfPost');
    const art=card.querySelector('img');
    const draft=chat.querySelector('.draft');
    const attachment=chat.querySelector('.attachment');
    const tint=chat.querySelector('.fieldTint');
    const sent=chat.querySelector('.chatSent');
    const input=chat.querySelector('.chatInput');
    const replay=chat.querySelector('.replayChat');
    const giftButton=chat.querySelector('.giftDemo');
    const sendButton=chat.querySelector('.sendDemo');
    const thread=chat.querySelector('.chatThread');
    const exchange=chat.querySelector('.exchange');
    const incoming=chat.querySelector('.wolfMatch');
    const answer=chat.querySelector('.answer');

    let layer, timer, motions=[];
    // Use the animation clock for typing delays so a suspended WebView can pause them too.
    function later(callback,ms){
      timer=animate(chat,[],ms);
      timer.onfinish=callback;
    }
    function clear(){
      timer?.cancel();
      motions.forEach(m=>{m.onfinish=null;m.cancel();frozen.delete(m)});
      motions=[];
      layer?.remove();
      layer=null;
      draft.textContent='';
      input.classList.remove('attached','composing');
      chat.classList.remove('sending');
      sendButton.disabled=true;
    }
    function finish(){
      clear();
      chat.classList.add('sent','matched','waiting','answered','merged');
      dialog.classList.remove('stillMeet');
      dialog.classList.add('chatReady');
      advanceAfter(replyHold,()=>close(false));
      replay.disabled=reduce.matches;
      thread.scrollTop=thread.scrollHeight;
    }
    function animate(el,frames,duration,delay=0,easing='cubic-bezier(.22,.7,.21,1)'){
      const m=el.animate(frames,{duration:paced(duration),delay:paced(delay),easing,fill:'both'});
      motions.push(m);
      if(stopped()){m.pause();frozen.add(m)}
      return m;
    }
    // Keep the thread bottom-aligned while each new message displaces the previous one.
    function advance(state){
      const top=exchange.getBoundingClientRect().top;
      chat.classList.add(state);
      thread.scrollTop=thread.scrollHeight;
      const shift=top-exchange.getBoundingClientRect().top;
      if(shift)animate(exchange,[{transform:`translateY(${shift}px)`},{transform:'none'}],420);
    }
    function reply(){
      advance('matched');
      // The White Wolf locket opens once when the matching collectible arrives.
      const motion=document.createElement('gift-motion');
      motion.dataset.key='white-wolf';
      motion.dataset.once='';
      motion.setAttribute('aria-hidden','true');
      incoming.querySelector('.silverWolf .wolfArt').prepend(motion);
      Array.from(incoming.children).forEach((item,i)=>animate(item,[
        {transform:'translate3d(-8px,16px,0) rotate(-4deg) scale(.76)',opacity:0},
        {transform:'translateY(-2px) rotate(.7deg) scale(1.025)',opacity:1,offset:.72},
        {transform:'none',opacity:1}
      ],480,i*125,'cubic-bezier(.22,.62,.35,1)'));
      later(()=>{
        advance('waiting');
        later(()=>{
          advance('answered');
          animate(answer,[{transform:'scale(.84) translateY(4px)',opacity:.42},
            {transform:'scale(1.025)',opacity:1,offset:.7},{transform:'none'}],390);
          later(()=>{
            chat.classList.add('merged');
            later(finish,490);
          },1050);
        },1000);
      },900);
    }
    // Fly the attachment and completed draft to their final positions in a single send.
    function send(){
      if(sendButton.disabled || draft.textContent!==prompt)return;
      timer?.cancel();
      sendButton.disabled=giftButton.disabled=true;
      const thumb=attachment.getBoundingClientRect(), textBox=draft.getBoundingClientRect();
      input.classList.remove('composing','attached');
      draft.textContent='';
      chat.classList.add('sent','sending');
      thread.scrollTop=thread.scrollHeight;
      const target=card.getBoundingClientRect(), bubble=sent.getBoundingClientRect();
      const dx=thumb.left+thumb.width/2-target.left-target.width/2;
      const dy=thumb.top+thumb.height/2-target.top-target.height/2;
      animate(sendButton.querySelector('svg'),[
        {transform:'none',opacity:1},
        {transform:'translate(-3px,3px) scale(.8)',opacity:1,offset:.23,easing:'ease-in'},
        {transform:'translate(25px,-26px) scale(.62)',opacity:0,offset:.57},
        {transform:'translate(-9px,9px) scale(.72)',opacity:0,offset:.58},
        {transform:'none',opacity:1}
      ],540,0,'ease-out');
      animate(tint,[{opacity:1},{opacity:0}],300);
      animate(card,[
        {transform:`translate3d(${dx}px,${dy}px,0) rotate(0deg) scale(${thumb.width/target.width})`,easing:'ease-out'},
        {transform:`translate3d(${dx*.48}px,${dy*.16}px,0) rotate(-5deg) scale(.68)`,offset:.39,easing:'ease-out'},
        {transform:'translateY(-4px) rotate(1deg) scale(1.023)',offset:.78},{transform:'none'}
      ],540,0,'ease-in-out');
      animate(sent,[
        {transform:`translate3d(${textBox.left-bubble.left-14}px,${textBox.top-bubble.top-10}px,0) scale(.92)`,opacity:0},
        {opacity:1,offset:.46},{transform:'none',opacity:1}
      ],420,105).onfinish=()=>{
        chat.classList.remove('sending');
        later(reply,420);
      };
      pulse('soft');
    }
    function compose(){
      layer?.remove();
      layer=null;
      input.classList.add('attached');
      pulse('light');
      animate(attachment,[{transform:'scale(.88)'},{transform:'scale(1.07)'},{transform:'none'}],280);
      animate(attachment.querySelector('.giftFace'),[{opacity:1},{opacity:0}],390);
      animate(tint,[
        {opacity:0,transform:'scaleX(.18)'},{opacity:1,transform:'scaleX(.87)',offset:.64},
        {opacity:1,transform:'none'}
      ],430,0,'cubic-bezier(.15,.55,.31,1)');
      animate(input.querySelector('.typeGlass'),[
        {transform:'none'},{transform:'translateY(3px) scale(1.014,.94)',offset:.22},
        {transform:'translateY(-1px) scale(.996,1.02)',offset:.58},{transform:'none'}
      ],360,0,'ease-out');
      animate(attachment.querySelector('img'),[{transform:'scale(.82)'},{transform:'none'}],370);
      replay.disabled=giftButton.disabled=false;
      let n=0;
      function type(){
        input.classList.add('composing');
        draft.textContent=prompt.slice(0,++n);
        if(n<prompt.length)later(type,prompt[n-1]===' '?105:54);
        else {
          sendButton.disabled=false;
          later(send,600);
        }
      }
      later(type,540);
    }
    function attach(source){
      cancelAdvance();
      clear();
      if(reduce.matches){finish();return}
      incoming.querySelector('gift-motion')?.remove();
      const start=source?.box || art.getBoundingClientRect();
      dialog.classList.remove('chatReady');
      chat.classList.remove('sent','matched','waiting','answered','merged');
      giftButton.disabled=replay.disabled=true;
      layer=document.createElement('div');
      layer.className='giftFlight';
      layer.setAttribute('aria-hidden','true');
      layer.innerHTML='<div class="travelTile"><span class="giftFace"></span></div>';
      dialog.append(layer);
      const tile=layer.firstElementChild, glass=tile.firstElementChild;
      const wolf=source?.img || art.cloneNode();
      wolf.className='travelWolf';
      tile.append(wolf);
      // The starting artwork takes up 71% of its original glass square.
      const size=start.width/.71;
      const x=start.left+start.width/2,y=start.top+start.height/2;
      tile.style.cssText=`width:${size}px;left:${x-size/2}px;top:${y-size/2}px`;
      const target=attachment.getBoundingClientRect();
      const dx=target.left+target.width/2-x,dy=target.top+target.height/2-y;
      const headerBottom=chat.querySelector('.chatHead').getBoundingClientRect().bottom;
      const lift=Math.min(45,Math.max(0,y-size/2-headerBottom-12));
      const scale=target.width/size;
      const pose=(a,b,k,r=0)=>`translate3d(${a}px,${b}px,0) rotate(${r}deg) scale(${k})`;
      const meet=source && automatic;
      const hold=meet?2200:0;
      if(source){
        layer.prepend(source.scene);
        animate(source.scene.querySelector('.record'),[
          {opacity:1,transform:'none'},{opacity:0,transform:'translateY(38px) scale(.94)'}
        ],355);
        animate(source.scene,[{opacity:1},{opacity:0}],490,120).onfinish=()=>source.scene.remove();
        if(meet){
          const heading=chat.querySelector('.chatHead h1');
          const header=heading.getBoundingClientRect();
          const scaleTitle=Math.min(2,dialog.clientWidth*.68/header.width);
          const titleY=headerBottom+(dialog.clientHeight-headerBottom)*.225;
          const enter=titleY-header.top-header.height/2;
          const at=dy=>'translateY('+dy+'px) scale('+scaleTitle+')';
          animate(heading,[
            {opacity:0,transform:at(enter+18),easing:'ease-out'},
            {opacity:1,transform:at(enter),offset:.26},
            {opacity:1,transform:at(enter),offset:.70,easing:'cubic-bezier(.42,0,.2,1)'},
            {opacity:1,transform:'none'}
          ],hold+360,360,'linear');
          animate(chat.querySelector('.meetLead'),[
            {opacity:0},{opacity:1,offset:.21},{opacity:1,offset:.80},{opacity:0}
          ],hold-100,325,'linear');
        }else animate(chat.querySelector('.chatHead'),[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],520,465);
      }
      animate(input,[{opacity:0,transform:'translateY(30px)'},{opacity:1,transform:'none'}],460,435+hold);
      animate(glass,[
        {transform:'scale(.65)',opacity:0},{transform:'scale(1.04)',opacity:1,offset:.7},
        {transform:'scale(1)',opacity:1}
      ],470,135);
      // Ease into a short hover, then accelerate vertically until the glass hits the field.
      const duration=1460+hold;
      const hover=meet?headerBottom+(dialog.clientHeight-headerBottom)*.575-y:-lift;
      const k0=meet?Math.min(.86,dialog.clientHeight*.324/size):1;
      const path=[
        {transform:pose(0,0,1),easing:'cubic-bezier(.15,.72,.24,1)'},
        {transform:pose(0,hover,k0*1.035,-4),offset:(394+hold*.16)/duration,easing:'ease-in-out'},
        {transform:pose(0,hover+4,k0,2),offset:(613+hold)/duration}
      ];
      for(let i=1;i<=28;i++){
        const t=i/28;
        const x=dx*t*(2-t), y=(4+hover)*(1-t*t)+dy*t*t;
        const k=k0+(scale-k0)*t*(.55+.45*t);
        path.push({offset:(613+hold+847*t)/duration,transform:pose(x,y,k,2*(1-t)-7*Math.sin(Math.PI*t))});
      }
      animate(tile,path,duration,0,'linear').onfinish=compose;
    }
    replay.onclick=giftButton.onclick=()=>attach();
    sendButton.onclick=send;
    const resize=()=>{
      if(!layer || stopped())return;
      clear();
      compose();
    };
    window.addEventListener('resize',resize);
    reduce.addEventListener('change',finish);
    // Keep Back in Telegram's own header, clear of the centered title.
    const nativeBack=telegram?.isVersionAtLeast?.('6.1') && telegram.BackButton;
    const goBack=()=>{ if(dialog.open && page===2)backButton.click() };
    if(nativeBack){
      nativeBack.onClick(goBack);
      nativeBack.show();
    }
    stopView=()=>{
      if(nativeBack){
        nativeBack.offClick(goBack);
        nativeBack.hide();
      }
      clear();
      dialog.classList.remove('chatReady','stillMeet');
      window.removeEventListener('resize',resize);
      reduce.removeEventListener('change',finish);
    };
    if(origin)attach(origin);
    else if(automatic && reduce.matches){
      dialog.classList.add('stillMeet');
      advanceAfter(paced(2400),()=>{
        dialog.classList.remove('stillMeet');
        finish();
      });
    }else finish();
  }
  function personalize(){
    const featured=['heartlocket','durovscap','astralshard','plushpepe','lootbag','witchhat',
      'magicpotion','swisswatch','toybear','nekohelmet','preciouspeach','eternalrose',
      'tophat','lovepotion','electricskull','diamondring','easteregg','eternalcandle',
      'genielamp','hangingstar','jellybunny','jinglebells','lovecandle','petsnake',
      'rarebird','recordplayer','sakuraflower','santahat','signetring','snowglobe',
      'starnotepad','tamagadget','valentinebox'];
    const roster=[...featured.map(id=>id===gift.slug?gift:collectionBySlug.get(id)),
      ...collections.filter(x=>!featured.includes(x.slug))];
    const colors=['62 167 119','130 154 188','173 132 223','106 163 197','215 169 105','98 142 201',
      '152 137 222','123 155 173','207 134 153','85 144 159','205 123 143','158 127 160'];
    const posters=new Map(roster.map((x,i)=>[x.slug,i===0?'highlights/heartlocket.png':
      i<featured.length?'collage/'+x.slug+'.png':modelArt(x,x.sample.model,128)]));
    body.innerHTML=`<div class="tourChoose">
      ${copy('Choose collectibles','Your picks appear first in the gallery.')}
      <label class="pickerSearch">${icon('search',18)}
        <input class="modelSearch" type="search" autocomplete="off" enterkeyhint="search" aria-label="Search collectibles" placeholder="Search ${collections.length} collectibles">
      </label>
      <div class="pickGrid"></div></div>`;
    const input=body.querySelector('input');
    const grid=body.querySelector('.pickGrid');
    next.innerHTML='<span class="pickStack" aria-hidden="true"></span>Enter εditions<span class="pickCount" aria-live="polite"></span>';
    const stack=next.querySelector('.pickStack'), count=next.querySelector('.pickCount');
    const flights=new Set();
    function counter(){
      stack.replaceChildren();
      for(const id of [...picks].slice(-3)){
        const img=new Image();
        img.alt='';
        img.referrerPolicy='no-referrer';
        img.onerror=()=>img.remove();
        img.src=posters.get(id);
        stack.append(img);
      }
      count.textContent=picks.size||'';
      next.setAttribute('aria-label','Enter Editions, '+picks.size+' selected');
    }
    function collect(pick){
      const image=pick.querySelector('img');
      const target=stack.lastElementChild;
      if(reduce.matches || !image?.naturalWidth || !target)return;
      const start=image.getBoundingClientRect(), end=target.getBoundingClientRect();
      const dx=end.left+end.width/2-start.left-start.width/2;
      const dy=end.top+end.height/2-start.top-start.height/2;
      const flight=image.cloneNode();
      flight.removeAttribute('loading');
      flight.className='pickFlight';
      flight.style.cssText=`top:${start.top}px;left:${start.left}px;width:${start.width}px;height:${start.height}px`;
      dialog.append(flight);
      flights.add(flight);
      target.animate([{opacity:0},{opacity:0,offset:.77},{opacity:1}],490);
      const move=flight.animate([
        {transform:'none'},
        {transform:`translate3d(${dx*.34}px,${dy*.16-22}px,0) rotate(-8deg) scale(.91)`,offset:.32},
        {transform:`translate3d(${dx}px,${dy}px,0) scale(${end.width/start.width})`}
      ],{duration:480,easing:'cubic-bezier(.36,.03,.24,1)'});
      move.onfinish=move.oncancel=()=>{flight.remove();flights.delete(flight)};
    }
    // Keep tiles mounted while filtering so a search doesn't reload the artwork.
    grid.innerHTML=roster.map((x,i)=>`<button type="button" class="pick" style="--shine:${colors[i%colors.length]}" data-slug="${x.slug}" aria-pressed="${picks.has(x.slug)}">
      <span class="pickArt"><img src="${esc(posters.get(x.slug))}" alt="" loading="${i<9?'eager':'lazy'}" decoding="async" referrerpolicy="no-referrer" draggable="false"></span>
      <span class="pickName">${esc(x.title)}</span><i>${icon('check',13)}</i></button>`).join('')+
      '<p class="pickEmpty" hidden>No matches. Try another name.</p>';
    grid.addEventListener('error',event=>{
      const img=event.target;
      if(!(img instanceof HTMLImageElement))return;
      const id=img.closest('.pick').dataset.slug;
      const fallback=tokenArt(collectionBySlug.get(id));
      if(img.src===fallback){img.parentNode.innerHTML=icon('spark',26);return}
      posters.set(id,fallback);
      img.src=fallback;
    },true);
    const tiles=Array.from(grid.querySelectorAll('.pick'));
    const keys=roster.map(x=>[clean(x.title),clean(x.sample.model)]);
    function render(){
      const q=clean(filter);
      let shown=0;
      tiles.forEach((tile,i)=>{
        tile.hidden=!keys[i].some(k=>k.includes(q));
        if(tile.hidden)return;
        if(shown<12)tile.style.setProperty('--lag',(q?0:100+shown*42)+'ms');
        tile.classList.toggle('arriving',shown++<12);
      });
      grid.querySelector('.pickEmpty').hidden=!!shown;
      grid.scrollTop=0;
    }
    grid.onclick=e=>{
      const pick=e.target.closest('.pick');
      if(!pick)return;
      const key=pick.dataset.slug;
      const adding=!picks.has(key);
      if(adding)picks.add(key);else picks.delete(key);
      pick.setAttribute('aria-pressed',String(adding));
      pulse(adding?'medium':'soft');
      counter();
      if(adding)collect(pick);
      if(!reduce.matches && picks.size)count.animate([{transform:'scale(.72)'},{transform:'scale(1.12)'},{transform:'none'}],320);
    };
    input.value=filter;
    input.oninput=()=>{filter=input.value;render()};
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
    counter();render();
    stopView=()=>{
      for(const flight of flights)flight.remove();
      next.removeAttribute('aria-label');
    };
  }
  function show(i){
    cancelAdvance();
    let origin;
    if(page===0 && i===1 && !reduce.matches){
      const wolf=body.querySelector('[data-token="heartlocket"]');
      origin={tile:wolf,x:dialog.clientWidth/2,y:dialog.clientHeight*.52,width:wolf.offsetWidth*.74,angle:-10};
      wolf.remove();
    }
    if(page===1 && i===2 && !reduce.matches && !dialog.classList.contains('airborne')){
      const img=body.querySelector('.current');
      const box=img.getBoundingClientRect();
      const panel=body.querySelector('.showcase');
      const p=panel.getBoundingClientRect();
      const scene=document.createElement('div');
      scene.className='giftDeparture';
      panel.style.cssText+=`;position:absolute;left:${p.left}px;top:${p.top}px;width:${p.width}px;height:${p.height}px`;
      panel.querySelector('h1').removeAttribute('id');
      scene.append(dialog.querySelector('.exhibitLight').cloneNode(true),panel);
      origin={img,box,scene};
    }
    stopView?.();stopView=null;page=i;
    dialog.dataset.page=i;
    backButton.hidden=i===0;
    next.textContent=['Get started','Next',automatic?'Choose collectibles':'Continue','Enter εditions'][i];
    track.setAttribute('aria-label','Step '+(i+1)+' of 4');
    track.innerHTML=Array.from({length:4},(_,j)=>`<span class="${i===j?'now':i>j?'done':''}"></span>`).join('');
    [welcome,discover,concierge,personalize][page](origin);
    body.scrollTop=0;
    if(!intro.open && !dialog.classList.contains('airborne'))body.querySelector('h1').focus({preventScroll:true});
    if(stopped())syncPlayback();
  }
  function close(commit){
    stopAutoplay();
    stopView?.();stopView=null;
    if(commit){
      for(const id of saved)if(collectionBySlug.has(id))saved.delete(id);
      for(const id of picks)saved.add(id);
    }
    finished=true;
    persist();
    dialog.close();
    frozen.clear();
    body.replaceChildren();
    if(!current && !demo)catalogGrid();
  }
  function open(){
    if(dialog.open)return;
    collage=null;
    picks=new Set([...saved].filter(slug=>collectionBySlug.has(slug)));
    filter='';
    dialog.showModal();
    show(0);
  }
  function openPicker(){
    stopAutoplay();
    if(reduce.matches){show(3);return}
    const frame=dialog.querySelector('.tourFrame');
    const exit=frame.animate([{opacity:1,transform:'none'},
      {opacity:0,transform:'translateY(-12px) scale(.985)'}],{duration:270,easing:'ease-in',fill:'both'});
    next.disabled=true;
    const cleanup=stopView;
    stopView=()=>{
      exit.onfinish=null;
      exit.cancel();
      next.disabled=false;
      cleanup();
    };
    exit.onfinish=()=>show(3);
  }
  next.onclick=()=>{
    pulse('light');
    if(page===0){if(!automatic)startGuide();return}
    if(page===3){close(true);return}
    if(page===2){openPicker();return}
    show(page+1);
  };
  backButton.onclick=()=>{
    pulse('soft');
    stopAutoplay();
    if(page)show(page-1);
  };
  dialog.oncancel=e=>{e.preventDefault();if(page || automatic)backButton.click();else close(false)};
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
