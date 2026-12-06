// Bottom inspector sheet for a selected person (needs, considering, traits, bonds, life story) or tile/building.
import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { GridTile, Person, SimState } from '../sim';

interface PersonSheetProps {
  sim: SimState;
  person: Person | null;
  tile: GridTile | null;
  onSelectPerson: (id: number) => void;
  onClose: () => void;
}

function NeedBar({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#b8a98a]">{label}</span>
        <span className="tabular-nums font-medium text-[#f3e5c0]">{pct}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-[#0d0d14] overflow-hidden border border-[#d9a441]/20">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

const BUILDING_LABELS: Record<string, string> = {
  house_small: 'Small Home',
  house_medium: 'Family Home',
  house_large: 'Grand Estate',
  workshop: 'Craft Workshop',
  school: 'School',
  clinic: 'Clinic',
  market: 'Market',
  well: 'Stone Well',
  temple: 'Temple',
};

export function PersonSheet({
  sim,
  person,
  tile,
  onSelectPerson,
  onClose,
}: PersonSheetProps) {
  const [storyOpen, setStoryOpen] = useState(false);

  if (!person && !tile) return null;

  if (person) {
    const traitPairs = Object.entries(person.traits)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)} ${v}`);

    const allKnownPeople = [...sim.people, ...sim.archive];
    const bonds = person.bonds
      .filter((b) => b.type === 'partner' || b.type === 'child' || b.type === 'parent' || b.type === 'friend')
      .slice(0, 6)
      .map((b) => ({
        bond: b,
        other: allKnownPeople.find((p) => p.id === b.personId),
      }))
      .filter((item): item is { bond: typeof person.bonds[number]; other: Person } => Boolean(item.other));

    return (
      <div className="absolute inset-x-0 bottom-0 z-30 max-h-[72%] flex flex-col rounded-t-2xl border-t border-[#d9a441]/60 bg-[#1a1a26] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#d9a441]/20 px-4 pt-3.5 pb-2.5">
          <div className="min-w-0">
            <h2 className="font-genesis-serif text-lg font-bold text-[#d9a441] truncate">
              {person.fullName}
            </h2>
            <p className="text-xs text-[#f3e5c0] tabular-nums">
              Age {person.age} · {person.jobTitle} · Gen {person.generation}
            </p>
            <p className="text-xs text-[#b8a98a] mt-0.5">
              Born into a {person.wealthTier} family in {person.birthplace}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-lg border border-[#d9a441]/30 bg-[#0d0d14] text-[#f3e5c0] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {/* Status / Free-will consideration & top 2 traits */}
          <div className="rounded-lg border border-[#d9a441]/25 bg-[#0d0d14]/70 px-3 py-2.5 space-y-1">
            <p className="text-xs font-medium text-[#f3e5c0]">{person.consideringText}</p>
            <p className="text-xs text-[#b8a98a]">
              Top traits: {traitPairs.join(' · ')}
            </p>
          </div>

          {/* 4 Need Bars */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <NeedBar label="Money" value={person.needs.money} color="#d9a441" />
            <NeedBar label="Happiness" value={person.needs.happiness} color="#46b877" />
            <NeedBar label="Health" value={person.needs.health} color="#b3202a" />
            <NeedBar label="Belonging" value={person.needs.belonging} color="#4e80c4" />
          </div>

          {/* Bonds list */}
          {bonds.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#b8a98a]">Bonds</p>
              <div className="flex flex-wrap gap-1.5">
                {bonds.map(({ bond, other }) => (
                  <button
                    key={`${bond.type}-${other.id}`}
                    type="button"
                    disabled={!other.alive}
                    onClick={() => other.alive && onSelectPerson(other.id)}
                    className={`min-h-[36px] rounded-md border px-2.5 py-1 text-xs ${
                      other.alive
                        ? 'border-[#d9a441]/40 bg-[#0d0d14] text-[#f3e5c0] hover:border-[#d9a441] cursor-pointer'
                        : 'border-[#b8a98a]/20 bg-[#0d0d14]/50 text-[#b8a98a]'
                    }`}
                  >
                    {other.firstName} ({bond.type})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Expandable Life Story */}
          <div>
            <button
              type="button"
              onClick={() => setStoryOpen((v) => !v)}
              className="min-h-[44px] w-full rounded-lg border border-[#d9a441]/45 bg-[#0d0d14] px-3 py-2 text-xs font-semibold text-[#d9a441] flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen size={15} />
              <span>{storyOpen ? 'Hide story' : 'Read story'}</span>
            </button>

            {storyOpen && (
              <ul className="mt-2 space-y-1.5 rounded-lg border border-[#d9a441]/20 bg-[#0d0d14]/80 p-3 text-xs text-[#f3e5c0]">
                {person.lifeLog.length === 0 ? (
                  <li className="text-[#b8a98a]">Life has just begun.</li>
                ) : (
                  [...person.lifeLog].reverse().map((entry, idx) => (
                    <li key={idx} className="leading-relaxed">
                      <span className="text-[#d9a441] tabular-nums">Yr {entry.year}</span>{' '}
                      <span className="text-[#b8a98a]">·</span> {entry.text}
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

  // Building / Tile Query view
  if (tile) {
    const title = tile.building
      ? BUILDING_LABELS[tile.building] ?? tile.building
      : tile.road
        ? 'Town Road'
        : tile.terrain === 'river'
          ? 'River'
          : tile.terrain === 'hill'
            ? 'Hills'
            : tile.decor !== 'none'
              ? tile.decor.charAt(0).toUpperCase() + tile.decor.slice(1)
              : 'Open Ground';

    const residents =
      tile.familyId !== null
        ? sim.people.filter((p) => p.familyId === tile.familyId && p.alive)
        : [];

    return (
      <div className="absolute inset-x-0 bottom-0 z-30 rounded-t-2xl border-t border-[#d9a441]/60 bg-[#1a1a26] px-4 pt-3.5 pb-5 shadow-2xl space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-genesis-serif text-lg font-bold text-[#d9a441]">{title}</h2>
            <p className="text-xs text-[#b8a98a] tabular-nums">
              Tile ({tile.x}, {tile.z}) · Zone: {tile.zone === 'none' ? 'Unzoned' : tile.zone}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tile info"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#d9a441]/30 bg-[#0d0d14] text-[#f3e5c0] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {tile.wealthTier && (
          <p className="text-xs text-[#f3e5c0]">
            Household tier: <span className="text-[#d9a441] capitalize">{tile.wealthTier}</span>
          </p>
        )}

        {residents.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {residents.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectPerson(r.id)}
                className="min-h-[40px] rounded-md border border-[#d9a441]/40 bg-[#0d0d14] px-3 py-1 text-xs text-[#f3e5c0] cursor-pointer"
              >
                {r.firstName} ({r.age})
              </button>
            ))}
          </div>
        )}

        {tile.localHappinessBonus > 0 && (
          <p className="text-xs text-[#46b877]">
            Local surroundings lift happiness (+{tile.localHappinessBonus})
          </p>
        )}
      </div>
    );
  }

  return null;
}
