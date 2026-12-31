(() => {
  "use strict";

  const PHI = SV.PHI;
  const reduced = SV.reduced;
  const lowPower = (navigator.connection && navigator.connection.saveData) || (navigator.hardwareConcurrency || 8) <= 4;
  const manifest = { count: 355, fps: 3, duration: 118.349 };
  const KEY = SV.KEY;
  const store = SV.store;
  const state = {
    frame: 1, drawnFrame: 0, p: 0, dir: 1, no: "01", index: 0,
    get planned() { return SV.state.planned; },
    get visited() { return SV.state.visited; },
    get memories() { return SV.state.memories; },
    get notes() { return SV.state.notes; },
    season: "all", sheetNo: "01", sheetTimer: null, sheetPaused: false,
    journeyVisible: true, loading: true, loadStarted: performance.now()
  };
  const escapeHTML = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const imgCache = new Map();

  function loadImage(src) {
    if (imgCache.has(src)) return imgCache.get(src);
    const img = new Image();
    img.decoding = "async";
    const promise = new Promise((res, rej) => { img.onload = () => res(img); img.onerror = rej; img.src = src; });
    imgCache.set(src, promise);
    if (imgCache.size > 140) imgCache.delete(imgCache.keys().next().value);
    return promise;
  }

  function resizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.min(Math.round(rect.width * dpr), 4096);
    const h = Math.round(w * (rect.height / rect.width));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return true;
  }
  function drawContain(canvas, img) {
    if (!img || !img.naturalWidth || !resizeCanvas(canvas)) return;
    const c = canvas.getContext("2d");
    c.fillStyle = "#0c1411";
    c.fillRect(0, 0, canvas.width, canvas.height);
    const s = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    c.imageSmoothingQuality = "high";
    c.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }
  function drawCover(canvas, img) {
    if (!img || !img.naturalWidth || !resizeCanvas(canvas)) return;
    const c = canvas.getContext("2d");
    const s = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    c.imageSmoothingQuality = "low";
    c.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }

  class FrameLoader {
    constructor(manifest, onLoad) {
      this.count = manifest.count;
      this.onLoad = onLoad;
      this.hd = new Map();
      this.lq = new Map();
      this.failed = new Set();
      this.inflight = new Set();
      this.queue = [];
      this.target = 1;
      this.dir = 1;
      this.active = true;
      this.maxPending = lowPower ? 3 : 5;
      this.cap = lowPower ? 22 : 40;
      this.lqCap = lowPower ? 60 : 96;
      this.coarseDone = false;
      this.started = performance.now();
    }
    path(tier, n) {
      const f = String(clamp(n, 1, this.count)).padStart(4, "0");
      return tier === "hd" ? `frames_hd/f_${f}.webp` : `frames_lq/f_${f}.webp`;
    }
    enqueue(tier, n, front = false) {
      const key = `${tier}:${clamp(n, 1, this.count)}`;
      const store = tier === "hd" ? this.hd : this.lq;
      if (store.has(Number(key.slice(3))) || this.inflight.has(key) || this.failed.has(key)) return;
      if (front) this.queue.unshift(key);
      else this.queue.push(key);
    }
    dedupe() {
      const seen = new Set();
      this.queue = this.queue.filter(k => {
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }
    setTarget(n, dir) {
      this.target = clamp(n, 1, this.count);
      this.dir = dir || this.dir;
      const t = this.target, ahead = this.dir >= 0 ? 1 : -1;
      this.queue.length = 0;
      this.enqueue("lq", t, true);
      this.enqueue("hd", t, true);
      if (!this.coarseDone) {
        for (let i = 1; i <= this.count; i += 24) this.enqueue("lq", i);
        this.coarseDone = true;
      }
      for (const off of [ahead, -ahead, ahead * 2, -ahead * 2, ahead * 3, ahead * 4, -ahead * 3]) {
        this.enqueue("lq", t + off);
      }
      for (const off of [ahead, -ahead, ahead * 2, ahead * 3, -ahead * 2, ahead * 4, ahead * 6, -ahead * 4, ahead * 8, ahead * 12]) {
        this.enqueue("hd", t + off);
      }
      this.dedupe();
      if (this.active) this.pump();
    }
    pump() {
      if (!this.active) return;
      while (this.inflight.size < this.maxPending && this.queue.length) {
        const key = this.queue.shift();
        const [tier, sn] = key.split(":");
        const n = Number(sn);
        if (this.inflight.has(key)) continue;
        this.inflight.add(key);
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          this.inflight.delete(key);
          (tier === "hd" ? this.hd : this.lq).set(n, img);
          this.trim(tier);
          this.onLoad();
        };
        img.onerror = () => {
          this.inflight.delete(key);
          this.failed.add(key);
          this.onLoad();
        };
        img.src = this.path(tier, n);
      }
    }
    trim(tier) {
      const map = tier === "hd" ? this.hd : this.lq;
      const cap = tier === "hd" ? this.cap : this.lqCap;
      if (map.size <= cap) return;
      const entries = [...map.keys()].sort((a, b) => Math.abs(b - this.target) - Math.abs(a - this.target));
      for (const k of entries) {
        if (map.size <= cap) break;
        if (Math.abs(k - this.target) > 8) map.delete(k);
      }
    }
    setActive(v) {
      this.active = v;
      if (v) this.pump();
    }
    best(n) {
      const t = clamp(n, 1, this.count);
      if (this.hd.has(t)) return { img: this.hd.get(t), tier: "hd", dist: 0 };
      if (this.lq.has(t)) return { img: this.lq.get(t), tier: "lq", dist: 0 };
      let best = null;
      for (const [map, tier] of [[this.hd, "hd"], [this.lq, "lq"]]) {
        for (const [k, img] of map) {
          const d = Math.abs(k - t);
          if (!best || d < best.dist - (tier === "hd" && best.tier === "lq" ? 2 : 0)) {
            best = { img, tier, dist: d };
          }
        }
      }
      return best || { img: null, tier: "none", dist: Infinity };
    }
  }

  const ambienceCanvas = $("ambience");
  const filmCanvas = $("canvas");
  let currentFilmImg = null;
  let imageSeq = 0;

  function clearLoading() {
    if (!state.loading) return;
    state.loading = false;
    $("loading").classList.add("is-done");
  }
  function paintFrame() {
    if (state.loading && performance.now() - state.loadStarted > 1400) clearLoading();
    const { img, tier, dist } = loader.best(state.frame);
    if (!img || dist > 48) return;
    if (!img._svId) img._svId = ++imageSeq;
    const key = `${state.frame}:${tier}:${img._svId}`;
    if (key === state.drawnKey) return;
    state.drawnKey = key;
    state.drawnFrame = dist === 0 ? state.frame : -1;
    currentFilmImg = img;
    drawContain(filmCanvas, img);
    if (tier === "hd" || !state.paintedAmbience) {
      drawCover(ambienceCanvas, img);
      state.paintedAmbience = true;
    }
    if (state.loading && ((tier === "hd" && dist === 0) || loader.hd.size >= 4)) clearLoading();
  }

  let paintPending = false, scrollPending = false;
  const loader = new FrameLoader(manifest, () => { schedulePaint(); });
  function schedulePaint() {
    if (paintPending) return;
    paintPending = true;
    requestAnimationFrame(() => { paintPending = false; paintFrame(); });
  }
  function scheduleScroll() {
    if (scrollPending) return;
    scrollPending = true;
    requestAnimationFrame(() => { scrollPending = false; scrollUpdate(); });
  }

  const audio = {
    ctx: null, buffer: null, master: null, src: null, srcGain: null, timer: null, wanted: false,
    positionSec: 0, lastCtxTime: 0, rate: 1, level: 0.28, status: "off",
    async enable() {
      this.wanted = true;
      if (this.status === "loading") return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.status = "unavailable"; updateSoundUI(); return; }
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
      }
      if (!this.buffer) {
        this.status = "loading";
        updateSoundUI();
        try {
          const res = await fetch("audio.m4a");
          if (!res.ok) throw new Error("audio fetch");
          this.buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
        } catch {
          this.buffer = null;
          this.status = "unavailable";
          updateSoundUI();
          return;
        }
      }
      await this.ctx.resume();
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.level, t, 0.4);
      if (!this.src) this.startSource(clamp(state.p * this.buffer.duration, 0, this.buffer.duration - 0.5));
      this.status = "on";
      clearInterval(this.timer);
      this.timer = setInterval(() => this.sync(), 100);
      updateSoundUI();
    },
    startSource(offset) {
      const t = this.ctx.currentTime;
      const s = this.ctx.createBufferSource();
      s.buffer = this.buffer;
      s.loop = true;
      s.connect(this.master);
      s.start(t, clamp(offset, 0, Math.max(0, this.buffer.duration - 0.1)));
      this.src = s;
      this.srcGain = null;
      this.positionSec = offset;
      this.lastCtxTime = t;
      this.rate = 1;
    },
    reseek(offset) {
      if (!this.ctx || !this.buffer || this.status === "off") return;
      const t = this.ctx.currentTime;
      const old = this.src, oldGain = this.srcGain;
      if (old) {
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(1, t);
        og.gain.linearRampToValueAtTime(0, t + 0.28);
        try { old.disconnect(); } catch (_) {}
        old.connect(og);
        og.connect(this.master);
        setTimeout(() => {
          try { old.stop(); } catch (_) {}
          try { old.disconnect(); } catch (_) {}
          try { og.disconnect(); } catch (_) {}
        }, 360);
      }
      if (oldGain) setTimeout(() => { try { oldGain.disconnect(); } catch (_) {} }, 380);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0, t);
      ng.gain.linearRampToValueAtTime(1, t + 0.28);
      ng.connect(this.master);
      const s = this.ctx.createBufferSource();
      s.buffer = this.buffer;
      s.loop = true;
      s.connect(ng);
      s.start(t, clamp(offset, 0, Math.max(0, this.buffer.duration - 0.1)));
      this.src = s;
      this.srcGain = ng;
      this.positionSec = offset;
      this.lastCtxTime = t;
      this.rate = 1;
    },
    disable() {
      this.wanted = false;
      this.status = "off";
      clearInterval(this.timer);
      this.timer = null;
      if (this.ctx && this.master) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(0, t, 0.06);
      }
      const src = this.src, sg = this.srcGain;
      this.src = null;
      this.srcGain = null;
      setTimeout(() => {
        try { if (src) src.stop(); } catch (_) {}
        try { if (src) src.disconnect(); } catch (_) {}
        try { if (sg) sg.disconnect(); } catch (_) {}
      }, 180);
      updateSoundUI();
    },
    sync() {
      if (document.hidden || this.status !== "on" || !this.ctx || !this.buffer || !this.src) return;
      const t = this.ctx.currentTime;
      const dt = clamp(t - this.lastCtxTime, 0, 0.25);
      this.lastCtxTime = t;
      this.positionSec = (this.positionSec + dt * this.rate) % this.buffer.duration;
      const target = state.p * this.buffer.duration;
      let delta = target - this.positionSec;
      if (delta > this.buffer.duration / 2) delta -= this.buffer.duration;
      if (delta < -this.buffer.duration / 2) delta += this.buffer.duration;
      if (Math.abs(delta) > 8) {
        this.reseek(target);
      } else {
        const desired = clamp(1 + delta * 0.5, 0.75, 1.3);
        this.rate = desired;
        this.src.playbackRate.setTargetAtTime(desired, t, 0.25);
      }
      const inFilm = scrollY < $("journey").offsetHeight - innerHeight * 0.5;
      this.master.gain.setTargetAtTime(inFilm ? this.level : 0.11, t, 0.6);
    }
  };
  function updateSoundUI() {
    const btn = $("soundBtn");
    const on = audio.status === "on";
    btn.setAttribute("aria-pressed", String(on));
    $("soundLabel").textContent = audio.status === "unavailable" ? "Sound n/a" : on ? "Sound on" : "Sound off";
  }

  function makeMotes() {
    const box = $("motes");
    const n = reduced ? 0 : 28;
    for (let i = 0; i < n; i++) {
      const m = document.createElement("span");
      m.className = "mote";
      m.style.left = `${Math.random() * 100}%`;
      m.style.top = `${20 + Math.random() * 80}%`;
      const sz = 2 + Math.random() * 2.5;
      m.style.width = `${sz}px`;
      m.style.height = `${sz}px`;
      m.style.animationDuration = `${9 + Math.random() * 12}s`;
      m.style.animationDelay = `${-Math.random() * 18}s`;
      box.appendChild(m);
    }
  }

  function buildMonths() {
    const nav = $("months");
    STATIONS.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "month";
      b.dataset.no = s.no;
      b.dataset.index = String(i);
      b.textContent = s.monthShort;
      b.setAttribute("aria-label", `${s.month} — ${s.name}`);
      b.addEventListener("click", () => {
        const journey = $("journey");
        const p = (i + 0.5) / 12;
        window.scrollTo({ top: journey.offsetTop + p * (journey.offsetHeight - innerHeight), behavior: reduced ? "auto" : "smooth" });
      });
      nav.appendChild(b);
    });
  }

  const chapterSlideshow = {
    a: $("chSlideA"), b: $("chSlideB"), dots: $("chDots"), idx: 0, timer: null,
    stop() { clearInterval(this.timer); this.timer = null; },
    resume(no) {
      this.stop();
      if (!reduced && !document.hidden) this.timer = setInterval(() => this.next(no || state.no), 3600);
    },
    set(no) {
      this.stop();
      this.idx = 0;
      this.dots.innerHTML = "";
      for (let i = 0; i < 6; i++) this.dots.appendChild(document.createElement("i"));
      const first = photoFor(no, 0).src;
      this.a.src = first;
      this.a.alt = photoFor(no, 0).alt || STATIONS.find(s => s.no === no)?.name || "";
      this.a.classList.add("is-on");
      this.b.classList.remove("is-on");
      this.markDots();
      this.resume(no);
    },
    next(no) {
      const nextIdx = (this.idx + 1) % 6;
      const incoming = nextIdx % 2 === 0 ? this.a : this.b;
      const outgoing = nextIdx % 2 === 0 ? this.b : this.a;
      incoming.src = photoFor(no, nextIdx).src;
      incoming.alt = photoFor(no, nextIdx).alt || "";
      incoming.classList.add("is-on");
      outgoing.classList.remove("is-on");
      this.idx = nextIdx;
      this.markDots();
    },
    markDots() {
      [...this.dots.children].forEach((d, i) => {
        d.classList.toggle("is-done", i < this.idx);
        d.classList.toggle("is-active", i === this.idx);
      });
    }
  };

  function updateChapter(index, force = false) {
    const s = STATIONS[index];
    if (!s) return;
    if (!force && state.no === s.no) return;
    state.no = s.no;
    state.index = index;
    document.documentElement.style.setProperty("--accent", s.accent);
    document.documentElement.style.setProperty("--accent-rgb", s.accentRgb);
    $("chNum").textContent = s.no;
    $("hudNo").textContent = s.no;
    $("hudPlace").textContent = s.name;
    $("chMonth").textContent = `${s.month.toUpperCase()} · ${s.season.toUpperCase()}`;
    $("chName").textContent = s.name;
    $("chMarathi").textContent = s.marathi;
    $("chSummary").textContent = s.summary;
    $("chRegion").textContent = `${s.district} · ${s.coords}`;
    $("chapterOpen").onclick = () => openSheet(s.no);
    $("chapterSave").textContent = state.planned.has(s.no) ? "In my 2027 ✓" : "Add to my 2027 +";
    const ch = document.querySelector(".chapter");
    ch.classList.remove("is-switching");
    void ch.offsetWidth;
    ch.classList.add("is-switching");
    chapterSlideshow.set(s.no);
    document.querySelectorAll(".month").forEach(b => {
      const i = Number(b.dataset.index);
      b.classList.toggle("is-active", i === index);
      b.classList.toggle("is-past", i < index);
    });
    $("monthsGlow").style.left = `${(index / STATIONS.length) * 100}%`;
    setAtlasHover();
  }

  function setAtlasHover(no) {
    const active = no || state.no;
    document.querySelectorAll(".atlas__marker").forEach(m => m.classList.toggle("is-active", m.dataset.no === active));
    document.querySelectorAll(".atlas__item").forEach(m => m.classList.toggle("is-active", m.dataset.no === active));
  }

  function scrollUpdate() {
    const journey = $("journey");
    const max = Math.max(1, journey.offsetHeight - innerHeight);
    const local = clamp(scrollY - journey.offsetTop, 0, max);
    state.p = local / max;
    const newFrame = clamp(1 + Math.round(state.p * (manifest.count - 1)), 1, manifest.count);
    if (newFrame !== state.frame) state.dir = Math.sign(newFrame - state.frame) || state.dir;
    const frameChanged = newFrame !== state.frame;
    state.frame = newFrame;
    const index = Math.min(STATIONS.length - 1, Math.floor(state.p * STATIONS.length));
    updateChapter(index);
    const minutes = Math.round(6 * 60 + state.p * 12 * 60);
    $("hudClock").textContent = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    $("sunDot").style.left = `${state.p * 100}%`;
    const lead = $("intro");
    const fade = 1 - smoothstep(0.004, 0.038, state.p);
    lead.style.opacity = String(fade);
    lead.style.transform = `translateY(${(1 - fade) * -18}px)`;
    $("stageLayout").style.opacity = String(smoothstep(0.008, 0.05, state.p));
    $("hud").dataset.mode = local < max - innerHeight * 0.45 ? "film" : "page";
    const docMax = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    $("progressFill").style.width = `${clamp(scrollY / docMax, 0, 1) * 100}%`;
    if (frameChanged) loader.setTarget(state.frame, state.dir);
    paintFrame();
    audio.sync();
    const closing = $("closing");
    if (closing) {
      const cr = closing.getBoundingClientRect();
      if (cr.top < innerHeight && cr.bottom > 0) {
        const prog = clamp((innerHeight - cr.top) / (innerHeight + cr.height), 0, 1);
        $("closingImage").style.transform = `scale(${1.12 - prog * 0.08}) translateY(${(prog - 0.5) * 24}px)`;
      }
    }
  }

  function buildSeasonFilters() {
    const seasons = [...new Set(STATIONS.map(s => s.season))];
    const wrap = $("seasonFilters");
    const mk = (val, label) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `filter${state.season === val ? " is-active" : ""}`;
      b.textContent = label;
      b.addEventListener("click", () => { state.season = val; buildSeasonFilters(); buildYearGrid(); });
      wrap.appendChild(b);
    };
    wrap.innerHTML = "";
    mk("all", "All twelve");
    seasons.forEach(s => mk(s, s));
  }

  const cardObservers = [];
  const cardTimers = [];
  function buildYearGrid() {
    cardObservers.forEach(o => o.disconnect());
    cardObservers.length = 0;
    cardTimers.forEach(t => t.stop());
    cardTimers.length = 0;
    const grid = $("yearGrid");
    grid.innerHTML = "";
    const items = STATIONS.map((s, i) => ({ s, i })).filter(({ s }) => state.season === "all" || s.season === state.season);
    items.forEach(({ s, i }, order) => {
      const card = document.createElement("article");
      card.className = "place";
      card.style.animationDelay = `${order * 55}ms`;
      card.innerHTML = `
        <div class="place__imgWrap">
          <img class="place__slide is-on" alt="${s.name}" loading="lazy" />
          <img class="place__slide" alt="" loading="lazy" />
          <span class="place__no">${s.no}</span>
          <span class="place__open">Open story ↗</span>
          <div class="place__bar"></div>
        </div>
        <div class="place__head"><span class="place__month">${s.month}</span><span class="place__season">${s.season}</span></div>
        <h3 class="place__name">${s.name}</h3>
        <p class="place__summary">${s.summary}</p>
        <div class="place__foot"><span class="place__region">${s.district}</span><button class="place__save" type="button"></button></div>`;
      const bar = card.querySelector(".place__bar");
      for (let k = 0; k < 6; k++) bar.appendChild(document.createElement("i"));
      const save = card.querySelector(".place__save");
      const syncSave = () => {
        save.textContent = state.planned.has(s.no) ? "In my 2027 ✓" : "+ My 2027";
        save.classList.toggle("is-saved", state.planned.has(s.no));
        card.classList.toggle("is-saved", state.planned.has(s.no));
      };
      syncSave();
      card._syncSave = syncSave;
      save.addEventListener("click", e => { e.stopPropagation(); togglePlanned(s.no); });
      card.addEventListener("click", () => openSheet(s.no));
      grid.appendChild(card);
      const slides = [...card.querySelectorAll(".place__slide")];
      const dots = [...bar.children];
      let idx = 0;
      const set = (n) => {
        idx = n;
        const incoming = n % 2, outgoing = 1 - incoming;
        slides[incoming].src = photoFor(s.no, n).src;
        slides[incoming].alt = photoFor(s.no, n).alt || `${s.name} — photograph ${n + 1}`;
        slides[incoming].classList.add("is-on");
        slides[outgoing].classList.remove("is-on");
        dots.forEach((d, k) => d.classList.toggle("is-active", k === n));
      };
      set(order % 6);
      let timer = null, inView = false;
      const start = () => { if (!timer && !reduced && inView && !document.hidden) timer = setInterval(() => set((idx + 1) % 6), 4200 + (order % 4) * 400); };
      const stop = () => { clearInterval(timer); timer = null; };
      cardTimers.push({ start, stop });
      const io = new IntersectionObserver(entries => {
        inView = !!entries[0].isIntersecting;
        if (inView) start(); else stop();
      }, { rootMargin: "120px" });
      io.observe(card);
      cardObservers.push(io);
    });
  }

  function buildAtlas() {
    $("atlasShape").setAttribute("d", MH_OUTLINE);
    const pts = STATIONS.map(s => `${s.mapX.toFixed(1)},${s.mapY.toFixed(1)}`);
    $("atlasRoute").setAttribute("d", `M ${pts.join(" L ")}`);
    $("atlasRoute").style.setProperty("--route-len", $("atlasRoute").getTotalLength());
    const markers = $("atlasMarkers");
    const list = $("atlasList");
    STATIONS.forEach((s, i) => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "atlas__marker");
      g.dataset.no = s.no;
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", s.mapX); c.setAttribute("cy", s.mapY); c.setAttribute("r", "5");
      const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
      t.setAttribute("x", s.mapX + 9); t.setAttribute("y", s.mapY + 3.5);
      t.textContent = s.no;
      g.append(c, t);
      g.addEventListener("click", () => openSheet(s.no));
      g.addEventListener("mouseenter", () => setAtlasHover(s.no));
      g.addEventListener("mouseleave", () => setAtlasHover());
      markers.appendChild(g);
      const li = document.createElement("li");
      li.className = "atlas__item";
      li.dataset.no = s.no;
      li.innerHTML = `<span class="atlas__itemNo">${s.no}</span><span class="atlas__itemName">${s.name}</span><span class="atlas__itemDistrict">${s.district}</span>`;
      li.addEventListener("click", () => openSheet(s.no));
      li.addEventListener("mouseenter", () => setAtlasHover(s.no));
      li.addEventListener("mouseleave", () => setAtlasHover());
      list.appendChild(li);
    });
    $("atlasCaption").textContent = "12 destinations · 06:00 to 18:00 · scroll down the year to follow the route";
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) { $("atlas").classList.add("is-in"); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe($("atlas"));
  }


  function syncPlannedUI() {
    const chapterSave = $("chapterSave");
    if (chapterSave) chapterSave.textContent = state.planned.has(state.no) ? "In my 2027 ✓" : "Add to my 2027 +";
    document.querySelectorAll(".place").forEach(c => c._syncSave?.());
    const sheetSave = $("sheetSave");
    if (sheetSave) sheetSave.textContent = state.planned.has(state.sheetNo) ? "In my 2027 ✓" : "Add to my 2027";
    const sheetVisited = $("sheetVisited");
    if (sheetVisited) sheetVisited.textContent = state.visited.has(state.sheetNo) ? "Visited ✓" : "Mark visited";
  }
  function togglePlanned(no) { SV.togglePlanned(no); syncPlannedUI(); }
  function toggleVisited(no, date) { SV.toggleVisited(no, date || undefined); syncPlannedUI(); }

  function buildCredits() {
    const wrap = $("creditsGrid");
    STATIONS.forEach(s => {
      PHOTOS[s.no]?.forEach((p, i) => {
        const row = document.createElement("div");
        row.className = "credits__row";
        row.innerHTML = `<a href="${p.source}" target="_blank" rel="noopener noreferrer">${s.no} · ${escapeHTML(p.title)}</a> — ${escapeHTML(p.artist)} · ${p.license}`;
        wrap.appendChild(row);
      });
    });
  }

  const sheet = $("placeDialog");
  const sheetSlides = { a: $("sheetImgA"), b: $("sheetImgB"), idx: 0 };
  let sheetReturnFocus = null;
  function buildSheetThumbs(no) {
    const wrap = $("sheetThumbs");
    if (!wrap) return;
    wrap.innerHTML = "";
    for (let i = 0; i < 6; i++) {
      const p = photoFor(no, i);
      if (!p || !p.thumb) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sheet__thumbBtn";
      b.dataset.thumbIdx = String(i);
      b.setAttribute("aria-label", `Photograph ${i + 1} of 6`);
      b.innerHTML = `<img src="${escapeHTML(p.thumb)}" alt="${escapeHTML(p.alt || "")}" loading="lazy" />`;
      b.addEventListener("click", e => {
        e.stopPropagation();
        showSheetPhoto(no, i);
        startSheetTimer();
      });
      wrap.appendChild(b);
    }
  }
  function updateSheetEstimate(no) {
    const s = STATIONS.find(x => x.no === no);
    const el = $("sheetEstimate");
    if (!s || !el) return;
    const itin = SV.state.itinerary;
    const days = itin.durations[no] ?? defaultDays(s);
    const stay = Math.round(days * itin.stayRate);
    const food = Math.round(days * itin.foodRate * itin.travellers);
    const travellers = itin.travellers;
    el.innerHTML = `<b>Field budget estimate:</b> ${days} day${days === 1 ? "" : "s"} here · stay ₹${stay.toLocaleString("en-IN")} + food ₹${food.toLocaleString("en-IN")} ≈ <b>₹${(stay + food).toLocaleString("en-IN")}</b> for ${travellers} traveller${travellers === 1 ? "" : "s"}.<small>Local stay + food estimate at your book's rates (₹${itin.stayRate}/day stay, ₹${itin.foodRate}/person/day food); road travel is on the Itinerary &amp; Budget pages.</small>`;
  }
  function showSheetPhoto(no, idx) {
    const n = ((idx % 6) + 6) % 6;
    sheetSlides.idx = n;
    state.sheetIdx = n;
    const incoming = n % 2 === 0 ? sheetSlides.a : sheetSlides.b;
    const outgoing = n % 2 === 0 ? sheetSlides.b : sheetSlides.a;
    const p = photoFor(no, n);
    incoming.src = p.src;
    incoming.alt = p.alt || `${STATIONS.find(s => s.no === no)?.name || ""} — photograph ${n + 1}`;
    incoming.classList.add("is-on");
    outgoing.classList.remove("is-on");
    [...$("sheetDots").children].forEach((d, k) => d.classList.toggle("is-active", k === n));
    [...($("sheetThumbs")?.children || [])].forEach((b, k) => b.classList.toggle("is-on", Number(b.dataset.thumbIdx) === n));
    const cr = creditFor(no, n);
    if (cr) {
      const title = cr.source ? `<a href="${escapeHTML(cr.source)}" target="_blank" rel="noopener noreferrer">${escapeHTML(cr.title || "Photograph")}</a>` : escapeHTML(cr.title || "Photograph");
      const lic = cr.licenseUrl ? `<a href="${escapeHTML(cr.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(cr.license || "")}</a>` : escapeHTML(cr.license || "");
      $("sheetCredit").innerHTML = `Photo: ${title} · ${escapeHTML(cr.artist || "")} · ${lic}`;
    } else $("sheetCredit").textContent = "";
  }
  function stopSheetTimer() { clearInterval(state.sheetTimer); state.sheetTimer = null; }
  function startSheetTimer() {
    stopSheetTimer();
    if (!reduced && !state.sheetPaused && !document.hidden) state.sheetTimer = setInterval(() => { if (sheet.open) showSheetPhoto(state.sheetNo, sheetSlides.idx + 1); }, 4000);
  }
  function openSheet(no) {
    const s = STATIONS.find(x => x.no === no);
    if (!s) return;
    if (!sheet.open) sheetReturnFocus = document.activeElement;
    state.sheetNo = no;
    state.sheetPaused = false;
    $("sheetKicker").textContent = `${s.month.toUpperCase()} · ${s.season.toUpperCase()} · ${s.time}`;
    $("sheetName").textContent = s.name;
    $("sheetMarathi").textContent = s.marathi;
    $("sheetSummary").textContent = s.summary;
    $("sheetRegion").textContent = s.district;
    $("sheetBest").textContent = s.best;
    $("sheetDuration").textContent = s.duration;
    $("sheetReach").textContent = s.reach;
    $("sheetTips").textContent = s.tips;
    $("sheetMap").href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.lat + "," + s.lng)}`;
    $("sheetDate").value = state.visited.has(no) || SV.state.visitDates[no] ? (SV.state.visitDates[no] || "") : "";
    $("sheetSave").textContent = state.planned.has(no) ? "In my 2027 ✓" : "Add to my 2027";
    $("sheetVisited").textContent = state.visited.has(no) ? "Visited ✓" : "Mark visited";
    $("sheetDots").innerHTML = "";
    for (let i = 0; i < 6; i++) $("sheetDots").appendChild(document.createElement("i"));
    buildSheetThumbs(no);
    updateSheetEstimate(no);
    showSheetPhoto(no, 0);
    startSheetTimer();
    if (!sheet.open) sheet.showModal();
  }
  function closeSheet() { stopSheetTimer(); if (sheet.open) sheet.close(); }
  window.openFieldGuide = openSheet;

  const lightbox = $("lightbox");
  const lbState = { items: [], idx: 0, returnFocus: null };
  function memoryToLbItem(m) {
    const s = STATIONS.find(x => x.no === m.place);
    return {
      src: m.data || m.src || "", alt: m.note || m.caption || "A memory",
      title: s ? `${s.month} · ${s.short}${m.date ? " · " + m.date : ""}` : "A memory",
      credit: m.caption || m.note || "Your journal", creditUrl: ""
    };
  }
  function normalizeLbItem(it) {
    if (typeof it === "string") return { src: it, title: "", credit: "", alt: "" };
    if (it && !it.src && it.data) return memoryToLbItem(it);
    return { src: it?.src || "", alt: it?.alt || it?.title || "", title: it?.title || "", credit: it?.credit || "", creditUrl: it?.creditUrl || "" };
  }
  function renderLightbox() {
    const it = lbState.items[lbState.idx];
    if (!it) return;
    const multi = lbState.items.length > 1;
    $("lightboxImg").src = it.src;
    $("lightboxImg").alt = it.alt || "";
    $("lightboxTitle").textContent = it.title || "";
    const creditEl = $("lightboxCredit");
    if (it.creditUrl) creditEl.innerHTML = `<a href="${escapeHTML(it.creditUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(it.credit || "Source & licence")}</a>`;
    else creditEl.textContent = it.credit || "";
    $("lightboxCount").textContent = multi ? `${lbState.idx + 1} / ${lbState.items.length}` : "";
    $("lightboxPrev").hidden = !multi;
    $("lightboxNext").hidden = !multi;
  }
  function openLightbox(itemsOrSingle, index = 0) {
    const arr = (Array.isArray(itemsOrSingle) ? itemsOrSingle : [itemsOrSingle]).map(normalizeLbItem).filter(x => x.src);
    if (!arr.length) return;
    if (!lightbox.open) lbState.returnFocus = document.activeElement;
    lbState.items = arr;
    lbState.idx = clamp(index, 0, arr.length - 1);
    renderLightbox();
    if (!lightbox.open) lightbox.showModal();
  }
  function openLightboxStation(no, idx = 0) {
    const s = STATIONS.find(x => x.no === no);
    if (!s) return;
    const items = Array.from({ length: 6 }, (_, i) => {
      const p = photoFor(no, i), cr = creditFor(no, i);
      return {
        src: p.src, alt: p.alt || `${s.name} — photograph ${i + 1}`,
        title: `${s.month} · ${s.name}${p.title ? " · " + p.title : ""}`,
        credit: cr ? `${cr.artist} · ${cr.license}` : "",
        creditUrl: cr?.source || ""
      };
    });
    openLightbox(items, ((idx % 6) + 6) % 6);
  }
  function openLightboxMemory(m, list = null) {
    const items = Array.isArray(list) && list.length ? list.map(memoryToLbItem) : [memoryToLbItem(m)];
    const idx = Array.isArray(list) ? Math.max(0, list.indexOf(m)) : 0;
    openLightbox(items, idx);
  }
  function stepLightbox(d) {
    if (lbState.items.length < 2) return;
    lbState.idx = (lbState.idx + d + lbState.items.length) % lbState.items.length;
    renderLightbox();
  }
  window.SVLightbox = openLightbox;


  function bindEvents() {
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", () => {
      state.drawnKey = "";
      paintFrame();
      if (currentFilmImg) drawCover(ambienceCanvas, currentFilmImg);
    }, { passive: true });
    const journeyIO = new IntersectionObserver(entries => {
      state.journeyVisible = entries[0].isIntersecting;
      loader.setActive(state.journeyVisible && !document.hidden);
      if (state.journeyVisible) { scheduleScroll(); schedulePaint(); }
    }, { rootMargin: "160px" });
    journeyIO.observe($("journey"));

    $("soundBtn").addEventListener("click", () => {
      if (audio.status === "off" || audio.status === "unavailable") audio.enable();
      else audio.disable();
    });

    $("chapterSave").addEventListener("click", () => togglePlanned(state.no));
    const closeSheetNow = () => { stopSheetTimer(); if (sheet.open) sheet.close(); };
    $("closePlace").addEventListener("click", closeSheetNow);
    sheet.addEventListener("click", e => { if (e.target === sheet) closeSheetNow(); });
    sheet.addEventListener("close", () => {
      stopSheetTimer();
      const back = sheetReturnFocus;
      sheetReturnFocus = null;
      if (back && document.contains(back) && typeof back.focus === "function") {
        try { back.focus({ preventScroll: true }); } catch (_) {}
      }
    });
    $("sheetMedia").addEventListener("mouseenter", () => { state.sheetPaused = true; stopSheetTimer(); });
    $("sheetMedia").addEventListener("mouseleave", () => { state.sheetPaused = false; startSheetTimer(); });
    $("sheetSave").addEventListener("click", () => togglePlanned(state.sheetNo));
    $("sheetVisited").addEventListener("click", () => {
      toggleVisited(state.sheetNo, $("sheetDate").value);
      if (state.visited.has(state.sheetNo)) $("sheetDate").value = SV.state.visitDates[state.sheetNo] || $("sheetDate").value;
    });
    $("sheetDate").addEventListener("change", e => {
      SV.setVisitDate(state.sheetNo, e.target.value);
      syncPlannedUI();
    });
    $("sheetNotes").addEventListener("click", () => {
      const no = state.sheetNo;
      closeSheetNow();
      const i = STATIONS.findIndex(x => x.no === no);
      window.SVBook?.goToPage(5 + 2 * Math.max(0, i));
      $("my-year")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    });
    const sheetBook = $("sheetOpenBook");
    if (sheetBook) sheetBook.addEventListener("click", () => {
      const no = state.sheetNo;
      closeSheetNow();
      window.SVBook?.openChapter(no);
    });

    $("chapterGallery").addEventListener("click", () => openLightboxStation(state.no, chapterSlideshow.idx));
    document.querySelector(".chapter__slideshow").addEventListener("click", () => openLightboxStation(state.no, chapterSlideshow.idx));
    $("sheetMedia").addEventListener("click", () => openLightboxStation(state.sheetNo, sheetSlides.idx));
    $("lightboxClose").addEventListener("click", () => lightbox.close());
    $("lightboxPrev").addEventListener("click", () => stepLightbox(-1));
    $("lightboxNext").addEventListener("click", () => stepLightbox(1));
    lightbox.addEventListener("click", e => { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener("close", () => {
      const back = lbState.returnFocus;
      lbState.returnFocus = null;
      if (back && document.contains(back) && typeof back.focus === "function") {
        try { back.focus({ preventScroll: true }); } catch (_) {}
      }
    });
    document.addEventListener("keydown", e => {
      if (!lightbox.open) return;
      if (e.key === "ArrowLeft" && lbState.items.length > 1) { e.preventDefault(); stepLightbox(-1); }
      else if (e.key === "ArrowRight" && lbState.items.length > 1) { e.preventDefault(); stepLightbox(1); }
      else if (e.key === "Escape") { e.preventDefault(); lightbox.close(); }
    });

    const openBookLink = document.querySelector('.closing__actions a[href="#my-year"]');
    if (openBookLink) openBookLink.addEventListener("click", e => { e.preventDefault(); window.SVBook?.open(); });
    SV.on(reason => {
      syncPlannedUI();
      if (sheet.open && reason === "itinerary") updateSheetEstimate(state.sheetNo);
    });

    document.addEventListener("visibilitychange", () => {
      loader.setActive(state.journeyVisible && !document.hidden);
      if (document.hidden) {
        chapterSlideshow.stop();
        cardTimers.forEach(t => t.stop());
        stopSheetTimer();
        if (audio.ctx && audio.ctx.state === "running" && audio.status === "on") audio.ctx.suspend();
      } else {
        chapterSlideshow.resume(state.no);
        cardTimers.forEach(t => t.start());
        if (state.sheetNo && sheet.open) startSheetTimer();
        if (audio.ctx && audio.ctx.state === "suspended" && audio.wanted && audio.status === "on") audio.ctx.resume();
        scheduleScroll();
        schedulePaint();
      }
    });
  }

  function initReveals() {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach(el => io.observe(el));
  }

  async function init() {
    makeMotes();
    buildMonths();
    buildSeasonFilters();
    buildYearGrid();
    buildAtlas();
    buildCredits();
    syncPlannedUI();
    initReveals();
    bindEvents();
    updateSoundUI();
    updateChapter(0, true);
    $("closingImage").src = photoFor("12", 0).src;
    loader.setTarget(state.frame, state.dir);
    scheduleScroll();
    setTimeout(clearLoading, 6500);
  }
  init();
})();
