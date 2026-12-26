import React, { useMemo, useRef, useEffect, useCallback, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import ForceGraph2D from 'react-force-graph-2d';
import { createTextTooltip } from '../utils/textTooltip.js';
import useInsectImageIndex from '../hooks/useInsectImageIndex';
import useNetworkScientificName from '../hooks/useNetworkScientificName';
import usePlantImageFilenames from '../hooks/usePlantImageFilenames';
import { buildInsectPath } from '../utils/insectSlug';
import { makeDetailLinkState } from '../utils/navState';
import { isEnglishLocale } from '../utils/locale';
import { buildPlantPath } from '../utils/siteTaxonomy';
import InfoPopover from './InfoPopover';
import ImageModal from './ImageModal';
import NetworkHelp from './network/NetworkHelp';
import { NetworkLegendStrip } from './network/NetworkLegend';
import NetworkNodeList from './network/NetworkNodeList';
import NetworkRelationFilter from './network/NetworkRelationFilter';
import NetworkSelectionPanel from './network/NetworkSelectionPanel';
import { endpointId, networkGroup, groupNetwork, fitNetworkBounds, NETWORK_PHOTO_SIZES, networkNodeRadius, focusedNetworkFrame, networkPreviewCandidates } from '../utils/networkView.js';
import { buildFoodWebGraph, collectNeighborhood, filterGraphByRelation } from '../utils/foodWebGraphData.js';
import {
  buildInsectLookup,
  buildPlantInsectMeta,
  buildVisitedPlantsByInsect,
  buildVisitorsByPlant,
  getInsectPlantItems,
  getPlantInsects,
} from '../utils/foodWebRecords.js';
import { createLabelMeasurer, createNodeLabeler, createNodePainter, createPointerAreaPainter } from '../utils/networkCanvas.js';
import { buildInsectImageUrls, buildPlantImageUrls, buildPlantScientificBaseMap, createNetworkImageStore } from '../utils/networkImages.js';
import { createAnchorForce, createCollideForce, seedGraphNodePositions } from '../utils/networkLayout.js';
import { getRelationStyle, relationStyleLabel } from '../utils/networkRelations.js';

// ネットワーク図: 画像がある種はサムネで表示。画像が無い場合は従来の円にフォールバック。
// 依存の fetch 失敗や画像読み込み失敗があっても必ず描画が続くように防御的に実装。

const isNodePinned = (node) => !!node && (typeof node.fx === 'number' || typeof node.fy === 'number');

const FoodWebGraph = React.memo(function FoodWebGraph({
  currentInsect,
  currentPlantName,
  plantInsects,
  allInsects,
  plantDetails = {},
  hostPlantsMap,
  flowerVisitPlants,
  theme,
  locale = 'ja',
  width = 720,
  height = 520
}) {
  const fgRef = useRef(null);
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isDark = theme === 'dark';
  const isEnglish = isEnglishLocale(locale);
  const [isCompactPanel, setIsCompactPanel] = useState(false);
  const [desktopControlsOpen, setDesktopControlsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [photoSize, setPhotoSize] = useState('large');
  const [photoPreview, setPhotoPreview] = useState(null);
  const [groupMode, setGroupMode] = useState('auto');
  const [expandedGroups, setExpandedGroups] = useState(new Set());
  const selectionPanelRef = useRef(null);
  const listButtonRef = useRef(null);
  const settingsButtonRef = useRef(null);
  const settingsPanelId = useId();
  const closeSettings = () => {
    setDesktopControlsOpen(false);
    settingsButtonRef.current?.focus({ preventScroll: true });
  };
  const handleSettingsEscape = (event) => {
    if (!desktopControlsOpen || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    closeSettings();
  };
  const pendingKeyboardFocusRef = useRef(false);
  const pendingSettledSelectionRef = useRef(null);
  const [measureLabel] = useState(createLabelMeasurer);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // OSの「視差効果を減らす」設定を尊重してリンク粒子アニメーションを止める
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // プログラム由来のズームイベントを無視するための期限（エポックms）。
  // force-graphはzoomToFit等の自動ズームに加え、キャンバスのリサイズ時にも内部で
  // translateBy（＝zoomイベント発火）を行うため、これがないと初期フィットが
  // 「ユーザー操作」と誤認されて無効化され、ガイド表示も出ないまま消える。
  // 初期値はマウント直後のキャンバス初期化イベントをカバーする
  const programmaticZoomUntilRef = useRef(Date.now() + 1500);

  // モバイルレスポンシブ: コンテナ幅を監視してグラフサイズを動的に決定
  const [graphSize, setGraphSize] = useState(() => ({ width, height }));
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const updateSize = (containerWidth, containerHeight) => {
      if (containerWidth <= 0) return;
      // サイズ変更に伴うforce-graph内部のズーム調整はユーザー操作ではない。
      // 子コンポーネントのエフェクトが親より先に走るため、ここで期限を先に延ばす
      programmaticZoomUntilRef.current = Math.max(programmaticZoomUntilRef.current, Date.now() + 800);
      // 実測の高さでキャンバスを埋める（測れないときだけ height を使う）
      const next = {
        width: Math.max(1, Math.floor(containerWidth)),
        height: Math.max(1, Math.floor(containerHeight || height))
      };
      setGraphSize((prev) => (
        prev.width === next.width && prev.height === next.height
          ? prev
          : next
      ));
    };
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) updateSize(entry.contentRect.width, entry.contentRect.height);
    });
    ro.observe(el);
    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);
    return () => ro.disconnect();
    // スマホ用とPC用の配置が切り替わったときも測り直す
  }, [height, isCompactPanel]);

  const insectLookup = useMemo(() => buildInsectLookup(allInsects), [allInsects]);
  const visitedPlantsByInsect = useMemo(() => buildVisitedPlantsByInsect(flowerVisitPlants), [flowerVisitPlants]);
  const visitorsByPlant = useMemo(() => buildVisitorsByPlant(flowerVisitPlants, allInsects), [allInsects, flowerVisitPlants]);
  const plantInsectMeta = useMemo(() => buildPlantInsectMeta({
    currentPlantName,
    plantInsects,
    allInsects,
    hostPlantsMap,
    insectLookup,
    visitorsByPlant
  }), [allInsects, currentPlantName, hostPlantsMap, insectLookup, plantInsects, visitorsByPlant]);

  // image index caches（共有フック経由・再マウント時は同期初期化）
  const { imageNames, imageExtensions, normalizedEntries } = useInsectImageIndex();
  const plantImageNames = usePlantImageFilenames();

  const [imageStore] = useState(() => createNetworkImageStore(() => {
    try { fgRef.current && fgRef.current.refresh(); } catch { /* ignore */ }
  }));

  const ignoreNextNodeClickRef = useRef(false);
  const activeTouchPointersRef = useRef(new Set());
  const longPressTimerRef = useRef(null);
  const longPressStartRef = useRef(null);
  const isPinDraggingRef = useRef(false);
  const pinDragPointerIdRef = useRef(null);
  const pinDragNodeIdRef = useRef(null);
  const hasUserInteractedRef = useRef(false);
  const [hoverNodeId, setHoverNodeId] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [labelMode, setLabelMode] = useState('auto'); // auto | all | none
  const [relationFilter, setRelationFilter] = useState('all');
  const [nodeListOpen, setNodeListOpen] = useState(false);
  const [pinVersion, setPinVersion] = useState(0);
  const [isPinDragging, setIsPinDragging] = useState(false);
  // PCでのホイールズームはクリックで有効化する（ページスクロールを奪わないため）。
  // マウスがグラフ外へ出たら自動的に無効へ戻す
  const [desktopZoomActive, setDesktopZoomActive] = useState(false);
  // スマホで図そのものを動かす操作中か（それ以外は1本指でページをスクロールする）
  const [touchGraphActive, setTouchGraphActive] = useState(false);
  // 中心からの基準リンク距離（最内リングの半径）。ノード数が多い場合は
  // computeRingLayout がこの値を基準に複数リングへ距離を割り振る
  const linkDistance = useMemo(() => {
    if (currentPlantName) {
      return isCompactPanel ? 66 : 100;
    }
    return isCompactPanel ? 58 : 86;
  }, [currentPlantName, isCompactPanel]);

  useEffect(() => {
    hasUserInteractedRef.current = false;
  }, [currentInsect?.name, currentPlantName]);

  useEffect(() => {
    setRelationFilter('all');
    setSearchQuery('');
    setPhotoPreview(null);
    setGroupMode('auto');
    setExpandedGroups(new Set());
    setSelectedNodeId(null);
    setNodeListOpen(false);
    setIsPinDragging(false);
    setDesktopControlsOpen(false);

  }, [currentInsect?.name, currentPlantName]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 899px)');
    const update = () => setIsCompactPanel(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  // 画像インデックスの読み込みは useInsectImageIndex / usePlantImageFilenames が担う

  const insectImageCandidates = useCallback(
    (detail) => buildInsectImageUrls(detail, { imageNames, imageExtensions, normalizedEntries }),
    [imageNames, imageExtensions, normalizedEntries]
  );
  const plantScientificBaseMap = useMemo(() => buildPlantScientificBaseMap(plantDetails), [plantDetails]);
  const plantImageCandidates = useCallback(
    (plantName) => buildPlantImageUrls(plantName, { plantImageNames, plantScientificBaseMap }),
    [plantImageNames, plantScientificBaseMap]
  );

  const currentCenterNodeId = currentPlantName
    ? `plant:${currentPlantName}`
    : currentInsect?.name
      ? `insect:${currentInsect.name}`
      : null;

  const baseGraphData = useMemo(() => {
    const graph = buildFoodWebGraph({
      currentPlantName,
      currentInsect,
      plantInsectMeta,
      visitedPlantsByInsect,
      visitorsByPlant,
      hostPlantsMap,
      insectLookup,
      plantDetails,
      plantImageCandidates,
      insectImageCandidates,
      linkDistance,
      isCompactPanel,
      isEnglish
    });
    seedGraphNodePositions({
      nodes: graph.nodes,
      centerNodeId: currentCenterNodeId,
      currentPlantName,
      width,
      height,
      isCompactPanel
    });
    return graph;
  }, [currentCenterNodeId, currentInsect, currentPlantName, height, hostPlantsMap, insectImageCandidates, insectLookup, isCompactPanel, isEnglish, linkDistance, plantDetails, plantImageCandidates, plantInsectMeta, visitedPlantsByInsect, visitorsByPlant, width]);

  const relationshipGraphData = useMemo(
    () => filterGraphByRelation(baseGraphData, relationFilter, currentCenterNodeId),
    [baseGraphData, currentCenterNodeId, relationFilter]
  );

  const graphData = useMemo(() => groupNetwork(relationshipGraphData, {
    expanded: expandedGroups, enabled: groupMode === 'auto', isEnglish,
  }), [relationshipGraphData, expandedGroups, groupMode, isEnglish]);

  const collapsedGroups = graphData.groups.filter(group => !expandedGroups.has(group.id));

  const viewStats = useMemo(() => ({
    primaryLabel: baseGraphData.summary.primaryLabel,
    primaryShown: relationshipGraphData.nodes.filter(node => currentPlantName ? node.type.startsWith('insect') : node.type.startsWith('plant')).length,
    primaryTotal: baseGraphData.summary.primaryTotal,
    visibleLinks: relationshipGraphData.links.length,
    totalLinks: baseGraphData.links.length
  }), [baseGraphData, relationshipGraphData, currentPlantName]);

  const graphLayoutMetrics = useMemo(() => {
    const nodeCount = graphData.nodes.length;
    return {
      chargeStrength: isCompactPanel ? -170 : nodeCount > 28 ? -250 : -220,
      denseLabelThreshold: isCompactPanel ? 12 : 16
    };
  }, [graphData.nodes.length, isCompactPanel]);

  // 中心種と直接つながるノード（第一リング）。初期ズームの対象と、密なグラフでの
  // ラベル常時表示の対象を決めるのに使う
  const primaryNeighborIds = useMemo(
    () => collectNeighborhood(graphData.links, currentCenterNodeId).nodeIds,
    [currentCenterNodeId, graphData.links]
  );

  // selection safety: clear when graph changes
  useEffect(() => {
    if (!selectedNodeId) return;
    if (relationshipGraphData.nodes.some(n => n.id === selectedNodeId)) return;
    setSelectedNodeId(null);
  }, [relationshipGraphData.nodes, selectedNodeId]);

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    return relationshipGraphData.nodes.find(n => n.id === selectedNodeId) || null;
  }, [relationshipGraphData.nodes, selectedNodeId]);

  const selectedScientificName = useNetworkScientificName(selectedNode);

  const activeHoverNodeId = selectedNodeId ? null : hoverNodeId;
  const activeNodeId = selectedNodeId || activeHoverNodeId;
  const { nodeIds: highlightNodeIds, links: highlightLinks } = useMemo(
    () => collectNeighborhood(graphData.links, activeNodeId),
    [activeNodeId, graphData.links]
  );

  const selectedDegree = useMemo(
    () => (selectedNode ? collectNeighborhood(relationshipGraphData.links, selectedNode.id).links.size : 0),
    [relationshipGraphData.links, selectedNode]
  );

  const selectedInsectPlantData = useMemo(() => {
    if (!selectedNode?.type?.startsWith('insect')) {
      return { hostItems: [], flowerItems: [] };
    }
    const detail = selectedNode.raw;
    if (!detail) return { hostItems: [], flowerItems: [] };
    return getInsectPlantItems(detail, visitedPlantsByInsect);
  }, [selectedNode, visitedPlantsByInsect]);

  const selectedPlantInsects = useMemo(() => {
    if (!selectedNode?.type?.startsWith('plant')) return [];
    return getPlantInsects(selectedNode.name, { hostPlantsMap, visitorsByPlant, insectLookup });
  }, [hostPlantsMap, insectLookup, selectedNode, visitorsByPlant]);

  // 固定の状態はノード自身（fx・fy）が持つので、変えたことを pinVersion で知らせ、図も動かし直す
  const refreshAfterPinChange = useCallback(() => {
    setPinVersion((prev) => prev + 1);
    try {
      fgRef.current?.d3ReheatSimulation();
      fgRef.current?.refresh();
    } catch {
      // ignore
    }
  }, []);

  const pinNodeById = useCallback((nodeId) => {
    if (!nodeId) return;
    const node = baseGraphData.nodes.find((item) => item.id === nodeId);
    if (!node) return;
    node.fx = typeof node.x === 'number' ? node.x : 0;
    node.fy = typeof node.y === 'number' ? node.y : 0;
    refreshAfterPinChange();
  }, [baseGraphData.nodes, refreshAfterPinChange]);

  const unpinNodeById = useCallback((nodeId) => {
    if (!nodeId) return;
    const node = baseGraphData.nodes.find((item) => item.id === nodeId);
    if (!node) return;
    node.fx = undefined;
    node.fy = undefined;
    refreshAfterPinChange();
  }, [baseGraphData.nodes, refreshAfterPinChange]);

  const clearPinnedNodes = useCallback(() => {
    let changed = false;
    baseGraphData.nodes.forEach((node) => {
      if (!isNodePinned(node)) return;
      node.fx = undefined;
      node.fy = undefined;
      changed = true;
    });
    if (!changed) return;
    refreshAfterPinChange();
  }, [baseGraphData.nodes, refreshAfterPinChange]);

  const pinnedNodeCount = useMemo(
    () => {
      void pinVersion;
      return baseGraphData.nodes.reduce((count, node) => count + (isNodePinned(node) ? 1 : 0), 0);
    },
    [baseGraphData.nodes, pinVersion]
  );

  const selectedNodePinned = useMemo(
    () => {
      void pinVersion;
      return selectedNode ? isNodePinned(selectedNode) : false;
    },
    [selectedNode, pinVersion]
  );

  const legendTypeSet = useMemo(() => new Set(relationshipGraphData.nodes.map((n) => n.type)), [relationshipGraphData.nodes]);
  const hasFlowerRelations = useMemo(
    () => baseGraphData.links.some((link) => link.relation === 'flower' || link.relation === 'both'),
    [baseGraphData.links]
  );
  const legendRelationSet = useMemo(() => new Set(graphData.links.map((l) => l.relation || 'unknown')), [graphData.links]);

  const focusNodeById = useCallback((nodeId) => {
    const node = relationshipGraphData.nodes.find(n => n.id === nodeId);
    if (!node) return;
    hasUserInteractedRef.current = true;
    const groupId = networkGroup(node).id;
    setExpandedGroups(new Set(graphData.groups.some(group => group.id === groupId) ? [groupId] : []));
    pendingKeyboardFocusRef.current = true;
    pendingSettledSelectionRef.current = nodeId;
    setSelectedNodeId(nodeId);
    setHoverNodeId(null);
    setNodeListOpen(false);
  }, [relationshipGraphData.nodes, graphData.groups]);

  const focusNodeByName = useCallback((name, typeHint) => {
    const id = typeHint === 'plant' ? `plant:${name}` : `insect:${name}`;
    if (relationshipGraphData.nodes.some(node => node.id === id)) focusNodeById(id);
    else navigate(typeHint === 'plant' ? buildPlantPath(name) : buildInsectPath(insectLookup.get(name) || { name }), { state: makeDetailLinkState(location) });
  }, [focusNodeById, relationshipGraphData.nodes, navigate, insectLookup, location]);

  const keepSelectionInView = useCallback((force = false) => {
    const graph = fgRef.current;
    const node = graphData.nodes.find(item => item.id === selectedNodeId);
    if (!graph || !node || nodeListOpen || isPinDraggingRef.current) return;
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
    const point = graph.graph2ScreenCoords(node.x, node.y);
    const margin = focusedNetworkFrame(1, 1, 1, graphSize.width, graphSize.height).width / 2 + 12;
    const nearEdge = point.x < margin + 40 || point.x > graphSize.width - margin - 40
      || point.y < margin + 24 || point.y > graphSize.height - margin - 24;
    if (!force && !nearEdge) return;
    const duration = prefersReducedMotion ? 0 : 220;
    programmaticZoomUntilRef.current = Date.now() + duration + 150;
    graph.centerAt(node.x, node.y, duration);
  }, [selectedNodeId, graphData.nodes, graphSize.width, graphSize.height, prefersReducedMotion, nodeListOpen]);

  useEffect(() => {
    if (!selectedNodeId || nodeListOpen) return;
    const frame = requestAnimationFrame(() => {
      keepSelectionInView(pendingKeyboardFocusRef.current);
      if (pendingKeyboardFocusRef.current) {
        pendingKeyboardFocusRef.current = false;
        selectionPanelRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedNodeId, nodeListOpen, keepSelectionInView]);

  useEffect(() => {
    if (!selectedNodeId || !isCompactPanel || nodeListOpen || isPinDraggingRef.current) return;
    const frame = requestAnimationFrame(() => {
      const panel = selectionPanelRef.current;
      const canvas = containerRef.current;
      if (!panel || !canvas) return;
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const height = viewport?.height ?? window.innerHeight;
      const graphTop = canvas.getBoundingClientRect().top;
      const panelBottom = panel.getBoundingClientRect().bottom;
      const behavior = prefersReducedMotion ? 'instant' : 'smooth';
      if (graphTop < top && panelBottom - graphTop <= height) {
        canvas.scrollIntoView({ block: 'start', behavior });
      } else if (panelBottom > top + height) {
        panel.scrollIntoView({ block: 'nearest', behavior });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedNodeId, isCompactPanel, nodeListOpen, prefersReducedMotion]);

  const beginProgrammaticZoom = useCallback((ms) => {
    programmaticZoomUntilRef.current = Math.max(programmaticZoomUntilRef.current, Date.now() + ms);
  }, []);

  const getNodeLabel = useMemo(() => createNodeLabeler({
    labelMode,
    nodeCount: graphData.nodes.length,
    denseLabelThreshold: graphLayoutMetrics.denseLabelThreshold,
    primaryNeighborIds,
    isEnglish
  }), [graphData.nodes.length, graphLayoutMetrics.denseLabelThreshold, isEnglish, labelMode, primaryNeighborIds]);

  const fitGraphToViewport = useCallback((duration = 400) => {
    if (!fgRef.current) return;
    // 実際に描くラベル（密な図では短縮・非表示）で幅を見積もり、必要以上に縮小しない
    const labeledNodes = graphData.nodes.map((node) => ({ ...node, name: getNodeLabel(node) ?? '' }));
    const fit = fitNetworkBounds(labeledNodes, graphSize.width, graphSize.height, measureLabel, photoSize);
    if (!fit) return;
    beginProgrammaticZoom(duration + 300);
    fgRef.current.centerAt(fit.x, fit.y, duration);
    fgRef.current.zoom(fit.zoom, duration);
  }, [beginProgrammaticZoom, getNodeLabel, graphData.nodes, graphSize.width, graphSize.height, measureLabel, photoSize]);

  // Refitting after panel/viewport changes keeps labels inside the actual canvas.
  useEffect(() => {
    if (selectedNodeId || hasUserInteractedRef.current) return;
    const frame = requestAnimationFrame(() => fitGraphToViewport(220));
    return () => cancelAnimationFrame(frame);
  }, [fitGraphToViewport, selectedNodeId]);

  // ノード（サムネ）同士の重なりを防ぐ衝突力。半径は描画半径＋ラベル余白ぶん
  const collideForce = useMemo(
    () => createCollideForce((node) => networkNodeRadius(node, photoSize) * 1.5 + 5),
    [photoSize]
  );

  useEffect(() => {
    if (!fgRef.current) return;
    try {
      const chargeForce = fgRef.current.d3Force?.('charge');
      if (chargeForce?.strength) {
        chargeForce.strength(graphLayoutMetrics.chargeStrength);
      }
      const linkForce = fgRef.current.d3Force?.('link');
      if (linkForce?.distance) {
        // 複数リング配置のため距離はリンクごとに持つ（未設定リンクは基準距離）
        linkForce.distance((link) => (typeof link?.distance === 'number' ? link.distance : linkDistance));
      }
      if (linkForce?.strength) {
        // d3既定の強度は 1/次数 で、中心ノードの次数が大きいスポーク構造では
        // 指定距離がほぼ効かない（chargeに負けてリングが崩れる）ため固定強度にする
        linkForce.strength(0.9);
      }
      fgRef.current.d3Force?.('collide', collideForce);
      fgRef.current.d3Force?.('anchorCenter', currentCenterNodeId ? createAnchorForce(currentCenterNodeId) : null);
      fgRef.current.d3ReheatSimulation?.();
    } catch {
      // ignore
    }
  }, [collideForce, currentCenterNodeId, graphData.links.length, graphData.nodes.length, graphLayoutMetrics.chargeStrength, linkDistance]);

  // initial fit
  useEffect(() => {
    if (!fgRef.current) return;
    if (hasUserInteractedRef.current) return;
    const t = setTimeout(() => {
      fitGraphToViewport(420);
    }, 250);
    return () => clearTimeout(t);
  }, [fitGraphToViewport]);

  // hover highlight (preview only; selection takes precedence)
  const handleNodeHover = useCallback((node) => {
    if (selectedNodeId) return;
    setHoverNodeId(node ? node.id : null);
  }, [selectedNodeId]);

  const markUserInteracted = useCallback(() => {
    pendingSettledSelectionRef.current = null;
    hasUserInteractedRef.current = true;
  }, []);

  // click toggles selection (navigation moved to the detail panel)
  const handleNodeClick = useCallback((node) => {
    if (!node) return;
    if (ignoreNextNodeClickRef.current) {
      ignoreNextNodeClickRef.current = false;
      return;
    }
    markUserInteracted();
    if (node.type === 'group') {
      hasUserInteractedRef.current = false;
      setExpandedGroups(previous => new Set([...previous, node.id]));
      return;
    }
    pendingSettledSelectionRef.current = node.id;
    setNodeListOpen(false);
    setSelectedNodeId(prev => (prev === node.id ? null : node.id));
    setHoverNodeId(null);
  }, [markUserInteracted]);

  const handleBackgroundClick = useCallback(() => {
    markUserInteracted();
    setSelectedNodeId(null);
    setHoverNodeId(null);
    setNodeListOpen(false);
  }, [markUserInteracted]);

  const focusedNode = selectedNodeId && !nodeListOpen ? graphData.nodes.find(node => node.id === selectedNodeId) : null;
  // ノードとラベルを描く
  const nodePainter = useMemo(() => createNodePainter({
    graphRef: fgRef,
    imageStore,
    getNodeLabel,
    focusedNode,
    selectedNodeId,
    hoverNodeId,
    highlightNodeIds,
    labelMode,
    photoSize,
    canvasWidth: graphSize.width,
    canvasHeight: graphSize.height,
    isDark
  }), [focusedNode, getNodeLabel, graphSize.height, graphSize.width, highlightNodeIds, hoverNodeId, imageStore, isDark, labelMode, photoSize, selectedNodeId]);

  // クリックやタップの当たり判定。関数が変わると判定用のキャンバスがすぐ塗り直されるので、使う値が変わったときだけ作り直す
  const nodePointerAreaPaint = useMemo(() => createPointerAreaPainter({
    imageStore,
    focusedNode,
    photoSize,
    canvasWidth: graphSize.width,
    canvasHeight: graphSize.height
  }), [focusedNode, graphSize.height, graphSize.width, imageStore, photoSize]);

  // zoom controls
  const zoomIn = useCallback(() => {
    if (!fgRef.current) return;
    markUserInteracted();
    fgRef.current.zoom(fgRef.current.zoom() * 1.4, 350);
  }, [markUserInteracted]);
  const zoomOut = useCallback(() => {
    if (!fgRef.current) return;
    markUserInteracted();
    fgRef.current.zoom(fgRef.current.zoom() / 1.4, 350);
  }, [markUserInteracted]);
  const resetView = useCallback(() => {
    if (!fgRef.current) return;
    hasUserInteractedRef.current = false;
    setSelectedNodeId(null);
    setHoverNodeId(null);
    setNodeListOpen(false);
    fitGraphToViewport(prefersReducedMotion ? 0 : 240);
  }, [fitGraphToViewport, prefersReducedMotion]);
  // touch interactions: long-press to pin-drag
  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  }, []);

  useEffect(() => {
    return () => cancelLongPress();
  }, [cancelLongPress]);

  const getRelativePoint = useCallback((event) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }, []);

  const findNearestNode = useCallback((screenX, screenY) => {
    if (!fgRef.current) return null;
    if (!graphData.nodes || graphData.nodes.length === 0) return null;

    try {
      const graphPt = fgRef.current.screen2GraphCoords(screenX, screenY);
      const graphPt2 = fgRef.current.screen2GraphCoords(screenX + 26, screenY);
      const threshold = Math.max(8, Math.abs(graphPt2.x - graphPt.x));

      let best = null;
      let bestDist = Infinity;
      for (const node of graphData.nodes) {
        if (typeof node?.x !== 'number' || typeof node?.y !== 'number') continue;
        const dist = Math.hypot(node.x - graphPt.x, node.y - graphPt.y);
        if (dist < bestDist) {
          best = node;
          bestDist = dist;
        }
      }
      if (!best || bestDist > threshold) return null;
      return best;
    } catch {
      return null;
    }
  }, [graphData.nodes]);

  const beginPinDrag = useCallback((node, pointerId) => {
    if (!node) return;
    ignoreNextNodeClickRef.current = true;
    isPinDraggingRef.current = true;
    setIsPinDragging(true);
    pinDragNodeIdRef.current = node.id;
    pinDragPointerIdRef.current = pointerId;
    setSelectedNodeId(node.id);
    setHoverNodeId(null);
    node.fx = typeof node.x === 'number' ? node.x : 0;
    node.fy = typeof node.y === 'number' ? node.y : 0;
    setPinVersion((prev) => prev + 1);
    try { fgRef.current && fgRef.current.d3ReheatSimulation(); } catch { /* ignore */ }
  }, []);

  const handlePointerDownCapture = useCallback((event) => {
    if (event.pointerType !== 'touch') return;
    if (isCompactPanel && !touchGraphActive) return;
    if (event.target instanceof Element && event.target.closest('[data-fg-ui]')) return;
    markUserInteracted();

    activeTouchPointersRef.current.add(event.pointerId);
    if (activeTouchPointersRef.current.size > 1) {
      cancelLongPress();
      return;
    }

    const pt = getRelativePoint(event);
    if (!pt) return;

    longPressStartRef.current = { pointerId: event.pointerId, x: pt.x, y: pt.y };
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);

    const pointerId = event.pointerId;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      if (activeTouchPointersRef.current.size !== 1) return;
      const origin = longPressStartRef.current;
      if (!origin || origin.pointerId !== pointerId) return;

      const node = findNearestNode(origin.x, origin.y);
      if (!node) return;
      longPressStartRef.current = null;
      beginPinDrag(node, pointerId);
    }, 450);
  }, [beginPinDrag, cancelLongPress, findNearestNode, getRelativePoint, isCompactPanel, markUserInteracted, touchGraphActive]);

  const handlePointerMoveCapture = useCallback((event) => {
    if (event.pointerType !== 'touch') return;

    const pt = getRelativePoint(event);
    if (!pt) return;

    if (isPinDraggingRef.current && pinDragPointerIdRef.current === event.pointerId) {
      event.preventDefault();
      const nodeId = pinDragNodeIdRef.current;
      const node = nodeId ? graphData.nodes.find(n => n.id === nodeId) : null;
      if (!node || !fgRef.current) return;
      try {
        const coords = fgRef.current.screen2GraphCoords(pt.x, pt.y);
        node.fx = coords.x;
        node.fy = coords.y;
      } catch {
        // ignore
      }
      return;
    }

    const origin = longPressStartRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    const dx = pt.x - origin.x;
    const dy = pt.y - origin.y;
    if (Math.hypot(dx, dy) > 12) cancelLongPress();
  }, [cancelLongPress, getRelativePoint, graphData.nodes]);

  const handlePointerUpCapture = useCallback((event) => {
    if (event.pointerType !== 'touch') return;
    activeTouchPointersRef.current.delete(event.pointerId);

    if (pinDragPointerIdRef.current === event.pointerId) {
      isPinDraggingRef.current = false;
      setIsPinDragging(false);
      pinDragPointerIdRef.current = null;
      pinDragNodeIdRef.current = null;
      cancelLongPress();
      window.setTimeout(() => { ignoreNextNodeClickRef.current = false; }, 260);
      return;
    }

    const origin = longPressStartRef.current;
    if (origin?.pointerId === event.pointerId) cancelLongPress();
  }, [cancelLongPress]);

  const statsChips = useMemo(() => {
    const chips = [];
    if (viewStats.primaryTotal > 0) {
      chips.push(`${viewStats.primaryLabel} ${viewStats.primaryShown}/${viewStats.primaryTotal}`);
    }
    chips.push(`${isEnglish ? 'Links' : '関係'} ${viewStats.visibleLinks}/${viewStats.totalLinks}`);
    if (collapsedGroups.length > 0) chips.push(isEnglish ? `${collapsedGroups.length} families grouped` : `${collapsedGroups.length}科を集約`);
    if (pinnedNodeCount > 0) {
      chips.push(`${isEnglish ? 'Pinned' : '固定'} ${pinnedNodeCount}`);
    }
    return chips;
  }, [pinnedNodeCount, viewStats, isEnglish, collapsedGroups.length]);

  const interactionHint = isCompactPanel
    ? (touchGraphActive
      ? (isEnglish ? 'Drag to move and pinch to zoom. Tap "Done" to scroll the page again.' : 'ドラッグで移動、ピンチで拡大。「完了」でページのスクロールに戻ります。')
      : (isEnglish ? 'Tap to select. Use "Move graph" to drag or pinch the graph.' : 'タップで選択。図を動かすときは「図を動かす」を押してください。'))
    : (isEnglish ? 'Click to select; drag to move. Click the graph to enable wheel zoom.' : 'クリックで選択、ドラッグで移動。図をクリックするとホイールで拡大できます。');

  // スマホ: 図は画面の大半を占めるため、1本指の操作は常にページのスクロールに使う
  // （以前は図の移動に取られ、図の上ではページが進まなかった）。
  // 図を動かしたいときだけ「図を動かす」を押す。拡大・縮小・全体表示は右上のボタンでいつでもできる
  // （マウスでのドラッグはページのスクロールと競合しないので、狭い画面でもそのまま図を動かせる）
  const graphGesturesEnabled = !isCompactPanel || touchGraphActive;
  const enablePanInteraction = useCallback(
    (event) => !isPinDragging && (graphGesturesEnabled || !String(event?.type || '').startsWith('touch')),
    [graphGesturesEnabled, isPinDragging],
  );
  // PC: ノードドラッグは常時有効（ページスクロールと競合しない）。
  // ホイールズームはグラフをクリックしてから有効（スクロールジャック防止）
  const enableZoomInteraction = ((isCompactPanel && touchGraphActive) || desktopZoomActive) && !isPinDragging;
  const enableNodeDrag = graphGesturesEnabled && !isPinDragging;
  const desktopControlButtonClass = 'shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-800';
  const graphCursor = isPinDragging ? 'grabbing' : hoverNodeId ? 'pointer' : 'grab';

  const handleGraphWheelCapture = useCallback((event) => {
    if (isCompactPanel || desktopZoomActive) return;
    event.stopPropagation();
    if (typeof event.nativeEvent?.stopImmediatePropagation === 'function') {
      event.nativeEvent.stopImmediatePropagation();
    }
  }, [isCompactPanel, desktopZoomActive]);

  const activateDesktopZoom = useCallback(() => {
    if (!isCompactPanel) setDesktopZoomActive(true);
  }, [isCompactPanel]);

  const deactivateDesktopZoom = useCallback(() => {
    setDesktopZoomActive(false);
  }, []);

  const changeRelationFilter = (value) => {
    hasUserInteractedRef.current = false;
    setRelationFilter(value);
  };

  const openSelectedDetails = () => {
    const path = selectedNode.type.startsWith('insect')
      ? selectedNode.raw?.path || buildInsectPath(selectedNode.raw || { name: selectedNode.name })
      : buildPlantPath(selectedNode.name);
    navigate(path, { state: makeDetailLinkState(location) });
  };

  const insectNodeCount = relationshipGraphData.nodes.filter(n => n.type.startsWith('insect')).length;
  const plantNodeCount = relationshipGraphData.nodes.filter(n => n.type.startsWith('plant')).length;
  const graphAriaLabel = isEnglish ? `Food web graph: showing relationships between ${insectNodeCount} insect species and ${plantNodeCount} plant species` : `食物網グラフ: ${insectNodeCount}種の昆虫と${plantNodeCount}種の植物の関係を表示`;

  const selectedNodeAnnouncement = selectedNode
    ? (() => {
        const typeLabel = selectedNode.type.startsWith('plant') ? (isEnglish ? 'Plant' : '植物') : (isEnglish ? 'Insect' : '昆虫');
        return isEnglish ? `${typeLabel} "${selectedNode.name}" selected. Links: ${selectedDegree}` : `${typeLabel}「${selectedNode.name}」を選択中。接続数: ${selectedDegree}`;
      })()
    : '';

  const showInspector = nodeListOpen || Boolean(selectedNode);
  const controlClass = `${desktopControlButtonClass} min-h-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600`;
  const zoomButtonClass = 'flex h-9 w-9 items-center justify-center text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600 dark:text-slate-200 dark:hover:bg-slate-800';

  return (
    <div data-network-root className="flex h-auto min-[900px]:h-full min-h-0 w-full flex-col rounded-xl border border-slate-200 bg-slate-50 text-slate-800 shadow-md dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
      <div data-network-toolbar className="relative z-20 shrink-0 space-y-2 border-b border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{isEnglish ? 'Search network species' : 'ネットワーク内の種を検索'}</span>
            <input type="search" value={searchQuery} onChange={event => { setSearchQuery(event.target.value); setNodeListOpen(true); }} onFocus={() => setNodeListOpen(true)} onKeyDown={event => { if (event.key === 'Escape') { setNodeListOpen(false); listButtonRef.current?.focus(); } }} placeholder={isEnglish ? 'Search species or family' : '種名・科名で探す'} className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/25 dark:border-slate-600 dark:bg-slate-950" />
          </label>
          <button ref={listButtonRef} type="button" className={controlClass} aria-expanded={nodeListOpen} onClick={() => setNodeListOpen(previous => !previous)}>{isEnglish ? 'Species list' : '種の一覧'}</button>
          <button ref={settingsButtonRef} type="button" className={controlClass} aria-expanded={desktopControlsOpen} aria-controls={desktopControlsOpen ? settingsPanelId : undefined} onKeyDown={handleSettingsEscape} onClick={() => setDesktopControlsOpen(previous => !previous)}>{isEnglish ? 'Settings' : '表示設定'}</button>
          <InfoPopover title={isEnglish ? 'How to read the network' : 'ネットワーク図の見方'} buttonAriaLabel={isEnglish ? 'Show how to use the network diagram' : 'ネットワーク図の使い方を表示'} buttonClassName={controlClass} panelClassName="w-[min(24rem,calc(100vw-2rem))]" buttonContent={<span>?</span>}>
            <NetworkHelp
              interactionHint={interactionHint}
              nodeTypes={legendTypeSet}
              relations={legendRelationSet}
              hasCurrentInsect={Boolean(currentInsect)}
              hasCurrentPlant={Boolean(currentPlantName)}
              isEnglish={isEnglish}
            />
          </InfoPopover>
        </div>
        {/* 食草／訪花の切り替えは、訪花の記録がある図でだけ意味があるので、そのときだけ出す */}
        {(hasFlowerRelations || relationFilter !== 'all') && <div className="flex flex-wrap items-center gap-2">
          <NetworkRelationFilter value={relationFilter} isCompactPanel={isCompactPanel} isEnglish={isEnglish} onChange={changeRelationFilter} />
        </div>}
        {/* 凡例はスマホでも1行（横スクロール）で常に表示する */}
        <div className="-mx-3 overflow-x-auto px-3 scrollbar-none sm:mx-0 sm:overflow-visible sm:px-0">
          <NetworkLegendStrip nodeTypes={legendTypeSet} relations={legendRelationSet} hasCollapsedGroups={collapsedGroups.length > 0} isEnglish={isEnglish} />
        </div>
        {desktopControlsOpen && <div id={settingsPanelId} onKeyDown={handleSettingsEscape} className="absolute inset-x-3 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-300 bg-white p-3 shadow-lg dark:border-slate-600 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs dark:border-slate-600">
              <span>{isEnglish ? 'Photos' : '写真'}</span>
              <select aria-label={isEnglish ? 'Photo size' : '写真サイズ'} value={photoSize} onChange={event => { markUserInteracted(); setPhotoSize(event.target.value); }} className="h-8 bg-transparent font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
                {NETWORK_PHOTO_SIZES.map(size => <option key={size.value} value={size.value}>{isEnglish ? size.labelEn : size.label}</option>)}
              </select>
            </label>
            {['auto', 'all', 'none'].map(mode => <button key={mode} type="button" className={controlClass} aria-pressed={labelMode === mode} onClick={() => setLabelMode(mode)}>{mode === 'auto' ? (isEnglish ? 'Labels: auto' : 'ラベル: 自動') : mode === 'all' ? (isEnglish ? 'Labels: all' : 'ラベル: 全て') : (isEnglish ? 'Labels: none' : 'ラベル: なし')}</button>)}
          </div>
          {relationshipGraphData.nodes.length > 36 && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <button type="button" className={controlClass} aria-pressed={groupMode === 'auto'} onClick={() => { hasUserInteractedRef.current = false; setGroupMode(previous => previous === 'auto' ? 'all' : 'auto'); setExpandedGroups(new Set()); }}>{groupMode === 'auto' ? (isEnglish ? 'Grouped by family' : '科ごとにまとめる') : (isEnglish ? 'Show individual species' : '個々の種を表示')}</button>
            {expandedGroups.size > 0 && groupMode === 'auto' && <button type="button" className={controlClass} onClick={() => { hasUserInteractedRef.current = false; setExpandedGroups(new Set()); setSelectedNodeId(null); listButtonRef.current?.focus(); }}>{isEnglish ? 'Collapse groups' : '科をまとめ直す'}</button>}
            <span>{collapsedGroups.length > 0 ? (isEnglish ? 'Select a group to expand. All species remain in the list.' : '科を選ぶと展開。全種は一覧で確認できます。') : (isEnglish ? 'All species displayed individually.' : '個々の種を表示中')}</span>
          </div>}
          {pinnedNodeCount > 0 && <div className="mt-2"><button type="button" className={controlClass} onClick={clearPinnedNodes}>{isEnglish ? 'Unpin all' : '全固定解除'}</button></div>}
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-300" data-network-counts>{statsChips.join(' · ')}</p>
          <p className="mt-1 text-xs">{interactionHint}</p>
          <div className="mt-2 flex justify-end"><button type="button" className={controlClass} onClick={closeSettings}>{isEnglish ? 'Close settings' : '設定を閉じる'}</button></div>
        </div>}
      </div>
      <div className={`flex min-h-0 flex-1 ${isCompactPanel ? 'flex-col' : 'flex-row'}`}>
        <div ref={containerRef} data-network-canvas className={`food-web-graph-touch relative min-h-0 min-w-0 max-[899px]:h-[clamp(12rem,42svh,24rem)] min-[900px]:flex-1 overflow-hidden ${isCompactPanel && touchGraphActive ? 'food-web-graph-touch--active ring-2 ring-inset ring-emerald-500' : ''}`} style={{ cursor: graphCursor }} role="region" aria-label={graphAriaLabel} onWheelCapture={handleGraphWheelCapture} onPointerDownCapture={handlePointerDownCapture} onPointerMoveCapture={handlePointerMoveCapture} onPointerUpCapture={handlePointerUpCapture} onPointerCancelCapture={handlePointerUpCapture} onClick={activateDesktopZoom} onMouseLeave={deactivateDesktopZoom}>
          <div aria-live="polite" aria-atomic="true" className="sr-only">{selectedNodeAnnouncement}</div>
          {/* 線の見た目の関数（linkColor など）はメモ化しない。図は新しい関数を受け取るたびに描き直されるので、
              動きが止まった後に読み込み終えた写真も、そのときに現れる */}
          <ForceGraph2D
            ref={fgRef}
            width={graphSize.width}
            height={graphSize.height}
            graphData={graphData}
            nodeLabel={node => createTextTooltip(node.name)}
            linkLabel={link => createTextTooltip(`${relationStyleLabel(link.relation, isEnglish)}${link.count > 1 ? ` (${link.count}${isEnglish ? ' relationships' : '関係'})` : ''}`)}
            onRenderFramePre={(_ctx, globalScale) => nodePainter.beginFrame(graphData.nodes, globalScale)}
            onRenderFramePost={nodePainter.paintFocusedNode}
            nodeCanvasObject={nodePainter.paintNode}
            nodePointerAreaPaint={nodePointerAreaPaint}
            onNodeHover={handleNodeHover}
            onNodeClick={handleNodeClick}
            onBackgroundClick={handleBackgroundClick}
            enablePanInteraction={enablePanInteraction}
            enableZoomInteraction={enableZoomInteraction}
            enableNodeDrag={enableNodeDrag}
            linkColor={link => {
              const relationStyle = getRelationStyle(link?.relation);
              const highlighted = highlightLinks.has(link);
              if (!endpointId(link.source) || !endpointId(link.target)) return relationStyle.color;
              const dim = activeNodeId && !highlighted;
              if (dim) return relationStyle.dimColor;
              return highlighted ? relationStyle.activeColor : relationStyle.color;
            }}
            linkLineDash={link => getRelationStyle(link?.relation).dash}
            linkWidth={link => {
              const relationStyle = getRelationStyle(link?.relation);
              return highlightLinks.has(link) ? relationStyle.width + 0.95 : relationStyle.width;
            }}
            linkDirectionalParticles={link => (!prefersReducedMotion && highlightLinks.has(link) ? 3 : 0)}
            linkDirectionalParticleColor={link => getRelationStyle(link?.relation).activeColor}
            linkDirectionalParticleWidth={1.6}
            linkCurvature={0.18}
            backgroundColor={isDark ? '#0b1220' : '#f8fafc'}
            cooldownTicks={110}
            d3VelocityDecay={0.35}
            onZoom={() => {
              // 自動ズーム（初期フィット等）はユーザー操作として扱わない
              if (Date.now() < programmaticZoomUntilRef.current) return;
              markUserInteracted();
            }}
            onEngineStop={() => {
              if (!fgRef.current) return;
              // Expanding a family from the list can move the selected node after its initial pan.
              if (selectedNodeId && pendingSettledSelectionRef.current === selectedNodeId) {
                pendingSettledSelectionRef.current = null;
                keepSelectionInView();
                return;
              }
              if (hasUserInteractedRef.current) return;
              const runFit = () => {
                if (!fgRef.current) return;
                if (hasUserInteractedRef.current) return;
                fitGraphToViewport(420);
              };
              if (typeof window !== 'undefined' && window.requestAnimationFrame) {
                window.requestAnimationFrame(runFit);
              } else {
                setTimeout(runFit, 0);
              }
            }}
          />

          {focusedNode?.imgCandidates?.length > 0 && <button
            type="button" data-fg-ui data-network-photo-preview
            className="absolute bottom-2 left-2 z-10 min-h-11 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink shadow-sm"
            onClick={() => setPhotoPreview({ id: focusedNode.id, label: focusedNode.name, alt: focusedNode.name, src: focusedNode.imgCandidates[0], originalCandidates: networkPreviewCandidates(focusedNode.imgCandidates) })}
            aria-label={isEnglish ? `Enlarge photograph of ${focusedNode.name}` : `${focusedNode.name}の写真を大きく表示`}
          >{isEnglish ? 'Enlarge photo' : '写真を拡大'}</button>}
          {isCompactPanel && (
            <button
              type="button"
              data-fg-ui
              onClick={() => { markUserInteracted(); setTouchGraphActive((active) => !active); }}
              aria-pressed={touchGraphActive}
              className={`absolute left-2 top-2 z-10 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold shadow-sm backdrop-blur ${touchGraphActive
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-200 bg-white/90 text-slate-700 dark:border-slate-600 dark:bg-slate-900/85 dark:text-slate-200'}`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                {touchGraphActive
                  ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11V5.5a1.5 1.5 0 013 0V11m0-4.5a1.5 1.5 0 013 0V11m0-3.5a1.5 1.5 0 013 0V13a6 6 0 01-6 6h-.5a5.5 5.5 0 01-4.6-2.5L4.2 13.8a1.5 1.5 0 012.5-1.7L7 12.6" />}
              </svg>
              {touchGraphActive ? (isEnglish ? 'Done' : '完了') : (isEnglish ? 'Move graph' : '図を動かす')}
            </button>
          )}
          {/* 拡大・縮小・全体表示は地図アプリのように図の右上に小さく置く */}
          <div className="absolute right-2 top-2 z-10 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white/90 shadow-sm backdrop-blur dark:border-slate-600 dark:bg-slate-900/85">
            <button type="button" className={zoomButtonClass} onClick={zoomIn} aria-label={isEnglish ? 'Zoom in' : '拡大'} title={isEnglish ? 'Zoom in' : '拡大'}>＋</button>
            <button type="button" className={`${zoomButtonClass} border-t border-slate-200 dark:border-slate-600`} onClick={zoomOut} aria-label={isEnglish ? 'Zoom out' : '縮小'} title={isEnglish ? 'Zoom out' : '縮小'}>−</button>
            <button type="button" className={`${zoomButtonClass} border-t border-slate-200 text-[11px] dark:border-slate-600`} onClick={resetView} aria-label={isEnglish ? 'Fit view' : '全体表示'} title={isEnglish ? 'Fit view' : '全体表示'}>{isEnglish ? 'Fit' : '全体'}</button>
          </div>
          {relationFilter !== 'all' && relationshipGraphData.links.length === 0 && <p className="absolute inset-x-3 top-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">{isEnglish ? 'No relationships match this filter.' : 'この条件に一致する関係はありません。'}</p>}
        </div>
        {showInspector && <aside
          ref={selectionPanelRef}
          tabIndex={-1}
          data-network-inspector
          aria-label={nodeListOpen ? (isEnglish ? 'Species list' : '種の一覧') : (isEnglish ? 'Selected species details' : '選択した種の詳細')}
          className={`min-h-0 shrink-0 overflow-hidden border-slate-200 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-900 ${isCompactPanel
            ? (nodeListOpen ? 'h-[240px] border-t' : 'border-t')
            : 'w-[310px] overflow-y-auto border-l'}`}
        >
          {nodeListOpen ? (
            <NetworkNodeList
              nodes={relationshipGraphData.nodes}
              searchQuery={searchQuery}
              selectedNodeId={selectedNodeId}
              closeButtonClassName={desktopControlButtonClass}
              isEnglish={isEnglish}
              onClose={() => { setNodeListOpen(false); listButtonRef.current?.focus(); }}
              onSelect={focusNodeById}
            />
          ) : (
            <div className="px-4 py-3">
              <NetworkSelectionPanel
                node={selectedNode}
                scientificName={selectedScientificName}
                degree={selectedDegree}
                isPinned={selectedNodePinned}
                pinnedNodeCount={pinnedNodeCount}
                hostPlants={selectedInsectPlantData.hostItems}
                flowerPlants={selectedInsectPlantData.flowerItems}
                plantInsects={selectedPlantInsects}
                isCompactPanel={isCompactPanel}
                isEnglish={isEnglish}
                onClear={() => { setSelectedNodeId(null); listButtonRef.current?.focus({ preventScroll: true }); }}
                onTogglePin={() => (selectedNodePinned ? unpinNodeById(selectedNode.id) : pinNodeById(selectedNode.id))}
                onUnpinAll={clearPinnedNodes}
                onOpenDetails={openSelectedDetails}
                onFocusName={focusNodeByName}
              />
            </div>
          )}
        </aside>}
      </div>
      {photoPreview && typeof document !== 'undefined' && createPortal(<ImageModal image={photoPreview} isOpen onClose={() => setPhotoPreview(null)} locale={isEnglish ? 'en' : 'ja'} />, document.body)}
    </div>
  );
});

export default FoodWebGraph;
