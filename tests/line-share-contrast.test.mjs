import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const luminance = (hex) => {
  const rgb = hex.match(/../g).map(value => parseInt(value, 16) / 255);
  return rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
};
const contrast = (a, b) => {
  const one = luminance(a);
  const two = luminance(b);
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
};

const readSource = (name) => fs.readFileSync(new URL(`../src/${name}.jsx`, import.meta.url), 'utf8');

test('LINE share text has at least 4.5:1 contrast on both normal and hover backgrounds', () => {
  // 昆虫・植物のページは同じ共有欄を使う
  for (const page of ['HostPlantDetail', 'MothDetail']) {
    assert.match(readSource(page), /<DetailShareSection\b/, page + ' share section');
  }
  const link = readSource('components/DetailShareSection').match(/<a\s+href=\{shareLineUrl\}[\s\S]*?className="([^"]+)"/);
  assert.ok(link, 'LINE link');
  const color = link[1].match(/\btext-\[#([0-9a-f]{6})\]/i)?.[1];
  assert.ok(color, 'explicit text color');
  assert.ok(contrast(color, '06c755') >= 4.5);
  assert.ok(contrast(color, '05b04c') >= 4.5);
  assert.match(link[1], /bg-\[#06C755\]/);
  assert.match(link[1], /hover:bg-\[#05b04c\]/);
});
