import { makePractice, MAX_ITEMS, summarize } from '../performance.js';

export function mountMultiplicationPractice(record = () => {}) {
  const root = document.querySelector('#multiplication-practice');
  if (!root) return;
  const R = 6, C = 6;
  const decks = {
    groups:[[3,2],[4,2],[3,5],[5,3],[4,5],[5,4]],
    array:[[2,4],[4,3],[3,6],[5,4],[4,2],[3,3]],
    match:[[2,3],[4,5],[3,4],[5,3],[2,6],[6,3]],
    skip:[[4,2],[5,3],[3,10],[6,5],[4,4],[5,9]],
    order:[[0,4,1],[1,6,0],[2,7,1],[5,6,4],[10,3,5],[4,4,2],[4,3,2],[3,4,2],[9,4,10],[8,3,4],[6,5,5],[4,7,2]],
    split:[[6,7,5],[7,8,5],[8,6,4],[6,9,3],[7,6,4],[8,7,5]],
    factors:[[12],[18],[20],[24],[28],[30],[36]],
    review:[[6,6],[6,7],[6,8],[7,7],[7,8],[8,8]],
    finger:[[6,8],[8,8],[6,9],[7,9],[9,9],[7,7]]
  };
  const $ = s => root.querySelector(s);
  const buttons = Array.from(root.querySelectorAll('[data-mp-mode]'));
  const prompt = $('#mp-prompt'), work = $('#mp-work'), feedback = $('#mp-feedback');
  const hint = $('#mp-hint'), check = $('#mp-check');
  const bags = {}, last = {};
  const labels = {groups:'Make equal groups', array:'Draw an array', match:'Match the equation', skip:'Skip-count',
    order:'Build from a known fact', split:'Split an array', factors:'Find factor pairs', review:'Big Six review', finger:'Finger strategy'};
  const panel = root.closest?.('.panel');
  let focused = true;
  let mode, fact, counts, cells, selected, inputs, choiceNodes, tracker, practiceId, lastChecked;
  let hasAnswer = false;
  const active = () => !document.hidden && focused && (!panel || panel.classList.contains('active'));
  const syncFocus = () => tracker?.setActive(active());
  document.addEventListener?.('visibilitychange', syncFocus);
  globalThis.window?.addEventListener('blur', () => { focused = false; syncFocus(); });
  globalThis.window?.addEventListener('focus', () => { focused = true; syncFocus(); });
  document.querySelectorAll?.('.tab-btn').forEach(btn => btn.addEventListener('click', syncFocus));
  work.addEventListener('input', () => { if(active()) tracker?.touch(); });
  work.addEventListener('click', () => { if(active()) tracker?.touch(); });

  function savePractice(){
    if (!tracker || !hasAnswer) return false;
    const metrics = tracker.finish(false);
    const summary = summarize(metrics);
    if (!summary?.attempted) return false;
    record('Math', 'Multiplication workshop: ' + labels[mode],
      summary.firstIncorrect || summary.unattempted ? 'needs_practice' : 'completed', undefined, metrics, practiceId);
    const status = $('#mp-save-status');
    if (status) status.textContent = summary.attempted + ' checked problem' + (summary.attempted === 1 ? '' : 's') + ' recorded. See the sync status above.';
    hasAnswer = false;
    return true;
  }
  function newTracker(){
    practiceId = crypto.randomUUID();
    tracker = makePractice('workshop', {active: active()});
    hasAnswer = false;
  }
  function advance(){
    if (tracker.size >= MAX_ITEMS) { savePractice(); newTracker(); }
    fact=nextFact();draw(true);
  }
  function beginProblem(){
    const [a,b,k]=fact;
    const expected = {
      groups: a+' groups of '+b, array: a+' rows of '+b, match: a+' × '+b,
      skip: String(a*b), order: [k*b,a*b].join(', '), split: [k*b,(a-k)*b,a*b].join(', '),
      factors: 'Two distinct factor pairs of '+a, review: String(a*b), finger: [(a+b-10)*10,(10-a)*(10-b),a*b].join(', ')
    }[mode];
    tracker.question({key:mode+':'+fact.join('x'), prompt:prompt.textContent, op:'strategy', expected});
    lastChecked = undefined;
  }
  function shuffle(items) {
    const a = [...items];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function nextFact(){
    if (!bags[mode]?.length){
      bags[mode]=shuffle(decks[mode]);
      if (bags[mode][0]===last[mode]) [bags[mode][0],bags[mode][1]]=[bags[mode][1],bags[mode][0]];
    }
    return last[mode]=bags[mode].shift();
  }
  function add(tag, value, host=work){
    const node=document.createElement(tag);
    if(value!==null)node.textContent=value;
    host.append(node);
    return node;
  }
  function button(value, host, label, onClick){
    const b=add('button',value,host); b.type='button';
    if(label)b.setAttribute('aria-label',label);
    b.addEventListener('click',onClick);
    return b;
  }
  function number(label){
    const line=add('label',label+' ');
    const i=add('input',null,line);i.type='text';i.inputMode='numeric';i.size=5;
    add('br',null);
    inputs.push(i);return i;
  }
  function value(i){
    const s=inputs[i]?.value.trim();return s&&/^\d+$/.test(s)?Number(s):null;
  }
  function picture(a,b,cut=0){
    const p=add('pre',Array.from({length:a},(_,r)=> (r===cut&&cut?'────────\n':'')+Array(b).fill('●').join(' ')).join('\n'));
    p.setAttribute('role','img');
    p.setAttribute('aria-label',cut?a+' rows of '+b+' dots, divider after row '+cut:a+' rows of '+b+' dots');
  }
  function draw(begin = false){
    const [a,b,k]=fact;
    work.replaceChildren();feedback.textContent='';inputs=[];selected=null;
    if(mode==='groups'){
      prompt.textContent='Put '+b+' counters in each of the '+a+' groups.';
      counts=Array(a).fill(0);
      const g=add('div',null);g.className='mp-groups';
      counts.forEach((_,i)=>{
        const box=add('div',null,g);box.className='mp-group';
        add('strong','Group '+(i+1),box);
        const display=add('output','0 counters',box);
        const paint=()=>{display.textContent=(counts[i]?'● '.repeat(counts[i]):'')+counts[i]+' counters';};
        button('+',box,'Add a counter to group '+(i+1),()=>{counts[i]=Math.min(10,counts[i]+1);paint();feedback.textContent='';});
        button('−',box,'Remove a counter from group '+(i+1),()=>{counts[i]=Math.max(0,counts[i]-1);paint();feedback.textContent='';});
      });
    } else if(mode==='array'){
      prompt.textContent='Make '+a+' rows with '+b+' squares in each row. Rows go across; columns go down.';
      add('p','Tap squares to fill them. On a keyboard, use arrows to move, then Space to fill. You can also draw on paper.');
      const grid=add('div',null);grid.className='mp-grid';grid.setAttribute('role','group');grid.setAttribute('aria-label','Blank drawing grid');
      cells=new Set();const keys=[];
      for(let r=0;r<R;r++)for(let c=0;c<C;c++){
        const n=r*C+c;
        const cell=button('○',grid,'Row '+(r+1)+', column '+(c+1),()=>{
          if(cells.has(n))cells.delete(n);else cells.add(n);
          cell.setAttribute('aria-pressed',String(cells.has(n)));cell.textContent=cells.has(n)?'●':'○';feedback.textContent='';
        });
        cell.tabIndex=n===0?0:-1;cell.setAttribute('aria-pressed','false');keys.push(cell);
        cell.addEventListener('keydown',e=>{
          const moves={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
          const move=moves[e.key];if(!move)return;e.preventDefault();
          const nr=Math.max(0,Math.min(R-1,r+move[0])),nc=Math.max(0,Math.min(C-1,c+move[1]));
          cell.tabIndex=-1;const target=keys[nr*C+nc];target.tabIndex=0;target.focus();
        });
      }
    } else if(mode==='match'){
      prompt.textContent='Which equation reads “number of rows × dots in each row” for this picture?';
      picture(a,b);
      const row=add('div',null);row.className='mp-actions';
      choiceNodes=shuffle([[a,b],[b,a],[a,b+1]]).map(([r,c])=>{
        const btn=button(r+' × '+c,row,null,()=>{selected=[r,c];choiceNodes.forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));feedback.textContent='';});
        btn.setAttribute('aria-pressed','false');return btn;
      });
    } else if(mode==='skip'){
      prompt.textContent='Start at 0. Make '+a+' equal jumps of '+b+'. Where do you land?';
      add('p','0 '+Array(a).fill('→ □').join(' '));
      number('Landing number');
    } else if(mode==='order'){
      prompt.textContent='Work out '+a+' × '+b+' starting with '+k+' × '+b+'.';
      add('p',a>k?'Find the smaller fact first, then add the missing groups.':'Find the bigger fact first, then take away the extra groups.');
      number(k+' × '+b+' =');number(a+' × '+b+' =');
    } else if(mode==='split'){
      prompt.textContent='The line splits this '+a+' × '+b+' array after row '+k+'. Find the dots in each piece, then add.';
      picture(a,b,k);
      number('Dots above the line');number('Dots below the line');number('Total dots');
    } else if(mode==='factors'){
      prompt.textContent='Use exactly '+a+' dots. Find two different rectangles with more than one row and more than one column.';
      add('p','Rotate a rectangle to check: turning it does not make a new factor pair. Sketch on paper first if you like.');
      number('First rectangle: rows');number('First rectangle: columns');
      number('Second rectangle: rows');number('Second rectangle: columns');
    } else if(mode==='review'){
      prompt.textContent='Find '+a+' × '+b+' using a strategy you know.';
      add('p','Try splitting the array or starting from an easier fact. Say which fact helped before you check.');
      number('Product');
    } else {
      prompt.textContent='Try the finger strategy for '+a+' × '+b+'. Label each hand from 6 (little finger) through 10 (thumb). Touch the two target fingers.';
      add('p','Count the touching fingers and those below as tens. Multiply the number of fingers above on one hand by the number above on the other hand. Then add.');
      number('Value of the tens');number('Product of the fingers above');number('Total');
    }
    if(begin) beginProblem();
  }
  const clues={
    groups:'Count each group separately. Do they all have the same number?',
    array:'Start in one corner. Keep each row the same length and line the rows up without gaps.',
    match:'Count the rows first, then count the dots in just one row.',
    skip:'Each arrow adds the same amount. Say each landing number out loud.',
    order:'Only the number of groups changes. Count how many groups must be added or taken away.',
    split:'Count the rows above and below the line separately. Both pieces have the same number of columns.',
    factors:'Try 2, then 3, then 4 as the number of rows. Can you use every dot with equal rows?',
    review:'Start from five times the second number, then add the remaining groups.',
    finger:'Each hand has five fingers labeled 6 through 10. Count the touching finger in the tens group.'
  };
  check.addEventListener('click',()=>{
    const [a,b,k]=fact;let ok=false;
    if(mode==='groups')ok=counts.every(n=>n===b);
    if(mode==='array'&&cells.size===a*b){
      const points=[...cells].map(n=>[Math.floor(n/C),n%C]);
      const rr=points.map(p=>p[0]),cc=points.map(p=>p[1]);
      ok=Math.max(...rr)-Math.min(...rr)+1===a && Math.max(...cc)-Math.min(...cc)+1===b;
    }
    if(mode==='match')ok=selected?.[0]===a&&selected?.[1]===b;
    if(mode==='skip'||mode==='review')ok=value(0)===a*b;
    if(mode==='order')ok=value(0)===k*b&&value(1)===a*b;
    if(mode==='split')ok=value(0)===k*b&&value(1)===(a-k)*b&&value(2)===a*b;
    if(mode==='factors'){
      const [x,y,z,w]=[0,1,2,3].map(value);
      ok=[x,y,z,w].every(n=>n>1)&&x*y===a&&z*w===a&&Math.min(x,y)!==Math.min(z,w);
    }
    if(mode==='finger')ok=value(0)===(a+b-10)*10&&value(1)===(10-a)*(10-b)&&value(2)===a*b;
    const result=mode==='factors'?'Both rectangles use '+a+' dots, and they are different.':('You got it. '+a+' × '+b+' = '+(a*b)+'.');
    feedback.textContent=ok?result:'Not quite yet. '+clues[mode];
    const submitted = mode==='groups' ? counts.join(', ') : mode==='array' ? cells.size+' filled'
      : mode==='match' ? selected?.join(' × ') : inputs.map((_,i)=>value(i) ?? '–').join(', ');
    const evidence = mode==='groups' ? counts.some(n=>n>0) : mode==='array' ? cells.size>0
      : mode==='match' ? Boolean(selected) : inputs.some((_,i)=>value(i)!==null);
    if(evidence && active() && submitted!==lastChecked){
      tracker.attempt(Boolean(ok), submitted);
      lastChecked = submitted;
      hasAnswer = true;
    }
  });
  hint.addEventListener('click',()=>{feedback.textContent=clues[mode]; if(active()) tracker.hint();});
  $('#mp-next').addEventListener('click',advance);
  $('#mp-clear').addEventListener('click',()=>draw());
  $('#mp-save')?.addEventListener('click',()=>{
    if(savePractice()){ newTracker(); advance(); }
    else if($('#mp-save-status')) $('#mp-save-status').textContent = 'Check your work on at least one problem before saving.';
  });
  function select(m){savePractice();mode=m;newTracker();buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mpMode===m)));advance();}
  buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.mpMode)));
  select('groups');
}
