import { studentId } from '../account.js';
// ================= IndexedDB layer =================
let db;
function openDB(){
  return new Promise((resolve,reject)=>{
    const req = indexedDB.open('HerClosetDB' + ':' + studentId, 1);
    req.onupgradeneeded = (e)=>{
      const d = e.target.result;
      if(!d.objectStoreNames.contains('items')){
        const s = d.createObjectStore('items', {keyPath:'id', autoIncrement:true});
        s.createIndex('category','category',{unique:false});
      }
      if(!d.objectStoreNames.contains('outfits')){
        d.createObjectStore('outfits', {keyPath:'id', autoIncrement:true});
      }
    };
    req.onsuccess = (e)=>{ db=e.target.result; resolve(db); };
    req.onerror = (e)=>reject(e);
  });
}
function tx(store, mode){ return db.transaction(store, mode).objectStore(store); }
function addItem(item){ return new Promise((res,rej)=>{ const r=tx('items','readwrite').add(item); r.onsuccess=()=>res(r.result); r.onerror=rej; }); }
function putItem(item){ return new Promise((res,rej)=>{ const r=tx('items','readwrite').put(item); r.onsuccess=()=>res(); r.onerror=rej; }); }
function deleteItem(id){ return new Promise((res,rej)=>{ const r=tx('items','readwrite').delete(id); r.onsuccess=()=>res(); r.onerror=rej; }); }
function getAllItems(){ return new Promise((res,rej)=>{ const r=tx('items','readonly').getAll(); r.onsuccess=()=>res(r.result); r.onerror=rej; }); }
function addOutfit(o){ return new Promise((res,rej)=>{ const r=tx('outfits','readwrite').add(o); r.onsuccess=()=>res(r.result); r.onerror=rej; }); }
function getAllOutfits(){ return new Promise((res,rej)=>{ const r=tx('outfits','readonly').getAll(); r.onsuccess=()=>res(r.result); r.onerror=rej; }); }

// ================= image helper: resize + dataURL =================
function fileToResizedDataURL(file, maxDim=700, quality=0.82){
  return new Promise((resolve,reject)=>{
    const img = new Image();
    const reader = new FileReader();
    reader.onload = ()=>{ img.src = reader.result; };
    reader.onerror = reject;
    img.onload = ()=>{
      let {width,height} = img;
      if(width > height && width > maxDim){ height = height*(maxDim/width); width = maxDim; }
      else if(height > maxDim){ width = width*(maxDim/height); height = maxDim; }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img,0,0,width,height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ================= main tab switching =================
const mainTabs = document.querySelectorAll('.maintab');
mainTabs.forEach(t=>t.addEventListener('click', ()=>{
  mainTabs.forEach(b=>b.classList.remove('active'));
  t.classList.add('active');
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.getElementById('view-'+t.dataset.view).classList.add('active');
  if(t.dataset.view === 'curate') renderCuratePickers();
  if(t.dataset.view === 'favorites') renderFavorites();
}));
mainTabs[0].classList.add('active');
document.getElementById('view-closet').classList.add('active');

// ================= add items =================
const fileInput = document.getElementById('fileInput');
const addPreview = document.getElementById('addPreview');
let pendingFiles = [];
fileInput.addEventListener('change', async ()=>{
  pendingFiles = Array.from(fileInput.files).filter(f=>f.type.startsWith('image/') && f.size <= 8*1024*1024);
    if(pendingFiles.length!==fileInput.files.length) alert('Only images smaller than 8 MB are supported.');
  addPreview.innerHTML = '';
  for(const f of pendingFiles){
    const url = URL.createObjectURL(f);
    const img = document.createElement('img'); img.src = url;
    addPreview.appendChild(img);
  }
});
document.getElementById('addBtn').addEventListener('click', async ()=>{
  if(pendingFiles.length === 0){ document.getElementById('addMsg').textContent = 'Choose a photo first'; return; }
  const cat = document.getElementById('catSelect').value;
  for(const f of pendingFiles){
    const dataUrl = await fileToResizedDataURL(f);
    await addItem({ category:cat, image:dataUrl, favorite:false, wearCount:0, lastWorn:null, dateAdded:new Date().toISOString() });
  }
  pendingFiles = []; fileInput.value=''; addPreview.innerHTML='';
  document.getElementById('addMsg').textContent = 'Added ✓';
  setTimeout(()=>document.getElementById('addMsg').textContent='', 1800);
  await refreshAll();
});

// ================= closet grid =================
let currentFilter = 'All';
document.querySelectorAll('.chip').forEach(c=>c.addEventListener('click', ()=>{
  document.querySelectorAll('.chip').forEach(x=>x.classList.remove('active'));
  c.classList.add('active');
  currentFilter = c.dataset.cat;
  renderClosetGrid();
}));

function catColor(cat){ return cat==='Tops'?getCSS('--tops'):cat==='Bottoms'?getCSS('--bottoms'):getCSS('--shoes'); }
function getCSS(v){ return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }

let allItems = [];
async function refreshAll(){
  allItems = await getAllItems();
  document.getElementById('countBadge').textContent = `${allItems.length} item${allItems.length===1?'':'s'}`;
  renderClosetGrid();
  renderRediscover();
}

function polaroidCard(item){
  const el = document.createElement('div');
  el.className = 'polaroid';
  el.innerHTML = `
    <span class="cat-dot" style="background:${catColor(item.category)}"></span>
    <span class="fav-star">${item.favorite ? '⭐' : '☆'}</span>
    <img src="${item.image}">
    <div class="meta">${item.wearCount||0}× worn</div>
  `;
  el.querySelector('.fav-star').addEventListener('click', async (e)=>{
    e.stopPropagation();
    item.favorite = !item.favorite;
    await putItem(item);
    await refreshAll();
  });
  el.addEventListener('click', async ()=>{
    if(confirm('Remove this item from the closet?')){
      await deleteItem(item.id);
      await refreshAll();
    }
  });
  return el;
}

function renderClosetGrid(){
  const grid = document.getElementById('closetGrid');
  grid.innerHTML = '';
  const items = currentFilter==='All' ? allItems : allItems.filter(i=>i.category===currentFilter);
  if(items.length===0){ grid.innerHTML = '<div class="empty-msg">No items here yet — add some photos above.</div>'; return; }
  items.forEach(it=>grid.appendChild(polaroidCard(it)));
}

function renderRediscover(){
  const strip = document.getElementById('rediscoverStrip');
  strip.innerHTML = '';
  const sorted = [...allItems].sort((a,b)=>{
    const da = a.lastWorn ? new Date(a.lastWorn).getTime() : 0;
    const db_ = b.lastWorn ? new Date(b.lastWorn).getTime() : 0;
    return da - db_;
  }).slice(0,8);
  if(sorted.length===0){ strip.innerHTML = '<span class="empty-msg">Add items to see this.</span>'; return; }
  sorted.forEach(it=>{
    const img = document.createElement('img');
    img.src = it.image; img.title = it.category;
    strip.appendChild(img);
  });
}

// ================= weighted pick =================
function weightedPick(items){
  if(items.length===0) return null;
  const now = Date.now();
  const weighted = items.map(it=>{
    const daysSince = it.lastWorn ? (now - new Date(it.lastWorn).getTime())/86400000 : 9999;
    return { item: it, weight: daysSince + 1 };
  });
  const total = weighted.reduce((s,w)=>s+w.weight,0);
  let r = Math.random()*total;
  for(const w of weighted){ r -= w.weight; if(r<=0) return w.item; }
  return weighted[weighted.length-1].item;
}

// ================= Get Dressed =================
let currentOutfit = { top:null, bottom:null, shoes:null };
function outfitSlotHTML(item, label){
  if(!item) return `<div class="outfit-slot empty">No ${label.toLowerCase()} yet</div>`;
  return `<div class="outfit-slot"><img src="${item.image}"><div class="slot-label">${label}</div></div>`;
}
function renderOutfit(){
  const row = document.getElementById('outfitRow');
  row.innerHTML = outfitSlotHTML(currentOutfit.top,'Top') + outfitSlotHTML(currentOutfit.bottom,'Bottom') + outfitSlotHTML(currentOutfit.shoes,'Shoes');
  const ready = currentOutfit.top && currentOutfit.bottom && currentOutfit.shoes;
  document.getElementById('dressActions').style.display = ready ? 'flex' : 'none';
}
function rollOutfit(){
  currentOutfit.top = weightedPick(allItems.filter(i=>i.category==='Tops'));
  currentOutfit.bottom = weightedPick(allItems.filter(i=>i.category==='Bottoms'));
  currentOutfit.shoes = weightedPick(allItems.filter(i=>i.category==='Shoes'));
  renderOutfit();
  const msg = document.getElementById('dressMsg');
  if(!currentOutfit.top || !currentOutfit.bottom || !currentOutfit.shoes){
    msg.textContent = 'Add at least one top, one bottom, and one pair of shoes to get a full outfit.';
  } else { msg.textContent = ''; }
}
document.getElementById('surpriseBtn').addEventListener('click', rollOutfit);
document.getElementById('shuffleBtn').addEventListener('click', rollOutfit);
document.getElementById('wearBtn').addEventListener('click', async ()=>{ await markOutfitWorn(currentOutfit); });
document.getElementById('favOutfitBtn').addEventListener('click', async ()=>{ await saveOutfitFavorite(currentOutfit); document.getElementById('dressMsg').textContent='Saved to favorites ✓'; });

async function markOutfitWorn(outfit){
  const now = new Date().toISOString();
  for(const key of ['top','bottom','shoes']){
    const it = outfit[key];
    if(it){ it.wearCount = (it.wearCount||0)+1; it.lastWorn = now; await putItem(it); }
  }
  await refreshAll();
  document.getElementById('dressMsg').textContent = 'Logged — enjoy! 🎉';
}
async function saveOutfitFavorite(outfit){
  await addOutfit({ itemIds:[outfit.top.id, outfit.bottom.id, outfit.shoes.id], dateCreated:new Date().toISOString() });
}

// ================= Curate =================
let curateSel = { top:null, bottom:null, shoes:null };
function renderCuratePickers(){
  const build = (containerId, cat, key)=>{
    const c = document.getElementById(containerId);
    c.innerHTML = '';
    allItems.filter(i=>i.category===cat).forEach(it=>{
      const img = document.createElement('img');
      img.src = it.image; img.className = 'curate-item';
      if(curateSel[key] && curateSel[key].id===it.id) img.classList.add('selected');
      img.addEventListener('click', ()=>{ curateSel[key]=it; renderCuratePickers(); renderCurateOutfit(); });
      c.appendChild(img);
    });
  };
  build('curateTops','Tops','top');
  build('curateBottoms','Bottoms','bottom');
  build('curateShoes','Shoes','shoes');
}
function renderCurateOutfit(){
  const row = document.getElementById('curateOutfitRow');
  row.innerHTML = outfitSlotHTML(curateSel.top,'Top') + outfitSlotHTML(curateSel.bottom,'Bottom') + outfitSlotHTML(curateSel.shoes,'Shoes');
  const ready = curateSel.top && curateSel.bottom && curateSel.shoes;
  document.getElementById('curateActions').style.display = ready ? 'flex' : 'none';
}
document.getElementById('curateWearBtn').addEventListener('click', async ()=>{
  await markOutfitWorn(curateSel);
  document.getElementById('curateMsg').textContent = 'Logged — enjoy! 🎉';
});
document.getElementById('curateFavBtn').addEventListener('click', async ()=>{
  await saveOutfitFavorite(curateSel);
  document.getElementById('curateMsg').textContent = 'Saved to favorites ✓';
});

// ================= Favorites =================
async function renderFavorites(){
  const favItems = allItems.filter(i=>i.favorite);
  const grid = document.getElementById('favItemsGrid');
  grid.innerHTML = favItems.length ? '' : '<div class="empty-msg">No favorite pieces marked yet — tap the star on any item.</div>';
  favItems.forEach(it=>grid.appendChild(polaroidCard(it)));

  const outfits = await getAllOutfits();
  const list = document.getElementById('favOutfitsList');
  list.innerHTML = '';
  if(outfits.length===0){ list.innerHTML = '<div class="empty-msg">No saved outfits yet.</div>'; return; }
  outfits.forEach(o=>{
    const items = o.itemIds.map(id=>allItems.find(i=>i.id===id)).filter(Boolean);
    const row = document.createElement('div');
    row.className = 'outfit-row';
    row.style.justifyContent = 'flex-start';
    row.innerHTML = items.map(it=>`<img src="${it.image}" style="width:80px;height:80px;object-fit:cover;border-radius:10px;border:2px solid var(--border);">`).join('');
    list.appendChild(row);
  });
}

// ================= Export / Import =================
document.getElementById('exportBtn').addEventListener('click', async ()=>{
  const items = await getAllItems();
  const outfits = await getAllOutfits();
  const bundle = { exportedAt: new Date().toISOString(), items, outfits };
  const blob = new Blob([JSON.stringify(bundle)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `her-closet-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  document.getElementById('ioMsg').textContent = 'Backup downloaded ✓';
  setTimeout(()=>document.getElementById('ioMsg').textContent='', 2500);
});
document.getElementById('importInput').addEventListener('change', async (e)=>{
  const file = e.target.files[0];
  if(!file) return;
  if(file.size>20*1024*1024){ document.getElementById('ioMsg').textContent='Backup too large'; return; }
   const text = await file.text();
  try{
    const bundle = JSON.parse(text);
    if(!Array.isArray(bundle.items)||bundle.items.length>500 || !Array.isArray(bundle.outfits||[]) || bundle.outfits.length>1000)throw Error('invalid backup');
     const remap = new Map();
     for(const it of bundle.items){
       if(!['Tops','Bottoms','Shoes'].includes(it.category)||typeof it.image!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(it.image)||it.image.length>3000000)throw Error('invalid image');
       const newId=await addItem({category:it.category,image:it.image,favorite:it.favorite===true,wearCount:Number.isSafeInteger(it.wearCount)&&it.wearCount>=0?it.wearCount:0,lastWorn:typeof it.lastWorn==='string'?it.lastWorn:null,dateAdded:typeof it.dateAdded==='string'?it.dateAdded:new Date().toISOString()});
       if(Number.isSafeInteger(it.id))remap.set(it.id,newId);
     }
    for(const o of (bundle.outfits||[])){ if(!Array.isArray(o.itemIds)||o.itemIds.length!==3||!o.itemIds.every(Number.isSafeInteger))throw Error('invalid outfit'); const mapped=o.itemIds.map(id=>remap.get(id));if(mapped.every(Number.isSafeInteger)) await addOutfit({itemIds:mapped,dateCreated:typeof o.dateCreated==='string'?o.dateCreated:new Date().toISOString()}); }
    document.getElementById('ioMsg').textContent = `Restored ${bundle.items.length} items ✓`;
    await refreshAll();
  }catch(err){
    document.getElementById('ioMsg').textContent = 'Could not read that backup file.';
  }
  e.target.value = '';
});

// ================= init =================
(async ()=>{
  await openDB();
  await refreshAll();
})();
