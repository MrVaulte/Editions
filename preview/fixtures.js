// Local demo data only. Prices are integer hundredths of TON.
// Model, collection, artwork, backdrop, symbol, palette, serials, listing prices.
const designs = [
  ['Blue Regent','Royal Crown','crown','Cobalt','Star',['659bff','142967'],[1284,3186,5120],[1250,1250,1250]],
  ['Cherry Pop','Twin Cherries','cherries','Rosé','Heart',['ff9eae','932044'],[724,2042,4495],[480,480,480]],
  ['Jade Wing','Silk Moth','butterfly','Lagoon','Petal',['6eecd2','095454'],[3056,1072,6219],[720,720,720]],
  ['Love Spell','Magic Elixir','perfume','Amethyst','Petal',['d9a8ff','562696'],[918,2543,3415],[860,860,860]],
  ['Orbit','Tiny Planet','planet','Twilight','Star',['a8bcff','40377c'],[204,889,1008],[560,560,560]],
  ['Solstice','Pocket Sun','sun','Apricot','Heart',['ffcd77','b2461e'],[1743,524,874],[630,630,630]]
];
const listings = designs.flatMap(([model,collection,art,backdrop,symbol,colors,serials,prices],index) =>
  serials.map((serial,n) => ({
    model, collection, art, backdrop, symbol, colors, serial,
    seller: [null,'demo.aurora','demo.luna','demo.nova'][(index+n)%4],
    price: prices[n], available: true, order: n*designs.length+index
  }))
).sort((a,b)=>a.order-b.order);
const rules = {
  split:'3 of this model + 2 of another',
  symbol:'5 with the same symbol',
  backdrop:'5 with the same backdrop'
};

function propose(anchor, rule, catalog) {
  const available = catalog.filter(x=>x.available && Number.isInteger(x.price));
  const floors = new Map();
  for (const x of available) floors.set(x.model, Math.min(floors.get(x.model) ?? Infinity,x.price));
  const pool = available.filter(x=>x.price===floors.get(x.model))
    .sort((a,b)=>Number(b.serial===anchor.serial)-Number(a.serial===anchor.serial) || a.price-b.price);
  const own = pool.filter(x=>x.model===anchor.model);
  let items, missing;
  if (rule==='split') {
    const partners = pool.filter(x=>x.model!==anchor.model && x.symbol===anchor.symbol);
    const pairs = [...new Set(partners.map(x=>x.model))].map(m=>partners.filter(x=>x.model===m).slice(0,2));
    const pair = pairs.sort((a,b)=>b.length-a.length)[0] || [];
    items = own.slice(0,3).concat(pair);
    missing = [own.length<3 && (3-own.length)+' × '+anchor.model,
      pair.length<2 && (2-pair.length)+' × a second model with the '+anchor.symbol+' symbol'].filter(Boolean).join(', ');
  } else {
    items = pool.filter(x=>x[rule]===anchor[rule]).slice(0,5);
    missing = items.length<5 ? (5-items.length)+' more with the '+anchor[rule]+' '+rule : '';
  }
  return {items:items.map(x=>({...x})),missing,total:items.reduce((sum,x)=>sum+x.price,0)};
}
