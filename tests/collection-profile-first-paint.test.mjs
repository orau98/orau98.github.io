import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createProfileRenderData } from '../scripts/lib/profileRenderData.mjs';
import { collectionProfilePath } from '../scripts/lib/collectionSmoke.mjs';
import { INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';

test('first-paint insect props carry canonical collection plant labels without feeding neighbors', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'collection-first-paint-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const folder = path.join(root, 'assets', 'data-lite');
  fs.mkdirSync(folder, { recursive: true });
  const write = (name, data) => fs.writeFileSync(path.join(folder, name + '.json'), JSON.stringify(data));
  fs.writeFileSync(path.join(root, 'plant_image_filenames.txt'), '');
  const canonical = 'クワノハエノキ', original = 'リュウキュウエノキ';
  const collected = { id: 'species-1', name: '採集の虫', type: 'beetle',
    hostPlantsDetailed: [{ name: original, observationType: '採集植物', reference: '採集の原典' }] };
  const feeder = { id: 'species-2', name: '摂食の虫', type: 'beetle',
    hostPlantsDetailed: [{ name: canonical, observationType: '野外（国内）' }] };
  const insects = [collected, feeder];
  write('plant-details', {
    [canonical]: { name: canonical, aliases: [original], collectionInsects: [collected.name] },
    タカノツメ: { name: 'タカノツメ', family: 'ウコギ科', aliases: ['タカノツメ（樹木）'] },
  });
  write('hostplants', { [canonical]: [feeder.name] });
  write('flower-visit-plants', {});
  write('dead-leaf-plants', {});
  write('ylist-lite', { familiesMap: {}, ordersMap: {} });
  write('image-index', { names: [], exts: {} });
  for (const { collectionKey } of INSECT_SECTION_CONFIGS) write(collectionKey, collectionKey === 'beetles' ? insects : []);
  const site = createProfileRenderData(root);
  for (const locale of ['ja', 'en']) {
    const tree = site.getProfileData(collectionProfilePath(locale, 'plant', 'タカノツメ(樹木)'));
    assert.equal(tree.props.plantDetails.タカノツメ.family, 'ウコギ科');
    const plantProps = site.getProfileData(collectionProfilePath(locale, 'plant', canonical)).props;
    assert.deepEqual(plantProps.hostPlants[canonical], [feeder.name]);
    assert.ok(plantProps.beetles.some((insect) => insect.id === feeder.id));
    const insectProps = site.getProfileData(collectionProfilePath(locale, 'insect', collected.name)).props;
    assert.deepEqual(insectProps.plantDetails[canonical].aliases, [original]);
    assert.deepEqual(insectProps.hostPlants, {});
  }
});
