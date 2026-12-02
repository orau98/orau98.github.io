import test from 'node:test';
import assert from 'node:assert/strict';
import { taxonQuery, matchTaxon, resolveTaxon, hostMapOptions, plantMapSubject, observationsLink, tileUrl } from '../src/utils/inaturalist.js';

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
  const invalid = [{ ...good, ancestor_ids: [47126] }, { ...good, is_active: false }, { ...good, rank: 'subspecies' }, { ...good, name: 'Papilio machaon' }];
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
