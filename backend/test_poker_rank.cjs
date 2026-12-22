const assert=require('node:assert/strict');
require(require('node:path').resolve('poker-rules.js'));
const {best,pokerRank,begin,act,expire,view}=globalThis.EditionRules;
const counts=Array(10).fill(0);
const ranks=new Set();
for(let a=0;a<48;a++)
  for(let b=a+1;b<49;b++)
    for(let c=b+1;c<50;c++)
      for(let d=c+1;d<51;d++)
        for(let e=d+1;e<52;e++){
          const {score}=pokerRank([a,b,c,d,e]);
          counts[Math.floor(score/13**5)]++;
          ranks.add(score);
        }
assert.deepEqual(counts,[1302540,1098240,123552,54912,10200,5108,3744,624,36,4]);
assert.equal(ranks.size,7462);
const wheel=[12,13,14,15,16],sixHigh=[0,14,15,16,17];
assert(pokerRank(wheel).score<pokerRank(sixHigh).score);
assert(pokerRank([12,25,11,10,9]).score>pokerRank([12,25,11,10,8]).score);

const royal=[8,9,10,11,12];
assert.equal(best([13,15],royal,'holdem').name,'Royal flush');
assert.equal(best([13,15,27,42],royal,'omaha').name,'High card');
assert.equal(best([8,12,25,26],[9,10,11,15,40],'omaha').name,'Royal flush');
function make(n,variant='holdem',stake=10000){
  const t={variant,stake,round:0,players:Array.from({length:n},(_,seat)=>({seat,actor:seat,wins:0}))};
  begin(t,0);
  return t;
}
const duel=make(2);
assert.equal(duel.next,0);
assert(!act(duel,duel.players[0],'check',null,1));
assert(act(duel,duel.players[0],'call',null,1));
assert(act(duel,duel.players[1],'check',null,2));
assert.equal(duel.next,1);
assert.equal(duel.street,'Flop');
duel.board=royal;duel.street='River';
for(const p of duel.players)p.cards=[13+p.seat,17+p.seat];
expire(duel,92);
assert.deepEqual(duel.players.map(p=>p.payout),[200,200]);
assert.equal(duel.phase,'result');
expire(duel,99);
assert.equal(duel.dealer,1);
expire(duel,144);
assert.equal(duel.street,'Uncontested');
assert.equal(duel.pot,200);
assert.equal(duel.players[1].stack,9900);
assert(!view(duel,1,144).players[0].cards);
const plo=make(2,'omaha');
assert.equal(view(plo,0,0).limits.max,600);
assert(!act(plo,plo.players[0],'raise',601,1));
assert(act(plo,plo.players[0],'raise',600,1));
assert.equal(view(plo,1,0).limits.max,1800);
assert(act(plo,plo.players[1],'call',null,1));
assert.equal(view(plo,1,0).limits.max,1200);
// Short all-in doesn't reopen raising after a full raise and a call.
const short=make(3);
short.players[2].stack=500;
assert(act(short,short.players[0],'raise',600,1));
assert(act(short,short.players[1],'call',0,2));
assert(act(short,short.players[2],'raise',700,3));
assert(!view(short,0,3).limits.canRaise);
assert(!act(short,short.players[0],'raise',1100,4));
// A folded small blind goes into the main pot, and unmatched chips come back.
const dead=make(3);
assert(act(dead,dead.players[0],'raise',600,1));
assert(act(dead,dead.players[1],'fold',0,2));
assert(act(dead,dead.players[2],'fold',0,3));
assert.deepEqual(dead.pots,[{value:500,seats:[0]}]);
assert.deepEqual(dead.result.map(p=>p.delta),[300,-100,-200]);
// Unequal stacks, main pot to seat 0, side pot to seat 1.
const side=make(3);
side.board=[0,15,32,47,10];side.street='River';
side.players.forEach((p,i)=>{p.cards=[[12,25],[11,24],[9,22]][i];p.stack=[1000,1900,2800][i]});
assert(act(side,side.players[0],'raise',1000,1));
assert(act(side,side.players[1],'raise',2000,2));
assert(act(side,side.players[2],'call',0,3));
assert.deepEqual(side.players.map(p=>p.stack),[3000,2000,1000]);
assert.deepEqual(side.pots.map(p=>p.value),[3000,2000]);
const refund=make(2);
refund.players[1].stack=300;
assert(act(refund,refund.players[0],'raise',10000,1));
assert(act(refund,refund.players[1],'call',0,2));
assert.equal(refund.pot,1000);
assert(refund.players[0].stack>=9500);
for(const variant of ['holdem','omaha'])for(let n=2;n<=6;n++)for(let i=0;i<20;i++){
  const stake=[1000,5000,10000,20000,50000][i%5];
  const t=make(n,variant,stake);
  let seed=1+i*1723;
  while(t.phase!=='complete'){
    if(t.phase==='result'){
      assert.equal(t.players.reduce((sum,p)=>sum+p.stack,0),n*stake);
      assert.equal(t.result.reduce((sum,p)=>sum+p.delta,0),0);
      if(t.round===5)assert.equal(t.blind,200);
      expire(t,t.deadline);
      if(t.round===6)assert.equal(t.blind,300);
      assert(t.round<140);continue;
    }
    const p=t.players.find(x=>x.seat===t.next),limits=view(t,t.next,1).limits;
    assert(!p.out&&p.stack>0);
    const v=(seed=seed*16807%2147483647)%7;
    const move=v===0?'fold':v<3&&limits.canRaise?'raise':limits.call?'call':'check';
    assert(act(t,p,move,v===1?limits.min:limits.max,2));
    assert(t.turn<600);
    assert(t.players.every(p=>p.stack>=0&&!(p.winner&&p.folded)));
    const cards=t.players.flatMap(p=>p.cards).concat(t.board);
    assert.equal(new Set(cards).size,cards.length);
  }
  assert.equal(t.players[t.champion].stack,n*stake);
  assert.equal(view(t,t.champion,1).prize,n*stake*.95);
}
console.log('PASS all hand ranks, 200 tournaments, short raises, side pots, refunds and eliminations');
