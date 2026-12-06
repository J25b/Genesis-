// Global application state managing routing, world setup, audio/graphics settings, and active save.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { audioManager } from '../audio';
import type { QualityLevel } from '../render';
import type { SimState } from '../sim';
import {
  deleteSavedWorld,
  hasSavedWorld,
  loadPrefs,
  loadSavedWorld,
  savePrefs,
  type SavedWorld,
} from './storage';

export type ScreenId = 'intro' | 'setup' | 'game' | 'settings';

export interface GameStateContextValue {
  currentScreen: ScreenId;
  previousScreen: ScreenId;
  country: string;
  era: string;
  startingPeople: number;
  worldSeed: number;
  soundOn: boolean;
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  quality: QualityLevel;
  showFps: boolean;
  tutorialSeen: boolean;
  toolHintSeen: boolean;
  tourRequested: boolean;
  saveAvailable: boolean;
  pendingLoadedWorld: SavedWorld | null;
  activeSimRef: SimState | null;
  setCurrentScreen: (screen: ScreenId) => void;
  setCountry: (country: string) => void;
  setEra: (era: string) => void;
  setStartingPeople: (count: number) => void;
  setWorldSeed: (seed: number) => void;
  setSoundOn: (on: boolean) => void;
  setMasterVolume: (val: number) => void;
  setMusicVolume: (val: number) => void;
  setEffectsVolume: (val: number) => void;
  setQuality: (q: QualityLevel) => void;
  setShowFps: (show: boolean) => void;
  markTutorialSeen: () => void;
  markToolHintSeen: () => void;
  requestTour: () => void;
  clearTourRequest: () => void;
  setActiveSimRef: (sim: SimState | null) => void;
  continueSavedWorld: () => boolean;
  clearSavedWorld: () => void;
  refreshSaveAvailability: () => void;
  clearPendingLoadedWorld: () => void;
}

const GameStateContext = createContext<GameStateContextValue | null>(null);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const initialPrefs = loadPrefs();
  const [currentScreen, setCurrentScreenRaw] = useState<ScreenId>('intro');
  const [previousScreen, setPreviousScreen] = useState<ScreenId>('intro');
  const [country, setCountry] = useState<string>('');
  const [era, setEra] = useState<string>('');
  const [startingPeople, setStartingPeople] = useState<number>(20);
  const [worldSeed, setWorldSeed] = useState<number>(0);

  const [soundOn, setSoundOn] = useState<boolean>(initialPrefs.soundOn);
  const [masterVolume, setMasterVolume] = useState<number>(initialPrefs.masterVolume);
  const [musicVolume, setMusicVolume] = useState<number>(initialPrefs.musicVolume);
  const [effectsVolume, setEffectsVolume] = useState<number>(initialPrefs.effectsVolume);
  const [quality, setQuality] = useState<QualityLevel>(initialPrefs.quality);
  const [showFps, setShowFps] = useState<boolean>(initialPrefs.showFps);
  const [tutorialSeen, setTutorialSeen] = useState<boolean>(initialPrefs.tutorialSeen);
  const [toolHintSeen, setToolHintSeen] = useState<boolean>(initialPrefs.toolHintSeen);
  const [tourRequested, setTourRequested] = useState<boolean>(false);

  const [saveAvailable, setSaveAvailable] = useState<boolean>(() => hasSavedWorld());
  const [pendingLoadedWorld, setPendingLoadedWorld] = useState<SavedWorld | null>(null);
  const [activeSimRef, setActiveSimRef] = useState<SimState | null>(null);

  const setCurrentScreen = useCallback((next: ScreenId) => {
    setCurrentScreenRaw((prev) => {
      if (prev !== next) setPreviousScreen(prev);
      return next;
    });
  }, []);

  // Unlock Web Audio on first user interaction anywhere
  useEffect(() => {
    const unlock = () => {
      audioManager.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Sync audio manager & persistent preferences
  useEffect(() => {
    audioManager.setVolumes({
      master: masterVolume,
      music: musicVolume,
      effects: effectsVolume,
      muted: !soundOn,
    });
    savePrefs({
      masterVolume,
      musicVolume,
      effectsVolume,
      soundOn,
      quality,
      showFps,
      tutorialSeen,
      toolHintSeen,
    });
  }, [
    masterVolume,
    musicVolume,
    effectsVolume,
    soundOn,
    quality,
    showFps,
    tutorialSeen,
    toolHintSeen,
  ]);

  const markTutorialSeen = useCallback(() => setTutorialSeen(true), []);
  const markToolHintSeen = useCallback(() => setToolHintSeen(true), []);
  const requestTour = useCallback(() => setTourRequested(true), []);
  const clearTourRequest = useCallback(() => setTourRequested(false), []);

  const refreshSaveAvailability = useCallback(() => {
    setSaveAvailable(hasSavedWorld());
  }, []);

  const continueSavedWorld = useCallback((): boolean => {
    const loaded = loadSavedWorld();
    if (!loaded) {
      setSaveAvailable(false);
      return false;
    }
    setCountry(loaded.country);
    setEra(loaded.era);
    setStartingPeople(loaded.startingPeople);
    setWorldSeed(loaded.seed);
    setPendingLoadedWorld(loaded);
    setActiveSimRef(loaded.simState);
    setCurrentScreen('game');
    return true;
  }, [setCurrentScreen]);

  const clearSavedWorld = useCallback(() => {
    deleteSavedWorld();
    setSaveAvailable(false);
    setPendingLoadedWorld(null);
    setActiveSimRef(null);
  }, []);

  const clearPendingLoadedWorld = useCallback(() => {
    setPendingLoadedWorld(null);
  }, []);

  return (
    <GameStateContext.Provider
      value={{
        currentScreen,
        previousScreen,
        country,
        era,
        startingPeople,
        worldSeed,
        soundOn,
        masterVolume,
        musicVolume,
        effectsVolume,
        quality,
        showFps,
        tutorialSeen,
        toolHintSeen,
        tourRequested,
        saveAvailable,
        pendingLoadedWorld,
        activeSimRef,
        setCurrentScreen,
        setCountry,
        setEra,
        setStartingPeople,
        setWorldSeed,
        setSoundOn,
        setMasterVolume,
        setMusicVolume,
        setEffectsVolume,
        setQuality,
        setShowFps,
        markTutorialSeen,
        markToolHintSeen,
        requestTour,
        clearTourRequest,
        setActiveSimRef,
        continueSavedWorld,
        clearSavedWorld,
        refreshSaveAvailability,
        clearPendingLoadedWorld,
      }}
    >
      {children}
    </GameStateContext.Provider>
  );
}

export function useGameState(): GameStateContextValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used within a GameStateProvider');
  }
  return ctx;
}
