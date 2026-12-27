import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { attachPlantIdentificationKeys } from '../scripts/lib/plantIdentificationKeys.mjs';
import { buildHostPlantDataset, collectPlantPageNames } from '../scripts/lib/dataLiteBuilders.mjs';
import { splitPlantProfiles } from '../scripts/lib/dataLiteRecords.mjs';
import { buildPlantProfileMetaDescription, renderPlantProfileSections } from '../scripts/lib/meta/ja/plantProfile.mjs';
import { escapeHtml } from '../scripts/lib/meta/html.mjs';
import { buildSourceLabel, plantProfileReferences, plantProfileSourceLabels } from '../src/utils/plantProfileText.js';
import { buildPlantProfileFacts, plantProfilePresentation } from '../src/utils/plantProfileFacts.js';

const read = name => readFileSync(new URL(`../normalized_data/${name}`, import.meta.url), 'utf8');
const parse = name => Papa.parse(read(name), { header: true, skipEmptyLines: true }).data;
const profiles = parse('plant_profiles.csv');
const rows = attachPlantIdentificationKeys(profiles);
const reviewed = parse('plant_identification_keys.csv');
const species = parse('plant_species_identification.csv');
const { plantDetails } = buildHostPlantDataset([], JSON.parse(read('ylist-lite.json')), rows);

test('分布だけだった全414件に限定し、原本での識別範囲と分布の頁を保持する', () => {
  const ids = profiles.filter(p => p.distribution && !p.flower_period && !p.habitat &&
    !p.similar_taxa && !p.distinguishing_features).map(p => p.profile_id);
  assert.equal(ids.length, 414);
  assert.deepEqual(reviewed.map(r => r.profile_id).sort(), ids.sort());
  assert.deepEqual(rows.filter(p => p.identification).map(p => p.profile_id).sort(), ids);
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(reviewed, r => r.kind))
    .map(([kind, values]) => [kind, values.length])),
  { species_key: 331, species_account: 65, genus_key: 8, genus_account: 10 });
  const { plantDetailsLite, profileBuckets } = splitPlantProfiles(plantDetails);
  const names = new Set(collectPlantPageNames({}, plantDetails));
  const present = new Map();
  for (const [name, detail] of Object.entries(plantDetailsLite)) {
    const profile = profileBuckets[detail.profile - 1]?.[name];
    if (!profile?.identification) continue;
    const key = profile.identification;
    assert.ok(names.has(name), name);
    assert.equal(key.name, profile.sourcePlantName || name);
    assert.ok(!present.has(key.name));
    present.set(key.name, profile);
    const { paragraphs, fields } = plantProfilePresentation(buildPlantProfileFacts(profile, false), false);
    assert.equal(paragraphs.join('\n'), key.text);
    assert.deepEqual(fields.map(f => f.key), ['distribution']);
    const html = renderPlantProfileSections(name, { profile });
    assert.ok(html.includes(paragraphs[0]) && html.indexOf(paragraphs[0]) < html.indexOf('<dt>'));
    const references = plantProfileReferences(profile);
    assert.equal(references.at(-1).source, profile.source);
    const notes = references.flatMap(ref => ref.notes);
    assert.equal(notes.length, 2);
    assert.ok(notes.every(note => html.includes(note)));
    assert.ok(key.kind.startsWith('species_'));
    assert.doesNotMatch(html, /属の特徴/);
  }
  assert.equal(present.size, ids.length);
  for (const row of reviewed) {
    const profile = present.get(row.plant_name);
    assert.equal(profile.source, row.source);
    assert.equal(profile.identification.distributionPage, row.distribution_printed_page);
    if (row.kind.startsWith('genus_')) {
      assert.equal(profile.identification.kind, 'species_reference');
      assert.notEqual(profile.identification.text, row.text);
    } else {
      assert.equal(profile.identification.kind, row.kind);
      assert.equal(profile.identification.text, row.text);
      assert.equal(profile.identification.printedPage, row.printed_page);
      assert.equal(plantProfileReferences(profile).length, 1);
    }
  }
});

test('別文献の18種は学名を照合し、見分け方の原資料と分布の書誌を別々に表示する', () => {
  const target = reviewed.filter(row => row.kind.startsWith('genus_'));
  assert.equal(species.length, 18);
  assert.deepEqual(species.map(r => r.profile_id).sort(), target.map(r => r.profile_id).sort());
  for (const row of species) {
    const original = target.find(r => r.profile_id === row.profile_id);
    const profile = plantDetails[row.plant_name].profile;
    const key = profile.identification;
    assert.equal(key.text, row.text);
    assert.equal(key.printedPage, undefined);
    assert.equal(key.reference.printedPage, row.printed_page);
    const refs = plantProfileReferences(profile);
    assert.equal(refs.length, 2);
    assert.equal(refs[0].source, row.source);
    assert.equal(refs[0].url, row.url);
    assert.match(refs[0].notes[0], /^見分け方/);
    if (row.printed_page) assert.ok(refs[0].notes[0].includes(row.printed_page + '頁'));
    if (row.pdf_page) assert.equal(new URL(row.url).hash, '#page=' + row.pdf_page);
    assert.equal(refs[1].source, original.source);
    assert.deepEqual(refs[1].notes, [`分布　${original.distribution_printed_page}頁（${row.plant_name}の種別解説）`]);
    const english = plantProfileReferences(profile, true);
    assert.match(english[0].notes[0], /^Identification/);
    assert.match(english[1].notes[0], /^Distribution/);
    const html = renderPlantProfileSections(row.plant_name, { profile });
    assert.ok(html.includes(`href="${escapeHtml(row.url)}"`));
    assert.ok(html.includes(escapeHtml(row.source)));
    const labels = plantProfileSourceLabels(profile);
    assert.equal(labels.length, 2);
    assert.ok(labels[0].startsWith(row.source));
    assert.equal(labels[1], `${original.source} p.${original.distribution_printed_page}`);
    assert.doesNotMatch(buildPlantProfileMetaDescription(row.plant_name, profile), /見分け方・分布を『日本の野生植物/);
  }
  const changed = profiles.map(p => p.plant_name === 'イチイ' ? { ...p, scientific_name: 'Taxus baccata' } : p);
  assert.throws(() => attachPlantIdentificationKeys(changed), /種別資料/);
});

test('アカガシは葉の見分け方を二段落で示し、出典を1冊にまとめる', () => {
  const profile = plantDetails.アカガシ.profile;
  const view = plantProfilePresentation(buildPlantProfileFacts(profile, false), false);
  assert.equal(view.heading, '特徴');
  assert.equal(view.paragraphs.length, 2);
  assert.match(view.paragraphs[0], /鋸歯.*葉の裏/);
  assert.match(view.paragraphs[1], /ハナガガシやツクバネガシ.*傾向/);
  assert.equal(buildSourceLabel(profile), '日本の野生植物 第1巻 p.560・562');
  assert.deepEqual(plantProfileReferences(profile), [{
    source: '日本の野生植物 第1巻',
    notes: ['葉の見分け方　560頁（コナラ属の検索表）', '分布　562頁（アカガシの種別解説）'],
  }]);
  assert.match(plantProfileReferences(profile, true)[0].notes[0], /Leaves.*560/);
});

test('原典の但し書き、測定値の疑義と採集記録の扱いを保持する', () => {
  const profile = plantDetails.ヒゴウコギ.profile;
  const html = renderPlantProfileSections('ヒゴウコギ', { profile });
  assert.match(html, /不完全な標本.*実体は不明/);
  assert.match(html, /<dt>採集記録<\/dt>\s*<dd>熊本県五家荘で1957年/);
  assert.doesNotMatch(html, /2か所|その後の記録|<dt>分布/);
  assert.doesNotMatch(plantDetails.チャイロテンツキ.profile.identification.text, /鱗片/);
  assert.doesNotMatch(plantDetails.ヤマアジサイ.profile.identification.text, /cm/);
});

test('和名・属・巻・分布の根拠、重複ID、既存の識別文との競合を検出する', () => {
  const target = profiles.find(p => p.plant_name === 'アカガシ');
  for (const edit of [{ plant_name: 'ハナガガシ' }, { genus_jp: 'シイ属' }, { source: '日本の野生植物 第2巻' },
    { printed_page: '560' }, { distinguishing_features: '既存の比較' }]) {
    assert.throws(() => attachPlantIdentificationKeys(profiles.map(p => p === target ? { ...p, ...edit } : p)));
  }
  assert.throws(() => attachPlantIdentificationKeys([...profiles, target]));
  assert.throws(() => attachPlantIdentificationKeys(profiles.filter(p => p !== target)));
});
