import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowTopRightOnSquareIcon, ChevronDownIcon, XMarkIcon, ArrowsPointingOutIcon, ViewfinderCircleIcon } from '@heroicons/react/24/outline';
import { normalizeForSearch } from '../utils/text';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { mapColors, observationSummary, observationsLink, resolveTaxon, taxonQuery, tileUrl } from '../utils/inaturalist';

const japanBounds = [[20.4, 122.9], [45.6, 154]];
const actionStyle = 'text-sm font-medium text-brand-700 underline underline-offset-2 dark:text-brand-300';

function optionLabel(taxon, isEnglish) {
  return isEnglish ? taxonQuery(taxon)?.name || taxon.label : taxon.label;
}

function TaxonLayer({ subject, map, bounds, isEnglish, onCoverage, onFocus, onFallback, onPick, pickerButton }) {
  const { kind, label: japaneseName } = subject;
  const query = taxonQuery(subject);
  const name = query?.name;
  const rank = query?.rank;
  const vernacular = query?.vernacular;
  const aliasCandidate = query?.aliasCandidate;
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
        taxon = await resolveTaxon({ name, rank, vernacular, aliasCandidate }, kind, controller.signal, japaneseName);
        if (!active) return;
        if (!taxon) {
          setResult({ status: 'unmatched' });
          return;
        }
        setResult({ status: 'ready', taxon });
        const summary = await observationSummary(taxon.id, controller.signal);
        if (active) setResult({ status: 'ready', taxon, ...summary });
      } catch {
        if (active) setResult({ status: taxon ? 'countError' : 'error', taxon });
      } finally {
        clearTimeout(timeout);
      }
    }
    load();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [name, rank, vernacular, aliasCandidate, kind, japaneseName, attempt]);

  const id = result?.taxon?.id;
  const speciesWide = result?.taxon?.speciesWide === true;
  // A species layer may include other varieties in Japan. Only draw it after
  // the reader explicitly selects that broader scope for the resolved taxon.
  const visible = Boolean(id) && (layerChoice?.id === id ? layerChoice.visible : !speciesWide);
  const empty = result?.count === 0;
  const extent = result?.extent;
  const area = bounds && (!extent || !L.latLngBounds([bounds.swlat, bounds.swlng], [bounds.nelat, bounds.nelng]).contains(extent)) ? bounds : null;
  const settled = !name || Boolean(result && (result.status !== 'ready' || result.count != null));
  useEffect(() => {
    onCoverage({ key: subject.key, extent: settled ? (visible && extent) || null : undefined });
  }, [subject.key, settled, visible, extent, onCoverage]);
  useEffect(() => {
    if (empty || result?.status === 'unmatched') onFallback?.(subject.key, 'empty');
    else if (speciesWide && result?.count > 0) onFallback?.(subject.key, 'species');
  }, [empty, speciesWide, result?.count, result?.status, onFallback, subject.key]);
  useEffect(() => {
    setTileError(false);
    if (!map || !id || !visible || empty) return;
    // Points sit above plant grid cells, so coincident records retain both symbols.
    const layer = L.tileLayer(tileUrl(id, kind, kind === 'insect' ? 'points' : 'grid'), {
      bounds: [[19, 121], [47, 155]], noWrap: true, maxZoom: 18,
      opacity: kind === 'insect' ? 0.9 : 0.65, zIndex: kind === 'insect' ? 410 : 405,
    }).on('tileerror', () => setTileError(true)).addTo(map);
    // Leaflet unregisters map listeners on 'remove'. Keep that handler alive until removal.
    return () => { layer.remove().off(); };
  }, [id, kind, map, visible, empty, attempt]);

  let status;
  if (!name) status = isEnglish ? 'This catalogue entry does not identify a mappable taxon.' : 'この名称では地図に表示する分類群を特定できません';
  else if (result?.status === 'unmatched') status = isEnglish ? 'No confirmed iNaturalist match' : 'iNaturalistで対応する分類群を確認できません';
  else if (result?.status === 'error') status = isEnglish ? 'Could not reach iNaturalist' : 'iNaturalistに接続できませんでした';
  else if (tileError) status = isEnglish ? 'Some map tiles could not load' : '地図の一部を取得できませんでした';
  else if (result?.status === 'countError') status = isEnglish ? 'Count unavailable' : '件数を取得できませんでした';
  else if (result?.count != null) status = isEnglish ? result.count.toLocaleString('en') + ' in Japan' : '国内 ' + result.count.toLocaleString('ja') + ' 件';
  else status = isEnglish ? 'Loading…' : '照合中…';

  const label = optionLabel(subject, isEnglish);
  const scope = speciesWide ? (isEnglish ? 'Species-wide' : '種全体') : '';
  const scopeName = speciesWide && (isEnglish ? result.taxon.name : result.taxon.preferred_common_name || result.taxon.name);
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
        </button> : <div className="break-words py-1 font-semibold leading-snug text-ink">{label}</div>}
      </div>
      <label className="inline-flex min-h-11 min-w-11 max-w-16 shrink-0 cursor-pointer flex-col-reverse items-center justify-center gap-1 text-center text-xs text-ink-muted">
        {toggleLabel}
        <input type="checkbox" aria-label={toggleLabel ? label + ' · ' + toggleLabel : label} checked={visible} disabled={!id}
          onChange={e => setLayerChoice({ id, visible: e.target.checked })}
          className="h-5 w-5 cursor-pointer" style={{ accentColor: mapColors[kind] }} />
      </label>
    </div>
    {speciesWide && <div className="mt-1 break-words text-xs leading-snug text-ink-muted">
      {isEnglish ? 'Records for ' + scopeName : '記録の対象は' + scopeName + 'です'}
    </div>}
    <div className="flex flex-wrap items-center gap-x-3 text-sm leading-6 text-ink-muted">
      <span role="status">
        {id && (result?.count != null && !tileError) ? <a href={observationsLink(id)} target="_blank" rel="noopener noreferrer"
          aria-label={isEnglish ? (scopeName || label) + ' · Japanese records on iNaturalist' : (scopeName || label) + 'の国内記録をiNaturalistで見る'}
          title={speciesWide ? result.taxon.name : undefined}
          className="inline-flex items-center gap-1 underline underline-offset-2">
          {speciesWide && (isEnglish ? scope + ' · ' : '種全体で')}{status}<ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3.5 w-3.5" />
        </a> : status}
      </span>
      {result?.status === 'unmatched' && name && <a
        href={'https://www.inaturalist.org/taxa/search?' + new URLSearchParams({ q: name })}
        target="_blank" rel="noopener noreferrer" className={actionStyle}>
        {isEnglish ? 'Search iNaturalist' : 'iNaturalistで名称を検索'}
      </a>}
      {(tileError || result?.status === 'error' || result?.status === 'countError') &&
        <button type="button" onClick={() => setAttempt(n => n + 1)} className={actionStyle}>{isEnglish ? 'Retry' : '再読み込み'}</button>}
      {id && (area || result?.status === 'countError' || tileError) && <a href={observationsLink(id, area)} target="_blank" rel="noopener noreferrer" className={actionStyle}>
        {area ? (isEnglish ? 'In this area' : 'この範囲の記録') : (isEnglish ? 'Records' : '観察記録')}
      </a>}
    </div>
    {map && visible && extent && <button type="button" onClick={() => onFocus(extent)}
      aria-label={isEnglish ? 'Fit map to ' + label + ' observations' : label + 'の観察範囲を表示'}
      className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-control text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
      <ViewfinderCircleIcon aria-hidden="true" className="h-4 w-4 shrink-0" />{isEnglish ? 'Show on map' : '観察範囲を表示'}
    </button>}
  </div>;
}

export default function ObservationMap({ subject, related, isEnglish }) {
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [bounds, setBounds] = useState(null);
  const [baseError, setBaseError] = useState(false);
  const [baseAttempt, setBaseAttempt] = useState(0);
  const [comparisonKey, setComparisonKey] = useState(null);
  const [primaryCoverage, setPrimaryCoverage] = useState(null);
  const [comparisonCoverage, setComparisonCoverage] = useState(null);
  const [firstFrame, setFirstFrame] = useState(null);
  const fitFrame = useRef(null);
  const [fallbacks, setFallbacks] = useState(new Map());
  const noteFallback = useCallback((key, coverage) => {
    setFallbacks(previous => previous.get(key) === coverage ? previous : new Map(previous).set(key, coverage));
  }, []);
  // Try a few identifiable hosts in catalogue order. Explicit choices always win,
  // including a taxon with zero Japanese observations.
  const candidates = related.filter(item => taxonQuery(item)).slice(0, 5);
  const automatic = candidates.find(item => !fallbacks.has(item.key))
    || candidates.find(item => fallbacks.get(item.key) === 'species') || candidates[0] || related[0];
  const comparison = related.find(item => item.key === comparisonKey) || automatic;

  useEffect(() => {
    if (firstFrame || primaryCoverage?.extent === undefined) return;
    if (primaryCoverage.extent) {
      setFirstFrame(primaryCoverage.extent);
    } else if (!comparison) {
      setFirstFrame(japanBounds);
    } else if (comparisonCoverage?.key === comparison.key && comparisonCoverage.extent !== undefined) {
      setFirstFrame(comparisonCoverage.extent || japanBounds);
    }
  }, [firstFrame, primaryCoverage, comparison, comparisonCoverage]);

  useEffect(() => {
    if (!firstFrame) return;
    const element = container.current;
    const instance = L.map(element, { dragging: !window.matchMedia('(pointer: coarse)').matches, scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.25, minZoom: 3, maxZoom: 18, trackResize: false, maxBounds: [[15, 116], [51, 161]], maxBoundsViscosity: 1 });
    L.control.zoom({ zoomInTitle: isEnglish ? 'Zoom in' : '拡大', zoomOutTitle: isEnglish ? 'Zoom out' : '縮小' }).addTo(instance);
    instance.attributionControl.setPrefix(false);
    instance.attributionControl.addAttribution('<a href="https://www.inaturalist.org/">iNaturalist</a>');
    const updateBounds = () => {
      const b = instance.getBounds();
      setBounds(b.contains(japanBounds) ? null : {
        swlat: b.getSouth(), swlng: Math.max(-180, b.getWest()),
        nelat: b.getNorth(), nelng: Math.min(180, b.getEast()),
      });
    };
    let frame = firstFrame;
    let fitting = false;
    function fit(extent) {
      frame = extent;
      fitting = true;
      instance.fitBounds(extent, { padding: extent === japanBounds ? [8, 8] : [26, 32], maxZoom: 9, animate: false });
      fitting = false;
    }
    instance.on('moveend', updateBounds);
    instance.on('movestart', () => { if (!fitting) frame = null; });
    fit(firstFrame);
    fitFrame.current = fit;
    const observer = new ResizeObserver(() => {
      instance.invalidateSize({ animate: false });
      if (frame) fit(frame);
    });
    observer.observe(element);
    setMap(instance);
    return () => { observer.disconnect(); fitFrame.current = null; instance.remove(); };
  }, [firstFrame, isEnglish]);

  useEffect(() => {
    if (!map) return;
    setBaseError(false);
    const base = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => setBaseError(true)).addTo(map);
    return () => { base.remove().off(); };
  }, [map, baseAttempt]);

  const dialog = useRef(null);
  const pickerButton = useRef(null);
  const [search, setSearch] = useState('');
  const pickerTitle = subject.kind === 'insect' ? (isEnglish ? 'Choose a host plant' : '食草を選ぶ') : (isEnglish ? 'Choose an insect' : '昆虫を選ぶ');
  const filter = normalizeForSearch(search.trim());
  const options = related.filter(item => !filter || normalizeForSearch(item.label + ' ' + (item.scientificName || '')).includes(filter));
  const openPicker = () => { setSearch(''); dialog.current?.showModal(); };
  const layerProps = { map, bounds, isEnglish, onFocus: extent => fitFrame.current?.(extent) };
  return <div className="grid lg:grid-cols-[minmax(0,1fr)_16rem]">
    <div className="grid content-start gap-3 border-b border-line px-4 py-3 min-[360px]:grid-cols-2 lg:col-start-2 lg:row-start-1 lg:grid-cols-1 lg:gap-5 lg:border-b-0 lg:border-l lg:p-5">
      <TaxonLayer key={subject.key + ':' + subject.scientificName} subject={subject} {...layerProps} onCoverage={setPrimaryCoverage} />
      {comparison && <TaxonLayer key={comparison.kind + ':' + comparison.key + ':' + comparison.scientificName}
        subject={comparison} {...layerProps} onCoverage={setComparisonCoverage} pickerButton={pickerButton} onPick={related.length > 1 ? openPicker : undefined}
        onFallback={comparisonKey === null ? noteFallback : undefined} />}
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
    <div className="relative isolate min-w-0 lg:col-start-1 lg:row-start-1">
      <div ref={container} role="region" aria-label={isEnglish ? 'Observation locations in Japan' : '日本の観察地点'}
        className="isolate z-0 h-[clamp(19rem,56svh,28rem)] w-full bg-surface-raised lg:h-[clamp(26rem,42vw,36rem)]" />
      {!map && <div role="status" className="absolute inset-0 grid place-items-center text-sm text-ink-muted">
        {isEnglish ? 'Loading map…' : '地図を読み込んでいます…'}
      </div>}
      {bounds && <button type="button" onClick={() => fitFrame.current?.(japanBounds)}
        className="absolute right-3 top-3 inline-flex min-h-10 items-center gap-1 rounded-control border border-line bg-surface px-3 text-sm font-medium text-ink shadow-e1">
        <ArrowsPointingOutIcon aria-hidden="true" className="h-4 w-4" />{isEnglish ? 'Japan' : '全国表示'}
      </button>}
    </div>
    {baseError && <p role="status" className="px-4 py-2 text-sm text-ink-muted lg:col-span-2">{isEnglish ? 'Some base map tiles could not load. ' : '背景地図の一部を取得できませんでした。 '}
      <button type="button" className={actionStyle} onClick={() => setBaseAttempt(n => n + 1)}>{isEnglish ? 'Retry' : '再読み込み'}</button></p>}
  </div>;
}
