// 昆虫・植物の詳細ページ（ルートシェル）の中身を作る部品。
// 静的ページ（メタページ）から引き継ぐ head と補足の本文、React で描いた最初の表示、その CSS とアイコン。
import fs from 'fs';
import path from 'path';
import { stripPrerenderedAds } from '../../../src/utils/prerenderedSnapshot.js';
import { compactSocialCards } from '../compactLegacyProfileHead.mjs';
import { createProfileMarkupCompactor } from '../compactProfileMarkup.mjs';
import { decodeHtmlEntities } from '../htmlEntities.mjs';
import { createProfileIconSprite } from '../profileIconSprite.mjs';
import { createProfileRenderData } from '../profileRenderData.mjs';

export const extractProfileHead = (html = '') => {
  const title = decodeHtmlEntities(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '');
  const readMeta = (attribute, key) => {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const first = new RegExp(`<meta\\s+[^>]*${attribute}=["']${escapedKey}["'][^>]*content=["']([^"']*)["'][^>]*>`, 'i');
    const second = new RegExp(`<meta\\s+[^>]*content=["']([^"']*)["'][^>]*${attribute}=["']${escapedKey}["'][^>]*>`, 'i');
    return decodeHtmlEntities(html.match(first)?.[1] || html.match(second)?.[1] || '');
  };
  const alternateLinks = Array.from(
    html.matchAll(/<link\s+rel=["']alternate["'][^>]*hreflang=["'][^"']+["'][^>]*>/gi),
    (match) => match[0],
  ).join('\n    ');
  const jsonLdScripts = Array.from(
    html.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi),
    ([tag]) => tag.replace(/>([\s\S]*?)<\/script>/i, (_, value) =>
      '>' + JSON.stringify(JSON.parse(value)).replace(/</g, '\\u003c') + '</script>'),
  ).join('\n    ');
  const resourceLinks = Array.from(
    html.matchAll(/<link\b[^>]*\brel=["'](?:stylesheet|preload)["'][^>]*>/gi),
    (match) => match[0],
  )
    // The shell builders reinsert Vite's hashed bundle tags from dist/index.html.
    // Keeping them here as profile resources would duplicate one tag on every
    // postbuild rerun and gradually inflate the Pages artifact.
    .filter((tag) => (
      !/\bhref=["'](?:https:\/\/orau98\.github\.io)?\/assets\/index-[^"']+\.css/i.test(tag) &&
      !/\bhref=["'][^"']*\/meta-styles\.css(?:[?#][^"']*)?["']/i.test(tag) &&
      !/\bdata-profile-styles\b/i.test(tag) &&
      !/\brel=["']preload["']/i.test(tag)
    ))
    .join('\n    ');
  return {
    title,
    description: readMeta('name', 'description'),
    ogTitle: readMeta('property', 'og:title'),
    ogDescription: readMeta('property', 'og:description'),
    ogType: readMeta('property', 'og:type'),
    ogLocale: readMeta('property', 'og:locale'),
    ogImage: readMeta('property', 'og:image'),
    ogImageAlt: readMeta('property', 'og:image:alt'),
    twitterCard: readMeta('name', 'twitter:card'),
    twitterTitle: readMeta('name', 'twitter:title'),
    twitterDescription: readMeta('name', 'twitter:description'),
    twitterImage: readMeta('name', 'twitter:image'),
    twitterImageAlt: readMeta('name', 'twitter:image:alt'),
    alternateLinks,
    jsonLdScripts,
    resourceLinks,
  };
};

// Non-ASCII UTF-8 characters in an HTML URL resolve to exactly the same request
// URL as their percent escapes. Reserved ASCII delimiters are never decoded.
const compactProfileUrls = html => html.replace(/\b(href|src|srcset|imagesrcset)="([^"]*)"/gi, (_attr, key, value) =>
  `${key}="${value.replace(/(?:%[89a-f][0-9a-f])+/gi, encoded => {
    try { return decodeURIComponent(encoded); } catch { return encoded; }
  })}"`);

// Keep the reference lists, literature and full plant profiles accessible without
// JavaScript. Only the detail components themselves supply the visible opening.
export const extractProfileSupplement = (html = '') => {
  const existing = html.match(/<noscript data-profile-supplement>([\s\S]*?)<\/noscript>/i);
  if (existing) return existing[0];
  if (html.includes('data-profile-body=')) return '';
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || '';
  const copy = stripPrerenderedAds(main)
    .replace(/<section class="basic-info">[\s\S]*?<\/section>/gi, section => section.replace(
      /<dt>(?:和名|学名|分類|種類|Scientific name|Japanese name|Family|Order|Genus|Insect group|Group)<\/dt>\s*<dd>[\s\S]*?<\/dd>/gi, ''))
    .replace(/<header\b[^>]*class=["']meta-header["'][^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<section\b[^>]*class=["'](?:image-section|image-gallery)["'][^>]*>[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="description">\s*<h3>(?:よくある疑問|Frequently asked questions|Summary)<\/h3>[\s\S]*?<\/section>/gi, '')
    .replace(/<section class="navigation">[\s\S]*?<\/section>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .trim();
  if (!copy) return '';
  const english = /<html\b[^>]*lang=["']en["']/i.test(html);
  const label = english ? 'Records and references' : '記録と出典';
  // meta-styles.css is absent on these routes. Keep the structure, citations
  // and the scientific-name styles, without repeating the old layout hooks.
  const references = copy
    .replace(/<section class="(?:co-occurring|host-plants|flower-visits|related-insects)">[\s\S]*?<\/section>/gi, compactProfileUrls)
    .replace(/<(section|aside|p|div|span|ol|a) class="(?:basic-info|description(?: plant-(?:profile|record-status))?|co-occurring|insect-name|insect-scientific|meta-note|citation-(?:list|more|source-link)|profile-source|collection-(?:source|evidence))"(?=[\s>])/g, '<$1');
  return `<noscript data-profile-supplement><details class="profile-supplement"><summary>${label}</summary>${references}</details></noscript>`;
};

// Strip only inter-tag padding in the head. Spaces in species names, text
// nodes and executable scripts remain significant.
export const compactProfileDocument = html => html.replace(/<head>[\s\S]*?<\/head>/i, head =>
  compactSocialCards(head).replace(/(<script\b[^>]*>[\s\S]*?<\/script>|<[^>]+>)\s+(?=<)/gi, '$1'));

// 全ページで共用する、最初の表示の HTML・CSS・アイコン。
// クラス名の別名は、ページを作った順に振る（アイコンの番号は中身から決まり、順番によらない）。
// ビルド全体で1つだけ作り、ページを作る順（昆虫の日本語・英語、植物の日本語・英語）も保つこと。変えると全ページの HTML が変わる。
export const createProfilePageMarkup = (profileRenderer) => {
  let profileData;
  let profileMarkup;

  const getProfileMarkup = () => {
    if (profileMarkup) return profileMarkup;
    const indexHtml = fs.readFileSync('dist/index.html', 'utf8');
    const cssPath = indexHtml.match(/<link\b(?=[^>]*\brel="stylesheet")[^>]*href="(\/assets\/index-[^"]+\.css)"/i)?.[1];
    const entry = indexHtml.match(/<script\b[^>]*src="\/assets\/index-([\w-]+)\.js"/i)?.[1];
    if (!cssPath || !entry) throw new Error('Missing built profile CSS or application entry');
    const stylesheet = `/assets/profile-first-paint-${entry}.css`;
    const spritePath = `/assets/i-${entry}.svg`;
    const icons = createProfileIconSprite(spritePath, { shareMasks: true });
    const aliases = createProfileMarkupCompactor(fs.readFileSync(path.join('dist', cssPath), 'utf8'), {
      shortNames: true, isDecoration: icons.isDecoration,
    });
    profileMarkup = {
      assetTags: tags => tags.replace(`href="${cssPath}"`, `data-profile-styles href="${stylesheet}"`),
      compact: html => aliases.compact(icons.compact(compactProfileUrls(html
        // The eager <picture> is in the HTML already. React also emits a copy
        // of its URL list as an inline preload when rendering to a string.
        .replace(/<link\b[^>]*\brel="preload"[^>]*\bas="image"[^>]*\/?>/gi, '')
        .replace(/ data-discover="true"/g, ''))))
        .replace(/ class="([A-Za-z_][\w-]*)"(?=[\s>])/g, ' class=$1')
        .replace(/ (aria-hidden|fill|stroke|height|width|stroke-width)="([\w.#-]+)"(?=[\s>])/g, ' $1=$2'),
      writeAssets() {
        fs.writeFileSync(path.join('dist', stylesheet), aliases.stylesheet() + icons.stylesheet(aliases.aliasesFor));
        fs.writeFileSync(path.join('dist', spritePath), icons.svg());
      },
    };
    return profileMarkup;
  };

  const renderProfileRoot = (pathname, kind, profileHtml) => {
    profileData ??= createProfileRenderData('dist');
    const data = profileData.getProfileData(pathname);
    if (!data) throw new Error(`No first-paint data for ${pathname}`);
    const { header, body } = profileRenderer.renderProfileFirstPaint(pathname, data);
    if (!header.includes('<header') || !body.includes('id="basic-info"') || !body.includes('<h1')) {
      throw new Error(`No species detail in the first paint for ${pathname}`);
    }
    const markup = `<div id="root" data-static-profile="${kind}"><div class=""><div data-profile-header="">${header}</div><main id="main-content" data-profile-body="" role="main" tabindex="-1"><div data-prerendered-snapshot="${kind}">${body}</div></main></div></div>`;
    return getProfileMarkup().compact(markup) + extractProfileSupplement(profileHtml);
  };

  return {
    assetTags: (tags) => getProfileMarkup().assetTags(tags),
    renderProfileRoot,
    // 詳細ページを1つも作らなかったときは何も書かない
    writeAssets: () => profileMarkup?.writeAssets(),
  };
};
