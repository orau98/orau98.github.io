import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hostMapOptions, plantMapSubject, resolveTaxon, taxonQuery } from '../src/utils/inaturalist.js';

const { plants } = JSON.parse(readFileSync(new URL('../normalized_data/ylist-lite.json', import.meta.url)));
const plant = (id, name, rank) => ({ id, name, rank, ancestor_ids: [47126], is_active: true });

test('the four recorded hosts of Hypena trigonalis resolve to separate map subjects with explicit scope', async t => {
  const akaso = plant(437760, 'Boehmeria silvestrii', 'species');
  const ramie = plant(159288, 'Boehmeria nivea', 'species');
  const karamushi = plant(448045, 'Boehmeria nivea nipononivea', 'variety');
  const taiwan = plant(764815, 'Boehmeria formosana', 'species');
  const walnut = plant(122793, 'Juglans ailantifolia', 'species');
  const byId = new Map([ramie, karamushi, walnut].map(taxon => [String(taxon.id), taxon]));
  const byName = {
    [akaso.name]: [plant(1030103, 'Boehmeria japonica silvestrii', 'variety'), akaso],
    [taiwan.name]: [taiwan],
    'Boehmeria nivea candicans': [], 'Boehmeria nivea concolor nipononivea': [],
    'Juglans mandshurica sachalinensis': [],
  };
  t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    const id = byId.get(url.pathname.split('/').at(-1));
    const results = id ? [id] : byName[url.searchParams.get('q')];
    assert.ok(results, 'Unexpected taxon request: ' + url);
    return Response.json({ total_results: results.length, results });
  });
  const labels = ['ラミー', 'カラムシ', 'タイワントリアシ', 'アカソ'];
  const expected = [{ ...ramie, speciesWide: true }, karamushi, taiwan, akaso];
  const hosts = hostMapOptions({ hostPlants: labels }, [], plants);
  assert.deepEqual(hosts.map(host => host.label), labels);
  for (const [i, host] of hosts.entries()) {
    for (const subject of [host, plantMapSubject(host.label, plants, plants[host.label]?.scientificName)]) {
      assert.deepEqual(await resolveTaxon(taxonQuery(subject), 'plant', undefined, subject.label), expected[i]);
    }
  }
  const subject = plantMapSubject('オニグルミ', plants);
  assert.deepEqual(await resolveTaxon(taxonQuery(subject), 'plant', undefined, subject.label), walnut);
});

test('matching a change of infraspecific rank also works without Japanese names', async t => {
  const variety = plant(1114995, 'Pieris japonica japonica', 'variety');
  t.mock.method(globalThis, 'fetch', async input => {
    const params = new URL(input).searchParams;
    assert.ok(params.get('rank').split(',').includes('variety'));
    const results = [plant(10, 'Pieris floribunda japonica', 'variety'), variety];
    return Response.json({ total_results: results.length, results });
  });
  assert.deepEqual(await resolveTaxon({ name: variety.name, rank: 'subspecies' }, 'plant'), variety);
});

test('catalogue and iNaturalist must independently agree on an alternative Japanese name', async t => {
  const good = plant(1, 'Acer palmatum', 'species');
  const other = plant(2, 'Acer amoenum', 'species');
  const examples = [
    { label: 'イロハカエデ', taxa: [good], expected: good.id },
    { label: 'タカオモミジ', taxa: [other], expected: undefined },
    { label: 'コハモミジ', taxa: [good, other], expected: undefined },
    { label: 'タカオカエデ', taxa: [{ ...good, preferred_common_name: 'タカオカエデ' }, other], expected: undefined },
    { label: 'イロハモミジ', taxa: [{ ...good, is_active: false }], expected: undefined },
  ];
  t.mock.method(globalThis, 'fetch', async input => {
    const label = new URL(input).searchParams.get('q');
    const results = examples.find(row => row.label === label).taxa.map(taxon => ({ ...taxon, matched_term: label }));
    return Response.json({ total_results: results.length, results });
  });
  for (const { label, expected } of examples) {
    const query = taxonQuery({ kind: 'plant', label, aliasCandidate: good.name });
    assert.equal((await resolveTaxon(query, 'plant', undefined, label))?.id, expected);
  }
});
