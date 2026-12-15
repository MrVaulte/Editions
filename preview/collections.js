'use strict';
// A single verified token illustrates each collection. Prices are never inferred from rarity.
const collectionBySlug = new Map(collections.map(x=>[x.slug,x]));
const clean = v=>String(v).toLowerCase().replace(/[^a-z0-9]/g,'');
const esc = v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const tokenUrl = (x,n=x.sample.serial)=>'https://t.me/nft/'+x.slug+'-'+n;
const tokenArt = x=>'https://nft.fragment.com/gift/'+x.slug+'-'+x.sample.serial+'.webp';
const modelArt = (x,name,size=128)=>'https://api.changes.tg/model/'+x.id+'/'+encodeURIComponent(name)+'.png?size='+size;
const attrLink='<a href="https://t.me/GiftChanges" target="_blank" rel="noopener noreferrer">@GiftChanges</a>';
const collectionSort=['Featured','Newest','A – Z','Most models'];
let demo=false, modelQuery='';
const modelName = m=>m[0].replace(/-\d+$/,'');
const rarity = m=>m[2]?esc(m[2]):m[1]>0?m[1]+'%':'';
const matchesCollection=(x,q)=>[x.title,x.sample.model,x.sample.backdrop,x.sample.symbol].some(v=>clean(v).includes(q));
const collectionHeart=x=>button('favorite',(saved.has(x.slug)?'Unsave ':'Save ')+esc(x.title),'heart','heart',
  `data-slug="${x.slug}" aria-pressed="${saved.has(x.slug)}"`);
const animatedTokens=new Set(["durovscap-2766", "electricskull-3441", "jellybunny-88380", "lootbag-13236", "lovepotion-5682", "nekohelmet-601", "plushpepe-751", "preciouspeach-1744", "starnotepad-9684", "swisswatch-12422", "tamagadget-75893", "tophat-21232"]);
function nftImage(x,mode='lazy'){
  const key=x.slug+'-'+x.sample.serial;
  const motion=animatedTokens.has(key)?`<gift-motion data-key="${key}" aria-hidden="true"></gift-motion>`:'';
  return `<img loading="${mode}" decoding="async" referrerpolicy="no-referrer" src="${tokenArt(x)}" alt="${esc(x.title)} #${x.sample.serial}" data-fallback="${x.slug}">${motion}`;
}
function credits(){
  return `<footer>Collection data by ${attrLink} · Artwork via <a href="https://fragment.com/gifts" rel="noopener noreferrer" target="_blank">Fragment</a>
    <br>Catalog snapshot · 15 Dec 2026<br><button class="revisit" data-act="tour">Replay guide</button></footer>`;
}
function catalogGrid(){
  const q=clean(query);
  const items=collections.filter(x=>(!viewSaved || saved.has(x.slug)) &&
    (!q || matchesCollection(x,q) || x.models.some(m=>clean(m[0]).includes(q))));
  if(sort===0 && saved.size)items.sort((a,b)=>Number(saved.has(b.slug))-Number(saved.has(a.slug)));
  if(sort===1)items.sort((a,b)=>b.since-a.since);
  if(sort===2)items.sort((a,b)=>a.title.localeCompare(b.title,'en'));
  if(sort===3)items.sort((a,b)=>b.models.length-a.models.length);
  const grid=app.querySelector('#grid');
  app.querySelector('#collectionCount').textContent=items.length;
  grid.innerHTML=items.map((x,i)=>{
    const hit=q&&!matchesCollection(x,q)?x.models.find(m=>clean(m[0]).includes(q)):null;
    return `<article>
      <button class="card" data-act="collection" data-slug="${x.slug}">
        <span class="art nft">${nftImage(x,i<4?'eager':'lazy')}<span class="serial">#${x.sample.serial}</span></span>
        <strong>${esc(x.title)}</strong>
        <span class="caption">${hit?'Model · '+esc(modelName(hit)):x.models.length+' models'}</span>
      </button>${collectionHeart(x)}
    </article>`}).join('') || `<div class="empty"><h2>${q?'No matching collections':'No saved collections yet'}</h2>
      <p>${q?'Try a different gift or model name.':'Tap a heart to save a collection.'}</p>
      <button data-act="reset" class="secondary">Show all collections</button></div>`;
}
function modelTiles(x){
  const q=clean(modelQuery);
  const rows=x.models.map((m,i)=>({m,i})).filter(({m})=>!q || clean(m[0]).includes(q));
  document.querySelector('#modelTotal').textContent=rows.length;
  document.querySelector('#models').innerHTML=rows.map(({m,i})=>`
    <button class="model" data-act="model" data-index="${i}">
      <span class="modelArt"><img loading="lazy" decoding="async" referrerpolicy="no-referrer"
        src="${esc(modelArt(x,m[0]))}" alt=""></span>
      <strong>${esc(modelName(m))}</strong><small>${rarity(m)}</small>
    </button>`).join('') || '<p class="emptyModels">No models found. Try a different name.</p>';
}
function paintCollection(x){
  const t=x.sample;
  const search=clean(query);
  modelQuery=search && !matchesCollection(x,search) && x.models.some(m=>clean(m[0]).includes(search))?query:'';
  app.innerHTML=`
    <header class="detailhead">${button('back','Back to collections','back')}${logo}<span class="badge">Gift</span></header>
    <section class="detail real">
      <div class="art nft">${nftImage(x,'eager')}${collectionHeart(x)}</div>
      <div class="name"><h1 tabindex="-1">${esc(x.title)}</h1><span>#${t.serial}</span></div>
      <dl>${['Model','Backdrop','Symbol'].map(k=>`<div><dt>${k}</dt><dd>${esc(t[k.toLowerCase()])}
        <small>${esc(x.rarity?.[k.toLowerCase()]||'')}</small></dd></div>`).join('')}</dl>
      <div class="tokenActions"><a class="openToken" data-tg href="${tokenUrl(x)}" target="_blank" rel="noopener noreferrer">Open #${t.serial} in Telegram</a>
      <button class="bubble" data-act="open" aria-label="Open Concierge">${icon('spark',26)}</button></div>
      <details class="lookup"><summary>Find another number</summary>
        <form id="serialLookup"><input type="text" inputmode="numeric" pattern="[1-9][0-9]{0,8}" required maxlength="9" aria-label="Gift number" placeholder="Gift number">
        <button type="submit">Open in Telegram</button></form>
        <p class="note">Telegram shows the gift if this number exists.</p>
      </details>
      <div class="modelTitle"><h2>Models</h2><span id="modelTotal" class="badge"></span></div>
      <input type="search" class="modelSearch" aria-label="Search models" placeholder="Search models">
      <div id="models"></div>
      ${credits()}
    </section>`;
  const searchField=app.querySelector('.modelSearch');
  searchField.value=modelQuery;
  searchField.oninput=()=>{modelQuery=searchField.value;modelTiles(x)};
  modelTiles(x);
  app.querySelector('#serialLookup').onsubmit=e=>{
    e.preventDefault();
    const num=e.target.querySelector('input').value;
    if(/^[1-9][0-9]{0,8}$/.test(num)) openGift(tokenUrl(x,num));
  };
}
function openGift(url){
  if(telegram?.isVersionAtLeast?.('6.1') && telegram.openTelegramLink) telegram.openTelegramLink(url);
  else window.open(url,'_blank','noopener,noreferrer');
}
function modelPreview(x,index){
  const m=x.models[index];
  if(!m)return;
  sheet.innerHTML=`<div class="grip"></div><header>
    <h2 id="sheetTitle">${esc(modelName(m))}</h2>${button('closeModel','Close preview','close')}</header>
    <div class="body modelPreview"><div class="modelArt">
      <img referrerpolicy="no-referrer" alt="${esc(modelName(m))}" src="${esc(modelArt(x,m[0],512))}"></div>
      <div class="total">${esc(x.title)}<strong>${rarity(m)}</strong></div>
      <p class="note">Model artwork via ${attrLink}</p></div>`;
  sheet.dataset.model='true';
  sheet.showModal();fitKeyboard();
}
function catalogConcierge(){
  const x=current, t=x.sample;
  const similar=collections.filter(v=>v!==x && (v.sample.backdrop===t.backdrop || v.sample.symbol===t.symbol));
  const others=similar.length ? similar : collections.filter(v=>v!==x && v.models.some(m=>x.models.some(n=>m[0]===n[0])));
  const options=others.slice(0,6).map(v=>{
    const why=v.sample.backdrop===t.backdrop?t.backdrop+' backdrop':
      v.sample.symbol===t.symbol?t.symbol+' symbol':
      modelName(v.models.find(m=>x.models.some(n=>m[0]===n[0])))+' model in both collections';
    return `<button class="option" data-act="related" data-slug="${v.slug}"><span class="thumb">${nftImage(v,'eager')}</span>
      <span>${esc(v.title)}<small>${esc(why)}</small></span></button>`;
  }).join('');
  return `<div class="context"><div class="thumb">${nftImage(x,'eager')}</div><div><strong>${esc(x.title)} #${t.serial}</strong>
    <small>${esc(t.model)} · ${esc(t.backdrop)}</small></div></div>
    <h2>${options?'Matching collections':'Explore this collection'}</h2>
    <p>${options?'Based on shared traits in the catalog.':'No other featured gifts share these traits.'} Prices and availability are unverified.</p>
    ${options}${primary('browseModels','Explore '+x.models.length+' models')}`;
}
document.addEventListener('error',e=>{
  const img=e.target;
  if(!(img instanceof HTMLImageElement))return;
  const x=collectionBySlug.get(img.dataset.fallback);
  if(x){
    delete img.dataset.fallback;
    img.classList.add('fallbackArt');
    img.src=modelArt(x,x.sample.model,256);
  }else if(img.closest('.modelArt,.nft,.thumb')){
    const note=document.createElement('span');
    note.className='noImage';note.textContent='Preview unavailable';img.replaceWith(note);
  }
},true);
