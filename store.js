(() => {
  "use strict";

  const PHI = (1 + Math.sqrt(5)) / 2;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KEY = {
    planned: "sv27:planned", visited: "sv27:visited", memories: "sv27:memories",
    notes: "sv27:notes", visitDates: "sv27:visitDates", cover: "sv27:cover",
    itinerary: "sv27:itinerary", album: "sv27:album", postcard: "sv27:postcard",
    postcards: "sv27:postcards", memorabilia: "sv27:memorabilia"
  };
  const VALID_NOS = new Set(STATIONS.map(s => s.no));
  const LAYOUTS = ["classic-editorial", "golden-ratio", "full-bleed-cinematic", "vintage-travel-album", "minimal-photo-journal"];
  const DESIGNS = ["classic", "botanical", "linen", "midnight"];
  const POSTCARD_THEMES = ["paper", "forest", "sand"];

  const store = {
    read(k, fallback) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fallback; } catch { return fallback; } },
    write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
  };

  const defaultDateFor = (no) => {
    const idx = Math.max(0, STATIONS.findIndex(s => s.no === no));
    return `2027-${String(idx + 1).padStart(2, "0")}-15`;
  };

  const validNoSet = (arr) => Array.isArray(arr) ? arr.filter(x => VALID_NOS.has(x)) : [];
  function normalizeStationOrder(arr) {
    const seen = new Set();
    const out = [];
    (Array.isArray(arr) ? arr : []).forEach(no => { if (VALID_NOS.has(no) && !seen.has(no)) { seen.add(no); out.push(no); } });
    STATIONS.forEach(s => { if (!seen.has(s.no)) { seen.add(s.no); out.push(s.no); } });
    return out;
  }
  function sanitizeDurations(obj) {
    const out = {};
    if (obj && typeof obj === "object") {
      for (const [k, v] of Object.entries(obj)) {
        const n = Number(v);
        if (VALID_NOS.has(k) && Number.isFinite(n) && n >= 0.25 && n <= 60) out[k] = Math.round(n * 100) / 100;
      }
    }
    return out;
  }
  function sanitizeChecklist(obj) {
    const out = {};
    if (obj && typeof obj === "object") {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          out[k] = {};
          for (const [ik, iv] of Object.entries(v)) out[k][String(ik).slice(0, 120)] = !!iv;
        } else {
          out[String(k).slice(0, 120)] = !!v;
        }
      }
    }
    return out;
  }

  const defaultCover = () => ({
    name: "", title: "A YEAR OF JOURNEYS", year: "2027",
    photo: (PHOTOS["01"] && PHOTOS["01"][0]) ? PHOTOS["01"][0].src : "", design: "classic"
  });
  const defaultItinerary = () => ({
    order: STATIONS.map(s => s.no),
    startLocation: "Mumbai",
    companions: "Solo",
    travellers: 1,
    transportRate: 12,
    stayRate: 1800,
    foodRate: 900,
    roadFactor: 1.25,
    budget: 45000,
    durations: {},
    checklist: {}
  });
  const defaultPostcard = () => ({
    source: "destination", place: "01", to: "", from: "",
    message: "One book. Twelve destinations. A thousand memories. A journey that belongs to you.",
    theme: "paper", captions: true, enabledKeys: null
  });

  function mergeItinerary(base, patch) {
    const out = Object.assign({}, base);
    if (patch && typeof patch === "object") {
      const numKeys = ["transportRate", "stayRate", "foodRate", "roadFactor", "budget"];
      Object.keys(patch).forEach(k => {
        if (k === "durations" || k === "checklist") return;
        if (patch[k] !== undefined) out[k] = patch[k];
      });
      numKeys.forEach(k => {
        const n = Number(out[k]);
        out[k] = Number.isFinite(n) && n >= 0 ? n : base[k];
      });
      out.travellers = Math.max(1, Math.min(50, Math.round(Number(out.travellers) || 1)));
      out.roadFactor = Math.min(3, Math.max(1, Number(out.roadFactor) || 1.25));
      out.startLocation = String(out.startLocation ?? "Mumbai").slice(0, 80);
      out.companions = String(out.companions ?? "Solo").slice(0, 60);
      out.durations = sanitizeDurations(Object.assign({}, base.durations, patch.durations || {}));
      out.checklist = sanitizeChecklist(Object.assign({}, base.checklist, patch.checklist || {}));
      out.order = normalizeStationOrder(out.order);
    } else {
      out.durations = sanitizeDurations(out.durations);
      out.checklist = sanitizeChecklist(out.checklist);
      out.order = normalizeStationOrder(out.order);
    }
    return out;
  }

  const savedItin = store.read(KEY.itinerary, {});
  const state = {
    planned: new Set(validNoSet(store.read(KEY.planned, []))),
    visited: new Set(validNoSet(store.read(KEY.visited, []))),
    visitDates: {},
    notes: {},
    cover: Object.assign(defaultCover(), store.read(KEY.cover, {})),
    itinerary: mergeItinerary(defaultItinerary(), savedItin),
    album: Object.assign({ layout: "classic-editorial", order: [] }, store.read(KEY.album, {})),
    postcard: Object.assign(defaultPostcard(), store.read(KEY.postcard, {})),
    postcards: Array.isArray(store.read(KEY.postcards, [])) ? store.read(KEY.postcards, []) : [],
    memorabilia: Array.isArray(store.read(KEY.memorabilia, [])) ? store.read(KEY.memorabilia, []) : [],
    memories: []
  };
  if (!DESIGNS.includes(state.cover.design)) state.cover.design = "classic";
  if (!LAYOUTS.includes(state.album.layout)) state.album.layout = "classic-editorial";
  state.album.order = Array.isArray(state.album.order) ? [...new Set(state.album.order.filter(x => typeof x === "string"))] : [];
  if (!POSTCARD_THEMES.includes(state.postcard.theme)) state.postcard.theme = "paper";
  if (!["destination", "memories", "mixed"].includes(state.postcard.source)) state.postcard.source = "destination";
  if (!VALID_NOS.has(state.postcard.place)) state.postcard.place = "01";
  if (!Array.isArray(state.postcard.enabledKeys)) state.postcard.enabledKeys = null;

  const rawDates = store.read(KEY.visitDates, {});
  if (rawDates && typeof rawDates === "object") {
    for (const [k, v] of Object.entries(rawDates)) if (VALID_NOS.has(k) && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) state.visitDates[k] = v;
  }
  const rawNotes = store.read(KEY.notes, {});
  if (rawNotes && typeof rawNotes === "object") {
    for (const [k, v] of Object.entries(rawNotes)) if (VALID_NOS.has(k) && typeof v === "string") state.notes[k] = v;
  }

  const listeners = new Set();
  let quotaNotifyPending = false;
  function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function emit(reason) {
    for (const fn of [...listeners]) {
      try { fn(reason); } catch (err) { console.error("SV listener error:", err); }
    }
  }
  function persist() {
    const ok = [
      store.write(KEY.planned, [...state.planned]),
      store.write(KEY.visited, [...state.visited]),
      store.write(KEY.visitDates, state.visitDates),
      store.write(KEY.notes, state.notes),
      store.write(KEY.cover, state.cover),
      store.write(KEY.itinerary, state.itinerary),
      store.write(KEY.album, state.album),
      store.write(KEY.postcard, state.postcard),
      store.write(KEY.postcards, state.postcards),
      store.write(KEY.memorabilia, state.memorabilia)
    ].every(Boolean);
    if (!ok && !quotaNotifyPending) {
      quotaNotifyPending = true;
      setTimeout(() => { quotaNotifyPending = false; emit("quota"); }, 0);
    }
    return ok;
  }

  const blobs = new Map();
  const revokeUrls = (m) => {
    if (m && typeof m.data === "string" && m.data.startsWith("blob:")) { try { URL.revokeObjectURL(m.data); } catch (_) {} }
    if (m && typeof m.thumb === "string" && m.thumb.startsWith("blob:")) { try { URL.revokeObjectURL(m.thumb); } catch (_) {} }
  };
  const dbRecord = (memory, blob, thumb) => ({
    id: memory.id, place: memory.place, date: memory.date || "", note: memory.note || "",
    shareable: memory.shareable !== false, created: memory.created || Date.now(),
    layout: memory.layout || "", caption: memory.caption || "", blob, thumb: thumb || blob
  });

  const journal = {
    db: null, _openP: null, _loadP: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      if (this._openP) return this._openP;
      this._openP = new Promise((res, rej) => {
        if (!("indexedDB" in window)) { rej(new Error("IndexedDB not supported")); return; }
        const req = indexedDB.open("solivagent-journal", 2);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("memories")) db.createObjectStore("memories", { keyPath: "id" });
          if (!db.objectStoreNames.contains("postcards")) db.createObjectStore("postcards", { keyPath: "id" });
        };
        req.onsuccess = () => { this.db = req.result; res(this.db); };
        req.onerror = () => { this._openP = null; rej(req.error || new Error("IndexedDB open failed")); };
        req.onblocked = () => { this._openP = null; rej(new Error("IndexedDB upgrade blocked")); };
      }).catch(err => { this._openP = null; throw err; });
      return this._openP;
    },
    tx(mode, fn) {
      return this.open().then(db => new Promise((res, rej) => {
        const t = db.transaction("memories", mode);
        const s = t.objectStore("memories");
        const out = fn(s);
        t.oncomplete = () => res(out && "result" in out ? out.result : out);
        t.onerror = () => rej(t.error || new Error("IndexedDB transaction failed"));
        t.onabort = () => rej(t.error || new Error("IndexedDB transaction aborted"));
      }));
    },
    put(rec) { return this.tx("readwrite", s => s.put(rec)); },
    del(id) { return this.tx("readwrite", s => s.delete(id)); },
    all() { return this.tx("readonly", s => s.getAll()); },
    clear() { return this.tx("readwrite", s => s.clear()); },
    attach(rec) {
      if (!rec || !rec.blob) return null;
      const existing = state.memories.find(x => x.id === rec.id);
      if (existing) {
        revokeUrls(existing);
        existing.place = rec.place || existing.place;
        existing.date = rec.date ?? existing.date;
        existing.note = rec.note ?? existing.note;
        existing.shareable = rec.shareable !== false;
        existing.layout = rec.layout || existing.layout || "";
        if (rec.caption !== undefined) existing.caption = rec.caption;
        existing.data = URL.createObjectURL(rec.blob);
        existing.thumb = URL.createObjectURL(rec.thumb || rec.blob);
        blobs.set(rec.id, { blob: rec.blob, thumb: rec.thumb || rec.blob });
        return existing;
      }
      const m = {
        id: rec.id, place: VALID_NOS.has(rec.place) ? rec.place : "01",
        date: rec.date || defaultDateFor(rec.place || "01"), note: rec.note || "",
        shareable: rec.shareable !== false, created: rec.created || Date.now(),
        layout: rec.layout || "", caption: rec.caption || "",
        data: URL.createObjectURL(rec.blob),
        thumb: URL.createObjectURL(rec.thumb || rec.blob)
      };
      blobs.set(m.id, { blob: rec.blob, thumb: rec.thumb || rec.blob });
      state.memories.push(m);
      return m;
    },
    async add(memory, blob, thumb, opts = {}) {
      const found = state.memories.find(x => x.id === memory.id);
      if (found && !opts.allowExisting) return found;
      const clean = {
        id: memory.id, place: VALID_NOS.has(memory.place) ? memory.place : "01",
        date: memory.date || defaultDateFor(memory.place || "01"), note: memory.note || "",
        shareable: memory.shareable !== false, created: memory.created || Date.now(),
        layout: memory.layout || "", caption: memory.caption || ""
      };
      const rec = dbRecord(clean, blob, thumb);
      await this.put(rec);
      const m = found || clean;
      if (found) { revokeUrls(found); Object.assign(found, clean); }
      m.data = URL.createObjectURL(blob);
      m.thumb = URL.createObjectURL(thumb || blob);
      if (!found) state.memories.push(m);
      blobs.set(m.id, { blob, thumb: thumb || blob });
      syncAlbumOrder();
      persist();
      if (!opts.silent) emit("memories");
      return m;
    },
    async update(memory) {
      if (!memory || !memory.id) return null;
      const pair = blobs.get(memory.id);
      if (pair) {
        try {
          await this.put(dbRecord(memory, pair.blob, pair.thumb));
        } catch (err) {
          console.warn("Journal update could not be persisted:", err && err.message);
        }
      }
      persist();
      emit("memories");
      return memory;
    },
    async remove(id) {
      try { await this.del(id); } catch (err) { console.warn("Journal delete could not reach IndexedDB:", err && err.message); }
      const idx = state.memories.findIndex(x => x.id === id);
      if (idx >= 0) {
        revokeUrls(state.memories[idx]);
        state.memories.splice(idx, 1);
      }
      blobs.delete(id);
      state.album.order = state.album.order.filter(x => x !== id);
      persist();
      emit("memories");
    },
    load() {
      if (this._loadP) return this._loadP;
      this._loadP = (async () => {
        try {
          const recs = await this.all();
          recs.sort((a, b) => (a.created || 0) - (b.created || 0));
          state.memories.forEach(revokeUrls);
          state.memories.length = 0;
          blobs.clear();
          recs.forEach(rec => this.attach(rec));
          syncAlbumOrder();
          await this.migrate();
          persist();
          emit("memories");
        } catch (err) {
          this._loadP = null;
          console.warn("Local journal storage unavailable:", err.message || err);
        }
      })();
      return this._loadP;
    },
    async migrate() {
      const legacy = store.read(KEY.memories, null);
      if (!Array.isArray(legacy) || !legacy.length) return;
      for (const m of legacy) {
        if (!m || typeof m.data !== "string" || !m.data.startsWith("data:image/")) continue;
        try {
          const blob = await (await fetch(m.data)).blob();
          const thumb = await downscaleBlob(blob, 480, 0.75);
          const created = Date.parse(m.date || "") || Date.now();
          await this.add({ id: m.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, place: m.place || "01",
            date: m.date || defaultDateFor(m.place || "01"), note: m.note || "",
            shareable: m.shareable !== false, created }, blob, thumb, { silent: true });
        } catch (_) {}
      }
      try { localStorage.removeItem(KEY.memories); } catch (_) {}
    },
    toDataURL(blob) {
      return new Promise((res, rej) => {
        const r = new FileReader();
        r.onerror = () => rej(new Error("Could not encode photo"));
        r.onload = () => res(r.result);
        r.readAsDataURL(blob);
      });
    }
  };

  const postcardStore = {
    tx(mode, fn) {
      return journal.open().then(db => new Promise((res, rej) => {
        const t = db.transaction("postcards", mode);
        const s = t.objectStore("postcards");
        const out = fn(s);
        t.oncomplete = () => res(out && "result" in out ? out.result : out);
        t.onerror = () => rej(t.error || new Error("Postcard transaction failed"));
        t.onabort = () => rej(t.error || new Error("Postcard transaction aborted"));
      }));
    },
    put(rec) { return this.tx("readwrite", s => s.put(rec)); },
    get(id) { return this.tx("readonly", s => s.get(id)); },
    all() { return this.tx("readonly", s => s.getAll()); },
    del(id) { return this.tx("readwrite", s => s.delete(id)); },
    clear() { return this.tx("readwrite", s => s.clear()); }
  };

  function normalizePostcardMeta(meta) {
    const s = STATIONS.find(x => x.no === meta.place) || STATIONS[0];
    return {
      id: String(meta.id || ""),
      place: s.no,
      month: s.month,
      created: Number(meta.created) || Date.now(),
      to: String(meta.to || "").slice(0, 80),
      design: String(meta.design || "classic-travel").slice(0, 40),
      title: String(meta.title || "").slice(0, 120),
      caption: String(meta.caption || "").slice(0, 200),
      date: String(meta.date || "").slice(0, 24),
      thumb: typeof meta.thumb === "string" ? meta.thumb : ""
    };
  }

  function savePostcard(meta, record) {
    const clean = normalizePostcardMeta(meta);
    if (!clean.id) clean.id = `pc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const idx = state.postcards.findIndex(x => x.id === clean.id);
    if (idx >= 0) state.postcards[idx] = clean;
    else state.postcards.push(clean);
    state.postcards.sort((a, b) => b.created - a.created);
    persist();
    const payload = Object.assign({}, record || {}, { id: clean.id, meta: clean });
    return postcardStore.put(payload).then(() => { emit("postcards"); return clean; });
  }

  function deletePostcard(id) {
    state.postcards = state.postcards.filter(x => x.id !== id);
    state.memorabilia = state.memorabilia.filter(x => x.postcardId !== id);
    persist();
    return postcardStore.del(id).then(() => { emit("postcards"); });
  }

  function addMemorabilia(meta) {
    const s = STATIONS.find(x => x.no === meta.place) || STATIONS[0];
    const entry = {
      id: "mem-" + (meta.postcardId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      postcardId: String(meta.postcardId || ""),
      place: s.no, month: s.month,
      title: String(meta.title || "").slice(0, 120),
      to: String(meta.to || "").slice(0, 80),
      date: String(meta.date || "").slice(0, 24),
      thumb: typeof meta.thumb === "string" ? meta.thumb : "",
      created: Number(meta.created) || Date.now()
    };
    const idx = state.memorabilia.findIndex(x => x.postcardId === entry.postcardId && entry.postcardId);
    if (idx >= 0) state.memorabilia[idx] = entry;
    else state.memorabilia.push(entry);
    persist();
    emit("memorabilia");
    return entry;
  }

  function downscaleBlob(file, maxSide = 1400, quality = 0.82) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          c.toBlob(b => b ? res(b) : rej(new Error("Could not process this image.")), "image/jpeg", quality);
        } catch (e) { rej(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Could not read this image file.")); };
      img.src = url;
    });
  }

  function syncAlbumOrder() {
    const ids = new Set(state.memories.map(m => m.id));
    state.album.order = state.album.order.filter(id => ids.has(id));
    state.memories.forEach(m => { if (!state.album.order.includes(m.id)) state.album.order.push(m.id); });
  }

  function togglePlanned(no) {
    if (!VALID_NOS.has(no)) return;
    if (state.planned.has(no)) state.planned.delete(no); else state.planned.add(no);
    persist(); emit("planned");
  }
  function toggleVisited(no, date) {
    if (!VALID_NOS.has(no)) return;
    const on = !state.visited.has(no);
    if (on) {
      state.visited.add(no);
      if (!state.planned.has(no)) state.planned.add(no);
      state.visitDates[no] = date || state.visitDates[no] || defaultDateFor(no);
    } else {
      state.visited.delete(no);
      delete state.visitDates[no];
    }
    persist(); emit("visited");
  }
  function setVisitDate(no, date) {
    if (!VALID_NOS.has(no)) return;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) state.visitDates[no] = date; else delete state.visitDates[no];
    persist(); emit("visited");
  }
  function setNote(no, text) {
    if (!VALID_NOS.has(no)) return;
    state.notes[no] = String(text ?? "").slice(0, 4000);
    persist(); emit("notes");
  }
  function setCover(patch) {
    if (!patch || typeof patch !== "object") return;
    const clean = Object.assign({}, patch);
    if (clean.design !== undefined && !DESIGNS.includes(clean.design)) delete clean.design;
    Object.assign(state.cover, clean);
    persist(); emit("cover");
  }
  function setItinerary(patch) {
    state.itinerary = mergeItinerary(state.itinerary, patch || {});
    persist(); emit("itinerary");
  }
  function setAlbum(patch) {
    if (!patch || typeof patch !== "object") return;
    const clean = Object.assign({}, patch);
    if (clean.layout !== undefined && !LAYOUTS.includes(clean.layout)) delete clean.layout;
    Object.assign(state.album, clean);
    if (clean.order !== undefined && Array.isArray(clean.order)) {
      state.album.order = [...new Set(clean.order.filter(x => typeof x === "string"))];
    }
    syncAlbumOrder();
    persist(); emit("album");
  }
  function setPostcard(patch) {
    if (!patch || typeof patch !== "object") return;
    const clean = Object.assign({}, patch);
    if (clean.theme !== undefined && !POSTCARD_THEMES.includes(clean.theme)) delete clean.theme;
    if (clean.source !== undefined && !["destination", "memories", "mixed"].includes(clean.source)) delete clean.source;
    if (clean.place !== undefined && !VALID_NOS.has(clean.place)) delete clean.place;
    Object.assign(state.postcard, clean);
    persist(); emit("postcard");
  }
  function moveAlbum(id, delta) {
    syncAlbumOrder();
    const i = state.album.order.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= state.album.order.length) return;
    const arr = state.album.order;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    persist(); emit("album");
  }
  async function uploadPhoto(file, place = "01", extra = {}) {
    if (!file || !/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type || "")) throw new Error("Choose a JPEG, PNG, WebP, GIF or AVIF image (SVG is not supported).");
    if (file.size > 20 * 1024 * 1024) throw new Error("Please choose an image smaller than 20 MB.");
    const safePlace = VALID_NOS.has(place) ? place : "01";
    let blob = null, thumb = null, lastErr = null;
    const attempts = [[1400, 0.82], [900, 0.7], [640, 0.6]];
    for (const [side, q] of attempts) {
      try {
        blob = await downscaleBlob(file, side, q);
        thumb = await downscaleBlob(blob, 380, 0.7);
        break;
      } catch (e) { lastErr = e; }
    }
    if (!blob) throw lastErr || new Error("Could not process this image.");
    const memory = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      place: safePlace, date: extra.date || defaultDateFor(safePlace), note: extra.note || "",
      shareable: extra.shareable !== false, created: Date.now(), layout: "", caption: extra.caption || ""
    };
    try {
      return await journal.add(memory, blob, thumb);
    } catch (e) {
      if (e && (e.name === "QuotaExceededError" || /quota/i.test(e.message || ""))) {
        try {
          blob = await downscaleBlob(file, 640, 0.6);
          thumb = await downscaleBlob(blob, 320, 0.6);
          return await journal.add(memory, blob, thumb);
        } catch (e2) {
          throw new Error("Device photo storage is full. Export a backup or delete old photographs, then try again.");
        }
      }
      throw new Error("Could not save this photograph on this device: " + ((e && e.message) || e));
    }
  }

  async function exportBackup() {
    const memories = [];
    for (const m of state.memories) {
      const pair = blobs.get(m.id);
      if (!pair) continue;
      memories.push({
        id: m.id, place: m.place, date: m.date, note: m.note || "",
        shareable: m.shareable !== false, created: m.created, layout: m.layout || "", caption: m.caption || "",
        data: await journal.toDataURL(pair.blob),
        thumb: await journal.toDataURL(pair.thumb)
      });
    }
    const postcards = [];
    for (const m of state.postcards) {
      const rec = await postcardStore.get(m.id).catch(() => null);
      let photoData = "";
      if (rec && rec.photoBlob) {
        try { photoData = await journal.toDataURL(rec.photoBlob); } catch (_) { photoData = ""; }
      }
      postcards.push({ meta: m, card: rec && rec.card ? rec.card : null, photoData });
    }
    return {
      app: "SOLIVAGENT 2027 — THE TRAVEL BOOK", version: 5, exportedAt: new Date().toISOString(),
      planned: [...state.planned], visited: [...state.visited], visitDates: state.visitDates,
      notes: state.notes, cover: state.cover, itinerary: state.itinerary, album: state.album,
      postcard: state.postcard, memories, postcards, memorabilia: state.memorabilia
    };
  }

  async function importBackup(data) {
    if (!data || typeof data !== "object") throw new Error("Invalid backup file.");
    if (Array.isArray(data.planned)) state.planned = new Set(validNoSet(data.planned));
    if (Array.isArray(data.visited)) state.visited = new Set(validNoSet(data.visited));
    if (data.visitDates && typeof data.visitDates === "object") {
      state.visitDates = {};
      for (const [k, v] of Object.entries(data.visitDates)) {
        if (VALID_NOS.has(k) && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) state.visitDates[k] = v;
      }
    }
    if (data.notes && typeof data.notes === "object") {
      state.notes = {};
      for (const [k, v] of Object.entries(data.notes)) if (VALID_NOS.has(k) && typeof v === "string") state.notes[k] = v;
    }
    if (data.cover && typeof data.cover === "object") setCover(data.cover);
    if (data.itinerary && typeof data.itinerary === "object") setItinerary(data.itinerary);
    if (data.album && typeof data.album === "object") setAlbum(data.album);
    if (data.postcard && typeof data.postcard === "object") setPostcard(data.postcard);
    persist();

    if (Array.isArray(data.memories)) {
      for (const m of data.memories) {
        if (!m || typeof m.data !== "string" || !m.data.startsWith("data:image/")) continue;
        try {
          const blob = await (await fetch(m.data)).blob();
          const thumb = m.thumb && m.thumb.startsWith("data:image/")
            ? await (await fetch(m.thumb)).blob() : await downscaleBlob(blob, 380, 0.7);
          const id = m.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          await journal.add({
            id, place: m.place || "01", date: m.date || defaultDateFor(m.place || "01"),
            note: m.note || "", shareable: m.shareable !== false,
            created: m.created || Date.now(), layout: m.layout || "", caption: m.caption || ""
          }, blob, thumb, { allowExisting: true, silent: true });
        } catch (err) {
          console.warn("Skipped one memory in backup:", err && err.message);
        }
      }
    }
    if (Array.isArray(data.postcards)) {
      for (const p of data.postcards) {
        if (!p || !p.meta) continue;
        try {
          const clean = normalizePostcardMeta(p.meta);
          if (!clean.id) clean.id = `pc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          let photoBlob = null;
          if (typeof p.photoData === "string" && p.photoData.startsWith("data:image/")) {
            photoBlob = await (await fetch(p.photoData)).blob();
          }
          const record = Object.assign({}, p.card || {}, { id: clean.id, meta: clean, photoBlob });
          await postcardStore.put(record);
          const idx = state.postcards.findIndex(x => x.id === clean.id);
          if (idx >= 0) state.postcards[idx] = clean;
          else state.postcards.push(clean);
        } catch (err) {
          console.warn("Skipped one postcard in backup:", err && err.message);
        }
      }
      state.postcards.sort((a, b) => b.created - a.created);
      persist();
      emit("postcards");
    }
    if (Array.isArray(data.memorabilia)) {
      state.memorabilia = data.memorabilia.filter(x => x && typeof x === "object").map(x => ({
        id: String(x.id || ""), postcardId: String(x.postcardId || ""),
        place: VALID_NOS.has(x.place) ? x.place : "01",
        month: String(x.month || ""), title: String(x.title || "").slice(0, 120),
        to: String(x.to || "").slice(0, 80), date: String(x.date || "").slice(0, 24),
        thumb: typeof x.thumb === "string" ? x.thumb : "", created: Number(x.created) || Date.now()
      }));
      persist();
      emit("memorabilia");
    }
    syncAlbumOrder();
    persist();
    emit("import");
  }

  function haversineKm(a, b) {
    const R = 6371, toRad = d => d * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  window.SV = {
    PHI, reduced, KEY, store, state, journal, postcardStore, savePostcard, deletePostcard, addMemorabilia, on, emit, persist,
    togglePlanned, toggleVisited, setVisitDate, setNote, setCover, setItinerary,
    setAlbum, setPostcard, moveAlbum, uploadPhoto, syncAlbumOrder, downscaleBlob,
    exportBackup, importBackup, haversineKm, defaultDateFor,
    UNLOCK: "TWELVE PLACES. ONE YEAR. ONE UNFORGETTABLE JOURNEY.",
    ready: journal.load()
  };
})();
