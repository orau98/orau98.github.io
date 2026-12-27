import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { buildInsectRecords } from '../scripts/lib/meta/ja/insectRecords.mjs';
import { generateInsectHTML } from '../scripts/lib/meta/ja/insectPage.mjs';
import { buildEnglishInsectPage } from '../scripts/lib/meta/en/insectPage.mjs';
import { SECTION_CONFIGS } from '../scripts/lib/meta/en/sections.mjs';
import { sourceNonfeedingMetaViewForInsect } from '../scripts/lib/namedSubstrateMeta.mjs';
import { getSubstrateLabels } from '../scripts/lib/plantUsage.mjs';
import { buildPlantPath } from '../src/utils/siteTaxonomy.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';

const ownerId = 'species-0910';
const named = ['コナラ','スダジイ','ヤマザクラ'];
const generic = ['菌類に侵された枯れ木','朽ち木'];
const read = (file) => Papa.parse(readFileSync(new URL('../normalized_data/' + file + '.csv', import.meta.url), 'utf8'), { header: true, skipEmptyLines: true }).data.filter(r => r.insect_id === ownerId);
const { insects } = buildInsectRecords({ insectsData: read('insects'), hostplantsData: read('hostplants'), generalNotesData: read('general_notes') });
const owner = insects[0];
const enSection=SECTION_CONFIGS.find(({type})=>type==='moth');
const jaRender=(i=owner, routes=named)=>generateInsectHTML(i,'moth',null,null,(name)=>routes.includes(name)?name:'');
const enRender=(i=owner, routes=named)=>buildEnglishInsectPage({ insect:i, section:enSection, plantRecords:new Map(routes.map(n=>[n,{canonicalName:n}])), plantDetails:{}, aliasToCanonical:{} });
const section=(html,cls)=>html.match(new RegExp('<section class="'+cls+'"[^>]*>[\\s\\S]*?</section>'))?.[0] || '';
const count=(markup,pattern)=>Array.from(markup.matchAll(pattern)).length;

test('H0910 exact five source rows are rendered individually, named3 only link to existing canonical plant pages',()=>{
  for(const [locale,render] of [['ja',jaRender],['en',enRender]]) {
    const html=render();
    const body=section(html,'substrate-evidence');
    const hosts=section(html,'host-plants');
    assert.ok(body);
    assert.ok(body.includes(locale==='ja'?'摂食は確認されていない。':'Feeding not confirmed.'));
    assert.equal(count(body,/<li>/g),5);
    assert.equal(count(body,/標準図鑑Ⅲ p\.214/g),5);
    assert.equal(count(body,/日本産蛾類標準図鑑3/g),5);
    assert.equal(count(body,locale==='ja'?/生活段階：幼虫/g:/Life stage: Larva/g),5);
    assert.equal(count(body,locale==='ja'?/記録された部位：樹皮下/g:/Part noted: Under bark/g),5);
    assert.equal(count(body,/菌類に侵された枯れ木や朽ち木の樹皮下に幼虫が孔をあける/g),3);
    assert.equal(count(body,/幼虫が孔をあけて糸を張る \/ 植物の種名ではなく利用資源/g),2);
    for(const name of named) {
      const href=buildPlantPath(name,locale);
      assert.ok(body.includes('href="'+href+'"'));
      assert.ok(!hosts.includes(href));
    }
    for(const name of generic) {
      assert.ok(!body.includes('href="'+buildPlantPath(name,locale)+'"'));
    }
    const absent=section(render(owner,['コナラ']),'substrate-evidence');
    assert.equal(count(absent,new RegExp('href="/'+(locale==='en'?'en/':'')+'plant/','g')),1);
    assert.equal(count(absent,/<li>/g),5);
  }
});

test('unrelated legacy resource labels are unchanged, marker view only for the true exact owner',()=>{
  const other=normalizeHostRecord({plant_name:'落葉',plant_part:'枯れ葉',life_stage:'幼虫',observation_type:'文献'});
  const combined={...owner,hostPlantsDetailed:[...owner.hostPlantsDetailed,other]};
  const view=sourceNonfeedingMetaViewForInsect(combined,()=>'/test');
  assert.equal(view.items.length,5);
  assert.equal(view.items.filter(x=>x.href).length,3);
  assert.deepEqual(view.remaining.hostPlantsDetailed,[other]);
  assert.deepEqual(getSubstrateLabels(view.remaining),getSubstrateLabels({hostPlantsDetailed:[other]}));
  const unrelated={...combined,id:'unrelated'};
  const unmarked=sourceNonfeedingMetaViewForInsect(unrelated);
  assert.equal(unmarked.remaining,unrelated);
  assert.deepEqual(unmarked.items,[]);
});
