import { useEffect, useMemo, useRef } from 'react';
import { absUrl } from '../utils/origin';
import { isPrerenderedHeadFor, releasePrerenderedHead } from '../utils/prerenderedHead';

// 同じタグがあれば内容を書き換え、なければ head の末尾に足す（足した順が head 内の並びになる）
const upsertMeta = (attribute, key, content) => {
  let el = document.querySelector(`meta[${attribute}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertJsonLd = (id, data) => {
  let script = document.querySelector('#' + id);
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
};

export default function useSeoMeta(rawOptions) {
  const options = rawOptions ?? {};
  const {
    title,
    description,
    ogType = 'website',
    url,
    siteName = '昆虫植物図鑑',
    locale = 'ja_JP',
    htmlLang,
    alternates,
    breadcrumbItems, // [{name, url}] order is important
    resetCanonicalTo = absUrl('/'),
  } = options;

  const insertedScriptIdsRef = useRef([]);
  const previousHtmlLangRef = useRef(null);
  const managedMetaSelectorsRef = useRef([
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:type"]',
    'meta[property="og:url"]',
    'meta[property="og:image"]',
    'meta[property="og:image:alt"]',
    'meta[property="og:site_name"]',
    'meta[property="og:locale"]',
    'meta[name="twitter:card"]',
    'meta[name="twitter:title"]',
    'meta[name="twitter:description"]',
    'meta[name="twitter:image"]',
    'meta[name="twitter:image:alt"]',
  ]);

  const breadcrumbSignature = useMemo(() => JSON.stringify(breadcrumbItems), [breadcrumbItems]);
  const alternateSignature = useMemo(
    () => JSON.stringify(Array.isArray(alternates) ? alternates : []),
    [alternates],
  );

  useEffect(() => {
    // ビルド時に作った静的な head がこのページ向けなら書き換えない（Google は JavaScript
    // 実行後の head を使うため、上書きすると検索向けの内容が別物・二重になる）
    if (isPrerenderedHeadFor(url)) {
      return undefined;
    }
    releasePrerenderedHead();
    const managedMetaSelectors = managedMetaSelectorsRef.current;
    if (title) document.title = title;
    if (typeof document !== 'undefined' && document.documentElement) {
      previousHtmlLangRef.current = document.documentElement.getAttribute('lang');
      const nextHtmlLang =
        htmlLang ||
        (locale ? String(locale).replace('_', '-').split('-')[0] : 'ja');
      if (nextHtmlLang) {
        document.documentElement.setAttribute('lang', nextHtmlLang);
      }
    }

    // description
    let descMeta = document.querySelector('meta[name="description"]');
    if (!descMeta) {
      descMeta = document.createElement('meta');
      descMeta.name = 'description';
      document.head.appendChild(descMeta);
    }
    if (description) descMeta.content = description;

    // OG/Twitter
    upsertMeta('property', 'og:title', title || '');
    upsertMeta('property', 'og:description', description || '');
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', siteName || '');
    upsertMeta('property', 'og:locale', locale || '');
    if (url) {
      upsertMeta('property', 'og:url', url);
    }
    upsertMeta('name', 'twitter:card', 'summary');
    upsertMeta('name', 'twitter:title', title || '');
    upsertMeta('name', 'twitter:description', description || '');

    // canonical
    if (url) {
      let canon = document.querySelector('link[rel="canonical"]');
      if (!canon) {
        canon = document.createElement('link');
        canon.rel = 'canonical';
        document.head.appendChild(canon);
      }
      canon.href = url;
    }

    const managedAlternateSelector = 'link[rel="alternate"][data-managed-seo-alt="true"]';
    document.querySelectorAll(managedAlternateSelector).forEach((node) => node.remove());
    if (Array.isArray(alternates)) {
      alternates
        .filter((entry) => entry?.href && entry?.hreflang)
        .forEach((entry) => {
          const link = document.createElement('link');
          link.rel = 'alternate';
          link.setAttribute('hreflang', entry.hreflang);
          link.href = entry.href;
          link.setAttribute('data-managed-seo-alt', 'true');
          document.head.appendChild(link);
        });
    }

    // Minimal WebPage structured data fallback for better eligibility
    try {
      const id = 'webpage-structured-data';
      const pageUrl = url || (typeof window !== 'undefined' ? window.location.href : undefined) || '';
      const schemaLanguage = locale ? String(locale).replace('_', '-') : 'ja-JP';
      const pageLastModified = (() => {
        try {
          const raw = typeof document !== 'undefined' ? document.lastModified : '';
          const ms = Date.parse(raw || '');
          return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined;
        } catch {
          return undefined;
        }
      })();
      upsertJsonLd(id, {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        url: pageUrl,
        name: title || '',
        description: description || '',
        inLanguage: schemaLanguage,
        ...(pageLastModified ? { dateModified: pageLastModified } : {}),
      });
      insertedScriptIdsRef.current.push(id);
    } catch {}

    // breadcrumb JSON-LD
    if (Array.isArray(breadcrumbItems) && breadcrumbItems.length > 0) {
      const id = 'breadcrumb-structured-data';
      upsertJsonLd(id, {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems.map((it, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: it.name,
          item: it.url,
        })),
      });
      insertedScriptIdsRef.current.push(id);
    }

    return () => {
      // reset canonical (if requested)
      if (resetCanonicalTo) {
        const c = document.querySelector('link[rel="canonical"]');
        if (c) c.href = resetCanonicalTo;
      }
      if (typeof document !== 'undefined' && document.documentElement) {
        if (previousHtmlLangRef.current) {
          document.documentElement.setAttribute('lang', previousHtmlLangRef.current);
        } else {
          document.documentElement.removeAttribute('lang');
        }
      }
      document
        .querySelectorAll('link[rel="alternate"][data-managed-seo-alt="true"]')
        .forEach((node) => node.remove());
      // remove managed meta tags we may have inserted
      managedMetaSelectors.forEach((sel) => {
        const el = document.querySelector(sel);
        if (el) el.parentElement && el.parentElement.removeChild(el);
      });
      // remove inserted scripts
      insertedScriptIdsRef.current.forEach((id) => {
        const s = document.querySelector('#' + id);
        if (s) s.remove();
      });
      insertedScriptIdsRef.current = [];
    };
  }, [
    alternates,
    alternateSignature,
    breadcrumbItems,
    breadcrumbSignature,
    description,
    htmlLang,
    locale,
    ogType,
    resetCanonicalTo,
    siteName,
    title,
    url,
  ]);

  // Expose helper to set/update OG/Twitter image later (e.g., after <img> loads)
  const setOgTwitterImage = (imgUrl, alt) => {
    if (!imgUrl) return;
    if (isPrerenderedHeadFor(url)) return;
    upsertMeta('property', 'og:image', imgUrl);
    upsertMeta('property', 'og:image:alt', alt || '');
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:image', imgUrl);
    upsertMeta('name', 'twitter:image:alt', alt || '');
  };

  return { setOgTwitterImage };
}
