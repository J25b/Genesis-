// Overlay modals for Budget, Event Log, Legacy Archive, Town Progress, and Advisor speech bubbles.
import { X } from 'lucide-react';
import type { AdvisorTip, SimState } from '../sim';
import { TownProgressModal } from './TownProgressModal';

interface ModalProps {
  sim: SimState;
  activeModal: 'none' | 'budget' | 'news' | 'legacy' | 'advisor' | 'progress';
  onClose: () => void;
}

export function GameModals({ sim, activeModal, onClose }: ModalProps) {
  if (activeModal === 'none') return null;

  if (activeModal === 'progress') {
    return <TownProgressModal sim={sim} onClose={onClose} />;
  }

  if (activeModal === 'advisor') {
    const tip: AdvisorTip | undefined = sim.advisorTips[0];
    return (
      <div className="absolute inset-x-4 top-20 z-40 genesis-panel rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-genesis-serif text-base font-bold text-[#d9a441]">
            {tip ? `${tip.advisor} Advisor` : 'Town Council'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close advisor"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#d9a441]/30 bg-[#0d0d14] text-[#f3e5c0] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <p className="text-sm leading-relaxed text-[#f3e5c0]">
          {tip
            ? tip.text
            : 'The town rests in steady balance. Watch the needs of its families as generations unfold.'}
        </p>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-40 bg-[#0d0d14]/85 flex flex-col p-4">
      <div className="genesis-panel flex-1 flex flex-col rounded-xl overflow-hidden">
        <header className="flex items-center justify-between border-b border-[#d9a441]/25 px-4 py-3">
          <h2 className="font-genesis-serif text-lg font-bold text-[#d9a441]">
            {activeModal === 'budget'
              ? 'Town Treasury'
              : activeModal === 'news'
                ? 'Town Chronicle'
                : 'Town Legacy'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#d9a441]/30 bg-[#0d0d14] text-[#f3e5c0] cursor-pointer"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeModal === 'budget' && (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-[#d9a441]/15 pb-2">
                <span className="text-[#b8a98a]">Current fund</span>
                <span className="font-bold text-[#d9a441] tabular-nums">{sim.fund} coins</span>
              </div>
              <div className="flex justify-between border-b border-[#d9a441]/15 pb-2">
                <span className="text-[#b8a98a]">Income per year</span>
                <span className="text-[#46b877] tabular-nums">+{sim.budget.annualIncome}</span>
              </div>
              <div className="flex justify-between border-b border-[#d9a441]/15 pb-2">
                <span className="text-[#b8a98a]">Upkeep per year</span>
                <span className="text-[#e06a6a] tabular-nums">-{sim.budget.annualUpkeep}</span>
              </div>
              <div className="flex justify-between pt-1 font-semibold">
                <span className="text-[#f3e5c0]">Net yearly balance</span>
                <span
                  className={`tabular-nums ${
                    sim.budget.netPerYear >= 0 ? 'text-[#46b877]' : 'text-[#e06a6a]'
                  }`}
                >
                  {sim.budget.netPerYear >= 0 ? `+${sim.budget.netPerYear}` : sim.budget.netPerYear}
                </span>
              </div>
              <p className="pt-2 text-xs text-[#b8a98a]">
                Working citizens, markets, and workshops generate coin. Schools, clinics, temples, and roads require yearly upkeep.
              </p>
            </div>
          )}

          {activeModal === 'news' && (
            <ul className="space-y-2.5 text-xs">
              {sim.news.length === 0 ? (
                <li className="text-[#b8a98a]">No events recorded yet.</li>
              ) : (
                sim.news.map((item) => (
                  <li
                    key={item.id}
                    className="border-b border-[#d9a441]/15 pb-2 leading-relaxed text-[#f3e5c0]"
                  >
                    <span className="text-[#d9a441] tabular-nums">Year {item.year}</span> · {item.text}
                  </li>
                ))
              )}
            </ul>
          )}

          {activeModal === 'legacy' && (
            <ul className="space-y-2.5 text-xs">
              {sim.legacy.length === 0 ? (
                <li className="text-[#b8a98a]">
                  No citizens have passed yet. Their stories will be remembered here.
                </li>
              ) : (
                sim.legacy.map((rec) => (
                  <li
                    key={rec.id}
                    className="rounded-lg border border-[#d9a441]/25 bg-[#0d0d14]/70 p-3 space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-genesis-serif text-sm font-bold text-[#d9a441]">
                        {rec.name}
                      </span>
                      <span className="text-[#b8a98a] tabular-nums">
                        Yr {rec.deathYear} · Age {rec.age}
                      </span>
                    </div>
                    <p className="text-[#f3e5c0]">
                      {rec.jobTitle} · {rec.wealthTier} house · Gen {rec.generation}
                    </p>
                    <p className="text-[#b8a98a]">{rec.summary}</p>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
