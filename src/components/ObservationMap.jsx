import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowTopRightOnSquareIcon, ChevronDownIcon, XMarkIcon, ArrowsPointingOutIcon } from '@heroicons/react/24/outline';
import { normalizeForSearch } from '../utils/text';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { mapColors, observationCount, observationsLink, resolveTaxon, taxonQuery, tileUrl } from '../utils/inaturalist';

const japanBounds = [[20.4, 122.9], [45.6, 154]];
const actionStyle = 'text-sm font-medium text-brand-700 underline underline-offset-2 dark:text-brand-300';

function optionLabel(taxon, isEnglish) {
  return isEnglish ? taxonQuery(taxon)?.name || taxon.label : taxon.label;
}

function TaxonLayer({ subject, map, bounds, isEnglish, onEmpty, onPick, pickerButton }) {
  const { kind, label: japaneseName } = subject;
  const query = taxonQuery(subject);
  const name = query?.name;
  const rank = query?.rank;
  const vernacular = query?.vernacular;
  const [result, setResult] = useState(null);
  const [layerChoice, setLayerChoice] = useState(null);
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
        taxon = await resolveTaxon({ name, rank, vernacular }, kind, controller.signal, japaneseName);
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
  }, [name, rank, vernacular, kind, japaneseName, attempt]);

  const id = result?.taxon?.id;
  const speciesWide = result?.taxon?.speciesWide === true;
  // A species layer may include other varieties in Japan. Only draw it after
  // the reader explicitly selects that broader scope for the resolved taxon.
  const visible = id && layerChoice?.id === id ? layerChoice.visible : !speciesWide;
  const empty = result?.count === 0;
  useEffect(() => {
    if (empty || result?.status === 'unmatched') onEmpty?.(subject.key);
  }, [empty, result?.status, onEmpty, subject.key]);
  useEffect(() => {
    setTileError(false);
    if (!map || !id || !visible || empty) return;
    // Points sit above plant grid cells, so coincident records retain both symbols.
    const layer = L.tileLayer(tileUrl(id, kind, kind === 'insect' ? 'points' : 'grid'), {
      bounds: [[19, 121], [47, 155]], noWrap: true, maxZoom: 18,
      opacity: kind === 'insect' ? 0.9 : 0.65, zIndex: kind === 'insect' ? 410 : 405,
    }).on('tileerror', () => setTileError(true)).addTo(map);
    return () => { layer.off().remove(); };
  }, [id, kind, map, visible, empty, attempt]);

  let status;
  if (!name || result?.status === 'unmatched') status = isEnglish ? 'No exact taxon match' : '分類群を照合できませんでした';
  else if (result?.status === 'error') status = isEnglish ? 'Could not reach iNaturalist' : 'iNaturalistに接続できませんでした';
  else if (tileError) status = isEnglish ? 'Some map tiles could not load' : '地図の一部を取得できませんでした';
  else if (result?.status === 'countError') status = isEnglish ? 'Count unavailable' : '件数を取得できませんでした';
  else if (result?.count != null) status = isEnglish ? result.count.toLocaleString('en') + ' in Japan' : '国内 ' + result.count.toLocaleString('ja') + ' 件';
  else status = isEnglish ? 'Loading…' : '照合中…';

  const label = optionLabel(subject, isEnglish);
  const scope = speciesWide ? (isEnglish ? 'Species-wide' : '種全体') : '';
  const toggleLabel = speciesWide ? (isEnglish ? 'Show whole species' : '種全体を表示') : '';
  const role = kind === 'insect' ? (isEnglish ? 'Insect' : '昆虫') : (isEnglish ? 'Host plant' : '食草');
  return <div className="min-w-0 border-l-4 pl-3 pr-1" style={{ borderColor: mapColors[kind] }}>
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
          <span aria-hidden="true" className={'h-2.5 w-2.5 ' + (kind === 'insect' ? 'rounded-full' : '')} style={{ background: mapColors[kind] }} />
          {role}
        </div>
        {onPick ? <button type="button" ref={pickerButton} onClick={onPick} aria-haspopup="dialog"
          aria-label={(isEnglish ? 'Change ' + role.toLowerCase() : role + 'を変更') + '（' + label + '）'}
          className="inline-flex min-h-11 max-w-full items-center gap-1 rounded-md border border-line-strong bg-surface px-2 text-left font-semibold text-ink hover:bg-surface-raised">
          <span className="truncate">{label}</span><ChevronDownIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button> : <div className="py-1 font-semibold leading-snug text-ink">{label}</div>}
      </div>
      <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 text-xs text-ink-muted">
        {toggleLabel}
        <input type="checkbox" aria-label={toggleLabel ? label + ' · ' + toggleLabel : label} checked={visible} disabled={!id}
          onChange={e => setLayerChoice({ id, visible: e.target.checked })}
          className="h-5 w-5 cursor-pointer" style={{ accentColor: mapColors[kind] }} />
      </label>
    </div>
    <div className="flex flex-wrap items-center gap-x-3 text-sm leading-6 text-ink-muted">
      <span role="status">
        {id && (result?.count != null && !tileError) ? <a href={observationsLink(id)} target="_blank" rel="noopener noreferrer"
          aria-label={[label, scope, isEnglish ? 'Japanese records on iNaturalist' : 'の国内記録をiNaturalistで見る'].filter(Boolean).join(isEnglish ? ' · ' : '')}
          title={speciesWide ? result.taxon.name : undefined}
          className="inline-flex items-center gap-1 underline underline-offset-2">
          {status}<ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3.5 w-3.5" />
        </a> : status}
      </span>
      {(tileError || result?.status === 'error' || result?.status === 'countError') &&
        <button type="button" onClick={() => setAttempt(n => n + 1)} className={actionStyle}>{isEnglish ? 'Retry' : '再読み込み'}</button>}
      {id && (bounds || result?.status === 'countError' || tileError) && <a href={observationsLink(id, bounds)} target="_blank" rel="noopener noreferrer" className={actionStyle}>
        {bounds ? (isEnglish ? 'In this area' : 'この範囲の記録') : (isEnglish ? 'Records' : '観察記録')}
      </a>}
    </div>
  </div>;
}

export default function ObservationMap({ subject, related, isEnglish }) {
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [bounds, setBounds] = useState(null);
  const [baseError, setBaseError] = useState(false);
  const [baseAttempt, setBaseAttempt] = useState(0);
  const [comparisonKey, setComparisonKey] = useState(null);
  const [unavailable, setUnavailable] = useState([]);
  const noteUnavailable = useCallback(key => {
    setUnavailable(keys => keys.includes(key) ? keys : [...keys, key]);
  }, []);
  // Try a few identifiable hosts in catalogue order. Explicit choices always win,
  // including a taxon with zero Japanese observations.
  const candidates = related.filter(item => taxonQuery(item)).slice(0, 5);
  const automatic = candidates.find(item => !unavailable.includes(item.key)) || candidates[0] || related[0];
  const comparison = related.find(item => item.key === comparisonKey) || automatic;

  useEffect(() => {
    const element = container.current;
    const instance = L.map(element, { dragging: !window.matchMedia('(pointer: coarse)').matches, scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.25, minZoom: 3, maxZoom: 18, maxBounds: [[15, 116], [51, 161]], maxBoundsViscosity: 1 })
      .fitBounds(japanBounds, { padding: [6, 6] });
    L.control.zoom({ zoomInTitle: isEnglish ? 'Zoom in' : '拡大', zoomOutTitle: isEnglish ? 'Zoom out' : '縮小' }).addTo(instance);
    instance.attributionControl.setPrefix(false);
    instance.attributionControl.addAttribution('<a href="https://www.inaturalist.org/">iNaturalist</a>');
    instance.on('moveend', () => {
      const b = instance.getBounds();
      setBounds(b.contains(japanBounds) ? null : {
        swlat: b.getSouth(), swlng: Math.max(-180, b.getWest()),
        nelat: b.getNorth(), nelng: Math.min(180, b.getEast()),
      });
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
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => setBaseError(true)).addTo(map);
    return () => { base.off().remove(); };
  }, [map, baseAttempt]);

  const dialog = useRef(null);
  const pickerButton = useRef(null);
  const [search, setSearch] = useState('');
  const pickerTitle = subject.kind === 'insect' ? (isEnglish ? 'Choose a host plant' : '食草を選ぶ') : (isEnglish ? 'Choose an insect' : '昆虫を選ぶ');
  const filter = normalizeForSearch(search.trim());
  const options = related.filter(item => !filter || normalizeForSearch(item.label + ' ' + (item.scientificName || '')).includes(filter));
  const openPicker = () => { setSearch(''); dialog.current?.showModal(); };
  const layerProps = { map, bounds, isEnglish };
  return <div>
    <div className="grid gap-3 px-4 py-3 sm:grid-cols-2 sm:gap-5 sm:px-5">
      <TaxonLayer key={subject.key + ':' + subject.scientificName} subject={subject} {...layerProps} />
      {comparison && <TaxonLayer key={comparison.kind + ':' + comparison.key + ':' + comparison.scientificName}
        subject={comparison} {...layerProps} pickerButton={pickerButton} onPick={related.length > 1 ? openPicker : undefined}
        onEmpty={comparisonKey === null ? noteUnavailable : undefined} />}
    </div>
    <dialog ref={dialog} aria-labelledby="observation-picker-title" onClose={() => pickerButton.current?.focus({ preventScroll: true })}
      className="w-[min(28rem,calc(100%-2rem))] rounded-card border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/40">
      <div className="flex items-center justify-between px-4 pt-3">
        <h3 id="observation-picker-title" className="font-semibold">{pickerTitle}</h3>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-control hover:bg-surface-raised" aria-label={isEnglish ? 'Close' : '閉じる'} onClick={() => dialog.current.close()}>
          <XMarkIcon className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="px-4 pb-3">
        <input type="search" autoFocus aria-label={isEnglish ? 'Search by name' : '和名・学名で検索'} placeholder={isEnglish ? 'Search by name' : '和名・学名で検索'} value={search}
          onChange={e => setSearch(e.target.value)} className="w-full rounded-control border border-line-strong bg-surface px-3 py-2" />
      </div>
      <div className="max-h-[min(50vh,24rem)] overflow-auto border-t border-line p-2">
        {options.map(item => <button key={item.key} type="button" aria-pressed={item.key === comparison?.key}
          className="flex min-h-11 w-full items-center justify-between rounded-control px-3 py-2 text-left text-sm hover:bg-surface-raised aria-pressed:bg-surface-raised aria-pressed:font-semibold"
          onClick={() => { setComparisonKey(item.key); dialog.current.close(); }}>
          {optionLabel(item, isEnglish)}{item.key === comparison?.key && <span aria-hidden="true">✓</span>}
        </button>)}
        {!options.length && <p className="p-3 text-sm text-ink-muted">{isEnglish ? 'No matches' : '該当する種がありません'}</p>}
      </div>
    </dialog>
    <div className="relative isolate">
      <div ref={container} role="region" aria-label={isEnglish ? 'Observation locations in Japan' : '日本の観察地点'}
        className="isolate z-0 h-[min(25rem,60svh)] min-h-72 w-full bg-slate-100 sm:h-[27rem]" />
      {bounds && <button type="button" onClick={() => map?.fitBounds(japanBounds, { padding: [6, 6] })}
        className="absolute right-3 top-3 inline-flex min-h-10 items-center gap-1 rounded-control border border-line bg-surface px-3 text-sm font-medium text-ink shadow-e1">
        <ArrowsPointingOutIcon aria-hidden="true" className="h-4 w-4" />{isEnglish ? 'Japan' : '全国表示'}
      </button>}
    </div>
    {baseError && <p role="status" className="px-4 py-2 text-sm text-ink-muted">{isEnglish ? 'Some base map tiles could not load. ' : '背景地図の一部を取得できませんでした。 '}
      <button type="button" className={actionStyle} onClick={() => setBaseAttempt(n => n + 1)}>{isEnglish ? 'Retry' : '再読み込み'}</button></p>}
  </div>;
}
