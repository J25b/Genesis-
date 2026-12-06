// Settings screen with audio sliders, graphics quality, FPS toggle, replay intro, save actions, and How to Play.
import { useState } from 'react';
import { ArrowLeft, Compass, HelpCircle, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import { audioManager } from '../audio';
import type { QualityLevel } from '../render';
import { useGameState } from './gameState';

export function SettingsScreen() {
  const {
    previousScreen,
    setCurrentScreen,
    soundOn,
    setSoundOn,
    masterVolume,
    setMasterVolume,
    musicVolume,
    setMusicVolume,
    effectsVolume,
    setEffectsVolume,
    quality,
    setQuality,
    showFps,
    setShowFps,
    saveAvailable,
    clearSavedWorld,
    activeSimRef,
    requestTour,
  } = useGameState();

  const [howToOpen, setHowToOpen] = useState(false);

  const handleBack = () => {
    audioManager.playCue('tap');
    if (activeSimRef && previousScreen === 'game') {
      setCurrentScreen('game');
    } else {
      setCurrentScreen('intro');
    }
  };

  if (howToOpen) {
    return (
      <section className="flex-1 flex flex-col h-full overflow-hidden px-5 py-6">
        <header className="flex items-center gap-3 pb-4">
          <button
            type="button"
            onClick={() => setHowToOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#d9a441]/35 bg-[#1a1a26] text-[#f3e5c0] cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <h1 className="font-genesis-serif text-2xl font-bold text-[#d9a441]">
            How to play
          </h1>
        </header>

        <div className="flex-1 overflow-y-auto space-y-3 text-sm text-[#f3e5c0]">
          <div className="genesis-panel rounded-xl p-4 space-y-1.5">
            <h2 className="font-genesis-serif text-base font-bold text-[#d9a441]">
              Watch, never command
            </h2>
            <p className="text-xs leading-relaxed text-[#b8a98a]">
              Citizens decide for themselves whether to study, work, partner, stay, raise children, or care for elders. You shape the ground with roads, zones, schools, clinics, and markets.
            </p>
          </div>

          <div className="genesis-panel rounded-xl p-4 space-y-1.5">
            <h2 className="font-genesis-serif text-base font-bold text-[#d9a441]">
              Phone controls
            </h2>
            <p className="text-xs leading-relaxed text-[#b8a98a]">
              Drag with one finger to pan the town. Pinch with two fingers to zoom between Far, Medium, and Close. Tap a person to follow their life and bonds. When a build tool is active, one-finger drag paints and two fingers pan.
            </p>
          </div>

          <div className="genesis-panel rounded-xl p-4 space-y-1.5">
            <h2 className="font-genesis-serif text-base font-bold text-[#d9a441]">
              Desktop keys
            </h2>
            <p className="text-xs leading-relaxed text-[#b8a98a]">
              R Roads · Z Zones · B Buildings · D Decorate · X Bulldoze · Q Query · O Overlays · 1 2 3 Speeds · Space Pause · Arrows Pan · + / - Zoom · Ctrl+Z Undo.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="flex-1 flex flex-col h-full overflow-hidden">
      <header className="flex items-center justify-between border-b border-[#d9a441]/20 px-5 py-4">
        <button
          type="button"
          onClick={handleBack}
          className="min-h-[44px] px-3 flex items-center gap-2 rounded-lg border border-[#d9a441]/35 bg-[#1a1a26] text-sm text-[#f3e5c0] cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{activeSimRef ? 'Back' : 'Home'}</span>
        </button>
        <h1 className="font-genesis-serif text-2xl font-bold text-[#d9a441]">
          Settings
        </h1>
        <div className="w-[72px]" />
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {/* Sound controls */}
        <div className="genesis-panel rounded-xl p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-genesis-serif text-base font-bold text-[#d9a441]">
              Sound & Music
            </h2>
            <button
              type="button"
              onClick={() => {
                audioManager.unlock();
                setSoundOn(!soundOn);
              }}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                soundOn
                  ? 'border-[#d9a441] bg-[#d9a441] text-[#0d0d14]'
                  : 'border-[#b8a98a]/40 bg-[#0d0d14] text-[#b8a98a]'
              }`}
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
              <span>{soundOn ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between text-[#b8a98a]">
              <span>Master volume</span>
              <span className="tabular-nums text-[#f3e5c0]">{Math.round(masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={masterVolume}
              onChange={(e) => setMasterVolume(Number(e.target.value))}
              className="w-full accent-[#d9a441] h-8 cursor-pointer"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between text-[#b8a98a]">
              <span>Music volume</span>
              <span className="tabular-nums text-[#f3e5c0]">{Math.round(musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={musicVolume}
              onChange={(e) => setMusicVolume(Number(e.target.value))}
              className="w-full accent-[#d9a441] h-8 cursor-pointer"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <div className="flex justify-between text-[#b8a98a]">
              <span>Effects & ambience</span>
              <span className="tabular-nums text-[#f3e5c0]">{Math.round(effectsVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={effectsVolume}
              onChange={(e) => setEffectsVolume(Number(e.target.value))}
              className="w-full accent-[#d9a441] h-8 cursor-pointer"
            />
          </label>
        </div>

        {/* Graphics Quality & FPS */}
        <div className="genesis-panel rounded-xl p-4 space-y-3">
          <h2 className="font-genesis-serif text-base font-bold text-[#d9a441]">
            Graphics
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`min-h-[44px] rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                  quality === q
                    ? 'border-[#f3e5c0] bg-[#d9a441] text-[#0d0d14]'
                    : 'border-[#d9a441]/30 bg-[#0d0d14] text-[#f3e5c0]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowFps(!showFps)}
            className="min-h-[44px] w-full rounded-lg border border-[#d9a441]/30 bg-[#0d0d14] px-3.5 py-2 flex items-center justify-between text-xs text-[#f3e5c0] cursor-pointer"
          >
            <span>Show FPS counter</span>
            <span className={showFps ? 'text-[#d9a441] font-semibold' : 'text-[#b8a98a]'}>
              {showFps ? 'Shown' : 'Hidden'}
            </span>
          </button>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              audioManager.playCue('tap');
              requestTour();
              if (activeSimRef) {
                setCurrentScreen('game');
              } else {
                setCurrentScreen('setup');
              }
            }}
            className="min-h-[46px] w-full rounded-lg border border-[#d9a441]/55 bg-[#1a1a26] px-4 py-2 text-sm font-semibold text-[#d9a441] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Compass size={16} />
            <span>Take Guided Tour</span>
          </button>

          <button
            type="button"
            onClick={() => setHowToOpen(true)}
            className="min-h-[46px] w-full rounded-lg border border-[#d9a441]/40 bg-[#1a1a26] px-4 py-2 text-sm font-medium text-[#f3e5c0] flex items-center justify-center gap-2 cursor-pointer"
          >
            <HelpCircle size={16} className="text-[#d9a441]" />
            <span>How to play</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.stopWorldMusic();
              setCurrentScreen('intro');
            }}
            className="min-h-[46px] w-full rounded-lg border border-[#d9a441]/40 bg-[#1a1a26] px-4 py-2 text-sm font-medium text-[#f3e5c0] flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw size={16} className="text-[#d9a441]" />
            <span>Replay intro</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.stopWorldMusic();
              setCurrentScreen('setup');
            }}
            className="min-h-[46px] w-full rounded-lg border border-[#d9a441]/40 bg-[#1a1a26] px-4 py-2 text-sm font-medium text-[#d9a441] cursor-pointer"
          >
            New World
          </button>

          {saveAvailable && (
            <button
              type="button"
              onClick={clearSavedWorld}
              className="min-h-[46px] w-full rounded-lg border border-[#b3202a]/60 bg-[#1a1a26] px-4 py-2 text-sm font-medium text-[#f3e5c0] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 size={16} className="text-[#b3202a]" />
              <span>Delete Save</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
