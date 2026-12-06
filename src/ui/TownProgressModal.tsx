// Town Progress overview modal showing Town Stage, Vital Conditions, Milestones, and Chronicle.
import { CheckCircle2, Circle, Compass, X } from 'lucide-react';
import type { SimState } from '../sim';

interface TownProgressModalProps {
  sim: SimState;
  onClose: () => void;
}

function getTownStage(sim: SimState, aliveCount: number): {
  title: string;
  subtitle: string;
  stageIndex: number;
} {
  if (sim.allDead || aliveCount === 0) {
    return {
      title: 'Quiet Ruins',
      subtitle: 'No living citizens remain in the settlement.',
      stageIndex: 0,
    };
  }
  if (
    aliveCount >= 36 &&
    sim.generation >= 3 &&
    sim.milestones.firstSchool &&
    sim.milestones.firstClinic &&
    sim.milestones.firstTemple
  ) {
    return {
      title: 'Flourishing City',
      subtitle: 'Multiple generations thrive amidst temples, learning, and care.',
      stageIndex: 4,
    };
  }
  if (
    aliveCount >= 28 &&
    sim.generation >= 2 &&
    sim.milestones.firstSchool &&
    sim.milestones.firstClinic
  ) {
    return {
      title: 'Thriving Town',
      subtitle: 'New generations lead households supported by schools and healers.',
      stageIndex: 3,
    };
  }
  if (
    aliveCount >= 22 ||
    (sim.milestones.firstSchool && sim.milestones.firstClinic)
  ) {
    return {
      title: 'Growing Village',
      subtitle: 'Families are putting down roots and shaping civic life.',
      stageIndex: 2,
    };
  }
  if (aliveCount >= 12) {
    return {
      title: 'Founding Settlement',
      subtitle: 'Early households share work around the market square.',
      stageIndex: 1,
    };
  }
  return {
    title: 'Fragile Outpost',
    subtitle: 'A handful of souls sustain the settlement together.',
    stageIndex: 1,
  };
}

export function TownProgressModal({ sim, onClose }: TownProgressModalProps) {
  const alivePeople = sim.people.filter((p) => p.alive && !p.leftTown);
  const aliveCount = alivePeople.length;
  const avgHappiness =
    aliveCount > 0
      ? Math.round(alivePeople.reduce((sum, p) => sum + p.needs.happiness, 0) / aliveCount)
      : 0;

  const homesCount = sim.tiles.filter((t) => t.zone === 'homes' && t.building).length;
  const stage = getTownStage(sim, aliveCount);
  const yearPct = Math.round(Math.max(0, Math.min(1, sim.yearFraction)) * 100);

  const eduPct = Math.round(sim.townConditions.schoolAvailability * 100);
  const healthPct = Math.round(sim.townConditions.clinicAvailability * 100);
  const jobsPct = Math.round(sim.townConditions.jobAvailability * 100);
  const safetyPct = Math.round(sim.townConditions.safety * 100);

  const vitals = [
    {
      label: 'Education',
      pct: eduPct,
      note:
        eduPct >= 45
          ? 'Schools are welcoming young learners.'
          : 'Build a School near roads so youths can study.',
    },
    {
      label: 'Health & Care',
      pct: healthPct,
      note:
        healthPct >= 45
          ? 'Clinics and wells guard citizens and elders.'
          : 'Build a Clinic or Well to lower illness risk.',
    },
    {
      label: 'Livelihoods & Trade',
      pct: jobsPct,
      note:
        jobsPct >= 60
          ? 'Steady work and market trade sustain families.'
          : 'Zone Work areas or build Markets for livelihoods.',
    },
    {
      label: 'Safety & Civic Calm',
      pct: safetyPct,
      note:
        safetyPct >= 60
          ? 'Orderly streets keep spirits steady.'
          : 'Add Civic zones, lanterns, or a Temple.',
    },
    {
      label: 'Average Mood',
      pct: avgHappiness,
      note:
        avgHappiness >= 65
          ? 'Citizens feel hopeful and connected.'
          : 'Improve nearby parks, trees, health, or jobs.',
    },
  ];

  const milestones = [
    { label: 'Market square active', done: sim.milestones.firstMarket },
    { label: 'First School opened', done: sim.milestones.firstSchool },
    { label: 'First Clinic opened', done: sim.milestones.firstClinic },
    { label: 'First Temple raised', done: sim.milestones.firstTemple },
    { label: 'Reach 25 living citizens', done: aliveCount >= 25 },
    { label: 'Reach Generation 2', done: sim.generation >= 2 },
  ];

  return (
    <div className="absolute inset-0 z-40 bg-[#0d0d14]/88 flex flex-col p-4">
      <div className="genesis-panel flex-1 flex flex-col rounded-xl overflow-hidden">
        <header className="flex items-center justify-between border-b border-[#d9a441]/25 px-4 py-3">
          <div className="flex items-center gap-2">
            <Compass size={18} className="text-[#d9a441]" />
            <h2 className="font-genesis-serif text-lg font-bold text-[#d9a441]">
              Town Progress
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close progress overview"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#d9a441]/30 bg-[#0d0d14] text-[#f3e5c0] cursor-pointer"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Town Stage + Year Progress */}
          <div className="rounded-xl border border-[#d9a441]/35 bg-[#0d0d14]/80 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#b8a98a]">
                  Current Stage
                </p>
                <h3 className="font-genesis-serif text-lg font-bold text-[#d9a441]">
                  {stage.title}
                </h3>
              </div>
              <span className="rounded border border-[#d9a441]/40 bg-[#1a1a26] px-2.5 py-1 text-xs font-semibold text-[#f3e5c0] tabular-nums">
                Stage {stage.stageIndex}/4
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#b8a98a]">{stage.subtitle}</p>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="rounded-lg bg-[#1a1a26] px-2 py-2">
                <p className="text-xs text-[#b8a98a]">Citizens</p>
                <p className="text-sm font-bold text-[#f3e5c0] tabular-nums">{aliveCount}</p>
              </div>
              <div className="rounded-lg bg-[#1a1a26] px-2 py-2">
                <p className="text-xs text-[#b8a98a]">Generation</p>
                <p className="text-sm font-bold text-[#d9a441] tabular-nums">{sim.generation}</p>
              </div>
              <div className="rounded-lg bg-[#1a1a26] px-2 py-2">
                <p className="text-xs text-[#b8a98a]">Homes</p>
                <p className="text-sm font-bold text-[#f3e5c0] tabular-nums">{homesCount}</p>
              </div>
            </div>

            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-xs text-[#b8a98a]">
                <span>
                  Year {sim.year} · {sim.season}
                </span>
                <span className="tabular-nums text-[#f3e5c0]">{yearPct}% of year</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#1a1a26] overflow-hidden">
                <div
                  className="h-full bg-[#d9a441] transition-all duration-300"
                  style={{ width: `${yearPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 5 Town Vitals */}
          <div className="space-y-2.5">
            <h3 className="font-genesis-serif text-sm font-bold text-[#f3e5c0]">
              How the Town is Faring
            </h3>
            {vitals.map((v) => {
              const barColor =
                v.pct >= 60 ? '#46b877' : v.pct >= 35 ? '#d9a441' : '#e06a6a';
              return (
                <div
                  key={v.label}
                  className="rounded-lg border border-[#d9a441]/20 bg-[#0d0d14]/65 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#f3e5c0]">{v.label}</span>
                    <span className="font-bold tabular-nums" style={{ color: barColor }}>
                      {v.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#1a1a26] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(4, v.pct)}%`, backgroundColor: barColor }}
                    />
                  </div>
                  <p className="text-xs text-[#b8a98a]">{v.note}</p>
                </div>
              );
            })}
          </div>

          {/* Milestones */}
          <div className="space-y-2">
            <h3 className="font-genesis-serif text-sm font-bold text-[#f3e5c0]">
              Settlement Milestones
            </h3>
            <div className="grid grid-cols-1 gap-1.5">
              {milestones.map((m) => (
                <div
                  key={m.label}
                  className="flex items-center gap-2.5 rounded-lg border border-[#d9a441]/15 bg-[#0d0d14]/60 px-3 py-2 text-xs"
                >
                  {m.done ? (
                    <CheckCircle2 size={15} className="shrink-0 text-[#46b877]" />
                  ) : (
                    <Circle size={15} className="shrink-0 text-[#b8a98a]/60" />
                  )}
                  <span className={m.done ? 'text-[#f3e5c0] font-medium' : 'text-[#b8a98a]'}>
                    {m.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Key Events */}
          <div className="space-y-2">
            <h3 className="font-genesis-serif text-sm font-bold text-[#f3e5c0]">
              Recent Events
            </h3>
            <ul className="space-y-1.5 text-xs">
              {sim.news.slice(0, 4).map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-[#d9a441]/15 bg-[#0d0d14]/60 px-3 py-2 text-[#f3e5c0]"
                >
                  <span className="text-[#d9a441] tabular-nums">Yr {item.year}</span> · {item.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
