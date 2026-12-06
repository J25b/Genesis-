// Procedural cel-shading gradient map and painterly canvas textures for ground, water, roads, walls, and awnings.
import * as THREE from 'three';

export function createCelGradientMap(): THREE.DataTexture {
  // 3-step painterly cel shading ramp: deep shadow, midtone, bright highlight
  const colors = new Uint8Array([95, 185, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle painterly earth grain & stone flecks (multiplied by per-instance color)
  for (let i = 0; i < 65; i++) {
    const x = (i * 47 + 11) % 120;
    const y = (i * 73 + 23) % 120;
    const w = 6 + (i % 4) * 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,248,225,0.06)';
    ctx.fillRect(x, y, w, 3);
  }
  ctx.strokeStyle = 'rgba(13, 13, 20, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaterTexture(waterHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = waterHex;
  ctx.fillRect(0, 0, 128, 128);

  // Flowing river wave ribbons
  ctx.strokeStyle = 'rgba(243, 229, 192, 0.22)';
  ctx.lineWidth = 2.5;
  for (let y = 14; y < 128; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(36, y - 6, 88, y + 6, 128, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(13, 20, 42, 0.25)';
  ctx.lineWidth = 3;
  for (let y = 26; y < 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(44, y + 5, 84, y - 5, 128, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);

  // Mud-brick / stone horizontal courses
  ctx.strokeStyle = 'rgba(13, 13, 20, 0.1)';
  ctx.lineWidth = 1.5;
  for (let y = 12; y < 64; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y);
    ctx.stroke();
    const offset = (y / 16) % 2 === 0 ? 16 : 32;
    ctx.beginPath();
    ctx.moveTo(offset, y);
    ctx.lineTo(offset, y + 16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture(baseHex: string, wet: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  // Cobble / packed earth stones
  ctx.fillStyle = wet ? 'rgba(10, 14, 28, 0.35)' : 'rgba(13, 13, 20, 0.16)';
  for (let i = 0; i < 24; i++) {
    const x = (i * 29 + 4) % 56;
    const y = (i * 19 + 4) % 56;
    ctx.fillRect(x, y, 6, 4);
  }
  ctx.fillStyle = wet ? 'rgba(180, 210, 245, 0.18)' : 'rgba(243, 229, 192, 0.08)';
  for (let i = 0; i < 10; i++) {
    ctx.fillRect((i * 37) % 52, (i * 41) % 52, 5, 2);
  }

  ctx.strokeStyle = 'rgba(13, 13, 20, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 61, 61);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAwningTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const stripeW = 8;
  for (let x = 0; x < 64; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? primaryHex : accentHex;
    ctx.fillRect(x, 0, stripeW, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
