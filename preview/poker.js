'use strict';
function createPoker(solo,market){
  const fee=1000;
  const tables={emerald:'Emerald',garnet:'Garnet',amethyst:'Amethyst'};
  const suits=['Spade','Heart','Diamond','Club','Star','Moon'];
  const num=n=>String(n/100);
  const glyphs='♠♥♦♣';
  const face=n=>'23456789TJQKA'[n%13].replace('T','10');
  let root,timer,ticker,sequence=0,table=null,last='',hold=0,hand='',busy=false,deadline=0;
  let joinOpen=false,notice;
  function stop(){
    ++sequence;clearTimeout(timer);clearInterval(ticker);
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
  function note(text){
    clearTimeout(notice);
    if(root)root.querySelector('.pkMsg').textContent=text;
    if(text)notice=setTimeout(()=>note(''),3500);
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
        note(data.error||'Try again.');
        if(res.status===401||res.status===503)root.dataset.offline='true';
        return;
      }
      if(root.dataset.offline){note('');delete root.dataset.offline}
      if(data.left){table=null;last='';render({});return}
      if(data.table)joinOpen=false;
      if(table&&!data.table)note('Your seat expired. Join again.');
      render(data);
    }catch{
      if(seq===sequence && root){note('Reconnecting to the tables…');root.dataset.offline='true'}
    }finally{
      clearTimeout(timeout);
      if(seq===sequence && root){
        busy=false;root.removeAttribute('aria-busy');
        if(!document.hidden && !joinOpen)timer=setTimeout(()=>request(),action==='leave'||(write&&!table)?100:table?1800:5500);
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(timer);
    if(root&&!document.hidden&&!joinOpen)request();
  });
  const button=(act,text,cls='pkGlass',extra='')=>`<button type="button" class="${cls}" data-pk="${act}" ${extra}>${text}</button>`;
  function lobby(list){
    const rows=list?.map(t=>{
      const state=t.playing?'In play':t.count===6?'Full':t.count?'Join':'Sit down';
      return `<button type="button" class="pkRow" data-pk="join" data-room="${t.code}" ${t.playing||t.count===6?'disabled':''}>
        <span class="pkMini" aria-hidden="true">♠</span><span class="pkRoomName">${tables[t.code]}<small>${t.count} / 6 · ${num(t.stake)} GRAM</small></span>
        <span class="pkStatus">${state}${t.playing||t.count===6?'':icon('arrow',16)}</span></button>`;
    }).join('');
    return `<div class="pkHero">
      <div class="pkFan" aria-hidden="true">${['10','J','Q','K','A'].map((v,i)=>`<i style="--i:${i-2}">${v}<span>♠</span></i>`).join('')}</div>
      <h1>Poker</h1><p>Five-card draw</p><small>2–6 players · 5% fee</small></div>
      <div class="pkHeading"><h2>Public tables</h2>${button('solo','Solo practice','pkSolo')}</div>
      <div class="pkRooms">${rows||'<div class="pkLoading">Finding tables…</div>'}</div>
      <div class="pkHeading"><h2>Private table</h2></div>
      <div class="pkPair">${button('create','Create · '+fee/100+' GRAM','pkPrimary')}${button('code','Join by code')}</div>
      <form class="pkJoin" hidden>
        <input name="code" placeholder="Table code" aria-label="Table code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" minlength="8" required>
        <button class="pkPrimary">Join</button>${button('cancel',icon('close',18),'pkCancel','aria-label="Cancel"')}
      </form><p class="pkFoot">Simulated GRAM · No cash value</p>`;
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
      <div class="pkHeading"><h1>${tables[t.code]||'Private table'}</h1>${drawing?`<span class="pkRound">Hand ${t.round}</span>`:button('leave','Leave','pkLeave')}</div>
      <div class="pkMeta">${privateRoom?button('copy',t.code+' '+icon('copy',15),'pkCopy'):'Five-card draw'}<span>${num(t.stake)} GRAM · ${t.commission}% fee</span></div>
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
        ${button('deal',me.ready?'Cancel ready':(done?'Play again':'Play')+' · '+num(t.stake)+' GRAM',me.ready?'pkGlass':'pkPrimary',n>=2?'':'disabled')}`}
      <p class="pkFoot">Simulated GRAM · No cash value</p>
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
    countdown();
  }
  async function click(e){
    const b=e.target.closest('[data-pk]');
    if(!b||busy)return;
    const action=b.dataset.pk;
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
      request(action,{code:table.code,hand:table.hand,ready:!table.players.find(p=>p.mine).ready,
        stake:table.stake,commission:table.commission});return;
    }
    request(action,{code:b.dataset.room||table?.code,hand:table?.hand,hold});
  }
  icons.copy='<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M4 16q-2 0-2-3V5q0-3 3-3h8q3 0 3 2"/>';
  return {open,stop};
}
