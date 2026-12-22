'use strict';
function createPoker(market){
  const fee=1000;
  const gramSign='<svg width="16" height="16" aria-hidden="true"><use href="#gramMark"/></svg>';
  const tables=Object.fromEntries(globalThis.EditionRules.tournaments.map(x=>[x.id,x.name]));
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
    root.oninput=e=>{
      if(e.target.matches('.pkScale input'))updateAmount(e.target);
    };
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
  function previewGifts(keys=[]){
    if(!keys.length)return '';
    return keys.slice(0,2).map(key=>market.prizeArt(key)).join('')+
      (keys.length>2?'<b>+'+(keys.length-2)+'</b>':'')+'<span class="pkSr">'+keys.length+' gift prizes</span>';
  }
  const roomState=t=>t.playing?'In play':t.count===6?'Full':t.count+' / 6';
  const people='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="6.3" r="3.15"/><path d="M1.5 16v-.8c0-5.8 11-5.8 11 0v.8zM13 3.5a3 3 0 0 1 0 5.7M15 11.6q3.5.8 3.5 4.4"/></svg>';
  function roomArt(name){
    return `<img class="pkArt" src="poker-art/${name}.webp" width="384" height="322" alt="" draggable="false">`;
  }
  function rooms(list){
    return list?.map(t=>{
      const room=stone(t.code);
      return `<button type="button" class="pkTile pkRow" data-pk="join" data-room="${room}" data-code="${t.code}" ${t.playing||t.count===6?'disabled':''}>
        <span class="pkRoomName">${tables[room]}</span>${roomArt(room)}<span class="pkPreview" data-keys="${(t.gifts||[]).join()}">${previewGifts(t.gifts)}</span>
        <span class="pkStats"><span class="pkStatus"><i class="pkToken"></i>${num(t.stake)}<span class="pkSr"> chips</span></span>
        <span class="pkCount">${people}<small>${roomState(t)}</small><span class="pkSr"> seated</span></span></span></button>`;
    }).join('');
  }
  function lobby(list){
    return `<div class="pkLobby">
      <div class="pkHomeTitle"><h1>Poker</h1>
        ${button('fund','<i class="pkToken"></i><b data-chips>'+market.chipValue()+'</b>'+icon('add',16),'vaultPill vaultTotal pkWallet','aria-label="Add chips"')}</div>
      <div class="pkModes" role="group" aria-label="Game">
        ${button('holdem','Texas Hold’em','',`aria-pressed="${variant==='holdem'}"`)}
        ${button('omaha','Omaha','',`aria-pressed="${variant==='omaha'}"`)}
      </div>
      <div class="pkHeading"><h2>Tournaments</h2><small class="pkLimit">${variant==='omaha'?'Pot-limit':'No-limit'} · 100/200</small></div>
      <div class="pkGrid">
        <div class="pkRooms">${rooms(list)||'<div class="pkLoading">Finding tables…</div>'}</div>
        ${button('solo','<span class="pkRoomName">Practice</span>'+roomArt('solo')+'<span class="pkStats">Solo<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="M4 3.7q0-2 2-1l9 5.4q1.5.9 0 1.8l-9 5.4q-2 1-2-1Z"/></svg></span>','pkTile pkPractice','aria-label="Solo practice"')}
      </div>
      <p class="pkFoot"><span class="pkRate" aria-label="1 GRAM equals 100 chips">${gramSign} 1 = 100 chips</span> · Play only</p>
      <div class="homeDock pkDock">
        <div class="pkPair">${button('code','Join by code','homeSearch')}${button('create','Create Table <span class="pkPrice">'+gramSign+' 10</span>','homeSearch pkPrimary','aria-label="Create Table for 10 GRAM"')}</div>
        <form class="pkJoin" hidden>
          <input name="code" placeholder="Table code" aria-label="Table code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" minlength="8" required>
          <button class="pkPrimary">Join</button>${button('cancel',icon('close',18),'pkCancel','aria-label="Cancel"')}
        </form>
      </div>
    </div>`;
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
    const marks=[...pips,'M0 -29L8 -10 29 -9 13 5 18 27 0 15 -18 27 -13 5 -29 -9 -8 -10Z','M14 -26A28 28 0 1 0 24 18A26 26 0 0 1 14 -26Z'];
    return `<div class="pkSeat pos${pos} ${p.mine?'mySeat':''} ${turn?'acting':''} ${p.folded||p.out?'mucked':''} ${p.ready?'isReady':''}">
      <div class="pkCoin suit${p.seat}"><svg class="pkSuit" viewBox="-34 -34 68 68" aria-hidden="true"><path fill="currentColor" d="${marks[p.seat]}"/></svg>${p.ready?icon('check',16):''}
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
  function handPill(cards){
    return '<span class="pkRanksOnly">'+cards.map(id=>{
      const s=Math.floor(id/13);
      return `<span aria-label="${face(id)} of ${suits[s]}s">${face(id)}<svg class="suit${s}" viewBox="-32 -32 64 64" aria-hidden="true"><path fill="currentColor" d="${pips[s]}"/></svg></span>`;
    }).join('')+'</span>';
  }
  function updateAmount(range){
    const value=Number(range.value),span=range.max-range.min;
    range.style.setProperty('--fill',span?(value-range.min)*100/span+'%':'100%');
    root.querySelector('[data-pk=raise] b').textContent=num(value);
  }
  function controls(t,me){
    const l=t.limits;
    if(!l){
      if(!me.cards?.length)return '<div class="pkWatching">Watching the table</div>';
      return `<div class="pkCards">${me.cards.map((id,i)=>`<div class="pkHole" aria-label="${face(id)} of ${suits[Math.floor(id/13)]}s" style="--i:${i}">${cardFace(id)}</div>`).join('')}</div>`;
    }
    const bet=l.high?'Raise':'Bet',cap=l.max===me.stack+me.bet?'All in':'Pot';
    return `<div class="pkActions">
      ${l.canRaise&&l.min<l.max?`<div class="pkScale">${button('min','Min','')}
        <input type="range" min="${l.min}" max="${l.max}" value="${l.min}" aria-label="${bet} to">
        ${button('max',cap,'')}</div>`:''}
      <div class="pkDecide">
        ${l.call?button('call','Call <b>'+num(l.call)+'</b>','pkCall'):button('check','Check','pkCall')}
        ${l.canRaise?button('raise',(l.min===l.max?cap:bet+' to')+' <b>'+num(l.min)+'</b>','pkRaise'):''}
      </div>
      ${button('fold','Fold','pkFold')}
    </div>`;
  }
  function rankings(current){
    const examples=['AJ752','KKJ75','AA883','777K2','87654','AQ942','QQQ88','9999J','98765','AKQJT'];
    return `<details class="pkRanks"><summary>Ranks</summary>${rules.handNames.map((name,i)=>{
      const cards=[...examples[i]].map((r,j)=>'23456789TJQKA'.indexOf(r)+([5,8,9].includes(i)?0:13*(j%4)));
      return `<div class="pkScore ${current===name?'won':''}">${name}${mini(cards)}</div>`;
    }).reverse().join('')}</details>`;
  }
  function prize(t,waiting){
    const gifts=t.gifts.slice(0,5).map(g=>market.prizeArt(g.key)).join('');
    const gram=num(t.prize/100);
    return button('pool',`<strong>${gramSign} ${gram}</strong>${gifts?`
      <span class="pkDot" aria-hidden="true">·</span><span class="pkPrizes">${gifts}${t.gifts.length>5?'<i>+'+(t.gifts.length-5)+'</i>':''}</span>`:''}`,'pkPrize',
      `aria-label="Prize pool, ${gram} GRAM, ${t.gifts.length} gifts. ${waiting?'Manage your contribution':'View details'}"`);
  }
  function game(t){
    const me=t.players.find(p=>p.mine),n=t.players.length,room=stone(t.code);
    const theme=practice?'solo':rules.tournaments.find(x=>x.stake===t.stake)?.id||'emerald';
    const name=practice?'Solo practice':t.name||tables[room]||tables[theme];
    const playing=t.phase==='bet',waiting=t.phase==='waiting',complete=t.phase==='complete';
    const done=!playing&&!waiting,stillIn=t.players.filter(p=>!p.out);
    const results=t.results||[],winner=results.find(p=>p.winner);
    const champion=t.champion===me.seat?'You':suits[t.champion];
    const outcome=!winner?'Hand over':results.filter(p=>p.winner).length>1?(t.pots?.length>1?'Pots awarded':'Split pot'):winner.mine?'You win':suits[winner.seat]+' wins';
    const blind=t.blind;
    const mode=t.variant==='omaha'?'Pot-limit Omaha':'No-limit Hold’em';
    const posted=t.gifts.filter(g=>g.mine).length;
    const contribution=[t.myBonus?gramSign+' '+num(t.myBonus/100):'',posted?posted+(posted===1?' gift':' gifts'):''].filter(Boolean).join(' + ');
    const summary=done?`<div class="pkResults">${results.slice().sort((a,b)=>b.stack-a.stack).map(p=>`
      <div class="pkScore ${p.winner?'won':''}"><div>${p.mine?'You':suits[p.seat]}${p.delta>0?' +'+num(p.delta):p.delta<0?' −'+num(-p.delta):''}<small>${p.folded?'Folded':t.street==='Uncontested'?'Uncontested':p.rank}</small></div>
      ${p.cards?mini(p.cards,p.cards.length,p.best):p.mine&&me.cards?.length?mini(me.cards):''}
      <strong class="pkRemain">${p.out?'Out':num(p.stack)}</strong></div>`).join('')}</div>
      ${t.pots?.length>1?`<p class="pkHint">${t.pots.map((p,i)=>(i?'Side ':'Main ')+num(p.value)).join(' · ')}</p>`:''}`:'';
    const hint=n<2?(tables[room]?'Waiting for another player':'Tap the name for your invite code'):
      t.players.filter(p=>p.ready).length+' / '+n+' ready · Winner takes all';
    const slots={2:[1],3:[2,3],4:[2,1,3],5:[4,2,3,5],6:[4,2,1,3,5]}[n]||[];
    const rotated=[...t.players].sort((a,b)=>(a.seat-me.seat+6)%6-(b.seat-me.seat+6)%6).slice(1);
    const timer=practice?'':' · <b class="pkClock"></b><i class="pkTime" aria-hidden="true"><i></i></i>';
    const status=me.out?'Eliminated':me.folded?'Folded':me.rank;
    const turn=t.limits?'Your turn':suits[t.next]+' to act';
    const ending=complete?`<div class="pkChampion">${champion==='You'?'You won':champion+' won'} the tournament</div>
      ${practice?'':prize(t,false)}
      ${button(practice?'again':'reset','New tournament','pkPrimary')}`:
      `<div class="pkPause">${me.out?'Eliminated · ':''}Next hand in <b class="pkClock"></b> · ${stillIn.length} left</div>`;
    const bank=button('fund','<i class="pkToken"></i><b data-chips>'+market.chipValue()+'</b>'+icon('add',15),'pkBank','aria-label="Add chips"');
    const leave=button('leave','Leave','pkLeave');
    const code=button('copy',t.code+' '+icon('copy',15),'pkCopy');
    const blinds=num(blind/2)+'/'+num(blind);
    const hand=`<span class="pkRound">Hand ${t.round} · L${t.level}</span>`;
    const title=playing?(me.cards?.length?handPill(me.cards):'Spectating'):esc(name);
    return `<div class="pkGame" data-phase="${done?'result':t.phase}" data-room="${theme}">
      <div class="pkHeading">
        <h1>${waiting?button('tools',title,'pkTitle','aria-controls="tableTools" aria-expanded="false"'):title}</h1>
        ${done?hand+(practice?button('exit','Tables','pkLeave'):complete||me.out?leave:''):''}
      </div>
      ${waiting?`<div class="pkTools" id="tableTools" hidden>${leave}${tables[room]?'':code}${bank}</div>`:''}
      ${!done&&!practice?prize(t,waiting):''}
      <div class="pkMeta">
        ${playing?hand:waiting||practice||tables[room]?mode:code}
        <span>${playing||done&&!practice&&!tables[room]?mode+' · ':''}${blinds}</span>
      </div>
      ${playing&&practice?`<div class="pkPracticeTools">${button('exit','Tables','pkLeave')}${rankings(me.rank)}</div>`:''}
      ${playing&&me.out?leave:''}
      <div class="pkArena"><div class="pkFelt" aria-hidden="true"><div class="pkTrim"></div></div>
        ${[2,1,3,5,4].map(pos=>seat(rotated[slots.indexOf(pos)],pos,t)).join('')}${seat(me,0,t)}
        <div class="pkCenter">
          ${playing?`<div class="pkPot"><span class="pkPile" aria-hidden="true"><i></i><i></i><i></i></span>Pot ${num(t.pot)}</div>${mini(t.board,5)}<strong>${t.street}</strong>`:
          done?`<strong>${outcome}</strong>${t.board.length?mini(t.board,t.board.length,winner?.best):''}`:
          `<div class="pkEmblem" aria-hidden="true">${roomArt(theme)}</div>
          <strong>${n>=2?'Ready to play':'Open seats'}</strong><span>${n} / 6 seated</span>`}
        </div>
      </div>
      ${playing?`<div class="pkTray" data-turn="${t.limits?'mine':'other'}">
        <div class="pkTurn" role="status">${status?status+' · ':''}<strong>${turn}</strong>${timer}</div>
        ${controls(t,me)}
      </div>`:
      waiting?`
        <p class="pkRules">Blinds rise every 5 hands · 5% entry fee</p>
        <p class="pkHint">${hint}</p>
        ${button('deal',me.ready?'Cancel ready':'Enter · '+num(t.stake),'pkPrimary',n>=2?'':'disabled')}
        ${contribution?`<p class="pkConsent">Your extra prize &nbsp;${contribution}</p>`:''}`:
      summary+ending}
      ${practice&&done?rankings(me.rank):''}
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
    },1650);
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
      // Keep the balance, artwork and focused controls in place during polling.
      const grid=root.querySelector('.pkRooms');
      const rows=grid.querySelectorAll('.pkRow');
      if(rows.length!==data.tables.length||data.tables.some((r,i)=>rows[i].dataset.code!==r.code)){
        grid.innerHTML=rooms(data.tables);
      }else{
        data.tables.forEach((room,i)=>{
          const row=rows[i],label=row.querySelector('.pkCount small');
          const preview=row.querySelector('.pkPreview'),keys=(room.gifts||[]).join();
          if(preview.dataset.keys!==keys){
            preview.innerHTML=previewGifts(room.gifts);
            preview.dataset.keys=keys;
          }
          row.disabled=room.playing||room.count===6;
          if(label.textContent!==roomState(room))label.textContent=roomState(room);
        });
      }
      last=key;return;
    }
    if(Boolean(table)!==Boolean(t)||table?.phase!==t?.phase)scrollTo(0,0);
    if(table?.hand&&table.hand!==t?.hand)market.closePrizes();
    const toolsOpen=t?.phase==='waiting'&&table?.code===t.code&&root.querySelector('.pkTools:not([hidden])');
    const rankScroll=practice?root.querySelector('.pkRanks[open]')?.scrollTop:null;
    const keepCards=t?.phase==='bet'&&table?.phase==='bet'&&table.hand===t.hand;
    const cards=keepCards&&root.querySelector('.pkCards');
    table=t;last=key;
    root.querySelector('.pkBody').innerHTML=t?game(t):lobby(data.tables);
    if(toolsOpen)showTools(true);
    if(rankScroll!=null){
      const ranks=root.querySelector('.pkRanks');
      if(ranks){ranks.open=true;ranks.scrollTop=rankScroll}
    }
    if(cards)root.querySelector('.pkCards')?.replaceWith(cards);
    refresh();countdown();
  }
  function showTools(open){
    root.querySelector('.pkTools').hidden=!open;
    root.querySelector('.pkTitle').setAttribute('aria-expanded',String(open));
  }
  async function click(e){
    const tools=root.querySelector('.pkTools:not([hidden])');
    if(tools&&!e.target.closest('.pkTitle,.pkTools'))showTools(false);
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
    if(action==='tools'){showTools(!tools);return}
    if(action==='fund'){market.addChips();return}
    if(action==='pool'){
      const {code,hand}=table;
      market.prizePanel(table,(items,bonus)=>{
        if(!root||table?.hand!==hand||busy){note('The table changed. Review gifts again.');return}
        request('gifts',{code,hand,items,bonus});
      });
      return;
    }
    if(action==='create'){
      market.reviewTable(fee,variant,(stake,name,items,bonus)=>{
        const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
        if(!root||busy||failures||table){note('Review the table before creating it.');return}
        if(market.beginPayment('table',nonce))request('create',{fee,nonce,stake,variant,name,items,bonus});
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
    if(action==='min'||action==='max'){
      const range=root.querySelector('.pkScale input');
      range.value=range[action];updateAmount(range);
      return;
    }
    if(['check','call','fold','raise'].includes(action)){
      if(!table?.limits)return;
      const to=action==='raise'?Number(root.querySelector('.pkScale input')?.value??table.limits.min):0;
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
      request(action,{tourney:true,unit:'chips',bonus:table.myBonus||0,code:table.code,hand:table.hand,ready:!table.players.find(p=>p.mine).ready,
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
      node.closest('.pkBank,.pkWallet')?.setAttribute('aria-label',node.textContent+' chips. Add chips');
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
