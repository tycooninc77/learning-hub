import { mountEnrichment } from './enrichment.js';
import { mountArtisticStudio } from './artistic.js';
import { renderRecords, activityLabel, assignmentLabel } from "../records.js";
import { studentId, watchRecords, saveActivity } from '../account.js';
// ---------- browser-local storage; no Claude-specific runtime ----------
const STORE_PREFIX = `learning-studio-v1:${studentId}:`;
async function storeGet(key){
  try { const raw=localStorage.getItem(STORE_PREFIX+key); return raw===null?null:JSON.parse(raw); }
  catch(e){ console.warn('Local storage could not be read',e); return null; }
}
async function storeSet(key,value){
  try { localStorage.setItem(STORE_PREFIX+key,JSON.stringify(value)); return true; }
  catch(e){ console.error('Local storage could not be written',e); alert('Could not save. Check browser storage settings or available space.'); return false; }
}
function exportLearningProgress(){
  const keys=['fluency-log','science-journal','la-draft'];
  const values={};for(const key of keys){const raw=localStorage.getItem(STORE_PREFIX+key);if(raw!==null)values[key]=JSON.parse(raw);}
  const bundle={type:'learning-studio-backup',version:1,exportedAt:new Date().toISOString(),values};
  const url=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='learning-studio-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function importLearningProgress(file){
  if(!file||file.size>1024*1024)throw Error('Backup must be smaller than 1 MB');
  const data=JSON.parse(await file.text());
  if(data.type!=='learning-studio-backup'||data.version!==1||!data.values||typeof data.values!=='object')throw Error('Not a recognized Studio backup');
  const v=data.values;
  if(v['fluency-log']!==undefined){if(!v['fluency-log']||typeof v['fluency-log']!=='object'||Array.isArray(v['fluency-log']))throw Error('Invalid progress');for(const [date,tier] of Object.entries(v['fluency-log']))if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['bronze','silver','gold'].includes(tier))throw Error('Invalid progress entry');}
  for(const k of ['science-journal','la-draft'])if(v[k]!==undefined&&(typeof v[k]!=='string'||v[k].length>200000))throw Error('Invalid journal text');
  for(const k of ['fluency-log','science-journal','la-draft'])if(Object.prototype.hasOwnProperty.call(v,k))await storeSet(k,v[k]);
  location.reload();
}
document.getElementById('exportProgress').addEventListener('click',exportLearningProgress);
document.getElementById('importProgress').addEventListener('change',async e=>{
  try{await importLearningProgress(e.target.files[0]);}
  catch(err){document.getElementById('backupStatus').textContent=err.message;}
  finally{e.target.value='';}
});
// ---------- tab switching ----------
const tabBtns = document.querySelectorAll('.tab-btn');
const pageFrame = document.getElementById('pageFrame');
const softs  = { fluency:'#FFE4DB', fractions:'#FFE4DB', robux:'#FCEFD0', science:'#DAF3EE', la:'#F8DCF0' };
tabBtns.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    tabBtns.forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
    const id = btn.dataset.tab;
    document.getElementById('panel-'+id).classList.add('active');
    pageFrame.style.setProperty('--tab-color', btn.style.getPropertyValue('--tab-color'));
    document.querySelector('.big-question') && null;
  });
});
tabBtns[0].classList.add('active');
document.getElementById('panel-fluency').classList.add('active');

// ================= FLUENCY =================
let round = { active:false, mode:'facts', qIndex:0, total:15, mistakesThisQ:0, mistakesTotal:0, startTime:0, timerHandle:null, fam:7, a:0,b:0,op:'x', answer:0 };
const problemText = document.getElementById('problemText');
const answerInput = document.getElementById('answerInput');
const fracAnswer = document.getElementById('fracAnswer');
const fracNumInput = document.getElementById('fracNumInput');
const fracDenInput = document.getElementById('fracDenInput');
const modeHint = document.getElementById('modeHint');
const feedback = document.getElementById('feedback');
const timerDisplay = document.getElementById('timerDisplay');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');

function randInt(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }

function fracHTML(n,d){
  return `<span class="frac-box"><span class="fnum">${n}</span><span class="fline"></span><span class="fden">${d}</span></span>`;
}

function nextProblem(){
  if(round.mode === 'fractions'){
    let b = randInt(2,9), a = randInt(1,b-1);
    while(gcd(a,b) !== 1){ a = randInt(1,b-1); }
    const k = randInt(2,6);
    round.rawNum = a*k; round.rawDen = b*k;
    round.answerFrac = [a,b];
    problemText.innerHTML = `${fracHTML(round.rawNum, round.rawDen)}<span style="font-size:0.6em;"> → ?</span>`;
    fracNumInput.value = ''; fracDenInput.value = '';
    fracNumInput.focus();
  } else {
    round.op = Math.random() < 0.5 ? 'x' : 'div';
    const fam = round.fam;
    const other = randInt(2,12);
    if(round.op === 'x'){
      round.a = fam; round.b = other; round.answer = fam*other;
      problemText.textContent = `${fam} × ${other}`;
    } else {
      const product = fam*other;
      round.a = product; round.b = fam; round.answer = other;
      problemText.textContent = `${product} ÷ ${fam}`;
    }
    answerInput.value = '';
    answerInput.focus();
  }
  round.mistakesThisQ = 0;
}

function setModeUI(mode){
  if(mode === 'fractions'){
    answerInput.style.display = 'none';
    fracAnswer.style.display = 'flex';
    modeHint.style.display = 'block';
  } else {
    answerInput.style.display = 'inline-block';
    fracAnswer.style.display = 'none';
    modeHint.style.display = 'none';
  }
}

function fmtTime(ms){
  const s = Math.floor(ms/1000);
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}

function tickTimer(){
  const elapsed = Date.now() - round.startTime;
  timerDisplay.textContent = fmtTime(elapsed);
}

function beginRound(){
  const famVal = document.getElementById('famSelect').value;
  round.mode = famVal === 'frac' ? 'fractions' : 'facts';
  if(round.mode === 'facts') round.fam = parseInt(famVal,10);
  setModeUI(round.mode);
  round.active = true; round.qIndex = 0; round.mistakesTotal = 0;
  round.startTime = Date.now();
  answerInput.disabled = false;
  feedback.textContent = '';
  clearInterval(round.timerHandle);
  round.timerHandle = setInterval(tickTimer, 250);
  nextProblem();
  startBtn.style.display = 'none';
  stopBtn.style.display = 'inline-block';
}
startBtn.addEventListener('click', beginRound);

stopBtn.addEventListener('click', ()=>{
  round.active = false;
  clearInterval(round.timerHandle);
  problemText.textContent = 'Stopped — not saved.';
  feedback.textContent = 'Press Start for a fresh round when ready.';
  feedback.className = 'feedback';
  answerInput.disabled = true;
  answerInput.value = '';
  fracNumInput.value = ''; fracDenInput.value = '';
  timerDisplay.textContent = '0:00';
  stopBtn.style.display = 'none';
  startBtn.style.display = 'inline-block';
  startBtn.textContent = 'Start Round (15)';
});

function checkAnswer(isCorrect){
  if(isCorrect){
    feedback.textContent = 'Nice!'; feedback.className='feedback good';
    round.qIndex++;
    if(round.qIndex >= round.total){ finishRound(); }
    else { nextProblem(); }
  } else {
    round.mistakesThisQ++; round.mistakesTotal++;
    feedback.textContent = 'Try again'; feedback.className='feedback bad';
  }
}

answerInput.addEventListener('keydown', (e)=>{
  if(e.key !== 'Enter' || !round.active || round.mode !== 'facts') return;
  const val = parseInt(answerInput.value, 10);
  checkAnswer(val === round.answer);
  if(round.active) answerInput.value = '';
});

function checkFracAnswer(){
  if(!round.active || round.mode !== 'fractions') return;
  const n = parseInt(fracNumInput.value, 10);
  const d = parseInt(fracDenInput.value, 10);
  const correct = n === round.answerFrac[0] && d === round.answerFrac[1];
  checkAnswer(correct);
  if(round.active && !correct){ fracNumInput.value=''; fracDenInput.value=''; fracNumInput.focus(); }
}
fracNumInput.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') checkFracAnswer(); });
fracDenInput.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') checkFracAnswer(); });

async function finishRound(){
  round.active = false;
  clearInterval(round.timerHandle);
  const elapsedMs = Date.now() - round.startTime;
  const elapsedS = elapsedMs/1000;
  let tier = 'bronze';
  if(elapsedS <= 90 && round.mistakesTotal === 0) tier = 'gold';
  else if(elapsedS <= 180) tier = 'silver';
  problemText.textContent = `Done! ${fmtTime(elapsedMs)} — ${tier.toUpperCase()}`;
  answerInput.disabled = true;
  stopBtn.style.display = 'none';
  startBtn.style.display = 'inline-block';
  startBtn.textContent = 'Start Round (15)';

  const log = (await storeGet('fluency-log')) || {};
  const today = new Date().toISOString().slice(0,10);
  const existing = log[today];
  const rank = { bronze:1, silver:2, gold:3 };
  if(!existing || rank[tier] > rank[existing]) log[today] = tier;
  await storeSet('fluency-log', log);
  renderFluencyLog(log);
  recordProgress('Math', round.mode === 'fractions' ? 'Fraction reduction' : 'Fact family ×' + round.fam,
    round.mistakesTotal === 0 ? 'completed' : 'needs_practice');
}

function computeStreak(log){
  let streak = 0;
  let d = new Date();
  while(true){
    const key = d.toISOString().slice(0,10);
    if(log[key] === 'gold'){ streak++; d.setDate(d.getDate()-1); }
    else break;
  }
  return streak;
}

function renderFluencyLog(log){
  const strip = document.getElementById('logStrip');
  strip.innerHTML = '';
  const days = Object.keys(log).sort().slice(-7);
  const icon = { bronze:'🥉', silver:'🥈', gold:'🥇' };
  days.forEach(d=>{
    const el = document.createElement('div');
    el.className = 'log-day';
    el.textContent = `${d.slice(5)} ${icon[log[d]]}`;
    strip.appendChild(el);
  });
  const streak = computeStreak(log);
  document.getElementById('streakDisplay').textContent = `Streak: ${streak}`;
}

(async ()=>{
  const log = (await storeGet('fluency-log')) || {};
  renderFluencyLog(log);
})();

// ================= FRACTIONS =================
const PALETTE = ['#FF6B4A','#1FA98C','#C2489A','#E0A400','#5B6BD6'];
let selectedColor = PALETTE[0];
const paletteEl = document.getElementById('palette');
PALETTE.forEach((c,i)=>{
  const sw = document.createElement('div');
  sw.className = 'swatch'+(i===0?' selected':'');
  sw.style.background = c;
  sw.addEventListener('click', ()=>{
    document.querySelectorAll('.swatch').forEach(s=>s.classList.remove('selected'));
    sw.classList.add('selected');
    selectedColor = c;
  });
  paletteEl.appendChild(sw);
});
const eraser = document.createElement('div');
eraser.className='swatch';
eraser.style.background='#fff';
eraser.style.border='3px solid #ccc';
eraser.title='Eraser';
eraser.addEventListener('click', ()=>{
  document.querySelectorAll('.swatch').forEach(s=>s.classList.remove('selected'));
  selectedColor = null;
});
paletteEl.appendChild(eraser);

const GRID_N = 64;
const pixelGrid = document.getElementById('pixelGrid');
let isPainting = false;
document.addEventListener('pointerup', ()=> isPainting = false);
for(let i=0;i<GRID_N;i++){
  const cell = document.createElement('div');
  cell.className = 'pixel';
  cell.addEventListener('pointerdown', (e)=>{ isPainting = true; cell.setPointerCapture(e.pointerId); paint(cell); });
  cell.addEventListener('pointerenter', ()=>{ if(isPainting) paint(cell); });
  pixelGrid.appendChild(cell);
}
function paint(cell){
  cell.style.background = selectedColor || '#fff';
  updateFracStats();
}
document.getElementById('clearGrid').addEventListener('click', ()=>{
  document.querySelectorAll('.pixel').forEach(p=>p.style.background='#fff');
  updateFracStats();
});
function gcd(a,b){ return b===0 ? a : gcd(b,a%b); }
function updateFracStats(){
  const counts = {};
  document.querySelectorAll('.pixel').forEach(p=>{
    const bg = p.style.background;
    if(!bg || bg==='rgb(255, 255, 255)' || bg==='#fff' || bg==='') return;
    counts[bg] = (counts[bg]||0)+1;
  });
  const body = document.getElementById('statsBody');
  body.innerHTML = '';
  const total = GRID_N;
  const entries = Object.entries(counts);
  if(entries.length===0){
    body.innerHTML = '<p style="color:var(--ink-soft);font-weight:700;">Paint some squares to see the fractions.</p>';
    return;
  }
  entries.forEach(([color,count])=>{
    const g = gcd(count,total);
    const num = count/g, den = total/g;
    const pct = ((count/total)*100).toFixed(1);
    const dec = (count/total).toFixed(3);
    const row = document.createElement('div');
    row.className = 'frac-stat-row';
    row.innerHTML = `<span class="sw" style="background:${color}"></span> ${count}/${total} = ${num}/${den} = ${pct}% = ${dec}`;
    body.appendChild(row);
  });
}
updateFracStats();

// ================= ROBUX =================
const budgetInput = document.getElementById('budgetInput');
const itemChks = document.querySelectorAll('.itemChk');
function renderRobux(){
  const budget = parseFloat(budgetInput.value) || 0;
  let total = 0;
  let lines = [];
  itemChks.forEach(chk=>{
    if(chk.checked){
      let price = parseFloat(chk.dataset.price);
      const name = chk.dataset.name;
      if(chk.dataset.discount){
        const disc = parseFloat(chk.dataset.discount);
        const discounted = price*(1-disc);
        lines.push(`${name}: ${price} × ${(1-disc).toFixed(2)} = ${discounted.toFixed(0)}`);
        total += discounted;
      } else {
        lines.push(`${name}: ${price}`);
        total += price;
      }
    }
  });
  const remaining = budget - total;
  const totalsEl = document.getElementById('robuxTotals');
  totalsEl.innerHTML = lines.map(l=>`<div class="line"><span>${l}</span></div>`).join('')
    + `<div class="line" style="border-top:2px dashed #ccc;padding-top:8px;margin-top:8px;"><span>Total</span><span>${total.toFixed(0)}</span></div>`
    + `<div class="line"><span>Remaining</span><span>${remaining.toFixed(0)}</span></div>`
    + (remaining < 0 ? `<div class="warn">Over budget by ${Math.abs(remaining).toFixed(0)} — try a different combination.</div>` : '');
}
budgetInput.addEventListener('input', renderRobux);
itemChks.forEach(c=>c.addEventListener('change', renderRobux));
renderRobux();

// ================= SCIENCE ================
const MIX_COLORS = [
  {name:'Red', hex:'#E1483C'}, {name:'Yellow', hex:'#F4C430'}, {name:'Blue', hex:'#2E6FE0'}
];
const MIX_RESULTS = {
  'Red+Yellow':'#F0873C', 'Yellow+Red':'#F0873C',
  'Yellow+Blue':'#3FAE5C', 'Blue+Yellow':'#3FAE5C',
  'Red+Blue':'#7A4FB5', 'Blue+Red':'#7A4FB5',
  'Red+Red':'#E1483C', 'Yellow+Yellow':'#F4C430', 'Blue+Blue':'#2E6FE0'
};
let mixA = null, mixB = null;
function buildMixPicker(container, which){
  MIX_COLORS.forEach(c=>{
    const sw = document.createElement('div');
    sw.className='mix-swatch';
    sw.style.background = c.hex;
    sw.addEventListener('click', ()=>{
      container.querySelectorAll('.mix-swatch').forEach(s=>s.classList.remove('selected'));
      sw.classList.add('selected');
      if(which==='a') mixA = c.name; else mixB = c.name;
      updateMix();
    });
    container.appendChild(sw);
  });
}
buildMixPicker(document.getElementById('mixPickA'),'a');
buildMixPicker(document.getElementById('mixPickB'),'b');
function updateMix(){
  const label = document.getElementById('mixLabel');
  const result = document.getElementById('mixResult');
  if(mixA && mixB){
    const key = mixA+'+'+mixB;
    const hex = MIX_RESULTS[key] || '#999';
    result.style.background = hex;
    label.textContent = `${mixA} + ${mixB} ≈ this color. Now try it for real — does it match?`;
  }
}
(async ()=>{
  const saved = await storeGet('science-journal');
  if(saved) document.getElementById('scienceJournal').value = saved;
})();
document.getElementById('saveScience').addEventListener('click', async ()=>{
  if (!await storeSet('science-journal', document.getElementById('scienceJournal').value)) return;
  recordProgress('Science', 'Color Lab journal', 'completed');
  const msg = document.getElementById('scienceSaved');
  msg.textContent = 'Saved ✓';
  setTimeout(()=>msg.textContent='', 2000);
});

// ================= LA ================
const laText = document.getElementById('laText');
const wordCount = document.getElementById('wordCount');
function updateWordCount(){
  const words = laText.value.trim().split(/\s+/).filter(Boolean).length;
  wordCount.textContent = `${words} word${words===1?'':'s'}`;
}
laText.addEventListener('input', updateWordCount);
(async ()=>{
  const saved = await storeGet('la-draft');
  if(saved) laText.value = saved;
  updateWordCount();
})();
document.getElementById('saveLA').addEventListener('click', async ()=>{
  if (!await storeSet('la-draft', laText.value)) return;
  recordProgress('Language Arts', 'Story Studio draft', 'completed');
  const msg = document.getElementById('laSaved');
  msg.textContent = 'Saved ✓';
  setTimeout(()=>msg.textContent='', 2000);
});

document.getElementById('scienceJournal').addEventListener('input', event => storeSet('science-journal', event.target.value));

document.getElementById('laText').addEventListener('input', event => storeSet('la-draft', event.target.value));

const syncStatus = document.getElementById('syncStatus');
const outboxPrefix = STORE_PREFIX + 'pending:';
let flushing = false;
let flushAgain = false;

function recordProgress(subject, skill, result, responses) {
  const id = crypto.randomUUID();
  const activity = { subject, skill, result };
  if (responses) activity.responses = responses;
  try {
    localStorage.setItem(outboxPrefix + id, JSON.stringify(activity));
  } catch {
    syncStatus.textContent = 'Browser storage is full or unavailable. Trying to sync directly…';
    saveActivity(id, activity).then(
      () => { syncStatus.textContent = 'Progress synced.'; },
      () => { syncStatus.textContent = 'Could not sync or queue this activity on this device.'; },
    );
    return;
  }
  void flushProgress();
}

async function flushProgress() {
  if (flushing) {
    flushAgain = true;
    return;
  }
  flushing = true;
  try {
    const keys = Object.keys(localStorage).filter(key => key.startsWith(outboxPrefix));
    for (const key of keys) {
      const pending = localStorage.getItem(key);
      if (!pending) continue;
      await saveActivity(key.slice(outboxPrefix.length), JSON.parse(pending));
      localStorage.removeItem(key);
    }
    syncStatus.textContent = 'Progress is up to date on this device.';
  } catch {
    syncStatus.textContent = 'Progress is waiting to sync. Reconnect or try again.';
  } finally {
    flushing = false;
    if (flushAgain) {
      flushAgain = false;
      void flushProgress();
    }
  }
}

document.getElementById('retrySync').addEventListener('click', flushProgress);
window.addEventListener('online', flushProgress);
void flushProgress();

for (const [name, id, label] of [
  ['activities', 'recentActivity', activityLabel],
  ['assignments', 'assignments', assignmentLabel],
]) {
  const list = document.getElementById(id);
  watchRecords(studentId, name, records => renderRecords(list, records, label), () => {
    list.textContent = 'Could not load records. Reload to try again.';
  });
}

mountEnrichment(recordProgress);
mountArtisticStudio();
