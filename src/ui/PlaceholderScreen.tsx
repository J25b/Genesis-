// Shared Phase 1 placeholder screen with gold serif title, one-line copy, and thumb-reach Next button.
interface PlaceholderScreenProps {
  title: string;
  subtitle: string;
  buttonLabel?: string;
  onNext: () => void;
}

export function PlaceholderScreen({
  title,
  subtitle,
  buttonLabel = 'Next',
  onNext,
}: PlaceholderScreenProps) {
  return (
    <section className="flex-1 flex flex-col justify-between px-6 py-8">
      <div className="flex-1 flex items-center justify-center">
        <div className="genesis-panel w-full rounded-xl px-6 py-8 text-center">
          <h1
            className="font-genesis-serif text-4xl font-bold tracking-wide text-[#d9a441]"
            style={{ textWrap: 'balance' }}
          >
            {title}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#b8a98a]">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="pt-4 pb-2">
        <button
          type="button"
          onClick={onNext}
          className="genesis-btn-gold w-full rounded-lg px-6 py-3 cursor-pointer"
        >
          {buttonLabel}
        </button>
      </div>
    </section>
  );
}
