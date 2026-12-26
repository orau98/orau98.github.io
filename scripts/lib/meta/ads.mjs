// 広告（AdSense）とアクセス解析（GA4）のタグ。
import { buildAnalyticsHeadTags } from '../analyticsHeadTags.mjs';
import { ADSENSE_CLIENT, GA_MEASUREMENT_ID, MANUAL_AD_SLOTS } from './config.mjs';
import { escapeHtml } from './html.mjs';

export const GA_HEAD_TAGS = buildAnalyticsHeadTags(GA_MEASUREMENT_ID);
export const ADSENSE_HEAD_TAGS = `<meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>`;

// 日本語と英語の遅延読み込みは条件が違う。日本語は footer 枠だけの設定でも出力し、
// 既に置かれた adsbygoogle.js があれば読み込みを重ねない。
const HAS_MANUAL_AD_SLOTS = Object.values(MANUAL_AD_SLOTS).some(Boolean);
export const JA_DEFERRED_ADS_SCRIPT = HAS_MANUAL_AD_SLOTS ? `<script>
    (function() {
      var loaded = false;
      function requestAds() {
        if (!document.querySelector('.adsbygoogle')) return;
        var queue = window.adsbygoogle = window.adsbygoogle || [];
        document.querySelectorAll('.adsbygoogle').forEach(function() {
          queue.push({});
        });
      }
      function loadAds() {
        if (loaded) {
          requestAds();
          return;
        }
        if (document.querySelector('script[src*="adsbygoogle.js"]')) {
          loaded = true;
          requestAds();
          return;
        }
        loaded = true;
        var script = document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}';
        script.onload = requestAds;
        document.head.appendChild(script);
      }
      function schedule() {
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(loadAds, { timeout: 1800 });
        } else {
          window.setTimeout(loadAds, 900);
        }
      }
      window.addEventListener('load', schedule, { once: true });
    })();
  </script>` : '';

export const EN_DEFERRED_ADS_SCRIPT = MANUAL_AD_SLOTS.detail ? `<script>
    (function() {
      var loaded = false;
      function requestAds() {
        if (!document.querySelector('.adsbygoogle')) return;
        var queue = window.adsbygoogle = window.adsbygoogle || [];
        document.querySelectorAll('.adsbygoogle').forEach(function() {
          queue.push({});
        });
      }
      function loadAds() {
        if (loaded) {
          requestAds();
          return;
        }
        loaded = true;
        var script = document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}';
        script.onload = requestAds;
        document.head.appendChild(script);
      }
      window.addEventListener('load', function() {
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(loadAds, { timeout: 1800 });
        } else {
          window.setTimeout(loadAds, 900);
        }
      }, { once: true });
    })();
  </script>` : '';

// 種・植物ページの本文の末尾に置く手動広告枠
export function renderDetailAdSlot(label) {
  const slotId = MANUAL_AD_SLOTS.detail;
  if (!slotId) return '';
  return `<aside class="manual-ad-slot" aria-label="${label}" style="margin:32px 0;padding:12px;border:1px solid #dbe4ee;border-radius:12px;background:#ffffff;text-align:center">
        <div class="manual-ad-label" style="margin-bottom:8px;font-size:11px;font-weight:700;letter-spacing:.08em;color:#8a98aa">${label}</div>
        <ins class="adsbygoogle"
             style="display:block;min-height:120px"
             data-ad-client="${ADSENSE_CLIENT}"
             data-ad-slot="${escapeHtml(slotId)}"
             data-ad-format="auto"
             data-full-width-responsive="true"></ins>
      </aside>`;
}
