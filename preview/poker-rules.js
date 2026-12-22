// Shared by the authoritative Pages worker and offline solo practice.
globalThis.EditionRules=(()=>{
'use strict';
const commission=5,seconds=45;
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
const bigBlind=stack=>stack/50;
const active=t=>t.players.filter(p=>!p.folded);
function after(t,seat){
  return t.players.filter(p=>p.seat>seat).concat(t.players.filter(p=>p.seat<=seat));
}
function pay(t,p,amount){
  p.stack-=amount;p.bet+=amount;t.pot+=amount;
}
function begin(t,time){
  t.players.sort((a,b)=>a.seat-b.seat);
  const dealer=after(t,t.dealer??-1)[0].seat;
  const order=after(t,dealer);
  const sb=t.players.length===2?order.at(-1):order[0];
  const bb=t.players.length===2?order[0]:order[1];
  const blind=bigBlind(t.stake);
  Object.assign(t,{phase:'bet',street:'Preflop',board:[],result:null,dealer,deck:shuffledDeck(),
    hand:crypto.randomUUID(),round:t.round+1,pot:0,cut:0,turn:0,high:blind,minRaise:blind});
  for(const p of t.players){
    Object.assign(p,{cards:t.deck.splice(0,t.variant==='omaha'?4:2),stack:t.stake,bet:0,
      folded:false,acted:false,winner:false,payout:0,ready:false,seen:time,
      label:p===sb?'SB':p===bb?'BB':''});
  }
  pay(t,sb,blind/2);pay(t,bb,blind);
  advance(t,bb.seat,time);
}
function options(t,p){
  const call=t.high-p.bet;
  const cap=p.bet+p.stack;
  const max=t.variant==='omaha'?Math.min(cap,t.high+t.pot+call):cap;
  return {call,min:Math.min(cap,t.high+t.minRaise),max,canRaise:max>t.high,high:t.high};
}
// Equal starting stacks mean a called all-in covers every live opponent.
// Any uncalled excess belongs to its owner and is never raked.
function finish(t){
  const live=active(t);
  const [first,second]=[...t.players].sort((a,b)=>a.stack-b.stack);
  const refund=second.stack-first.stack;
  first.stack+=refund;t.pot-=refund;
  t.cut=Math.floor(t.pot*commission/100);
  const scores=live.map(p=>live.length===1?0:best(p.cards,t.board,t.variant).score);
  const high=Math.max(...scores);
  live.forEach((p,i)=>{p.winner=scores[i]===high;if(p.winner)p.wins++});
  const winners=after(t,t.dealer).filter(p=>p.winner);
  const net=t.pot-t.cut;
  winners.forEach((p,i)=>{p.payout=Math.floor(net/winners.length)+Number(i<net%winners.length)});
  // A player can leave before the other clients poll. Keep a safe summary of
  // the showdown independent of seat changes, without any mucked cards.
  t.result=t.players.map(p=>({
    seat:p.seat,winner:p.winner,payout:p.payout,folded:p.folded,
    ...(!p.folded&&live.length>1?{cards:p.cards}:{})
  }));
  Object.assign(t,{phase:'result',deadline:0,next:null,deck:[],street:live.length===1?'Uncontested':'Showdown'});
}
function advance(t,seat,time){
  while(true){
    const live=active(t);
    if(live.length===1)return finish(t);
    const next=after(t,seat).find(p=>!p.folded&&p.stack>0&&(!p.acted||p.bet<t.high));
    if(next){
      t.next=next.seat;t.deadline=time+seconds;t.turn++;return;
    }
    if(t.board.length===5)return finish(t);
    t.deck.pop(); // burn
    t.board.push(...t.deck.splice(0,t.board.length?1:3));
    t.street=['Flop','Turn','River'][t.board.length-3];
    for(const p of live){p.acted=false;p.bet=0;p.label=''}
    t.high=0;t.minRaise=bigBlind(t.stake);seat=t.dealer;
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
    pay(t,p,to-p.bet);t.minRaise=to-t.high;t.high=to;
  }else return false;
  p.acted=true;
  advance(t,p.seat,time);
  return true;
}
function expire(t,time){
  while(t.phase==='bet'&&t.deadline<=time){
    const p=t.players.find(x=>x.seat===t.next);
    act(t,p,p.bet===t.high?'check':'fold',null,t.deadline);
  }
}
function view(t,actor,time){
  const mine=t.players.find(p=>p.actor===actor);
  const playing=t.phase==='bet',done=t.phase==='result';
  const participated=done&&!!mine?.cards.length;
  const showdown=participated&&t.street==='Showdown';
  const results=participated?t.result?.map(p=>{
    const rank=p.cards?best(p.cards,t.board,t.variant):null;
    return {...p,mine:p.seat===mine.seat,rank:rank?.name,best:rank?.cards};
  }):undefined;
  return {code:t.code,variant:t.variant,stake:t.stake,commission,pot:t.pot||0,cut:t.cut||0,
    phase:t.phase,round:t.round,hand:t.hand,deadline:t.deadline,time,turn:t.turn,next:t.next,
    results,board:playing||participated?t.board:[],street:t.street,dealer:t.dealer,
    limits:playing&&mine?.seat===t.next?options(t,mine):null,
    players:t.players.map(p=>{
      const show=p.cards.length&&(p===mine||(showdown&&!p.folded));
      const rank=show&&!p.folded?best(p.cards,t.board,t.variant):null;
      return {seat:p.seat,payout:p.payout||0,mine:p===mine,wins:p.wins,winner:p.winner,ready:!!p.ready,
        folded:!!p.folded,stack:p.stack,bet:p.bet,label:p.label,
        ...(show?{cards:p.cards,rank:rank?.name,best:rank?.cards}:{})};
    })};
}
return {begin,act,expire,view,best,pokerRank,handNames,bigBlind,seconds};
})();
