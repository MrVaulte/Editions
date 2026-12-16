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
    body.innerHTML=`<section class="showcase" aria-label="White Wolf">
      <div class="exhibit">
        <div class="specimen"></div>
      </div>
      <div class="glassDetails">
        <div class="record" aria-live="polite"></div>
      </div>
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
      const step=24;
      let delay=190;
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
        delay+=55;
      }
      record.querySelector('footer').style.animationDelay=delay+'ms';
    }
    function render(){
      const s=gift.sample;
      const tint=document.createElement('div');
      tint.style.setProperty('--beam',gift.color);
      sky.append(tint);
      panel.style.setProperty('--beam',gift.color);
      record.innerHTML=`<header><a ${giftLink(s.serial)}><h1 id="tourTitle" tabindex="-1">${esc(gift.title)}</h1><span class="issue">#${s.serial}</span></a>
        <a class="tonPrice" href="https://fragment.com/gift/${gift.slug}-${s.serial}" target="_blank" rel="noopener noreferrer" aria-label="Asking price ${gift.price} TON on Fragment, 15 December 2026">
         <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4.6 4h14.8q2.4 0 1.1 2.2L12 21 3.5 6.2Q2.2 4 4.6 4ZM12 4v17"/></svg>${gift.price.toLocaleString('en-US')} TON</a></header>
         <dl>${['model','backdrop','symbol'].map((key,i)=>`<div><dt>${key}</dt><dd>${esc(s[key])}<span>${gift.odds[i]}</span></dd></div>`).join('')}</dl>
         <footer>Asking price · Fragment · 15 Dec 2026</footer>`;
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
      [face,reverse].forEach((side,i)=>{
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
        unbox(withImpact && !reduce.matches);
      }
      flight.onfinish=()=>land(true);
      pending={finish:()=>land(false),cancel:release};
    }
    stage.append(face);
    render();
    if(origin && !reduce.matches)liftTile();
    else unbox(false);
    const halt=()=>pending?.finish();
    document.addEventListener('editions-suspend',halt);
    reduce.addEventListener('change',halt);
    stopView=()=>{
      pending?.cancel();
      sky.remove();
      dialog.querySelector('.departing')?.remove();
      document.removeEventListener('editions-suspend',halt);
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
    const prompt='Find me 3 more like this';
    // Public Telegram metadata confirms the White Wolf model and Roman Silver backdrop.
    const match={serial:263,backdrop:'Roman Silver',symbol:'Celtic Wolf'};
    body.innerHTML=`<section class="wolfChat" aria-label="Concierge demo">
      <div class="chatHead">
        <button class="replayChat" aria-label="Replay Concierge demo">
          <svg class="starAvatar" viewBox="30 20 44 44" fill="white" aria-hidden="true">
            <g class="twinkles">
              <path d="M58 25C60 35 60 35 70 37C60 39 60 39 58 49C56 39 56 39 46 37C56 35 56 35 58 25Z"/>
              <path d="M43 40C44 47 45 48 52 49C45 50 44 51 43 58C42 51 41 50 34 49C41 48 42 47 43 40Z"/>
              <path d="M41 25Q42 29 46 30Q42 31 41 35Q40 31 36 30Q40 29 41 25Z"/>
            </g>
          </svg>
        </button>
        <h1 id="tourTitle" tabindex="-1">Concierge</h1>
      </div>
      <div class="chatThread">
        <div class="exchange">
          <a class="wolfPost" ${giftLink(gift.sample.serial)} style="--center:#8fae78;--edge:#4b825b">
            <div class="wolfArt"><img src="highlights/heartlocket.png" alt=""></div>
            <strong>White Wolf</strong>
            <small>Heart Locket #1284</small>
          </a>
          <div class="chatSent">${prompt}</div>
          <div class="answer" aria-live="polite">
            <div class="thinking" aria-label="Searching"><i></i><i></i><i></i></div>
            <div class="found">
              <p>I found one more <b>White Wolf</b> with a <b>${match.backdrop}</b> backdrop.</p>
              <a class="wolfMatch" ${giftLink(match.serial)} aria-label="Open White Wolf #${match.serial} in Telegram">
                <span class="silverArt"><img src="highlights/heartlocket.png" alt=""></span>
                <span><strong>Heart Locket #${match.serial}</strong><small>White Wolf · ${match.symbol}</small></span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>
              </a>
            </div>
          </div>
        </div>
      </div>
      <div class="chatInput">
        <button class="giftDemo" aria-label="Replay gift delivery">
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7.5" width="20" height="5" rx="1.5"/><path d="M4 13v6.5q0 1.5 1.5 1.5h13q1.5 0 1.5-1.5V13M12 7.5V21M12 7.5C11 1 5 1 5 4.8q0 2.7 4 2.7M12 7.5C13 1 19 1 19 4.8q0 2.7-4 2.7"/></svg>
        </button>
        <div class="typeGlass" aria-hidden="true"><span class="draft"></span></div>
        <button class="sendDemo" aria-label="Send demo message">${icon('send',22)}</button>
      </div>
    </section>`;
    const chat=body.querySelector('.wolfChat');
    const card=chat.querySelector('.wolfPost');
    const art=card.querySelector('img');
    const draft=chat.querySelector('.draft');
    const sent=chat.querySelector('.chatSent');
    const input=chat.querySelector('.chatInput');
    const replay=chat.querySelector('.replayChat');
    const giftButton=chat.querySelector('.giftDemo');
    const sendButton=chat.querySelector('.sendDemo');
    const thread=chat.querySelector('.chatThread');
    const exchange=chat.querySelector('.exchange');
    const found=chat.querySelector('.found');

    let layer, timer, motions=[];
    // Use the animation clock for typing delays so a suspended WebView can pause them too.
    function later(callback,ms){
      timer=animate(chat,[],ms);
      timer.onfinish=callback;
    }
    function clear(){
      timer?.cancel();
      motions.forEach(m=>{m.onfinish=null;m.cancel()});
      motions=[];
      layer?.remove();
      layer=null;
      draft.textContent='';
      input.classList.remove('composing');
      sendButton.disabled=true;
    }
    function finish(){
      clear();
      chat.classList.add('delivered','sent','waiting','answered','merged');
      dialog.classList.add('chatReady');
      replay.disabled=reduce.matches;
      thread.scrollTop=thread.scrollHeight;
    }
    function animate(el,frames,duration,delay=0,easing='cubic-bezier(.22,.7,.21,1)'){
      const m=el.animate(frames,{duration,delay,easing,fill:'both'});
      motions.push(m);
      if(suspended)m.pause();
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
      advance('waiting');
      later(()=>{
        advance('answered');
        animate(found,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],380,110);
        animate(found.querySelector('.wolfMatch'),[{opacity:0,transform:'scale(.88)'},{opacity:1,transform:'none'}],410,220);
        later(()=>{
          chat.classList.add('merged');
          later(finish,490);
        },1150);
      },970);
    }
    function send(){
      if(sendButton.disabled)return;
      timer?.cancel();
      sendButton.disabled=giftButton.disabled=true;
      const a=draft.getBoundingClientRect();
      draft.textContent='';
      input.classList.remove('composing');
      advance('sent');
      sendButton.animate([{transform:'scale(1)'},{transform:'scale(.78)'},{transform:'scale(1)'}],240);
      // The parent also moves up by one bubble height during delivery.
      const b=sent.getBoundingClientRect();
      animate(sent,[{transform:`translate(${a.left-b.left-12}px,${a.top-b.top-10}px) scale(.93)`,opacity:.45},
        {transform:'none',opacity:1}],400).onfinish=()=>{later(reply,280)};
      pulse('soft');
    }
    function compose(){
      chat.classList.add('delivered');
      animate(card,[{transform:'scale(.64)',opacity:0},{transform:'scale(1.035)',opacity:1,offset:.7},{transform:'none'}],420);
      pulse('light');
      giftButton.disabled=sendButton.disabled=false;
      let n=0;
      function type(){
        input.classList.add('composing');
        draft.textContent=prompt.slice(0,++n);
        if(n<prompt.length)later(type,prompt[n-1]===' '?105:54);
        else {
          later(send,480);
        }
      }
      later(type,480);
    }
    function pack(source){
      clear();
      if(reduce.matches){finish();return}
      const start=source?.box || art.getBoundingClientRect();
      dialog.classList.remove('chatReady');
      chat.classList.remove('delivered','sent','waiting','answered','merged');
      giftButton.disabled=true;
      replay.disabled=true;
      layer=document.createElement('div');
      layer.className='mailFlight';
      layer.setAttribute('aria-hidden','true');
      layer.innerHTML=`<div class="mailRig">
        <div class="mailBack"><div class="openFold"></div></div>
        <div class="mailPocket"><div class="closedFold"></div><span class="wax"></span></div>
      </div>`;
      dialog.append(layer);
      const rig=layer.firstElementChild, pocket=rig.lastElementChild;
      pocket.querySelector('.wax').append(staticMark.cloneNode(true));
      const liner=rig.querySelector('.openFold');
      liner.innerHTML=`<svg viewBox="0 0 320 147" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="lining" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M13 0 26 13 13 26 0 13Z" stroke="#dbdbdb" stroke-opacity=".22" stroke-width=".75" fill="none"/>
          <path d="m13 8 1.2 3.8L18 13l-3.8 1.2L13 18l-1.2-3.8L8 13l3.8-1.2Z" fill="#e7e7e7" opacity=".65"/>
        </pattern></defs>
        <path d="M5 147V133L151 19Q160 12 169 19L315 133V147" fill="url(#lining)" stroke="#ededed" stroke-width="2"/>
      </svg>`;
      const wolf=source?.img || art.cloneNode();
      wolf.className='mailWolf';
      rig.insertBefore(wolf,pocket);
      const box=rig.getBoundingClientRect(), target=art.getBoundingClientRect();
      const cx=box.left+box.width/2, cy=box.top+box.height/2;
      const move=(x,y,k,r=0)=>`translate3d(${x}px,${y}px,0) rotate(${r}deg) scale(${k})`;
      const align=(rect,k)=>move(rect.left+rect.width/2-cx,rect.top+rect.height/2-cy,k);
      const size=wolf.offsetWidth;
      const high=Math.max(-box.width*.93,dialog.clientHeight*.13+size*.6-cy);
      // The gift travels between the back and the front pocket. Fold only after it clears the rim.
      animate(wolf,[
        {transform:align(start,start.width/size),easing:'cubic-bezier(.16,.68,.32,1)'},
        {transform:move(0,high,1.12,-7),offset:.39},
        {transform:move(0,high-6,1.07,3),offset:.53,easing:'cubic-bezier(.5,0,.7,1)'},
        {transform:move(0,box.height*.24,.44),offset:.94,opacity:1},
        {transform:move(0,box.height*.26,.4),opacity:0}
      ],1250,0,'linear');
      for(const paper of [rig.firstElementChild,pocket]){
        animate(paper,[{transform:move(0,box.height,.76,-8),opacity:0},{transform:move(0,0,1),opacity:1}],540,125);
      }
      animate(liner,[{transform:'rotateX(0)'},{transform:'rotateX(-90deg)'}],200,1120,'ease-in').onfinish=()=>liner.remove();
      animate(rig.querySelector('.closedFold'),[{transform:'rotateX(90deg)'},{transform:'rotateX(0)'}],230,1320);
      animate(rig.querySelector('.wax'),[{opacity:0,transform:'scale(1.7)'},{opacity:1,transform:'scale(.91)'},{opacity:1,transform:'scale(1)'}],310,1460);
      animate(rig,[
        {transform:move(0,0,1)},{transform:move(-14,12,1.04,-8),offset:.28,easing:'ease-in'},
        {transform:align(target,.36),opacity:1}
      ],630,1870,'ease-out').onfinish=()=>{
        layer.remove();layer=null;
        replay.disabled=false;
        compose();
      };
      if(source){
        layer.prepend(source.scene);
        animate(source.scene,[{opacity:1},{opacity:0}],540).onfinish=()=>source.scene.remove();
        animate(chat.querySelector('.chatHead'),[{opacity:0,transform:'translateY(20px)'},{opacity:1,transform:'none'}],620,1030);
        animate(input,[{opacity:0,transform:'translateY(35px)'},{opacity:1,transform:'none'}],610,980);
      }
    }
    replay.onclick=giftButton.onclick=()=>pack();
    sendButton.onclick=send;
    const pause=()=>motions.forEach(m=>{if(m.playState==='running')m.pause()});
    const resume=()=>motions.forEach(m=>{if(m.playState==='paused')m.play()});
    const resize=()=>{if(layer && !suspended && !document.hidden)finish()};
    document.addEventListener('editions-suspend',pause);
    document.addEventListener('editions-resume',resume);
    window.addEventListener('resize',resize);
    reduce.addEventListener('change',finish);
    stopView=()=>{
      clear();
      dialog.classList.remove('chatReady');
      document.removeEventListener('editions-suspend',pause);
      document.removeEventListener('editions-resume',resume);
      window.removeEventListener('resize',resize);
      reduce.removeEventListener('change',finish);
    };
    if(origin)pack(origin);else finish();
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
      const items=[gift,...collections.filter(x=>x.slug!==gift.slug)]
        .filter(x=>clean(x.title).includes(clean(filter)) || (x===gift && clean(gift.sample.model).includes(clean(filter))));
      grid.innerHTML=items.map(x=>`<button type="button" class="pick" data-slug="${x.slug}" aria-pressed="${picks.has(x.slug)}">
        <span class="art nft">${x===gift?'<img class="pickWolf" src="highlights/heartlocket.png" alt="White Wolf">':nftImage(x)}<i>${icon('check',16)}</i></span>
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
    if(page===1 && i===2 && !reduce.matches && !dialog.classList.contains('airborne')){
      const img=body.querySelector('.current');
      const box=img.getBoundingClientRect();
      const panel=body.querySelector('.showcase');
      const p=panel.getBoundingClientRect();
      const scene=document.createElement('div');
      scene.className='mailDeparture';
      panel.style.cssText+=`;position:absolute;left:${p.left}px;top:${p.top}px;width:${p.width}px;height:${p.height}px`;
      panel.querySelector('h1').removeAttribute('id');
      scene.append(dialog.querySelector('.exhibitLight').cloneNode(true),panel);
      origin={img,box,scene};
    }
    stopView?.();stopView=null;page=i;
    dialog.dataset.page=i;
    backButton.hidden=i===0;
    skip.hidden=i===3;
    next.textContent=['Get started','Next','Continue','Enter εditions'][i];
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
    filter='';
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
