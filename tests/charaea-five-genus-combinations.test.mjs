import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import { getInsectIdByPreviousRouteName, getPreviousInsectRouteNames, getPreviousInsectMetaSlug, splitInsectScientificName } from '../src/utils/insectScientificName.js';
import { findInsectByRouteName, buildInsectPath } from '../src/utils/insectSlug.js';
import { resolveInsectDetail } from '../src/utils/insectDetailRoute.js';
import { getSearchMatchTier, SEARCH_MATCH_TIER } from '../src/utils/searchRelevance.js';
import { slugifyScientificLabel } from '../src/utils/englishNaming.js';
import {projectCharaea5PriorRaw,projectCharaea5PriorRows,projectCharaea5PriorTechnical} from '../scripts/lib/charaea5History.mjs';

const soloRead=(p,encoding)=>{const out=readPendingEightSolo(p,fs.readFileSync(p),'atlas-charaea5-future-draft');return encoding?out.toString(encoding):out;};
const fixtureRaw = soloRead('data/source_audits/charaea-five-genus-combinations-2026-12-27.json');
const fixture = JSON.parse(fixtureRaw);
const sha = b => createHash('sha256').update(b).digest('hex');
const rowSha = row => sha(JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0))));
const read = p => toObjects(parseCsv(soloRead(p,'utf8'))).map(({__recordIndex,...row}) => row);
const rows = read('normalized_data/insects.csv');
const byId = new Map(rows.map(r=>[r.insect_id,r]));
const pins=JSON.parse(soloRead('scripts/lib/previousInsectMetaSlugs.json','utf8'));

test('five verified combinations retain every other field, unchanged authority and exact owner',()=>{
  assert.equal(sha(fixtureRaw),'e4636c7beafa638755234659cec8f94f81f2e6198e128040d5b603e24a4f0489');
  assert.deepEqual(fixture.rows.map(r=>r.id),['species-H343','species-H345','species-H346','species-H347','species-H349']);
  for(const c of fixture.rows){
    assert.equal(rowSha(c.before),c.before_sha256);
    assert.equal(rowSha(c.after),c.after_sha256);
    assert.deepEqual(byId.get(c.id),c.after);
    assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).sort(),['genus','scientific_name','synonyms']);
    assert.equal(c.after.synonyms,c.before.scientific_name);
    assert.equal(c.after.scientific_name,c.before.scientific_name.replace(/^Taphinellina /,'Charaea '));
    assert.equal(splitInsectScientificName(c.before.scientific_name).authority,splitInsectScientificName(c.after.scientific_name).authority);
    assert.equal(rows.filter(r=>r.scientific_name===c.after.scientific_name).length,1);
    assert.equal(rows.filter(r=>r.scientific_name===c.before.scientific_name).length,0);
  }
  assert.deepEqual(byId.get('species-H348'),fixture.hold_H348.row);
  assert.equal(rowSha(byId.get('species-H348')),fixture.hold_H348.sha256);
  assert.equal(byId.has('species-SC240'),true);
  assert.equal(byId.has('species-SC290'),true);
  assert.deepEqual(soloRead('normalized_data/insects.csv'),soloRead('public/insects.csv'));
});

test('all existing 11 host and five note owner rows retain exact IDs and bytes-equivalent fields',()=>{
  const h=read('normalized_data/hostplants.csv'),n=read('normalized_data/general_notes.csv');
  const owner=(r,id)=>r.filter(x=>x.insect_id===id).map(x=>[x.record_id,rowSha(x)]);
  for(const c of fixture.rows){
    assert.deepEqual(owner(h,c.id),c.H);
    assert.deepEqual(owner(n,c.id),c.N);
  }
  assert.equal(fixture.rows.reduce((v,c)=>v+c.H.length,0),11);
  assert.equal(fixture.rows.reduce((v,c)=>v+c.N.length,0),5);
});

test('same stable detail routes, old meta slug pin, new and old scientific search names',()=>{
  const profiles=rows.filter(r=>r.family==='Chrysomelidae').map(r=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,synonyms:r.synonyms,type:'leafbeetle'}));
  for(const c of fixture.rows){
    const p=profiles.find(p=>p.id===c.id);
    assert.equal(pins[c.id],c.route.old_meta_slug);
    assert.equal(getPreviousInsectMetaSlug(c.id),c.route.old_meta_slug);
    assert.equal(slugifyScientificLabel(c.after.scientific_name),c.route.current_name_slug);
    assert.deepEqual(getPreviousInsectRouteNames(c.id),c.route.names);
    for(const name of c.route.names){
      assert.equal(getInsectIdByPreviousRouteName(name),c.id);
      assert.equal(findInsectByRouteName(profiles,name,'leafbeetle')?.id,c.id);
      assert.equal(getSearchMatchTier({scientificNames:[p.scientificName,p.synonyms]},name),SEARCH_MATCH_TIER.EXACT);
    }
    for(const name of [c.after.scientific_name,splitInsectScientificName(c.after.scientific_name).name,c.after.japanese_name]){
      assert.equal(findInsectByRouteName(profiles,name,'leafbeetle')?.id,c.id);
    }
    for(const locale of ['ja','en']){
      const path=buildInsectPath(p,locale);
      assert.equal(path,(locale==='en'?'/en':'')+'/leafbeetle/'+encodeURIComponent(c.route.ja_name)+'/');
      assert.equal(resolveInsectDetail(profiles,path.split('/').filter(Boolean).at(-1),'leafbeetle').resolvedInsectId,c.id);
    }
  }
});

test('sealed exact line replacements are reversible and untouched baseline raw segments are preserved',()=>{
  const raw=soloRead('normalized_data/insects.csv');
  // Exact combined→solo projection must reconstruct the original whole-byte gate.
  assert.equal(sha(raw),fixture.after_file_sha256);
  let inverse=raw.toString('utf8');
  for(const c of fixture.rows){
    assert.equal(sha(c.before_line),c.before_line_sha256);
    assert.equal(sha(c.after_line),c.after_line_sha256);
    assert.equal(inverse.split(c.after_line).length,2);
    inverse=inverse.replace(c.after_line,c.before_line);
  }
  assert.equal(sha(inverse),fixture.before_file_sha256);
  assert.equal(projectCharaea5PriorRaw(raw,'insects',{strict:true}).toString('utf8'),inverse);
  assert.deepEqual(projectCharaea5PriorRows(rows,'insects',{strict:true}),toObjects(parseCsv(inverse)).map(({__recordIndex,...r})=>r));
  assert.throws(()=>projectCharaea5PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
  assert.throws(()=>projectCharaea5PriorRows(rows.map((r,i)=>i?r:{...r,notes:'tampered'}),'insects',{strict:true}));
  for(const [file,spec] of Object.entries(fixture.technical)){
    const current=soloRead(file),prior=projectCharaea5PriorTechnical(file,current,{strict:true});
    assert.equal(sha(current),spec.after_sha256);assert.equal(sha(prior),spec.before_sha256);
    assert.throws(()=>projectCharaea5PriorTechnical(file,Buffer.concat([current,Buffer.from('\n')]),{strict:true}));
  }
  for(const [path,expected] of Object.entries(fixture.protected_csv_sha256))assert.equal(sha(soloRead(path)),expected,path);
});
