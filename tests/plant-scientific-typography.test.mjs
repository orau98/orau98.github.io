import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {splitPlantScientificTypography as split} from '../src/utils/plantScientificTypography.js';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const cases=[
 ['Viola patrinii DC. var. patrinii',['Viola patrinii','patrinii']],
 ['Ludwigia peploides (Kunth) P. H. Raven subsp. stipulacea (Ohwi) P. H. Raven',['Ludwigia peploides','stipulacea']],
 ['Persicaria maculosa Gray subsp. hirticaulis (Danser) S. Ekman et T. Knutsson var. pubescens (Makino) Yonek.',['Persicaria maculosa','hirticaulis','pubescens']],
 ['Diplomorpha × ohsumiensis (Hatus.) Hamaya',['Diplomorpha','ohsumiensis']],
 ['Crocosmia ×crocosmiiflora',['Crocosmia','crocosmiiflora']],
 ['Trachelospermum gracilipes Hook. f. var. liukiuense (Hatus.) Kitam.',['Trachelospermum gracilipes','liukiuense']],
 ['Boehmeria nivea var. concolor f. nipononivea',['Boehmeria nivea','concolor','nipononivea']],
];
test('botanical ranks and hybrid signs remain upright, only exact original taxon epithets italicized',()=>{
 for(const [name,italics] of cases){
  const parts=split(name);assert.equal(parts.map(p=>p.text).join(''),name);
  assert.deepEqual(parts.filter(p=>p.italic).map(p=>p.text),italics,name);
 }
 for(const name of ['Stictocardia tiliifolia (Desr.) Hallier f.','Cinnamomum camphora','Sagittaria trifolia \'Caerulea\'','Acer sp.','Carex','Genus species Author f. et Another'])assert.equal(split(name),null,name);
 const rows=toObjects(parseCsv(fs.readFileSync(new URL('../normalized_data/plant_profiles.csv',import.meta.url),'utf8')));
 for(const r of rows){const name=r.scientific_name.trim(),parts=split(name);if(!parts)continue;
  assert.equal(parts.map(p=>p.text).join(''),name,r.profile_id);
  assert.ok(parts.every(p=>!p.italic||!/(?:×|\b(?:subsp|ssp|var|f|forma)\.)/.test(p.text)),name);
 }
});
test('plant React wrapper changes typography only for explicit rank/hybrid; ordinary names and insect formatter byte-identical',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'plant-typography-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const bundle=path.join(dir,'fixture.cjs');
 await build({stdin:{contents:`
  import { renderToStaticMarkup } from 'react-dom/server';
  import { formatPlantScientificNameReact,formatScientificNameReact,formatInsectScientificNameReact } from './src/utils/scientificNameFormatter.jsx';
  export const plant=(n,o)=>renderToStaticMarkup(formatPlantScientificNameReact(n,o));
  export const legacy=(n,o)=>renderToStaticMarkup(formatScientificNameReact(n,o));
  export const insect=(n,o)=>renderToStaticMarkup(formatInsectScientificNameReact(n,o));
 `,resolveDir:fileURLToPath(new URL('../',import.meta.url))},platform:'node',bundle:true,format:'cjs',outfile:bundle});
 const {plant,legacy,insect}=createRequire(import.meta.url)(bundle);
 for(const [name,italics] of cases)for(const options of [{allowWrap:true},{}]){
  const html=plant(name,options),em=[...html.matchAll(/<em(?: [^>]*)?>([^<]+)<\/em>/g)].map(m=>m[1].replace(/\u00a0/g,' '));
  assert.deepEqual(em,italics,name);
  const plain=html.replace(/<[^>]+>/g,'').replace(/\u00a0/g,' ');
  assert.equal(plain,name,name);
 }
 for(const n of ['Stictocardia tiliifolia (Desr.) Hallier f.','Cinnamomum camphora','Sagittaria trifolia \'Caerulea\'','Acer sp.','Carex']){
  assert.equal(plant(n),legacy(n));assert.equal(plant(n,{allowWrap:true}),legacy(n,{allowWrap:true}));
 }
 assert.equal(insect('Krananda latimarginaria Leech, 1891',{allowWrap:true}),'<em>Krananda latimarginaria</em> <span class="sci-author">Leech, 1891</span>');
 const generator=fs.readFileSync(new URL('../scripts/generate-meta-en-pages.mjs',import.meta.url),'utf8');
 assert.match(generator,/const plantParts = splitPlantScientificTypography\(trimmed\)/);
});
