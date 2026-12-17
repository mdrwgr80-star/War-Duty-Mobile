import * as THREE from 'three';
import type { WeaponSkinDef } from './types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class TextureLibrary {
  private cache = new Map<string, THREE.Texture>();
  private maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  }

  private finalize(
    canvas: HTMLCanvasElement,
    key: string,
    opts?: { repeat?: [number, number]; srgb?: boolean; clamp?: boolean },
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    if (opts?.clamp) {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    } else {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    if (opts?.repeat) {
      tex.repeat.set(opts.repeat[0], opts.repeat[1]);
    }
    tex.needsUpdate = true;
    this.cache.set(key, tex);
    return tex;
  }

  private makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    return [c, ctx];
  }

  public getContactShadow(): THREE.CanvasTexture {
    const key = 'contact_shadow';
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.68)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return this.finalize(c, key, { clamp: true });
  }

  public getMuzzleFlash(): THREE.CanvasTexture {
    const key = 'muzzle_flash';
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 58);
    g.addColorStop(0, 'rgba(255,252,230,1)');
    g.addColorStop(0.25, 'rgba(255,205,95,0.92)');
    g.addColorStop(0.55, 'rgba(255,120,30,0.4)');
    g.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    ctx.save();
    ctx.translate(64, 64);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(0, -60);
      ctx.lineTo(6, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,228,145,0.85)';
      ctx.fill();
    }
    ctx.restore();
    return this.finalize(c, key, { clamp: true });
  }

  public getSkyDome(topHex: string, midHex: string, horizonHex: string, sunColor?: string): THREE.CanvasTexture {
    const key = `sky_${topHex}_${midHex}_${horizonHex}_${sunColor ?? ''}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(512, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, topHex);
    g.addColorStop(0.45, midHex);
    g.addColorStop(0.68, horizonHex);
    g.addColorStop(1, horizonHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    if (sunColor) {
      const sg = ctx.createRadialGradient(256, 138, 4, 256, 138, 115);
      sg.addColorStop(0, 'rgba(255,250,232,0.92)');
      sg.addColorStop(0.22, sunColor);
      sg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 512, 256);
    }

    // Subtle wispy clouds
    const rand = seededRand(42);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let i = 0; i < 28; i++) {
      const x = rand() * 512;
      const y = 38 + rand() * 78;
      const rw = 28 + rand() * 72;
      const rh = 4 + rand() * 10;
      ctx.beginPath();
      ctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.finalize(c, key, { clamp: true });
  }

  public getConcrete(baseHex: string, repeatX = 1, repeatY = 1, seamGrid = true): THREE.CanvasTexture {
    const key = `concrete_${baseHex}_${repeatX}_${repeatY}_${seamGrid}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(256, 256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(baseHex.split('').reduce((a, b) => a + b.charCodeAt(0), 0));

    for (let i = 0; i < 2600; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const s = 1 + rand() * 3;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, s, s);
    }

    if (seamGrid) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 126, 126);
      ctx.strokeRect(129, 1, 126, 126);
      ctx.strokeRect(1, 129, 126, 126);
      ctx.strokeRect(129, 129, 126, 126);
    }
    return this.finalize(c, key, { repeat: [repeatX, repeatY] });
  }

  public getTerrain(baseHex: string, altHex: string, repeat = 24): THREE.CanvasTexture {
    const key = `terrain_${baseHex}_${altHex}_${repeat}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(256, 256);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(109);

    ctx.fillStyle = altHex;
    ctx.globalAlpha = 0.24;
    for (let i = 0; i < 70; i++) {
      ctx.beginPath();
      ctx.ellipse(rand() * 256, rand() * 256, 8 + rand() * 28, 6 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
    }
    return this.finalize(c, key, { repeat: [repeat, repeat] });
  }

  public getAsphalt(repeatX = 2, repeatY = 12, dashedCenter = true): THREE.CanvasTexture {
    const key = `asphalt_${repeatX}_${repeatY}_${dashedCenter}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(256, 256);
    ctx.fillStyle = '#31353a';
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(77);
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    // Edge curb lines
    ctx.fillStyle = 'rgba(235,235,230,0.45)';
    ctx.fillRect(10, 0, 5, 256);
    ctx.fillRect(241, 0, 5, 256);
    if (dashedCenter) {
      ctx.fillStyle = 'rgba(230,185,78,0.68)';
      ctx.fillRect(124, 18, 8, 92);
      ctx.fillRect(124, 146, 8, 92);
    }
    return this.finalize(c, key, { repeat: [repeatX, repeatY] });
  }

  public getCorrugated(baseHex: string): THREE.CanvasTexture {
    const key = `corrugated_${baseHex}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(256, 128);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, 0, 4, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x + 4, 0, 3, 128);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 122);
    return this.finalize(c, key);
  }

  public getCrate(): THREE.CanvasTexture {
    const key = 'crate_wood';
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(128, 128);
    ctx.fillStyle = '#7c6548';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#6b553b';
    for (let y = 0; y < 128; y += 22) {
      ctx.fillRect(0, y, 128, 2);
    }
    ctx.strokeStyle = '#53412c';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(118, 118);
    ctx.stroke();
    return this.finalize(c, key);
  }

  public getBuildingFacade(wallHex: string, glassHex: string, repeatX = 2, repeatY = 3): THREE.CanvasTexture {
    const key = `facade_${wallHex}_${glassHex}_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(256, 256);
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 256, 256);

    const cols = 4;
    const rows = 4;
    const padX = 10;
    const padY = 12;
    const cw = 256 / cols;
    const ch = 256 / rows;

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + padX;
        const y = r * ch + padY;
        const w = cw - padX * 2;
        const h = ch - padY * 2;
        ctx.fillStyle = '#1b2026';
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, glassHex);
        g.addColorStop(1, '#1d2b38');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + 2, y + 2, w * 0.35, h - 4);
      }
    }
    return this.finalize(c, key, { repeat: [repeatX, repeatY] });
  }

  public getTurntableTop(): THREE.CanvasTexture {
    const key = 'turntable_top';
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(512, 512);
    ctx.fillStyle = '#252a30';
    ctx.fillRect(0, 0, 512, 512);
    const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
    g.addColorStop(0, '#323840');
    g.addColorStop(0.72, '#22272d');
    g.addColorStop(1, '#171b1f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 2;
    [80, 145, 212].forEach((r) => {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Tactical hazard / amber arc ticks
    ctx.save();
    ctx.translate(256, 256);
    for (let i = 0; i < 36; i++) {
      ctx.rotate((Math.PI * 2) / 36);
      ctx.fillStyle = i % 9 === 0 ? 'rgba(240,168,48,0.82)' : 'rgba(255,255,255,0.14)';
      ctx.fillRect(-1.5, -228, 3, i % 9 === 0 ? 18 : 8);
    }
    ctx.restore();

    return this.finalize(c, key, { clamp: true });
  }

  public getTargetFace(): THREE.CanvasTexture {
    const key = 'range_target';
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(128, 256);
    ctx.fillStyle = '#e3dfd5';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#25292e';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 122, 250);

    // Silhouette torso & head
    ctx.fillStyle = '#23282f';
    ctx.beginPath();
    ctx.arc(64, 52, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(24, 82, 80, 142);

    // Bullseye rings
    ctx.strokeStyle = '#f0a830';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 140, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#dc3545';
    ctx.beginPath();
    ctx.arc(64, 140, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 52, 8, 0, Math.PI * 2);
    ctx.fill();

    return this.finalize(c, key, { clamp: true });
  }

  public getWeaponSkinTexture(skin: WeaponSkinDef): THREE.CanvasTexture | null {
    if (skin.pattern === 'solid') return null;
    const key = `wskin_${skin.id}`;
    if (this.cache.has(key)) return this.cache.get(key) as THREE.CanvasTexture;
    const [c, ctx] = this.makeCanvas(256, 256);
    ctx.fillStyle = skin.primaryHex;
    ctx.fillRect(0, 0, 256, 256);

    if (skin.pattern === 'camo') {
      const rand = seededRand(skin.id.split('').reduce((a, b) => a + b.charCodeAt(0) * 13, 0));
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 2 === 0 ? skin.secondaryHex : skin.accentHex;
        ctx.beginPath();
        const cx = rand() * 256;
        const cy = rand() * 256;
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + rand() * 0.5;
          const rad = 14 + rand() * 34;
          ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else if (skin.pattern === 'carbon') {
      const step = 8;
      for (let y = 0; y < 256; y += step) {
        for (let x = 0; x < 256; x += step) {
          const alt = ((x + y) / step) % 2 === 0;
          ctx.fillStyle = alt ? '#2a3038' : '#121519';
          ctx.fillRect(x, y, step, step);
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(x, y, step / 2, step / 2);
        }
      }
      ctx.strokeStyle = skin.accentHex;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 128);
      ctx.lineTo(256, 128);
      ctx.stroke();
    } else if (skin.pattern === 'brushed') {
      const rand = seededRand(99);
      for (let y = 0; y < 256; y += 2) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(0, y, 256, 1);
      }
      ctx.fillStyle = skin.secondaryHex;
      ctx.fillRect(0, 110, 256, 16);
    }

    return this.finalize(c, key, { repeat: [1.5, 1.5] });
  }

  public dispose(): void {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }
}
