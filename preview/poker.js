'use strict';
function createPoker(solo,market){
  const fee=1000;
  const gramSign='<svg width="16" height="16" aria-hidden="true"><use href="#gramMark"/></svg>';
  const tables={emerald:'Emerald',garnet:'Garnet',amethyst:'Amethyst'};
  const suits=['Spade','Heart','Diamond','Club','Star','Moon'];
  const num=n=>n.toLocaleString('en-US').replaceAll(',',"'");
  const glyphs='♠♥♦♣';
  const face=n=>'23456789TJQKA'[n%13].replace('T','10');
  let root,timer,ticker,sequence=0,table=null,last='',hold=0,hand='',busy=false,deadline=0;
  let joinOpen=false,notice;
  function stop(){
    ++sequence;clearTimeout(timer);clearInterval(ticker);clearTimeout(notice);
    root=null;busy=false;
  }
  function open(){
    stop();
    app.innerHTML=`<header class="sectionHead">${logo}</header><div class="pokerRoot"><div class="pkBody"></div><div role="status" class="pkMsg"></div></div>`;
    root=app.querySelector('.pokerRoot');
    root.onclick=click;
    root.onsubmit=e=>{
      e.preventDefault();
      request('join',{code:e.target.elements.code.value.trim().toUpperCase()});
    };
    joinOpen=false;last='';table=null;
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
    if(clock)clock.textContent=Math.max(0,Math.ceil((deadline-Date.now())/1000))+'s';
  }
  async function request(action='sync',params={}){
    if(!root||busy)return;
    const seq=++sequence,write=action!=='sync';
    clearTimeout(timer);
    if(write){busy=true;root.setAttribute('aria-busy','true');note('')}
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),10000);
    try{
      const res=await fetch('/api/poker',{method:'POST',headers:{'X-Editions':'poker-v1','Content-Type':'application/json'},
        body:JSON.stringify({action,version:table?table.hand+table.phase:'',...params}),cache:'no-store',signal:ctrl.signal});
      const data=await res.json();
      if(data.snapshot)market.tableSnapshot(data.snapshot);
      if(seq!==sequence||!root)return;
      if(!res.ok){
        const offline=res.status===401||res.status>=500;
        if(offline)root.dataset.offline='true';
        note(data.error||'Try again.',offline);
        return;
      }
      if(root.dataset.offline){note('');delete root.dataset.offline}
      if(data.left){table=null;last='';render({});return}
      if(data.table)joinOpen=false;
      if(table&&!data.table)note('Your seat expired. Join again.');
      render(data);
    }catch{
      if(seq===sequence && root){note('Reconnecting to the tables…',true);root.dataset.offline='true'}
    }finally{
      clearTimeout(timeout);
      if(seq===sequence && root){
        busy=false;root.removeAttribute('aria-busy');
        if(!document.hidden && !joinOpen)timer=setTimeout(()=>request(),action==='leave'||(write&&!table)?100:table?1800:5500);
      }
    }
  }
  window.addEventListener('online',()=>{
    if(root&&!document.hidden&&!joinOpen)request();
  });
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(timer);
    if(root&&!document.hidden&&!joinOpen)request();
  });
  const button=(act,text,cls='pkGlass',extra='')=>`<button type="button" class="${cls}" data-pk="${act}" ${extra}>${text}</button>`;
  // Reuse a single engraved face across the stack and the tilted foreground chip.
  function stacks(){
    return `<svg class="pkStack" viewBox="0 0 210 172" aria-hidden="true">
      <defs>
        <linearGradient id="pkBrass" x2="1" y2=".7"><stop stop-color="#fff5c8"/><stop offset=".37" stop-color="#c59b5b"/><stop offset=".65" stop-color="#fff3c9"/><stop offset="1" stop-color="#a57738"/></linearGradient>
        <linearGradient id="pkMetal"><stop stop-color="#513819"/><stop offset=".18" stop-color="#e6c891"/><stop offset=".37" stop-color="#83511e"/><stop offset=".65" stop-color="#f8dfa7"/><stop offset=".9" stop-color="#8f6938"/><stop offset="1" stop-color="#412f1b"/></linearGradient>
        <linearGradient id="pkStone" x2=".35" y2="1"><stop stop-color="#61897f"/><stop offset=".45" stop-color="#183831"/><stop offset="1" stop-color="#071816"/></linearGradient>
        <g id="pkLayer">
          <path d="M-51 0v9a51 21 0 0 0 102 0V0" fill="url(#pkMetal)" stroke="#261d15"/>
          <path d="M-48 6v10l10 7V12M-19 18v10l14 2V20M14 19v10l14-4V15M43 11v9l6-5V5" fill="#14322d"/>
          <ellipse rx="51" ry="21" fill="url(#pkStone)" stroke="#f3d9a1" stroke-width=".8"/>
        </g>
        <g id="pkMedallion">
          <circle r="51" fill="url(#pkBrass)"/><circle r="49.4" fill="url(#pkStone)"/>
          <circle r="44" stroke="url(#pkBrass)" stroke-width="10" stroke-dasharray="14.4 13.25" fill="none"/>
          <circle r="39" stroke="#f4d493" stroke-width="1" fill="#0f2722"/>
          <circle r="36" stroke="#cda562" stroke-width="1.6" stroke-dasharray="1 3.04" fill="none"/>
          <circle r="33" stroke="url(#pkBrass)" fill="url(#pkStone)"/>
          <path d="M0-24C-4-15-22-9-22 3a12 12 0 0 0 20 9q0 6-7 11H9q-7-5-7-11A12 12 0 0 0 22 3C22-9 4-15 0-24" fill="url(#pkBrass)"/>
        </g>
      </defs>
      <ellipse cx="113" cy="146" rx="91" ry="14" fill="#0006"/>
      <g transform="translate(134 49) rotate(5)">${[7,6,5,4,3,2,1,0].map(i=>`<use href="#pkLayer" y="${i*11}"/>`).join('')}
        <use href="#pkMedallion" transform="scale(1 .414) rotate(-18)"/></g>
      <g transform="translate(66 99) rotate(-23) skewX(-5) scale(1 1.07)">
        <circle cx="7" cy="5" r="52" fill="url(#pkMetal)" stroke="#261c0d"/>
        <circle cx="5" cy="4" r="48" stroke-dasharray="14 16.15" stroke-width="9" stroke="#112921"/>
        <use href="#pkMedallion"/></g></svg>`;
  }
  function lobby(list){
    const rows=list?.map(t=>{
      const state=t.playing?'In play':t.count===6?'Full':t.count+' / 6 seated';
      return `<button type="button" class="pkRow" data-pk="join" data-room="${t.code}" ${t.playing||t.count===6?'disabled':''}>
        <span class="pkMini" aria-hidden="true"><i>♠</i></span><span class="pkRoomName">${tables[t.code]}<small>${state}</small></span>
        <span class="pkStatus"><i class="pkToken"></i>${num(t.stake)}<span class="pkSr"> chips</span></span></button>`;
    }).join('');
    return `<div class="pkHeading pkHomeTitle"><h1>Poker</h1>${button('solo','Solo practice','pkSolo')}</div>
      <div class="pkHero">${stacks()}<div class="pkBankTitle">Chip balance</div>
      <strong data-chips>${market.chipValue()}</strong>
      ${button('fund',icon('add',18)+' Add chips','pkAdd')}</div>
      <div class="pkHeading"><h2>Public tables</h2><small>5% commission</small></div>
      <div class="pkRooms">${rows||'<div class="pkLoading">Finding tables…</div>'}</div>
      <div class="pkHeading"><h2>Private table</h2></div>
      <div class="pkPair">${button('create','Create Table <span class="pkPrice">'+gramSign+' 10</span>','pkPrimary','aria-label="Create Table for 10 GRAM"')}${button('code','Join by code')}</div>
      <form class="pkJoin" hidden>
        <input name="code" placeholder="Table code" aria-label="Table code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" minlength="8" required>
        <button class="pkPrimary">Join</button>${button('cancel',icon('close',18),'pkCancel','aria-label="Cancel"')}
      </form><p class="pkFoot">Five-card draw · <span class="pkRate" aria-label="1 GRAM equals 100 chips">${gramSign} 1 = 100 chips</span> · Play only</p>`;
  }

  function seat(p,pos,phase){
    if(!p)return `<span class="pkSeat pos${pos} pkEmpty" aria-label="Open seat">+</span>`;
    const checked=phase==='draw'?p.done:p.ready;
    return `<div class="pkSeat pos${pos} ${p.mine?'mySeat':''} ${checked?'isReady':''}">
      <div class="pkCoin suit${p.seat}">${['♠','♥','♦','♣','★','☾'][p.seat]}${checked?icon('check',16):''}</div>
      <div class="pkTag">${p.mine?'You':suits[p.seat]} · ${p.wins}</div></div>`;
  }
  function card(n,i,locked){
    const suit=Math.floor(n/13);
    return button('hold',`<span class="playingCard ${[1,2].includes(suit)?'redSuit':''}"><b>${face(n)}</b><span>${glyphs[suit]}</span></span><small></small>`,
      '',`data-index="${i}" style="--i:${i}" aria-label="${face(n)} of ${suits[suit]}s" aria-pressed="${!locked&&!!(hold&(1<<i))}" ${locked?'disabled':''}`);
  }
  function drawCount(){return [1,2,4,8,16].filter(bit=>!(hold&bit)).length}
  function drawLabel(six){
    const count=drawCount();
    if(six && count>3)return 'Hold at least two';
    return count?'Draw '+count:'Keep all five';
  }
  function game(t){
    const me=t.players.find(p=>p.mine),n=t.players.length;
    const others=t.players.filter(p=>!p.mine);
    const drawing=t.phase==='draw',done=t.phase==='result'&&!!me.cards,privateRoom=!tables[t.code];
    const canDraw=drawing&&!me.done,six=n===6;
    const winners=t.players.filter(p=>p.winner);
    const outcome=winners.length>1?'Split win':!winners.length?'Hand over':winners[0].mine?'You win':suits[winners[0].seat]+' wins';
    const title=drawing?(me.done?'Draw locked':'Your draw'):done?outcome:n>=2?'Ready to play':'Waiting for players';
    const pot=drawing||done?t.pot:t.stake*n;
    const cut=drawing||done?t.cut:pot*t.commission/100;
    const sub=drawing?`${t.players.filter(p=>p.done).length} / ${n} drawn · <b class="pkClock"></b>`:
      done?winners[0]?.rank||'Showdown':`${n} / 6 seated`;
    const result=done?`<div class="pkResults">${t.players.filter(p=>p.cards).sort((a,b)=>Number(b.winner)-Number(a.winner)).map(p=>`
      <div class="pkScore ${p.winner?'won':''}"><div>${p.mine?'You':suits[p.seat]}${p.winner?' +'+num(p.payout):''}<small>${p.rank}</small></div>
      <div class="pkFive">${p.cards.map(c=>`<b>${face(c)}<i class="suit${Math.floor(c/13)}">${glyphs[Math.floor(c/13)]}</i></b>`).join('')}</div></div>`).join('')}</div>`:'';
    const hint=n<2?(privateRoom?'Tap the code to share it with friends.':'Waiting for another player to join.'):
      t.players.filter(p=>p.ready).length+' / '+n+' ready · All players must confirm';
    const blocks=six && drawCount()>3;
    return `<div class="pkGame" data-phase="${done?'result':drawing?'draw':'waiting'}" data-room="${t.code}">
      <div class="pkHeading"><h1>${tables[t.code]||'Private table'}</h1>
        ${button('fund','<i class="pkToken"></i><b data-chips>'+market.chipValue()+'</b>'+icon('add',15),'pkBank','aria-label="Add chips"')}${drawing?`<span class="pkRound">Hand ${t.round}</span>`:button('leave','Leave','pkLeave')}</div>
      <div class="pkMeta">${privateRoom?button('copy',t.code+' '+icon('copy',15),'pkCopy'):'Five-card draw'}<span>${num(t.stake)} chips · ${t.commission}% fee</span></div>
      <div class="pkArena"><div class="pkFelt"></div>
        ${[1,2,3,4,5].map((pos,i)=>seat(others[i],pos,t.phase)).join('')}${seat(me,0,t.phase)}
        <div class="pkCenter">
          ${n>1?`<div class="pkPot"><i aria-hidden="true"></i>Pot ${num(pot)}</div>`:''}
          <strong>${title}</strong><span>${sub}</span></div>
      </div>
      ${drawing?`<div class="cards pkCards">${me.cards.map((n,i)=>card(n,i,!canDraw)).join('')}</div>
        <div class="pkHand">${me.rank}</div>
        <p class="pkHint">${canDraw?'Tap cards to hold. At zero, you keep all five.':'Waiting for the other players.'}</p>
        ${button('draw',canDraw?drawLabel(six):'Draw locked','pkPrimary',canDraw&&!blocks?'':'disabled')}`:
        `${result}
        ${n>1?`<div class="pkMoney"><span>Pot<b>${num(pot)}</b></span><span>Commission<b>${num(cut)}</b></span><span>Payout<b>${num(pot-cut)}</b></span></div>`:''}
        <p class="pkHint">${hint}</p>
        ${button('deal',me.ready?'Cancel ready':(done?'Play again':'Play')+' · '+num(t.stake)+' chips',me.ready?'pkGlass':'pkPrimary',n>=2?'':'disabled')}`}
      <p class="pkFoot">Play chips · No cash value</p>
    </div>`;
  }

  function render(data){
    const t=data.table;
    if(t)deadline=Date.now()+(t.deadline-t.time)*1000;
    const key=JSON.stringify(t?{...t,time:0}:data);
    if(key===last)return;
    if(t && hand!==t.hand){hold=0;hand=t.hand}
    if(Boolean(table)!==Boolean(t)||table?.phase!==t?.phase)scrollTo(0,0);
    if(t?.phase==='draw' && table?.phase==='draw' && t.hand===table.hand &&
        t.players.find(p=>p.mine).done===table.players.find(p=>p.mine).done){
      // Another seat changed. Keep the current hand in place, including keyboard focus.
      const frame=document.createElement('div');
      frame.innerHTML=game(t);
      root.querySelector('.pkArena').replaceWith(frame.querySelector('.pkArena'));
      last=key;table=t;countdown();return;
    }
    table=t;last=key;
    root.querySelector('.pkBody').innerHTML=t?game(t):lobby(data.tables);
    refresh();countdown();
  }
  async function click(e){
    const b=e.target.closest('[data-pk]');
    if(!b||busy)return;
    const action=b.dataset.pk;
    if(action==='fund'){market.addChips();return}
    if(action==='create'){
      market.reviewTable(fee,stake=>{
        const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
        request('create',{fee,nonce,stake});
      });
      return;
    }
    if(action==='solo'){stop();solo();return}
    if(action==='code'||action==='cancel'){
      joinOpen=action==='code';
      root.querySelector('.pkPair').hidden=joinOpen;
      const form=root.querySelector('.pkJoin');
      form.hidden=!joinOpen;note('');
      if(joinOpen){++sequence;clearTimeout(timer);form.elements.code.focus()}
      else request();
      return;
    }
    if(action==='hold'){
      hold^=1<<Number(b.dataset.index);
      b.setAttribute('aria-pressed',String(!!(hold&(1<<Number(b.dataset.index)))));
      const draw=root.querySelector('[data-pk="draw"]'),six=table.players.length===6;
      draw.textContent=drawLabel(six);
      draw.disabled=six&&drawCount()>3;
      return;
    }
    if(action==='copy'){
      try{await navigator.clipboard.writeText(table.code);note('Table code copied.')}
      catch{note('Table code · '+table.code)}
      return;
    }
    if(action==='deal'){
      if(!table.players.find(p=>p.mine).ready&&market.chips<table.stake){market.addChips();return}
      request(action,{unit:'chips',code:table.code,hand:table.hand,ready:!table.players.find(p=>p.mine).ready,
        stake:table.stake,commission:table.commission});return;
    }
    request(action,{code:b.dataset.room||table?.code,hand:table?.hand,hold});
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
      const label=market.chips<table.stake?'Add chips':table.phase==='result'&&table.players.find(p=>p.mine).cards?'Play again':'Play';
      play.textContent=label+' · '+num(table.stake)+' chips';
    }
  }
  return {open,stop,refresh};
}
