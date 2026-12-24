import {projectButterfly27Predecessor,butterfly27Fixture} from './helpers/butterfly27-single-successor.mjs';
import {projectJhj16Predecessor} from './helpers/jhj16-successor.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {getPlantPartLabel} from '../src/utils/plantPartLabels.js';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const rows=toObjects(parseCsv(read('../normalized_data/hostplants.csv')));
const prior=(part,en=false)=>!en?part:({葉:'Leaf',花:'Flower',実:'Fruit',果実:'Fruit',樹皮:'Bark',茎:'Stem',根:'Root',新芽:'Bud',芽:'Bud'})[part]||part;
test('English Flower bud label matches singular badge convention; all source parts, Japanese and non-target English labels retained',()=>{
 const actualBud=rows.filter(r=>r.plant_part==='花蕾');assert.equal(actualBud.length,53);assert.equal(new Set(actualBud.map(r=>r.insect_id)).size,8);
 const changedBud=butterfly27Fixture.rows.filter(z=>z.independent_status==='confirmed'&&z.after.plant_part==='花蕾');
 assert.deepEqual(changedBud.map(z=>z.before.record_id),['hostplant-005691','hostplant-005692','hostplant-005693']);
 const historicalRows=rows.map(projectButterfly27Predecessor);
 const historicalBud=historicalRows.filter(r=>r.plant_part==='花蕾');assert.equal(historicalBud.length,50);assert.equal(new Set(historicalBud.map(r=>r.insect_id)).size,7);
 const priorRows=historicalRows.map(({__recordIndex,...r})=>r.record_id==='hostplant-906670'?projectJhj16Predecessor(r):r);
 const bud=priorRows.filter(r=>r.plant_part==='花蕾');assert.equal(bud.length,49);assert.equal(new Set(bud.map(r=>r.insect_id)).size,6);
 assert.equal(actualBud.find(r=>r.record_id==='hostplant-906670')?.insect_id,'species-4967');
 assert.deepEqual(bud.filter(r=>r.insect_id==='species-3974').map(r=>r.record_id),['hostplant-001375','hostplant-001376','hostplant-001378']);
 for(const r of rows){
  assert.equal(getPlantPartLabel(r.plant_part,false),prior(r.plant_part,false));
  assert.equal(getPlantPartLabel(r.plant_part,true),r.plant_part==='花蕾'?'Flower bud':r.plant_part==='葉柄・葉脈'?'Petiole and leaf veins':prior(r.plant_part,true));
 }
 assert.equal(getPlantPartLabel('花蕾・葉',true),'花蕾・葉','composite labels are a separate scope');
 const component=read('../src/components/EnhancedHostPlantDisplay.jsx');assert.match(component,/import \{ getPlantPartLabel \} from '..\/utils\/plantPartLabels.js'/);
 assert.match(component,/getPlantPartLabel\(part, isEnglish\)/);
});
