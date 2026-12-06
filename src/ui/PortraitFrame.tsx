// Centered 9:16 portrait game frame that preserves portrait layout across desktop and tilted phones.
import type { ReactNode } from 'react';

export function PortraitFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh w-full bg-[#0d0d14] flex items-center justify-center overflow-hidden">
      <main className="genesis-portrait-frame relative flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}
