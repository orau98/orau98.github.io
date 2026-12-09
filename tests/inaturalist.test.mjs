import test from 'node:test';
import assert from 'node:assert/strict';
import { taxonQuery, matchTaxon, resolveTaxon, hostMapOptions, plantMapSubject, observationSummary, observationsLink, tileUrl } from '../src/utils/inaturalist.js';

test('the domestic count and viewport come from the same filtered observations', async t => {
  const bounds = { swlat: 24.3, swlng: 123.8, nelat: 24.3, nelng: 123.8 };
  const samples = [
    { total_results: 3, total_bounds: bounds },
    { total_results: 0, total_bounds: bounds },
    { total_results: 2 },
    { total_results: 1, total_bounds: { ...bounds, swlng: null } },
    { total_results: 4, total_bounds: { ...bounds, nelat: 22 } },
  ];
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('place_id'), '6737');
    assert.equal(params.get('mappable'), 'true');
    assert.equal(params.get('per_page'), '0');
    assert.equal(params.get('return_bounds'), 'true');
    return Response.json({ ...samples[Number(params.get('taxon_id'))], results: [] });
  });
  for (const [id, sample] of samples.entries()) {
    assert.deepEqual(await observationSummary(id), { count: sample.total_results, extent: id === 0 ? [[24.3, 123.8], [24.3, 123.8]] : null });
  }
});

test('insect authorities and subgenera are removed while subspecies and uncertain identifications stay distinct', () => {
  const query = scientificName => taxonQuery({ kind: 'insect', scientificName });
  assert.deepEqual(query('Papilio xuthus Linnaeus, 1767'), { name: 'Papilio xuthus', rank: 'species' });
  assert.deepEqual(query('Cassida (Cassida) viridis japonica Yasutomi'), { name: 'Cassida viridis japonica', rank: 'subspecies' });
  assert.equal(query('Papilio sp.'), null);
  assert.equal(query('Papilio cf. xuthus'), null);
});

test('plant ranks and hybrid signs are preserved', () => {
  const query = scientificName => taxonQuery({ kind: 'plant', scientificName });
  assert.deepEqual(query('Phellodendron amurense var. amurense'), { name: 'Phellodendron amurense amurense', rank: 'variety' });
  assert.deepEqual(query('Cerasus × yedoensis'), { name: 'Cerasus × yedoensis', rank: 'hybrid' });
  assert.deepEqual(query('Cornus florida L.'), { name: 'Cornus florida', rank: 'species' });
  assert.deepEqual(query('Saurauia tristyla DC. var. oldhamii (Hemsl.) Finet et Gagnep.'), { name: 'Saurauia tristyla oldhamii', rank: 'variety' });
  assert.equal(query('Salix'), null);
  assert.equal(query('Citrus Natsudaidai Group'), null);
});

test('taxon matching requires a unique active match of the expected rank and ancestry', () => {
  const q = { name: 'Papilio xuthus', rank: 'species' };
  const good = { name: q.name, rank: q.rank, is_active: true, ancestor_ids: [47158], id: 145586 };
  const invalid = [{ ...good, ancestor_ids: [47126] }, { ...good, is_active: false }, { ...good, id: String(good.id) },
    { ...good, rank: 'subspecies' }, { ...good, name: 'Papilio machaon' }];
  assert.equal(matchTaxon([...invalid, good], q, 'insect'), good);
  assert.equal(matchTaxon([good, { ...good, id: 2 }], q, 'insect'), null);
  assert.equal(matchTaxon(invalid, q, 'insect'), null);
});

test('missing plant names require an exact Japanese common name and exclude collective or ambiguous labels', () => {
  const q = taxonQuery({ kind: 'plant', label: 'サンショウ' });
  assert.equal(q.vernacular, true);
  const taxon = { name: 'Zanthoxylum piperitum', rank: 'species', is_active: true, ancestor_ids: [47126], id: 332459, preferred_common_name: 'サンショウ' };
  assert.equal(matchTaxon([taxon], q, 'plant'), taxon);
  assert.equal(matchTaxon([{ ...taxon, preferred_common_name: 'カラスザンショウ' }], q, 'plant'), null);
  assert.equal(taxonQuery({ kind: 'plant', label: 'タカノツメ' }), null);
  assert.equal(taxonQuery({ kind: 'plant', label: 'サクラ類', scientificName: 'Prunus serrulata' }), null);
});

test('host comparison uses the host record, distinguishing flower visitors, substrates and homonyms', () => {
  const options = hostMapOptions({ hostPlants: ['アザミ'], hostPlantsDetailed: [
    { name: 'アザミ', isFlowerVisit: true }, { name: '朽ち木', resourceType: 'substrate' },
    { name: 'タカノツメ', family: 'ナス科' }, { name: 'タカノツメ', family: 'ナス科' },
  ] }, [], { 'トウガラシ': { scientificName: 'Capsicum annuum' } });
  assert.deepEqual(options, [{ key: 'トウガラシ', label: 'トウガラシ', kind: 'plant', scientificName: 'Capsicum annuum' }]);
  assert.deepEqual(hostMapOptions({ hostPlantsDetailed: [{ name: 'アザミ', isFlowerVisit: true }], hostPlants: ['アザミ'] }, [], {}), []);
});

test('family and order hosts use the same catalogue rank on insect and plant maps', () => {
  const details = {
    ミカン科: { family: 'ミカン科', scientificName: '' },
    カラタチ: { familyName: 'ミカン科', familyLatin: 'Rutaceae', order: 'ムクロジ目', orderLatin: 'SAPINDALES', scientificName: 'Citrus trifoliata' },
  };
  const [host] = hostMapOptions({ hostPlants: ['ミカン科'] }, [], details);
  assert.deepEqual(host, plantMapSubject('ミカン科', details));
  const q = taxonQuery(host);
  assert.deepEqual(q, { name: 'Rutaceae', rank: 'family' });
  assert.deepEqual(taxonQuery(plantMapSubject('ムクロジ目', details)), { name: 'Sapindales', rank: 'order' });
  const family = { id: 50623, name: 'Rutaceae', rank: 'family', ancestor_ids: [47126], is_active: true };
  assert.equal(matchTaxon([{ ...family, rank: 'species' }, family], q, 'plant'), family);
  assert.ok(observationsLink(family.id).includes('taxon_id=50623&place_id=6737'));
});

test('genus names and higher taxa without a unique catalogue mapping require exact rank-specific matches', () => {
  const query = (label, details = {}) => taxonQuery(plantMapSubject(label, details));
  assert.deepEqual(query('Citrus属'), { name: 'Citrus', rank: 'genus' });
  const q = query('ミカン属');
  assert.deepEqual(q, { name: 'ミカン属', rank: 'genus', vernacular: true });
  const genus = { id: 54297, name: 'Citrus', rank: 'genus', matched_term: 'ミカン属', ancestor_ids: [47126], is_active: true };
  assert.equal(matchTaxon([genus], q, 'plant'), genus);
  assert.equal(matchTaxon([{ ...genus, rank: 'species' }], q, 'plant'), null);
  assert.equal(matchTaxon([{ ...genus, matched_term: 'ワンピ属' }], q, 'plant'), null);
  assert.deepEqual(query('ユリ科', { a: { family: 'ユリ科', familyLatin: 'Liliaceae' }, b: { family: 'ユリ科', familyLatin: 'Asparagaceae' } }),
    { name: 'ユリ科', rank: 'family', vernacular: true });
  for (const label of ['ミカン科の一種', 'ミカン亜科', 'ミカン属およびリンゴ属']) assert.equal(query(label), null);
});

test('Japanese genus lookup searches the stem and verifies the full name in the response', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('q'), 'ミカン');
    assert.equal(params.get('rank'), 'genus');
    assert.equal(params.get('taxon_id'), '47126');
    assert.equal(params.get('locale'), 'ja');
    return Response.json({ total_results: 1, results: [{ name: 'Citrus', preferred_common_name: 'ミカン属', is_active: true, rank: 'genus', ancestor_ids: [47126], id: 54297 }] });
  });
  const taxon = await resolveTaxon(taxonQuery(plantMapSubject('ミカン属')), 'plant');
  assert.equal(taxon.id, 54297);
});

test('grid, point and Explore links target the same taxon and Japanese mappable observations', () => {
  const bounds = { swlat: 34.4, swlng: 139, nelat: 35.4, nelng: 140 };
  for (const url of [tileUrl(145586, 'insect', 'grid'), tileUrl(145586, 'insect', 'points'), observationsLink(145586, bounds)]) {
    const params = new URL(url).searchParams;
    assert.equal(params.get('taxon_id'), '145586');
    assert.equal(params.get('place_id'), '6737');
    assert.equal(params.get('mappable'), 'true');
  }
  const explore = new URL(observationsLink(145586, bounds));
  assert.equal(explore.searchParams.get('swlat'), '34.40000');
  assert.equal(explore.searchParams.get('verifiable'), 'any');
});

function plantTaxon(id, name, rank, commonName) {
  return { id, name, rank, ...(commonName && { preferred_common_name: commonName }), is_active: true, ancestor_ids: [47126] };
}

function mockTaxonSearch(t, responses) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url).searchParams;
    const q = params.get('q');
    calls.push(q);
    assert.equal(params.get('taxon_id'), '47126');
    if (/^[ァ-ヶー]+$/u.test(q)) assert.equal(params.get('locale'), 'ja');
    assert.ok(Object.hasOwn(responses, q), 'unexpected search: ' + q);
    const response = responses[q];
    return Response.json(Array.isArray(response) ? { total_results: response.length, results: response } : response);
  });
  return calls;
}

test('Mizunara on plant and insect pages resolves to its active, narrow variety', async t => {
  const narrow = plantTaxon(1609986, 'Quercus mongolica crispula', 'variety', 'Japanese oak');
  const calls = mockTaxonSearch(t, { 'Quercus mongolica crispula': [narrow] });
  const details = { ミズナラ: { scientificName: 'Quercus crispula var. crispula' } };
  const [host] = hostMapOptions({ hostPlants: ['ミズナラ'] }, [], details);
  for (const subject of [host, plantMapSubject('ミズナラ', details), plantMapSubject('ミズナラ', {}, 'Quercus crispula Blume')]) {
    const taxon = await resolveTaxon(taxonQuery(subject), 'plant', undefined, subject.label);
    assert.deepEqual(taxon, narrow);
    assert.equal(new URL(observationsLink(taxon.id)).searchParams.get('taxon_id'), '1609986');
  }
  assert.deepEqual(calls, ['Quercus mongolica crispula']);
});

test('Asebi uses the named variety even when the source calls it a subspecies', async t => {
  const variety = plantTaxon(1114995, 'Pieris japonica japonica', 'variety', 'アセビ');
  mockTaxonSearch(t, { 'Pieris japonica japonica': [], アセビ: [
    plantTaxon(127181, 'Pieris japonica', 'species', 'アセビ(広義)'), variety,
    { ...variety, id: 2, ancestor_ids: [47158] }, { ...variety, id: 3, is_active: false },
  ] });
  assert.deepEqual(await resolveTaxon({ name: variety.name, rank: 'subspecies' }, 'plant', undefined, 'アセビ'), variety);
});

test('the exact variety wins even with no observations or Japanese common name', async t => {
  const variety = { ...plantTaxon(1663490, 'Phellodendron amurense amurense', 'variety'), observations_count: 0 };
  mockTaxonSearch(t, { 'Phellodendron amurense amurense': [
    plantTaxon(441997, 'Phellodendron amurense wilsonii', 'variety'), variety,
  ] });
  assert.deepEqual(await resolveTaxon({ name: variety.name, rank: 'variety' }, 'plant', undefined, 'キハダ'), variety);
});

test('only nominotypical plants can show explicitly species-wide records', async t => {
  const parent = plantTaxon(67539, 'Clerodendrum trichotomum', 'species', 'クサギ');
  mockTaxonSearch(t, { 'Clerodendrum trichotomum trichotomum': [], 'Clerodendrum trichotomum esculentum': [], クサギ: [
    plantTaxon(42, 'Clerodendrum bungei', 'species', 'ボタンクサギ'), parent,
  ] });
  const resolve = name => resolveTaxon({ name, rank: 'variety' }, 'plant', undefined, 'クサギ');
  assert.deepEqual(await resolve('Clerodendrum trichotomum trichotomum'), { ...parent, speciesWide: true });
  assert.equal(await resolve('Clerodendrum trichotomum esculentum'), null);
});

test('nested botanical ranks preserve distinct intermediate names and the final rank', () => {
  const q = scientificName => taxonQuery({ kind: 'plant', scientificName });
  assert.deepEqual(q('Quercus serrata subsp. serrata var. serrata'), { name: 'Quercus serrata serrata', rank: 'variety' });
  assert.deepEqual(q('Boehmeria nivea var. concolor f. nipononivea'), { name: 'Boehmeria nivea concolor nipononivea', rank: 'form' });
});

test('a Japanese-only plant label can name a variety but ambiguous names remain unresolved', () => {
  const query = taxonQuery({ kind: 'plant', label: 'ミズナラ' });
  const variety = plantTaxon(1609986, 'Quercus mongolica crispula', 'variety', 'ミズナラ');
  const parent = plantTaxon(1, 'Quercus mongolica', 'species', 'ミズナラ（広義）');
  assert.equal(matchTaxon([parent, variety], query, 'plant'), variety);
  assert.equal(matchTaxon([variety, { ...parent, preferred_common_name: 'ミズナラ' }], query, 'plant'), null);
});

test('a matching scientific name at another rank takes precedence over a reviewed plant ID', async t => {
  const name = 'Boehmeria nivea candicans';
  const subspecies = plantTaxon(1, name, 'subspecies');
  const calls = mockTaxonSearch(t, { [name]: [subspecies] });
  assert.deepEqual(await resolveTaxon({ name, rank: 'variety' }, 'plant', undefined, 'ラミー'), subspecies);
  assert.deepEqual(calls, [name]);
});

test('multiple matches at another rank stop the lookup before a reviewed ID or common name', async t => {
  const name = 'Boehmeria nivea concolor nipononivea';
  const calls = mockTaxonSearch(t, { [name]: [plantTaxon(1, name, 'variety'), plantTaxon(2, name, 'subspecies')] });
  assert.equal(await resolveTaxon({ name, rank: 'form' }, 'plant', undefined, 'カラムシ'), null);
  assert.deepEqual(calls, [name]);
});

test('an incomplete scientific search can confirm a narrow Japanese match but cannot fall back to the parent species', async t => {
  const name = 'Boehmeria nivea nivea';
  const query = { name, rank: 'variety' };
  const narrow = plantTaxon(1, name, 'variety');
  const narrowWithName = { ...narrow, preferred_common_name: 'ナンバンカラムシ' };
  const calls = mockTaxonSearch(t, {
    [name]: { total_results: 2, results: [narrow] },
    'ラミー': [plantTaxon(2, 'Boehmeria nivea', 'species', 'ラミー')],
    'ナンバンカラムシ': [narrowWithName],
  });
  assert.equal(await resolveTaxon(query, 'plant', undefined, 'ラミー'), null);
  assert.deepEqual(await resolveTaxon(query, 'plant', undefined, 'ナンバンカラムシ'), narrowWithName);
  assert.deepEqual(calls, [name, 'ラミー', 'ナンバンカラムシ']);
});

test('an incomplete Japanese search cannot establish a species-wide match', async t => {
  const name = 'Quercus serrata serrata';
  const parent = plantTaxon(1, 'Quercus serrata', 'species', 'コナラ');
  const calls = mockTaxonSearch(t, { [name]: [], 'コナラ': { total_results: 2, results: [parent] } });
  assert.equal(await resolveTaxon({ name, rank: 'variety' }, 'plant', undefined, 'コナラ'), null);
  assert.deepEqual(calls, [name, 'コナラ']);
});

test('an insect subspecies cannot use a different rank or trigger a Japanese plant lookup', async t => {
  const name = 'Papilio helenus nicconicolens';
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url).searchParams;
    calls.push(params.get('q'));
    assert.equal(params.get('taxon_id'), '47158');
    const taxon = { id: 1, name, rank: 'variety', is_active: true, ancestor_ids: [47158] };
    return Response.json({ total_results: 1, results: [taxon] });
  });
  assert.equal(await resolveTaxon({ name, rank: 'subspecies' }, 'insect', undefined, 'モンキアゲハ'), null);
  assert.deepEqual(calls, [name]);
});
