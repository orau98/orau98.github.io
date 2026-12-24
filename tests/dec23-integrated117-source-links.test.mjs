import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {notesBeforeIntegrated117} from '../scripts/lib/decemberNoteHistory.mjs';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const bytes=read('data/source_audits/dec23-integrated117-2026-12-23.json');
const fixture=JSON.parse(bytes);
const readRows=t=>toObjects(parseCsv(read('normalized_data/'+t+'.csv'))).map(({__recordIndex,...r})=>r);
const hosts=readRows('hostplants'), notes=readRows('general_notes');
const split=s=>String(s||'').split(/[;；]/).map(v=>v.trim()).filter(Boolean);
const hostChanges=new Map(fixture.hostChanges.map(r=>[r.id,r]));
const metadataChanges=new Map(fixture.metadataChanges.map(r=>[r.id,r]));
const noteChange=fixture.noteChange;
function checkRow(row,expected){assert.deepEqual(row,expected);}
function exactRows(hostRows,noteRows){
 const hm=new Map(hostRows.map(r=>[r.record_id,r])),nm=new Map(noteRows.map(r=>[r.record_id,r]));
 assert.equal(hm.size,hostRows.length);assert.equal(nm.size,noteRows.length);
 for(const {id,before,after} of hostChanges.values()){
  assert.equal(id,before.record_id);assert.equal(id,after.record_id);
  assert.notEqual(before.reference,after.reference);
  assert.deepEqual(after,{...before,reference:after.reference},id);
  checkRow(hm.get(id),after);
 }
 for(const {id,row} of metadataChanges.values())checkRow(hm.get(id),row);
 assert.deepEqual(noteChange.after,{...noteChange.before,reference:noteChange.after.reference});
 checkRow(nm.get(noteChange.id),noteChange.after);
}
function replaceBlock(text,key,transform){
 const line='    key: "'+key+'",';assert.equal(text.split(line).length,2,key);
 const start=text.indexOf(line),end=text.indexOf('\n  },',start);assert(end>start,key);
 return text.slice(0,start)+transform(text.slice(start,end))+text.slice(end);
}
function predecessor(current){
 let prior=replaceBlock(current,'matsumoto-2024-chiba-aphids',block=>{
  const later='      // The compound locator cites the collection (first relevant page), the descriptive text and Fig. 1 in the same article.\n'
   +'      "p. 122, 127, 130": "https://www.chiba-muse.or.jp/NATURAL/cms/wp-content/uploads/2024/04/journalsp_12_10matsumoto.pdf#page=2",\n';
  assert.equal(block.split(later).length,2,'Exact later compound page locator');
  return block.replace(later,'');
 });
 for(const [key,group] of Object.entries(fixture.ledger)){
  const links='    pageLinks: {\n'+Object.entries(group.pageLinks).map(([k,v])=>'      '+JSON.stringify(k)+': '+JSON.stringify(v)+',').join('\n')+'\n    },\n';
  prior=replaceBlock(prior,key,block=>{
   assert.equal(block.split(links+group.anchor).length,2,key);
   return block.replace(links+group.anchor,group.anchor);
  });
 }
 prior=replaceBlock(prior,'takahashi-tsubota-2025-crambidae',block=>{
  const source='authors: ["髙橋輝男", "坪田瑛"]';
  assert.equal(block.split(source).length,2);
  return block.replace(source,'authors: ["高橋輝男", "坪田瑛"]');
 });
 prior=replaceBlock(prior,'obayashi-baba-2011-atemoya',block=>{
  const source='    pages: "1-2",\n    issue: "39-1",';
  assert.equal(block.split(source).length,2);
  return block.replace(source,'    pages: "1-2",');
 });
 return prior;
}
const data=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64');
async function mod(sup){
 const au=data(read('src/utils/amazonAssociates.js'));
 const bib=read('src/utils/bibliography.js').replace('./bibliographySupplement.js',data(sup)).replace('./amazonAssociates.js',au);
 return import(data(read('src/utils/sourceLinks.js').replace('./amazonAssociates.js',au).replace('./bibliography.js',data(bib))));
}
const view=(m,v)=>[m.getSourceLink(v),m.getReferenceMeta(v),m.getCompactReferenceMeta(v)];
test('integrated original-page evidence seals all exact 114 host, 2 metadata and 1 note rows',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'67ea15da3ac308aa16b7d1851417e24872160832de17369d68155b1c904e8d25');
 assert.equal(hostChanges.size,114);assert.equal(metadataChanges.size,2);
 assert.equal(fixture.hostChanges.length,hostChanges.size);
 assert.equal(fixture.metadataChanges.length,metadataChanges.size);
 assert.equal(new Set([...hostChanges.keys(),...metadataChanges.keys()]).size,116);
 for(const t of ['hostplants','general_notes'])assert.equal(read('normalized_data/'+t+'.csv'),read('public/'+t+'.csv'));
 exactRows(hosts,notes);
});
test('all live reference atoms retain exact old metadata except the independently verified 117 source successors',async()=>{
 const current=read('src/utils/bibliographySupplement.js'),oldM=await mod(predecessor(current)),newM=await mod(current);
 const changedHosts=new Set(),changedMetadata=new Set();let noteSeen=false,total=0,newTotal=0;
 for(const row of [...hosts,...notes]){
  const host=hostChanges.get(row.record_id),meta=metadataChanges.get(row.record_id),note=row.record_id===noteChange.id;
  const oldRef=host?host.before.reference:note?noteChange.before.reference:row.reference;
  const aa=split(oldRef),bb=split(row.reference);total+=aa.length;newTotal+=bb.length;
  if(note){
   assert(!noteSeen);noteSeen=true;
   assert.deepEqual(aa.map(x=>view(oldM,x)),noteChange.beforeMetadata);
   assert.deepEqual(bb.map(x=>view(newM,x)),noteChange.afterMetadata);
   assert.equal(aa.length,1);assert.equal(bb.length,2);continue;
  }
  assert.equal(aa.length,bb.length,row.record_id);
  for(let i=0;i<aa.length;i++){
   const x=view(oldM,aa[i]),y=view(newM,bb[i]);
   if(host){
    assert.equal(aa.length,1);assert(!changedHosts.has(row.record_id));changedHosts.add(row.record_id);
    assert.deepEqual(x,host.beforeMetadata,row.record_id);assert.deepEqual(y,host.afterMetadata,row.record_id);
    assert.notEqual(aa[i],bb[i]);assert.notEqual(x[0],y[0]);
   }else if(meta){
    assert.equal(aa.length,1);assert(!changedMetadata.has(row.record_id));changedMetadata.add(row.record_id);
    assert.deepEqual(x,meta.before,row.record_id);assert.deepEqual(y,meta.after,row.record_id);
    assert.equal(aa[i],bb[i]);assert.equal(x[0],y[0]);
   }else{
    assert.equal(aa[i],bb[i],row.record_id);assert.deepEqual(x,y,row.record_id);
   }
  }
 }
 assert.deepEqual(changedHosts,new Set(hostChanges.keys()));
 assert.deepEqual(changedMetadata,new Set(metadataChanges.keys()));
 assert(noteSeen);assert.equal(newTotal,total+1);
});
test('every exact successor rollback, unrelated-field tamper and missing row is refused',()=>{
 const hm=new Map(hosts.map(r=>[r.record_id,r]));
 for(const {id,before,after} of hostChanges.values()){
  checkRow(hm.get(id),after);
  assert.throws(()=>checkRow(before,after));
  assert.throws(()=>checkRow(undefined,after));
  for(const [k,v] of Object.entries(after))assert.throws(()=>checkRow({...after,[k]:v+'-tampered'},after),id+':'+k);
 }
 for(const {id,row} of metadataChanges.values())for(const [k,v] of Object.entries(row))assert.throws(()=>checkRow({...row,[k]:v+'-tampered'},row),id+':'+k);
 assert.throws(()=>checkRow(noteChange.before,noteChange.after));
 for(const [k,v] of Object.entries(noteChange.after))assert.throws(()=>checkRow({...noteChange.after,[k]:v+'-tampered'},noteChange.after),noteChange.id+':'+k);
});


test('integrated117 note successor projects exactly one sealed row and rejects rollback or tampering',()=>{
 const current=new Map(notes.map(r=>[r.record_id,r]));
 const {id,before,after}=noteChange;
 const prior=notesBeforeIntegrated117(current);
 assert.equal(prior.size,current.size);
 assert.deepEqual(prior.get(id),before);
 assert.deepEqual(current.get(id),after);
 for(const [key,row] of current)if(key!==id)assert.equal(prior.get(key),row,key);
 for(const row of [before,...Object.keys(after).map(key=>({...after,[key]:after[key]+'改変'}))]){
  const invalid=new Map(current);invalid.set(id,row);
  assert.throws(()=>notesBeforeIntegrated117(invalid),/Integrated117 note successor mismatch/);
 }
 const missing=new Map(current);missing.delete(id);
 assert.throws(()=>notesBeforeIntegrated117(missing),/Integrated117 note successor mismatch/);
 const chestnut=hostChanges.get('host-literature2-20261201-144');
 const shaRow=row=>createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.keys(row).sort().map(key=>[key,row[key]])))).digest('hex');
 assert.equal(shaRow(chestnut.before),'d71462c155b636af51183409976f4bce911a815db22400b06def26f8619ff043');
 assert.equal(shaRow(chestnut.after),'c002a8b6f9f7ae78c3f9594f14778742bc31f961cdcc99114d56eb6acf491afb');
 assert.deepEqual(chestnut.after,{...chestnut.before,reference:'yamashita-1968-chestnut p. 29'});
});
