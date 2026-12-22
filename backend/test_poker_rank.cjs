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
function make(n,variant){
  const t={variant,stake:100,players:Array.from({length:n},(_,seat)=>({seat,actor:seat,wins:0})),round:0};
  begin(t,0);
  return t;
}
const duel=make(2,'holdem');
assert.equal(duel.next,0);
assert(!act(duel,duel.players[0],'check',null,1));
assert(act(duel,duel.players[0],'call',null,1));
assert.equal(duel.next,1);
assert(act(duel,duel.players[1],'check',null,2));
assert.equal(duel.next,1);
assert.equal(duel.street,'Flop');
duel.board=royal;duel.pot=20;duel.street='River';
for(const p of duel.players){p.cards=[13+p.seat,17+p.seat];p.stack=90}
expire(duel,1000);
assert.deepEqual(duel.players.map(p=>p.payout),[9,10]);
begin(duel,1000);assert.equal(duel.dealer,1);
expire(duel,1045);
assert.equal(duel.street,'Uncontested');
assert.equal(duel.pot,2);
assert.equal(duel.players[1].stack,99);
assert(!view(duel,1,1045).players[0].cards);
const plo=make(2,'omaha');
assert.equal(view(plo,0,0).limits.max,6);
assert(!act(plo,plo.players[0],'raise',7,1));
assert(act(plo,plo.players[0],'raise',6,1));
assert.equal(view(plo,1,0).limits.max,18);
assert(act(plo,plo.players[1],'call',null,1));
assert.equal(view(plo,1,0).limits.max,12);
for(const variant of ['holdem','omaha'])for(let n=2;n<=6;n++)for(let i=0;i<100;i++){
  const t=make(n,variant);
  let seed=1+i*1723;
  while(t.phase==='bet'){
    const p=t.players[t.next],limits=view(t,t.next,1).limits;
    assert.equal(view(t,t.next,1).players.filter(x=>x.cards).length,1);
    const v=(seed=seed*16807%2147483647)%7;
    const move=v===0?'fold':v<3&&limits.canRaise?'raise':limits.call?'call':'check';
    assert(act(t,p,move,v===1?limits.min:limits.max,2));
    assert(t.turn<300);
  }
  assert.equal(t.players.reduce((sum,p)=>sum+p.stack+p.payout,0)+t.cut,100*n);
  assert(t.players.every(p=>p.stack>=0&&!(p.winner&&p.folded)));
  const cards=t.players.flatMap(p=>p.cards).concat(t.board);
  assert.equal(new Set(cards).size,cards.length);
  assert(t.board.length===5||t.players.filter(p=>!p.folded).length===1);
}
console.log('PASS 2,598,960 poker ranks, Omaha restrictions, timed checks/folds, ties, limits and 1,000 simulated hands');
