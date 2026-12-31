(() => {
  "use strict";
  const SV = window.SV;
  if (!SV || typeof STATIONS === "undefined" || typeof photoFor !== "function") return;

  const PHOTO_FOR = photoFor;
  const root = document.getElementById("postcardStudioRoot");
  if (!root) return;

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ease = t => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => Array.from(el.querySelectorAll(s));

  const TEMPLATES = [
    { key: "classic-travel", k: "01", name: "Classic Travel", desc: "Airmail border, framed photograph, title strip" },
    { key: "vintage-postcard", k: "02", name: "Vintage Postcard", desc: "Aged paper, scalloped frame, destination seal" },
    { key: "polaroid", k: "03", name: "Polaroid Memory", desc: "Instant-photo margin, handwritten caption, tape" },
    { key: "minimal", k: "04", name: "Minimal Photography", desc: "Full-bleed photograph, quiet serif title, fine rules" },
    { key: "adventure", k: "05", name: "Adventure Journal", desc: "Field tab, coordinates, compass rose, notes" },
    { key: "cinematic", k: "06", name: "Cinematic Landscape", desc: "Letterbox frame, film grain, warm glow, subtitle" }
  ];

  const MOTIFS = {
    "01": { bg: "#e7f0f2", ink: "#2b5058", motif: "flamingos", accent: "#d98b7c" },
    "02": { bg: "#e6ebdd", ink: "#2f4b32", motif: "forest", accent: "#b98b4e" },
    "03": { bg: "#e9e3d5", ink: "#5b4633", motif: "crater", accent: "#9a6b45" },
    "04": { bg: "#e2ebe3", ink: "#2e5140", motif: "valleys", accent: "#8ba585" },
    "05": { bg: "#f0e5d8", ink: "#7a3c2e", motif: "hillstation", accent: "#b95c3e" },
    "06": { bg: "#e3ecec", ink: "#2f5056", motif: "waterfall", accent: "#7aa8ab" },
    "07": { bg: "#e2ebe1", ink: "#2c4c3b", motif: "mist", accent: "#6f9276" },
    "08": { bg: "#e4eef0", ink: "#26505c", motif: "waterfall", accent: "#6fa7b4" },
    "09": { bg: "#f1e9e2", ink: "#6c4a58", motif: "flowers", accent: "#c47b8e" },
    "10": { bg: "#eee3d1", ink: "#6b4b32", motif: "caves", accent: "#b5854d" },
    "11": { bg: "#e5ecf0", ink: "#2e4d60", motif: "lake", accent: "#7fa0b8" },
    "12": { bg: "#f4e9d9", ink: "#8a5138", motif: "coast", accent: "#d4885a" }
  };

  const STAMP_STYLES = ["airmail", "circular", "commemorative", "postage"];
  const TYPE_STYLES = ["classic", "handwritten", "modern"];
  const ENVELOPE_COLORS = [
    { key: "kraft", name: "Kraft", base: "#d8bd94", deep: "#c0a075", edge: "#9c7950" },
    { key: "ivory", name: "Ivory", base: "#eee5d2", deep: "#ddd0b6", edge: "#b7a688" },
    { key: "sage", name: "Sage", base: "#cbd5c7", deep: "#b4c1af", edge: "#8d9c88" },
    { key: "terracotta", name: "Clay", base: "#dfb9a3", deep: "#cb9d84", edge: "#a7745b" },
    { key: "forest", name: "Forest", base: "#3c5c4c", deep: "#2e4a3c", edge: "#20372b" }
  ];
  const WAX_COLORS = [
    { key: "red", name: "Postal red", fill: "#a63d33", edge: "#7a2820" },
    { key: "gold", name: "Antique gold", fill: "#c89548", edge: "#966a2c" },
    { key: "forest", name: "Forest green", fill: "#355c4b", edge: "#234032" }
  ];
  const DATE_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const STAGES = ["Choose your memory", "Design your postcard", "Write your message", "Prepare to send"];

  const state = {
    view: "landing",
    stage: 1,
    card: defaultCard(),
    editingId: null,
    flip: false,
    photoObj: null,
    photoKey: "",
    memCache: new Map(),
    objectUrls: new Set(),
    seq: { raf: 0, playing: false, paused: false, start: 0, at: 0, duration: 12.4, done: false, frontCanvas: null, sfx: new Set() },
    exportGif: { cancelling: false, busy: false }
  };

  function trackUrl(url) { if (url && url.startsWith("blob:")) state.objectUrls.add(url); return url; }
  function releaseUrl(url) {
    if (url && url.startsWith("blob:")) {
      try { URL.revokeObjectURL(url); } catch (_) {}
      state.objectUrls.delete(url);
    }
  }
  function sharedFor(no) {
    return {
      date: (SV.state.visitDates && SV.state.visitDates[no]) || "",
      note: (SV.state.notes && SV.state.notes[no]) || ""
    };
  }
  function defaultCard() {
    const sh = sharedFor("01");
    return {
      id: "", place: "01", design: "classic-travel", photo: "destination:0",
      cropX: 0.5, cropY: 0.5, zoom: 1.15, rot: -0.025,
      title: "", caption: "", message: sh.note.slice(0, 420),
      to: "", from: "", date: sh.date, stamp: "postage", type: "classic",
      envelope: "kraft", wax: "red", created: Date.now()
    };
  }
  function station(no) { return STATIONS.find(s => s.no === no) || STATIONS[0]; }
  function motifFor(no) { return MOTIFS[no] || MOTIFS["01"]; }
  function cardTitle(c) { return (c.title || "").trim() || station(c.place).name; }
  function cardCaption(c) { return (c.caption || "").trim() || station(c.place).summary; }
  function cardDate(c) { return c.date || `${station(c.place).month} 2027`; }
  function envColor(c) { return ENVELOPE_COLORS.find(e => e.key === c.envelope) || ENVELOPE_COLORS[0]; }
  function waxColor(c) { return WAX_COLORS.find(w => w.key === c.wax) || WAX_COLORS[0]; }

  function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 8) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    const out = lines.slice(0, maxLines);
    out.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
    return out.length;
  }

  const soundOn = () => document.getElementById("soundBtn")?.getAttribute("aria-pressed") === "true";
  let ac = null;
  function tone(freq, dur, type = "sine", gain = .05, at = 0) {
    if (!soundOn()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      const t = ac.currentTime + at;
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + .012);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur + .02);
    } catch (_) {}
  }
  function noise(dur = .16, gain = .06, at = 0, cutoff = 1400) {
    if (!soundOn()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
      const src = ac.createBufferSource(); src.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff;
      const g = ac.createGain(); g.gain.value = gain;
      src.connect(f); f.connect(g); g.connect(ac.destination);
      src.start(ac.currentTime + at);
    } catch (_) {}
  }
  const SFX = {
    paper: () => noise(.16, .06),
    flip: () => noise(.11, .05, 0, 2200),
    write: () => tone(620, .05, "triangle", .02),
    stamp: () => { noise(.09, .14); tone(120, .12, "sine", .09); },
    seal: () => { tone(95, .18, "sine", .12); noise(.07, .07, .02); },
    whoosh: () => noise(.42, .05, 0, 900),
    arrive: () => { tone(440, .18, "sine", .04); tone(660, .24, "sine", .035, .12); }
  };

  function imageKey(c) {
    if (c.photo === "upload" || c.photo === "memory") return c.photo + ":" + (c.customSrc || "").slice(-48);
    return c.place + ":" + c.photo;
  }
  async function loadCardImage(c) {
    const key = imageKey(c);
    if (state.memCache.has(key)) return state.memCache.get(key);
    const promise = (async () => {
      let src = "";
      if (c.photo === "upload" || c.photo === "memory") src = c.customSrc || "";
      else if (typeof c.photo === "string" && c.photo.startsWith("destination:")) src = PHOTO_FOR(c.place, parseInt(c.photo.split(":")[1], 10) || 0).src || "";
      else src = PHOTO_FOR(c.place, 0).src || "";
      if (!src) return null;
      try {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        await img.decode();
        return img;
      } catch (_) {
        return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
      }
    })();
    state.memCache.set(key, promise);
    return promise;
  }

  function grain(ctx, W, H, amount = .05) {
    ctx.save();
    const step = 3;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const a = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        ctx.fillStyle = `rgba(60,44,26,${Math.abs(a) * amount})`;
        ctx.fillRect(x, y, step, step);
      }
    }
    ctx.restore();
  }
  function paper(ctx, W, H, base = "#f7f1e3") {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "rgba(255,252,242,.55)");
    g.addColorStop(.5, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(120,92,54,.10)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    grain(ctx, W, H, .032);
  }
  function airmailBorder(ctx, W, H, s = 12) {
    ctx.save();
    const stripe = 14;
    for (let x = -H; x < W + H; x += stripe * 2) {
      ctx.fillStyle = "#b95c3e"; ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + stripe, 0); ctx.lineTo(x + stripe - s, s); ctx.lineTo(x - s, s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#355c4b"; ctx.beginPath();
      ctx.moveTo(x + stripe, 0); ctx.lineTo(x + stripe * 2, 0); ctx.lineTo(x + stripe * 2 - s, s); ctx.lineTo(x + stripe - s, s); ctx.closePath(); ctx.fill();
    }
    for (let y = H - s; y < H + s; y += stripe * 2) {}
    ctx.fillStyle = "#f7f1e3"; ctx.fillRect(s, s, W - s * 2, H - s * 2);
    ctx.restore();
  }
  function drawPhoto(ctx, img, x, y, w, h, c) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = "#e6dcc8"; ctx.fillRect(x, y, w, h);
    if (img && img.naturalWidth) {
      const z = clamp(Number(c.zoom) || 1.15, 1, 2.4);
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * z;
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      const dx = x + (w - dw) * (clamp(Number(c.cropX), 0, 1) || .5);
      const dy = y + (h - dh) * (clamp(Number(c.cropY), 0, 1) || .5);
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      const m = motifFor(c.place);
      ctx.fillStyle = m.bg; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = m.ink; ctx.globalAlpha = .55;
      ctx.font = `400 ${Math.round(Math.min(w, h) * .08)}px "Instrument Serif", Georgia, serif`;
      ctx.textAlign = "center"; ctx.fillText(station(c.place).name, x + w / 2, y + h / 2);
      ctx.globalAlpha = 1;
    }
    const warm = ctx.createLinearGradient(x, y, x + w, y + h);
    warm.addColorStop(0, "rgba(214,161,90,.06)");
    warm.addColorStop(1, "rgba(48,32,16,.10)");
    ctx.fillStyle = warm; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function drawMotif(ctx, name, x, y, s, color) {
    ctx.save(); ctx.translate(x + s / 2, y + s / 2);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.4; ctx.globalAlpha = .72;
    const r = s * .38;
    if (name === "flamingos") {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 14, 18); ctx.lineTo(i * 14, -6); ctx.quadraticCurveTo(i * 14 + 4, -18, i * 14 + 10, -14); ctx.stroke();
        ctx.beginPath(); ctx.arc(i * 14 + 2, 4, 5, 0, 7); ctx.fill();
      }
      ctx.beginPath(); ctx.moveTo(-r, 22); ctx.lineTo(r, 22); ctx.stroke();
    } else if (name === "forest") {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 13, 18); ctx.lineTo(i * 13 - 8, -2); ctx.lineTo(i * 13 + 8, -2); ctx.closePath(); ctx.fill();
      }
    } else if (name === "waterfall" || name === "lake" || name === "coast") {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-r * .6, i * 7); ctx.quadraticCurveTo(0, i * 7 + 5, r * .6, i * 7); ctx.stroke(); }
    } else if (name === "flowers") {
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; ctx.beginPath(); ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 6, 0, 7); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    } else if (name === "hillstation" || name === "valleys" || name === "mist" || name === "crater" || name === "caves") {
      ctx.beginPath(); ctx.moveTo(-r, 16); ctx.lineTo(-r * .35, -8); ctx.lineTo(r * .15, 8); ctx.lineTo(r * .55, -12); ctx.lineTo(r, 16); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
  function drawStamp(ctx, x, y, size, style, c) {
    const s = station(c.place);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "#fbf6ea";
    ctx.shadowColor = "rgba(45,31,18,.22)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    if (style === "circular") {
      ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, 7); ctx.fill(); ctx.shadowColor = "transparent";
      ctx.strokeStyle = "#a63d33"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 5, 0, 7); ctx.stroke();
      ctx.fillStyle = "#a63d33"; ctx.textAlign = "center";
      ctx.font = `600 ${size * .13}px "IBM Plex Mono", monospace`; ctx.fillText("SOLIVAGENT", size / 2, size * .38);
      ctx.font = `700 ${size * .22}px "Instrument Serif", Georgia, serif`; ctx.fillText(s.no, size / 2, size * .64);
      ctx.font = `500 ${size * .11}px "IBM Plex Mono", monospace`; ctx.fillText("2027", size / 2, size * .8);
    } else {
      ctx.fillRect(0, 0, size, size * 1.18); ctx.shadowColor = "transparent";
      ctx.strokeStyle = "#a63d33"; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]); ctx.strokeRect(4, 4, size - 8, size * 1.18 - 8); ctx.setLineDash([]);
      const g = ctx.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, style === "airmail" ? "#355c4b" : style === "commemorative" ? "#7a3c2e" : "#b95c3e");
      g.addColorStop(1, "#a63d33");
      ctx.fillStyle = g; ctx.fillRect(9, 9, size - 18, size * 1.18 - 18);
      ctx.fillStyle = "#fbf6ea"; ctx.textAlign = "center";
      ctx.font = `600 ${size * .12}px "IBM Plex Mono", monospace`; ctx.fillText("MAHARASHTRA", size / 2, size * .32);
      ctx.font = `700 ${size * .34}px "Instrument Serif", Georgia, serif`; ctx.fillText(s.no, size / 2, size * .72);
      ctx.font = `500 ${size * .11}px "IBM Plex Mono", monospace`; ctx.fillText("POST · 2027", size / 2, size * .97);
    }
    ctx.restore();
  }
  function drawPostmark(ctx, cx, cy, r, c) {
    const s = station(c.place);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.22);
    ctx.strokeStyle = "rgba(47,81,65,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
    ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r - 7, 0, 7); ctx.stroke();
    ctx.fillStyle = "rgba(47,81,65,.62)"; ctx.textAlign = "center";
    ctx.font = `600 ${r * .16}px "IBM Plex Mono", monospace`;
    ctx.fillText("SOLIVAGENT POST", 0, -r * .28);
    ctx.font = `700 ${r * .19}px "IBM Plex Mono", monospace`;
    ctx.fillText(s.monthShort.toUpperCase() + " 2027", 0, r * .04);
    ctx.font = `600 ${r * .13}px "IBM Plex Mono", monospace`;
    ctx.fillText(s.short.toUpperCase(), 0, r * .36);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(r + 5, i * 8); ctx.lineTo(r + 34, i * 8); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFront(ctx, W, H, c, img) {
    const s = station(c.place), m = motifFor(c.place);
    paper(ctx, W, H);
    const d = c.design;
    if (d === "classic-travel") {
      airmailBorder(ctx, W, H, 12);
      const px = 30, py = 30, pw = W - 60, ph = H - 132;
      ctx.save(); ctx.shadowColor = "rgba(45,31,18,.28)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
      ctx.fillStyle = "#fffdf6"; ctx.fillRect(px, py, pw, ph); ctx.restore();
      drawPhoto(ctx, img, px + 8, py + 8, pw - 16, ph - 16, c);
      ctx.strokeStyle = "rgba(51,42,32,.3)"; ctx.lineWidth = 1; ctx.strokeRect(px + 8, py + 8, pw - 16, ph - 16);
      ctx.fillStyle = m.ink; ctx.textAlign = "left";
      ctx.font = `400 ${Math.round(H * .068)}px "Instrument Serif", Georgia, serif`;
      ctx.fillText(cardTitle(c), 34, H - 62);
      ctx.font = `500 ${Math.round(H * .021)}px "IBM Plex Mono", monospace`;
      ctx.fillStyle = "rgba(51,42,32,.62)";
      ctx.fillText(`${s.no} · ${s.region.toUpperCase()} · ${cardDate(c).toUpperCase()}`, 34, H - 34);
      drawStamp(ctx, W - 96, 26, 56, c.stamp, c);
      return;
    }
    if (d === "vintage-postcard") {
      ctx.save();
      ctx.fillStyle = "#e9dcc3"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(90,62,32,.35)"; ctx.lineWidth = 2; ctx.strokeRect(14, 14, W - 28, H - 28);
      ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.strokeRect(24, 24, W - 48, H - 48); ctx.setLineDash([]);
      const px = 44, py = 40, pw = W - 88, ph = H - 118;
      ctx.fillStyle = "#f8f1e1"; ctx.fillRect(px, py, pw, ph);
      const r = 18; ctx.beginPath();
      ctx.moveTo(px + r, py); ctx.arcTo(px + pw, py, px + pw, py + ph, r); ctx.arcTo(px + pw, py + ph, px, py + ph, r);
      ctx.arcTo(px, py + ph, px, py, r); ctx.arcTo(px, py, px + pw, py, r); ctx.closePath(); ctx.clip();
      drawPhoto(ctx, img, px, py, pw, ph, c); ctx.restore();
      ctx.fillStyle = "#f6ecd8"; ctx.fillRect(0, H - 78, W, 78);
      ctx.strokeStyle = "rgba(90,62,32,.35)"; ctx.beginPath(); ctx.moveTo(0, H - 78); ctx.lineTo(W, H - 78); ctx.stroke();
      ctx.fillStyle = m.ink; ctx.textAlign = "center";
      ctx.font = `400 ${Math.round(H * .072)}px "Instrument Serif", Georgia, serif`;
      ctx.fillText(cardTitle(c), W / 2, H - 40);
      ctx.font = `500 ${Math.round(H * .022)}px "IBM Plex Mono", monospace`;
      ctx.fillText(`GREETINGS FROM ${s.short.toUpperCase()} · ${cardDate(c).toUpperCase()}`, W / 2, H - 16);
      drawPostmark(ctx, W - 62, 62, 36, c);
      return;
    }
    if (d === "polaroid") {
      ctx.save();
      ctx.fillStyle = "#ded2ba"; ctx.fillRect(0, 0, W, H);
      ctx.translate(W / 2, H / 2); ctx.rotate(c.rot || -.025); ctx.translate(-W / 2, -H / 2);
      const pw = W * .8, ph = H * .86, px = (W - pw) / 2, py = (H - ph) / 2;
      ctx.shadowColor = "rgba(45,31,18,.32)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#fffdf8"; ctx.fillRect(px, py, pw, ph); ctx.shadowColor = "transparent";
      const ix = px + 18, iy = py + 18, iw = pw - 36, ih = ph - 100;
      drawPhoto(ctx, img, ix, iy, iw, ih, c);
      ctx.strokeStyle = "rgba(51,42,32,.16)"; ctx.strokeRect(ix, iy, iw, ih);
      ctx.fillStyle = "#332a20"; ctx.textAlign = "center";
      ctx.font = `400 ${Math.round(H * .058)}px "Caveat", cursive`;
      ctx.fillText(cardTitle(c), W / 2, py + ph - 44);
      ctx.font = `400 ${Math.round(H * .03)}px "Caveat", cursive`;
      ctx.fillStyle = "rgba(51,42,32,.65)";
      ctx.fillText(`${s.short} · ${cardDate(c)}`, W / 2, py + ph - 18);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = "rgba(212,181,135,.78)"; ctx.translate(W * .78, 22); ctx.rotate(.12);
      ctx.fillRect(-44, -12, 88, 26); ctx.restore();
      drawStamp(ctx, 26, 22, 48, c.stamp, c);
      return;
    }
    if (d === "minimal") {
      drawPhoto(ctx, img, 0, 0, W, H, c);
      const g = ctx.createLinearGradient(0, H * .55, 0, H);
      g.addColorStop(0, "rgba(24,20,14,0)"); g.addColorStop(1, "rgba(24,20,14,.68)");
      ctx.fillStyle = g; ctx.fillRect(0, H * .55, W, H * .45);
      ctx.strokeStyle = "rgba(255,250,240,.7)"; ctx.lineWidth = 1;
      ctx.strokeRect(22, 22, W - 44, H - 44);
      ctx.fillStyle = "#fbf6ea"; ctx.textAlign = "left";
      ctx.font = `400 ${Math.round(H * .075)}px "Instrument Serif", Georgia, serif`;
      ctx.fillText(cardTitle(c), 44, H - 70);
      ctx.font = `500 ${Math.round(H * .023)}px "IBM Plex Mono", monospace`;
      ctx.fillText(`${s.no} / 12   ${s.short.toUpperCase()}   ${cardDate(c).toUpperCase()}`, 46, H - 40);
      drawPostmark(ctx, W - 58, 58, 34, c);
      return;
    }
    if (d === "adventure") {
      const px = 24, py = 24, pw = W - 48, ph = H - 120;
      drawPhoto(ctx, img, px, py, pw, ph, c);
      ctx.strokeStyle = "rgba(51,42,32,.45)"; ctx.lineWidth = 1.5; ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = m.ink; ctx.fillRect(px, H - 96, pw, 72);
      ctx.fillStyle = m.accent; ctx.fillRect(px, H - 96, 10, 72);
      ctx.fillStyle = "#fbf6ea"; ctx.textAlign = "left";
      ctx.font = `700 ${Math.round(H * .064)}px "Instrument Serif", Georgia, serif`;
      ctx.fillText(cardTitle(c), px + 26, H - 58);
      ctx.font = `600 ${Math.round(H * .022)}px "IBM Plex Mono", monospace`;
      ctx.fillText(`${s.lat.toFixed(3)}° N   ${s.lng.toFixed(3)}° E   ·   ${cardDate(c).toUpperCase()}`, px + 26, H - 34);
      ctx.save(); ctx.translate(px + pw - 42, H - 60); ctx.strokeStyle = "#e7cfa4"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(5, 0); ctx.lineTo(0, 28); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fillStyle = "#e7cfa4"; ctx.fill();
      ctx.restore();
      drawStamp(ctx, W - 88, 34, 52, c.stamp, c);
      return;
    }
    ctx.fillStyle = "#17130f"; ctx.fillRect(0, 0, W, H);
    const px = 0, py = H * .1, ph = H * .8;
    drawPhoto(ctx, img, px, py, W, ph, c);
    ctx.fillStyle = "rgba(20,14,8,.14)"; ctx.fillRect(0, py, W, ph);
    const g = ctx.createRadialGradient(W * .5, H * .45, 10, W * .5, H * .5, W * .6);
    g.addColorStop(0, "rgba(255,205,130,.16)"); g.addColorStop(1, "rgba(20,14,8,.34)");
    ctx.fillStyle = g; ctx.fillRect(0, py, W, ph);
    ctx.fillStyle = "#17130f"; ctx.fillRect(0, 0, W, py); ctx.fillRect(0, py + ph, W, H - py - ph);
    grain(ctx, W, H, .055);
    ctx.fillStyle = "#f3e8d5"; ctx.textAlign = "center";
    ctx.font = `400 ${Math.round(H * .056)}px "Instrument Serif", Georgia, serif`;
    ctx.fillText(cardTitle(c), W / 2, H - H * .055);
    ctx.font = `600 ${Math.round(H * .02)}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = "rgba(243,232,213,.65)";
    ctx.fillText(`MAHARASHTRA · ${s.month.toUpperCase()} 2027 · FRAME ${s.no}`, W / 2, H * .068);
    drawStamp(ctx, W - 86, py + 16, 50, c.stamp, c);
  }

  function drawBack(ctx, W, H, c) {
    const s = station(c.place), m = motifFor(c.place);
    paper(ctx, W, H, "#f7f0e0");
    ctx.strokeStyle = "rgba(51,42,32,.24)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(W / 2, 26); ctx.lineTo(W / 2, H - 26); ctx.stroke();
    ctx.fillStyle = "rgba(47,81,65,.06)"; ctx.fillRect(W / 2, 26, W / 2 - 26, H - 52);
    const left = W / 2 - 44;
    ctx.fillStyle = m.ink; ctx.textAlign = "left";
    ctx.font = `500 ${Math.round(H * .021)}px "IBM Plex Mono", monospace`;
    ctx.fillText(`POSTCARD · ${s.no} / 12`, 38, 52);
    ctx.fillText(cardDate(c).toUpperCase(), 38, 76);
    const hand = c.type === "handwritten";
    const modern = c.type === "modern";
    ctx.fillStyle = "#332a20";
    ctx.font = hand ? `400 ${Math.round(H * .05)}px "Caveat", cursive`
      : modern ? `400 ${Math.round(H * .032)}px "DM Sans", sans-serif`
      : `400 ${Math.round(H * .036)}px "Instrument Serif", Georgia, serif`;
    const lh = hand ? H * .055 : H * .05;
    wrapText(ctx, cardCaption(c), 38, 124, left - 52, lh, 4);
    ctx.font = hand ? `400 ${Math.round(H * .052)}px "Caveat", cursive`
      : modern ? `400 ${Math.round(H * .031)}px "DM Sans", sans-serif`
      : `400 ${Math.round(H * .038)}px "Instrument Serif", Georgia, serif`;
    wrapText(ctx, c.message || "Wish you were here.", 38, Math.round(H * .4), left - 52, lh, 6);
    ctx.font = `400 ${Math.round(H * .05)}px "Caveat", cursive`;
    ctx.fillStyle = m.ink;
    ctx.fillText(c.from ? `— ${c.from}` : "— With love, from Maharashtra", 38, H - 52);
    drawMotif(ctx, m.motif, 38, H - 138, 62, m.ink);

    const rx = W / 2 + 42;
    drawStamp(ctx, W - 108, 40, 66, c.stamp, c);
    ctx.fillStyle = "rgba(47,81,65,.42)"; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(rx, H * .44 + i * 56); ctx.lineTo(W - 42, H * .44 + i * 56); ctx.stroke();
    }
    ctx.fillStyle = "rgba(51,42,32,.52)"; ctx.font = `500 ${Math.round(H * .018)}px "IBM Plex Mono", monospace`;
    ctx.fillText("TO", rx, H * .4 - 14);
    ctx.fillStyle = "#332a20";
    ctx.font = hand ? `400 ${Math.round(H * .048)}px "Caveat", cursive` : `400 ${Math.round(H * .036)}px "Instrument Serif", Georgia, serif`;
    wrapText(ctx, c.to || "Someone special", rx, H * .44 - 12, W - rx - 46, H * .048, 3);
    drawPostmark(ctx, W / 2 + 108, H - 78, 44, c);
    ctx.fillStyle = "rgba(51,42,32,.48)"; ctx.font = `600 ${Math.round(H * .017)}px "IBM Plex Mono", monospace`;
    ctx.textAlign = "right";
    ctx.fillText("FROM MAHARASHTRA, WITH LOVE.", W - 38, H - 28);
    ctx.textAlign = "left";
  }

  function cardFrontCanvas(c, img) {
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 750;
    drawFront(cv.getContext("2d"), 1200, 750, c, img);
    return cv;
  }
  function cardBackCanvas(c) {
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 750;
    drawBack(cv.getContext("2d"), 1200, 750, c);
    return cv;
  }
  function thumbDataURL(c, img) {
    const cv = document.createElement("canvas"); cv.width = 400; cv.height = 250;
    cv.getContext("2d").drawImage(cardFrontCanvas(c, img), 0, 0, 400, 250);
    return cv.toDataURL("image/jpeg", .74);
  }
  function paintFace(canvas, c, side, img) {
    if (!canvas) return;
    canvas.width = 1200; canvas.height = 750;
    const ctx = canvas.getContext("2d");
    if (side === "back") drawBack(ctx, 1200, 750, c);
    else drawFront(ctx, 1200, 750, c, img);
  }
  function redrawPreview() {
    const front = $("#psFront"), back = $("#psBack");
    if (!front || !back) return;
    const c = state.card;
    const key = imageKey(c);
    const render = img => {
      state.photoObj = img;
      state.photoKey = key;
      paintFace(front, c, "front", img);
      paintFace(back, c, "back", img);
      const crop = $("#psCropImg");
      if (crop) crop.src = img ? img.src : (PHOTO_FOR(c.place, 0).src || "");
      applyCropTransform();
      const title = $(".ps-caption-bar__dest");
      if (title) title.textContent = cardTitle(c);
    };
    if (state.photoObj && state.photoKey === key) render(state.photoObj);
    else loadCardImage(c).then(render);
  }
  function applyCropTransform() {
    const el = $("#psCropImg");
    if (!el) return;
    const c = state.card;
    const z = clamp(Number(c.zoom) || 1.15, 1, 2.4);
    el.style.transform = `translate(${(0.5 - c.cropX) * 60}%, ${(0.5 - c.cropY) * 60}%) scale(${z})`;
  }
  function paintTemplatePreviews(img) {
    $$(".ps-tplcard__canvas").forEach(cv => {
      const key = cv.dataset.tplPreview;
      const c = Object.assign({}, state.card, { design: key });
      cv.width = 360; cv.height = 225;
      drawFront(cv.getContext("2d"), 360, 225, c, img);
    });
  }

  function desk(ctx, W, H, warm = 1) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, warm ? "#e4cfac" : "#d9c3a0");
    g.addColorStop(1, warm ? "#c8a87c" : "#b8976c");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 20; i++) {
      ctx.strokeStyle = `rgba(90,62,32,${.02 + (i % 3) * .012})`;
      ctx.lineWidth = 1 + (i % 2);
      ctx.beginPath(); ctx.moveTo(0, (i * H / 19)); ctx.lineTo(W, (i * H / 19) + (i % 2 ? 6 : -4)); ctx.stroke();
    }
    const sun = ctx.createRadialGradient(W * .82, H * .18, 10, W * .82, H * .18, W * .5);
    sun.addColorStop(0, "rgba(255,235,185,.48)"); sun.addColorStop(1, "rgba(255,235,185,0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  }
  function sky(ctx, W, H, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#bfd8e2"); g.addColorStop(.6, "#e7e2d2"); g.addColorStop(1, "#f0d9b5");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const sun = ctx.createRadialGradient(W * .8, H * .22, 8, W * .8, H * .22, W * .36);
    sun.addColorStop(0, "rgba(255,240,190,.85)"); sun.addColorStop(.3, "rgba(255,224,160,.32)"); sun.addColorStop(1, "rgba(255,224,160,0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,252,244,.62)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 230 + 80 - t * 180) % (W + 300) + (W + 300)) % (W + 300) - 150;
      const cy = H * (.18 + (i % 3) * .14);
      ctx.beginPath(); ctx.ellipse(cx, cy, 66 + (i % 2) * 22, 20, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 34, cy - 10, 40, 24, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = "rgba(90,110,100,.2)"; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 340 + 120 - t * 90) % (W + 200) + (W + 200)) % (W + 200) - 100;
      const by = H * (.2 + i * .09);
      ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 4, by - 7, bx, by); ctx.quadraticCurveTo(bx + 4, by - 7, bx + 9, by); ctx.stroke();
    }
    ctx.fillStyle = "rgba(90,110,100,.22)";
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H - 42 - 26 * Math.sin(x * .008 + 1) - 14 * Math.cos(x * .017));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }
  function drawEnvelope(ctx, x, y, w, h, opts = {}) {
    const flap = clamp(opts.flap == null ? 1 : opts.flap, 0, 1);
    const col = opts.color || { base: "#e5cea7", deep: "#d8bd91", edge: "rgba(90,62,32,.34)" };
    ctx.save(); ctx.translate(x, y);
    ctx.shadowColor = "rgba(45,31,18,.3)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    ctx.fillStyle = col.base; ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = col.edge; ctx.lineWidth = 1.2; ctx.strokeRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(90,62,32,.14)"; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w / 2, h * .48); ctx.lineTo(w, h); ctx.stroke();
    ctx.fillStyle = col.deep;
    const fh = h * .46 * flap;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w / 2, fh); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col.edge; ctx.stroke();
    if (opts.seal) {
      const wc = opts.wax || waxColor(opts.card || defaultCard());
      ctx.save(); ctx.shadowColor = "rgba(45,31,18,.35)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
      ctx.fillStyle = wc.fill; ctx.beginPath(); ctx.arc(w / 2, fh, Math.max(12, h * .085), 0, 7); ctx.fill(); ctx.restore();
      ctx.strokeStyle = "rgba(255,220,196,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(w / 2, fh, Math.max(8, h * .058), 0, 7); ctx.stroke();
      ctx.fillStyle = "rgba(255,225,200,.85)"; ctx.font = `700 ${Math.max(8, h * .055)}px "Instrument Serif", serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("S", w / 2, fh + 1); ctx.textBaseline = "alphabetic";
    }
    if (opts.stamp) drawStamp(ctx, w - h * .34, h * .1, h * .24, "postage", opts.card || defaultCard());
    if (opts.postmark) drawPostmark(ctx, w * .34, h * .5, h * .17, opts.card || defaultCard());
    ctx.restore();
  }
  function drawMiniCard(ctx, x, y, w, h, c, img, rot = 0) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
    ctx.shadowColor = "rgba(45,31,18,.32)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#f8f2e4"; ctx.fillRect(0, 0, w, h); ctx.shadowColor = "transparent";
    const off = w * .035;
    drawPhoto(ctx, img, off, off, w - off * 2, h - off * 2 - h * .11, c);
    ctx.fillStyle = "#332a20"; ctx.font = `400 ${Math.round(h * .085)}px "Instrument Serif", Georgia, serif`; ctx.textAlign = "left";
    ctx.fillText(cardTitle(c), off, h - h * .04);
    ctx.restore();
  }
  function drawPaperPlane(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.shadowColor = "rgba(45,31,18,.2)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#fbf6ea"; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-26, -16); ctx.lineTo(-14, 0); ctx.lineTo(-26, 16); ctx.closePath(); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#e5d6bd"; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-14, 0); ctx.lineTo(-26, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,62,32,.4)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-14, 0); ctx.stroke();
    ctx.restore();
  }

  const BEATS = [
    { key: "writing", from: 0.00, to: 0.14, label: "WRITING DESK", caption: "Your postcard is ready." },
    { key: "insertion", from: 0.14, to: 0.30, label: "FOLDING & INSERTING", caption: "Folded into its envelope." },
    { key: "sealing", from: 0.30, to: 0.44, label: "SEALING & STAMPING", caption: "From Maharashtra, with love." },
    { key: "liftoff", from: 0.44, to: 0.54, label: "LIFT OFF", caption: "On its way." },
    { key: "journey", from: 0.54, to: 0.76, label: "IN TRANSIT", caption: "Across the skies." },
    { key: "arrival", from: 0.76, to: 0.90, label: "ARRIVAL", caption: "Delivered to your desk." },
    { key: "reveal", from: 0.90, to: 1.00, label: "A LITTLE PIECE OF MY JOURNEY", caption: "A little piece of my journey, sent to you." }
  ];
  function sequenceCaption(p) {
    for (const b of BEATS) if (p < b.to) return { label: b.label, caption: b.caption, key: b.key };
    return { label: BEATS[BEATS.length - 1].label, caption: BEATS[BEATS.length - 1].caption, key: "reveal" };
  }

  function renderSequenceFrame(ctx, W, H, p, c, img, frontCanvas) {
    p = clamp(p, 0, 1);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    const ew = W * .46, eh = H * .4, ex = cx - ew / 2, ey = cy - eh / 2 + H * .08;
    const cw = W * .38, ch = H * .35;
    const ec = envColor(c);

    if (p < .30) {
      desk(ctx, W, H);
      const enter = smooth((p - .02) / .12);
      const toEnv = smooth((p - .14) / .14);
      const flapOpen = smooth((p - .08) / .1) * (1 - smooth((p - .24) / .06));
      const envIn = smooth((p - .06) / .14);
      const envX = lerp(W + 90, ex, envIn);
      const cardX = lerp(cx - cw / 2 - W * .14, cx - cw / 2, enter) + toEnv * (ew / 2 - cw / 2) * .18;
      const cardY = lerp(cy - ch / 2 - H * .12, cy - ch / 2 - H * .03, enter) + toEnv * eh * .3;
      const cardScale = 1 - toEnv * .58;
      if (toEnv < .98) {
        ctx.save(); ctx.globalAlpha = 1 - toEnv * .92;
        drawMiniCard(ctx, cardX, cardY, cw * cardScale, ch * cardScale, c, img, lerp(-.07, .02, enter));
        ctx.restore();
      }
      drawEnvelope(ctx, envX, ey, ew, eh, { flap: 1 - flapOpen, color: ec, wax: waxColor(c), card: c });
      return;
    }
    if (p < .44) {
      desk(ctx, W, H, 1.1);
      const sealT = smooth((p - .31) / .06);
      const stampT = smooth((p - .36) / .05);
      const markT = smooth((p - .39) / .05);
      ctx.save();
      ctx.translate(cx, cy + H * .08);
      const bump = sealT > 0 && sealT < 1 ? Math.sin(sealT * Math.PI) * .03 : 0;
      ctx.scale(1 + bump, 1 - bump * .6);
      drawEnvelope(ctx, -ew / 2, -eh / 2, ew, eh, {
        flap: 1, seal: sealT > .5, stamp: stampT > .45, postmark: markT > .45, color: ec, wax: waxColor(c), card: c
      });
      ctx.restore();
      if (markT > .35) {
        ctx.save(); ctx.globalAlpha = smooth((p - .4) / .04);
        ctx.fillStyle = "#2f5141"; ctx.textAlign = "center";
        ctx.font = `600 ${Math.round(H * .028)}px "IBM Plex Mono", monospace`;
        ctx.fillText("FROM MAHARASHTRA, WITH LOVE.", cx, H * .9);
        ctx.restore();
      }
      return;
    }
    if (p < .54) {
      desk(ctx, W, H, 1.15);
      const k = smooth((p - .44) / .10);
      const w = ew * (1 + k * .3), h = eh * (1 + k * .3);
      ctx.save(); ctx.translate(cx, cy - k * H * .08); ctx.scale(1 + k * .2, 1 + k * .2);
      drawEnvelope(ctx, -w / 2, -h / 2, w, h, { flap: 1, seal: true, stamp: true, postmark: true, color: ec, wax: waxColor(c), card: c });
      ctx.restore();
      return;
    }
    if (p < .76) {
      const q = (p - .54) / .22;
      sky(ctx, W, H, q);
      if (q < .16) {
        const k = smooth(q / .16);
        const s = 1 - k * .82;
        ctx.save(); ctx.globalAlpha = 1 - k * .35;
        ctx.translate(cx, cy + k * H * .12); ctx.scale(s, s);
        drawEnvelope(ctx, -ew / 2, -eh / 2, ew, eh, { flap: 1, seal: true, stamp: true, color: ec, wax: waxColor(c), card: c });
        ctx.restore();
      } else {
        const k = q;
        ctx.save();
        ctx.strokeStyle = "rgba(47,81,65,.5)"; ctx.lineWidth = 2; ctx.setLineDash([6, 9]);
        ctx.beginPath();
        const pt = t => ({ x: W * (.08 + t * .84), y: H * (.72 - .46 * Math.sin(t * Math.PI) - t * .12) });
        for (let i = 0; i <= 60; i++) { const a = pt(i / 60); i ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y); }
        ctx.stroke(); ctx.setLineDash([]);
        const t = smooth(k), pos = pt(t), prev = pt(Math.max(0, t - .02));
        for (let i = 0; i < 12; i++) {
          const mt = i / 11;
          if (mt <= t) { const a = pt(mt); ctx.fillStyle = "rgba(166,61,51,.7)"; ctx.beginPath(); ctx.arc(a.x, a.y, 3.5, 0, 7); ctx.fill(); }
        }
        drawPaperPlane(ctx, pos.x, pos.y, Math.max(.55, 1 - k * .35), Math.atan2(pos.y - prev.y, pos.x - prev.x));
        ctx.restore();
      }
      return;
    }
    if (p < .90) {
      const k = smooth((p - .76) / .14);
      desk(ctx, W, H, 1.1);
      const drop = 1 - k;
      drawEnvelope(ctx, lerp(ex - 40, ex, k), lerp(-eh - 30, ey, k), ew, eh, {
        flap: 1 - k * .95, seal: k < .55, stamp: true, postmark: true, color: ec, wax: waxColor(c), card: c
      });
      if (k > .45) {
        const r = smooth((k - .45) / .55);
        drawMiniCard(ctx, cx - cw / 2, lerp(ey, cy - ch / 2 - H * .02, r) - r * H * .12, cw * (.5 + r * .5), ch * (.5 + r * .5), c, img, lerp(0, -.04, r));
      }
      return;
    }
    desk(ctx, W, H, 1.2);
    const k = smooth((p - .90) / .10);
    if (frontCanvas) {
      ctx.save(); ctx.shadowColor = "rgba(45,31,18,.32)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
      const dw = W * .68 * (.94 + k * .06), dh = dw / 1.6;
      ctx.drawImage(frontCanvas, cx - dw / 2, cy - dh / 2 - H * .04, dw, dh);
      ctx.restore();
    } else {
      drawMiniCard(ctx, cx - cw / 2, cy - ch / 2, cw, ch, c, img, -.02);
    }
    ctx.fillStyle = "rgba(51,42,32,.85)"; ctx.textAlign = "center";
    ctx.font = `400 ${Math.round(H * .032)}px "Instrument Serif", Georgia, serif`;
    ctx.fillText("A LITTLE PIECE OF MY JOURNEY, SENT TO YOU.", cx, H * .9);
  }

  function setView(v) {
    stopSeq();
    state.view = v;
    render();
    root.scrollIntoView({ behavior: SV.reduced ? "auto" : "smooth", block: "start" });
  }
  function status(msg, err = false) {
    const el = $(".ps-status", root);
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("is-err", !!err);
  }
  function render() {
    if (state.view === "landing") renderLanding();
    else if (state.view === "editor") renderEditor();
    else if (state.view === "sequence") renderSequence();
    else if (state.view === "collection") renderCollection();
  }

  function stationCardMarkup(c) {
    return `<div class="ps-physcard ${state.flip ? "is-flipped" : ""}" id="psCard" data-side-target="${state.flip ? "back" : "front"}">
      <div class="ps-physcard__inner">
        <div class="ps-physcard__face ps-physcard__face--front"><canvas id="psFront" aria-label="Postcard front preview"></canvas></div>
        <div class="ps-physcard__face ps-physcard__face--back"><canvas id="psBack" aria-label="Postcard back preview"></canvas></div>
      </div>
    </div>`;
  }

  function renderLanding() {
    const heroImg = PHOTO_FOR("01", 0).src || "";
    const hero2 = PHOTO_FOR("09", 0).src || "";
    root.innerHTML = `
      <div class="ps-postoffice">
        <div class="ps-postoffice__glow" aria-hidden="true"></div>
        <div class="ps-postoffice__grain" aria-hidden="true"></div>
        <div class="ps__wrap ps-office">
          <div class="ps-office__plaque">
            <span class="ps-office__emblem">S</span>
            <div><span class="ps-office__mast">SOLIVAGENT POST</span><span class="ps-office__sub">A LETTER FROM MAHARASHTRA · 2027</span></div>
            <span class="ps-office__rule"></span>
          </div>
          <div class="ps-office__hero">
            <div class="ps-office__copy">
              <p class="ps-office__eyebrow">THE POST OFFICE · TWELVE PLACES, ONE YEAR</p>
              <h1 class="ps-office__title" id="studioTitle">Some journeys deserve <em>to be shared.</em></h1>
              <p class="ps-office__lede">Turn a memory from Maharashtra into a postcard for someone special.</p>
              <div class="ps-office__actions">
                <button class="ps-btn ps-btn--gold" type="button" data-act="create">Create a postcard</button>
                <button class="ps-btn ps-btn--outline" type="button" data-act="collection">My postcard collection</button>
                <button class="ps-btn ps-btn--text" type="button" data-act="surprise">Surprise me →</button>
              </div>
              <div class="ps-office__facts"><span>12 DESTINATIONS</span><i></i><span>6 HANDMADE DESIGNS</span><i></i><span>YOUR PHOTOGRAPHS &amp; WORDS</span></div>
            </div>
            <div class="ps-office__scene" aria-hidden="true">
              <div class="ps-desk">
                <div class="ps-desk__lamp"></div>
                <div class="ps-desk__card">
                  <div class="ps-desk__cardimg"><img src="${esc(heroImg)}" alt="" /></div>
                  <div class="ps-desk__cardlabel">Greetings from Bhigwan</div>
                  <span class="ps-desk__cardstamp">MAHARASHTRA<br/>2027</span>
                </div>
                <div class="ps-desk__env">
                  <div class="ps-desk__env-back"></div>
                  <div class="ps-desk__env-pocket"></div>
                  <div class="ps-desk__env-flap"></div>
                  <div class="ps-desk__env-wax">S</div>
                  <div class="ps-desk__env-postmark">SOLIVAGENT POST<br/>MAHARASHTRA</div>
                </div>
                <div class="ps-desk__ink"><img src="${esc(hero2)}" alt="" /></div>
                <div class="ps-desk__pen"></div>
              </div>
            </div>
          </div>
        </div>
        <p class="ps-disclaimer ps-disclaimer--dark">Postcards are created, saved and exported locally in your browser. Nothing is physically mailed or emailed by this site — download your postcard and animation and share them yourself.</p>
      </div>`;
  }

  function renderEditor() {
    const c = state.card, s = station(c.place);
    root.innerHTML = `
      <div class="ps">
        <div class="ps__wrap">
          <div class="ps-head">
            <div>
              <button class="ps-back" type="button" data-act="landing">← Post office</button>
              <h1 class="ps-head__title" id="studioTitle">${state.editingId ? "Edit your" : "Create a"} <em>postcard.</em></h1>
            </div>
            <span class="ps-eyebrow">${s.no} / 12 · ${esc(s.short.toUpperCase())}</span>
          </div>
          <div class="ps-rail" id="psRail">${STAGES.map((name, i) => {
            const n = i + 1;
            return `<button type="button" class="ps-rail__item ${n === state.stage ? "is-active" : ""} ${n < state.stage ? "is-done" : ""}" data-stage="${n}"><b>${String(n).padStart(2, "0")}</b><span>${esc(name)}</span></button>`;
          }).join("")}</div>
          <div class="ps-workspace">
            <div class="ps-preview">
              <div class="ps-preview__mat">${stationCardMarkup(c)}</div>
              <div class="ps-preview__bar">
                <button class="ps-flipbtn ${!state.flip ? "is-on" : ""}" type="button" data-side="front">Front</button>
                <button class="ps-flipbtn ${state.flip ? "is-on" : ""}" type="button" data-side="back">Back</button>
                <span class="ps-preview__hint">Tap card to flip</span>
              </div>
              <div class="ps-caption-bar">
                <div class="ps-caption-bar__dest">${esc(cardTitle(c))}</div>
                <div class="ps-caption-bar__meta">${esc(s.region)} · ${esc(cardDate(c))}</div>
              </div>
            </div>
            <div class="ps-stagepanel" id="psStagePanel"></div>
          </div>
          <p class="ps-disclaimer">Created and downloaded locally in your browser. No physical post or email is sent by this site.</p>
        </div>
      </div>`;
    renderStage();
    bindPreview();
    redrawPreview();
  }

  function renderStage() {
    const panel = $("#psStagePanel");
    if (!panel) return;
    const c = state.card, s = station(c.place);
    $$(".ps-rail__item").forEach(b => {
      const n = Number(b.dataset.stage);
      b.classList.toggle("is-active", n === state.stage);
      b.classList.toggle("is-done", n < state.stage);
    });
    if (window.innerWidth <= 1080 && state.view === "editor") {
      requestAnimationFrame(() => $("#psRail")?.scrollIntoView({ behavior: SV.reduced ? "auto" : "smooth", block: "start" }));
    }
    if (state.stage === 1) {
      const dests = STATIONS.map(st => `
        <button type="button" class="ps-destcard ${c.place === st.no ? "is-on" : ""}" data-dest="${st.no}" aria-pressed="${c.place === st.no}">
          <img src="${esc(PHOTO_FOR(st.no, 0).thumb || PHOTO_FOR(st.no, 0).src)}" alt="" loading="lazy" />
          <span class="ps-destcard__veil"></span>
          <span class="ps-destcard__meta"><b>${st.no} · ${st.monthShort.toUpperCase()}</b><span>${esc(st.short)}</span><small>${esc(st.region)}</small></span>
        </button>`).join("");
      const photos = [0, 1, 2, 3, 4, 5].map(i => {
        const p = PHOTO_FOR(c.place, i), key = "destination:" + i;
        return `<button type="button" class="ps-phototile ${c.photo === key ? "is-on" : ""}" data-photo="${key}" aria-label="Use destination photo ${i + 1}" aria-pressed="${c.photo === key}"><img src="${esc(p.thumb || p.src)}" alt="" loading="lazy" /></button>`;
      }).join("");
      const mems = (SV.state.memories || []).map(m => `
        <button type="button" class="ps-phototile ${c.photo === "memory:" + m.id ? "is-on" : ""}" data-photo="memory:${esc(m.id)}" aria-label="Use scrapbook photograph from ${esc(station(m.place || "01").short)}" aria-pressed="${c.photo === "memory:" + m.id}"><img src="${esc(m.thumbUrl || m.url || m.src)}" alt="" loading="lazy" /></button>`).join("");
      panel.innerHTML = `
        <div class="ps-panel">
          <div class="ps-panel__head"><span class="ps-panel__k">STEP 01</span><h2>Choose your memory.</h2><p>Begin with a place from the year, then pick the photograph that carries it.</p></div>
          <div class="ps-panel__label">Where were you?</div>
          <div class="ps-destgrid">${dests}</div>
          <div class="ps-panel__label">Choose a photograph <span>${esc(s.name)}</span></div>
          <div class="ps-photos">${photos}${mems}</div>
          <div class="ps-phototools">
            <label class="ps-btn ps-btn--sm">Upload your photo<input type="file" id="psUpload" accept="image/*" hidden /></label>
            <button class="ps-btn ps-btn--sm" type="button" data-act="reset-photo">Use destination photo</button>
          </div>
          <div class="ps-field"><span>Framing · drag the photograph to reposition</span>
            <div class="ps-cropbox" id="psCrop"><img id="psCropImg" alt="" /><div class="ps-cropgrid"></div></div>
            <input class="ps-slider" id="psZoom" type="range" min="1" max="2.4" step="0.02" value="${clamp(c.zoom || 1.15, 1, 2.4)}" aria-label="Photo zoom" />
          </div>
          <div class="ps-panel__foot"><button class="ps-btn ps-btn--gold" type="button" data-act="next">Continue to design →</button></div>
        </div>`;
      bindStep1();
    } else if (state.stage === 2) {
      panel.innerHTML = `
        <div class="ps-panel">
          <div class="ps-panel__head"><span class="ps-panel__k">STEP 02</span><h2>Design your postcard.</h2><p>Each style uses your chosen memory — pick the one that feels right.</p></div>
          <div class="ps-tplgrid" id="psTplGrid">${TEMPLATES.map(t => `
            <button type="button" class="ps-tplcard ${c.design === t.key ? "is-on" : ""}" data-tpl="${t.key}" aria-pressed="${c.design === t.key}">
              <span class="ps-tplcard__art"><canvas class="ps-tplcard__canvas" data-tpl-preview="${t.key}"></canvas></span>
              <span class="ps-tplcard__meta"><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span>
            </button>`).join("")}</div>
          <div class="ps-panel__foot">
            <button class="ps-btn ps-btn--sm" type="button" data-stage-go="1">← Back</button>
            <button class="ps-btn ps-btn--gold" type="button" data-act="next">Continue to message →</button>
          </div>
        </div>`;
      bindStep2();
      const img = state.photoObj && state.photoKey === imageKey(c) ? state.photoObj : null;
      if (img) paintTemplatePreviews(img);
      else loadCardImage(c).then(im => { state.photoObj = im; state.photoKey = imageKey(c); paintTemplatePreviews(im); });
    } else if (state.stage === 3) {
      const dateOptions = DATE_MONTHS.map(m => `<option value="${m} 2027" ${cardDate(c) === `${m} 2027` ? "selected" : ""}>${m} 2027</option>`).join("");
      panel.innerHTML = `
        <div class="ps-panel">
          <div class="ps-panel__head"><span class="ps-panel__k">STEP 03</span><h2>Write your message.</h2><p>Front title &amp; caption, and a note on the back. Flip the card to see each side.</p></div>
          <div class="ps-field"><label for="psTitle">Postcard title <small>front</small></label><input class="ps-input" id="psTitle" maxlength="90" value="${esc(c.title || "")}" placeholder="${esc(s.name)}" /></div>
          <div class="ps-field"><label for="psCaption">Short caption <small>front</small></label><input class="ps-input" id="psCaption" maxlength="160" value="${esc(c.caption || "")}" placeholder="${esc(s.summary)}" /></div>
          <div class="ps-field"><label for="psMessage">Your message <small>back · tap “Back” to watch it appear</small></label><textarea class="ps-textarea" id="psMessage" maxlength="420" placeholder="Wish you were here…">${esc(c.message || "")}</textarea></div>
          <div class="ps-row">
            <div class="ps-field"><label for="psTo">To</label><input class="ps-input" id="psTo" maxlength="80" value="${esc(c.to || "")}" placeholder="Someone special" /></div>
            <div class="ps-field"><label for="psFrom">From</label><input class="ps-input" id="psFrom" maxlength="80" value="${esc(c.from || "")}" placeholder="Your name" /></div>
          </div>
          <details class="ps-disclosure" ${state.advOpen ? "open" : ""} id="psAdv">
            <summary>Finishing details <small>stamp, handwriting, date &amp; flourishes</small></summary>
            <div class="ps-disclosure__body">
              <div class="ps-row">
                <div class="ps-field"><label for="psDate">Date</label><select class="ps-select" id="psDate"><option value="">Use destination month</option>${dateOptions}</select></div>
                <div class="ps-field"><label for="psType">Handwriting</label><select class="ps-select" id="psType">${TYPE_STYLES.map(t => `<option value="${t}" ${c.type === t ? "selected" : ""}>${t}</option>`).join("")}</select></div>
              </div>
              <div class="ps-field"><span>Postage stamp</span><div class="ps-chips">${STAMP_STYLES.map(st => `<button type="button" class="ps-chip ${c.stamp === st ? "is-on" : ""}" data-stamp="${st}">${st}</button>`).join("")}</div></div>
            </div>
          </details>
          <div class="ps-panel__foot">
            <button class="ps-btn ps-btn--sm" type="button" data-stage-go="2">← Back</button>
            <button class="ps-btn ps-btn--gold" type="button" data-act="next">Continue to envelope →</button>
          </div>
        </div>`;
      bindStep3();
    } else {
      const envSwatches = ENVELOPE_COLORS.map(e => `<button type="button" class="ps-swatch ${c.envelope === e.key ? "is-on" : ""}" data-env="${e.key}" title="${e.name}" aria-label="${e.name} envelope" aria-pressed="${c.envelope === e.key}" style="--sw:${e.base}"></button>`).join("");
      const waxSwatches = WAX_COLORS.map(w => `<button type="button" class="ps-swatch ps-swatch--wax ${c.wax === w.key ? "is-on" : ""}" data-wax="${w.key}" title="${w.name}" aria-label="${w.name} wax seal" aria-pressed="${c.wax === w.key}" style="--sw:${w.fill}"></button>`).join("");
      const ec = envColor(c), wc = waxColor(c);
      panel.innerHTML = `
        <div class="ps-panel">
          <div class="ps-panel__head"><span class="ps-panel__k">STEP 04</span><h2>Prepare to send.</h2><p>Choose an envelope and seal, then send your postcard on its way.</p></div>
          <div class="ps-envelopepreview" id="psEnvPreview" style="--env-base:${ec.base};--env-deep:${ec.deep};--env-edge:${ec.edge};--wax-fill:${wc.fill};--wax-edge:${wc.edge}">
            <div class="ps-envelopepreview__back"></div>
            <div class="ps-envelopepreview__card"><canvas id="psEnvCard"></canvas></div>
            <div class="ps-envelopepreview__pocket"></div>
            <div class="ps-envelopepreview__crease"></div>
            <div class="ps-envelopepreview__flap"></div>
            <div class="ps-envelopepreview__wax">S</div>
            <div class="ps-envelopepreview__stamp">MAHARASHTRA<br/><b>${s.no}</b><br/>2027</div>
            <div class="ps-envelopepreview__postmark">SOLIVAGENT POST<br/>${s.monthShort.toUpperCase()} 2027<br/>${esc(s.short.toUpperCase())}</div>
          </div>
          <div class="ps-row ps-sendfields">
            <div class="ps-field"><label for="psSendTo">To <small>optional</small></label><input class="ps-input" id="psSendTo" maxlength="80" value="${esc(c.to || "")}" placeholder="Someone special" /></div>
            <div class="ps-field"><label for="psSendFrom">From <small>optional</small></label><input class="ps-input" id="psSendFrom" maxlength="80" value="${esc(c.from || "")}" placeholder="Your name" /></div>
          </div>
          <div class="ps-field"><span>Envelope paper</span><div class="ps-swatches">${envSwatches}</div></div>
          <div class="ps-field"><span>Wax seal</span><div class="ps-swatches">${waxSwatches}</div></div>
          <div class="ps-panel__foot ps-panel__foot--stack">
            <button class="ps-btn ps-btn--terra ps-btn--lg" type="button" data-act="send">Seal my postcard →</button>
            <div class="ps-panel__subfoot">
              <button class="ps-btn ps-btn--sm" type="button" data-act="save-draft">Save to collection</button>
              <button class="ps-btn ps-btn--sm ps-btn--ghost" type="button" data-act="memorabilia">Add to travel memorabilia</button>
              <button class="ps-btn ps-btn--sm ps-btn--ghost" type="button" data-stage-go="3">← Back</button>
            </div>
          </div>
          <div class="ps-status" role="status"></div>
        </div>`;
      bindStep4();
      const cv = $("#psEnvCard");
      if (cv) {
        const img = state.photoObj && state.photoKey === imageKey(c) ? state.photoObj : null;
        const draw = im => { cv.width = 480; cv.height = 300; drawFront(cv.getContext("2d"), 480, 300, c, im); };
        if (img) draw(img); else loadCardImage(c).then(im => { state.photoObj = im; state.photoKey = imageKey(c); draw(im); });
      }
    }
  }

  function bindPreview() {
    const card = $("#psCard");
    card?.addEventListener("click", () => {
      state.flip = !state.flip;
      card.classList.toggle("is-flipped", state.flip);
      $$(".ps-flipbtn").forEach(x => x.classList.toggle("is-on", (x.dataset.side === "back") === state.flip));
      SFX.flip();
    });
    $$("[data-side]").forEach(b => b.addEventListener("click", () => {
      state.flip = b.dataset.side === "back";
      $("#psCard")?.classList.toggle("is-flipped", state.flip);
      $$(".ps-flipbtn").forEach(x => x.classList.toggle("is-on", (x.dataset.side === "back") === state.flip));
      SFX.flip();
    }));
    const front = $("#psFront");
    let sx = 0;
    front?.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
    front?.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 55) { state.flip = dx < 0; $("#psCard")?.classList.toggle("is-flipped", state.flip); $$(".ps-flipbtn").forEach(x => x.classList.toggle("is-on", (x.dataset.side === "back") === state.flip)); SFX.flip(); }
    }, { passive: true });
  }
  function bindStep1() {
    $$("[data-dest]").forEach(b => b.addEventListener("click", () => {
      const no = b.dataset.dest;
      if (state.card.place === no) return;
      SFX.paper();
      const old = state.card.customSrc;
      state.card.place = no;
      state.card.photo = "destination:0";
      state.card.customSrc = "";
      releaseUrl(old);
      delete state.card.uploadBlob;
      const sh = sharedFor(no);
      state.card.title = "";
      state.card.caption = "";
      state.card.date = sh.date;
      state.card.message = sh.note.slice(0, 420);
      renderEditor();
    }));
    $$("[data-photo]").forEach(b => b.addEventListener("click", () => {
      const key = b.dataset.photo;
      if (!key.startsWith("destination:") && !key.startsWith("memory:") && state.card.customSrc !== key) {
        releaseUrl(state.card.customSrc);
        state.card.customSrc = key;
      }
      state.card.photo = key;
      SFX.paper();
      $$("[data-photo]").forEach(x => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", String(on)); });
      redrawPreview();
    }));
    $("#psUpload")?.addEventListener("change", async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const blob = await downscaleFile(f, 1600, .88);
        const url = trackUrl(URL.createObjectURL(blob));
        releaseUrl(state.card.customSrc);
        state.card.customSrc = url;
        state.card.photo = "upload";
        state.card.uploadBlob = blob;
        state.memCache.delete(imageKey(state.card));
        SFX.paper();
        $$("[data-photo]").forEach(x => { const on = x.dataset.photo === "upload"; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", String(on)); });
        status("Your photograph added.");
        redrawPreview();
      } catch (err) { status("Could not read image: " + (err.message || "error"), true); }
    });
    const crop = $("#psCrop");
    if (crop) {
      let dragging = false;
      const move = e => {
        if (!dragging) return;
        const r = crop.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        state.card.cropX = clamp(.5 + (pt.clientX - r.left - r.width / 2) / (r.width * .6), 0, 1);
        state.card.cropY = clamp(.5 + (pt.clientY - r.top - r.height / 2) / (r.height * .6), 0, 1);
        applyCropTransform();
      };
      crop.addEventListener("pointerdown", e => { dragging = true; crop.classList.add("is-grabbing"); crop.setPointerCapture(e.pointerId); move(e); });
      crop.addEventListener("pointermove", move);
      const end = () => { if (!dragging) return; dragging = false; crop.classList.remove("is-grabbing"); redrawPreview(); };
      crop.addEventListener("pointerup", end);
      crop.addEventListener("pointercancel", end);
    }
    $("#psZoom")?.addEventListener("input", e => { state.card.zoom = parseFloat(e.target.value); applyCropTransform(); redrawPreview(); });
  }
  function bindStep2() {
    $$("[data-tpl]").forEach(b => b.addEventListener("click", () => {
      state.card.design = b.dataset.tpl; SFX.write();
      $$("[data-tpl]").forEach(x => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", String(on)); });
      redrawPreview();
    }));
  }
  function bindStep3() {
    const bindText = (id, key, cb) => {
      const el = $("#" + id);
      if (!el) return;
      el.addEventListener("input", () => { state.card[key] = el.value; if (cb) cb(); });
    };
    bindText("psTitle", "title", () => { redrawPreview(); const d = $(".ps-caption-bar__dest"); if (d) d.textContent = cardTitle(state.card); });
    bindText("psCaption", "caption", redrawPreview);
    bindText("psMessage", "message", redrawPreview);
    bindText("psTo", "to", redrawPreview);
    bindText("psFrom", "from", redrawPreview);
    $("#psDate")?.addEventListener("change", e => { state.card.date = e.target.value; redrawPreview(); });
    $("#psType")?.addEventListener("change", e => { state.card.type = e.target.value; redrawPreview(); });
    $$("[data-stamp]").forEach(b => b.addEventListener("click", () => {
      state.card.stamp = b.dataset.stamp; SFX.stamp();
      $$("[data-stamp]").forEach(x => x.classList.toggle("is-on", x === b));
      redrawPreview();
    }));
    $("#psAdv")?.addEventListener("toggle", e => { state.advOpen = e.target.open; });
  }
  function bindStep4() {
    const sync = (id, key) => {
      const el = $("#" + id);
      if (!el) return;
      el.addEventListener("input", () => { state.card[key] = el.value; redrawPreview(); });
    };
    sync("psSendTo", "to");
    sync("psSendFrom", "from");
    $$("[data-env]").forEach(b => b.addEventListener("click", () => {
      state.card.envelope = b.dataset.env; SFX.paper();
      const ec = envColor(state.card), wc = waxColor(state.card);
      const pv = $("#psEnvPreview");
      if (pv) { pv.style.setProperty("--env-base", ec.base); pv.style.setProperty("--env-deep", ec.deep); pv.style.setProperty("--env-edge", ec.edge); }
      $$("[data-env]").forEach(x => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", String(on)); });
    }));
    $$("[data-wax]").forEach(b => b.addEventListener("click", () => {
      state.card.wax = b.dataset.wax; SFX.seal();
      const wc = waxColor(state.card);
      const pv = $("#psEnvPreview");
      if (pv) { pv.style.setProperty("--wax-fill", wc.fill); pv.style.setProperty("--wax-edge", wc.edge); }
      $$("[data-wax]").forEach(x => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", String(on)); });
    }));
  }

  function downscaleFile(file, maxSide = 1600, quality = .86) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => b ? res(b) : rej(new Error("encode failed")), "image/jpeg", quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode failed")); };
      img.src = url;
    });
  }

  function saveCard(silent = false) {
    const c = state.card;
    return loadCardImage(c).then(img => {
      const meta = {
        id: state.editingId || c.id || "",
        place: c.place, created: c.created || Date.now(),
        to: c.to, design: c.design, title: c.title, caption: c.caption, date: c.date,
        thumb: thumbDataURL(c, img)
      };
      const blob = c.uploadBlob || null;
      return SV.savePostcard(meta, { card: JSON.parse(JSON.stringify(Object.assign({}, c, { customSrc: "", uploadBlob: null }))), photoBlob: blob }).then(saved => {
        state.editingId = saved.id;
        c.id = saved.id;
        if (!silent) status("Saved to Letters From My Journey.");
        SFX.stamp();
        return saved;
      });
    }).catch(err => { if (!silent) status("Save failed: " + (err.message || "error"), true); return null; });
  }

  function renderSequence() {
    const c = state.card;
    root.innerHTML = `
      <div class="ps ps-seq">
        <div class="ps__wrap">
          <div class="ps-head">
            <div>
              <button class="ps-back" type="button" data-act="editor">← Back to editing</button>
              <h1 class="ps-head__title" id="studioTitle">Fold, seal &amp; <em>send.</em></h1>
            </div>
            <span class="ps-eyebrow">${esc(station(c.place).short.toUpperCase())} · ${esc(cardDate(c).toUpperCase())}</span>
          </div>
          <div class="ps-seq-stage">
            <canvas class="ps-seq-canvas" id="psSeqCanvas"></canvas>
            <div class="ps-seq-beat" id="psSeqLabel"></div>
            <div class="ps-seq-caption" id="psSeqCaption"></div>
          </div>
          <div class="ps-seq-progress"><div class="ps-seq-progress__fill" id="psSeqFill"></div></div>
          <div class="ps-seq-controls">
            <button class="ps-btn ps-btn--gold" type="button" data-act="continue">Play mailing animation</button>
            <button class="ps-btn" type="button" data-act="pause">Pause</button>
            <button class="ps-btn" type="button" data-act="replay">Replay</button>
            <button class="ps-btn ps-btn--ghost" type="button" data-act="skip">Skip animation</button>
          </div>
          <div id="psSeqFinal" hidden>
            <div class="ps-seq-final__rule"></div>
            <div class="ps-eyebrow">YOUR POSTCARD IS READY TO SHARE</div>
            <h2 class="ps-seq-final__title">A little piece of my journey, <em>sent to you.</em></h2>
            <div class="ps-office__actions ps-seq-final__actions">
              <button class="ps-btn ps-btn--gold" type="button" data-act="download-png">Download postcard</button>
              <button class="ps-btn ps-btn--terra" type="button" data-act="download-gif">Download animation</button>
              <button class="ps-btn ps-btn--outline" type="button" data-act="share">Share</button>
              <button class="ps-btn ps-btn--text" type="button" data-act="another">Create another →</button>
              <button class="ps-btn ps-btn--ghost" type="button" data-act="collection">My postcard collection</button>
            </div>
            <div class="ps-status" style="margin-top:14px" role="status"></div>
            <p class="ps-disclaimer">Downloaded locally — nothing is physically mailed or emailed by this site. Share the downloaded files however you like.</p>
          </div>
        </div>
      </div>`;
    const cv = $("#psSeqCanvas");
    cv.width = 1280; cv.height = 800;
    state.seq.frontCanvas = null;
    state.seq.at = 0;
    state.seq.done = false;
    state.seq.sfx = new Set();
    paintSeq(0);
    loadCardImage(c).then(img => {
      state.photoObj = img;
      state.photoKey = imageKey(c);
      state.seq.frontCanvas = cardFrontCanvas(c, img);
      if (!state.seq.playing) paintSeq(state.seq.at);
    });
  }

  function stopSeq() {
    if (state.seq.raf) cancelAnimationFrame(state.seq.raf);
    state.seq.raf = 0;
    state.seq.playing = false;
  }
  function paintSeq(p) {
    const cv = $("#psSeqCanvas");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    renderSequenceFrame(ctx, cv.width, cv.height, p, state.card, state.photoObj, state.seq.frontCanvas);
    const { label, caption } = sequenceCaption(p);
    const lb = $("#psSeqLabel"), cp = $("#psSeqCaption"), fi = $("#psSeqFill");
    if (lb) { lb.textContent = label; lb.classList.toggle("is-on", !!label); }
    if (cp) { cp.textContent = caption; cp.classList.toggle("is-on", !!caption); }
    if (fi) fi.style.width = (p * 100).toFixed(1) + "%";
    const pause = $('[data-act="pause"]');
    if (pause) pause.textContent = state.seq.playing ? "Pause" : "Play";
  }
  function playSeq(from = 0) {
    stopSeq();
    const dur = SV.reduced ? 3.2 : state.seq.duration;
    state.seq.playing = true;
    state.seq.done = false;
    state.seq.at = from;
    state.seq.start = performance.now() - from * dur * 1000;
    state.seq.sfx = new Set();
    state.seq.raf = requestAnimationFrame(function tick(now) {
      if (!state.seq.playing) return;
      const p = clamp((now - state.seq.start) / (dur * 1000), 0, 1);
      state.seq.at = p;
      paintSeq(p);
      for (const [mark, fn] of [[.08, SFX.paper], [.18, SFX.paper], [.32, SFX.seal], [.4, SFX.stamp], [.46, SFX.whoosh], [.66, SFX.whoosh], [.8, SFX.arrive]]) {
        if (p >= mark && !state.seq.sfx.has(mark)) { state.seq.sfx.add(mark); fn(); }
      }
      if (p < 1) state.seq.raf = requestAnimationFrame(tick);
      else finishSeq();
    });
    paintSeq(from);
  }
  function pauseSeq() {
    if (state.seq.playing) { stopSeq(); paintSeq(state.seq.at); }
    else playSeq(state.seq.at || 0);
  }
  function finishSeq() {
    stopSeq();
    state.seq.at = 1;
    state.seq.done = true;
    paintSeq(1);
    const el = $("#psSeqFinal");
    if (el) el.hidden = false;
    saveCard(true);
  }
  function skipSeq() { paintSeq(1); finishSeq(); }
  function continueSeq() { playSeq(state.seq.at >= 1 ? 0 : state.seq.at || 0); }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function slug(c = state.card) {
    const s = station(c.place);
    return `solivagent-postcard-${s.no}-${s.short.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  }
  async function downloadCardPNG(c) {
    const img = await loadCardImage(c);
    const cv = cardFrontCanvas(c, img);
    const blob = await new Promise(res => cv.toBlob(res, "image/png"));
    downloadBlob(blob, slug(c) + ".png");
  }
  async function downloadPNG() {
    try { await downloadCardPNG(state.card); status("Postcard downloaded as PNG."); }
    catch (err) { status("Download failed: " + (err.message || "error"), true); }
  }
  async function downloadGIF() {
    if (state.exportGif.busy || typeof window.encodeGIFStream !== "function") return;
    state.exportGif.busy = true; state.exportGif.cancelling = false;
    try {
      const img = await loadCardImage(state.card);
      const front = cardFrontCanvas(state.card, img);
      const W = 640, H = 400, frames = 48, delayCs = 26;
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      status(`Rendering animation… 0/${frames}`);
      const res = await window.encodeGIFStream({
        width: W, height: H, frameCount: frames, delayCs, box: 40,
        renderFrame: k => {
          renderSequenceFrame(ctx, W, H, k / (frames - 1), state.card, img, front);
          return ctx.getImageData(0, 0, W, H);
        },
        onProgress: (done, total) => status(`Rendering animation… ${done}/${total}`),
        isCancelled: () => state.exportGif.cancelling
      });
      if (res.cancelled || !res.blob) status("Animation export cancelled.");
      else { downloadBlob(res.blob, slug() + "-animation.gif"); status("Animation downloaded as GIF."); SFX.stamp(); }
    } catch (err) { status("GIF export failed: " + (err.message || "error"), true); }
    finally { state.exportGif.busy = false; }
  }
  async function shareCard() {
    try {
      const img = await loadCardImage(state.card);
      const cv = cardFrontCanvas(state.card, img);
      const blob = await new Promise(res => cv.toBlob(res, "image/png"));
      const file = new File([blob], slug() + ".png", { type: "image/png" });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "A postcard from Maharashtra", text: cardTitle(state.card) });
        status("Shared.");
      } else if (navigator.share) {
        await navigator.share({ title: "A postcard from Maharashtra", text: `${cardTitle(state.card)} — made in Solivagent Post.` });
        status("Shared.");
      } else {
        downloadBlob(blob, slug() + ".png");
        status("Sharing is not available here — downloaded the postcard instead.");
      }
    } catch (err) {
      if (err && err.name !== "AbortError") status("Share unavailable — use Download postcard.", true);
    }
  }

  function renderCollection() {
    const items = (SV.state.postcards || []).slice().sort((a, b) => b.created - a.created);
    const cards = items.map(m => {
      const st = station(m.place);
      return `
        <article class="ps-letter" data-id="${esc(m.id)}">
          <div class="ps-letter__art"><img src="${esc(m.thumb || "")}" alt="Postcard to ${esc(m.to || "someone")}" loading="lazy" /><span class="ps-letter__postmark">${st.no}<br/>${esc(st.monthShort.toUpperCase())}</span></div>
          <div class="ps-letter__body">
            <div class="ps-letter__eyebrow">${esc(st.short.toUpperCase())} · ${esc(m.month || st.month).toUpperCase()} · ${esc((m.design || "").replace(/-/g, " "))}</div>
            <h3 class="ps-letter__title">${esc(cardTitle(Object.assign({}, state.card, { title: m.title, place: m.place })))}</h3>
            <div class="ps-letter__meta">${esc(new Date(m.created).toLocaleDateString())}${m.to ? " · To " + esc(m.to) : ""}</div>
          </div>
          <div class="ps-letter__actions">
            <button class="ps-btn ps-btn--sm ps-btn--gold" type="button" data-item="open">Open</button>
            <button class="ps-btn ps-btn--sm" type="button" data-item="edit">Edit</button>
            <button class="ps-btn ps-btn--sm" type="button" data-item="duplicate">Duplicate</button>
            <button class="ps-btn ps-btn--sm" type="button" data-item="download">Download</button>
            <button class="ps-btn ps-btn--sm" type="button" data-item="replay">Replay mailing animation</button>
            <button class="ps-btn ps-btn--sm ps-btn--danger" type="button" data-item="delete">Delete</button>
          </div>
        </article>`;
    }).join("");
    const empty = `
      <div class="ps-empty">
        <div class="ps-empty__seal">S</div>
        <div class="ps-eyebrow">THE LETTER ARCHIVE</div>
        <h2 class="ps-empty__title">No letters yet.</h2>
        <p class="ps-empty__copy">Create your first postcard and it will be kept here in Letters From My Journey — ready to reopen, replay or download anytime.</p>
        <button class="ps-btn ps-btn--gold" type="button" data-act="create">Create a postcard</button>
      </div>`;
    root.innerHTML = `
      <div class="ps">
        <div class="ps__wrap">
          <div class="ps-head">
            <div>
              <button class="ps-back" type="button" data-act="landing">← Post office</button>
              <h1 class="ps-head__title" id="studioTitle">Letters from <em>my journey.</em></h1>
            </div>
            <span class="ps-eyebrow">${items.length} POSTCARD${items.length === 1 ? "" : "S"} KEPT LOCALLY</span>
          </div>
          <div class="ps-collection">${cards || ""}</div>
          ${items.length ? "" : empty}
          <div class="ps-status" role="status"></div>
          <p class="ps-disclaimer">Saved locally in this browser. Postcards are not physically mailed or emailed.</p>
        </div>
      </div>`;
    $$("[data-item]").forEach(b => b.addEventListener("click", async () => {
      const id = b.closest(".ps-letter").dataset.id;
      const meta = items.find(x => x.id === id);
      if (!meta) return;
      const rec = await SV.postcardStore.get(id).catch(() => null);
      if (b.dataset.item === "delete") {
        await SV.deletePostcard(id);
        SFX.paper();
        status("Postcard deleted.");
        render();
        return;
      }
      const c = Object.assign(defaultCard(), rec && rec.card ? rec.card : {}, {
        id: meta.id, place: meta.place, design: meta.design, title: meta.title,
        caption: meta.caption, to: meta.to, date: meta.date, created: meta.created
      });
      if (rec && rec.photoBlob && (c.photo === "upload" || c.photo === "memory")) {
        releaseUrl(c.customSrc);
        c.customSrc = trackUrl(URL.createObjectURL(rec.photoBlob));
        c.uploadBlob = rec.photoBlob;
      }
      if (b.dataset.item === "download") {
        try { await downloadCardPNG(c); status("Postcard downloaded as PNG."); }
        catch (err) { status("Download failed: " + (err.message || "error"), true); }
        return;
      }
      if (b.dataset.item === "duplicate") {
        c.id = ""; c.created = Date.now(); c.title = (c.title || station(c.place).name) + " (copy)";
        state.card = c; state.editingId = null; state.flip = false; state.stage = 1;
        setView("editor"); saveCard(true);
        return;
      }
      state.card = c; state.editingId = meta.id; state.flip = false; state.stage = 1;
      if (b.dataset.item === "replay") { setView("sequence"); playSeq(0); }
      else if (b.dataset.item === "open") { setView("sequence"); skipSeq(); }
      else setView("editor");
    }));
  }

  function bindDelegates() {
    root.addEventListener("click", async e => {
      const b = e.target.closest("[data-act], [data-stage-go], [data-stage]");
      if (!b || !root.contains(b)) return;
      if (b.hasAttribute("data-stage-go")) { state.stage = Number(b.dataset.stageGo); SFX.paper(); renderStage(); return; }
      if (b.hasAttribute("data-stage")) {
        const n = Number(b.dataset.stage);
        if (n <= state.stage) { state.stage = n; renderStage(); }
        return;
      }
      const act = b.dataset.act;
      if (act === "landing") setView("landing");
      else if (act === "create") {
        state.card = Object.assign(defaultCard(), { place: "01" });
        state.editingId = null; state.flip = false; state.stage = 1;
        setView("editor");
      } else if (act === "surprise") {
        const st = STATIONS[Math.floor(Math.random() * STATIONS.length)];
        const tpl = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
        state.card = Object.assign(defaultCard(), {
          place: st.no, design: tpl.key,
          photo: "destination:" + Math.floor(Math.random() * 6),
          zoom: 1.15,
          message: "Wish you were here — " + st.short + " was unforgettable."
        });
        state.editingId = null; state.flip = false; state.stage = 1;
        setView("editor");
      } else if (act === "collection") setView("collection");
      else if (act === "editor") setView("editor");
      else if (act === "next") { state.stage = clamp(state.stage + 1, 1, 4); SFX.paper(); renderStage(); }
      else if (act === "reset-photo") {
        state.card.photo = "destination:0"; state.card.customSrc = ""; state.card.uploadBlob = null;
        $$("[data-photo]").forEach(x => { const on = x.dataset.photo === "destination:0"; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", String(on)); });
        redrawPreview();
      } else if (act === "save-draft") await saveCard();
      else if (act === "memorabilia") {
        const saved = await saveCard(true);
        if (saved) {
          SV.addMemorabilia(Object.assign({}, saved, { postcardId: saved.id }));
          status("Added to your travel memorabilia.");
          SFX.stamp();
        }
      } else if (act === "send") {
        state.card.created = state.card.created || Date.now();
        await saveCard(true);
        setView("sequence");
      } else if (act === "continue") continueSeq();
      else if (act === "pause") pauseSeq();
      else if (act === "replay") playSeq(0);
      else if (act === "skip") skipSeq();
      else if (act === "download-png") downloadPNG();
      else if (act === "download-gif") downloadGIF();
      else if (act === "share") shareCard();
      else if (act === "another") {
        state.card = Object.assign(defaultCard(), { place: "01" });
        state.editingId = null; state.flip = false; state.stage = 1;
        setView("editor");
      }
    });
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) stopSeq(); });
  window.addEventListener("pagehide", () => { stopSeq(); state.objectUrls.forEach(releaseUrl); });
  SV.on(reason => { if (reason === "memories" && state.view === "editor" && state.stage === 1) renderStage(); });
  window.SVPostcardStudio = { setView, state, saveCard, renderSequenceFrame, sequenceCaption, TEMPLATES };
  bindDelegates();
  render();
})();
