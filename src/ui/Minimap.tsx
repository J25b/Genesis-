// Compact top-left town minimap allowing tap-to-pan navigation across the 24x24 grid.
import { useEffect, useRef } from 'react';
import type { ContentKit } from '../content/kits';
import { GRID_SIZE, type SimState } from '../sim';

interface MinimapProps {
  sim: SimState;
  kit: ContentKit;
  cameraX: number;
  cameraZ: number;
  onJumpTo: (x: number, z: number) => void;
}

export function Minimap({ sim, kit, cameraX, cameraZ, onJumpTo }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 76;
    const cell = size / GRID_SIZE;
    ctx.clearRect(0, 0, size, size);

    for (const tile of sim.tiles) {
      if (tile.terrain === 'river') ctx.fillStyle = kit.palette.water;
      else if (tile.terrain === 'hill') ctx.fillStyle = kit.palette.hill;
      else if (tile.road) ctx.fillStyle = kit.palette.road;
      else if (tile.building) ctx.fillStyle = '#d9a441';
      else if (tile.zone === 'homes') ctx.fillStyle = '#3ab86b';
      else if (tile.zone === 'work') ctx.fillStyle = '#e0962b';
      else if (tile.zone === 'civic') ctx.fillStyle = '#3b82d6';
      else ctx.fillStyle = kit.palette.ground;

      ctx.fillRect(tile.x * cell, tile.z * cell, Math.ceil(cell), Math.ceil(cell));
    }

    // Active citizens as tiny bright cream specks
    ctx.fillStyle = '#f3e5c0';
    for (const p of sim.people) {
      if (!p.alive) continue;
      ctx.fillRect(p.pos.x * cell - 1, p.pos.z * cell - 1, 2, 2);
    }

    // Camera viewport box
    const cx = (cameraX / GRID_SIZE) * size;
    const cz = (cameraZ / GRID_SIZE) * size;
    ctx.strokeStyle = '#f3e5c0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 10, cz - 10, 20, 20);
  }, [sim, kit, cameraX, cameraZ, sim.year, sim.day, sim.people.length]);

  const handlePointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const gx = ((clientX - rect.left) / rect.width) * GRID_SIZE;
    const gz = ((clientY - rect.top) / rect.height) * GRID_SIZE;
    onJumpTo(gx, gz);
  };

  return (
    <button
      type="button"
      aria-label="Town minimap, tap to move camera"
      onClick={(e) => handlePointer(e.clientX, e.clientY)}
      className="rounded-lg border border-[#d9a441]/50 bg-[#0d0d14]/90 p-1 shadow-lg cursor-pointer"
    >
      <canvas ref={canvasRef} width={76} height={76} className="block rounded" />
    </button>
  );
}
