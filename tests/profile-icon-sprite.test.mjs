import assert from 'node:assert/strict';
import test from 'node:test';
import { createProfileIconSprite } from '../scripts/lib/profileIconSprite.mjs';

const path = '<path d="M5 5L10 12L19 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>';
const box = 'viewBox="0 0 24 24"';
const frame = 'class="h-5 w-5" aria-hidden="true" fill="none"';
const icon = (content = path, outer = frame) => `<svg ${box} ${outer}>${content}</svg>`;

test('reuses shape geometry independently of the icon frame and document order', () => {
  const sprite = createProfileIconSprite('/assets/icons.svg?v=1&b=2');
  const wider = 'width="80" height="40" fill="red"';
  const first = sprite.compact(icon());
  const second = sprite.compact(icon(path, wider));
  const id = /#(i\w+)"/.exec(first)[1];
  assert.equal(first, `<svg ${frame}><use href="/assets/icons.svg?v=1&amp;b=2#${id}"/></svg>`);
  assert.equal(second, `<svg ${wider}><use href="/assets/icons.svg?v=1&amp;b=2#${id}"/></svg>`);
  assert.equal(sprite.svg(), `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="${id}" ${box}>${path}</symbol></svg>`);
  assert.equal(sprite.compact(icon(path, `xmlns="http://www.w3.org/2000/svg" ${frame}`)), first);
  assert.equal(sprite.compact(first), first);
  const other = createProfileIconSprite('/i.svg');
  assert.ok(other.compact(icon(path, wider)).includes('#' + id));
});

test('leaves accessible images, complex artwork, external dependencies and auto-sized icons inline', () => {
  const sprite = createProfileIconSprite('/i.svg');
  for (const original of [
    icon(path, 'class="w-5 h-auto"'),
    icon(path, frame + ' aria-label="Heron"'),
    icon(path, 'width="3em" height="2em" role="img"'),
    icon('<title>意味を持つ図</title>' + path),
    icon('<path class="diagram" d="M0 0"></path>'),
    icon('<g id="note">' + path + '</g>'),
    icon('<path fill="url(#gradient)" d="M0 0"></path>'),
    icon('<path fill="var(--accent)" d="M0 0"></path>'),
    icon('<svg>' + path + '</svg>'),
    icon('<image href="picture.jpg"/>'),
    '<img src="/flower.svg" alt="花">',
    '<!-- ' + icon() + ' -->',
    '<script>const raw = ' + JSON.stringify(icon()) + ';</script>',
    '<textarea>' + icon() + '</textarea>',
    '<div data-example=\'' + icon() + '\'>Text</div>',
  ]) assert.equal(sprite.compact(original), original);
  assert.ok(!sprite.svg().includes('<symbol'));
});

test('nested groups, multiple SVGs, and already-short inline paths stay valid', () => {
  const sprite = createProfileIconSprite('/i.svg');
  const grouped = icon('<g fill="currentColor">' + path + '<circle cx="10" cy="10" r="2"/></g>');
  const photo = '<picture><img src="/p.webp" alt="種写真"/></picture>';
  const out = sprite.compact(grouped + photo + icon());
  assert.equal([...out.matchAll(/<use /g)].length, 2);
  assert.ok(out.includes(photo));
  assert.equal([...sprite.svg().matchAll(/<symbol /g)].length, 2);
  assert.equal(sprite.compact(icon('<g/>')), icon('<g/>'));
  assert.throws(() => createProfileIconSprite('//example.com/icons.svg'));
});

test('shares only decorative single-colour masks and maps their compressed class in both CSS rules', () => {
  const sprite = createProfileIconSprite('/assets/icons.svg', { shareMasks: true });
  const compressed = sprite.compact(icon());
  const match = compressed.match(/^<svg class="h-5 w-5 (m[\w-]{6})" aria-hidden="true"><\/svg>$/);
  assert.ok(match, compressed);
  const id = match[1];
  assert.ok(sprite.isDecoration(id));
  assert.ok(!sprite.isDecoration('unrelated'));
  assert.equal(sprite.compact(icon(path, frame.replaceAll('-5', '-6'))), compressed.replaceAll('-5', '-6'));
  const css = sprite.stylesheet(name => name === id ? ['A'] : []);
  assert.ok(css.startsWith('svg.' + id + ',svg.A{background-color:currentColor;'));
  assert.equal((css.match(/mask:url\(/g) || []).length, 2);
  assert.ok(decodeURIComponent(css).includes(path));
  for (const outer of [frame.replace('aria-hidden="true"', ''), frame + ' width="22"', frame + ' focusable="true"',
    frame.replace('h-5', 'h-5 fill-white')]) {
    assert.ok(!sprite.compact(icon(path, outer)).includes(id));
  }
  assert.equal(sprite.compact(icon('<title>葉の裏</title>' + path)), icon('<title>葉の裏</title>' + path));
  sprite.compact(icon(path.replace('currentColor', 'red')));
  assert.equal(sprite.stylesheet(name => name === id ? ['A'] : []), css);
});
