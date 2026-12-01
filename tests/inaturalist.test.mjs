import test from 'node:test';
import assert from 'node:assert/strict';
import { taxonQuery, matchTaxon, hostMapOptions, observationsLink, tileUrl } from '../src/utils/inaturalist.js';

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
