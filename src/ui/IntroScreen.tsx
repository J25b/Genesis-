// Full-screen animated intro story with Skip control, line-by-line fades, and Genesis title card.
import { useEffect, useState } from 'react';
import { audioManager, playIntroMusic, stopIntroMusic } from '../audio';
import { useGameState } from './gameState';
import { IntroCanvas } from './IntroCanvas';
import { INTRO_SCENES, INTRO_TITLE_CARD } from './introStoryData';

export function IntroScreen() {
  const {
    setCurrentScreen,
    saveAvailable,
    continueSavedWorld,
    clearSavedWorld,
    soundOn,
  } = useGameState();
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [sceneElapsedMs, setSceneElapsedMs] = useState<number>(0);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => audioManager.isUnlocked());

  const isTitleCard = sceneIndex >= INTRO_SCENES.length;
  const activeScene = !isTitleCard ? INTRO_SCENES[sceneIndex] : null;
  const sceneProgress = activeScene
    ? Math.min(1, sceneElapsedMs / activeScene.durationMs)
    : 1;

  // Start and stop intro music hook
  useEffect(() => {
    playIntroMusic();
    return () => {
      stopIntroMusic();
    };
  }, []);

  // Stop intro music when reaching the final title card
  useEffect(() => {
    if (isTitleCard) {
      stopIntroMusic();
    }
  }, [isTitleCard]);

  // Advance scenes automatically
  useEffect(() => {
    if (isTitleCard || !activeScene) return;

    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      setAudioUnlocked(audioManager.isUnlocked());
      if (elapsed >= activeScene.durationMs) {
        window.clearInterval(timer);
        setSceneElapsedMs(0);
        setSceneIndex((prev) => prev + 1);
      } else {
        setSceneElapsedMs(elapsed);
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [sceneIndex, isTitleCard, activeScene]);

  const handleSkip = () => {
    audioManager.unlock();
    setAudioUnlocked(true);
    stopIntroMusic();
    setSceneIndex(INTRO_SCENES.length);
  };

  const handleBegin = () => {
    audioManager.unlock();
    stopIntroMusic();
    setCurrentScreen('setup');
  };

  const handleContinue = () => {
    audioManager.unlock();
    stopIntroMusic();
    continueSavedWorld();
  };

  // Determine which text beat is active inside scenes with multiple beats (e.g. Scene 5)
  const currentBeat = activeScene
    ? [...activeScene.beats]
        .reverse()
        .find((beat) => sceneElapsedMs >= beat.delayMs) ?? null
    : null;

  const beatFadeOut =
    activeScene && sceneElapsedMs > activeScene.durationMs - 900;

  return (
    <section
      onClick={() => {
        audioManager.unlock();
        setAudioUnlocked(true);
      }}
      className="relative flex-1 flex flex-col justify-between overflow-hidden bg-[#0d0d14]"
    >
      <IntroCanvas sceneIndex={sceneIndex} sceneProgress={sceneProgress} />

      {/* Top bar with always-visible Skip button during story scenes */}
      <div className="relative z-20 flex items-center justify-end px-5 pt-5">
        {!isTitleCard && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSkip();
            }}
            className="min-h-[44px] min-w-[68px] rounded-lg border border-[#d9a441]/40 bg-[#0d0d14]/75 px-4 py-2 text-sm font-medium text-[#f3e5c0] transition-opacity duration-200 hover:border-[#d9a441] active:scale-95 cursor-pointer"
          >
            {INTRO_TITLE_CARD.skipLabel}
          </button>
        )}
      </div>

      {/* Center poetic narration or final title card */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-7 text-center">
        {!isTitleCard && activeScene && (
          <div
            key={`${activeScene.id}-${currentBeat?.delayMs ?? 'none'}`}
            className={`max-w-sm space-y-2 transition-opacity duration-700 ${
              beatFadeOut ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {currentBeat?.lines.map((line, lineIdx) => {
              const lineRevealMs = currentBeat.delayMs + lineIdx * 1150;
              const isVisible = sceneElapsedMs >= lineRevealMs;
              return (
                <p
                  key={line}
                  className={`font-genesis-serif text-xl leading-relaxed tracking-wide text-[#f3e5c0] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] transition-all duration-1000 ${
                    isVisible
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-2'
                  }`}
                  style={{ textWrap: 'balance' }}
                >
                  {line}
                </p>
              );
            })}
          </div>
        )}

        {isTitleCard && (
          <div className="w-full max-w-xs space-y-4 transition-opacity duration-1000">
            <div className="mx-auto h-px w-16 bg-[#d9a441]/60" />
            <h1 className="font-genesis-serif text-5xl font-bold tracking-[0.18em] text-[#d9a441] drop-shadow-[0_4px_18px_rgba(217,164,65,0.28)]">
              {INTRO_TITLE_CARD.title}
            </h1>
            <p
              className="font-genesis-serif text-base italic leading-relaxed text-[#f3e5c0]/90"
              style={{ textWrap: 'balance' }}
            >
              {INTRO_TITLE_CARD.subtitle}
            </p>
            <div className="mx-auto h-px w-16 bg-[#d9a441]/60" />
          </div>
        )}
      </div>

      {/* Bottom thumb zone: scene progress indicator or title card actions */}
      <div className="relative z-20 px-6 pb-8 pt-4 space-y-2.5">
        {isTitleCard ? (
          saveAvailable ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleContinue}
                className="genesis-btn-gold w-full rounded-lg px-6 py-3 cursor-pointer"
              >
                Continue
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleBegin}
                  className="min-h-[46px] rounded-lg border border-[#d9a441]/50 bg-[#1a1a26] px-4 py-2 text-sm font-medium text-[#f3e5c0] cursor-pointer"
                >
                  New World
                </button>
                <button
                  type="button"
                  onClick={clearSavedWorld}
                  className="min-h-[46px] rounded-lg border border-[#b3202a]/60 bg-[#1a1a26] px-4 py-2 text-sm font-medium text-[#f3e5c0] cursor-pointer"
                >
                  Delete Save
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleBegin}
              className="genesis-btn-gold w-full rounded-lg px-6 py-3 cursor-pointer"
            >
              {INTRO_TITLE_CARD.beginLabel}
            </button>
          )
        ) : (
          <div className="space-y-2">
            {!audioUnlocked && soundOn && (
              <p className="text-center text-xs text-[#b8a98a]">
                Tap anywhere to enable sound
              </p>
            )}
            <div className="flex items-center justify-center gap-2 min-h-[44px]">
              {INTRO_SCENES.map((scene, idx) => (
                <span
                  key={scene.id}
                  aria-hidden="true"
                  className={`h-1 rounded-full transition-all duration-500 ${
                    idx === sceneIndex
                      ? 'w-6 bg-[#d9a441]'
                      : idx < sceneIndex
                        ? 'w-2 bg-[#d9a441]/55'
                        : 'w-2 bg-[#b8a98a]/30'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
