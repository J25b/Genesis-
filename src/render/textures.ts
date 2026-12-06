// Procedural cel-shading gradient map and painterly canvas textures for Three.js materials.
import * as THREE from 'three';

export function createCelGradientMap(): THREE.DataTexture {
  // 3-step painterly cel shading ramp: deep shadow, midtone, bright highlight
  const colors = new Uint8Array([88, 178, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTexture(baseHex: string, wet: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle stone/dirt grain & border trim
  ctx.fillStyle = wet ? 'rgba(10, 14, 28, 0.35)' : 'rgba(13, 13, 20, 0.14)';
  for (let i = 0; i < 24; i++) {
    const x = (i * 29) % 58;
    const y = (i * 19) % 58;
    ctx.fillRect(x, y, 5, 4);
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
