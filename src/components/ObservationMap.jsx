import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowTopRightOnSquareIcon, ChevronDownIcon, XMarkIcon, ArrowsPointingOutIcon, GlobeAsiaAustraliaIcon, ViewfinderCircleIcon } from '@heroicons/react/24/outline';
import { MapPinIcon } from '@heroicons/react/24/solid';
import { normalizeForSearch } from '../utils/text';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './ObservationMap.css';
import { gridCellKm, insectPointsZoom, mapColors, observationSummary, observationsLink, resolveTaxon, taxonQuery, tileUrl } from '../utils/inaturalist';

const japanBounds = [[20.4, 122.9], [45.6, 154]];
const mapButton = 'inline-flex min-h-10 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-sm font-medium text-ink shadow-e1';
const actionStyle = 'font-medium text-brand-700 underline underline-offset-2 dark:text-brand-300';

function optionLabel(taxon, isEnglish) {
  return isEnglish ? taxonQuery(taxon)?.name || taxon.label : taxon.label;
}

// The marks on the map: dots and squares while zoomed out, pins for insects up close.
function TaxonSymbol({ kind, detailed = false }) {
  const color = mapColors[kind];
  if (kind === 'insect' && detailed) return <MapPinIcon aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color }} />;
  return <span aria-hidden="true" className={'h-3 w-3 shrink-0 ' + (kind === 'insect' ? 'rounded-full' : '')} style={{ background: color }} />;
}

// The marks and the size of a square change with the zoom, so the key does too.
function MapKey({ kinds, overlap, detailed, zoom, isEnglish }) {
  const cell = gridCellKm(zoom);
  const width = cell >= 20 ? Math.round(cell / 10) * 10 : Math.round(cell);
  const insect = kinds.includes('insect');
  const plant = kinds.includes('plant');
  const item = 'inline-flex items-center gap-1.5';
  let note = '';
  if (width > 0 && (!detailed || plant)) note = isEnglish ? 'Each square is about ' + width + ' km wide.' : '1マスは約' + width + 'km四方です。';
  if (!detailed && insect) note += isEnglish ? ' Zoom in to see where insects were recorded.' : '拡大すると、昆虫は記録の地点で表示します。';
  return <>
    <ul className="flex flex-wrap gap-x-4 gap-y-0.5 text-ink">
      {insect && <li className={item}><TaxonSymbol kind="insect" detailed={detailed} />
        {detailed ? (isEnglish ? 'Insect record' : '昆虫の記録地点') : (isEnglish ? 'Squares with insect records' : '昆虫の記録があるマス')}</li>}
      {insect && detailed && <li className={item}>
        <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border-2 border-slate-300" style={{ background: mapColors.insect + '66' }} />
        {isEnglish ? 'Insect record, location obscured' : '位置をぼかした昆虫の記録'}</li>}
      {plant && <li className={item}><TaxonSymbol kind="plant" />{isEnglish ? 'Squares with host plant records' : '食草の記録があるマス'}</li>}
      {overlap && !detailed && <li className={item}>
        <span aria-hidden="true" className="grid h-3 w-3 shrink-0 place-items-center" style={{ background: mapColors.plant }}>
          <span className="h-2 w-2 rounded-full" style={{ background: mapColors.insect }} />
        </span>{isEnglish ? 'Squares with both' : '両方の記録があるマス'}</li>}
    </ul>
    {note && <p>{note}</p>}
  </>;
}

// Full screen covers the page like a modal dialog, so Tab stays within it.
function keepFocusInside(event, element) {
  const items = [...element.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), [tabindex="0"]')]
    .filter(item => item.getClientRects().length);
  const edge = event.shiftKey ? items[0] : items.at(-1);
  if (document.activeElement !== edge && element.contains(document.activeElement)) return;
  event.preventDefault();
  (event.shiftKey ? items.at(-1) : items[0])?.focus();
}

function TaxonLayer({ subject, map, bounds, detailed, isEnglish, onCoverage, onFocus, onFallback, onPick, pickerButton }) {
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
  const tiles = kind === 'insect' && detailed ? 'points' : 'grid';
  useEffect(() => {
    setTileError(false);
    if (!map || !id || !visible || empty) return;
    // Both grids share the same cells. Insect marks sit above the plant squares: dots
    // within them while zoomed out, then points, so coincident records retain both symbols.
    const dots = kind === 'insect' && tiles === 'grid';
    const layer = L.tileLayer(tileUrl(id, kind, tiles), {
      bounds: [[19, 121], [47, 155]], noWrap: true, maxZoom: 18, className: dots ? 'observation-dots' : '',
      opacity: dots ? 1 : 0.8, zIndex: kind === 'insect' ? 410 : 405,
    }).on('tileerror', () => setTileError(true)).addTo(map);
    // Leaflet unregisters map listeners on 'remove'. Keep that handler alive until removal.
    return () => { layer.remove().off(); };
  }, [id, kind, tiles, map, visible, empty, attempt]);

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
  // A name searched in Japanese has no Latin name in the catalogue. Show the one it matched.
  const scientific = vernacular ? result?.taxon?.name : name;
  const latin = text => text?.includes(' ') && text === scientific ? ' italic' : '';
  return <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-2 py-2">
    <label className="flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 text-center text-[11px] leading-tight text-ink-muted">
      <span className="flex items-center gap-1.5">
        <input type="checkbox" aria-label={toggleLabel ? label + ' · ' + toggleLabel : label} checked={visible} disabled={!id}
          onChange={e => setLayerChoice({ id, visible: e.target.checked })}
          className="h-5 w-5 cursor-pointer" style={{ accentColor: mapColors[kind] }} />
        <TaxonSymbol kind={kind} detailed={detailed} />
      </span>
      {role}{toggleLabel && <span>{toggleLabel}</span>}
    </label>
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {onPick ? <button type="button" ref={pickerButton} onClick={onPick} aria-haspopup="dialog"
          aria-label={(isEnglish ? 'Change ' + role.toLowerCase() : role + 'を変更') + '（' + label + '）'}
          className="relative inline-flex min-h-9 max-w-full items-center gap-1 rounded-md border border-line-strong bg-surface px-2 py-1 text-left font-semibold leading-snug text-ink before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] hover:bg-surface-raised">
          <span className={'min-w-0 break-words leading-snug' + latin(label)}>{label}</span><ChevronDownIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button> : <div className={'min-w-0 break-words font-semibold leading-snug text-ink' + latin(label)}>{label}</div>}
        {scientific && scientific !== label && <div className={'min-w-0 break-words text-xs leading-snug text-ink-muted' + latin(scientific)}>{scientific}</div>}
      </div>
      {speciesWide && <div className="break-words text-xs leading-snug text-ink-muted">
        {isEnglish ? 'Records for ' + scopeName : '記録の対象は' + scopeName + 'です'}
      </div>}
      <div className="flex flex-wrap items-center gap-x-3 text-xs leading-6 text-ink-muted">
        <span role="status" className="leading-6">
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
    </div>
    {map && visible && extent && <button type="button" onClick={() => onFocus(extent)}
      aria-label={isEnglish ? 'Fit map to ' + label + ' observations' : label + 'の観察範囲を表示'}
      className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-control text-[11px] font-medium leading-tight text-brand-700 hover:bg-surface-raised dark:text-brand-300">
      <ViewfinderCircleIcon aria-hidden="true" className="h-5 w-5" />{isEnglish ? 'Fit' : '範囲'}
    </button>}
  </div>;
}

export default function ObservationMap({ subject, related, isEnglish }) {
  const container = useRef(null);
  const panel = useRef(null);
  const openButton = useRef(null);
  const closeButton = useRef(null);
  const dialog = useRef(null);
  const pickerButton = useRef(null);
  const [map, setMap] = useState(null);
  const [bounds, setBounds] = useState(null);
  const [zoom, setZoom] = useState(null);
  const detailed = zoom >= insectPointsZoom;
  // Room the map takes up in the page. Held while it covers the screen, so the page keeps its place.
  const [pageHeight, setPageHeight] = useState(null);
  const isFullscreen = pageHeight !== null;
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
    // The contents button floats over the bottom right corner of the screen.
    instance.attributionControl.setPosition('bottomleft');
    instance.attributionControl.addAttribution('<a href="https://www.inaturalist.org/">iNaturalist</a>');
    const updateBounds = () => {
      const b = instance.getBounds();
      setZoom(Math.round(instance.getZoom()));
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
      maxZoom: 18, opacity: 0.55, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => setBaseError(true)).addTo(map);
    return () => { base.remove().off(); };
  }, [map, baseAttempt]);

  useEffect(() => {
    if (!map) return;
    // In the page, one finger scrolls past the map and two fingers move it. Full screen
    // leaves nothing to scroll, so the map takes every gesture.
    const drag = isFullscreen || !window.matchMedia('(pointer: coarse)').matches;
    map.dragging[drag ? 'enable' : 'disable']();
    map.scrollWheelZoom[isFullscreen ? 'enable' : 'disable']();
  }, [map, isFullscreen]);

  // iPhones have no full screen API for pages. Cover the viewport with CSS instead; the
  // ResizeObserver above refits the map to its new size, also after a rotation.
  const openFullscreen = () => {
    flushSync(() => setPageHeight(panel.current.offsetHeight));
    closeButton.current?.focus({ preventScroll: true });
  };
  const closeFullscreen = useCallback(() => {
    flushSync(() => setPageHeight(null));
    openButton.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!isFullscreen) return;
    const page = document.documentElement;
    const { overflow } = page.style;
    page.style.overflow = 'hidden';
    const onKeyDown = event => {
      // The picker is a modal of its own and handles its own keys.
      if (dialog.current?.open) return;
      if (event.key === 'Escape') closeFullscreen();
      if (event.key === 'Tab') keepFocusInside(event, panel.current);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { page.style.overflow = overflow; document.removeEventListener('keydown', onKeyDown); };
  }, [isFullscreen, closeFullscreen]);

  // The contents button shrinks while the map is behind it, at the bottom of the screen.
  useEffect(() => {
    const page = document.documentElement;
    let observer;
    const observe = () => {
      observer?.disconnect();
      observer = new IntersectionObserver(([entry]) => page.toggleAttribute('data-map-behind-contents', entry.isIntersecting),
        { rootMargin: `-${Math.max(0, window.innerHeight - 110)}px 0px 0px 0px` });
      observer.observe(container.current);
    };
    observe();
    window.addEventListener('resize', observe);
    return () => {
      window.removeEventListener('resize', observe);
      observer.disconnect();
      page.removeAttribute('data-map-behind-contents');
    };
  }, []);

  const [search, setSearch] = useState('');
  const pickerTitle = subject.kind === 'insect' ? (isEnglish ? 'Choose a host plant' : '食草を選ぶ') : (isEnglish ? 'Choose an insect' : '昆虫を選ぶ');
  const filter = normalizeForSearch(search.trim());
  const options = related.filter(item => !filter || normalizeForSearch(item.label + ' ' + (item.scientificName || '')).includes(filter));
  const openPicker = () => { setSearch(''); dialog.current?.showModal(); };
  const layerProps = { map, bounds, detailed, isEnglish, onFocus: extent => fitFrame.current?.(extent) };
  const title = isEnglish ? 'Observations in Japan' : '日本の観察記録マップ';
  const overlap = Boolean(primaryCoverage?.extent && comparisonCoverage?.extent && comparisonCoverage.key === comparison?.key);
  return <div style={isFullscreen ? { height: pageHeight } : undefined}>
    <div ref={panel} {...(isFullscreen && { role: 'dialog', 'aria-modal': true, 'aria-label': title })} className={isFullscreen
      ? 'fixed inset-0 z-[90] grid h-dvh grid-rows-[auto_auto_minmax(12rem,1fr)_auto] overflow-y-auto overscroll-contain bg-surface sm:grid-cols-[minmax(0,1fr)_18rem] sm:grid-rows-[auto_auto_minmax(0,1fr)]'
      : 'grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr]'}>
      {isFullscreen && <div className="flex items-center justify-between gap-3 border-b border-line pl-4 pr-1 sm:col-span-2">
        <p className="font-semibold text-ink">{title}</p>
        <button type="button" ref={closeButton} onClick={closeFullscreen}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-3 text-sm font-medium text-ink hover:bg-surface-raised">
          <XMarkIcon aria-hidden="true" className="h-5 w-5" />{isEnglish ? 'Close' : '閉じる'}
        </button>
      </div>}
      <div className={'content-start divide-y divide-line border-b border-line px-2 ' + (isFullscreen
        ? 'sm:col-start-2 sm:row-start-2 sm:border-l' : 'lg:col-start-2 lg:row-start-1 lg:border-l')}>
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
      <div className={'relative isolate min-w-0 ' + (isFullscreen ? 'min-h-0 sm:col-start-1 sm:row-span-2 sm:row-start-2'
        : 'h-[clamp(19rem,56svh,28rem)] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-auto lg:min-h-[clamp(26rem,42vw,36rem)]')}>
        <div ref={container} role="region" aria-label={isEnglish ? 'Observation locations in Japan' : '日本の観察地点'}
          className="observation-map isolate z-0 !absolute inset-0" />
        {!map && <div role="status" className="absolute inset-0 grid place-items-center bg-surface-raised text-sm text-ink-muted">
          {isEnglish ? 'Loading map…' : '地図を読み込んでいます…'}
        </div>}
        {/* Beside the zoom buttons. Japan runs from the lower left to the upper right, so this corner is free. */}
        {map && <div className="absolute left-[3.875rem] top-2.5 flex flex-col items-start gap-1">
          {!isFullscreen && <button type="button" ref={openButton} onClick={openFullscreen} className={mapButton}>
            <ArrowsPointingOutIcon aria-hidden="true" className="h-4 w-4" />{isEnglish ? 'Full screen' : '全画面'}
          </button>}
          {bounds && <button type="button" onClick={() => fitFrame.current?.(japanBounds)} className={mapButton}>
            <GlobeAsiaAustraliaIcon aria-hidden="true" className="h-4 w-4" />{isEnglish ? 'Japan' : '全国表示'}
          </button>}
        </div>}
      </div>
      <div className={'space-y-1 px-4 py-3 text-xs leading-5 text-ink-muted ' + (isFullscreen
        ? 'border-t border-line pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:col-start-2 sm:row-start-3 sm:border-l sm:border-t-0'
        : 'border-t border-line lg:col-start-2 lg:row-start-2 lg:border-l lg:border-t-0')}>
        {zoom !== null && <MapKey kinds={[subject.kind, comparison?.kind]} overlap={overlap} detailed={detailed} zoom={zoom} isEnglish={isEnglish} />}
        <p>{isEnglish ? 'These are records posted to iNaturalist, not the full range. A blank area does not mean the species is absent.'
          : 'iNaturalistに投稿された記録で、分布の全体ではありません。空白の地域にも生息・生育している可能性があります。'}</p>
        {!isFullscreen && <p className="hidden [@media(pointer:coarse)]:block">{isEnglish ? 'Move the map with two fingers, or open it full screen to use one.'
          : '地図は2本指で動かせます。全画面では1本指で動かせます。'}</p>}
        {baseError && <p role="status">{isEnglish ? 'Some base map tiles could not load. ' : '背景地図の一部を取得できませんでした。 '}
          <button type="button" className={actionStyle} onClick={() => setBaseAttempt(n => n + 1)}>{isEnglish ? 'Retry' : '再読み込み'}</button></p>}
      </div>
    </div>
  </div>;
}
