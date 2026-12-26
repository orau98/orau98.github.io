import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlantImages, preparePlantGalleryImages } from '../src/utils/plantGalleryImages.js';

const labelsOf = (images) => images.map(({ label }) => label);

test('写真の索引がないときは、写真なしとして扱う', () => {
  assert.deepEqual(getPlantImages('クヌギ', [], []), []);
  assert.deepEqual(getPlantImages('クヌギ', [], null), []);
  assert.deepEqual(getPlantImages('クヌギ', [], ['コナラ_葉表']), []);
});

test('部位の前の区切りが半角・全角・なしのどれでも、部位の名前を付ける', () => {
  const index = ['オニグルミ_葉表', 'アカガシ＿葉表', 'クヌギ樹皮'];
  assert.deepEqual(labelsOf(getPlantImages('オニグルミ', [], index)), ['葉表']);
  assert.deepEqual(labelsOf(getPlantImages('アカガシ', [], index)), ['葉表']);
  assert.deepEqual(labelsOf(getPlantImages('クヌギ', [], index)), ['樹皮']);
});

test('花、全体、その他の部位の順に並べ、決まった部位以外の写真も後ろに足す', () => {
  const index = ['ガマズミ＿葉表＿紅葉', 'ガマズミ_葉表', 'ガマズミ', 'ガマズミ_花'];
  assert.deepEqual(labelsOf(getPlantImages('ガマズミ', [], index)), ['花', '全体', '葉表', '葉表・紅葉']);
});

test('同じ部位の写真は1枚だけにし、植物名の写真を別名・学名の写真より優先する', () => {
  const index = ['Viburnum_dilatatum_花', 'アラゲガマズミ_花', 'ガマズミ_花', 'Viburnum_dilatatum_実'];
  const images = getPlantImages('ガマズミ', ['アラゲガマズミ'], index, 'Viburnum dilatatum Thunb.');
  assert.deepEqual(images.map(({ alt, slotKey }) => [alt, slotKey]), [
    ['ガマズミ (花)', 'ガマズミ::花'],
    ['ガマズミ (実)', 'ガマズミ::実'],
  ]);
  assert.equal(images[0].candidates[0], `/images/resized/plants/${encodeURIComponent('ガマズミ_花')}.1024.jpg`);
});

test('縮小版、元画像の順に試し、拡大表示では640pxの縮小版を使わない', () => {
  const [{ candidates, originalCandidates }] = getPlantImages('Quercus', [], ['Quercus']);
  assert.equal(candidates.length, 12);
  assert.deepEqual(candidates.slice(0, 6), [
    '/images/resized/plants/Quercus.1024.jpg', '/images/resized/plants/Quercus.1024.webp', '/images/resized/plants/Quercus.1024.avif',
    '/images/resized/plants/Quercus.640.jpg', '/images/resized/plants/Quercus.640.webp', '/images/plants/Quercus.jpg',
  ]);
  assert.equal(originalCandidates.length, 8);
  assert.deepEqual(originalCandidates.slice(2, 5), [
    '/images/resized/plants/Quercus.1024.avif', '/images/plants/Quercus.jpg', '/images/plants/Quercus.JPG',
  ]);
});

test('写真欄に渡すときも同じ枠の写真を除き、最初の候補から表示を始める', () => {
  const images = preparePlantGalleryImages([
    { slotKey: 'クヌギ::花', alt: 'クヌギ (花)', candidates: ['a.jpg', 'a.jpg', 'b.jpg'], originalCandidates: ['large.jpg'] },
    { slotKey: 'クヌギ::花', candidates: ['c.jpg'] },
    { slotKey: 'クヌギ::葉', src: 'd.jpg' },
  ], 'クヌギ');
  assert.deepEqual(images.map(({ id, candidates, modalSrc, candidateIndex, finalSrc }) => [id, candidates, modalSrc, candidateIndex, finalSrc]), [
    ['クヌギ (花)-0', ['a.jpg', 'b.jpg'], 'large.jpg', 0, 'a.jpg'],
    ['plant-2', ['d.jpg'], 'd.jpg', 0, 'd.jpg'],
  ]);
  assert.deepEqual(preparePlantGalleryImages(null), []);
});
