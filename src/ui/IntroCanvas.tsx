// Animated HTML5 canvas drawing the six cinematic intro scenes in indigo, ink, crimson, and gold.
import { useEffect, useRef } from 'react';

interface IntroCanvasProps {
  sceneIndex: number; // 0..4 for animated scenes, 5 for title card
  sceneProgress: number; // 0..1 within current scene
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface Ember {
  xOffset: number;
  speed: number;
  phase: number;
  size: number;
}

const STARS: Star[] = Array.from({ length: 65 }, (_, i) => ({
  x: ((i * 73 + 19) % 100) / 100,
  y: ((i * 41 + 7) % 62) / 100,
  r: (i % 3 === 0 ? 1.5 : 0.9),
  phase: i * 0.9,
  speed: 0.7 + (i % 5) * 0.25,
}));

const EMBERS: Ember[] = Array.from({ length: 24 }, (_, i) => ({
  xOffset: (((i * 37) % 100) - 50) / 50,
  speed: 0.35 + (i % 4) * 0.14,
  phase: (i * 0.31) % 1,
  size: 1.3 + (i % 3) * 0.8,
}));

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, alpha: number) {
  if (alpha <= 0.01) return;
  for (const s of STARS) {
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    ctx.fillStyle = `rgba(243, 229, 192, ${alpha * twinkle * 0.65})`;
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPersonSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fireX: number,
  fireY: number,
  rimAlpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Dark silhouette body + head
  ctx.fillStyle = '#09090f';
  ctx.beginPath();
  ctx.arc(0, -18, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-4.5, -13);
  ctx.lineTo(4.5, -13);
  ctx.lineTo(6.5, 0);
  ctx.closePath();
  ctx.fill();

  // Warm gold/crimson rim toward fire
  const dir = fireX >= x ? 1 : -1;
  ctx.strokeStyle = `rgba(217, 164, 65, ${rimAlpha})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -18, 4.2, dir > 0 ? -Math.PI * 0.4 : Math.PI * 0.6, dir > 0 ? Math.PI * 0.4 : Math.PI * 1.4);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(dir * 4.5, -12.5);
  ctx.lineTo(dir * 6, -0.5);
  ctx.stroke();
  ctx.restore();
  void fireY;
}

function drawAerialTown(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  zoom: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w * 0.5, h * 0.56);
  ctx.scale(zoom, zoom);

  // Winding river ribbon
  ctx.strokeStyle = 'rgba(30, 48, 92, 0.85)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-220, -130);
  ctx.bezierCurveTo(-80, -40, 70, 30, 220, 150);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(217, 164, 65, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-210, -125);
  ctx.bezierCurveTo(-80, -37, 70, 33, 210, 152);
  ctx.stroke();

  // Roads cross-grid (isometric angle)
  ctx.strokeStyle = 'rgba(42, 38, 56, 0.9)';
  ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-160, i * 44 - 55);
    ctx.lineTo(160, i * 44 + 75);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i * 55 - 80, -130);
    ctx.lineTo(i * 55 + 80, 130);
    ctx.stroke();
  }

  // Isometric building blocks with glowing windows and lanterns
  const buildings = [
    { x: -75, y: -45, bw: 26, bh: 18, lit: true },
    { x: -30, y: -58, bw: 30, bh: 22, lit: true },
    { x: 24, y: -40, bw: 22, bh: 16, lit: false },
    { x: -92, y: 12, bw: 24, bh: 18, lit: true },
    { x: -40, y: 6, bw: 34, bh: 24, lit: true },
    { x: 18, y: 18, bw: 28, bh: 20, lit: true },
    { x: 68, y: -6, bw: 22, bh: 16, lit: true },
    { x: -58, y: 64, bw: 26, bh: 18, lit: false },
    { x: -4, y: 68, bw: 32, bh: 22, lit: true },
    { x: 52, y: 54, bw: 26, bh: 20, lit: true },
  ];

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.1 + i * 1.3);

    // Shadow
    ctx.fillStyle = 'rgba(5, 5, 10, 0.7)';
    ctx.fillRect(b.x - b.bw * 0.5 + 4, b.y - b.bh * 0.5 + 5, b.bw, b.bh);

    // Roof + dark outline
    ctx.fillStyle = '#1d1f33';
    ctx.strokeStyle = '#07070c';
    ctx.lineWidth = 2;
    ctx.fillRect(b.x - b.bw * 0.5, b.y - b.bh * 0.5, b.bw, b.bh);
    ctx.strokeRect(b.x - b.bw * 0.5, b.y - b.bh * 0.5, b.bw, b.bh);

    // Warm lantern glow
    if (b.lit) {
      const grad = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 26);
      grad.addColorStop(0, `rgba(217, 164, 65, ${0.42 * pulse})`);
      grad.addColorStop(1, 'rgba(217, 164, 65, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(243, 200, 105, ${0.9 * pulse})`;
      ctx.fillRect(b.x - 4, b.y + b.bh * 0.5 - 5, 3.5, 3.5);
      ctx.fillRect(b.x + 3, b.y + b.bh * 0.5 - 5, 3.5, 3.5);
    }
  }

  // Scattered street lanterns
  const lanterns = [
    { x: -12, y: -14 },
    { x: 42, y: 28 },
    { x: -64, y: 36 },
    { x: 10, y: 46 },
  ];
  for (let i = 0; i < lanterns.length; i++) {
    const l = lanterns[i];
    const flicker = 0.8 + 0.2 * Math.sin(t * 4.2 + i * 2);
    const g = ctx.createRadialGradient(l.x, l.y, 0.5, l.x, l.y, 16);
    g.addColorStop(0, `rgba(243, 185, 75, ${0.85 * flicker})`);
    g.addColorStop(1, 'rgba(179, 32, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function IntroCanvas({ sceneIndex, sceneProgress }: IntroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ sceneIndex, sceneProgress });
  stateRef.current = { sceneIndex, sceneProgress };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (now: number) => {
      const t = (now - startTime) / 1000;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const { sceneIndex: idx, sceneProgress: p } = stateRef.current;

      // Base ink backdrop
      ctx.fillStyle = '#0d0d14';
      ctx.fillRect(0, 0, w, h);

      // Scene 1: Stars + emerging dark land horizon
      if (idx === 0) {
        drawStars(ctx, w, h, t, Math.min(1, p * 2.2));
        const horizonRise = Math.max(0, (p - 0.28) / 0.72);
        const yBase = h * (0.86 - horizonRise * 0.14);

        const skyGlow = ctx.createLinearGradient(0, yBase - 120, 0, h);
        skyGlow.addColorStop(0, 'rgba(21, 26, 58, 0)');
        skyGlow.addColorStop(0.55, `rgba(21, 26, 58, ${0.65 * horizonRise})`);
        skyGlow.addColorStop(1, '#09090f');
        ctx.fillStyle = skyGlow;
        ctx.fillRect(0, yBase - 120, w, h - (yBase - 120));

        ctx.fillStyle = `rgba(11, 12, 22, ${Math.min(1, horizonRise * 1.2)})`;
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, yBase + 16);
        ctx.quadraticCurveTo(w * 0.28, yBase - 18, w * 0.55, yBase + 6);
        ctx.quadraticCurveTo(w * 0.82, yBase + 22, w, yBase - 8);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }

      // Scene 2: Water + light spreading + pulsing spark of life
      if (idx === 1) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#0d0d14');
        bgGrad.addColorStop(0.58, '#151a3a');
        bgGrad.addColorStop(1, '#0b1020');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        drawStars(ctx, w, h, t, 0.7);

        const horizonY = h * 0.62;
        const spread = Math.min(1, p * 1.35);

        // Water sheen below horizon
        const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
        waterGrad.addColorStop(0, `rgba(38, 60, 110, ${0.45 * spread})`);
        waterGrad.addColorStop(0.4, `rgba(21, 26, 58, ${0.8 * spread})`);
        waterGrad.addColorStop(1, '#090a12');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, horizonY, w, h - horizonY);

        // Gentle water ripples
        ctx.strokeStyle = `rgba(217, 164, 65, ${0.22 * spread})`;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) {
          const ry = horizonY + 18 + i * 26;
          const rw = (35 + i * 24) * spread + Math.sin(t * 1.5 + i) * 8;
          ctx.beginPath();
          ctx.moveTo(w * 0.5 - rw, ry);
          ctx.lineTo(w * 0.5 + rw, ry);
          ctx.stroke();
        }

        // First spark of life pulsing
        const sparkAlpha = Math.max(0, (p - 0.18) / 0.82);
        const pulse = 1 + 0.18 * Math.sin(t * 4.5);
        const sparkGrad = ctx.createRadialGradient(
          w * 0.5,
          horizonY - 8,
          1,
          w * 0.5,
          horizonY - 8,
          90 * sparkAlpha * pulse
        );
        sparkGrad.addColorStop(0, `rgba(243, 229, 192, ${0.95 * sparkAlpha})`);
        sparkGrad.addColorStop(0.25, `rgba(217, 164, 65, ${0.75 * sparkAlpha})`);
        sparkGrad.addColorStop(0.55, `rgba(179, 32, 42, ${0.35 * sparkAlpha})`);
        sparkGrad.addColorStop(1, 'rgba(179, 32, 42, 0)');
        ctx.fillStyle = sparkGrad;
        ctx.beginPath();
        ctx.arc(w * 0.5, horizonY - 8, 90 * sparkAlpha * pulse + 1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Scene 3: Tiny human silhouettes gathered around a fire at dusk
      if (idx === 2) {
        const dusk = ctx.createLinearGradient(0, 0, 0, h);
        dusk.addColorStop(0, '#0d0d14');
        dusk.addColorStop(0.45, '#151a3a');
        dusk.addColorStop(0.75, '#3b1926');
        dusk.addColorStop(1, '#0b0a10');
        ctx.fillStyle = dusk;
        ctx.fillRect(0, 0, w, h);
        drawStars(ctx, w, h, t, 0.55);

        const groundY = h * 0.72;
        ctx.fillStyle = '#09090f';
        ctx.fillRect(0, groundY, w, h - groundY);

        const fireX = w * 0.5;
        const fireY = groundY + 4;
        const flicker = 0.88 + 0.12 * Math.sin(t * 7.2) + 0.08 * Math.cos(t * 11.4);

        const fireGlow = ctx.createRadialGradient(fireX, fireY - 8, 2, fireX, fireY - 8, 130 * flicker);
        fireGlow.addColorStop(0, 'rgba(243, 229, 192, 0.92)');
        fireGlow.addColorStop(0.2, 'rgba(217, 164, 65, 0.65)');
        fireGlow.addColorStop(0.5, 'rgba(179, 32, 42, 0.28)');
        fireGlow.addColorStop(1, 'rgba(179, 32, 42, 0)');
        ctx.fillStyle = fireGlow;
        ctx.beginPath();
        ctx.arc(fireX, fireY - 8, 130 * flicker, 0, Math.PI * 2);
        ctx.fill();

        // Flame core
        ctx.fillStyle = '#f3e5c0';
        ctx.beginPath();
        ctx.moveTo(fireX - 7, fireY);
        ctx.quadraticCurveTo(fireX - 2, fireY - 22 * flicker, fireX, fireY - 26 * flicker);
        ctx.quadraticCurveTo(fireX + 5, fireY - 18 * flicker, fireX + 7, fireY);
        ctx.closePath();
        ctx.fill();

        // Rising embers
        for (const e of EMBERS) {
          const life = (t * e.speed + e.phase) % 1;
          const ex = fireX + e.xOffset * 34 + Math.sin(t * 3 + e.phase * 10) * 6;
          const ey = fireY - 14 - life * 130;
          ctx.fillStyle = `rgba(217, 164, 65, ${(1 - life) * 0.75})`;
          ctx.beginPath();
          ctx.arc(ex, ey, e.size * (1 - life * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }

        // Gathered human silhouettes
        const fadeIn = Math.min(1, p * 2.4);
        const figures = [
          { dx: -68, s: 1.05 },
          { dx: -44, s: 0.95 },
          { dx: -24, s: 0.72 },
          { dx: 26, s: 0.96 },
          { dx: 48, s: 1.08 },
          { dx: 72, s: 0.88 },
        ];
        for (const f of figures) {
          drawPersonSilhouette(ctx, fireX + f.dx, groundY + 6, f.s, fireX, fireY, 0.65 * fadeIn);
        }
      }

      // Scene 4: Silhouette montage (huts -> market + lanterns -> town skyline)
      if (idx === 3) {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0d0d14');
        bg.addColorStop(0.5, '#151a3a');
        bg.addColorStop(0.8, '#2b1623');
        bg.addColorStop(1, '#09090f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        drawStars(ctx, w, h, t, 0.5);

        const baseY = h * 0.72;
        ctx.fillStyle = '#09090f';
        ctx.fillRect(0, baseY, w, h - baseY);

        // Stage weights
        const hutsAlpha = Math.max(0, 1 - Math.max(0, (p - 0.35) / 0.25));
        const marketAlpha = Math.sin(Math.min(1, Math.max(0, (p - 0.22) / 0.55)) * Math.PI);
        const skylineAlpha = Math.min(1, Math.max(0, (p - 0.52) / 0.32));

        // 1. Huts
        if (hutsAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = hutsAlpha;
          ctx.fillStyle = '#09090f';
          ctx.strokeStyle = 'rgba(217, 164, 65, 0.4)';
          ctx.lineWidth = 1.5;
          const huts = [w * 0.24, w * 0.5, w * 0.74];
          huts.forEach((hx, i) => {
            const hw = 44 + (i % 2) * 10;
            const hh = 28 + (i % 2) * 6;
            ctx.fillRect(hx - hw * 0.5, baseY - hh, hw, hh);
            ctx.beginPath();
            ctx.moveTo(hx - hw * 0.6, baseY - hh);
            ctx.lineTo(hx, baseY - hh - 24);
            ctx.lineTo(hx + hw * 0.6, baseY - hh);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Warm doorway
            ctx.fillStyle = 'rgba(217, 164, 65, 0.8)';
            ctx.fillRect(hx - 4, baseY - 14, 8, 14);
            ctx.fillStyle = '#09090f';
          });
          ctx.restore();
        }

        // 2. Market & hanging lanterns
        if (marketAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = marketAlpha;
          const stalls = [w * 0.26, w * 0.5, w * 0.74];
          stalls.forEach((sx, i) => {
            ctx.fillStyle = '#09090f';
            ctx.fillRect(sx - 28, baseY - 32, 56, 32);
            // Striped awning silhouette
            ctx.fillStyle = i % 2 === 0 ? '#781a24' : '#8a6423';
            ctx.beginPath();
            ctx.moveTo(sx - 34, baseY - 32);
            ctx.lineTo(sx + 34, baseY - 32);
            ctx.lineTo(sx + 30, baseY - 46);
            ctx.lineTo(sx - 30, baseY - 46);
            ctx.closePath();
            ctx.fill();

            // Swaying lantern
            const lx = sx + Math.sin(t * 2.2 + i) * 2.5;
            const ly = baseY - 22;
            const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24);
            lg.addColorStop(0, 'rgba(243, 229, 192, 0.95)');
            lg.addColorStop(0.35, 'rgba(217, 164, 65, 0.55)');
            lg.addColorStop(1, 'rgba(217, 164, 65, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, ly, 24, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }

        // 3. Town skyline
        if (skylineAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = skylineAlpha;
          const towers = [
            { x: 0.14, w: 34, h: 42 },
            { x: 0.27, w: 40, h: 66 },
            { x: 0.42, w: 46, h: 52 },
            { x: 0.56, w: 44, h: 84 },
            { x: 0.71, w: 38, h: 58 },
            { x: 0.85, w: 34, h: 40 },
          ];
          for (let i = 0; i < towers.length; i++) {
            const tw = towers[i];
            const bx = w * tw.x - tw.w * 0.5;
            const by = baseY - tw.h;
            ctx.fillStyle = '#09090f';
            ctx.strokeStyle = 'rgba(217, 164, 65, 0.35)';
            ctx.lineWidth = 1.2;
            ctx.fillRect(bx, by, tw.w, tw.h);
            ctx.strokeRect(bx, by, tw.w, tw.h);

            // Lit windows
            ctx.fillStyle = 'rgba(217, 164, 65, 0.85)';
            for (let row = 0; row < 3; row++) {
              if (by + 12 + row * 18 < baseY - 8) {
                ctx.fillRect(bx + 8, by + 10 + row * 18, 5, 7);
                ctx.fillRect(bx + tw.w - 13, by + 10 + row * 18, 5, 7);
              }
            }
          }
          ctx.restore();
        }
      }

      // Scene 5 & Scene 6 (Title card backdrop): Miniature town seen from above glowing at night
      if (idx >= 4) {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#090a12');
        bg.addColorStop(0.5, '#151a3a');
        bg.addColorStop(1, '#0d0d14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        drawStars(ctx, w, h, t, idx === 4 ? 0.45 : 0.3);

        // Slow pull back during Scene 5, settled distant view in Scene 6
        const zoom = idx === 4 ? 1.45 - p * 0.45 : 0.96;
        const townAlpha = idx === 4 ? Math.min(1, p * 2.2) : 0.42;
        drawAerialTown(ctx, w, h, t, zoom, townAlpha);

        // Floating embers in title card
        if (idx === 5) {
          for (const e of EMBERS) {
            const life = (t * e.speed * 0.5 + e.phase) % 1;
            const ex = w * (0.5 + e.xOffset * 0.42) + Math.sin(t + e.phase * 8) * 8;
            const ey = h * (0.95 - life * 0.85);
            ctx.fillStyle = `rgba(217, 164, 65, ${(1 - life) * 0.45})`;
            ctx.beginPath();
            ctx.arc(ex, ey, e.size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Soft dark vignette framing every scene
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.25, w * 0.5, h * 0.5, h * 0.72);
      vig.addColorStop(0, 'rgba(13, 13, 20, 0)');
      vig.addColorStop(1, 'rgba(7, 7, 12, 0.78)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full pointer-events-none"
    />
  );
}
