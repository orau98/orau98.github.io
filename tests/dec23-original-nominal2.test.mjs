import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import {projectNominal2Successor} from './helpers/nominal2-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
const read=p=>{const raw=fs.readFileSync(new URL(p,import.meta.url),'utf8');return p.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw};
const raw=read('../data/source_audits/dec23-original-nominal2-2026-12-23.json');
const f=JSON.parse(raw);
const insects=toObjects(parseCsv(read('../normalized_data/insects.csv'))).map(({__recordIndex,...r})=>r);
test('two exact primary-image spelling and authority-punctuation corrections preserve all other insect fields and IDs',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'bc3015e4396df773030227a5ff921bfc953974e73f005cec35c20f87b4ed382b');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 assert.equal(insects.length,10079);
 assert.equal(new Set(insects.map(r=>r.insect_id)).size,10079);
 assert.deepEqual(f.changes.map(c=>c.id),['species-2936','species-23155']);
 for(const c of f.changes){
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).sort(),c.fields);
  assert.deepEqual(insects.find(r=>r.insect_id===c.id),c.after);
  assert.notDeepEqual(c.before,c.after);
  assert.equal(projectNominal2Successor(c.after,c.id,c.before.scientific_name),c.before.scientific_name);
  assert.throws(()=>projectNominal2Successor(c.before,c.id,c.before.scientific_name),{name:'AssertionError'});
  for(const [k,v] of Object.entries(c.after))assert.throws(()=>projectNominal2Successor({...c.after,[k]:v+'__tampered__'},c.id,c.before.scientific_name),{name:'AssertionError'});
 }
 // A later independent original-image and collision-safe route candidate
 // permits only the exact #21569 Japanese name successor; prior scope held.
 const later=JSON.parse(read('../data/source_audits/paratalanta21569-name-route-2026-12-23.json')).changes;
 assert.equal(later.length,1);
 const successor=later[0];
 assert.equal(successor.id,'species-21569');
 assert.equal(successor.before.japanese_name,'キイロフタスジノメイガ');
 assert.deepEqual({...successor.before,japanese_name:'キイロフチグロノメイガ'},successor.after);
 assert.deepEqual(insects.find(r=>r.insect_id===successor.id),successor.after);
});
test('both primary-image corrections preserve Japanese and English clean routes, retire only the two prior technical English metadata URLs',()=>{
 for(const c of f.changes){
  assert.equal(slugifyScientificLabel(c.before.scientific_name),c.previous_meta_slug);
  assert.equal(slugifyScientificLabel(c.after.scientific_name),c.current_meta_slug);
  assert.equal(getPreviousInsectMetaSlug(c.id),c.previous_meta_slug);
  assert.deepEqual(getPreviousInsectRouteNames(c.id),[]);
  assert.equal(insects.filter(r=>slugifyScientificLabel(r.scientific_name)===c.current_meta_slug).length,1);
  assert.equal(insects.filter(r=>slugifyScientificLabel(r.scientific_name)===c.previous_meta_slug).length,0);
  const b=convertNormalizedDataToStandardFormat([c.before],[],[]).moths[0],a=convertNormalizedDataToStandardFormat([c.after],[],[]).moths[0];
  for(const locale of ['ja','en'])assert.equal(buildInsectPath(b,locale),buildInsectPath(a,locale));
 }
});
