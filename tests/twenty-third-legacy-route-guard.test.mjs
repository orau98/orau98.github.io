import {projectPendingEightFile} from '../scripts/lib/pendingEightHistory.mjs';
import {createHash} from 'node:crypto';
import {routeGuard,projectLater40PriorRoute} from './helpers/twenty-third-route-history-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getLegacyInsectRoute,getInsectIdByPreviousRouteName} from '../src/utils/insectScientificName.js';
import {findInsectByRouteName,buildInsectPath} from '../src/utils/insectSlug.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
const rows=Papa.parse(fs.readFileSync(new URL('../normalized_data/insects.csv',import.meta.url),'utf8'),{header:true,skipEmptyLines:true}).data;
const oldSlugs=JSON.parse(fs.readFileSync(new URL('../scripts/lib/previousInsectMetaSlugs.json',import.meta.url),'utf8'));
const row=id=>{const r=rows.find(r=>r.insect_id===id);assert.ok(r);return r};
const records=rows.map(r=>({id:r.insect_id,name:r.japanese_name,scientificName:r.scientific_name,routeName:getLegacyInsectRoute(r.insect_id)}));
test('verified existing nomenclature URLs are retained by same-ID redirects and not put into biological aliases',()=>{
 for(const [id,old,expected] of [
  ['species-H350','theopea-aureoviridis-chujo-1935','pseudotheopea-aureoviridis'],
  ['species-2789','ortholepis-atratella','atralepis-atratella'],
  ['species-2796','sciota-manifestella','manipyla-manifestella'],
 ]){
  assert.equal(getPreviousInsectMetaSlug(id),old);assert.equal(slugifyScientificLabel(row(id).scientific_name),expected);assert.equal(oldSlugs[id],undefined);
  assert.equal(rows.filter(r=>r.insect_id!==id&&slugifyScientificLabel(r.scientific_name)===old).length,0,old);
 }
 const old='シコウモミクチナガオオアブラムシ',fixed='シコクモミクチナガオオアブラムシ';
 assert.equal(row('species-21543').japanese_name,fixed);assert.equal(row('species-21543').old_japanese_name,'');
 assert.deepEqual(getPreviousInsectRouteNames('species-21543'),[old]);assert.equal(getInsectIdByPreviousRouteName(old),'species-21543');
 assert.equal(findInsectByRouteName(records,old)?.id,'species-21543');
 assert.equal(rows.filter(r=>r.insect_id!=='species-21543'&&r.japanese_name===old).length,0);
 assert.equal(buildInsectPath({...findInsectByRouteName(records,old),type:'aphid'},'ja'),'/aphid/'+encodeURIComponent(fixed)+'/');
 assert.equal(buildInsectPath({...findInsectByRouteName(records,old),type:'aphid'},'en'),'/en/aphid/'+encodeURIComponent(fixed)+'/');
 // Existing intentional stable slugs should not be overwritten when adding the accepted display name.
 assert.equal(getLegacyInsectRoute('species-21216'),'Pterocomma yezoense');assert.equal(oldSlugs['species-0642'],'xyrosaris-sp-1-of-oku-2003');
 assert.equal(getPreviousInsectMetaSlug('species-0642'),'');
});


test('the four route-history entries are an exact reversible successor, not a loosened historical guard',()=>{
 const live=fs.readFileSync(new URL('../'+routeGuard.path,import.meta.url));
 const bytes=projectPendingEightFile(routeGuard.path,live,'baseline',{strict:true});
 const sha=raw=>createHash('sha256').update(raw).digest('hex');
 assert.equal(sha(bytes),routeGuard.after_sha256);
 assert.equal(sha(projectLater40PriorRoute(routeGuard.path,bytes,{strict:true})),routeGuard.before_sha256);
 assert.equal(sha(projectLater40PriorRoute(routeGuard.path,live,{strict:true})),routeGuard.before_sha256);
 assert.throws(()=>projectLater40PriorRoute(routeGuard.path,Buffer.concat([live,Buffer.from('\n')]),{strict:true}));
 assert.throws(()=>projectLater40PriorRoute(routeGuard.path,Buffer.concat([bytes,Buffer.from('\n')]),{strict:true}));
 assert.throws(()=>projectLater40PriorRoute(routeGuard.path,bytes.toString('utf8').replace('theopea-aureoviridis-chujo-1935','unapproved'),{strict:true}));
});
