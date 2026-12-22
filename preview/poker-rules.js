// Shared by the authoritative Pages worker and offline solo practice.
globalThis.EditionRules=(()=>{
'use strict';
const commission=5,seconds=45;
const tournaments=[
  {id:'amber',name:'Amber Rush',stake:1000},
  {id:'rose',name:'Rose Cup',stake:5000},
  {id:'emerald',name:'Emerald Open',stake:10000},
  {id:'garnet',name:'Garnet Classic',stake:20000},
  {id:'amethyst',name:'Amethyst Crown',stake:50000}
];
const handNames=['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush','Royal flush'];
function pokerRank(cards){
  const count=Array(13).fill(0);
  for(const card of cards)count[card%13]++;
  const ranks=count.map((_,i)=>i).filter(i=>count[i]).sort((a,b)=>count[b]-count[a]||b-a);
  const flush=cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13));
  const wheel=ranks.join()==='12,3,2,1,0';
  const straight=ranks.length===5 && (wheel || ranks[0]-ranks[4]===4);
  const group=count[ranks[0]], pair=count[ranks[1]]===2;
  const type=straight && flush?(ranks[4]===8?9:8):group===4?7:group===3 && pair?6:
    flush?5:straight?4:group===3?3:pair?2:group===2?1:0;
  // Equal types have the same number of tiebreakers. Groups precede kickers.
  const value=(straight?[wheel?3:ranks[0]]:ranks).reduce((v,n)=>v*13+n,0);
  return {name:handNames[type],score:type*13**5+value};
}
function shuffledDeck(){
  const deck=Array.from({length:52},(_,i)=>i);
  const word=new Uint32Array(1);
  for(let i=51;i>0;i--){
    const bound=2**32-2**32%(i+1);
    do{crypto.getRandomValues(word)}while(word[0]>=bound);
    const j=word[0]%(i+1);
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  return deck;
}
function choose(list,n){
  if(!n)return [[]];
  const out=[];
  for(let i=0;i<=list.length-n;i++)
    for(const tail of choose(list.slice(i+1),n-1))out.push([list[i],...tail]);
  return out;
}
function best(hole,board,variant){
  if(board.length<3)return null;
  let top=null;
  for(let used=variant==='omaha'?2:0;used<=2;used++){
    const boards=choose(board,5-used);
    for(const h of choose(hole,used))for(const b of boards){
      const cards=h.concat(b),rank=pokerRank(cards);
      if(!top||rank.score>top.score)top={...rank,cards};
    }
  }
  return top;
}
const levels=[200,300,400,600,800,1200,1600,2400,3200,4800,6400,10000,16000,25000,40000,60000,100000,160000,300000,600000];
const level=round=>Math.min(levels.length-1,Math.floor(Math.max(0,round-1)/5));
const bigBlind=round=>levels[level(round)];
const active=t=>t.players.filter(p=>!p.out&&!p.folded);
function after(t,seat){
  return t.players.filter(p=>p.seat>seat).concat(t.players.filter(p=>p.seat<=seat));
}
function pay(t,p,amount){
  const n=Math.min(p.stack,amount);
  p.stack-=n;p.bet+=n;p.invested+=n;t.pot+=n;
}
function begin(t,time){
  t.players.sort((a,b)=>a.seat-b.seat);
  if(!t.round){
    t.tourney=true;
    t.gifts=t.players.flatMap(p=>(p.gifts||[]).map(g=>({...g,seat:p.seat})));
    t.pool=t.players.length*t.stake;
    t.fee=t.practice?0:Math.floor(t.pool*commission/100);
    // Freeze the award independently of seats. Eliminated players can leave.
    if(!t.practice){
      t.bonus=t.players.reduce((total,p)=>total+(p.bonus||0),0);
      t.gramAward=t.pool-t.fee+t.bonus;
    }
    for(const p of t.players){p.stack=t.stake;p.out=false;p.seen=time}
  }
  const inGame=after(t,t.dealer??-1).filter(p=>!p.out);
  // When three become two the former big blind gets the button if still in.
  const dealer=(inGame.length===2&&t.lastCount>2?inGame.find(p=>p.seat===t.bb):null)?.seat??inGame[0].seat;
  const order=after(t,dealer).filter(p=>!p.out);
  const sb=order.length===2?order.at(-1):order[0];
  const bb=order.length===2?order[0]:order[1];
  const blind=bigBlind(t.round+1);
  Object.assign(t,{phase:'bet',street:'Preflop',board:[],result:null,dealer,deck:shuffledDeck(),
    hand:crypto.randomUUID(),round:t.round+1,pot:0,turn:0,high:blind,minRaise:blind,blind,bb:bb.seat,lastCount:order.length});
  for(const p of t.players){
    Object.assign(p,{cards:p.out?[]:t.deck.splice(0,t.variant==='omaha'?4:2),bet:0,invested:0,
      folded:false,acted:false,winner:false,payout:0,ready:false,label:p===sb?'SB':p===bb?'BB':''});
  }
  pay(t,sb,blind/2);pay(t,bb,blind);
  advance(t,bb.seat,time);
}
function options(t,p){
  const call=Math.min(t.high-p.bet,p.stack),cap=p.bet+p.stack;
  const max=t.variant==='omaha'?Math.min(cap,t.high+t.pot+call):cap;
  const opponent=active(t).some(o=>o!==p&&o.stack>0);
  const reopen=!p.acted||t.high-p.bet>=t.minRaise;
  return {call,min:Math.min(cap,t.high+t.minRaise),max,canRaise:opponent&&reopen&&max>t.high,high:t.high};
}
// Each contribution tier includes folded money but only eligible hands can win.
// An unmatched top tier is returned to its contributor before splitting pots.
function finish(t,time){
  const live=active(t);
  const field=t.players.filter(p=>!p.out);
  const [first,second]=[...field].sort((a,b)=>b.invested-a.invested);
  const refund=first.invested-second.invested;
  first.stack+=refund;first.invested-=refund;t.pot-=refund;
  const scores=new Map(live.map(p=>[p,live.length===1?0:best(p.cards,t.board,t.variant).score]));
  const levels=[...new Set(field.map(p=>p.invested))].filter(Boolean).sort((a,b)=>a-b);
  let prev=0;
  const tiers=[];
  for(const amount of levels){
    const value=(amount-prev)*field.filter(p=>p.invested>=amount).length;
    prev=amount;
    const eligible=live.filter(p=>p.invested>=amount);
    // A check-fold can surrender an entire side pot to the last live hand.
    const contenders=eligible.length?eligible:live;
    // A folded player's smaller bet adds dead chips, not another side pot.
    const last=tiers.at(-1);
    if(last&&contenders.length===last.contenders.length&&contenders.every(p=>last.contenders.includes(p)))last.value+=value;
    else tiers.push({value,contenders});
  }
  t.pots=[];
  for(const {value,contenders} of tiers){
    const top=Math.max(...contenders.map(p=>scores.get(p)));
    const winners=after(t,t.dealer).filter(p=>contenders.includes(p)&&scores.get(p)===top);
    const net=t.tourney?value:value-Math.floor(value*commission/100);
    winners.forEach((p,i)=>{p.payout+=Math.floor(net/winners.length)+Number(i<net%winners.length)});
    t.pots.push({value,seats:winners.map(p=>p.seat)});
  }
  for(const p of field){
    p.winner=p.payout>0;
    if(p.winner)p.wins++;
    if(t.tourney){p.stack+=p.payout;p.out=p.stack===0}
  }
  t.result=field.map(p=>({
    seat:p.seat,winner:p.winner,payout:p.payout,delta:p.payout-p.invested,stack:p.stack,out:p.out,folded:p.folded,
    ...(!p.folded&&live.length>1?{cards:p.cards}:{})
  }));
  const remaining=field.filter(p=>!p.out);
  const over=t.tourney&&remaining.length===1;
  if(over)t.champion=remaining[0].seat;
  Object.assign(t,{phase:over?'complete':'result',deadline:over||!t.tourney?0:time+7,next:null,
    deck:[],street:live.length===1?'Uncontested':'Showdown'});
}
function advance(t,seat,time){
  while(true){
    const live=active(t);
    if(live.length===1)return finish(t,time);
    const able=live.filter(p=>p.stack>0);
    if(able.length<2)t.high=Math.max(...live.map(p=>p.bet));
    const next=after(t,seat).find(p=>able.includes(p)&&(p.bet<t.high||(!p.acted&&able.length>1)));
    if(next){
      t.next=next.seat;t.deadline=time+seconds;t.turn++;return;
    }
    if(t.board.length===5)return finish(t,time);
    t.deck.pop();
    t.board.push(...t.deck.splice(0,t.board.length?1:3));
    t.street=['Flop','Turn','River'][t.board.length-3];
    for(const p of live){p.acted=false;p.bet=0;p.label=''}
    t.high=0;t.minRaise=t.blind;seat=t.dealer;
  }
}
function act(t,p,move,to,time){
  if(t.phase!=='bet'||!p||p.seat!==t.next)return false;
  const {call,min,max,canRaise}=options(t,p);
  if(move==='fold'){p.folded=true;p.label='Fold'}
  else if(move==='check'&&!call)p.label='Check';
  else if(move==='call'&&call){pay(t,p,call);p.label='Call'}
  else if(move==='raise'&&canRaise&&Number.isInteger(to)&&to>=min&&to<=max){
    p.label=t.high?'Raise':'Bet';
    pay(t,p,to-p.bet);t.minRaise=Math.max(t.minRaise,to-t.high);t.high=to;
  }else return false;
  p.acted=true;
  advance(t,p.seat,time);
  return true;
}
function expire(t,time){
  // Bound catch-up work after everyone has disconnected. Subsequent polls resume it.
  for(let i=0;i<32&&t.deadline>0&&t.deadline<=time;i++){
    if(t.phase==='result'&&t.tourney)begin(t,t.deadline);
    else if(t.phase==='bet'){
      const p=t.players.find(x=>x.seat===t.next);
      act(t,p,p.bet===t.high?'check':'fold',null,t.deadline);
    }else break;
  }
}
function view(t,actor,time){
  const mine=t.players.find(p=>p.actor===actor);
  const playing=t.phase==='bet',done=t.phase==='result'||t.phase==='complete';
  const results=done?t.result?.map(p=>{
    const rank=p.cards?best(p.cards,t.board,t.variant):null;
    return {...p,mine:p.seat===mine.seat,rank:rank?.name,best:rank?.cards};
  }):undefined;
  const gifts=(t.gifts||t.players.flatMap(p=>(p.gifts||[]).map(g=>({...g,seat:p.seat}))))
    .map(g=>({key:g.key,seat:g.seat,mine:g.seat===mine?.seat}));
  const pool=t.pool??t.stake*t.players.length,fee=t.fee??Math.floor(pool*commission/100);
  const bonus=t.bonus??t.players.reduce((sum,p)=>sum+(p.bonus||0),0);
  return {bonus,myBonus:mine?.bonus||0,awardUnit:t.phase==='waiting'||t.gramAward!=null?'gram':'chips',
    code:t.code,name:t.name||tournaments.find(x=>x.stake===t.stake)?.name,variant:t.variant,stake:t.stake,commission,pot:t.pot||0,
    phase:t.phase,round:t.round,hand:t.hand,deadline:t.deadline,time,turn:t.turn,next:t.next,
    results,board:t.board||[],street:t.street,dealer:t.dealer,gifts,fee,prize:t.gramAward??(pool-fee+bonus),
    blind:t.blind||bigBlind(1),level:level(t.round)+1,champion:t.champion,pots:done?t.pots:undefined,
    limits:playing&&mine?.seat===t.next?options(t,mine):null,
    players:t.players.map(p=>{
      const show=p.cards.length&&p===mine;
      const rank=show&&!p.folded?best(p.cards,t.board,t.variant):null;
      return {seat:p.seat,payout:p.payout||0,mine:p===mine,wins:p.wins,winner:p.winner,ready:!!p.ready,
        folded:!!p.folded,stack:p.stack,bet:p.bet,label:p.label,out:!!p.out,
        ...(show?{cards:p.cards,rank:rank?.name,best:rank?.cards}:{})};
    })};
}
return {tournaments,begin,act,expire,view,best,pokerRank,handNames,bigBlind,seconds};
})();
