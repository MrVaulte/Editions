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
      const step=24;
      let delay=190;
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
        delay+=55;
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
    const prompt='Find me one like this';
    const match={serial:263,model:'White Wolf',backdrop:'Roman Silver',symbol:'Celtic Wolf'};
    function post(item,incoming=false){
      return `<a class="wolfPost${incoming?' wolfMatch':''}" ${giftLink(item.serial)}
        aria-label="Open ${item.model}, Heart Locket #${item.serial}, ${item.backdrop}, ${item.symbol} in Telegram">
        <div class="wolfArt"><img src="highlights/heartlocket.png" alt=""></div>
        <strong>${item.model}</strong>
        <small>Heart Locket #${item.serial}</small>
        <svg class="giftArrow" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 12 4M4.5 4H12v7.5"/></svg>
      </a>`;
    }
    body.innerHTML=`<section class="wolfChat" aria-label="Concierge demo">
      <div class="chatHead">
        <button class="replayChat" aria-label="Replay Concierge demo">
          <svg class="starAvatar" viewBox="29 19 46 46" fill="white" aria-hidden="true">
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
          ${post(gift.sample)}
          <div class="chatSent">${prompt}</div>
          ${post(match,true)}
          <div class="answer" aria-live="polite">
            <div class="thinking" aria-label="Concierge is typing"><i></i><i></i><i></i></div>
            <p class="found">Here’s one in <b>${match.backdrop}</b>.</p>
          </div>
        </div>
      </div>
      <div class="chatInput">
        <button class="giftDemo" aria-label="Replay gift delivery">
          <svg viewBox="460 210 616 604" fill="none" stroke="currentColor" stroke-width="29" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M768 394C722 179 560 243 579 326C587 365 635 394 684 394M768 394C814 179 976 243 957 326C949 365 901 394 852 394"/>
            <rect x="499" y="394" width="537" height="118" rx="43"/>
            <path d="M537 512V716Q537 776 597 776H938Q998 776 998 716V512M728 394V776M808 394V776"/>
          </svg>
        </button>
        <div class="typeGlass" aria-hidden="true">
          <span class="fieldTint"></span>
          <span class="attachment"><span class="giftFace"></span><img src="highlights/heartlocket.png" alt=""></span>
          <span class="draft"></span>
        </div>
        <button class="sendDemo" aria-label="Send demo message" disabled>
          <svg viewBox="454 385 420 420" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M510 546 776 428C814 410 856 444 841 489L761 731C752 760 716 772 689 753L651 726 617 757C600 773 573 763 575 738L580 682Q581 671 572 667L506 635C470 619 468 565 510 546Z
              M521 577C510 582 510 597 521 602L593 640 742 528C746 525 750 529 746 533L628 671Q617 683 615 698L609 727 642 690Q648 683 657 690L708 725Q723 735 728 718L808 477Q815 451 790 459Z"/>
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
      motions.forEach(m=>{m.onfinish=null;m.cancel()});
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
      advance('matched');
      animate(incoming,[{transform:'translateY(12px) scale(.8)',opacity:0},
        {transform:'scale(1.025)',opacity:1,offset:.74},{transform:'none'}],430);
      later(()=>{
        advance('waiting');
        later(()=>{
          advance('answered');
          animate(answer,[{transform:'scale(.94)',opacity:.5},{transform:'none',opacity:1}],330);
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
        {transform:'scale(1)'},{transform:'scale(.72)'},{transform:'translate(4px,-4px)'},{transform:'none'}
      ],350);
      animate(tint,[{opacity:1},{opacity:0}],300);
      animate(card,[
        {transform:`translate3d(${dx}px,${dy}px,0) scale(${thumb.width/target.width})`},
        {transform:'translateY(-3px) scale(1.015)',offset:.79},{transform:'none'}
      ],540);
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
      animate(tint,[{opacity:0},{opacity:1}],440);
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
      clear();
      if(reduce.matches){finish();return}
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
      const lift=Math.min(48,Math.max(14,y-size/2-35));
      const scale=target.width/size;
      const pose=(a,b,k,r=0)=>`translate3d(${a}px,${b}px,0) rotate(${r}deg) scale(${k})`;
      if(source){
        layer.prepend(source.scene);
        animate(source.scene,[{opacity:1},{opacity:0}],550,120).onfinish=()=>source.scene.remove();
        animate(chat.querySelector('.chatHead'),[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],520,465);
      }
      animate(input,[{opacity:0,transform:'translateY(30px)'},{opacity:1,transform:'none'}],460,435);
      animate(glass,[
        {transform:'scale(.65)',opacity:0},{transform:'scale(1.04)',opacity:1,offset:.7},
        {transform:'scale(1)',opacity:1}
      ],470,135);
      animate(tile,[
        {transform:pose(0,0,1),easing:'cubic-bezier(.15,.72,.24,1)'},
        {transform:pose(0,-lift,1.04,-4),offset:.29},
        {transform:pose(0,-lift+4,1,1.5),offset:.43,easing:'cubic-bezier(.42,0,.68,.5)'},
        {transform:pose(dx*.65,dy*.58,.5+scale*.25,-5),offset:.79,easing:'cubic-bezier(.25,.55,.55,1)'},
        {transform:pose(dx,dy,scale)}
      ],1550,0,'linear').onfinish=compose;
    }
    replay.onclick=giftButton.onclick=()=>attach();
    sendButton.onclick=send;
    const pause=()=>motions.forEach(m=>{if(m.playState==='running')m.pause()});
    const resume=()=>motions.forEach(m=>{if(m.playState==='paused')m.play()});
    const resize=()=>{
      if(!layer || suspended || document.hidden)return;
      clear();
      compose();
    };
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
    if(origin)attach(origin);else finish();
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
      scene.className='giftDeparture';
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
