(() => {
  "use strict";

  const CREAM = [245, 241, 232];
  const INK = [32, 39, 32];
  const SOFT = [114, 118, 109];
  const FOREST = [53, 92, 75];
  const ACCENT = [214, 161, 90];
  const UI_SIZE = 49;
  const PHOTO_SIZE = 256 - UI_SIZE;

  function medianCut(samples, maxColors) {
    if (!samples.length) samples.push(CREAM.slice());
    const boxes = [samples];
    while (boxes.length < maxColors) {
      let splitIdx = -1, bestScore = -1, channel = 0;
      for (let b = 0; b < boxes.length; b++) {
        const px = boxes[b];
        if (px.length < 2) continue;
        for (let c = 0; c < 3; c++) {
          let min = 255, max = 0;
          for (let p = 0; p < px.length; p++) {
            const v = px[p][c];
            if (v < min) min = v;
            if (v > max) max = v;
          }
          const score = (max - min) * Math.log2(px.length + 1);
          if (score > bestScore) { bestScore = score; splitIdx = b; channel = c; }
        }
      }
      if (splitIdx < 0 || bestScore <= 0) break;
      const box = boxes[splitIdx];
      box.sort((a, b) => a[channel] - b[channel]);
      const mid = box.length >> 1;
      boxes.splice(splitIdx, 1, box.slice(0, mid), box.slice(mid));
    }
    const palette = boxes.map(box => {
      let r = 0, g = 0, b = 0;
      for (const p of box) { r += p[0]; g += p[1]; b += p[2]; }
      const n = box.length || 1;
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    });
    while (palette.length < maxColors) palette.push(palette[palette.length - 1].slice());
    palette.length = maxColors;
    return palette;
  }

  function buildLut(palette) {
    const lut = new Uint8Array(4096);
    for (let r = 0; r < 16; r++) {
      const rv = r * 17;
      for (let g = 0; g < 16; g++) {
        const gv = g * 17;
        for (let b = 0; b < 16; b++) {
          const bv = b * 17;
          let best = 0, bestD = Infinity;
          for (let i = 0; i < palette.length; i++) {
            const p = palette[i];
            const dr = rv - p[0], dg = gv - p[1], db = bv - p[2];
            const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < bestD) { bestD = d; best = i; }
          }
          lut[(r << 8) | (g << 4) | b] = best;
        }
      }
    }
    return lut;
  }

  function exactNearest(r, g, b, palette) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const p = palette[i];
      const dr = r - p[0], dg = g - p[1], db = b - p[2];
      const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function buildBaseIndices(rgba, width, height, box, uiPalette) {
    const idx = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const outsideY = y < box.y0 || y >= box.y1;
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (outsideY || x < box.x0 || x >= box.x1) {
          const o = i * 4;
          idx[i] = PHOTO_SIZE + exactNearest(rgba[o], rgba[o + 1], rgba[o + 2], uiPalette);
        }
      }
    }
    return idx;
  }

  function quantizeDither(rgba, photoPalette, width, box, baseIndices) {
    const idx = baseIndices.slice();
    const lut = buildLut(photoPalette);
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const err = new Float32Array(bw * bh * 3);
    for (let y = box.y0; y < box.y1; y++) {
      const ly = y - box.y0;
      for (let x = box.x0; x < box.x1; x++) {
        const lx = x - box.x0;
        const p = y * width + x, o = p * 4, e = (ly * bw + lx) * 3;
        const r0 = Math.max(0, Math.min(255, Math.round(rgba[o] + err[e])));
        const g0 = Math.max(0, Math.min(255, Math.round(rgba[o + 1] + err[e + 1])));
        const b0 = Math.max(0, Math.min(255, Math.round(rgba[o + 2] + err[e + 2])));
        const pIdx = lut[(Math.min(15, (r0 + 8) / 17 | 0) << 8) | (Math.min(15, (g0 + 8) / 17 | 0) << 4) | Math.min(15, (b0 + 8) / 17 | 0)];
        idx[p] = pIdx;
        const er = r0 - photoPalette[pIdx][0], eg = g0 - photoPalette[pIdx][1], eb = b0 - photoPalette[pIdx][2];
        if (lx + 1 < bw) {
          err[e + 3] += er * 0.4375; err[e + 4] += eg * 0.4375; err[e + 5] += eb * 0.4375;
        }
        if (ly + 1 < bh) {
          const d = e + bw * 3;
          if (lx > 0) { err[d - 3] += er * 0.1875; err[d - 2] += eg * 0.1875; err[d - 1] += eb * 0.1875; }
          err[d] += er * 0.3125; err[d + 1] += eg * 0.3125; err[d + 2] += eb * 0.3125;
          if (lx + 1 < bw) { err[d + 3] += er * 0.0625; err[d + 4] += eg * 0.0625; err[d + 5] += eb * 0.0625; }
        }
      }
    }
    return idx;
  }

  function lzw(indices, minCodeSize, out) {
    const clear = 1 << minCodeSize, eoi = clear + 1;
    let codeSize = minCodeSize + 1, next = eoi + 1;
    let dict = new Map();
    let cur = 0, curBits = 0;
    const emit = (code) => {
      cur |= code << curBits;
      curBits += codeSize;
      while (curBits >= 8) { out.u8(cur & 255); cur >>>= 8; curBits -= 8; }
    };
    emit(clear);
    if (!indices.length) { emit(eoi); if (curBits > 0) out.u8(cur & 255); return; }
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
      } else {
        emit(prefix);
        if (next < 4096) {
          dict.set(key, next++);
          if (next > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emit(clear);
          dict = new Map();
          codeSize = minCodeSize + 1;
          next = eoi + 1;
        }
        prefix = k;
      }
    }
    emit(prefix);
    emit(eoi);
    if (curBits > 0) out.u8(cur & 255);
  }

  class ByteSink {
    constructor(cap = 65536) { this.buf = new Uint8Array(cap); this.pos = 0; }
    ensure(extra) {
      if (this.pos + extra <= this.buf.length) return;
      let cap = this.buf.length * 2;
      while (cap < this.pos + extra) cap *= 2;
      const nb = new Uint8Array(cap);
      nb.set(this.buf.subarray(0, this.pos));
      this.buf = nb;
    }
    u8(v) { this.ensure(1); this.buf[this.pos++] = v & 255; }
    u16(v) { this.ensure(2); this.buf[this.pos++] = v & 255; this.buf[this.pos++] = (v >> 8) & 255; }
    ascii(s) { this.ensure(s.length); for (let i = 0; i < s.length; i++) this.buf[this.pos++] = s.charCodeAt(i) & 255; }
    raw(arr) { this.ensure(arr.length); this.buf.set(arr, this.pos); this.pos += arr.length; }
    subarray() { return this.buf.subarray(0, this.pos); }
    blob(mime) { return new Blob([this.buf.slice(0, this.pos)], { type: mime || "application/octet-stream" }); }
  }

  function writeBlocks(sink, raw) {
    for (let i = 0; i < raw.length; i += 255) {
      const end = Math.min(i + 255, raw.length);
      sink.u8(end - i);
      for (let j = i; j < end; j++) sink.u8(raw[j]);
    }
    sink.u8(0);
  }

  function buildUiPalette(firstRgba, width, height, box) {
    const uiSamples = [];
    for (let y = 0; y < height; y += 2) {
      if (y >= box.y0 && y < box.y1) continue;
      for (let x = 0; x < width; x += 2) {
        const o = (y * width + x) * 4;
        uiSamples.push([firstRgba[o], firstRgba[o + 1], firstRgba[o + 2]]);
      }
    }
    for (let y = box.y0; y < box.y1; y += 4) {
      for (let x = 0; x < width; x += 4) {
        if (x >= box.x0 && x < box.x1) continue;
        const o = (y * width + x) * 4;
        uiSamples.push([firstRgba[o], firstRgba[o + 1], firstRgba[o + 2]]);
      }
    }
    const uiPalette = [CREAM, INK, SOFT, FOREST, ACCENT]
      .concat(medianCut(uiSamples, UI_SIZE - 5).filter(c =>
        c[0] !== CREAM[0] || c[1] !== CREAM[1] || c[2] !== CREAM[2]));
    while (uiPalette.length < UI_SIZE) uiPalette.push(CREAM);
    uiPalette.length = UI_SIZE;
    return uiPalette;
  }

  function makeEncoderState(width, height, box, firstRgba) {
    const normBox = normalizeBox(box, width, height);
    const uiPalette = buildUiPalette(firstRgba, width, height, normBox);
    const baseIndices = buildBaseIndices(firstRgba, width, height, normBox, uiPalette);
    const sink = new ByteSink(Math.max(65536, width * height));
    sink.ascii("GIF89a");
    sink.u16(width); sink.u16(height);
    sink.u8(0x80); sink.u8(0); sink.u8(0);
    sink.raw(new Uint8Array([CREAM[0], CREAM[1], CREAM[2], INK[0], INK[1], INK[2]]));
    sink.raw(new Uint8Array([0x21, 0xFF, 11]));
    sink.ascii("NETSCAPE2.0");
    sink.raw(new Uint8Array([3, 1, 0, 0, 0]));
    const lzwSink = new ByteSink(Math.max(4096, Math.floor(width * height / 2)));

    const writeFrame = (rgba, delayCs) => {
      const samples = [];
      const total = (normBox.x1 - normBox.x0) * (normBox.y1 - normBox.y0);
      const step = Math.max(1, Math.floor(Math.sqrt(total / 16000)));
      for (let y = normBox.y0; y < normBox.y1; y += step) {
        for (let x = normBox.x0; x < normBox.x1; x += step) {
          const o = (y * width + x) * 4;
          samples.push([rgba[o], rgba[o + 1], rgba[o + 2]]);
        }
      }
      const photoPalette = medianCut(samples, PHOTO_SIZE);
      const palette = photoPalette.concat(uiPalette);
      palette.length = 256;
      const indexed = quantizeDither(rgba, photoPalette, width, normBox, baseIndices);
      const delay = Math.max(2, Math.round(delayCs));
      sink.raw(new Uint8Array([0x21, 0xF9, 4, 0x04]));
      sink.u16(delay);
      sink.raw(new Uint8Array([0, 0, 0x2C]));
      sink.u16(0); sink.u16(0); sink.u16(width); sink.u16(height);
      sink.u8(0x87);
      for (let i = 0; i < 256; i++) sink.raw(palette[i]);
      sink.u8(8);
      lzwSink.pos = 0;
      lzw(indexed, 8, lzwSink);
      writeBlocks(sink, lzwSink.subarray());
    };

    return { sink, writeFrame, finish: () => { sink.u8(0x3B); return sink.blob("image/gif"); } };
  }

  function normalizeBox(box, width, height) {
    const b = box || { x0: 0, y0: 0, x1: width, y1: height };
    return {
      x0: Math.max(0, Math.min(width - 1, Math.round(b.x0))),
      y0: Math.max(0, Math.min(height - 1, Math.round(b.y0))),
      x1: Math.max(1, Math.min(width, Math.round(b.x1))),
      y1: Math.max(1, Math.min(height, Math.round(b.y1)))
    };
  }

  function toRGBA(f) {
    if (!f) throw new Error("encodeGIF: missing frame pixels");
    const data = f.data || f;
    if (!(data instanceof Uint8Array) && !(data instanceof Uint8ClampedArray)) {
      throw new Error("encodeGIF: frame must be a Uint8Array, Uint8ClampedArray or ImageData");
    }
    return data;
  }

  function resolveDelay(delay, k, fallback) {
    if (Array.isArray(delay)) return delay[k] ?? fallback;
    if (typeof delay === "function") return delay(k);
    return delay || fallback;
  }

  function encodeGIF(frames, width, height, delayCs, box) {
    if (!frames || !frames.length) throw new Error("encodeGIF needs at least one frame");
    const enc = makeEncoderState(width, height, box, toRGBA(frames[0]));
    for (let k = 0; k < frames.length; k++) {
      enc.writeFrame(toRGBA(frames[k]), resolveDelay(delayCs, k, 8));
    }
    return enc.finish();
  }

  async function encodeGIFStream(opts) {
    const { width, height, box, frameCount, renderFrame, onProgress, isCancelled } = opts || {};
    const delay = opts.delayCs ?? 8;
    if (!width || !height || !frameCount || typeof renderFrame !== "function") {
      throw new Error("encodeGIFStream requires width, height, frameCount and renderFrame(k)");
    }
    const cancelled = () => !!(isCancelled && isCancelled());
    const progress = (done) => { if (onProgress) { try { onProgress(done, frameCount); } catch (_) {} } };

    let rgba = toRGBA(await renderFrame(0));
    const enc = makeEncoderState(width, height, box, rgba);
    enc.writeFrame(rgba, resolveDelay(delay, 0, 8));
    rgba = null;
    progress(1);

    for (let k = 1; k < frameCount; k++) {
      await new Promise(r => setTimeout(r, 0));
      if (cancelled()) return { blob: null, cancelled: true, frames: k };
      rgba = toRGBA(await renderFrame(k));
      if (cancelled()) return { blob: null, cancelled: true, frames: k };
      enc.writeFrame(rgba, resolveDelay(delay, k, 8));
      rgba = null;
      progress(k + 1);
    }
    if (cancelled()) return { blob: null, cancelled: true, frames: frameCount };
    return { blob: enc.finish(), cancelled: false, frames: frameCount };
  }

  window.encodeGIF = encodeGIF;
  window.encodeGIFStream = encodeGIFStream;
})();
