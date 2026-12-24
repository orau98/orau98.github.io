import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/iv5-nomenclature-source-2026-12-23.json'),f=JSON.parse(raw);
const rows=toObjects(parseCsv(read('../normalized_data/insects.csv'))).map(({__recordIndex,...r})=>r);
function check(c,row){
 assert.deepEqual(row,c.after,c.id);
 const fields=c.id==='species-1907'?['year','scientific_name']:['author','scientific_name'];
 assert.deepEqual({...c.before,...Object.fromEntries(fields.map(k=>[k,c.after[k]]))},c.after);
 assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).sort(),fields.sort());
 const oldMeta=slugifyScientificLabel(c.before.scientific_name),newMeta=slugifyScientificLabel(c.after.scientific_name);
 if(c.oldMetaSlug){assert.equal(oldMeta,c.oldMetaSlug);assert.equal(newMeta,c.newMetaSlug);assert.equal(getPreviousInsectMetaSlug(c.id),oldMeta);assert.notEqual(oldMeta,newMeta)}
 else {assert.equal(oldMeta,newMeta);assert.equal(getPreviousInsectMetaSlug(c.id),'')}
 assert.deepEqual(getPreviousInsectRouteNames(c.id),[]);
 const b=convertNormalizedDataToStandardFormat([c.before],[],[]).moths[0],a=convertNormalizedDataToStandardFormat([c.after],[],[]).moths[0];
 for(const locale of ['ja','en'])assert.equal(buildInsectPath(b,locale),buildInsectPath(a,locale));
}
test('five nomenclatural primary or modern specimen-source corrections preserve all other columns and previous technical meta URLs',()=>{
 assert.equal(createHash('sha256').update(raw).digest('hex'),'b4b5bd3ab77ee2324bdafc1f3b7e13f6d2fe519d1793e8803de6541726aa13da');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 assert.deepEqual(f.map(c=>c.id),['species-1907','species-2020','species-2022','species-2026','species-2449']);
 for(const c of f){
  check(c,rows.find(r=>r.insect_id===c.id));assert.throws(()=>check(c,c.before));
  for(const [k,v] of Object.entries(c.after))assert.throws(()=>check(c,{...c.after,[k]:v+'altered'}),undefined,c.id+':'+k);
 }
});
