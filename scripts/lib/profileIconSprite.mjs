import { createHash } from 'node:crypto';

// Read complete tags, including quoted attributes. Skip examples and raw text
// in the surrounding HTML; an SVG inside another SVG stays one candidate.
const tags = /<!--[\s\S]*?-->|<(script|style|textarea|title|noscript|template)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<\/?[a-z][\w:.-]*(?:[^><"']|"[^"]*"|'[^']*')*>/gi;
const attributes = /\s+([\w:-]+)="([^"]*)"/g;
const shapes = /\s*<(\/?)(g|path|circle|ellipse|rect|line|polyline|polygon)((?:\s+[\w:-]+="[^"<>&]*")*)\s*(\/?)>/gy;
const geometry = new Set('d x y x1 y1 x2 y2 cx cy r rx ry width height points transform opacity fill fill-rule fill-opacity clip-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset stroke-opacity'.split(' '));
const frame = new Set('class viewBox width height fill fill-rule stroke stroke-width stroke-linecap stroke-linejoin xmlns aria-hidden focusable data-slot'.split(' '));

function containsOnlyGeometry(body) {
  // Only closed, literal shape elements can enter the external SVG document.
  // An id, inner class, title, reference, style or non-shape child stays inline.
  const stack = [];
  let offset = 0;
  while (offset < body.length) {
    shapes.lastIndex = offset;
    const tag = shapes.exec(body);
    if (!tag) return false;
    const [, closing, name, rawAttributes, selfClosing] = tag;
    for (const [, key, value] of rawAttributes.matchAll(attributes)) {
      if (!geometry.has(key) || /(?:url|var)\s*\(|\\|context-(?:fill|stroke)/i.test(value)) return false;
    }
    if (closing) {
      if (selfClosing || rawAttributes || stack.pop() !== name) return false;
    } else if (!selfClosing) {
      stack.push(name);
    }
    offset = shapes.lastIndex;
  }
  return !stack.length;
}

function fixedDimensions(attrs) {
  const tokens = (attrs.get('class') || '').split(/\s+/);
  const hasSize = (key) => tokens.some(token => new RegExp('^' + key + '-(?:px|\\d+(?:\\.\\d+)?)$').test(token));
  const fixed = (attr) => /^\d+(?:\.\d+)?(?:px)?$/.test(attrs.get(attr) || '');
  return hasSize('size') || ((fixed('width') || hasSize('w')) && (fixed('height') || hasSize('h')));
}

export function createProfileIconSprite(spriteUrl, { shareMasks = false } = {}) {
  if (!/^\/(?!\/)[^#\s"'<>\\]+$/.test(spriteUrl)) throw new Error('Expected a root-relative SVG sprite URL');
  const href = spriteUrl.replaceAll('&', '&amp;');
  const replacements = new Map();
  const symbols = new Map();
  const masks = new Map();

  // A monochrome decoration is the same outline at every size and in both
  // themes. Store its alpha mask once in the stylesheet that sizes the icon.
  // Keep the SVG element, class list, accessible state and parent layout.
  // Anything with its own colours, dimensions or semantics follows the
  // existing sprite/inline path instead.
  function mask(attrs, viewBox, body) {
    const classes = attrs.get('class');
    if (!shareMasks || attrs.get('aria-hidden') !== 'true' || !classes ||
        attrs.has('focusable') || attrs.has('width') || attrs.has('height') ||
        /(?:^|\s|:)(?:fill|stroke|bg|mask|border|shadow|ring)-/.test(classes)) return null;
    const shape = Array.from(attrs).filter(([key]) => geometry.has(key))
      .map(([key, value]) => ' ' + key + '="' + value + '"').join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + viewBox + '"' + shape + '>' + body + '</svg>';
    if (!svg.includes('currentColor') || /(?:stroke|fill)="(?!currentColor"|none")/.test(svg)) return null;
    const id = 'm' + createHash('sha256').update(svg).digest('base64url').slice(0, 6);
    if (masks.has(id) && masks.get(id) !== svg) throw new Error('SVG mask hash collision: ' + id);
    masks.set(id, svg);
    const slot = attrs.has('data-slot') ? ' data-slot="' + attrs.get('data-slot') + '"' : '';
    return '<svg class="' + classes + ' ' + id + '" aria-hidden="true"' + slot + '></svg>';
  }

  function share(open, body, original) {
    if (replacements.has(original)) return replacements.get(original);
    const attrs = new Map(Array.from(open.matchAll(attributes), ([, key, value]) => [key, value]));
    const viewBox = attrs.get('viewBox');
    let result = original;
    if (open.replace(attributes, '') === '<svg>' && [...attrs.keys()].every(key => frame.has(key))
        && (!attrs.has('aria-hidden') || attrs.get('aria-hidden') === 'true')
        && !/(?:url|var)\s*\(|\[&/i.test(open) && /^0 0 [\d.]+ [\d.]+$/.test(viewBox)
        && fixedDimensions(attrs) && body && containsOnlyGeometry(body)) {
      const masked = mask(attrs, viewBox, body);
      if (masked) {
        replacements.set(original, masked);
        return masked;
      }
      const key = viewBox + '>' + body;
      const id = 'i' + createHash('sha256').update(key).digest('base64url').slice(0, 5);
      // In HTML the <svg> element already selects the SVG namespace. Only
      // the shared, standalone SVG file needs the explicit declaration.
      const instance = open.replace(/\s+viewBox="[^"]*"/, '')
        .replace(' xmlns="http://www.w3.org/2000/svg"', '') + `<use href="${href}#${id}"/></svg>`;
      if (instance.length < original.length) {
        const symbol = `<symbol id="${id}" viewBox="${viewBox}">${body}</symbol>`;
        if (symbols.has(id) && symbols.get(id) !== symbol) throw new Error('SVG symbol hash collision: ' + id);
        symbols.set(id, symbol);
        result = instance;
      }
    }
    replacements.set(original, result);
    return result;
  }

  function compact(html) {
    if (!html.includes('<svg')) return html;
    let depth = 0;
    let first;
    let copied = 0;
    let output = '';
    for (const match of html.matchAll(tags)) {
      if (/^<svg\b/i.test(match[0]) && !match[0].endsWith('/>')) {
        if (depth++ === 0) first = match;
      } else if (depth && /^<\/svg\s*>$/i.test(match[0]) && --depth === 0) {
        const end = match.index + match[0].length;
        const original = html.slice(first.index, end);
        const body = html.slice(first.index + first[0].length, match.index).trim();
        output += html.slice(copied, first.index) + share(first[0], body, original);
        copied = end;
      }
    }
    return output + html.slice(copied);
  }

  function svg() {
    return '<svg xmlns="http://www.w3.org/2000/svg">' + [...symbols.values()].sort().join('') + '</svg>';
  }

  function stylesheet(aliasesFor = () => []) {
    return [...masks].sort().map(([id, source]) => {
      const image = 'url("data:image/svg+xml,' + encodeURIComponent(source) + '") center/contain no-repeat';
      const selector = [id, ...aliasesFor(id)].map(name => 'svg.' + name).join(',');
      return selector + '{background-color:currentColor;-webkit-mask:' + image + ';mask:' + image + '}';
    }).join('');
  }

  return { compact, svg, stylesheet, isDecoration: name => masks.has(name) };
}
