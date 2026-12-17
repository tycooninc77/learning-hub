
import assert from 'node:assert/strict';
class El {
  children=[]; listeners={}; attrs={}; value=''; textContent=''; dataset={}; className='';
  append(n){ this.children.push(n); }
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,f){this.listeners[k]=f;}
  click(){this.listeners.click?.({});}
  focus(){}
}
const modes=['groups','array','match','skip','order','split','factors','review','finger'];
const el=Object.fromEntries(['prompt','work','feedback','hint','check','next','clear'].map(x=>['#mp-'+x,new El()]));
const picks=Object.fromEntries(modes.map(m=>{const n=new El(); n.dataset.mpMode=m;return [m,n];}));
const root={querySelector:s=>el[s],querySelectorAll:()=>Object.values(picks)};
globalThis.document={querySelector:()=>root,createElement:tag=>Object.assign(new El(),{tag})};
Math.random=()=>0.99999;
await import('../studio/multiplication-practice.js');
const work=el['#mp-work'],prompt=el['#mp-prompt'],status=el['#mp-feedback'];
const all=(node,p)=>node.children.flatMap(n=>[...(p(n)?[n]:[]),...all(n,p)]);
const good=()=>{el['#mp-check'].click();assert.match(status.textContent,/You got it|Both rectangles/);};
const bad=()=>{el['#mp-check'].click();assert.match(status.textContent,/Not quite/);};
const cases={skip:[8],order:[4,0],split:[35,7,42],factors:[2,6,3,4],review:[36],finger:[40,8,48]};
for(const m of modes){
  picks[m].click();bad();
  el['#mp-hint'].click();assert.ok(status.textContent.length>4);
  if(m==='groups'){for(const n of all(work,n=>n.textContent==='+')){n.click();n.click();}}
  else if(m==='array'){const b=all(work,n=>n.tag==='button');for(const n of [7,8,9,10,13,14,15,16])b[n].click();}
  else if(m==='match'){all(work,n=>n.tag==='button').find(b=>b.textContent==='2 × 3').click();}
  else {all(work,n=>n.tag==='input').forEach((n,i)=>n.value=String(cases[m][i]));}
  good();
  el['#mp-clear'].click();bad();
  const initial=prompt.textContent;el['#mp-next'].click();
  if(m!=='match'&&m!=='review')assert.notEqual(initial,prompt.textContent);
}
console.log('All nine modes: hint, incorrect attempt, correct attempt, clear, and another problem.');
