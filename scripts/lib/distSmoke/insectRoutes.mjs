// 昆虫の全種・日英の詳細ページが、アプリで使う URL どおりにあり、内容と index の設定が正しいこと。
import fs from 'fs';
import path from 'path';
import { buildInsectPath } from '../../../src/utils/insectSlug.js';
import { INSECT_SECTION_CONFIGS } from '../../../src/utils/siteTaxonomy.js';
import { DIST_DIR, assert, readDistJson, readPublicText } from './artifacts.mjs';
import { SHARED_ANALYTICS_LOADER, assertStandardProfile } from './pageAssertions.mjs';

export const checkInsectRoutes = (englishRouteMap) => {
  for (const section of INSECT_SECTION_CONFIGS) {
    const insects = readDistJson(`assets/data-lite/${section.collectionKey}.json`);
    for (const insect of insects) {
      for (const locale of ['ja', 'en']) {
        const routePath = decodeURIComponent(buildInsectPath(insect, locale));
        const routeFile = path.join(
          DIST_DIR,
          ...routePath.replace(/^\/+/, '').split('/'),
          'index.html',
        );
        assert(
          fs.existsSync(routeFile),
          `${locale} app route has no static entry: ${routePath} (${insect.id})`,
        );
        const routeHtml = fs.readFileSync(routeFile, 'utf8');
        const routeNoindex = /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(routeHtml);
        const mappedEnglishTarget = englishRouteMap[insect.id];
        assert(
          routeHtml.includes('window.__INSECT_ROUTE_SHELL__') &&
            !/http-equiv=["']refresh["']/i.test(routeHtml) &&
            !routeHtml.includes('window.location.replace'),
          `${locale} app route must render the React detail without redirecting: ${routePath}`,
        );
        assertStandardProfile(routeHtml, 'insect', routePath, locale === 'ja' || Boolean(mappedEnglishTarget));
        assert(
          routeHtml.includes(SHARED_ANALYTICS_LOADER),
          `${locale} app route must include the Google Analytics loader: ${routePath}`,
        );
        const canonicalHref = routeHtml.match(
          /<link\s+rel=["']canonical["']\s+href=(?:"([^"]+)"|'([^']+)')/i,
        )?.slice(1).find(Boolean);
        assert(canonicalHref, `${locale} app route must declare its canonical profile: ${routePath}`);
        const expectedCanonicalHref = new URL(buildInsectPath(insect, locale), 'https://orau98.github.io').href;
        assert(
          canonicalHref === expectedCanonicalHref,
          `${locale} app route must be self-canonical: ${routePath} -> ${canonicalHref}`,
        );
        if (locale === 'en' && mappedEnglishTarget) {
          assert(
            !routeNoindex,
            `${locale} mapped app route must remain indexable: ${routePath}`,
          );
        } else if (locale === 'en') {
          assert(
            routeNoindex,
            `unmapped English app route must retain its noindex profile for ${insect.id}`,
          );
        } else {
          const sourceProfileSegment = INSECT_SECTION_CONFIGS
            .map((candidate) => candidate.routeSegment)
            .find((candidate) => fs.existsSync(
              path.join(DIST_DIR, 'meta', candidate, `${insect.id}.html`),
            ));
          assert(sourceProfileSegment, `missing Japanese source profile for ${insect.id}`);
          const sourceProfileHtml = readPublicText(`meta/${sourceProfileSegment}/${insect.id}.html`);
          const sourceNoindex = /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(sourceProfileHtml);
          assert(
            routeNoindex === sourceNoindex,
            `${locale} app route robots must match its source profile: ${routePath}`,
          );
        }
        if (insect.routeName) {
          const legacyRoutePath = decodeURIComponent(
            buildInsectPath({ ...insect, routeName: '' }, locale),
          );
          const legacyRouteFile = path.join(
            DIST_DIR,
            ...legacyRoutePath.replace(/^\/+/, '').split('/'),
            'index.html',
          );
          assert(
            fs.existsSync(legacyRouteFile),
            `${locale} duplicate-name legacy route disappeared: ${legacyRoutePath}`,
          );
        }
      }
    }
  }
};
