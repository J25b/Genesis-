// First-timer Welcome Guide and 5-step interactive guided tour overlay for Genesis.
import { ArrowRight, Compass, Eye, Hammer, HelpCircle, Users, X } from 'lucide-react';

export type TourStage = 'closed' | 'welcome' | 'step_0' | 'step_1' | 'step_2' | 'step_3' | 'step_4';

interface GuidedTourProps {
  stage: TourStage;
  onStartTour: () => void;
  onNextStep: () => void;
  onSkip: () => void;
  onInspectSamplePerson: () => void;
  onOpenProgressSample: () => void;
}

interface TourStepInfo {
  title: string;
  anchor: 'top' | 'bottom' | 'center';
  badge: string;
  body: string;
  actionLabel?: string;
}

const STEPS: TourStepInfo[] = [
  {
    title: '1. Explore Your Living Town',
    anchor: 'bottom',
    badge: 'Camera & Minimap',
    body: 'Drag across the screen with one finger to pan over the river and homes. Pinch to zoom in close, or tap the Minimap in the top-left corner to jump anywhere.',
  },
  {
    title: '2. Follow Any Citizen',
    anchor: 'bottom',
    badge: 'Free Will & Stories',
    body: 'Every person walking these roads decides their own path—study, work, partner, or raise children. Tap any walking figure to read their needs, bonds, and what they are considering.',
    actionLabel: 'Look at a Citizen',
  },
  {
    title: '3. Watch How the Town Progresses',
    anchor: 'top',
    badge: 'Progress & Vitals',
    body: 'Tap the Year & Generation counter in the top bar anytime to open Town Progress—showing your Town Stage, Education, Health, Jobs, and Milestones. Tap Coins for Treasury or the Chronicle bar for news.',
    actionLabel: 'Preview Progress',
  },
  {
    title: '4. Shape the Ground Beneath Them',
    anchor: 'bottom',
    badge: 'Roads, Zones & Buildings',
    body: 'Tap Roads, Zones, or Build at the bottom to place homes, markets, schools, and clinics. When a build tool is active, one finger paints tiles and two fingers pan the camera.',
  },
  {
    title: '5. Unhurried 1x Time',
    anchor: 'center',
    badge: 'Time Controls',
    body: 'Time moves gently at 1x speed by default so you can enjoy the music and watch seasons pass calmly. Use Pause, 1x, 2x, or 4x along the right edge whenever you want.',
  },
];

export function GuidedTour({
  stage,
  onStartTour,
  onNextStep,
  onSkip,
  onInspectSamplePerson,
  onOpenProgressSample,
}: GuidedTourProps) {
  if (stage === 'closed') return null;

  if (stage === 'welcome') {
    return (
      <div className="absolute inset-0 z-40 bg-[#0d0d14]/82 flex items-center justify-center p-5">
        <div className="genesis-panel w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl border border-[#d9a441]/50 bg-[#151a3a] flex items-center justify-center text-[#d9a441]">
                <Compass size={20} />
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-[#b8a98a]">
                  Welcome to
                </p>
                <h2 className="font-genesis-serif text-xl font-bold text-[#d9a441]">
                  GENESIS
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Close guide"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#d9a441]/25 bg-[#0d0d14] text-[#b8a98a] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="space-y-2.5 text-xs leading-relaxed text-[#f3e5c0]">
            <p className="font-genesis-serif text-sm text-[#f3e5c0]">
              You are not their ruler. You are the ground beneath their feet.
            </p>
            <p className="text-[#b8a98a]">
              Citizens choose for themselves whether to study, work, find a partner, stay, or raise children. You shape the roads, homes, markets, schools, and clinics that quietly guide generations.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg border border-[#d9a441]/20 bg-[#0d0d14]/75 px-2 py-2.5 space-y-1">
              <Hammer size={16} className="mx-auto text-[#d9a441]" />
              <p className="text-[#f3e5c0] font-medium">Shape</p>
            </div>
            <div className="rounded-lg border border-[#d9a441]/20 bg-[#0d0d14]/75 px-2 py-2.5 space-y-1">
              <Users size={16} className="mx-auto text-[#46b877]" />
              <p className="text-[#f3e5c0] font-medium">Observe</p>
            </div>
            <div className="rounded-lg border border-[#d9a441]/20 bg-[#0d0d14]/75 px-2 py-2.5 space-y-1">
              <Eye size={16} className="mx-auto text-[#7aaee8]" />
              <p className="text-[#f3e5c0] font-medium">Progress</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={onStartTour}
              className="genesis-btn-gold w-full rounded-xl px-4 py-3 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Start Guided Tour</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] w-full rounded-xl border border-[#d9a441]/30 bg-[#0d0d14] px-4 py-2 text-xs font-medium text-[#b8a98a] cursor-pointer"
            >
              Skip, jump straight into town
            </button>
          </div>
        </div>
      </div>
    );
  }

  const stepIndex = Number(stage.replace('step_', ''));
  const info = STEPS[stepIndex] ?? STEPS[0];
  const isLast = stepIndex >= STEPS.length - 1;

  const positionClass =
    info.anchor === 'top'
      ? 'top-3 inset-x-3'
      : info.anchor === 'center'
        ? 'bottom-20 inset-x-3 pr-14'
        : 'bottom-3 inset-x-3';

  return (
    <div className={`pointer-events-auto absolute ${positionClass} z-30`}>
      <div className="genesis-panel rounded-xl p-4 space-y-3 shadow-2xl border border-[#d9a441]/60">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <HelpCircle size={14} className="text-[#d9a441]" />
              <span className="text-xs font-semibold text-[#d9a441]">
                {info.badge} · {stepIndex + 1}/{STEPS.length}
              </span>
            </div>
            <h3 className="font-genesis-serif text-base font-bold text-[#f3e5c0]">
              {info.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[40px] px-2.5 rounded-lg text-xs text-[#b8a98a] hover:text-[#f3e5c0] cursor-pointer"
          >
            Skip
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#f3e5c0]/90">{info.body}</p>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {stepIndex === 1 && info.actionLabel ? (
            <button
              type="button"
              onClick={onInspectSamplePerson}
              className="min-h-[44px] rounded-lg border border-[#d9a441]/50 bg-[#0d0d14] px-3 py-2 text-xs font-semibold text-[#d9a441] cursor-pointer"
            >
              {info.actionLabel}
            </button>
          ) : stepIndex === 2 && info.actionLabel ? (
            <button
              type="button"
              onClick={onOpenProgressSample}
              className="min-h-[44px] rounded-lg border border-[#d9a441]/50 bg-[#0d0d14] px-3 py-2 text-xs font-semibold text-[#d9a441] cursor-pointer"
            >
              {info.actionLabel}
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              {STEPS.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIndex ? 'w-5 bg-[#d9a441]' : 'w-1.5 bg-[#d9a441]/30'
                  }`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onNextStep}
            className="min-h-[44px] rounded-lg bg-[#d9a441] px-4 py-2 text-xs font-bold text-[#0d0d14] flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isLast ? 'Begin Playing' : 'Next'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
