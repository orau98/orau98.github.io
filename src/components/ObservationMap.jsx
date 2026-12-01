import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { mapColors, observationCount, observationsLink, resolveTaxon, taxonQuery, tileUrl } from '../utils/inaturalist';

const japanBounds = [[20.4, 122.9], [45.6, 154]];
const actionStyle = 'text-sm font-medium text-blue-700 underline underline-offset-2 dark:text-blue-300';

function optionLabel(taxon, isEnglish) {
  return isEnglish ? taxonQuery(taxon)?.name || taxon.label : taxon.label;
}

function TaxonLayer({ subject, map, bounds, isEnglish }) {
  const { kind } = subject;
  const query = taxonQuery(subject);
  const name = query?.name;
  const rank = query?.rank;
  const vernacular = query?.vernacular;
  const [result, setResult] = useState(null);
  const [visible, setVisible] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    setResult(null);
    if (!name) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    async function load() {
      let taxon;
      try {
        taxon = await resolveTaxon({ name, rank, vernacular }, kind, controller.signal);
        if (!active) return;
        if (!taxon) {
          setResult({ status: 'unmatched' });
          return;
        }
        setResult({ status: 'ready', taxon });
        const count = await observationCount(taxon.id, controller.signal);
        if (active) setResult({ status: 'ready', taxon, count });
      } catch {
        if (active) setResult({ status: taxon ? 'countError' : 'error', taxon });
      } finally {
        clearTimeout(timeout);
      }
    }
    load();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [name, rank, vernacular, kind, attempt]);

  const id = result?.taxon?.id;
  const empty = result?.count === 0;
  useEffect(() => {
    setTileError(false);
    if (!map || !id || !visible || empty) return;
    const options = { bounds: [[19, 121], [47, 155]], noWrap: true, opacity: 0.78, zIndex: kind === 'insect' ? 410 : 405 };
    const layers = [
      L.tileLayer(tileUrl(id, kind, 'grid'), { ...options, maxZoom: 8 }),
      L.tileLayer(tileUrl(id, kind, 'points'), { ...options, minZoom: 9, maxZoom: 18 }),
    ];
    for (const layer of layers) layer.on('tileerror', () => setTileError(true)).addTo(map);
    return () => { for (const layer of layers) layer.off().remove(); };
  }, [id, kind, map, visible, empty, attempt]);

  let status;
  if (!name || result?.status === 'unmatched') status = isEnglish ? 'No exact taxon match' : '分類群を照合できませんでした';
  else if (result?.status === 'error') status = isEnglish ? 'Could not reach iNaturalist' : 'iNaturalistに接続できませんでした';
  else if (tileError) status = isEnglish ? 'Some map tiles could not load' : '地図の一部を取得できませんでした';
  else if (result?.status === 'countError') status = isEnglish ? 'Count unavailable' : '件数を取得できませんでした';
  else if (result?.count != null) status = isEnglish ? result.count.toLocaleString('en') + ' in Japan' : '国内 ' + result.count.toLocaleString('ja') + ' 件';
  else status = isEnglish ? 'Loading…' : '照合中…';

  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    <label className="inline-flex min-h-10 items-center gap-2 font-medium">
      <input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} style={{ accentColor: mapColors[kind] }} />
      <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ background: mapColors[kind] }} />
      {optionLabel(subject, isEnglish)}
    </label>
    <span role="status" className="text-sm text-slate-600 dark:text-slate-300">{status}</span>
    {(tileError || result?.status === 'error' || result?.status === 'countError') &&
      <button type="button" onClick={() => setAttempt(n => n + 1)} className={actionStyle}>{isEnglish ? 'Retry' : '再読み込み'}</button>}
    {id && <a className={actionStyle} href={observationsLink(id, bounds)} target="_blank" rel="noopener noreferrer">
      {bounds ? (isEnglish ? 'View records in this area' : 'この範囲の記録を見る') : (isEnglish ? 'View records on iNaturalist' : 'iNaturalistで記録を見る')}
    </a>}
  </div>;
}

export default function ObservationMap({ subject, related, isEnglish }) {
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [bounds, setBounds] = useState(null);
  const [baseError, setBaseError] = useState(false);
  const [baseAttempt, setBaseAttempt] = useState(0);
  const [comparisonKey, setComparisonKey] = useState('');
  const comparison = related.find(item => item.key === comparisonKey);

  useEffect(() => {
    const element = container.current;
    const instance = L.map(element, { dragging: !window.matchMedia('(pointer: coarse)').matches, scrollWheelZoom: false, zoomControl: false, minZoom: 3, maxZoom: 18, maxBounds: [[15, 116], [51, 161]], maxBoundsViscosity: 1 })
      .fitBounds(japanBounds, { padding: [6, 6] });
    L.control.zoom({ zoomInTitle: isEnglish ? 'Zoom in' : '拡大', zoomOutTitle: isEnglish ? 'Zoom out' : '縮小' }).addTo(instance);
    instance.attributionControl.setPrefix(false);
    instance.attributionControl.addAttribution('<a href="https://www.inaturalist.org/">iNaturalist</a>');
    instance.on('moveend', () => {
      const b = instance.getBounds();
      setBounds({ swlat: b.getSouth(), swlng: Math.max(-180, b.getWest()), nelat: b.getNorth(), nelng: Math.min(180, b.getEast()) });
    });
    const observer = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    observer.observe(element);
    setMap(instance);
    return () => { observer.disconnect(); instance.remove(); };
  }, [isEnglish]);

  useEffect(() => {
    if (!map) return;
    setBaseError(false);
    const base = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, noWrap: true, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => setBaseError(true)).addTo(map);
    return () => { base.off().remove(); };
  }, [map, baseAttempt]);

  const layerProps = { map, bounds, isEnglish };
  return <div className="space-y-3 border-t border-line p-4 text-slate-800 dark:text-slate-100 sm:p-5">
    {related.length > 0 && <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
      {subject.kind === 'insect' ? (isEnglish ? 'Compare with a host plant' : '重ねて見る食草') : (isEnglish ? 'Compare with a host insect' : '重ねて見る昆虫')}
      <select className="max-w-full rounded-md border border-slate-300 bg-surface px-3 py-2" value={comparison?.key || ''} onChange={e => setComparisonKey(e.target.value)}>
        <option value="">{isEnglish ? 'None' : '選択なし'}</option>
        {related.map(item => <option key={item.key} value={item.key}>{optionLabel(item, isEnglish)}</option>)}
      </select>
    </label>}
    <div>
      <TaxonLayer key={subject.key + ':' + subject.scientificName} subject={subject} {...layerProps} />
      {comparison && <TaxonLayer key={comparison.kind + ':' + comparison.key + ':' + comparison.scientificName} subject={comparison} {...layerProps} />}
    </div>
    <div ref={container} role="region" aria-label={isEnglish ? 'Observation locations in Japan' : '日本の観察地点'}
      className="isolate z-0 h-80 w-full rounded-lg bg-slate-100 sm:h-96" />
    {baseError && <p role="status" className="text-sm">{isEnglish ? 'The base map could not be loaded. ' : '背景地図を取得できませんでした。 '}
      <button type="button" className={actionStyle} onClick={() => setBaseAttempt(n => n + 1)}>{isEnglish ? 'Retry' : '再読み込み'}</button></p>}
    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      {isEnglish ? 'Public observations in Japan include captive insects and cultivated plants. Recording effort varies and some locations are obscured. Overlapping records do not establish feeding at that site.' :
        '日本での公開記録には、飼育された昆虫や栽培された植物の観察も含まれます。記録の多さは地域によって異なり、一部の地点は位置がぼかされています。昆虫と食草の記録が重なっても、その場所での摂食を示すものではありません。'}
    </p>
  </div>;
}
