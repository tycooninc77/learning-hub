import { ACCURACY_BANDS, FLUENCY_BANDS, summarize, performanceRows, windowEntries, summarizeEntries,
  previousEntries, recurringErrors, delayedRecall, recommend, comparisonKey, localDay } from '../performance.js';

const STORE = 'learning-hub:parent-pilot-score-bands:v1';
export const HISTORY_LIMIT = 400;
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const pct = n => n === null || n === undefined ? '—' : Math.floor((n + 1e-9) * 10) / 10 + '%';
const seconds = ms => ms === null || ms === undefined ? '—' : (ms / 1000).toFixed(1) + ' s';
function duration(ms){
  const s = Math.round(ms / 1000), minutes = Math.floor(s / 60);
  return (minutes ? minutes + 'm ' : '') + (s % 60) + 's';
}
function difference(current, former){
  if (current === null || former === null || current === undefined || former === undefined) return '—';
  const difference = Math.round((current - former) * 10) / 10;
  return (difference > 0 ? '+' : '') + difference + ' percentage points';
}

function dList(rows){
  const list = el('dl', undefined, 'performance-metrics');
  for (const [label,value] of rows) {
    const cell = el('div');
    cell.append(el('dt', label), el('dd', String(value)));
    list.append(cell);
  }
  return list;
}

function table(title, headings, rows) {
  const wrap = el('div', undefined, 'performance-table-wrap');
  const t=el('table'), thead=el('thead'), tr=el('tr'), tbody=el('tbody');
  t.append(el('caption', title)); headings.forEach(h => { const th=el('th',h);th.scope='col';tr.append(th); });
  thead.append(tr); t.append(thead,tbody); wrap.append(t);
  for (const row of rows) {
    const line=el('tr');
    row.forEach((cell,i) => {
      const c=el(i===0?'th':'td',String(cell));
      if(i===0)c.scope='row';
      line.append(c);
    });
    tbody.append(line);
  }
  return wrap;
}

export function validSettings(value) {
  return Array.isArray(value?.accuracy) && value.accuracy.length === 4
    && value.accuracy.every((n,i,a)=>Number.isInteger(n) && n>=1 && n<=100 && (!i || n<a[i-1]))
    && Array.isArray(value?.fluency) && value.fluency.length === 4
    && value.fluency.every((n,i,a)=>Number.isFinite(n) && n>=0.5 && n<=120 && (!i || n>a[i-1]));
}
const defaults = () => ({ accuracy: ACCURACY_BANDS.slice(0,4).map(x=>x.min), fluency: FLUENCY_BANDS.slice(0,4).map(x=>x.max) });
let settings = defaults();
try {
  const old = JSON.parse(localStorage.getItem(STORE));
  if (validSettings(old)) settings = old;
} catch {}
function options(){
  return {
    accuracyBands: ACCURACY_BANDS.map((band,i)=>({...band,min:settings.accuracy[i] ?? 0})),
    fluencyBands: FLUENCY_BANDS.map((band,i)=>({...band,max:settings.fluency[i] ?? Infinity}))
  };
}
export function mountThresholds(host, change) {
  const settingsBlock = el('details',undefined,'analytics-thresholds');
  settingsBlock.append(el('summary', 'Edit pilot bands on this browser'));
  const form = el('form');
  const status = el('p'); status.setAttribute('role','status');
  const inputs={accuracy:[],fluency:[]};
  for (const [type, bands, bound] of [['accuracy', ACCURACY_BANDS,'min'], ['fluency',FLUENCY_BANDS,'max']]) {
    const group=el('fieldset');
    group.append(el('legend',type==='accuracy'?'First-pass accuracy minimum (%)':'Independent multiplication latency maximum (seconds)'));
    for (let i=0;i<4;i++) {
      const label=el('label',bands[i].label+' ');
      const input=el('input');
      input.type='number'; input.required=true;
      input.min=type==='accuracy'?'1':'0.5'; input.max=type==='accuracy'?'100':'120';
      input.step=type==='accuracy'?'1':'0.1'; input.value=settings[type][i];
      label.append(input); group.append(label); inputs[type].push(input);
    }
    form.append(group);
  }
  const save=el('button','Apply pilot bands'); save.type='submit';
  const reset=el('button','Restore defaults'); reset.type='button';
  function apply(value){
    settings=value;
    for(const type of ['accuracy','fluency']) inputs[type].forEach((input,i)=>input.value=settings[type][i]);
    try { localStorage.setItem(STORE,JSON.stringify(settings)); status.textContent='Pilot bands saved in this browser.'; }
    catch { status.textContent='Pilot bands applied until this page closes.'; }
    change();
  }
  reset.addEventListener('click',()=>apply(defaults()));
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const value=Object.fromEntries(Object.entries(inputs).map(([type,fields])=>[type,fields.map(f=>Number(f.value))]));
    if(!validSettings(value)) { status.textContent='Accuracy thresholds must decrease in order; fluency thresholds must increase.';return; }
    apply(value);
  });
  form.append(save, ' ', reset, status); settingsBlock.append(form); host.replaceChildren(settingsBlock);
}

function practiceLink(row){
  if (row.performance.kind === 'workshop') return ['Multiplication Workshop: ' + row.skill.split(': ').slice(1).join(': '), 'multiplication'];
  if (row.performance.kind === 'facts') return [row.skill + ' · Fact Drill', 'fluency'];
  if (row.performance.kind === 'fractions') return ['Fact Drill → Fraction Reduction', 'fluency'];
  if (row.performance.kind === 'grammar') return ['Grammar refresher', 'grammar'];
  if (row.performance.kind === 'detective') return ['Math Detective', 'detective'];
  return ['Thinking Lab → Listening and inference', 'thinking-lab'];
}

function reinforcement(row, stats){
  const [name, panel] = practiceLink(row);
  const p = el('p', recommend(stats) + ' Student practice: ');
  const link = el('a', name); link.href = '../studio/#panel-' + panel;
  p.append(link); return p;
}

function evidence(row, stats) {
  if(row.performance.kind==='detective'){
    const transfer=row.performance.items.filter(i=>i.op==='transfer' && i.tries.length);
    return transfer.length ? transfer.filter(i=>i.tries[0].ok).length + ' of ' + transfer.length + ' transfer steps right first try' : 'Not yet checked';
  }
  if(row.performance.kind==='listening')return stats.firstCorrect?'Inference identified on first try; explanation not scored':'Inference required another attempt; explanation not scored';
  if(row.performance.kind==='workshop')return 'Strategy practice; verbal explanations are not scored';
  if(row.performance.kind==='grammar')return 'Applied-word choices tracked; explanations are not scored';
  return 'Not assessed in this drill';
}

function wrongAnswers(row, stats) {
  if (!stats.missed.length) return null;
  const box=el('details');
  box.append(el('summary','Review '+stats.missed.length+' question'+(stats.missed.length===1?'':'s')+' that needed another look'));
  const list=el('ul');
  for(const item of stats.missed) {
    const best = item.tries.filter(a => !a.ok);
    const last = best.at(-1)?.answer;
    const numeric = /^(?:-?\d[\d ,x×/–]*|\d+ filled)$/.test(last ?? '');
    const numericMode = ['multiply','divide','fractions','strategy'].includes(item.op) || (row.performance.kind==='detective' && item.key.endsWith(':calculation'));
    const message = item.prompt + ' · ' + best.length + ' incorrect attempt'+(best.length!==1?'s':'')
      + (numericMode && numeric ? ' · Last incorrect response: '+ last : '')
      + (numericMode && item.expected ? ' · Expected: ' + item.expected : '');
    list.append(el('li',message));
  }
  box.append(list); return box;
}

export function appendSessionMetrics(node, row, previous) {
  const s = summarize(row.performance, options());
  if(!s){
    node.append(el('p', 'No measured accuracy or timing for this activity. Earlier records keep their original labels.', 'historical-metrics'));
    return;
  }
  const box=el('details',undefined,'performance-session');
  const band=s.band ? (s.band==='Mastered band'?'Mastered band · mastery not yet verified':s.band) : 'Small sample; no rating';
  const tone = !s.band ? 'unrated' : ['Mastered band','Proficient'].includes(s.band) ? 'strong'
    : s.band === 'Developing' ? 'developing' : 'review';
  box.append(el('summary',`First try: ${s.firstCorrect}/${s.attempted} · ${pct(s.firstAccuracy)} · ${band}`, 'score-summary score-'+tone));
  const earlier=previous?.stats;
  box.append(dList([
    ['Activity status',row.performance.kind==='workshop'?'Practice recorded':row.performance.participation?'Completed':'Recorded'],
    ['Questions shown / answered',s.presented+' / '+s.attempted],
    ['First try correct / incorrect',s.firstCorrect+' / '+s.firstIncorrect],
    ['First-attempt accuracy',pct(s.firstAccuracy)], ['Overall attempt accuracy',pct(s.attemptAccuracy)],
    ['Correct / incorrect attempts',s.correctAttempts+' / '+s.incorrect+(s.capped?' (capped)':'')],
    ['Solved, including retries',s.solved], ['Attempts',s.attempts+(s.capped?' (at least)':'')], ['Hints requested',s.hints],
    ['Estimated active time',duration(s.activeMs)], ['Average response',seconds(s.averageMs)],
    ['Average correct response',seconds(s.correctAverageMs)], ['Average incorrect response',seconds(s.incorrectAverageMs)],
    ['Comprehension evidence',evidence(row,s)],
    ['Previous same practice',earlier ? pct(earlier.firstAccuracy)+' ('+earlier.attempted+' answered · '+previous.row.performance.day+')' : 'Not measured yet'],
    ['Change',difference(s.firstAccuracy,earlier?.firstAccuracy)]
  ]));
  if (row.performance.kind==='facts') box.append(el('p', s.recallSample
    ? 'Independent multiplication recall: '+s.meanRecall.toFixed(1)+' s on '+s.recallSample+' correct, uninterrupted first responses. '+(s.fluency?'Pilot timing band: '+s.fluency+'.':'No timing band without enough accurate observations.')
    : 'No independent multiplication timings. Division, assisted and interrupted responses do not count toward the timing band.'));
  if (s.interrupted) box.append(el('p',s.interrupted+' response'+(s.interrupted===1?' was':'s were')+' excluded from timing averages because of a break.'));
  if (s.capped) box.append(el('p','Some repeated attempts exceeded recording limits. Overall attempt accuracy is not reported.'));
  const errors = wrongAnswers(row,s);
  if (errors) box.append(errors);
  box.append(reinforcement(row,s)); node.append(box);
}

export function renderOverview(host, rows, today=localDay()){
  const limitReached=rows.length>HISTORY_LIMIT;
  const collected=rows.slice(0,HISTORY_LIMIT), entries=performanceRows(collected);
  const calendar = ['Today','Last 7 days','Last 30 days'].map((label,i)=>{
    const w=windowEntries(entries,[1,7,30][i],today), s=summarizeEntries(w);
    return [label,s.days,s.rounds,s.attempted,pct(s.accuracy)];
  });
  host.replaceChildren(
    el('p','Accuracy below is first-attempt accuracy on checked practice. It is separate from finishing an activity or earning an art unlock. Pilot bands do not establish mastery. Compare timing on similar facts and input devices; touch and keyboard times aren’t interchangeable.'),
    table('Recent measured activity',['Period','Study days','Practice records','Questions answered','First-attempt accuracy'],calendar)
  );
  if(limitReached)host.append(el('p','Partial history: only the 400 most recently synced records are included. Older records remain saved.'));
  const last30=windowEntries(entries,30,today), weeks=new Map(), skills=new Map();
  for(const entry of last30){
    const skill=comparisonKey(entry.row);
    if(!skills.has(skill))skills.set(skill,[]);
    skills.get(skill).push(entry);
    const day=entry.row.performance.day;
    if(!weeks.has(day))weeks.set(day,[]);
    weeks.get(day).push(entry);
  }
  if(!last30.length){
    host.append(el('p','No measured practice yet for this window. Historical status-only entries are not treated as zero.'));
    return;
  }
  host.append(table('By study day (last 30 days)',['Day','Practice records','Answered','First-try accuracy'],
    [...weeks].map(([day,x])=>{ const s=summarizeEntries(x);return [day,s.rounds,s.attempted,pct(s.accuracy)]; })));
  host.append(table('By skill (last 30 days)',['Skill','Study days','Answered','First-try accuracy'],
    [...skills.values()].map(x=>{const s=summarizeEntries(x);return [x[0].row.skill,s.days,s.attempted,pct(s.accuracy)];})));
  const recall=delayedRecall(last30);
  host.append(el('p',recall.compared ? 'Delayed multiplication recall: '+recall.correct+' of '+recall.compared+' previously correct facts were right on the first try on a later day (without a hint). This is practice evidence, not a mastery claim.'
    : 'Delayed recall: not measured yet. Repeat multiplication facts on different days to build evidence.'));
  const recurrent = recurringErrors(last30);
  const list=el('ul');
  recurrent.forEach(e=>list.append(el('li',e.skill+': '+e.prompt+' needed another look in '+e.rounds.size+' practice records.')));
  if(recurrent.length)host.append(el('h3','Recurring errors'),list);
  else host.append(el('p','No recurring errors identified in the recorded practice.'));
  const top=last30[0]; host.append(el('h3','Next practice to consider'),reinforcement(top.row,summarize(top.row.performance,options())));
}
export { performanceRows, previousEntries };
