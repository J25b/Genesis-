// World setup screen for choosing country, historical era, and starting population.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ALL_COUNTRIES, FEATURED_COUNTRIES } from '../content/countries';
import { ERA_OPTIONS, resolveKit } from '../content/kits';
import { useGameState } from './gameState';

const PEOPLE_OPTIONS = [10, 20, 30];

export function SetupScreen() {
  const {
    country: savedCountry,
    era: savedEra,
    startingPeople: savedPeople,
    setCountry: saveCountry,
    setEra: saveEra,
    setStartingPeople: saveStartingPeople,
    setWorldSeed,
    setActiveSimRef,
    clearPendingLoadedWorld,
    setCurrentScreen,
  } = useGameState();

  const [selectedCountry, setSelectedCountry] = useState<string>(savedCountry);
  const [selectedEra, setSelectedEra] = useState<string>(savedEra);
  const [selectedPeople, setSelectedPeople] = useState<number>(savedPeople || 20);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isBirthing, setIsBirthing] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const startsWith = ALL_COUNTRIES.filter((c) => c.toLowerCase().startsWith(q));
    const contains = ALL_COUNTRIES.filter(
      (c) => !c.toLowerCase().startsWith(q) && c.toLowerCase().includes(q)
    );
    return [...startsWith, ...contains].slice(0, 8);
  }, [searchQuery]);

  const canBegin = selectedCountry.length > 0 && selectedEra.length > 0;
  const kitStatus = canBegin ? resolveKit(selectedCountry, selectedEra) : null;

  const handleSelectCountry = (name: string) => {
    setSelectedCountry(name);
    setSearchQuery('');
  };

  const handleBegin = () => {
    if (!canBegin || isBirthing) return;
    const seed = Math.floor(Math.random() * 2147483646) + 1;
    saveCountry(selectedCountry);
    saveEra(selectedEra);
    saveStartingPeople(selectedPeople);
    setWorldSeed(seed);
    clearPendingLoadedWorld();
    setActiveSimRef(null);
    setIsBirthing(true);

    timerRef.current = window.setTimeout(() => {
      setCurrentScreen('game');
    }, 2000);
  };

  if (isBirthing) {
    return (
      <section className="flex-1 flex flex-col items-center justify-center px-6 text-center bg-[#0d0d14]">
        <div className="genesis-panel w-full rounded-xl px-6 py-10 space-y-4">
          <div className="mx-auto h-px w-12 bg-[#d9a441]/60" />
          <h1
            className="font-genesis-serif text-2xl font-bold tracking-wide text-[#d9a441]"
            style={{ textWrap: 'balance' }}
          >
            Your world is being born...
          </h1>
          <p className="text-sm text-[#f3e5c0]">
            {selectedCountry} · {ERA_OPTIONS.find((e) => e.id === selectedEra)?.label} ·{' '}
            <span className="tabular-nums">{selectedPeople}</span> people
          </p>
          {kitStatus?.isPlaceholder && (
            <p className="text-xs text-[#b8a98a]">
              This world uses a placeholder look for now.
            </p>
          )}
          <div className="mx-auto h-px w-12 bg-[#d9a441]/60" />
        </div>
      </section>
    );
  }

  return (
    <section className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Scrollable setup choices */}
      <div className="flex-1 overflow-y-auto px-5 pt-6 pb-4 space-y-5">
        <header className="space-y-1">
          <h1
            className="font-genesis-serif text-3xl font-bold tracking-wide text-[#d9a441]"
            style={{ textWrap: 'balance' }}
          >
            Set up your world
          </h1>
          <p className="text-sm text-[#b8a98a]">
            Choose a land, an era, and the first lives of your town.
          </p>
        </header>

        {/* Country selection */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="country-search"
              className="text-xs font-semibold tracking-wider text-[#f3e5c0]"
            >
              COUNTRY
            </label>
            {selectedCountry && (
              <span className="text-xs font-medium text-[#d9a441]">
                {selectedCountry}
              </span>
            )}
          </div>

          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b8a98a]"
            />
            <input
              id="country-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any country..."
              autoComplete="off"
              className="min-h-[44px] w-full rounded-lg border border-[#d9a441]/35 bg-[#1a1a26] pl-10 pr-10 py-2 text-base text-[#f3e5c0] placeholder:text-[#b8a98a]/70 focus:border-[#d9a441] focus:outline-none"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                aria-label="Clear country search"
                onClick={() => setSearchQuery('')}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#b8a98a] hover:text-[#f3e5c0] cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Live search results */}
          {searchQuery.trim().length > 0 && (
            <div className="genesis-panel rounded-lg overflow-hidden divide-y divide-[#d9a441]/15">
              {searchMatches.length === 0 ? (
                <p className="px-4 py-3 text-sm text-[#b8a98a]">
                  No matching country found.
                </p>
              ) : (
                searchMatches.map((countryName) => {
                  const active = selectedCountry === countryName;
                  return (
                    <button
                      key={countryName}
                      type="button"
                      onClick={() => handleSelectCountry(countryName)}
                      className={`min-h-[44px] w-full px-4 py-2 text-left text-sm flex items-center justify-between transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#d9a441]/20 text-[#d9a441] font-semibold'
                          : 'text-[#f3e5c0] hover:bg-[#d9a441]/10'
                      }`}
                    >
                      <span>{countryName}</span>
                      {active && <span className="text-xs text-[#d9a441]">Selected</span>}
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Featured country chips */}
          <div className="flex flex-wrap gap-2">
            {FEATURED_COUNTRIES.map((countryName) => {
              const active = selectedCountry === countryName;
              return (
                <button
                  key={countryName}
                  type="button"
                  onClick={() => handleSelectCountry(countryName)}
                  className={`min-h-[44px] rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#f3e5c0] bg-[#d9a441] text-[#0d0d14] font-semibold'
                      : 'border-[#d9a441]/30 bg-[#1a1a26] text-[#f3e5c0] hover:border-[#d9a441]/70'
                  }`}
                >
                  {countryName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Era selection (2x2 grid) */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold tracking-wider text-[#f3e5c0]">
            ERA
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {ERA_OPTIONS.map((era) => {
              const active = selectedEra === era.id;
              return (
                <button
                  key={era.id}
                  type="button"
                  onClick={() => setSelectedEra(era.id)}
                  className={`min-h-[68px] rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer flex flex-col justify-center ${
                    active
                      ? 'border-[#f3e5c0] bg-[#d9a441] text-[#0d0d14]'
                      : 'border-[#d9a441]/30 bg-[#1a1a26] text-[#f3e5c0] hover:border-[#d9a441]/70'
                  }`}
                >
                  <span className="font-genesis-serif text-sm font-bold leading-snug">
                    {era.label}
                  </span>
                  <span
                    className={`mt-0.5 text-xs ${
                      active ? 'text-[#0d0d14]/85 font-medium' : 'text-[#b8a98a]'
                    }`}
                  >
                    {era.span}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Starting people selection (3 cards) */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold tracking-wider text-[#f3e5c0]">
            STARTING PEOPLE
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {PEOPLE_OPTIONS.map((count) => {
              const active = selectedPeople === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setSelectedPeople(count)}
                  className={`min-h-[56px] rounded-lg border px-3 py-2 text-center transition-colors cursor-pointer flex flex-col items-center justify-center ${
                    active
                      ? 'border-[#f3e5c0] bg-[#d9a441] text-[#0d0d14]'
                      : 'border-[#d9a441]/30 bg-[#1a1a26] text-[#f3e5c0] hover:border-[#d9a441]/70'
                  }`}
                >
                  <span className="font-genesis-serif text-lg font-bold tabular-nums leading-none">
                    {count}
                  </span>
                  <span
                    className={`mt-1 text-xs ${
                      active ? 'text-[#0d0d14]/85 font-medium' : 'text-[#b8a98a]'
                    }`}
                  >
                    people
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Fixed bottom thumb-zone action */}
      <footer className="shrink-0 border-t border-[#d9a441]/20 bg-[#0d0d14]/95 px-5 pt-3 pb-6 space-y-2">
        {kitStatus?.isPlaceholder && (
          <p className="text-center text-xs text-[#b8a98a]">
            This world uses a placeholder look for now.
          </p>
        )}
        <button
          type="button"
          disabled={!canBegin}
          onClick={handleBegin}
          className={`min-h-[48px] w-full rounded-lg px-6 py-3 text-[15px] font-semibold tracking-wide transition-all ${
            canBegin
              ? 'genesis-btn-gold cursor-pointer'
              : 'bg-[#2a2a38] text-[#b8a98a]/60 border border-[#b8a98a]/20 cursor-not-allowed'
          }`}
        >
          Begin Genesis
        </button>
      </footer>
    </section>
  );
}
