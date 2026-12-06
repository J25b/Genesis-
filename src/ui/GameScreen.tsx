// Portrait SimCity-style Game screen wiring the life simulation, Three.js renderer, audio, tools, and autosave.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  CloudRain,
  Coins,
  Compass,
  Eraser,
  Eye,
  Frown,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Home,
  Lamp,
  Layers,
  Landmark,
  Meh,
  Pause,
  Play,
  Route,
  ScrollText,
  Settings,
  Smile,
  Store,
  Sun,
  Trees,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Droplets,
  Briefcase,
} from 'lucide-react';
import { audioManager } from '../audio';
import { getEraLabel, getKitById, resolveKit } from '../content/kits';
import { TownRenderer, type MapOverlayMode } from '../render';
import {
  bulldozeAction,
  canPlaceBuildingAt,
  createInitialSimState,
  getTile,
  paintZoneAction,
  placeBuildingAction,
  placeDecorAction,
  placeRoadLineAction,
  stepSimulation,
  undoLastBuildAction,
  type BuildingType,
  type DecorType,
  type LegacyRecord,
  type SimSpeed,
  type SimState,
  type TileCoord,
  type WealthTier,
  type ZoneType,
} from '../sim';
import { GameModals } from './GameModals';
import { useGameState } from './gameState';
import { GuidedTour, type TourStage } from './GuidedTour';
import { Minimap } from './Minimap';
import { PersonSheet } from './PersonSheet';
import { saveWorld } from './storage';

type ToolCategory =
  | 'none'
  | 'roads'
  | 'zones'
  | 'buildings'
  | 'decorate'
  | 'bulldoze'
  | 'query'
  | 'overlays';

type SubTool =
  | { kind: 'road' }
  | { kind: 'zone'; zone: ZoneType }
  | { kind: 'building'; building: BuildingType }
  | { kind: 'decor'; decor: DecorType }
  | { kind: 'bulldoze' }
  | { kind: 'query' };

function computeTileLine(a: TileCoord, b: TileCoord): TileCoord[] {
  const coords: TileCoord[] = [];
  const dx = Math.abs(b.x - a.x);
  const dz = Math.abs(b.z - a.z);
  if (dx >= dz) {
    const stepX = b.x >= a.x ? 1 : -1;
    for (let x = a.x; x !== b.x + stepX; x += stepX) {
      coords.push({ x, z: a.z });
    }
    const stepZ = b.z >= a.z ? 1 : -1;
    for (let z = a.z + stepZ; z !== b.z + stepZ; z += stepZ) {
      coords.push({ x: b.x, z });
    }
  } else {
    const stepZ = b.z >= a.z ? 1 : -1;
    for (let z = a.z; z !== b.z + stepZ; z += stepZ) {
      coords.push({ x: a.x, z });
    }
    const stepX = b.x >= a.x ? 1 : -1;
    for (let x = a.x + stepX; x !== b.x + stepX; x += stepX) {
      coords.push({ x, z: b.z });
    }
  }
  return coords;
}

function computeTileRect(a: TileCoord, b: TileCoord): TileCoord[] {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minZ = Math.min(a.z, b.z);
  const maxZ = Math.max(a.z, b.z);
  const coords: TileCoord[] = [];
  for (let z = minZ; z <= maxZ && coords.length < 64; z++) {
    for (let x = minX; x <= maxX && coords.length < 64; x++) {
      coords.push({ x, z });
    }
  }
  return coords;
}

export function GameScreen() {
  const {
    country,
    era,
    startingPeople,
    worldSeed,
    soundOn,
    setSoundOn,
    quality,
    showFps,
    tutorialSeen,
    toolHintSeen,
    tourRequested,
    markTutorialSeen,
    markToolHintSeen,
    clearTourRequest,
    setCurrentScreen,
    activeSimRef,
    setActiveSimRef,
    pendingLoadedWorld,
    clearPendingLoadedWorld,
    refreshSaveAvailability,
  } = useGameState();

  const resolved = useMemo(
    () => resolveKit(country || 'Egypt', era || 'ancient'),
    [country, era]
  );
  const kit = useMemo(() => {
    if (pendingLoadedWorld) return getKitById(pendingLoadedWorld.simState.kitId);
    if (activeSimRef && activeSimRef.seed === worldSeed) return getKitById(activeSimRef.kitId);
    return getKitById(resolved.kitId);
  }, [resolved.kitId, pendingLoadedWorld, activeSimRef, worldSeed]);

  // Initialize or restore simulation state once per mount
  const simRef = useRef<SimState | null>(null);
  if (!simRef.current) {
    if (pendingLoadedWorld) {
      simRef.current = pendingLoadedWorld.simState;
    } else if (activeSimRef && activeSimRef.seed === worldSeed) {
      simRef.current = activeSimRef;
    } else {
      simRef.current = createInitialSimState({
        seed: worldSeed || 12345,
        kit,
        country: country || 'Egypt',
        era: era || 'ancient',
        startingPeople: startingPeople || 20,
      });
    }
    if (simRef.current.secondsPerYear < 60) {
      simRef.current.secondsPerYear = 60;
    }
  }

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<TownRenderer | null>(null);

  const [, setTickUi] = useState(0);
  const [fps, setFps] = useState(0);
  const [openCategory, setOpenCategory] = useState<ToolCategory>('none');
  const [activeTool, setActiveTool] = useState<SubTool | null>(null);
  const [overlayMode, setOverlayMode] = useState<MapOverlayMode>('none');
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [selectedTileCoord, setSelectedTileCoord] = useState<TileCoord | null>(null);
  const [activeModal, setActiveModal] = useState<
    'none' | 'budget' | 'news' | 'legacy' | 'advisor' | 'progress'
  >('none');

  const [dragPricePopup, setDragPricePopup] = useState<{
    x: number;
    y: number;
    cost: number;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);
  const [birthBanner, setBirthBanner] = useState<{
    familyName: string;
    wealthTier: WealthTier;
    childName: string;
  } | null>(null);
  const [deathCard, setDeathCard] = useState<LegacyRecord | null>(null);
  const [tourStage, setTourStage] = useState<TourStage>(() =>
    !tutorialSeen || tourRequested ? 'welcome' : 'closed'
  );
  const [showToolHint, setShowToolHint] = useState<boolean>(false);
  const [keepWatchingDead, setKeepWatchingDead] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => audioManager.isUnlocked());

  useEffect(() => {
    if (tourRequested) {
      setTourStage('welcome');
      clearTourRequest();
    }
  }, [tourRequested, clearTourRequest]);

  const activeToolRef = useRef<SubTool | null>(activeTool);
  activeToolRef.current = activeTool;
  const openCategoryRef = useRef<ToolCategory>(openCategory);
  openCategoryRef.current = openCategory;

  const vibrateGood = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(14);
    }
  };
  const vibrateBlocked = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([24, 30, 24]);
    }
  };

  const showErrorFlash = useCallback((msg: string, tiles: TileCoord[]) => {
    setErrorBanner(msg);
    vibrateBlocked();
    rendererRef.current?.flashInvalidTiles(tiles);
    window.setTimeout(() => setErrorBanner((curr) => (curr === msg ? null : curr)), 2200);
  }, []);

  const persistCurrentWorld = useCallback(() => {
    if (!simRef.current) return;
    const cam = rendererRef.current?.getCameraState() ?? { x: 9.5, z: 11, zoom: 1 as const };
    saveWorld({
      country: simRef.current.country,
      era: simRef.current.era,
      startingPeople,
      seed: simRef.current.seed,
      simState: simRef.current,
      camera: cam,
    });
    refreshSaveAvailability();
  }, [startingPeople, refreshSaveAvailability]);

  // Mount Three.js renderer and run sim loop
  useEffect(() => {
    const container = mountRef.current;
    const sim = simRef.current;
    if (!container || !sim) return;

    setActiveSimRef(sim);
    audioManager.setKit(kit);
    audioManager.startWorldMusic();

    const renderer = new TownRenderer(container, kit, quality, (val) => setFps(val));
    rendererRef.current = renderer;

    if (pendingLoadedWorld) {
      renderer.setCameraState(
        pendingLoadedWorld.camera.x,
        pendingLoadedWorld.camera.z,
        pendingLoadedWorld.camera.zoom
      );
      clearPendingLoadedWorld();
    }
    renderer.syncState(sim);

    let lastStepMs = performance.now();
    let lastUiRefreshMs = performance.now();
    let disposed = false;

    const interval = window.setInterval(() => {
      if (disposed || !simRef.current) return;
      const now = performance.now();
      const dt = Math.min(0.2, (now - lastStepMs) / 1000);
      lastStepMs = now;

      // Clear expired undo snapshot
      if (simRef.current.undoSnapshot && now > simRef.current.undoSnapshot.expiresAtMs) {
        simRef.current.undoSnapshot = null;
      }

      if (document.visibilityState === 'visible') {
        stepSimulation(simRef.current, dt, kit);
      }

      // Consume pending sound cues
      while (simRef.current.pendingCues.length > 0) {
        const cue = simRef.current.pendingCues.shift()!;
        audioManager.playCue(cue);
      }
      if (simRef.current.pendingBirthBanner) {
        const b = simRef.current.pendingBirthBanner;
        simRef.current.pendingBirthBanner = null;
        setBirthBanner(b);
        window.setTimeout(() => setBirthBanner(null), 4200);
      }
      if (simRef.current.pendingDeathCard) {
        const d = simRef.current.pendingDeathCard;
        simRef.current.pendingDeathCard = null;
        setDeathCard(d);
        window.setTimeout(() => setDeathCard(null), 5000);
      }
      if (simRef.current.pendingMilestoneBanner) {
        const m = simRef.current.pendingMilestoneBanner;
        simRef.current.pendingMilestoneBanner = null;
        setMilestoneBanner(m);
        window.setTimeout(() => setMilestoneBanner(null), 4500);
      }

      renderer.syncState(simRef.current);
      audioManager.updateSceneMix(simRef.current.dayTime, renderer.getZoomLevel());
      setAudioUnlocked(audioManager.isUnlocked());

      if (now - lastUiRefreshMs > 240) {
        lastUiRefreshMs = now;
        setTickUi((n) => n + 1);
      }
    }, 50);

    // Autosave every 60s and on close/hide
    const autosaveTimer = window.setInterval(persistCurrentWorld, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        persistCurrentWorld();
      }
    };
    window.addEventListener('beforeunload', persistCurrentWorld);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      window.clearInterval(autosaveTimer);
      window.removeEventListener('beforeunload', persistCurrentWorld);
      document.removeEventListener('visibilitychange', onVisibility);
      persistCurrentWorld();
      audioManager.stopWorldMusic();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [kit]);

  // Sync quality & selected person to renderer
  useEffect(() => {
    rendererRef.current?.setQuality(quality);
  }, [quality]);

  useEffect(() => {
    rendererRef.current?.setSelectedPerson(selectedPersonId);
  }, [selectedPersonId]);

  useEffect(() => {
    rendererRef.current?.setOverlayMode(overlayMode);
  }, [overlayMode]);

  // Touch & Mouse Gesture Handler on the 3D Canvas Container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let dragStartTile: TileCoord | null = null;
    let dragCurrentTile: TileCoord | null = null;
    let pinchStartDist = 0;
    let pinchLastCenter: { x: number; y: number } | null = null;
    let pinchTriggered = false;

    const isPaintingTool = (tool: SubTool | null) =>
      tool !== null && tool.kind !== 'query';

    const updateToolPreview = (startTile: TileCoord, curTile: TileCoord, clientX: number, clientY: number) => {
      const tool = activeToolRef.current;
      const sim = simRef.current;
      const rend = rendererRef.current;
      if (!tool || !sim || !rend) return;

      if (tool.kind === 'road') {
        const line = computeTileLine(startTile, curTile);
        const cost = line.length * kit.prices.road;
        rend.setToolPreview(line, sim.fund >= cost);
        setDragPricePopup({ x: clientX, y: clientY, cost });
      } else if (tool.kind === 'zone') {
        const rect = computeTileRect(startTile, curTile);
        const cost = rect.length * kit.prices.zone;
        rend.setToolPreview(rect, sim.fund >= cost);
        setDragPricePopup({ x: clientX, y: clientY, cost });
      } else if (tool.kind === 'bulldoze') {
        const rect = computeTileRect(startTile, curTile);
        const cost = rect.length * kit.prices.bulldoze;
        rend.setToolPreview(rect, sim.fund >= cost);
        setDragPricePopup({ x: clientX, y: clientY, cost });
      } else if (tool.kind === 'building') {
        const check = canPlaceBuildingAt(sim, curTile.x, curTile.z, tool.building, kit);
        rend.setToolPreview([curTile], check.ok);
      } else if (tool.kind === 'decor') {
        const t = getTile(sim.tiles, curTile.x, curTile.z);
        const ok = Boolean(t && t.terrain === 'land' && !t.road && !t.building);
        rend.setToolPreview([curTile], ok);
      }
    };

    const commitTool = (startTile: TileCoord, endTile: TileCoord) => {
      const tool = activeToolRef.current;
      const sim = simRef.current;
      const rend = rendererRef.current;
      if (!tool || !sim || !rend) return;

      const nowMs = performance.now();
      let res: { ok: boolean; reason?: string; cost: number } = { ok: true, cost: 0 };
      let affectedTiles: TileCoord[] = [endTile];

      if (tool.kind === 'road') {
        affectedTiles = computeTileLine(startTile, endTile);
        res = placeRoadLineAction(sim, affectedTiles, kit, nowMs);
      } else if (tool.kind === 'zone') {
        affectedTiles = computeTileRect(startTile, endTile);
        res = paintZoneAction(sim, affectedTiles, tool.zone, kit, nowMs);
      } else if (tool.kind === 'bulldoze') {
        affectedTiles = computeTileRect(startTile, endTile);
        res = bulldozeAction(sim, affectedTiles, kit, nowMs);
      } else if (tool.kind === 'building') {
        res = placeBuildingAction(sim, endTile.x, endTile.z, tool.building, kit, nowMs);
      } else if (tool.kind === 'decor') {
        res = placeDecorAction(sim, endTile.x, endTile.z, tool.decor, kit, nowMs);
      }

      rend.setToolPreview([], true);
      setDragPricePopup(null);

      if (res.ok) {
        vibrateGood();
        setTickUi((n) => n + 1);
      } else if (res.reason) {
        showErrorFlash(res.reason, affectedTiles);
      }
    };

    const handleTapSelect = (clientX: number, clientY: number) => {
      const sim = simRef.current;
      const rend = rendererRef.current;
      if (!sim || !rend) return;

      const pick = rend.pickAtScreen(clientX, clientY, sim);
      if (pick.personId !== null) {
        audioManager.playCue('tap');
        setSelectedPersonId(pick.personId);
        setSelectedTileCoord(null);
      } else if (
        pick.tile &&
        (activeToolRef.current?.kind === 'query' ||
          getTile(sim.tiles, pick.tile.x, pick.tile.z)?.building)
      ) {
        audioManager.playCue('tap');
        setSelectedPersonId(null);
        setSelectedTileCoord(pick.tile);
      } else {
        setSelectedPersonId(null);
        setSelectedTileCoord(null);
      }
    };

    // Touch events (1-finger pan or tool paint; 2-finger pan + pinch zoom)
    const onTouchStart = (e: TouchEvent) => {
      audioManager.unlock();
      if (e.touches.length === 2) {
        dragging = false;
        setDragPricePopup(null);
        rendererRef.current?.setToolPreview([], true);
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy);
        pinchTriggered = false;
        pinchLastCenter = {
          x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
          y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        };
        return;
      }

      if (e.touches.length === 1) {
        const t = e.touches[0];
        dragging = true;
        moved = false;
        startX = t.clientX;
        startY = t.clientY;
        lastX = t.clientX;
        lastY = t.clientY;
        const tile = rendererRef.current?.screenToGridTile(t.clientX, t.clientY) ?? null;
        dragStartTile = tile;
        dragCurrentTile = tile;
        if (isPaintingTool(activeToolRef.current) && tile) {
          updateToolPreview(tile, tile, t.clientX, t.clientY);
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchLastCenter) {
        e.preventDefault();
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        rendererRef.current?.panByScreenDelta(cx - pinchLastCenter.x, cy - pinchLastCenter.y);
        pinchLastCenter = { x: cx, y: cy };

        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (!pinchTriggered && Math.abs(dist - pinchStartDist) > 38) {
          rendererRef.current?.adjustZoom(dist > pinchStartDist ? 1 : -1);
          pinchTriggered = true;
        }
        return;
      }

      if (e.touches.length === 1 && dragging) {
        const t = e.touches[0];
        if (Math.hypot(t.clientX - startX, t.clientY - startY) > 8) {
          moved = true;
        }

        if (isPaintingTool(activeToolRef.current)) {
          e.preventDefault();
          const tile = rendererRef.current?.screenToGridTile(t.clientX, t.clientY) ?? null;
          if (tile) {
            if (!dragStartTile) dragStartTile = tile;
            dragCurrentTile = tile;
            updateToolPreview(dragStartTile, tile, t.clientX, t.clientY);
          }
        } else {
          rendererRef.current?.panByScreenDelta(t.clientX - lastX, t.clientY - lastY);
        }
        lastX = t.clientX;
        lastY = t.clientY;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        if (dragging) {
          if (isPaintingTool(activeToolRef.current) && dragStartTile && dragCurrentTile) {
            commitTool(dragStartTile, dragCurrentTile);
          } else if (!moved) {
            handleTapSelect(lastX, lastY);
          }
        }
        dragging = false;
        dragStartTile = null;
        dragCurrentTile = null;
        pinchLastCenter = null;
      }
    };

    // Mouse events for desktop
    const onMouseDown = (e: MouseEvent) => {
      audioManager.unlock();
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      const tile = rendererRef.current?.screenToGridTile(e.clientX, e.clientY) ?? null;
      dragStartTile = tile;
      dragCurrentTile = tile;
      if (isPaintingTool(activeToolRef.current) && tile) {
        updateToolPreview(tile, tile, e.clientX, e.clientY);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const tile = rendererRef.current?.screenToGridTile(e.clientX, e.clientY) ?? null;
      if (!dragging) {
        if (isPaintingTool(activeToolRef.current) && tile) {
          updateToolPreview(tile, tile, e.clientX, e.clientY);
          setDragPricePopup(null);
        }
        return;
      }
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) {
        moved = true;
      }
      if (isPaintingTool(activeToolRef.current)) {
        if (tile) {
          if (!dragStartTile) dragStartTile = tile;
          dragCurrentTile = tile;
          updateToolPreview(dragStartTile, tile, e.clientX, e.clientY);
        }
      } else {
        rendererRef.current?.panByScreenDelta(e.clientX - lastX, e.clientY - lastY);
      }
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!dragging) return;
      dragging = false;
      if (isPaintingTool(activeToolRef.current) && dragStartTile && dragCurrentTile) {
        commitTool(dragStartTile, dragCurrentTile);
      } else if (!moved) {
        handleTapSelect(e.clientX, e.clientY);
      }
      dragStartTile = null;
      dragCurrentTile = null;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      rendererRef.current?.adjustZoom(e.deltaY < 0 ? 1 : -1);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [kit, showErrorFlash]);

  // Desktop keyboard shortcuts (Phase 6)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (undoLastBuildAction(sim, kit)) setTickUi((n) => n + 1);
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'r':
          setOpenCategory('roads');
          setActiveTool({ kind: 'road' });
          break;
        case 'z':
          setOpenCategory('zones');
          setActiveTool({ kind: 'zone', zone: 'homes' });
          break;
        case 'b':
          setOpenCategory('buildings');
          setActiveTool({ kind: 'building', building: 'school' });
          break;
        case 'd':
          setOpenCategory('decorate');
          setActiveTool({ kind: 'decor', decor: 'tree' });
          break;
        case 'x':
          setOpenCategory('bulldoze');
          setActiveTool({ kind: 'bulldoze' });
          break;
        case 'q':
          setOpenCategory('query');
          setActiveTool({ kind: 'query' });
          break;
        case 'o':
          setOpenCategory('overlays');
          setActiveTool(null);
          break;
        case '1':
          sim.speed = 1;
          setTickUi((n) => n + 1);
          break;
        case '2':
          sim.speed = 2;
          setTickUi((n) => n + 1);
          break;
        case '3':
          sim.speed = 4;
          setTickUi((n) => n + 1);
          break;
        case ' ':
          e.preventDefault();
          sim.speed = sim.speed === 0 ? 1 : 0;
          setTickUi((n) => n + 1);
          break;
        case 'arrowleft':
          rendererRef.current?.panByScreenDelta(45, 0);
          break;
        case 'arrowright':
          rendererRef.current?.panByScreenDelta(-45, 0);
          break;
        case 'arrowup':
          rendererRef.current?.panByScreenDelta(0, 45);
          break;
        case 'arrowdown':
          rendererRef.current?.panByScreenDelta(0, -45);
          break;
        case '+':
        case '=':
          rendererRef.current?.adjustZoom(1);
          break;
        case '-':
        case '_':
          rendererRef.current?.adjustZoom(-1);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [kit]);

  const sim = simRef.current!;
  const alivePeople = sim.people.filter((p) => p.alive && !p.leftTown);
  const avgHappiness =
    alivePeople.length > 0
      ? alivePeople.reduce((s, p) => s + p.needs.happiness, 0) / alivePeople.length
      : 50;
  const unreadAdvisor = sim.advisorTips.some((t) => !t.seen);
  const latestNews = sim.news[0]?.text ?? `${sim.country} · ${getEraLabel(sim.era)}`;

  const selectedPerson =
    selectedPersonId !== null
      ? alivePeople.find((p) => p.id === selectedPersonId) ?? null
      : null;
  const selectedTile =
    selectedTileCoord !== null
      ? getTile(sim.tiles, selectedTileCoord.x, selectedTileCoord.z)
      : null;

  const camState = rendererRef.current?.getCameraState() ?? { x: 9.5, z: 11, zoom: 1 };

  const selectCategory = (cat: ToolCategory) => {
    audioManager.playCue('tap');
    if (openCategory === cat) {
      setOpenCategory('none');
      setActiveTool(null);
      rendererRef.current?.setToolPreview([], true);
      return;
    }
    setOpenCategory(cat);
    if (cat === 'roads') setActiveTool({ kind: 'road' });
    else if (cat === 'zones') setActiveTool({ kind: 'zone', zone: 'homes' });
    else if (cat === 'buildings') setActiveTool({ kind: 'building', building: 'school' });
    else if (cat === 'decorate') setActiveTool({ kind: 'decor', decor: 'tree' });
    else if (cat === 'bulldoze') setActiveTool({ kind: 'bulldoze' });
    else if (cat === 'query') setActiveTool({ kind: 'query' });
    else setActiveTool(null);

    if (
      !toolHintSeen &&
      (cat === 'roads' || cat === 'zones' || cat === 'buildings' || cat === 'decorate' || cat === 'bulldoze')
    ) {
      setShowToolHint(true);
      markToolHintSeen();
      window.setTimeout(() => setShowToolHint(false), 4500);
    }
  };

  const handleSpeed = (spd: SimSpeed) => {
    audioManager.playCue('tap');
    sim.speed = spd;
    setTickUi((n) => n + 1);
  };

  const handleUndo = () => {
    if (undoLastBuildAction(sim, kit)) {
      vibrateGood();
      setTickUi((n) => n + 1);
    }
  };

  return (
    <section className="relative flex-1 flex flex-col h-full overflow-hidden bg-[#0d0d14] select-none">
      {/* TOP STATUS BAR */}
      <header className="relative z-20 shrink-0 border-b border-[#d9a441]/30 bg-[#1a1a26] px-2 py-1.5 flex items-center justify-between gap-0.5">
        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'budget' ? 'none' : 'budget')}
          className="min-h-[44px] px-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold text-[#d9a441] hover:bg-[#0d0d14]/50 cursor-pointer"
          aria-label="Town treasury"
        >
          <Coins size={14} />
          <span className="tabular-nums">{sim.fund}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            audioManager.playCue('tap');
            setActiveModal(activeModal === 'progress' ? 'none' : 'progress');
          }}
          aria-label="Town progress and stage"
          className="min-h-[44px] px-1.5 rounded-lg text-center leading-tight min-w-0 hover:bg-[#0d0d14]/50 cursor-pointer flex flex-col justify-center"
        >
          <p className="text-xs font-semibold text-[#f3e5c0] tabular-nums truncate">
            Yr {sim.year} · {sim.season}
          </p>
          <p className="text-xs text-[#d9a441] tabular-nums flex items-center justify-center gap-1">
            <Compass size={12} className="shrink-0" />
            <span>Gen {sim.generation}</span>
          </p>
          <span className="mt-0.5 block h-0.5 w-full rounded-full bg-[#0d0d14] overflow-hidden">
            <span
              className="block h-full bg-[#d9a441]"
              style={{ width: `${Math.round(Math.max(6, sim.yearFraction * 100))}%` }}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal(activeModal === 'legacy' ? 'none' : 'legacy')}
          className="min-h-[44px] px-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold text-[#f3e5c0] hover:bg-[#0d0d14]/50 cursor-pointer"
          aria-label="Population and town legacy"
        >
          <Users size={14} className="text-[#d9a441]" />
          <span className="tabular-nums">{alivePeople.length}</span>
        </button>

        <div
          className="flex items-center justify-center px-0.5"
          title={`Town mood: ${Math.round(avgHappiness)}`}
        >
          {avgHappiness >= 64 ? (
            <Smile size={17} className="text-[#46b877]" />
          ) : avgHappiness >= 42 ? (
            <Meh size={17} className="text-[#d9a441]" />
          ) : (
            <Frown size={17} className="text-[#e06a6a]" />
          )}
        </div>

        <div className="flex items-center">
          <button
            type="button"
            aria-label="Advisors"
            onClick={() => {
              sim.advisorTips.forEach((t) => (t.seen = true));
              setActiveModal(activeModal === 'advisor' ? 'none' : 'advisor');
            }}
            className="relative min-h-[44px] min-w-[36px] flex items-center justify-center text-[#f3e5c0] cursor-pointer"
          >
            <Bell size={16} />
            {unreadAdvisor && (
              <span className="absolute top-2.5 right-1.5 h-2 w-2 rounded-full bg-[#d9a441]" />
            )}
          </button>

          <button
            type="button"
            aria-label={sim.weather === 'rain' ? 'Switch to clear sky' : 'Switch to rain'}
            onClick={() => {
              sim.weather = sim.weather === 'clear' ? 'rain' : 'clear';
              setTickUi((n) => n + 1);
            }}
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#f3e5c0] cursor-pointer"
          >
            {sim.weather === 'rain' ? (
              <CloudRain size={16} className="text-[#7aaee8]" />
            ) : (
              <Sun size={16} className="text-[#d9a441]" />
            )}
          </button>

          <button
            type="button"
            aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
            onClick={() => {
              audioManager.unlock();
              setSoundOn(!soundOn);
            }}
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#f3e5c0] cursor-pointer"
          >
            {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} className="text-[#b8a98a]" />}
          </button>

          <button
            type="button"
            aria-label="Settings"
            onClick={() => {
              persistCurrentWorld();
              setCurrentScreen('settings');
            }}
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#f3e5c0] cursor-pointer"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* NEWS TICKER */}
      <button
        type="button"
        onClick={() => setActiveModal('news')}
        className="relative z-20 shrink-0 w-full border-b border-[#d9a441]/20 bg-[#0d0d14]/95 px-3 py-1.5 text-left flex items-center gap-2 cursor-pointer"
      >
        <ScrollText size={14} className="shrink-0 text-[#d9a441]" />
        <span className="text-xs text-[#f3e5c0] truncate">{latestNews}</span>
      </button>

      {/* 3D TOWN VIEWPORT */}
      <div className="relative flex-1 overflow-hidden">
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />

        {/* Dusk edge vignette (Phase 10) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, transparent 56%, rgba(10, 10, 18, 0.58) 100%)',
          }}
        />

        {/* Top-left Minimap + optional FPS */}
        <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5">
          <Minimap
            sim={sim}
            kit={kit}
            cameraX={camState.x}
            cameraZ={camState.z}
            onJumpTo={(x, z) => rendererRef.current?.setCameraTarget(x, z)}
          />
          {showFps && (
            <span className="rounded bg-[#0d0d14]/85 border border-[#d9a441]/35 px-2 py-0.5 text-xs tabular-nums text-[#d9a441]">
              {fps} FPS
            </span>
          )}
          {kit.isPlaceholder && (
            <span className="rounded bg-[#0d0d14]/80 px-2 py-0.5 text-xs text-[#b8a98a]">
              Placeholder look
            </span>
          )}
        </div>

        {/* Right-edge Speed Buttons */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
          {([0, 1, 2, 4] as SimSpeed[]).map((spd) => {
            const active = sim.speed === spd;
            return (
              <button
                key={spd}
                type="button"
                onClick={() => handleSpeed(spd)}
                className={`min-h-[44px] min-w-[44px] rounded-lg border text-xs font-bold flex items-center justify-center cursor-pointer ${
                  active
                    ? 'border-[#f3e5c0] bg-[#d9a441] text-[#0d0d14]'
                    : 'border-[#d9a441]/35 bg-[#1a1a26]/90 text-[#f3e5c0]'
                }`}
              >
                {spd === 0 ? <Pause size={15} /> : spd === 1 ? <Play size={15} /> : `${spd}x`}
              </button>
            );
          })}
        </div>

        {/* Tap to enable sound prompt if audio locked */}
        {!audioUnlocked && soundOn && (
          <button
            type="button"
            onClick={() => {
              audioManager.unlock();
              setAudioUnlocked(true);
            }}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-20 min-h-[40px] rounded-lg border border-[#d9a441]/60 bg-[#1a1a26]/95 px-3 py-1.5 text-xs font-medium text-[#d9a441] cursor-pointer"
          >
            Tap to begin sound
          </button>
        )}

        {/* Active Overlay Legend */}
        {overlayMode !== 'none' && (
          <div className="absolute bottom-3 left-3 z-20 rounded-lg border border-[#d9a441]/40 bg-[#1a1a26]/95 px-3 py-2 text-xs space-y-1">
            <p className="font-semibold text-[#d9a441] capitalize">{overlayMode} map</p>
            <div className="flex items-center gap-2 text-[#b8a98a]">
              <span>Low</span>
              <span className="h-2 w-16 rounded bg-gradient-to-r from-[#b83838] via-[#d9a441] to-[#3ab86b]" />
              <span>High</span>
            </div>
          </div>
        )}

        {/* Undo Button (5s after build) */}
        {sim.undoSnapshot && (
          <button
            type="button"
            onClick={handleUndo}
            className="absolute bottom-3 right-3 z-20 min-h-[44px] rounded-lg border border-[#f3e5c0] bg-[#1a1a26]/95 px-3.5 py-2 text-xs font-semibold text-[#d9a441] flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Undo2 size={15} />
            <span>Undo</span>
          </button>
        )}

        {/* Drag price label following finger */}
        {dragPricePopup && dragPricePopup.cost > 0 && (
          <div
            className="pointer-events-none fixed z-50 rounded-md border border-[#d9a441] bg-[#0d0d14]/95 px-2.5 py-1 text-xs font-bold text-[#d9a441] tabular-nums"
            style={{
              left: dragPricePopup.x + 14,
              top: dragPricePopup.y - 38,
            }}
          >
            {dragPricePopup.cost} coins
          </div>
        )}

        {/* Toasts: Error / Milestone / Birth / Death Remembrance */}
        <div className="pointer-events-none absolute inset-x-4 top-24 z-20 flex flex-col items-center gap-2">
          {errorBanner && (
            <div className="rounded-lg border border-[#b3202a] bg-[#0d0d14]/95 px-4 py-2 text-xs font-semibold text-[#f3e5c0]">
              {errorBanner}
            </div>
          )}
          {milestoneBanner && (
            <div className="rounded-lg border border-[#d9a441] bg-[#1a1a26]/95 px-4 py-2 text-xs font-semibold text-[#d9a441] text-center">
              {milestoneBanner}
            </div>
          )}
          {birthBanner && (
            <div className="rounded-lg border border-[#d9a441]/70 bg-[#1a1a26]/95 px-4 py-2 text-xs text-[#f3e5c0] text-center">
              New birth in the <span className="text-[#d9a441] font-semibold">{birthBanner.familyName}</span> house ({birthBanner.wealthTier})
            </div>
          )}
          {deathCard && (
            <div className="genesis-panel rounded-xl px-4 py-3 text-center space-y-1 max-w-xs">
              <p className="font-genesis-serif text-sm font-bold text-[#d9a441]">
                In memory of {deathCard.name}
              </p>
              <p className="text-xs text-[#f3e5c0]">
                Age {deathCard.age} · {deathCard.jobTitle}
              </p>
              <p className="text-xs text-[#b8a98a]">{deathCard.summary}</p>
            </div>
          )}
          {showToolHint && (
            <div className="rounded-lg border border-[#d9a441]/60 bg-[#0d0d14]/95 px-3.5 py-2 text-xs text-[#f3e5c0] text-center">
              One finger paints with the tool · Two fingers pan
            </div>
          )}
        </div>

        {/* First-timer Welcome Guide & 5-Step Guided Tour */}
        <GuidedTour
          stage={tourStage}
          onStartTour={() => {
            audioManager.playCue('tap');
            rendererRef.current?.setCameraTarget(9.5, 11);
            setTourStage('step_0');
          }}
          onNextStep={() => {
            audioManager.playCue('tap');
            if (tourStage === 'step_0') setTourStage('step_1');
            else if (tourStage === 'step_1') setTourStage('step_2');
            else if (tourStage === 'step_2') setTourStage('step_3');
            else if (tourStage === 'step_3') setTourStage('step_4');
            else {
              setTourStage('closed');
              markTutorialSeen();
            }
          }}
          onSkip={() => {
            audioManager.playCue('tap');
            setTourStage('closed');
            markTutorialSeen();
          }}
          onInspectSamplePerson={() => {
            const first = alivePeople[0];
            if (first) {
              audioManager.playCue('tap');
              rendererRef.current?.setCameraTarget(first.pos.x, first.pos.z);
              setSelectedPersonId(first.id);
              setSelectedTileCoord(null);
            }
          }}
          onOpenProgressSample={() => {
            audioManager.playCue('tap');
            setActiveModal('progress');
          }}
        />

        {/* Phase 11: Town has fallen quiet overlay */}
        {sim.allDead && !keepWatchingDead && (
          <div className="absolute inset-0 z-30 bg-[#0d0d14]/85 flex items-center justify-center p-6">
            <div className="genesis-panel w-full max-w-xs rounded-xl p-6 text-center space-y-4">
              <h2 className="font-genesis-serif text-2xl font-bold text-[#d9a441]">
                The town has fallen quiet
              </h2>
              <p className="text-xs leading-relaxed text-[#b8a98a]">
                Every soul has passed into memory after {sim.year} years and {sim.generation} generations.
              </p>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCurrentScreen('setup')}
                  className="genesis-btn-gold w-full rounded-lg px-4 py-2.5 cursor-pointer"
                >
                  Start again
                </button>
                <button
                  type="button"
                  onClick={() => setKeepWatchingDead(true)}
                  className="min-h-[44px] w-full rounded-lg border border-[#d9a441]/40 bg-[#0d0d14] px-4 py-2 text-xs font-medium text-[#f3e5c0] cursor-pointer"
                >
                  Keep watching
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inspector Bottom Sheet */}
        <PersonSheet
          sim={sim}
          person={selectedPerson}
          tile={selectedTile}
          onSelectPerson={(id) => {
            setSelectedPersonId(id);
            setSelectedTileCoord(null);
          }}
          onClose={() => {
            setSelectedPersonId(null);
            setSelectedTileCoord(null);
          }}
        />

        {/* Budget / News / Legacy / Advisor Modals */}
        <GameModals
          sim={sim}
          activeModal={activeModal}
          onClose={() => setActiveModal('none')}
        />
      </div>

      {/* EXPANDABLE HORIZONTAL SUB-TOOL STRIP */}
      {openCategory !== 'none' && (
        <div className="relative z-20 shrink-0 border-t border-[#d9a441]/30 bg-[#151a3a]/95 px-2.5 py-2 flex items-center gap-2 overflow-x-auto">
          {openCategory === 'roads' && (
            <ToolChip
              icon={<Route size={16} />}
              label="Road"
              price={kit.prices.road}
              active={activeTool?.kind === 'road'}
              onClick={() => setActiveTool({ kind: 'road' })}
            />
          )}

          {openCategory === 'zones' && (
            <>
              <ToolChip
                icon={<Home size={16} className="text-[#46b877]" />}
                label="Homes"
                price={kit.prices.zone}
                active={activeTool?.kind === 'zone' && activeTool.zone === 'homes'}
                onClick={() => setActiveTool({ kind: 'zone', zone: 'homes' })}
              />
              <ToolChip
                icon={<Briefcase size={16} className="text-[#e0962b]" />}
                label="Work"
                price={kit.prices.zone}
                active={activeTool?.kind === 'zone' && activeTool.zone === 'work'}
                onClick={() => setActiveTool({ kind: 'zone', zone: 'work' })}
              />
              <ToolChip
                icon={<Landmark size={16} className="text-[#4e80c4]" />}
                label="Civic"
                price={kit.prices.zone}
                active={activeTool?.kind === 'zone' && activeTool.zone === 'civic'}
                onClick={() => setActiveTool({ kind: 'zone', zone: 'civic' })}
              />
            </>
          )}

          {openCategory === 'buildings' && (
            <>
              <ToolChip
                icon={<GraduationCap size={16} />}
                label="School"
                price={kit.prices.school}
                active={activeTool?.kind === 'building' && activeTool.building === 'school'}
                onClick={() => setActiveTool({ kind: 'building', building: 'school' })}
              />
              <ToolChip
                icon={<HeartPulse size={16} />}
                label="Clinic"
                price={kit.prices.clinic}
                active={activeTool?.kind === 'building' && activeTool.building === 'clinic'}
                onClick={() => setActiveTool({ kind: 'building', building: 'clinic' })}
              />
              <ToolChip
                icon={<Store size={16} />}
                label="Market"
                price={kit.prices.market}
                active={activeTool?.kind === 'building' && activeTool.building === 'market'}
                onClick={() => setActiveTool({ kind: 'building', building: 'market' })}
              />
              <ToolChip
                icon={<Droplets size={16} />}
                label="Well"
                price={kit.prices.well}
                active={activeTool?.kind === 'building' && activeTool.building === 'well'}
                onClick={() => setActiveTool({ kind: 'building', building: 'well' })}
              />
              <ToolChip
                icon={<Landmark size={16} />}
                label="Temple"
                price={kit.prices.temple}
                active={activeTool?.kind === 'building' && activeTool.building === 'temple'}
                onClick={() => setActiveTool({ kind: 'building', building: 'temple' })}
              />
            </>
          )}

          {openCategory === 'decorate' && (
            <>
              <ToolChip
                icon={<Trees size={16} />}
                label="Tree"
                price={kit.prices.tree}
                active={activeTool?.kind === 'decor' && activeTool.decor === 'tree'}
                onClick={() => setActiveTool({ kind: 'decor', decor: 'tree' })}
              />
              <ToolChip
                icon={<Lamp size={16} />}
                label="Lantern"
                price={kit.prices.lantern}
                active={activeTool?.kind === 'decor' && activeTool.decor === 'lantern'}
                onClick={() => setActiveTool({ kind: 'decor', decor: 'lantern' })}
              />
            </>
          )}

          {openCategory === 'bulldoze' && (
            <ToolChip
              icon={<Eraser size={16} />}
              label="Clear tile"
              price={kit.prices.bulldoze}
              active={activeTool?.kind === 'bulldoze'}
              onClick={() => setActiveTool({ kind: 'bulldoze' })}
            />
          )}

          {openCategory === 'query' && (
            <ToolChip
              icon={<HelpCircle size={16} />}
              label="Inspect person or tile"
              price={0}
              active={activeTool?.kind === 'query'}
              onClick={() => setActiveTool({ kind: 'query' })}
            />
          )}

          {openCategory === 'overlays' && (
            <>
              {(['education', 'health', 'happiness', 'wealth'] as MapOverlayMode[]).map((mode) => (
                <ToolChip
                  key={mode}
                  icon={<Eye size={16} />}
                  label={mode.charAt(0).toUpperCase() + mode.slice(1)}
                  price={0}
                  active={overlayMode === mode}
                  onClick={() =>
                    setOverlayMode((curr) => (curr === mode ? 'none' : mode))
                  }
                />
              ))}
            </>
          )}
        </div>
      )}

      {/* BOTTOM 7-TOOL TOOLBAR */}
      <nav
        aria-label="Town tools"
        className="relative z-20 shrink-0 border-t border-[#d9a441]/30 bg-[#1a1a26] px-1 py-1.5 grid grid-cols-7 gap-0.5"
      >
        {(
          [
            { id: 'roads', label: 'Roads', icon: Route },
            { id: 'zones', label: 'Zones', icon: Layers },
            { id: 'buildings', label: 'Build', icon: Building2 },
            { id: 'decorate', label: 'Decor', icon: Trees },
            { id: 'bulldoze', label: 'Clear', icon: Eraser },
            { id: 'query', label: 'Query', icon: HelpCircle },
            { id: 'overlays', label: 'Maps', icon: Eye },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = openCategory === id || (id === 'overlays' && overlayMode !== 'none');
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectCategory(id)}
              className={`min-h-[48px] rounded-md flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#d9a441] text-[#0d0d14] font-bold'
                  : 'text-[#f3e5c0] hover:bg-[#0d0d14]/40'
              }`}
            >
              <Icon size={17} />
              <span className="text-xs leading-none">{label}</span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}

function ToolChip({
  icon,
  label,
  price,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  price: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] shrink-0 rounded-lg border px-3 py-1.5 flex items-center gap-2 text-xs cursor-pointer ${
        active
          ? 'border-[#f3e5c0] bg-[#d9a441] text-[#0d0d14] font-bold'
          : 'border-[#d9a441]/35 bg-[#0d0d14] text-[#f3e5c0]'
      }`}
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
      {price > 0 && (
        <span
          className={`tabular-nums ${
            active ? 'text-[#0d0d14]/85' : 'text-[#d9a441]'
          }`}
        >
          {price}g
        </span>
      )}
    </button>
  );
}
