import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync('data/source_audits/dec23-nobuchi-372-pages-2026-12-23.json'),fixture=JSON.parse(bytes);
const a=fs.readFileSync('src/utils/amazonAssociates.js','utf8'),b=fs.readFileSync('src/utils/bibliography.js','utf8'),s=fs.readFileSync('src/utils/bibliographySupplement.js','utf8'),l=fs.readFileSync('src/utils/sourceLinks.js','utf8');
const encoded=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64');
const mod=async sup=>{const au=encoded(a),bu=encoded(b.replace('./bibliographySupplement.js',encoded(sup)).replace('./amazonAssociates.js',au));return import(encoded(l.replace('./amazonAssociates.js',au).replace('./bibliography.js',bu)))};
const targets=new Map();
for(const [key,group] of Object.entries(fixture.ledger))for(const r of group.rows){
 assert(!targets.has(r.id));const suffix=r.after.slice(r.before.length+1);
 assert(group.pageLinks[suffix]);targets.set(r.id,{...r,url:group.pageLinks[suffix],key});
}
function predecessor(current){for(const [key,group] of Object.entries(fixture.ledger)){
  const line='    key: "'+key+'",';assert.equal(current.split(line).length,2);
  const start=current.indexOf(line),end=current.indexOf('\n  },',start);assert(end>start);
  const block=current.slice(start,end);
  const links='    pageLinks: {\n'+Object.entries(group.pageLinks).map(([k,v])=>'      '+JSON.stringify(k)+': '+JSON.stringify(v)+',').join('\n')+'\n    },\n';
  assert.equal(block.split(links).length,2);
  current=current.slice(0,start)+block.replace(links,'')+current.slice(end);
 }return current;}
const expectedRows=new Map(fixture.exactRows.map(r=>[r.record_id,r]));
const normalize=(r)=>Object.fromEntries(Object.entries(r).filter(([k])=>k!=='__recordIndex'));
const read=name=>{const n=fs.readFileSync('normalized_data/'+name+'.csv');assert.deepEqual(n,fs.readFileSync('public/'+name+'.csv'));return toObjects(parseCsv(n.toString('utf8'))).map(normalize)};
function verifyRows(rows){const ix=new Map(rows.map(r=>[r.record_id,r]));assert.equal(ix.size,rows.length);for(const [id,row] of expectedRows)assert.deepEqual(ix.get(id),row,id);}
test('372 original Nobuchi citations are sealed and retain the whole biological record and precise page link',async()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'98c017498dc14d3ebeaef3205a9ae050136e26fdd856afdc65126d51966c5d6b');
 assert.equal(targets.size,372);assert.equal(expectedRows.size,372);
 const oldM=await mod(predecessor(s)),newM=await mod(s);
 const view=(m,r)=>[m.getSourceLink(r),m.getReferenceMeta(r),m.getCompactReferenceMeta(r)];
 const seen=new Set(),changes=[];
 for(const t of ['hostplants','general_notes']){
  const rows=read(t);if(t==='hostplants')verifyRows(rows);
  for(const r of rows){
   const target=targets.get(r.record_id);if(target){assert.equal(t,'hostplants');assert(!seen.has(r.record_id));seen.add(r.record_id);assert.equal(r.reference,target.after);}
   const current=String(r.reference||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean);
   const previous=target?[target.before]:current;
   assert.equal(current.length,previous.length);
   for(let i=0;i<current.length;i++){
    const old=previous[i],now=current[i],before=view(oldM,old),after=view(newM,now);
    if(JSON.stringify(before)!==JSON.stringify(after)||old!==now){
     assert(target);assert.equal(after[0],target.url);assert.equal(before[0],target.url.split('#')[0]);assert.equal(after[1].key,target.key+' '+target.after.slice(target.before.length+1));
     changes.push({id:r.record_id,old,new:now,oldUrl:before[0],newUrl:after[0]});
    }
   }
  }
 }
 assert.equal(seen.size,372);assert.equal(changes.length,372);assert.deepEqual(changes,fixture.changes);
});
test('reject individual page reference rollback and unrelated field tampering',()=>{
 const rows=read('hostplants'),ix=new Map(rows.map((r,i)=>[r.record_id,i]));
 for(const [id,row] of expectedRows){const i=ix.get(id),old=rows[i];rows[i]={...row,reference:targets.get(id).before};assert.throws(()=>verifyRows(rows),undefined,id);rows[i]={...row,notes:row.notes+' altered'};assert.throws(()=>verifyRows(rows),undefined,id);rows[i]=old;}verifyRows(rows);
});
