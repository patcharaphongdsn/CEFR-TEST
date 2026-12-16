'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'bank.js'),'utf8');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8').replace(/\nhome\(\);\s*$/,'\n');
const stub={onclick:null};
const context=vm.createContext({console,document:{getElementById:()=>stub,querySelector:()=>stub},localStorage:{getItem:()=>null,setItem:()=>{}},Math,Date,window:{},setInterval,clearInterval,confirm:()=>true});
const result=vm.runInContext(source+'\n'+app+`
(()=>{
 const banks=[reading,listening,language,writing];
 const counts=banks.map(b=>b.flat().length);
 const valid=[reading,listening].every(b=>b.every(level=>level.every(t=>t.length===6 && new Set(t[3].split('|')).size===3 && new Set(t[5].split('|')).size===3)));
 const modes=Object.entries(MODES).map(([mode,c])=>{
  const pages=[...createPages('L',listening,c.sets,[]),...createPages('R',reading,c.sets,[]),...createLanguage(c.lang,[])];
  const q=allQ(pages);
  const a=Object.fromEntries(q.map(q=>[q.id,q.answer]));
  return [mode,q.length,new Set(q.map(q=>q.id)).size,basicScore(pages,"L",a).level,basicScore(pages,"R",a).level,basicScore(pages,"U",a).level,basicScore(pages,"L",{}).level];
 });
 return JSON.stringify({counts,valid,modes});
})()
`,context);
const parsed=JSON.parse(result);
assert.deepEqual(parsed.counts,[30,30,60,18]);
assert.equal(parsed.valid,true);
for (const [mode,count,unique,l,r,u,zero] of parsed.modes){
 assert.equal(count, {quick:36,standard:66,marathon:132}[mode]);assert.equal(unique,count); assert(l===6&&r===6&&u===6&&zero===0);
}
console.log('Passed: bank counts, option uniqueness, test modes, scoring and item selection.');
