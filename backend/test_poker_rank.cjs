// Run from the repository root with node backend/test_poker_rank.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const worker=fs.readFileSync(process.argv[2]||'preview/_worker.js','utf8');
const src=worker.slice(worker.indexOf('const handNames='),worker.indexOf('let pokerSetup;'));
const {pokerRank,finishDraw}=vm.runInThisContext('(()=>{'+src+';return {pokerRank,finishDraw}})()');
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
const players=[wheel,wheel.map(i=>i+26)].map(cards=>({cards,wins:0,done:false}));
const t={phase:'draw',deadline:30,players,pot:200,cut:10};
finishDraw(t,29);assert.equal(t.phase,'draw');
finishDraw(t,30);assert.equal(t.phase,'result');
finishDraw(t,31);assert(players.every(p=>p.winner&&p.wins===1&&p.payout===95));
console.log('PASS all 2,598,960 hands, tiebreakers, tied winners and draw timeout');
