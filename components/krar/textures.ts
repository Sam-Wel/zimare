import * as THREE from "three";

// Procedural textures drawn on a canvas once, so the krar needs no image
// downloads.

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finish(canvas: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

// Oiled hardwood: grain runs along the texture's v axis, which is the
// length of the arms and yoke.
export function woodTexture(base: string, seed = 3): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  const rand = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);

  for (let i = 0; i < 170; i++) {
    const x0 = rand() * size;
    const amp = 1.5 + rand() * 7;
    const freq = 0.004 + rand() * 0.012;
    const phase = rand() * Math.PI * 2;
    const dark = rand() < 0.62;
    g.strokeStyle = dark
      ? `rgba(40, 18, 6, ${0.06 + rand() * 0.16})`
      : `rgba(255, 196, 130, ${0.04 + rand() * 0.09})`;
    g.lineWidth = 0.5 + rand() * 2.4;
    g.beginPath();
    for (let y = -8; y <= size + 8; y += 8) {
      const x = x0 + Math.sin(y * freq + phase) * amp + Math.sin(y * freq * 3.1) * amp * 0.25;
      if (y === -8) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // Pores
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(30, 12, 4, ${0.05 + rand() * 0.1})`;
    g.fillRect(rand() * size, rand() * size, 1, 2 + rand() * 4);
  }
  return finish(c);
}

// Stretched hide: warm tan, mottled, a little darker towards the rim.
export function skinTexture(seed = 11): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  const rand = rng(seed);
  g.fillStyle = "#cfa77f";
  g.fillRect(0, 0, size, size);

  for (let i = 0; i < 1100; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 46;
    const light = rand() < 0.45;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, light ? `rgba(240, 210, 170, ${0.05 + rand() * 0.07})` : `rgba(120, 70, 35, ${0.04 + rand() * 0.07})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Fibres
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI;
    const l = 3 + rand() * 12;
    g.strokeStyle = `rgba(95, 55, 25, ${0.04 + rand() * 0.07})`;
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // Rim shading
  const vignette = g.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.5);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(0.85, "rgba(70, 38, 15, 0.22)");
  vignette.addColorStop(1, "rgba(50, 26, 10, 0.5)");
  g.fillStyle = vignette;
  g.fillRect(0, 0, size, size);
  const tex = finish(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
