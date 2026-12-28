import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

// React emits quoted attributes. Consume whole tags/attributes so a quoted
// example in another attribute, a comment or a script is never rewritten.
const htmlTokens = /<!--[\s\S]*?-->|<(script|style|textarea|title)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z][\w:.-]*(?:[^><"']|"[^"]*"|'[^']*')*>/gi;
const attributes = /(\s+)([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
const entities = { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'" };
const decode = text => text.replace(/&(amp|quot|lt|gt|apos|#\d+|#x[\da-f]+);/gi, (raw, name) => {
  if (name.startsWith('#')) {
    const hex = name[1].toLowerCase() === 'x';
    const n = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : raw;
  }
  return entities[name.toLowerCase()];
});

function matchesClassAttribute(attr, value) {
  let needle = attr.value;
  if (attr.insensitive) {
    value = value.toLowerCase();
    needle = needle.toLowerCase();
  }
  switch (attr.operator) {
    case '=': return value === needle;
    case '~=': return value.split(/[\t\n\f\r ]+/).includes(needle);
    case '|=': return value === needle || value.startsWith(needle + '-');
    case '^=': return Boolean(needle) && value.startsWith(needle);
    case '$=': return Boolean(needle) && value.endsWith(needle);
    case '*=': return Boolean(needle) && value.includes(needle);
    default: return false;
  }
}

/**
 * Compact React's static profile markup as routes are generated. After the
 * last route, stylesheet() returns a complete replacement for the input CSS.
 * It also styles the original class names on the subsequently mounted app.
 */
export function createProfileMarkupCompactor(cssText, { shortNames = false, isDecoration } = {}) {
  const sheet = postcss.parse(cssText);
  const selectors = new Map();
  const known = new Set();
  const preserve = new Set(['dark', 'light', 'group', 'peer']);
  const classAttributes = [];
  sheet.walkRules(rule => {
    if (selectors.has(rule.selector)) return;
    const parsed = selectorParser().astSync(rule.selector);
    selectors.set(rule.selector, parsed);
    parsed.walkClasses(node => known.add(node.value));
    parsed.walkAttributes(node => {
      if (node.attribute.toLowerCase() === 'class' && node.operator) classAttributes.push(node);
    });
  });
  // These selector preludes are left untouched, so keep the classes on
  // scope roots/limits and on custom selectors available under their names.
  sheet.walkAtRules(/^(?:scope|custom-selector|nest)$/i, rule => {
    // selector-parser treats a bare parenthesized group as an opaque value.
    const params = rule.name.toLowerCase() === 'scope' ? rule.params.replace(/(^|\s)\(/g, '$1:is(') : rule.params;
    selectorParser().astSync(params).walkClasses(node => preserve.add(node.value));
  });

  const sets = new Map();
  const aliasesByClass = new Map();
  const cachedAttributes = new Map();
  let nextId = 0;
  // The first paint repeats a few hundred class sets millions of times.
  // Reserve A–Z and AA–ZZ. Skip names defined in CSS and reject a collision
  // with a non-CSS hook in the markup instead of changing its style.
  const shortName = id => (id < 26 ? '' : String.fromCharCode(64 + Math.floor(id / 26))) +
    String.fromCharCode(65 + id % 26);
  const aliasName = id => shortNames && id < 26 * 27 ? shortName(id) : 'fP' + id.toString(36);

  function compactClass(raw) {
    if (cachedAttributes.has(raw)) return cachedAttributes.get(raw);
    const original = decode(raw);
    const kept = [];
    const replace = [];
    for (const token of raw.split(/[\t\n\f\r ]+/).filter(Boolean)) {
      const name = decode(token);
      // Reserve a namespace not shared with Tailwind or any original CSS.
      if ((/^fP[0-9a-z]+$/.test(name) || (shortNames && /^[A-Z]{1,2}$/.test(name))) &&
          !known.has(name)) throw new Error('Reserved profile class in markup: ' + name);
      if ((known.has(name) || isDecoration?.(name)) && !preserve.has(name) && !/^(group|peer)\//.test(name)) replace.push(name);
      else kept.push(token);
    }
    const names = [...new Set(replace)].sort();
    const key = names.join(' ');
    let result = raw;
    if (names.length && !classAttributes.some(attr => matchesClassAttribute(attr, original))) {
      let alias = sets.get(key);
      if (!alias) {
        // Do not allocate new IDs for class sets that would save no space.
        while (known.has(aliasName(nextId)) || preserve.has(aliasName(nextId))) nextId++;
        alias = aliasName(nextId);
      }
      const proposed = [...kept, alias].join(' ');
      if (proposed.length < raw.length && !classAttributes.some(attr => matchesClassAttribute(attr, decode(proposed)))) {
        if (!sets.has(key)) {
          sets.set(key, alias);
          nextId++;
          for (const name of names) {
            if (!aliasesByClass.has(name)) aliasesByClass.set(name, []);
            aliasesByClass.get(name).push(alias);
          }
        }
        result = proposed;
      }
    }
    cachedAttributes.set(raw, result);
    if (result !== raw && !shortNames) cachedAttributes.set(result, result);
    return result;
  }

  function compact(html) {
    return html.replace(htmlTokens, (tag, rawTextElement) => {
      if (rawTextElement || tag.startsWith('<!--') || !tag.includes('class=')) return tag;
      return tag.replace(attributes, (attr, space, name, doubleQuoted, singleQuoted) => {
        const raw = doubleQuoted ?? singleQuoted;
        if (name !== 'class' || raw === undefined) return attr;
        const result = compactClass(raw);
        if (result === raw) return attr;
        const quote = doubleQuoted !== undefined ? '"' : "'";
        return space + 'class=' + quote + result + quote;
      });
    });
  }

  function stylesheet() {
    if (!sets.size) return cssText;
    const sheetWithAliases = sheet.clone();
    const expanded = new Map();
    sheetWithAliases.walkRules(rule => {
      if (!expanded.has(rule.selector)) {
        const parsed = selectors.get(rule.selector).clone();
        // Collect first. Walking into a newly inserted :is() would expand
        // the original class again. Every alternative has specificity (0,1,0).
        const replacements = [];
        parsed.walkClasses(node => {
          const aliases = aliasesByClass.get(node.value);
          if (aliases) replacements.push([node, aliases]);
        });
        for (const [node, aliases] of replacements) {
          const choice = selectorParser.pseudo({ value: ':is' });
          const original = selectorParser.selector();
          original.append(node.clone());
          choice.append(original);
          for (const alias of aliases) {
            const branch = selectorParser.selector();
            branch.append(selectorParser.className({ value: alias }));
            choice.append(branch);
          }
          node.replaceWith(choice);
        }
        expanded.set(rule.selector, parsed.toString());
      }
      rule.selector = expanded.get(rule.selector);
    });
    return sheetWithAliases.toString();
  }
  return { compact, stylesheet, aliasesFor: name => aliasesByClass.get(name) || [] };
}
