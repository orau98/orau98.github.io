import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSugi, projectSugi, projectFollowupHosts, notesBeforeSugi } from '../scripts/lib/sugi1987.mjs';
import { getCompactReferenceMeta } from '../src/utils/sourceLinks.js';
import { isGenerationStatement } from '../src/utils/insectGenerations.js';
import { buildInsectDetailNotes, parseInsectDetailSeason } from '../src/utils/insectDetailNotes.js';
import { getDetailHostNames } from '../src/utils/relatedInsects.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import fs from 'node:fs';
import Papa from 'papaparse';

test('杉編（1987）の承認記録だけを正本の学名・和名・植物科・冊子頁に照合する', () => {
  assert.deepEqual(checkSugi(), { notes: 965, hosts: 190, relatedHosts: 31 });
  const { notes, hosts } = projectSugi();
  const plum = [...notes.values()].find(row => row.insect_id === 'species-1553');
  assert.ok(plum && !plum.content.includes('9月'));
  const cite = getCompactReferenceMeta(plum.reference);
  assert.equal(cite.location, 'p. 13');
  assert.equal(cite.publication, '日本産蛾類生態図鑑');
  assert.equal(cite.link, 'https://ndlsearch.ndl.go.jp/books/R100000002-I000002033399');
  const plants = [...hosts.values()];
  assert.ok(plants.some(r => r.insect_id === 'species-4465' && r.plant_name === 'トベラ'));
  assert.ok(!plants.some(r => r.insect_id === 'species-1573' && ['クワ', 'アザミ'].includes(r.plant_name)));
  assert.equal(notesBeforeSugi(notes).size, 0);
  const altered = new Map(notes);
  altered.set(plum.record_id, { ...plum, page: '14' });
  assert.throws(() => notesBeforeSugi(altered));
  altered.delete(plum.record_id);
  assert.throws(() => notesBeforeSugi(altered));
  assert.throws(() => notesBeforeSugi(new Map([...notes, ['extra', { ...plum, record_id: 'extra' }]])));
});

test('追加した幼虫食草は種ページに表示され、幼虫の観察月は成虫の出現期に入らない', () => {
  const { notes, hosts } = projectSugi();
  for (const [id, host] of projectFollowupHosts()) hosts.set(id, host);
  const ids = new Set([...notes.values(), ...hosts.values()].map(r => r.insect_id));
  const insects = Papa.parse(fs.readFileSync(new URL('../normalized_data/insects.csv', import.meta.url), 'utf8'),
    { header: true, skipEmptyLines: true }).data.filter(r => ids.has(r.insect_id));
  const projected = convertNormalizedDataToStandardFormat(insects, [...hosts.values()], [...notes.values()]);
  const byId = new Map(projected.moths.map(r => [r.id, r]));
  assert.equal(byId.size, ids.size);
  for (const host of hosts.values()) {
    assert.ok(getDetailHostNames(byId.get(host.insect_id)).includes(host.plant_name), host.record_id);
  }
  const emergenceBySpecies = new Map([
    ['species-3787', [3, 4]], ['species-5386', [6]], ['species-5620', [5]],
  ]);
  for (const insect of byId.values()) {
    for (const record of buildInsectDetailNotes(insect).seasonRecords) {
      if (/成虫/.test(record.content)) continue;
      // 年間の回数だけを記した行には月を割り当てない。
      const label = insect.id + ' ' + record.content;
      if (emergenceBySpecies.has(insect.id)) {
        assert.match(record.content, /羽化する。$/, label);
        assert.doesNotMatch(record.content, /幼虫|蛹化/, label);
        const emergence = parseInsectDetailSeason([record.content]);
        assert.deepEqual(emergence.months, emergenceBySpecies.get(insect.id), label);
        assert.deepEqual(emergence.fuzzyMonths, [], label);
        continue;
      }
      if (['species-5757', 'species-5759', 'species-5760'].includes(insect.id)) {
        assert.match(record.content, /^(?:年1化で、)?翌年の夏に羽化する。$/, label);
        const emergence = parseInsectDetailSeason([record.content]);
        assert.deepEqual(emergence.months, [], label);
        assert.deepEqual(emergence.fuzzyMonths, [6, 7, 8], label);
        continue;
      }
      assert.ok(isGenerationStatement(record.content), label);
      const { months, fuzzyMonths } = parseInsectDetailSeason([record.content]);
      assert.deepEqual([...months, ...fuzzyMonths], [], label);
      assert.doesNotMatch(record.content, /幼虫|終齢|卵|蛹|飼育|月/, label);
    }
  }
});

test('原図鑑と別出典を区別し、未同定の個体や未確認の食樹を転記しない', () => {
  const { hosts, notes } = projectSugi();
  const related = Array.from(projectFollowupHosts().values());
  assert.equal(notes.has('note-sugi1987-p019-01'), false);
  assert.equal(notes.has('note-sugi1987-p076-02'), false);
  assert.equal(notes.get('note-sugi1987-p017-02').insect_id, 'species-1528');
  assert.equal(notes.get('note-sugi1987-p210-05').insect_id, 'species-5782');
  assert.equal(getCompactReferenceMeta(notes.get('note-sugi1987-p067-06').reference).location, 'pp. 67-68');
  assert.equal(hosts.get('host-sugi1987-p156-04-1').reference, '日本産蛾類生態図鑑 pp. 156-157');
  assert.equal(hosts.get('host-sugi1987-p127-01-1').plant_name, 'アサガオ');
  assert.ok(![...hosts.values()].some(h => h.insect_id === 'species-1537'));
  const natada = related.filter(h => h.insect_id === 'species-1537');
  assert.equal(natada.length, 13);
  assert.equal(new Set(natada.map(h => h.plant_family)).size, 11);
  assert.ok(natada.some(h => h.plant_name === 'ヒサカキ'));
  assert.ok(!related.some(h => h.insect_id === 'species-4717' && h.plant_name === 'カシワ'));
  const ledger = JSON.parse(fs.readFileSync(new URL('../data/source_audits/sugi-1987-followup.json', import.meta.url)));
  for (const entry of ledger.records) {
    const citation = getCompactReferenceMeta(entry.reference);
    assert.equal(citation.key, entry.source_key);
    // Exact successor for the verified original article PDF; retain the historical ledger.
    if (entry.origin_id === 'p115-02') {
      assert.equal(entry.source_key, 'sohn-yen-2005-epipleminae');
      assert.equal(entry.reference, 'Sohn & Yen (2005) Epipleminae');
      assert.equal(entry.url, 'https://zoolstud.sinica.edu.tw/Journals/44.1/44.pdf#page=22');
      assert.equal(citation.link, 'https://zoolstud.sinica.edu.tw/JournalsO/44/44-01-10.pdf#page=22');
    } else if (entry.origin_id === 'p176-02') {
      assert.equal(entry.source_key,'pogue-schaefer-2007-lymantria');
      assert.equal(entry.reference,'Pogue & Schaefer (2007) Lymantria');
      assert.equal(entry.url,'https://www.fs.usda.gov/foresthealth/technology/pdfs/Pogue_Lymantria_web.pdf#page=113');
      assert.equal(entry.locator,'p.102 Lymantria lucescens, Food Plants（PDF 113頁）');
      assert.equal(citation.link,'https://web.archive.org/web/20220817142432/https://www.fs.usda.gov/foresthealth/technology/pdfs/Pogue_Lymantria_web.pdf#page=113');
    } else {
      assert.equal(citation.link, entry.url);
    }
  }
});
