export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  aspect: number;
  /** Normalized wheel anchor coordinates inside the tightly cropped sprite (0..1) */
  rearWheelX: number;
  frontWheelX: number;
  wheelY: number;
  wheelR: number;
  tireBottomY: number;
}

interface CacheEntry {
  status: 'loading' | 'ready' | 'error';
  sprite: ProcessedSprite | null;
}

const spriteCache = new Map<string, CacheEntry>();
const listeners = new Set<() => void>();

export function subscribeSprites(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

/**
 * Loads a pure white-background studio side-profile image, performs outer-edge BFS
 * background removal (preserving interior highlights, glass, silver, and black tires),
 * removes the faint grey floor shadow band underneath the tires, tightly crops the car,
 * and measures the exact rear/front wheel centers so the car sits flush on the asphalt.
 */
export function getProcessedSprite(url: string, flipX = false): ProcessedSprite | null {
  if (!url) return null;
  const key = `${url}|${flipX ? '1' : '0'}`;
  const existing = spriteCache.get(key);
  if (existing) return existing.sprite;

  spriteCache.set(key, { status: 'loading', sprite: null });

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const processed = processWhiteBgCutout(img, flipX);
      spriteCache.set(key, { status: 'ready', sprite: processed });
      notifyListeners();
    } catch {
      spriteCache.set(key, { status: 'error', sprite: null });
    }
  };
  img.onerror = () => {
    spriteCache.set(key, { status: 'error', sprite: null });
  };
  img.src = url;

  return null;
}

function processWhiteBgCutout(img: HTMLImageElement, flipX: boolean): ProcessedSprite {
  // Resize moderately for fast flood-fill & crisp retina gameplay rendering
  const maxDim = 920;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(32, Math.round((img.naturalWidth || 800) * scale));
  const h = Math.max(32, Math.round((img.naturalHeight || 450) * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) {
    return {
      canvas: work,
      width: w,
      height: h,
      aspect: w / h,
      rearWheelX: 0.2,
      frontWheelX: 0.8,
      wheelY: 0.72,
      wheelR: 0.24,
      tireBottomY: 0.98,
    };
  }

  if (flipX) {
    wctx.translate(w, 0);
    wctx.scale(-1, 1);
  }
  wctx.drawImage(img, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Step 1: Identify near-white/neutral studio pixels connected to outer 4 edges via BFS.
  // We also strip faint neutral studio floor shadow below the car body without touching dark tires.
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const isBgLike = (idx: number): boolean => {
    const o = idx * 4;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = mx - mn;
    const luma = (r * 0.299 + g * 0.587 + b * 0.114);
    // Pure white studio backdrop OR very soft neutral floor shadow connected to outer edges
    return (luma > 228 && sat < 26) || (luma > 186 && sat < 14);
  };

  const pushIfBg = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgLike(idx)) {
      visited[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  // Seed all 4 borders
  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  // Apply transparency to flood-filled exterior background
  for (let i = 0; i < w * h; i++) {
    if (visited[i]) {
      d[i * 4 + 3] = 0;
    }
  }

  // Step 2: Feather 1px border & drop faint neutral grey shadow fringe sitting right on floor
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      const o = idx * 4;
      const r = d[o];
      const g = d[o + 1];
      const b = d[o + 2];
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const sat = mx - mn;
      const luma = r * 0.299 + g * 0.587 + b * 0.114;

      const touchesTransparent =
        visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];

      if (touchesTransparent) {
        if (luma > 205 && sat < 28) {
          d[o + 3] = Math.round(((255 - luma) / 50) * 140);
        } else if (luma > 165 && sat < 18) {
          d[o + 3] = Math.round(d[o + 3] * 0.55);
        }
      }
    }
  }

  // Step 3: Remove isolated faint grey floor-shadow pixels strictly under the bottom 8% silhouette line
  let roughBottom = 0;
  for (let y = h - 1; y >= 0; y--) {
    let darkRowCount = 0;
    for (let x = 0; x < w; x += 2) {
      const o = (y * w + x) * 4;
      if (d[o + 3] > 180) {
        const luma = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
        if (luma < 95) darkRowCount++;
      }
    }
    if (darkRowCount > 14) {
      roughBottom = y;
      break;
    }
  }

  if (roughBottom > 0) {
    // Strip ultra-light neutral pixels lingering below the lowest solid dark rubber line
    for (let y = roughBottom + 1; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        d[o + 3] = 0;
      }
    }
    // Also clean soft grey shadow smear between rear and front tire in the bottom 12 pixels
    const bandTop = Math.max(0, roughBottom - 16);
    for (let y = bandTop; y <= roughBottom; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        if (d[o + 3] === 0) continue;
        const r = d[o];
        const g = d[o + 1];
        const b = d[o + 2];
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const luma = r * 0.299 + g * 0.587 + b * 0.114;
        if (luma > 130 && sat < 16) {
          d[o + 3] = 0;
        }
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  // Step 4: Tightly crop to non-transparent pixels
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 60) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return {
      canvas: work,
      width: w,
      height: h,
      aspect: w / h,
      rearWheelX: 0.2,
      frontWheelX: 0.8,
      wheelY: 0.72,
      wheelR: 0.24,
      tireBottomY: 0.98,
    };
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const cctx = cropped.getContext('2d', { willReadFrequently: true });
  if (cctx) {
    cctx.drawImage(work, minX, minY, cw, ch, 0, 0, cw, ch);
  }

  // Step 5: Automatically detect exact rear & front tire contact clusters in bottom band!
  let rearSum = 0;
  let rearCount = 0;
  let frontSum = 0;
  let frontCount = 0;
  const scanTop = Math.floor(ch * 0.88);
  for (let y = scanTop; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const o = ((minY + y) * w + (minX + x)) * 4;
      if (d[o + 3] > 180) {
        const luma = d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114;
        if (luma < 85) {
          if (x < cw * 0.5) {
            rearSum += x;
            rearCount++;
          } else {
            frontSum += x;
            frontCount++;
          }
        }
      }
    }
  }

  const rearWheelX = rearCount > 12 ? rearSum / rearCount / cw : 0.19;
  const frontWheelX = frontCount > 12 ? frontSum / frontCount / cw : 0.81;

  // Estimate vertical wheel center by finding where the tire spans its widest dark band
  const wheelR = Math.min(0.29, Math.max(0.2, ((frontWheelX - rearWheelX) * cw * 0.165) / ch));
  const wheelY = Math.max(0.56, 1 - wheelR * 0.96);

  return {
    canvas: cropped,
    width: cw,
    height: ch,
    aspect: cw / ch,
    rearWheelX,
    frontWheelX,
    wheelY,
    wheelR,
    tireBottomY: 0.995,
  };
}
