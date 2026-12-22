'use strict';
function createPoker(market){
  const fee=1000;
  const gramSign='<svg width="16" height="16" aria-hidden="true"><use href="#gramMark"/></svg>';
  const tables={emerald:'Emerald',garnet:'Garnet',amethyst:'Amethyst'};
  const suits=['Spade','Heart','Diamond','Club','Star','Moon'];
  const num=n=>n.toLocaleString('en-US').replaceAll(',',"'");
  const glyphs='♠♥♦♣';
  const face=n=>'23456789TJQKA'[n%13].replace('T','10');
  let root,timer,ticker,sequence=0,table=null,last='',busy=false,deadline=0;
  let failures=0;
  const rules=globalThis.EditionRules;
  const stone=code=>code.replace(/^omaha-/,'');
  let variant='holdem',practice=null,roomsData=[];
  let joinOpen=false,notice;
  function stop(){
    ++sequence;clearTimeout(timer);clearInterval(ticker);clearTimeout(notice);
    market.closePrizes();root=null;busy=false;practice=null;
  }
  function open(){
    stop();
    app.innerHTML=`<header class="sectionHead">${logo}</header><div class="pokerRoot"><div class="pkConnection" hidden><span role="status"></span><button type="button" data-pk="retry">Retry</button></div><div class="pkBody"></div><div role="status" class="pkMsg"></div></div>`;
    root=app.querySelector('.pokerRoot');
    root.onclick=click;
    root.onsubmit=e=>{
      e.preventDefault();
      if(failures){request();return}
      request('join',{code:e.target.elements.code.value.trim().toUpperCase()});
    };
    failures=0;joinOpen=false;last='';table=null;roomsData=[];
    render({});
    ticker=setInterval(countdown,500);
    request();
  }
  function note(text,persist=false){
    clearTimeout(notice);
    if(root)root.querySelector('.pkMsg').textContent=text;
    if(text&&!persist)notice=setTimeout(()=>note(''),3500);
  }
  function countdown(){
    const clock=root?.querySelector('.pkClock');
    if(!clock)return;
    const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
    const label=left+'s';
    if(clock.textContent===label)return;
    clock.textContent=label;
    clock.classList.toggle('urgent',left<=10);
    const bar=root.querySelector('.pkTime i');
    if(bar)bar.style.transform='scaleX('+Math.min(1,left/45)+')';
    if(!left)for(const b of root.querySelectorAll('.pkActions button'))b.disabled=true;
  }
  function connection(message=''){
    if(!message&&!failures)return;
    const band=root.querySelector('.pkConnection');
    band.hidden=!message;
    const label=band.querySelector('span');
    if(label.textContent!==message)label.textContent=message;
    root.toggleAttribute('data-offline',!!message);
    if(!message)failures=0;
    for(const node of root.querySelectorAll('[data-pk=create],[data-pk=fund],[data-pk=deal],.pkActions button,[data-pk=join],[data-pk=leave]')){
      if(message)node.setAttribute('aria-disabled','true');
      else node.removeAttribute('aria-disabled');
    }
  }
  async function request(action='sync',params={}){
    if(!root||busy||practice)return;
    const seq=++sequence,write=action!=='sync',creating=action==='create';
    clearTimeout(timer);
    if(write){busy=true;root.setAttribute('aria-busy','true');note('')}
    const retry=root.querySelector('[data-pk=retry]');
    if(failures){retry.disabled=true;retry.textContent='Checking…'}
    let definite=false,timeout;
    try{
      if(!write&&market.unresolved){
        const result=await market.recoverPayment();
        if(seq!==sequence||!root)return;
        if(!result)throw Error('Pending receipt');
        note(result);
      }
      const ctrl=new AbortController();
      timeout=setTimeout(()=>ctrl.abort(),10000);
      const res=await fetch('/api/poker',{method:'POST',headers:{'X-Editions':'poker-v1','Content-Type':'application/json'},
        body:JSON.stringify({action,version:table?table.hand+table.phase:'',...params}),cache:'no-store',signal:ctrl.signal});
      const data=await res.json();
      definite=res.ok||res.status===400||res.status===409;
      if(data.snapshot)market.tableSnapshot(data.snapshot);
      if(seq!==sequence||!root)return;
      if(!res.ok){
        if(res.status===401||res.status>=500){
          failures++;
          connection(res.status===401?'Reopen Editions to sign in.':'Tables unavailable. Reconnecting…');
        }else{connection();note(data.error||'Try again.')}
        return;
      }
      connection();
      if(data.left){table=null;last='';render({});return}
      if(data.table)joinOpen=false;
      if(joinOpen&&!data.table)return;
      if(table&&!data.table)note('Your seat expired. Join again.');
      render(data);
    }catch{
      if(seq===sequence && root){
        failures++;
        connection(creating||market.unresolved?'Checking payment status…':'Connection lost. Reconnecting…');
      }
    }finally{
      if(creating)market.finishPayment(params.nonce,definite);
      clearTimeout(timeout);
      if(seq===sequence && root){
        busy=false;root.removeAttribute('aria-busy');
        if(retry.disabled){retry.disabled=false;retry.textContent='Retry'}
        const wait=failures?Math.min(12000,1000*2**Math.min(4,failures-1)):
          action==='leave'||(write&&!table)?100:table?.phase==='result'?650:table?.phase==='bet'?1100:table?1800:5500;
        if(!document.hidden&&(!joinOpen||failures))timer=setTimeout(()=>request(),wait);
      }
    }
  }
  function resume(){
    if(!root||practice)return;
    clearTimeout(timer);
    if(!document.hidden&&(!joinOpen||failures)){countdown();request()}
  }
  window.addEventListener('online',resume);
  window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
  document.addEventListener('visibilitychange',resume);
  const button=(act,text,cls='pkGlass',extra='')=>`<button type="button" class="${cls}" data-pk="${act}" ${extra}>${text}</button>`;
  // Vector artwork stays sharp at Telegram's different display scales.
  const spade='M0-29 C-7-18-27-10-27 4C-27 20-10 23-3 13Q-3 22-10 28H10Q3 22 3 13C10 23 27 20 27 4C27-10 7-18 0-29Z';
  const flash='M0-9Q.6-.6 8 0Q.6.6 0 9Q-.6.6-8 0Q-.6-.6 0-9Z';
  function aces(){
    return `<svg class="pkStack" viewBox="0 0 210 184" aria-hidden="true">
      <defs>
        <linearGradient id="pkFoil" x2=".8" y2="1"><stop stop-color="#999da6"/><stop offset=".18" stop-color="#fff"/><stop offset=".44" stop-color="#787980"/><stop offset=".64" stop-color="#f8f8fc"/><stop offset="1" stop-color="#878891"/></linearGradient>
        <linearGradient id="pkPearl" x2=".4" y2="1"><stop stop-color="#fff"/><stop offset=".46" stop-color="#e6e7ea"/><stop offset="1" stop-color="#a8a9b0"/></linearGradient>
        <linearGradient id="pkCarbon" x2=".8" y2="1"><stop stop-color="#63646a"/><stop offset=".32" stop-color="#202125"/><stop offset=".7" stop-color="#09090c"/><stop offset="1" stop-color="#36373e"/></linearGradient>
        <pattern id="pkEtch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M3 0L6 3L3 6L0 3Z" stroke="#fff" opacity=".14" stroke-width=".6" fill="none"/></pattern>
        <g id="pkAce"><path d="M-6 7L-1-7H1L6 7M-4 2H4" stroke="currentColor" fill="none" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/></g>
        <g id="pkIndex"><use href="#pkAce"/><path d="${spade}" transform="translate(0 17) scale(.205)" fill="currentColor"/></g>
      </defs>
      <g transform="translate(80 89) rotate(-17)">
        <rect x="-47" y="-66" width="94" height="136" rx="13" fill="#060608" stroke="#686970"/>
        <rect x="-47" y="-68" width="94" height="136" rx="13" fill="url(#pkCarbon)" stroke="url(#pkFoil)" stroke-width="1.6"/>
        <rect x="-42" y="-63" width="84" height="126" rx="9" fill="url(#pkEtch)" stroke="#ffffff55"/>
        <use href="#pkAce" x="-31" y="-50" color="white"/><path d="M-31-40l6 8-6 8-6-8Z" fill="#fff"/>
        <path d="M0-32L24 0 0 32-24 0Z" fill="url(#pkFoil)"/>
      </g>
      <g transform="translate(137 92) rotate(16)">
        <rect x="-50" y="-65" width="97" height="139" rx="14" fill="#0007"/>
        <rect x="-48" y="-65" width="96" height="136" rx="13" fill="#73747b"/>
        <rect x="-48" y="-68" width="96" height="136" rx="13" fill="url(#pkPearl)" stroke="white" stroke-width="1.2"/>
        <rect x="-43" y="-63" width="86" height="126" rx="9" fill="none" stroke="#282730" stroke-opacity=".22"/>
        <use href="#pkIndex" transform="translate(-32 -50)" color="#151519"/><use href="#pkIndex" transform="translate(32 50) rotate(180)" color="#151519"/>
        <path d="${spade}" fill="url(#pkCarbon)"/><path d="${spade}" fill="url(#pkEtch)"/>
        <path d="${flash}" fill="white" transform="translate(0 -2) scale(.96)"/>
      </g>
      <g transform="translate(69 133) rotate(-16) scale(1 .94)">
        <ellipse cy="9" rx="45" ry="43" fill="#0005"/>
        <circle cy="6" r="41" fill="#0b0b0e" stroke="url(#pkFoil)" stroke-width="2"/>
        <circle cy="5" r="37" fill="none" stroke="#777880" stroke-width="9" stroke-dasharray="14 15.06"/>
        <circle r="41.5" fill="url(#pkCarbon)" stroke="url(#pkFoil)" stroke-width="2"/>
        <circle r="36" fill="none" stroke="url(#pkFoil)" stroke-width="9.5" stroke-dasharray="13 15.274"/>
        <circle r="30" fill="#0c0c10" stroke="url(#pkFoil)" stroke-width="2"/>
        <circle r="26.5" fill="url(#pkCarbon)" stroke="#cccdd4" stroke-dasharray="1 2.2" stroke-width="1.3"/>
        <svg x="-14" y="-16" width="28" height="32" viewBox="209 -5 826 968" fill="white">${staticMark.innerHTML}</svg>
      </g>
      <path d="${flash}" transform="translate(35 108) scale(1.45)" fill="white"/>
      <path d="${flash}" transform="translate(169 29) scale(.9)" fill="white"/>
    </svg>`;
  }
  // Each room has a distinct cut, with a crown of triangular facets around the center.
  function gem(code){
    const cuts={
      emerald:[-16,[[28,9],[72,9],[84,21],[84,79],[72,91],[28,91],[16,79],[16,21]],['04271f','027c5a','08bd83','4defb0','caffed']],
      garnet:[12,[[50,9],[76,17],[91,41],[86,69],[64,89],[36,89],[14,69],[9,41],[24,17]],['3b0318','9f0738','ee264d','ff7884','ffdee4']],
      amethyst:[17,[[50,3],[81,26],[86,59],[66,85],[50,96],[34,85],[14,59],[19,26]],['26074a','6322b4','9955ec','cd99ff','f3e5ff']]
    };
    const [angle,outer,palette]=cuts[code];
    const inside=([x,y],s)=>[50+(x-50)*s,50+(y-50)*s];
    const inner=outer.map(p=>inside(p,.55));
    const facets=outer.map((p,i)=>{
      const j=(i+1)%outer.length,q=outer[j],a=inner[i],b=inner[j];
      const m=inside([(p[0]+q[0])/2,(p[1]+q[1])/2],.80);
      return [[p,q,m],[p,m,a],[q,b,m],[a,m,b]].map((points,k)=>{
        const shade=[3,1,4,0,2,3,1,0,4,1,2][(i*5+k*3)%11];
        return `<polygon points="${points.join(' ')}" fill="#${palette[shade]}" opacity="${k===0 ? .85 : .7}"/>`;
      }).join('');
    }).join('');
    return `<svg class="pkGem" viewBox="-4 -4 108 108" aria-hidden="true"><defs>
      <linearGradient id="cut-${code}" x2=".45" y2="1">
        ${[4,2,1,0,2,3].map((n,i)=>`<stop offset="${i/5}" stop-color="#${palette[n]}"/>`).join('')}
      </linearGradient></defs>
      <g transform="rotate(${angle} 50 50)" stroke-linejoin="round">
        <polygon points="${outer.join(' ')}" fill="#${palette[0]}" transform="translate(0 4)" stroke="#${palette[1]}" stroke-width="2"/>
        <polygon points="${outer.join(' ')}" fill="url(#cut-${code})" stroke="#${palette[4]}" stroke-width="1.4"/>
        <g stroke="white" stroke-opacity=".27" stroke-width=".6">${facets}</g>
        <polygon points="${inner.join(' ')}" fill="url(#cut-${code})" stroke="#${palette[4]}" stroke-opacity=".62"/>
        <path d="M21 25L71 22 45 68Z" fill="#fff" opacity=".12"/>
        <path d="${flash}" fill="#fff" transform="translate(${outer[0]}) scale(1.3)"/>
      </g></svg>`;
  }
  const walletArt=aces();
  const stones=Object.fromEntries(Object.keys(tables).map(code=>[code,gem(code)]));
  const roomState=t=>t.playing?'In play':t.count===6?'Full':t.count+' / 6 seated';
  function rooms(list){
    return list?.map(t=>{
      return `<button type="button" class="pkRow" data-pk="join" data-room="${stone(t.code)}" data-code="${t.code}" ${t.playing||t.count===6?'disabled':''}>
        ${stones[stone(t.code)]}<span class="pkRoomName">${tables[stone(t.code)]}<small>${roomState(t)}</small></span>
        <span class="pkStatus"><i class="pkToken"></i>${num(t.stake)}<span class="pkSr"> chips</span></span></button>`;
    }).join('');
  }
  function lobby(list){
    return `<div class="pkHeading pkHomeTitle"><h1>Poker</h1>${button('solo','Solo practice','pkSolo')}</div>
      <div class="pkHero">${walletArt}<div class="pkBankTitle">Chip balance</div>
      <strong data-chips>${market.chipValue()}</strong>
      ${button('fund',icon('add',18)+' Add chips','pkAdd')}</div>
      <div class="pkModes" role="group" aria-label="Game">
        ${button('holdem','Texas Hold’em','',`aria-pressed="${variant==='holdem'}"`)}
        ${button('omaha','Omaha','',`aria-pressed="${variant==='omaha'}"`)}
      </div>
      <div class="pkHeading"><h2>Tournaments</h2><small class="pkLimit">${variant==='omaha'?'Pot-limit':'No-limit'} · 100/200</small></div>
      <div class="pkRooms">${rooms(list)||'<div class="pkLoading">Finding tables…</div>'}</div>
      <div class="pkHeading"><h2>Private table</h2></div>
      <div class="pkPair">${button('create','Create Table <span class="pkPrice">'+gramSign+' 10</span>','pkPrimary','aria-label="Create Table for 10 GRAM"')}${button('code','Join by code')}</div>
      <form class="pkJoin" hidden>
        <input name="code" placeholder="Table code" aria-label="Table code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" minlength="8" required>
        <button class="pkPrimary">Join</button>${button('cancel',icon('close',18),'pkCancel','aria-label="Cancel"')}
      </form><p class="pkFoot"><span class="pkRate" aria-label="1 GRAM equals 100 chips">${gramSign} 1 = 100 chips</span> · Play only</p>`;
  }

  const pips=[spade,'M0 26L-21 5C-40-14-17-40 0-19C17-40 40-14 21 5Z',
    'M0-30L22 0 0 30-22 0Z',
    'M-4 14C-24 34-41-6-13-7C-27-36 27-36 13-7C41-6 24 34 4 14Q4 22 11 28H-11Q-4 22-4 14Z'];
  function cardFace(n){
    const suit=Math.floor(n/13);
    return `<span class="playingCard ${[1,2].includes(suit)?'redSuit':''}" aria-hidden="true">
      <b>${face(n)}</b><svg viewBox="-32 -32 64 64"><path fill="currentColor" d="${pips[suit]}"/></svg>
      <b>${face(n)}</b></span><small></small>`;
  }
  function seat(p,pos,t){
    if(!p)return `<span class="pkSeat pos${pos} pkEmpty" aria-label="Open seat">+</span>`;
    const playing=t.phase==='bet',turn=playing&&p.seat===t.next;
    const label=playing?(p.out?'Out':p.folded?'Fold':!p.stack?'All in':p.label):'';
    const detail=playing?[label,p.bet?num(p.bet):''].filter(Boolean).join(' '):'';
    return `<div class="pkSeat pos${pos} ${p.mine?'mySeat':''} ${turn?'acting':''} ${p.folded||p.out?'mucked':''} ${p.ready?'isReady':''}">
      <div class="pkCoin suit${p.seat}">${['♠','♥','♦','♣','★','☾'][p.seat]}${p.ready?icon('check',16):''}
        ${playing&&p.seat===t.dealer?'<b class="pkDealer" aria-label="Dealer">D</b>':''}</div>
      <div class="pkTag">${p.mine?'You':suits[p.seat]}${playing?' · '+num(p.stack):''}</div>
      ${detail?`<small>${detail}</small>`:''}</div>`;
  }
  function mini(cards,slots=cards.length,best=[]){
    return `<div class="pkFive">${Array.from({length:slots},(_,i)=>{
      const c=cards[i];
      if(c===undefined)return '<b class="pkBlank"></b>';
      return `<b class="${best.includes(c)?'best':''}">${face(c)}<i class="suit${Math.floor(c/13)}">${glyphs[Math.floor(c/13)]}</i></b>`;
    }).join('')}</div>`;
  }
  function controls(t){
    const l=t.limits;
    if(!l)return '';
    const bet=l.high?'Raise':'Bet',me=t.players.find(p=>p.mine);
    return `<div class="pkActions">
      ${button('fold','Fold','pkFold')}
      ${l.call?button('call','Call '+num(l.call),'pkCall'):button('check','Check','pkCall')}
      ${l.canRaise?button('size',bet,'pkRaise'):''}
      </div>
      ${l.canRaise?`<div class="pkSizing" hidden>
        <div class="pkScale">${button('min','Min','')}<input type="range" min="${l.min}" max="${l.max}" value="${l.min}" aria-label="${bet} to">
        ${button('max',l.max===me.stack+me.bet?'All in':'Pot','')}</div>
        <div class="pkActions">${button('back','Cancel','pkFold')}${button('raise',bet+' to '+num(l.min),'pkCall')}</div>
      </div>`:''}`;
  }
  function rankings(current){
    const examples=['AJ752','KKJ75','AA883','777K2','87654','AQ942','QQQ88','9999J','98765','AKQJT'];
    return `<details class="pkRanks"><summary>Hand rankings</summary>${rules.handNames.map((name,i)=>{
      const cards=[...examples[i]].map((r,j)=>'23456789TJQKA'.indexOf(r)+([5,8,9].includes(i)?0:13*(j%4)));
      return `<div class="pkScore ${current===name?'won':''}">${name}${mini(cards)}</div>`;
    }).reverse().join('')}</details>`;
  }
  const cup=`<svg class="pkCup" viewBox="0 0 48 48" aria-hidden="true">
    <defs><linearGradient id="cupMetal"><stop stop-color="#b07c3c"/><stop offset=".24" stop-color="#ffeac1"/><stop offset=".55" stop-color="#f8c56d"/><stop offset=".9" stop-color="#ae712d"/><stop offset="1" stop-color="#ffdc99"/></linearGradient></defs>
    <path d="M14 11H5q0 15 14 15m15-15h9q0 15-14 15" fill="none" stroke="#f6ce8e" stroke-width="3" stroke-linejoin="round"/>
    <path fill="url(#cupMetal)" d="M11 6h26q0 20-11 24v5q1 4 9 4v4H13v-4q8 0 9-4v-5Q11 26 11 6Z"/>
    <path fill="#fff3cd" d="M24 10q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7Z"/>
    <path d="M11 6h26M15 39h18" stroke="#ffedc8" stroke-linecap="round" stroke-width="2"/>
  </svg>`;
  function prize(t,waiting){
    const gifts=t.gifts.slice(0,3).map(g=>market.prizeArt(g.key)).join('');
    return button('pool',`${cup}<span><small>${waiting?'Prize pool':'First prize'}</small><strong>${num(t.prize)} chips</strong></span>
      <span class="pkPrizes">${gifts}${t.gifts.length>3?'<i>+'+(t.gifts.length-3)+'</i>':''}</span>
      <b>${waiting?(t.gifts.length?'Edit gifts':'+ Gifts'):'View'}</b>`,'pkPrize');
  }
  function game(t){
    const me=t.players.find(p=>p.mine),n=t.players.length,room=stone(t.code);
    const playing=t.phase==='bet',waiting=t.phase==='waiting',complete=t.phase==='complete';
    const done=!playing&&!waiting,stillIn=t.players.filter(p=>!p.out);
    const results=t.results||[],winner=results.find(p=>p.winner);
    const champion=t.champion===me.seat?'You':suits[t.champion];
    const outcome=!winner?'Hand over':results.filter(p=>p.winner).length>1?(t.pots?.length>1?'Pots awarded':'Split pot'):winner.mine?'You win':suits[winner.seat]+' wins';
    const blind=t.blind;
    const mode=t.variant==='omaha'?'Pot-limit Omaha':'No-limit Hold’em';
    const posted=t.gifts.filter(g=>g.mine).length;
    const summary=done?`<div class="pkResults">${results.slice().sort((a,b)=>b.stack-a.stack).map(p=>`
      <div class="pkScore ${p.winner?'won':''}"><div>${p.mine?'You':suits[p.seat]}${p.delta>0?' +'+num(p.delta):p.delta<0?' −'+num(-p.delta):''}<small>${p.folded?'Folded':t.street==='Uncontested'?'Uncontested':p.rank}</small></div>
      ${p.cards?mini(p.cards,p.cards.length,p.best):p.mine&&me.cards?.length?mini(me.cards):''}
      <strong class="pkRemain">${p.out?'Out':num(p.stack)}</strong></div>`).join('')}</div>
      ${t.pots?.length>1?`<p class="pkHint">${t.pots.map((p,i)=>(i?'Side ':'Main ')+num(p.value)).join(' · ')}</p>`:''}`:'';
    const hint=n<2?(tables[room]?'Waiting for another player':'Tap the code to share it with friends'):
      t.players.filter(p=>p.ready).length+' / '+n+' ready · Winner takes all';
    const slots={2:[1],3:[2,3],4:[2,1,3],5:[4,2,3,5],6:[4,2,1,3,5]}[n]||[];
    const rotated=[...t.players].sort((a,b)=>(a.seat-me.seat+6)%6-(b.seat-me.seat+6)%6).slice(1);
    const timer=practice?'':' · <b class="pkClock"></b><i class="pkTime" aria-hidden="true"><i></i></i>';
    const turn=t.limits?'Your turn':suits[t.next]+' to act';
    const ending=complete?`<div class="pkChampion">${champion==='You'?'You won':champion+' won'} the tournament</div>
      ${practice?'':prize(t,false)}
      ${button(practice?'again':'reset','New tournament','pkPrimary')}`:
      `<div class="pkPause">${me.out?'Eliminated · ':''}Next hand in <b class="pkClock"></b> · ${stillIn.length} left</div>`;
    return `<div class="pkGame" data-phase="${done?'result':t.phase}" data-room="${room}">
      <div class="pkHeading"><h1>${practice?'Solo practice':tables[room]||'Private table'}</h1>
        ${practice?button('exit','Tables','pkLeave'):waiting?
        button('fund','<i class="pkToken"></i><b data-chips>'+market.chipValue()+'</b>'+icon('add',15),'pkBank','aria-label="Add chips"'):''}
        ${waiting?'':`<span class="pkRound">Hand ${t.round} · L${t.level}</span>`}
        ${!practice&&(waiting||complete||me.out)?button('leave','Leave','pkLeave'):''}</div>
      <div class="pkMeta">${practice||tables[room]?mode:button('copy',t.code+' '+icon('copy',15),'pkCopy')}
      <span>${practice||tables[room]?'Blinds':mode} · ${num(blind/2)}/${num(blind)}</span></div>
      <div class="pkArena"><div class="pkFelt"></div>
        ${[2,1,3,5,4].map(pos=>seat(rotated[slots.indexOf(pos)],pos,t)).join('')}${seat(me,0,t)}
        <div class="pkCenter">
          ${playing?`<div class="pkPot"><i></i>Pot ${num(t.pot)}</div>${mini(t.board,5)}<strong>${t.street}</strong>`:
          done?`<strong>${outcome}</strong>${t.board.length?mini(t.board,t.board.length,winner?.best):''}`:
          `<div class="pkEmblem" aria-hidden="true">${stones[room]||staticMark.outerHTML}</div>
          <strong>${n>=2?'Ready to play':'Waiting for players'}</strong><span>${n} / 6 seated</span>`}
        </div>
      </div>
      ${playing?`${me.cards?.length?`<div class="pkCards">${me.cards.map((id,i)=>`<div class="pkHole" aria-label="${face(id)} of ${suits[Math.floor(id/13)]}s" style="--i:${i}">${cardFace(id)}</div>`).join('')}</div>`:''}
        <div class="pkTurn" role="status">${me.out?'Eliminated':me.folded?'Folded':me.rank||mode} · <strong>${turn}</strong>${timer}</div>
        ${controls(t)}
        ${practice?'':button('pool',`Prize pool · ${num(t.prize)} chips${t.gifts.length?' + '+t.gifts.length+(t.gifts.length===1?' gift':' gifts'):''}`,'pkPoolLink')}`:
      waiting?`${prize(t,true)}
        <p class="pkRules">Blinds rise every 5 hands · 5% entry fee</p>
        <p class="pkHint">${hint}</p>
        ${button('deal',me.ready?'Cancel ready':'Enter · '+num(t.stake),'pkPrimary',n>=2?'':'disabled')}
        ${posted?`<p class="pkConsent">Entering commits your ${posted} ${posted===1?'gift':'gifts'} to the winner.</p>`:''}`:
      summary+ending}
      ${practice?rankings(me.rank):''}
    </div>`;
  }
  // Local practice uses the same betting and hand rules, without a wallet.
  function practiceTurn(){
    const t=practice;
    render({table:rules.view(t,0,0)});
    if(t.phase==='result'){
      timer=setTimeout(()=>{if(practice===t){rules.begin(t,0);practiceTurn()}},7000);
      return;
    }
    if(t.phase!=='bet'||!t.next)return;
    timer=setTimeout(()=>{
      if(practice!==t)return;
      const bot=t.players[1],v=rules.view(t,1,0),l=v.limits;
      const rank=v.players[1].rank;
      const bold=rank&&rank!=='High card';
      const raise=!bot.acted&&l.canRaise&&Math.random()<(bold ? .5 : .2);
      const fold=l.call>t.pot*.3&&!bold&&Math.random()<.5;
      const move=fold?'fold':raise?'raise':l.call?'call':'check';
      rules.act(t,bot,move,Math.min(l.max,l.min+Math.floor(t.pot/3)),0);
      practiceTurn();
    },720);
  }
  function dealPractice(){
    practice={variant,practice:true,stake:10000,code:'solo',round:0,players:[0,1].map(seat=>({seat,actor:seat,wins:0}))};
    rules.begin(practice,0);
    practiceTurn();
  }
  function render(data){
    const t=data.table;
    if(data.tables){
      roomsData=data.tables;
      data={tables:roomsData.filter(r=>r.variant===variant)};
    }
    if(t){
      variant=t.variant;
      const updated=Date.now()+(t.deadline-t.time)*1000;
      deadline=table?.phase==='bet'&&table.hand===t.hand&&table.turn===t.turn?Math.min(deadline,updated):updated;
    }
    const key=JSON.stringify(t?{...t,time:0}:data);
    if(key===last){countdown();return}
    if(!t&&!table&&data.tables&&root.querySelector('.pkRooms')){
      // Keep the balance artwork and focused controls in place during polling.
      const grid=root.querySelector('.pkRooms');
      const rows=grid.querySelectorAll('.pkRow');
      if(rows.length!==data.tables.length||data.tables.some((r,i)=>rows[i].dataset.code!==r.code)){
        grid.innerHTML=rooms(data.tables);
      }else{
        data.tables.forEach((room,i)=>{
          const row=rows[i],label=row.querySelector('small');
          row.disabled=room.playing||room.count===6;
          if(label.textContent!==roomState(room))label.textContent=roomState(room);
        });
      }
      last=key;return;
    }
    if(Boolean(table)!==Boolean(t)||table?.phase!==t?.phase)scrollTo(0,0);
    if(table?.hand&&table.hand!==t?.hand)market.closePrizes();
    const keepCards=t?.phase==='bet'&&table?.phase==='bet'&&table.hand===t.hand;
    const cards=keepCards&&root.querySelector('.pkCards');
    table=t;last=key;
    root.querySelector('.pkBody').innerHTML=t?game(t):lobby(data.tables);
    if(cards)root.querySelector('.pkCards').replaceWith(cards);
    refresh();countdown();
  }
  async function click(e){
    const b=e.target.closest('[data-pk]');
    if(!b||busy)return;
    const action=b.dataset.pk;
    if(action==='retry'){if(!b.disabled)request();return}
    if(failures&&!['copy','cancel','solo','exit','again'].includes(action)){request();return}
    if(action==='holdem'||action==='omaha'){
      variant=action;
      root.querySelectorAll('.pkModes button').forEach(el=>el.setAttribute('aria-pressed',el===b));
      root.querySelector('.pkLimit').textContent=(variant==='omaha'?'Pot-limit':'No-limit')+' · 100/200';
      if(roomsData.length)render({tables:roomsData});
      return;
    }
    if(action==='exit'){open();return}
    if(action==='again'){dealPractice();return}
    if(action==='fund'){market.addChips();return}
    if(action==='pool'){
      const {code,hand}=table;
      market.prizePanel(table,items=>{
        if(!root||table?.hand!==hand||busy){note('The table changed. Review gifts again.');return}
        request('gifts',{code,hand,items});
      });
      return;
    }
    if(action==='create'){
      market.reviewTable(fee,variant,stake=>{
        const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
        if(!root||busy||failures||table){note('Review the table before creating it.');return}
        if(market.beginPayment('table',nonce))request('create',{fee,nonce,stake,variant});
      });
      return;
    }
    if(action==='solo'){
      ++sequence;clearTimeout(timer);joinOpen=false;note('');connection();dealPractice();return;
    }
    if(action==='code'||action==='cancel'){
      joinOpen=action==='code';
      root.querySelector('.pkPair').hidden=joinOpen;
      const form=root.querySelector('.pkJoin');
      form.hidden=!joinOpen;note('');
      if(joinOpen){++sequence;clearTimeout(timer);form.elements.code.focus()}
      else request();
      return;
    }
    if(['size','back','min','max'].includes(action)){
      const range=root.querySelector('.pkScale input');
      root.querySelector('.pkSizing').hidden=action==='back';
      root.querySelector('.pkActions').hidden=action!=='back';
      range.oninput=()=>root.querySelector('[data-pk=raise]').textContent=(table.limits.high?'Raise':'Bet')+' to '+num(+range.value);
      if(action==='min'||action==='max'){range.value=range[action];range.oninput()}
      return;
    }
    if(['check','call','fold','raise'].includes(action)){
      if(!table?.limits)return;
      const to=action==='raise'?Number(root.querySelector('.pkScale input').value):0;
      if(practice){
        if(rules.act(practice,practice.players[0],action,to,0))practiceTurn();
      }else if(Date.now()>=deadline)request();
      else request('act',{code:table.code,hand:table.hand,turn:table.turn,move:action,to});
      return;
    }
    if(action==='copy'){
      try{await navigator.clipboard.writeText(table.code);note('Table code copied.')}
      catch{note('Table code · '+table.code)}
      return;
    }
    if(action==='deal'){
      if(!table.players.find(p=>p.mine).ready&&market.chips<table.stake){market.addChips('gram',table.stake-market.chips);return}
      request(action,{tourney:true,unit:'chips',code:table.code,hand:table.hand,ready:!table.players.find(p=>p.mine).ready,
        variant:table.variant,stake:table.stake,commission:table.commission});return;
    }
    request(action,{code:b.dataset.code||table?.code,hand:table?.hand});
  }
  icons.copy='<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M4 16q-2 0-2-3V5q0-3 3-3h8q3 0 3 2"/>';
  function refresh(){
    if(!root)return;
    for(const node of root.querySelectorAll('[data-chips]')){
      node.textContent=market.chipValue();
      node.classList.toggle('long',node.textContent.length>7);
      node.closest('.pkBank')?.setAttribute('aria-label',node.textContent+' chips. Add chips');
    }
    const play=root.querySelector('[data-pk=deal]');
    if(play && table && !play.disabled && !table.players.find(p=>p.mine).ready){
      const label=market.chips<table.stake?'Add chips':'Enter';
      const count=table.gifts.filter(g=>g.mine).length;
      play.textContent=label+' · '+num(table.stake)+' chips'+(count&&market.chips>=table.stake?' + '+count+(count===1?' gift':' gifts'):'');
    }
  }
  return {open,stop,refresh,cardFace};
}
