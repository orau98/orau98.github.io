import fs from 'node:fs';
import { buildAnalyticsHeadTags } from './analyticsHeadTags.mjs';

function loadProductionEnv(envPath) {
  if (!fs.existsSync(envPath)) return;

  fs.readFileSync(envPath, 'utf-8')
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const separatorIndex = trimmed.indexOf('=');
      if (separatorIndex === -1) return;

      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed.slice(separatorIndex + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    });
}

export function loadMetaPageSettings(envPath) {
  loadProductionEnv(envPath);
  const adsenseClient = process.env.VITE_ADSENSE_CLIENT || 'ca-pub-6982051533473293';
  return {
    baseOrigin: process.env.BASE_ORIGIN || 'https://orau98.github.io',
    adsenseClient,
    adsenseHeadTags: `<meta name="google-adsense-account" content="${adsenseClient}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}" crossorigin="anonymous"></script>`,
    analyticsHeadTags: buildAnalyticsHeadTags(process.env.VITE_GA_MEASUREMENT_ID || 'G-MFEQF99G0H'),
  };
}
