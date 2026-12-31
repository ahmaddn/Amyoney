/**
 * Membuat aset ikon aplikasi per preset tema dari lambang resmi Amyoney.
 * Sumber: assets/images/android-icon-foreground.png (lambang 1024px).
 * Output: assets/images/app-icons/
 *   - foreground-<preset>.png  (layer depan adaptive icon, latar transparan)
 *   - monochrome-<preset>.png  (layer themed icon Android 13+)
 *   - ios-<preset>.png         (ikon 1024px persegi penuh untuk iOS)
 *
 * Jalankan: node scripts/generate-theme-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, 'assets/images/android-icon-foreground.png');
const OUT_DIR = path.join(ROOT, 'assets/images/app-icons');

// Warna latar dan aksen tiap preset (sama dengan ikon preset di aplikasi).
const PRESETS = {
  forest: { bg: [23, 61, 50], accent: [201, 243, 106] },
  sapphire: { bg: [15, 40, 71], accent: [56, 189, 248] },
  obsidian: { bg: [18, 22, 26], accent: [245, 158, 11] },
  terracotta: { bg: [59, 34, 25], accent: [249, 115, 22] },
};

const BG = [18, 62, 45];
const WHITE = [255, 255, 255];
const LIME = [192, 249, 84];

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function fit(r, g, b, target) {
  const dr = target[0] - BG[0];
  const dg = target[1] - BG[1];
  const db = target[2] - BG[2];
  const denom = dr * dr + dg * dg + db * db;
  const a = clamp01(((r - BG[0]) * dr + (g - BG[1]) * dg + (b - BG[2]) * db) / denom);
  const er = r - (BG[0] + a * dr);
  const eg = g - (BG[1] + a * dg);
  const eb = b - (BG[2] + a * db);
  return { a, err: er * er + eg * eg + eb * eb };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const src = PNG.sync.read(fs.readFileSync(SOURCE));
  const { width: W, height: H } = src;

  // Ambil topeng (alpha) lambang: hanya area tengah agar sudut latar lama tidak ikut.
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;
  const maxR = Math.min(W, H) * 0.41;
  const mask = new Float32Array(W * H);
  const isAccent = new Uint8Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > maxR * maxR) continue;
      const i = (y * W + x) * 4;
      const r = src.data[i];
      const g = src.data[i + 1];
      const b = src.data[i + 2];
      const whiteFit = fit(r, g, b, WHITE);
      const limeFit = fit(r, g, b, LIME);
      const accent = limeFit.err < whiteFit.err;
      const best = accent ? limeFit : whiteFit;
      if (best.a < 0.08) continue;
      mask[y * W + x] = best.a;
      isAccent[y * W + x] = accent ? 1 : 0;
    }
  }

  for (const [name, preset] of Object.entries(PRESETS)) {
    // Foreground adaptive icon (transparan, aksen sesuai preset)
    const fg = new PNG({ width: W, height: H });
    const mono = new PNG({ width: W, height: H });
    const full = new PNG({ width: W, height: H });

    for (let p = 0; p < W * H; p++) {
      const a = mask[p];
      const i = p * 4;
      const color = isAccent[p] ? preset.accent : WHITE;

      fg.data[i] = color[0];
      fg.data[i + 1] = color[1];
      fg.data[i + 2] = color[2];
      fg.data[i + 3] = Math.round(a * 255);

      mono.data[i] = 255;
      mono.data[i + 1] = 255;
      mono.data[i + 2] = 255;
      mono.data[i + 3] = Math.round(a * 255);

      // Ikon penuh (iOS): latar preset solid + lambang
      full.data[i] = Math.round(preset.bg[0] * (1 - a) + color[0] * a);
      full.data[i + 1] = Math.round(preset.bg[1] * (1 - a) + color[1] * a);
      full.data[i + 2] = Math.round(preset.bg[2] * (1 - a) + color[2] * a);
      full.data[i + 3] = 255;
    }

    fs.writeFileSync(path.join(OUT_DIR, `foreground-${name}.png`), PNG.sync.write(fg));
    fs.writeFileSync(path.join(OUT_DIR, `monochrome-${name}.png`), PNG.sync.write(mono));
    fs.writeFileSync(path.join(OUT_DIR, `ios-${name}.png`), PNG.sync.write(full));
    console.log(`generated ${name}`);
  }
}

main();
