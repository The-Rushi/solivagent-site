(() => {
  "use strict";

  const SV = window.SV;
  const root = document.getElementById("bookRoot");
  const sectionEl = document.getElementById("my-year");
  if (!SV || !root || !sectionEl) return;

  const $ = id => document.getElementById(id);
  const PHI = (1 + Math.sqrt(5)) / 2;
  const UNLOCK = SV.UNLOCK || "TWELVE PLACES. ONE YEAR. ONE UNFORGETTABLE JOURNEY.";
  const SIGNATURE = "One book. Twelve destinations. A thousand memories. A journey that belongs to you.";
  const FORMULA_NOTE = "Distance is straight-line haversine from your origin times your road factor (an estimate, not a live driving quote). Transport = road km × transport rate. Stay = total days × stay rate. Food = total days × food rate × travellers.";
  const LAYOUTS = ["classic-editorial", "golden-ratio", "full-bleed-cinematic", "vintage-travel-album", "minimal-photo-journal"];
  const LAYOUT_LABELS = ["Classic editorial", "Golden ratio", "Full-bleed cinematic", "Vintage travel album", "Minimal photo journal"];
  const LAYOUT_GR_CLASS = ["gr--ed4", "gr--phi4", "gr--cinema", "gr--vintage", "gr--minimal"];
  const LAYOUT_RECTS = [
    [[0, 0, .618, .618], [.618, 0, 1, .618], [0, .618, .618, 1], [.618, .618, 1, 1]],
    [[0, 0, 1, .382], [0, .382, .618, .764], [.618, .382, 1, .764], [0, .764, 1, 1]],
    [[0, 0, .618, .764], [.618, 0, 1, .382], [.618, .382, 1, .764], [0, .764, 1, 1]],
    [[0, 0, .618, .382], [.618, 0, 1, .382], [0, .382, .618, 1], [.618, .382, 1, 1]],
    [[0, 0, .382, .618], [.382, 0, 1, .618], [.382, .618, 1, 1], [0, .618, .382, 1]]
  ];
  const COVER_DESIGNS = ["classic", "botanical", "linen", "midnight"];
  const COVER_DESIGN_LABELS = { classic: "Classic", botanical: "Botanical", linen: "Linen", midnight: "Midnight" };
  const POSTCARD_THEMES = ["paper", "forest", "sand"];
  const CHECK_ITEMS = [["permits", "Permits"], ["stay", "Stay"], ["transport", "Travel"], ["pack", "Gear"], ["weather", "Weather"]];
  const PC_W = 1618, PC_H = 1000, PC_GIF_W = 809, PC_GIF_H = 500, PC_BOX = { x0: 0, y0: 0, x1: PC_GIF_W, y1: 385 };
  const PC_SEC_MS = 2000, PC_THUMB_BATCH = 10, ALBUM_SLOTS = 4, ARR_PAGE_SIZE = 4, J_PAGE_SIZE = 3;

  const NO_MAP = {};
  STATIONS.forEach(s => { NO_MAP[s.no] = s; });
  const stByNo = no => NO_MAP[String(no)] || STATIONS[0];
  const isValidNo = no => !!NO_MAP[String(no)];
  const pad2 = n => String(n).padStart(2, "0");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round2 = v => Math.round(v * 100) / 100;
  const fmtINR = n => Math.round(Number(n) || 0).toLocaleString("en-IN");
  const esc = s => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const isReduced = () => !!(SV.reduced || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches));
  const isSingle = () => window.innerWidth <= 680 || (window.innerWidth < 900 && window.innerHeight > window.innerWidth);
  const spreadCount = () => (isSingle() ? 38 : 19);
  const chapterStart = i => 4 + i * 2;

  function photoAt(no, i) {
    try { return photoFor(no, i) || {}; } catch (_) { return {}; }
  }
  function creditOf(no, i) {
    const p = photoAt(no, i);
    const who = p.artist || p.photographer || "Wikimedia Commons contributor";
    const lic = p.license || "";
    return (who + (lic ? " · " + lic : "")).slice(0, 140);
  }
  function defaultDaysOf(no) {
    try { return (typeof window.defaultDays === "function" ? window.defaultDays(stByNo(no)) : 1) || 1; } catch (_) { return 1; }
  }
  function daysFor(no) {
    const v = Number(SV.state.itinerary && SV.state.itinerary.durations ? SV.state.itinerary.durations[no] : NaN);
    return Number.isFinite(v) && v >= 0.25 ? round2(v) : round2(defaultDaysOf(no));
  }
  function defaultDateStr(no) {
    try { return SV.defaultDateFor(no); } catch (_) { return "2027-" + pad2(Math.max(1, STATIONS.findIndex(s => s.no === no) + 1)) + "-15"; }
  }
  function selectedOrder() {
    const raw = SV.state.itinerary && Array.isArray(SV.state.itinerary.order) ? SV.state.itinerary.order : [];
    const seen = new Set();
    const out = [];
    raw.concat(STATIONS.map(s => s.no)).forEach(no => {
      if (isValidNo(no) && !seen.has(String(no))) { seen.add(String(no)); out.push(String(no)); }
    });
    return out;
  }
  function memoriesForNo(no) {
    return orderedMemories().filter(m => m.place === no);
  }
  function orderedMemories() {
    const list = (SV.state.memories || []).slice();
    const ord = SV.state.album && Array.isArray(SV.state.album.order) ? SV.state.album.order : [];
    const pos = new Map();
    ord.forEach((id, i) => pos.set(String(id), i));
    return list.sort((a, b) => {
      const pa = pos.has(String(a.id)) ? pos.get(String(a.id)) : Infinity;
      const pb = pos.has(String(b.id)) ? pos.get(String(b.id)) : Infinity;
      if (pa !== pb) return pa - pb;
      return (a.created || 0) - (b.created || 0);
    });
  }
  function findMem(idStr) {
    return (SV.state.memories || []).find(m => String(m.id) === String(idStr)) || null;
  }

  const ORIGINS = [
    { keys: ["pune"], name: "Pune", lat: 18.5204, lng: 73.8567 },
    { keys: ["nagpur"], name: "Nagpur", lat: 21.1458, lng: 79.0882 },
    { keys: ["nashik", "nasik"], name: "Nashik", lat: 19.9975, lng: 73.7898 },
    { keys: ["aurangabad", "sambhajinagar", "chhatrapati sambhajinagar"], name: "Chhatrapati Sambhajinagar", lat: 19.8762, lng: 75.3433 },
    { keys: ["kolhapur"], name: "Kolhapur", lat: 16.7050, lng: 74.2433 },
    { keys: ["solapur"], name: "Solapur", lat: 17.6599, lng: 75.9064 },
    { keys: ["satara"], name: "Satara", lat: 17.6805, lng: 74.0183 },
    { keys: ["sangli"], name: "Sangli", lat: 16.8524, lng: 74.5815 },
    { keys: ["jalgaon"], name: "Jalgaon", lat: 21.0077, lng: 75.5626 },
    { keys: ["ahilyanagar", "ahmednagar"], name: "Ahilyanagar", lat: 19.0952, lng: 74.7496 },
    { keys: ["beed"], name: "Beed", lat: 18.9891, lng: 75.7601 },
    { keys: ["ratnagiri"], name: "Ratnagiri", lat: 16.9902, lng: 73.3120 },
    { keys: ["amravati"], name: "Amravati", lat: 20.9320, lng: 77.7523 },
    { keys: ["navi mumbai", "thane"], name: "Thane", lat: 19.2183, lng: 72.9781 },
    { keys: ["chandrapur"], name: "Chandrapur", lat: 19.9615, lng: 79.2961 },
    { keys: ["nanded"], name: "Nanded", lat: 19.1383, lng: 77.3210 },
    { keys: ["latur"], name: "Latur", lat: 18.4088, lng: 76.5762 },
    { keys: ["mumbai", "bombay"], name: "Mumbai", lat: 19.0760, lng: 72.8777 }
  ];
  function resolveOrigin(raw) {
    const label = String(raw || "").trim().slice(0, 80) || "Mumbai";
    const low = label.toLowerCase();
    for (const o of ORIGINS) {
      if (o.keys.some(k => low.includes(k))) return { label, lat: o.lat, lng: o.lng, known: true };
    }
    return { label, lat: 19.0760, lng: 72.8777, known: false };
  }
  function legKm(fromLat, fromLng, toLat, toLng) {
    const straight = SV.haversineKm({ lat: fromLat, lng: fromLng }, { lat: toLat, lng: toLng });
    const factor = Number(SV.state.itinerary.roadFactor) || 1.25;
    return { straight, road: Math.round(straight * factor), straightKm: Math.round(straight) };
  }
  function computeItinerary() {
    const it = SV.state.itinerary || {};
    const order = selectedOrder().filter(no => SV.state.planned.has(no));
    const activeStations = order.map(no => stByNo(no));
    const origin = resolveOrigin(it.startLocation || "Mumbai");
    const factor = Number(it.roadFactor) || 1.25;
    const mkLeg = (a, b, isReturn, toNo) => {
      const kmStraight = SV.haversineKm(a, b);
      return {
        fromName: a.label || a.name || a.short || "Origin",
        toName: b.label || b.name || b.short || "Origin",
        toNo: toNo || null,
        isReturn: !!isReturn,
        km: Math.round(kmStraight),
        roadKm: Math.round(kmStraight * factor)
      };
    };
    const legs = [];
    const rows = [];
    let prev = origin;
    activeStations.forEach(s => {
      const leg = mkLeg(prev, s, false, s.no);
      legs.push(leg);
      rows.push({ s, no: s.no, days: daysFor(s.no), leg });
      prev = s;
    });
    const returnLeg = activeStations.length ? mkLeg(prev, origin, true, null) : null;
    if (returnLeg) legs.push(returnLeg);
    const returnKm = returnLeg ? returnLeg.roadKm : 0;
    const totalRoadKm = legs.reduce((a, l) => a + l.roadKm, 0);
    const totalStraightKm = legs.reduce((a, l) => a + l.km, 0);
    const totalDays = round2(rows.reduce((a, r) => a + r.days, 0));
    const transport = Math.round(totalRoadKm * (Number(it.transportRate) || 0));
    const stay = Math.round(totalDays * (Number(it.stayRate) || 0));
    const food = Math.round(totalDays * (Number(it.foodRate) || 0) * (Number(it.travellers) || 1));
    const total = transport + stay + food;
    const budgetCap = Math.round(Number(it.budget) || 0);
    const diff = budgetCap - total;
    return {
      active: order,
      activeStations,
      rows,
      legs,
      returnLeg,
      returnKm,
      totalRoadKm,
      totalStraightKm,
      totalDays,
      costs: { transport, stay, food, total },
      budgetCap,
      diff,
      diffLabel: diff > 0 ? "Under budget" : diff < 0 ? "Over budget" : "On budget",
      origin,
      startLabel: origin.label,
      it
    };
  }
  function itineraryText(ci) {
    const lines = ["SOLIVAGENT 2027 — TRIP ITINERARY", "Origin: " + ci.startLabel, "Travellers: " + ci.it.travellers + " · Companions: " + (ci.it.companions || "Solo"), ""];
    if (!ci.rows.length) {
      lines.push("No stops selected yet. Add places to your plan to build a route.");
    } else {
      ci.rows.forEach((r, i) => {
        lines.push((i + 1) + ". " + r.s.name + " (" + r.s.month + ") — " + r.days + " days · leg " + r.leg.roadKm + " km");
      });
      lines.push("Return to " + ci.startLabel + ": " + ci.returnKm + " km");
      lines.push("Total: " + ci.totalRoadKm + " road km · " + ci.totalDays + " days · est. ₹" + fmtINR(ci.costs.total));
    }
    lines.push("", FORMULA_NOTE);
    return lines.join("\n");
  }

  let mode = "cover";
  let viewIndex = 0;
  let lastSingle = isSingle();
  let opening = false;
  let openToken = 0;
  let openPromise = null;
  let openResolve = null;
  let openWant = 0;
  let coverTimer = null;
  let pendingOpenSpread = 0;
  let turning = false;
  let turnToken = 0;
  let pendingTarget = null;
  let pendingTurnCancel = null;
  let idleWaiters = [];
  let batchDepth = 0;
  let lastTypingAt = 0;
  let lastLocalInteractAt = 0;
  let dialogDirty = false;
  let albumBatch = 0;
  let arrangeBatch = 0;
  let journalBatch = 0;
  let pcThumbBatch = 0;
  let arrPlaceNo = "all";
  let journalFilter = "all";
  let pcStillStatus = "";
  let pcStillStatusErr = false;
  let toastTimer = null;
  let ptr = null;
  let suppressClickUntil = 0;
  let resizeTimer = null;
  let pendingFocusRestore = null;

  const imgCache = new Map();
  let pageFlushes = new Set();
  let pageTimers = new Set();
  let activeCleanups = [];
  const saverByBody = new WeakMap();

  function loadImage(src) {
    if (!src) return Promise.reject(new Error("Empty image source"));
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((res, rej) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => res(im);
      im.onerror = () => { imgCache.delete(src); rej(new Error("Image failed to load")); };
      im.src = src;
    });
    imgCache.set(src, p);
    if (imgCache.size > 260) {
      const k = imgCache.keys().next().value;
      imgCache.delete(k);
    }
    return p;
  }

  function toast(msg) {
    let t = document.querySelector(".book-toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "book-toast";
      t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.textContent = String(msg || "");
    t.classList.add("is-show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-show"), 2800);
  }

  function downloadBlob(blob, filename) {
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "solivagent-2027";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (_) {} }, 15000);
    return true;
  }

  function batchSync(fn) {
    batchDepth++;
    try { return fn(); } finally { batchDepth--; }
  }
  async function withBatch(fn) {
    batchDepth++;
    try { return await fn(); } finally { batchDepth--; }
  }

  function makeTimer(fn, ms) {
    const id = setTimeout(() => { pageTimers.delete(id); try { fn(); } catch (_) {} }, ms);
    pageTimers.add(id);
    return id;
  }
  function clearPageTimers() {
    pageTimers.forEach(id => clearTimeout(id));
    pageTimers.clear();
  }

  function runPageFlushes() {
    const list = Array.from(pageFlushes);
    list.forEach(f => { try { f(); } catch (e) { console.warn("Book flush error:", e && e.message); } });
  }

  function getBodySaver(body) {
    if (!body) return null;
    if (saverByBody.has(body)) return saverByBody.get(body);
    const pending = new Map();
    let timer = null;
    const flush = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      if (!pending.size) return;
      const items = Array.from(pending.values());
      pending.clear();
      items.forEach(run => { try { run(); } catch (e) { console.warn("Book save failed:", e && e.message); } });
    };
    pageFlushes.add(flush);
    activeCleanups.push(() => {
      flush();
      pageFlushes.delete(flush);
      if (timer) { clearTimeout(timer); timer = null; }
    });
    const api = {
      schedule(key, fn) {
        pending.set(key, fn);
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => { timer = null; flush(); }, 380);
      },
      flushKey(key) {
        const fn = pending.get(key);
        pending.delete(key);
        if (fn) { try { fn(); } catch (e) { console.warn("Book save failed:", e && e.message); } }
      },
      flush
    };
    saverByBody.set(body, api);
    return api;
  }

  function flushAllBookSavers() {
    runPageFlushes();
    coverSaversFlush();
  }

  function cleanupMounts() {
    const list = activeCleanups.slice();
    activeCleanups = [];
    list.forEach(fn => { try { fn(); } catch (_) {} });
    pageFlushes.clear();
  }

  function isEditingInBook() {
    const a = document.activeElement;
    if (!a || !root.contains(a)) return false;
    const tag = (a.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || a.isContentEditable;
  }

  function findByData(container, attr, val) {
    if (!container) return null;
    const all = container.querySelectorAll("[" + attr + "]");
    for (const el of all) if (String(el.getAttribute(attr)) === String(val)) return el;
    return null;
  }

  function captureFocus() {
    const a = document.activeElement;
    if (!a || !root.contains(a) || a === document.body) return null;
    let sel = null;
    if (a.id) sel = { id: a.id };
    else {
      const attrs = a.attributes ? Array.from(a.attributes) : [];
      const hit = attrs.find(at => at.name.startsWith("data-") && at.value !== "");
      if (!hit) return null;
      sel = { attr: hit.name, val: hit.value };
      const rows = root.querySelectorAll("[" + hit.name + "]");
      sel.nth = Array.prototype.indexOf.call(rows, a);
    }
    const pos = {};
    try {
      if (typeof a.selectionStart === "number" && typeof a.selectionEnd === "number") {
        pos.s = a.selectionStart; pos.e = a.selectionEnd;
      }
    } catch (_) {}
    return { sel, pos };
  }
  function restoreFocus(desc) {
    if (!desc || !desc.sel) return;
    let el = null;
    if (desc.sel.id) el = root.querySelector("#" + (window.CSS && CSS.escape ? CSS.escape(desc.sel.id) : desc.sel.id));
    else {
      const nodes = root.querySelectorAll("[" + desc.sel.attr + "]");
      for (const n of nodes) {
        if (String(n.getAttribute(desc.sel.attr)) === desc.sel.val) { el = n; break; }
      }
    }
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
      if (typeof desc.pos.s === "number" && typeof el.setSelectionRange === "function") {
        try { el.setSelectionRange(desc.pos.s, desc.pos.e); } catch (_) {}
      }
    } catch (_) {}
  }

  function bindArmDelete(btn, onConfirm) {
    if (!btn) return;
    if (!btn.classList.contains("is-armed")) {
      btn.dataset.armLabel = btn.textContent;
      btn.classList.add("is-armed");
      btn.textContent = "Sure?";
      makeTimer(() => {
        if (btn.isConnected && btn.classList.contains("is-armed")) {
          btn.classList.remove("is-armed");
          btn.textContent = btn.dataset.armLabel || "Del";
        }
      }, 4000);
      return;
    }
    btn.classList.remove("is-armed");
    btn.textContent = btn.dataset.armLabel || "Del";
    onConfirm();
  }

  function lbPhotoItems(no, list) {
    const s = stByNo(no);
    return list.map((p, i) => ({
      src: p.src || p.thumb || "",
      alt: p.alt || s.name,
      title: s.name + (p.title ? " — " + p.title : ""),
      credit: creditOf(no, p.__idx != null ? p.__idx : i),
      creditUrl: p.licenseUrl || p.source || ""
    }));
  }
  function topLbPhotos(no, count) {
    const raw = (typeof PHOTOS !== "undefined" && PHOTOS[no]) ? PHOTOS[no] : [];
    const sorted = raw.map((p, idx) => Object.assign({ __idx: idx }, p)).sort((a, b) => (b.sharp || 0) - (a.sharp || 0)).slice(0, count || 3);
    return sorted.length ? sorted : [0, 1, 2].map(i => Object.assign({ __idx: i }, photoAt(no, i)));
  }
  function lbMemoryItems(list) {
    return list.map(m => ({
      src: m.data || m.thumb || "",
      alt: m.caption || m.note || "Journal photograph",
      title: stByNo(m.place).name + (m.date ? " · " + m.date : ""),
      credit: m.caption || m.note || "My journal"
    }));
  }
  function openLb(items, idx) {
    const clean = (items || []).filter(it => it && it.src);
    if (!clean.length || typeof window.SVLightbox !== "function") return false;
    window.SVLightbox(clean, clamp(idx || 0, 0, clean.length - 1));
    return true;
  }

  function sbLocatorSVG(no) {
    const s = stByNo(no);
    return '<svg class="map-mini sb-locator" viewBox="0 0 600 510" role="img" aria-label="Locator: ' + esc(s.name) + '">' +
      '<path class="map-mini__shape" d="' + esc(typeof MH_OUTLINE === "string" ? MH_OUTLINE : "") + '"></path>' +
      '<circle cx="' + s.mapX + '" cy="' + s.mapY + '" r="17" fill="none" stroke="#C87957" stroke-width="3" opacity=".55"></circle>' +
      '<circle class="map-mini__dot is-visited" cx="' + s.mapX + '" cy="' + s.mapY + '" r="10"></circle>' +
      "</svg>";
  }

  function mapSVG(opts = {}) {
    const planned = SV.state.planned, visited = SV.state.visited;
    let routeNos = opts.routeNos;
    if (routeNos === undefined) routeNos = planned.size >= 2 ? selectedOrder().filter(no => planned.has(no)) : STATIONS.map(s => s.no);
    const pts = (routeNos || []).filter(isValidNo).map(no => stByNo(no).mapX + "," + stByNo(no).mapY).join(" ");
    let svg = '<svg class="map-mini" viewBox="0 0 600 510" role="group" aria-label="Map of twelve Maharashtra destinations">';
    svg += '<path class="map-mini__shape" d="' + esc(typeof MH_OUTLINE === "string" ? MH_OUTLINE : "") + '"></path>';
    if (pts && (routeNos || []).length >= 2) svg += '<polyline class="map-mini__route" points="' + pts + '"></polyline>';
    STATIONS.forEach(s => {
      const cls = visited.has(s.no) ? "is-visited" : planned.has(s.no) ? "is-planned" : "";
      svg += '<circle class="map-mini__dot ' + cls + '" cx="' + s.mapX + '" cy="' + s.mapY + '" r="9" data-no="' + s.no + '" role="button" tabindex="0" aria-label="' + esc(s.no + " " + s.name) + '" style="cursor:pointer"><title>' + esc(s.no + " · " + s.name) + '</title></circle>';
    });
    svg += "</svg>";
    return svg;
  }

  function fitBodyEl(body) {
    if (!body || !body.parentElement) return 1;
    const host = body.parentElement;
    const botFolio = host.querySelector(":scope > .book-page__folio--bottom");
    body.style.transform = "none";
    body.style.transformOrigin = "top left";
    body.style.flex = "0 0 auto";
    body.style.height = "auto";
    body.style.minHeight = "0";
    body.style.overflow = "visible";
    body.style.width = "100%";
    const bwNow = body.clientWidth || host.clientWidth;
    host.classList.toggle("is-narrow", bwNow < 370);
    host.classList.toggle("is-mid", bwNow >= 370 && bwNow < 450);
    const hcs = getComputedStyle(host);
    const hcsB = parseFloat(hcs.paddingBottom) || 0;
    const bodyTopFromHostTop = body.getBoundingClientRect().top - host.getBoundingClientRect().top;
    const folioSpace = (botFolio ? botFolio.offsetHeight : 0) + 8;
    const availH = Math.max(60, host.clientHeight - hcsB - bodyTopFromHostTop - folioSpace);
    const grids = Array.from(body.children).filter(el => el.hasAttribute("data-fit-grid"));
    if (grids.length) {
      const cs = getComputedStyle(body);
      let nonGridH = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + 6;
      for (const ch of Array.from(body.children)) {
        const st = getComputedStyle(ch);
        if (!ch.hasAttribute("data-fit-grid")) {
          nonGridH += ch.getBoundingClientRect().height + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
        } else {
          nonGridH += (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
        }
      }
      const totalGridH = Math.max(96, Math.floor(availH - nonGridH));
      grids.forEach(g => {
        const share = g.getAttribute("data-fit-share");
        const h = share ? Math.floor(totalGridH * (parseFloat(share) || 1)) : Math.floor(totalGridH / grids.length);
        g.style.height = h + "px";
        g.style.minHeight = "0px";
        g.style.aspectRatio = "auto";
        const stack = g.querySelector(":scope > .gr--stack");
        if (stack) stack.style.height = "100%";
      });
    }
    const br0 = body.getBoundingClientRect();
    let natH = body.offsetHeight;
    let natW = Math.max(body.clientWidth, body.scrollWidth);
    const kids = Array.from(body.children);
    for (const k of kids) {
      if (getComputedStyle(k).display === "none") continue;
      const kr = k.getBoundingClientRect();
      const kst = getComputedStyle(k);
      const kb = kr.bottom - br0.top + (parseFloat(kst.marginBottom) || 0);
      if (kb > natH) natH = kb;
      const krEdge = kr.right - br0.left;
      if (krEdge > natW && kr.width < krEdge + 400) natW = Math.max(natW, Math.min(krEdge, br0.width + 1200));
    }
    const availW = Math.max(60, body.clientWidth || (host.clientWidth - (parseFloat(hcs.paddingLeft) || 0) - (parseFloat(hcs.paddingRight) || 0)));
    const aw = availW - 2;
    const ah = availH - 1;
    const rawS = Math.min(1, ah / Math.max(1, natH), aw / Math.max(1, natW));
    const applied = rawS >= 0.992 ? 1 : Math.max(0.5, rawS);
    const fh = Math.round(availH);
    body.style.height = fh + "px";
    body.style.flex = "0 0 " + fh + "px";
    body.style.overflow = "visible";
    body.style.transform = applied < 1 ? "scale(" + applied.toFixed(4) + ")" : "none";
    body.dataset.fitScale = applied.toFixed(3);
    body.dataset.rawScale = rawS.toFixed(3);
    body.dataset.natH = String(Math.round(natH));
    body.dataset.availH = String(fh);
    host.dataset.fitScale = applied.toFixed(3);
    return applied;
  }

  function fitVisiblePages() {
    if (!root) return;
    root.querySelectorAll(".book-spread .book-page").forEach(pg => {
      if (pg.hidden || getComputedStyle(pg).display === "none") return;
      fitBodyEl(pg.querySelector(":scope > .book-page__body"));
    });
  }

  function hudHeight() {
    const h = $("hud");
    if (h) {
      const r = h.getBoundingClientRect();
      if (r.height > 0 && r.height < 140) return r.height;
    }
    return window.innerWidth <= 680 ? 54 : 62;
  }

  function fitBookSize() {
    if (mode !== "reading") return;
    const shell = $("bookShell");
    if (!shell) return;
    const hudH = hudHeight();
    const secStyle = getComputedStyle(sectionEl);
    const secPadY = (parseFloat(secStyle.paddingTop) || 0) + (parseFloat(secStyle.paddingBottom) || 0);
    const secPadX = (parseFloat(secStyle.paddingLeft) || 0) + (parseFloat(secStyle.paddingRight) || 0);
    const head = sectionEl.querySelector(".book-section__head");
    let headH = 0;
    if (head && getComputedStyle(head).display !== "none") {
      const hs = getComputedStyle(head);
      headH = head.getBoundingClientRect().height + (parseFloat(hs.marginTop) || 0) + (parseFloat(hs.marginBottom) || 0);
    }
    const tb = $("bookToolbar"), nv = $("bookNav");
    const tbH = tb ? tb.getBoundingClientRect().height + 10 : 0;
    const nvH = nv ? nv.getBoundingClientRect().height + 10 : 0;
    const availH = clamp(window.innerHeight - hudH - 12 - secPadY - headH - tbH - nvH, 200, 900);
    const ratio = isSingle() ? (window.innerWidth < 900 ? 1.05 : 1.3) : 2.6;
    const maxW = Math.min(Math.max(220, sectionEl.clientWidth - secPadX - 24), isSingle() ? 680 : 1760);
    let bookW = Math.min(maxW, availH * ratio);
    bookW = Math.round(Math.max(210, bookW));
    const bookH = Math.round(bookW / ratio);
    shell.style.width = bookW + "px";
    shell.style.height = bookH + "px";
    shell.style.setProperty("--book-w", bookW + "px");
    shell.style.setProperty("--book-h", bookH + "px");
    const px = clamp(Math.round(bookH * (isSingle() ? 0.026 : 0.022)), 8, 17);
    const py = clamp(Math.round(bookH * (isSingle() ? 0.02 : 0.018)), 7, 14);
    shell.style.setProperty("--page-pad-x", px + "px");
    shell.style.setProperty("--page-pad-y", py + "px");
    const leaf = $("bookLeaf");
    if (leaf) {
      leaf.style.setProperty("--page-pad-x", px + "px");
      leaf.style.setProperty("--page-pad-y", py + "px");
      leaf.style.setProperty("--book-h", bookH + "px");
    }
    fitVisiblePages();
  }

  function centerBookInViewport() {
    const hudH = hudHeight();
    const r = sectionEl.getBoundingClientRect();
    const desiredTop = hudH + 4;
    const top = Math.max(0, window.scrollY + r.top - desiredTop);
    try { window.scrollTo({ top, behavior: "instant" }); } catch (_) { window.scrollTo(0, top); }
  }

  function checkFit() {
    const shell = $("bookShell");
    const sr = shell ? shell.getBoundingClientRect() : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
    const hudR = $("hud") ? $("hud").getBoundingClientRect() : { bottom: hudHeight() };
    const pages = [];
    root.querySelectorAll(".book-spread .book-page").forEach(pg => {
      if (pg.hidden || getComputedStyle(pg).display === "none") return;
      const body = pg.querySelector(":scope > .book-page__body");
      const f1 = pg.querySelector(":scope > .book-page__folio");
      const f2 = pg.querySelector(":scope > .book-page__folio--bottom");
      const pr = pg.getBoundingClientRect();
      let folioOverlap = false;
      let outOfPage = 0;
      let visualDy = 0, visualDx = 0;
      if (body) {
        const kids = Array.from(body.children).filter(k => getComputedStyle(k).display !== "none");
        let maxB = pr.top, maxR = pr.left;
        kids.forEach(k => {
          const kr = k.getBoundingClientRect();
          if (kr.height === 0 && kr.width === 0) return;
          if (kr.bottom > pr.bottom + 2 || kr.top < pr.top - 2 || kr.right > pr.right + 3 || kr.left < pr.left - 3) outOfPage++;
          if (f1) { const f1r = f1.getBoundingClientRect(); if (kr.height > 0 && kr.top < f1r.bottom - 1.5) folioOverlap = true; }
          if (f2) { const f2r = f2.getBoundingClientRect(); if (kr.height > 0 && kr.bottom > f2r.top + 1.5) folioOverlap = true; }
          maxB = Math.max(maxB, kr.bottom);
          maxR = Math.max(maxR, kr.right);
        });
        const limB = f2 ? f2.getBoundingClientRect().top : pr.bottom - 4;
        visualDy = Math.max(0, Math.round(maxB - limB));
        visualDx = Math.max(0, Math.round(maxR - (pr.right - 2)));
      }
      pages.push({
        id: pg.id,
        page: Number(pg.dataset.page || -1),
        clientH: body ? body.clientHeight : 0,
        scrollH: body ? body.scrollHeight : 0,
        clientW: body ? body.clientWidth : 0,
        scrollW: body ? body.scrollWidth : 0,
        overflowY: getComputedStyle(pg).overflowY,
        visualDy,
        visualDx,
        scale: Number((body && body.dataset.fitScale) || 1),
        rawScale: Number((body && body.dataset.rawScale) || 1),
        folioOverlap,
        outOfPage
      });
    });
    return {
      mode,
      viewIndex,
      isSingle: isSingle(),
      turning,
      shell: { top: sr.top, bottom: sr.bottom, left: sr.left, right: sr.right, w: sr.width, h: sr.height },
      hudBottom: hudR.bottom,
      viewportH: window.innerHeight,
      fitsViewport: sr.bottom <= window.innerHeight + 1 && sr.top >= hudR.bottom - 2 && sr.left >= -1 && sr.right <= window.innerWidth + 1,
      pages
    };
  }

  function pageLabel(p) {
    if (p === 0) return "A letter";
    if (p === 1) return "The map";
    if (p === 2) return "Overview";
    if (p === 3) return "Timeline";
    if (p >= 4 && p < 28) {
      const i = Math.floor((p - 4) / 2);
      const s = STATIONS[i];
      return (p % 2 === 0 ? s.no + " · " : "My page · ") + (p % 2 === 0 ? s.short : s.monthShort);
    }
    return ["Itinerary", "Budget", "Passport I", "Passport II", "Album", "Arrange", "Journal", "Postcard", "Year in review", "Colophon"][p - 28] || "Book";
  }

  function setPageHTML(el, pageIdx, side, withMount) {
    if (!el) return null;
    const idx = clamp(pageIdx, 0, 37);
    const data = getPageData(idx);
    el.className = "book-page book-page--" + side;
    el.dataset.page = String(idx);
    const nn = pad2(idx + 1);
    el.innerHTML =
      '<div class="book-page__folio"><span>' + esc(data.label) + "</span><span>PAGE " + nn + "</span></div>" +
      '<div class="book-page__body">' + data.html + "</div>" +
      '<div class="book-page__folio book-page__folio--bottom"><span>SOLIVAGENT 2027</span><span>' + nn + "</span></div>";
    el.hidden = side === "right" && isSingle();
    const body = el.querySelector(":scope > .book-page__body");
    if (idx >= 28) body.classList.add("sb-backpages");
    sbInjectDecorations(body, idx);
    fitBodyEl(body);
    if (withMount && typeof data.mount === "function") {
      try { data.mount(body); } catch (e) { console.warn("Page mount failed:", e && e.message); }
    }
    return body;
  }

  function fillLeafFace(face, pageIdx, faceKind) {
    if (!face) return;
    const data = getPageData(clamp(pageIdx, 0, 37));
    const nn = pad2(clamp(pageIdx, 0, 37) + 1);
    face.className = "book-leaf__face book-leaf__face--" + (faceKind === "back" ? "back" : "front");
    face.dataset.page = String(pageIdx);
    face.innerHTML =
      '<div class="book-page__folio"><span>' + esc(data.label) + "</span><span>PAGE " + nn + "</span></div>" +
      '<div class="book-page__body">' + data.html + "</div>" +
      '<div class="book-page__folio book-page__folio--bottom"><span>SOLIVAGENT 2027</span><span>' + nn + "</span></div>" +
      '<div class="book-leaf__shade"></div>';
    face.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
    face.querySelectorAll("datalist").forEach(n => n.remove());
    face.setAttribute("aria-hidden", "true");
    const body = face.querySelector(":scope > .book-page__body");
    if (clamp(pageIdx, 0, 37) >= 28) body.classList.add("sb-backpages");
    sbInjectDecorations(body, clamp(pageIdx, 0, 37));
    fitBodyEl(body);
  }

  function renderSpread(idx) {
    runPageFlushes();
    cleanupMounts();
    clearPageTimers();
    stopPostcard();
    let restorePcStatus = null;
    const prevRight = $("pgRight"), prevLeft = $("pgLeft");
    [prevLeft, prevRight].forEach(pg => {
      if (pg && Number(pg.dataset.page) === 35) {
        const st = pg.querySelector("#pcStatus");
        if (st && st.textContent.trim()) restorePcStatus = { text: st.textContent, err: st.classList.contains("is-error") };
      }
    });
    if (restorePcStatus) { pcStillStatus = restorePcStatus.text; pcStillStatusErr = restorePcStatus.err; }

    const count = spreadCount();
    viewIndex = clamp(Math.round(Number(idx) || 0), 0, count - 1);
    const single = isSingle();
    if (!single) viewIndex = clamp(viewIndex, 0, 18);

    let shell = $("bookShell");
    if (!shell) {
      mode = "reading";
      sectionEl.classList.add("is-reading");
      showReadingShell();
      shell = $("bookShell");
    }
    const pgL = $("pgLeft"), pgR = $("pgRight");
    if (single) {
      pgR.hidden = true;
      pgR.innerHTML = "";
      pgR.dataset.page = "";
      setPageHTML(pgL, viewIndex, "left", true);
    } else {
      pgR.hidden = false;
      setPageHTML(pgL, viewIndex * 2, "left", true);
      setPageHTML(pgR, viewIndex * 2 + 1, "right", true);
    }
    lastSingle = single;
    fitBookSize();
    updateBookChrome();
    sbUpdateToolbar();
  }

  function renderNav() {
    const stopsEl = $("bookStops");
    if (!stopsEl) return;
    const items = [{ label: "Ltr", title: "Letter", page: 0 }];
    STATIONS.forEach((s, i) => items.push({ label: s.no, title: s.name, page: chapterStart(i) }));
    items.push(
      { label: "Rte", title: "Itinerary", page: 28 },
      { label: "Bdg", title: "Budget", page: 29 },
      { label: "Pass", title: "Passport", page: 30 },
      { label: "Alb", title: "Album", page: 32 },
      { label: "Jnl", title: "Journal", page: 34 },
      { label: "Post", title: "Postcard", page: 35 },
      { label: "Rec", title: "Year in review", page: 36 }
    );
    stopsEl.innerHTML = items.map(it => {
      const spreadIdx = isSingle() ? it.page : Math.floor(it.page / 2);
      return '<button type="button" class="book-chapter-btn" data-page="' + spreadIdx + '" data-stop-page="' + it.page + '" title="' + esc(it.title) + '" aria-label="' + esc(it.title) + '">' + esc(it.label) + "</button>";
    }).join("");
  }

  function updateBookChrome() {
    if (mode !== "reading") return;
    const label = $("bookSectionLabel");
    const pgL = $("pgLeft"), pgR = $("pgRight");
    const leftPage = pgL && !pgL.hidden ? Number(pgL.dataset.page || 0) : 0;
    if (label) label.textContent = pageLabel(leftPage);
    const count = 38;
    const curPage = isSingle() ? viewIndex + 1 : (viewIndex * 2 + 1);
    const txt = $("bookProgressText");
    const shownPage = $("bookPageNum");
    const eff = pendingTarget != null ? pendingTarget : viewIndex;
    if (txt) txt.textContent = isSingle() ? ("Page " + (eff + 1) + " of " + count) : ("Pages " + (eff * 2 + 1) + "–" + Math.min(38, eff * 2 + 2) + " of 38");
    if (shownPage) shownPage.textContent = isSingle() ? ("Page " + (eff + 1)) : (eff * 2 + 1 + "–" + Math.min(38, eff * 2 + 2));
    const fill = $("bookProgressFill");
    if (fill) fill.style.width = Math.round(((isSingle() ? eff : eff * 2) / Math.max(1, count - (isSingle() ? 1 : 2))) * 100) + "%";
    void curPage;
    const maxIdx = isSingle() ? 37 : 18;
    const prev = $("bookPrev"), nextB = $("bookNext");
    if (prev) prev.disabled = eff <= 0;
    if (nextB) nextB.disabled = eff >= maxIdx;
    const shell = $("bookShell");
    if (shell) {
      shell.setAttribute("aria-busy", turning ? "true" : "false");
      shell.classList.toggle("is-turning", turning);
    }
    const pgEl = $("bookStops");
    if (pgEl) {
      pgEl.querySelectorAll(".book-chapter-btn").forEach(b => {
        const curSpread = pendingTarget != null ? pendingTarget : viewIndex;
        const leftP = isSingle() ? curSpread : curSpread * 2;
        const targetP = Number(b.dataset.stopPage || 0);
        b.dataset.page = String(isSingle() ? targetP : Math.floor(targetP / 2));
        const isChap = targetP >= 4 && targetP < 28;
        const on = isChap
          ? (leftP >= 4 && leftP < 28 && Math.floor((leftP - 4) / 2) === Math.floor((targetP - 4) / 2))
          : targetP === leftP;
        b.classList.toggle("is-active", on);
      });
    }
    void pgR;
  }

  function showReadingShell() {
    root.innerHTML =
      '<div class="reading-desk" id="readingDesk">' +
        '<div class="book-toolbar" id="bookToolbar">' +
          '<div class="book-toolbar__group"><button type="button" class="book-ctl" id="bookBackCover">← Cover</button><span class="book-toolbar__label" id="bookSectionLabel">A letter</span></div>' +
          '<span class="book-progress" id="bookProgress"><span id="bookProgressText">1–2 of 38</span><span class="book-progress__bar"><i id="bookProgressFill" style="width:0%"></i></span></span>' +
          '<div class="book-toolbar__group"><button type="button" class="book-ctl" id="bookPrint" data-print="full">Print book</button><button type="button" class="book-ctl" data-print="passport">Passport</button></div>' +
        "</div>" +
        '<div class="book-stage" id="bookStage">' +
          '<div class="book-shell" id="bookShell">' +
            '<div class="book-spread" id="bookSpread">' +
              '<div class="book-page book-page--left" id="pgLeft"></div>' +
              '<div class="book-page book-page--right" id="pgRight"></div>' +
              '<div class="book-spine" id="bookSpine" aria-hidden="true"></div>' +
            "</div>" +
            '<div class="book-leaf" id="bookLeaf" aria-hidden="true" inert>' +
              '<div class="book-leaf__face book-leaf__face--front" id="leafFront"><div class="book-leaf__shade"></div></div>' +
              '<div class="book-leaf__face book-leaf__face--back" id="leafBack"><div class="book-leaf__shade"></div></div>' +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="book-nav" id="bookNav">' +
          '<button type="button" class="book-ctl" id="bookPrev" aria-label="Previous page">← Prev</button>' +
          '<div class="book-nav__center" id="bookStops"></div>' +
          '<span class="book-page-num" id="bookPageNum"></span>' +
          '<button type="button" class="book-ctl" id="bookNext" aria-label="Next page">Next →</button>' +
        "</div>" +
      "</div>";
    renderNav();
  }

  function getState() {
    const pages = [];
    ["pgLeft", "pgRight"].forEach(id => {
      const el = $(id);
      if (el && !el.hidden && getComputedStyle(el).display !== "none" && el.dataset.page !== "") pages.push(Number(el.dataset.page));
    });
    return {
      mode,
      turning,
      opening,
      isSingle: isSingle(),
      viewIndex,
      pages: pages.sort((a, b) => a - b),
      spreadCount: spreadCount(),
      reduced: isReduced(),
      pcBusy: !!pcView.busy
    };
  }

  function notifyIdle() {
    if (turning || pendingTarget !== null) return;
    const list = idleWaiters.slice();
    idleWaiters = [];
    list.forEach(res => { try { res(getState()); } catch (_) {} });
  }
  function whenIdle() {
    if (!turning && pendingTarget === null) return Promise.resolve(getState());
    return new Promise(res => idleWaiters.push(res));
  }

  let activeTarget = null;
  function cancelTurnNow() {
    turnToken++;
    if (pendingTurnCancel) {
      const fn = pendingTurnCancel;
      pendingTurnCancel = null;
      try { fn(); } catch (_) {}
    }
    turning = false;
    pendingTarget = null;
    activeTarget = null;
    const shellEl = $("bookShell");
    if (shellEl) shellEl.classList.remove("is-turn-next", "is-turn-prev", "is-turning");
    const leaf = $("bookLeaf");
    if (leaf) {
      leaf.className = "book-leaf";
      leaf.style.removeProperty("left");
      leaf.style.removeProperty("width");
      leaf.style.removeProperty("transform-origin");
      leaf.style.removeProperty("animation");
      const lf = $("leafFront"), lb = $("leafBack");
      if (lf) lf.innerHTML = '<div class="book-leaf__shade"></div>';
      if (lb) lb.innerHTML = '<div class="book-leaf__shade"></div>';
    }
    updateBookChrome();
    notifyIdle();
  }

  function performTurnTo(targetSpread) {
    const target = clamp(Math.round(Number(targetSpread) || 0), 0, spreadCount() - 1);
    if (mode !== "reading") {
      pendingOpenSpread = target;
      return open(target);
    }
    if (isReduced()) {
      cancelTurnNow();
      if (target === viewIndex) { updateBookChrome(); notifyIdle(); return whenIdle(); }
      viewIndex = target;
      renderSpread(viewIndex);
      notifyIdle();
      return whenIdle();
    }
    if (turning) {
      if (target === viewIndex && pendingTarget === null) return whenIdle();
      pendingTarget = target;
      updateBookChrome();
      return whenIdle();
    }
    if (target === viewIndex) { updateBookChrome(); notifyIdle(); return whenIdle(); }

    const single = isSingle();
    const s = viewIndex;
    const forward = target > s;
    const myToken = ++turnToken;
    turning = true;
    activeTarget = target;
    pendingTurnCancel = null;

    runPageFlushes();
    stopPostcard();

    const leaf = $("bookLeaf");
    const shellEl = $("bookShell");
    const pgL = $("pgLeft"), pgR = $("pgRight");
    if (!leaf || !pgL) {
      turning = false;
      viewIndex = target;
      renderSpread(viewIndex);
      notifyIdle();
      return whenIdle();
    }

    let frontPage, backPage, underL, underR, frontSide, backSide;
    if (!single) {
      const sL = s * 2, sR = s * 2 + 1, tL = target * 2, tR = target * 2 + 1;
      if (forward) {
        frontPage = sR; frontSide = "right";
        backPage = tL; backSide = "left";
        underL = sL; underR = tR;
      } else {
        frontPage = sL; frontSide = "left";
        backPage = tR; backSide = "right";
        underL = tL; underR = sR;
      }
    } else {
      frontPage = s; frontSide = "left";
      backPage = target; backSide = "left";
      underL = target; underR = target;
    }

    leaf.className = "book-leaf is-active";
    leaf.style.removeProperty("animation");
    leaf.style.setProperty("--page-pad-x", getComputedStyle($("bookShell")).getPropertyValue("--page-pad-x"));
    leaf.style.setProperty("--page-pad-y", getComputedStyle($("bookShell")).getPropertyValue("--page-pad-y"));
    const leftVal = single || !forward ? "0" : "50%";
    const widthVal = single ? "100%" : "50%";
    const originVal = forward ? "left center" : "right center";
    leaf.style.setProperty("left", leftVal, "important");
    leaf.style.setProperty("width", widthVal, "important");
    leaf.style.setProperty("transform-origin", originVal, "important");

    const lf = $("leafFront"), lb = $("leafBack");
    fillLeafFace(lf, frontPage, "front");
    fillLeafFace(lb, backPage, "back");
    void frontSide; void backSide;

    pgL.hidden = false;
    setPageHTML(pgL, underL, "left", false);
    if (!single && pgR) {
      pgR.hidden = false;
      setPageHTML(pgR, underR, "right", false);
    } else if (pgR) {
      pgR.hidden = true;
      pgR.innerHTML = "";
      pgR.dataset.page = "";
    }
    fitBookSize();
    updateBookChrome();

    if (shellEl) {
      shellEl.classList.remove("is-turn-next", "is-turn-prev");
      shellEl.classList.add(forward ? "is-turn-next" : "is-turn-prev");
    }
    leaf.classList.remove("is-next", "is-prev");
    void leaf.offsetWidth;
    leaf.classList.add(forward ? "is-next" : "is-prev");

    let settled = false;
    let timer = null;
    const cleanupLeaf = () => {
      leaf.className = "book-leaf";
      if (shellEl) shellEl.classList.remove("is-turn-next", "is-turn-prev");
      leaf.style.removeProperty("left");
      leaf.style.removeProperty("width");
      leaf.style.removeProperty("transform-origin");
      leaf.style.removeProperty("animation");
      if (lf) { lf.className = "book-leaf__face book-leaf__face--front"; lf.innerHTML = '<div class="book-leaf__shade"></div>'; }
      if (lb) { lb.className = "book-leaf__face book-leaf__face--back"; lb.innerHTML = '<div class="book-leaf__shade"></div>'; }
    };
    const finish = commit => {
      if (settled || myToken !== turnToken) return;
      settled = true;
      if (timer) clearTimeout(timer);
      leaf.removeEventListener("animationend", onEnd);
      leaf.removeEventListener("animationcancel", onCancel);
      pendingTurnCancel = null;
      cleanupLeaf();
      turning = false;
      activeTarget = null;
      if (mode === "reading") {
        if (commit) viewIndex = target;
        renderSpread(viewIndex);
      }
      if (pendingTarget !== null && pendingTarget !== viewIndex && mode === "reading") {
        const nextT = pendingTarget;
        pendingTarget = null;
        performTurnTo(nextT);
        return;
      }
      pendingTarget = null;
      updateBookChrome();
      notifyIdle();
    };
    const onEnd = e => {
      if (e.target !== leaf) return;
      if (e.animationName === "svTurnNext" || e.animationName === "svTurnPrev") finish(true);
    };
    const onCancel = e => {
      if (e.target !== leaf) return;
      finish(true);
    };
    pendingTurnCancel = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      leaf.removeEventListener("animationend", onEnd);
      leaf.removeEventListener("animationcancel", onCancel);
      cleanupLeaf();
      turning = false;
      activeTarget = null;
    };
    leaf.addEventListener("animationend", onEnd);
    leaf.addEventListener("animationcancel", onCancel);
    timer = setTimeout(() => finish(true), 980);
    return whenIdle();
  }

  function goSpread(targetSpread) {
    const count = spreadCount();
    const t = clamp(Math.round(Number(targetSpread) || 0), 0, count - 1);
    if (mode !== "reading") {
      pendingOpenSpread = t;
      return open(t);
    }
    if (turning) {
      pendingTarget = t;
      updateBookChrome();
      return whenIdle();
    }
    return performTurnTo(t);
  }

  function next() {
    const base = pendingTarget !== null ? pendingTarget : (activeTarget !== null ? activeTarget : viewIndex);
    return goSpread(base + 1);
  }
  function prev() {
    const base = pendingTarget !== null ? pendingTarget : (activeTarget !== null ? activeTarget : viewIndex);
    return goSpread(base - 1);
  }
  function goToPage(n) {
    const page = clamp(Math.round(Number(n) || 0), 0, 37);
    const target = isSingle() ? page : Math.floor(page / 2);
    if (mode !== "reading") {
      pendingOpenSpread = target;
      return open(target);
    }
    const p = (target !== viewIndex || turning || pendingTarget !== null) ? goSpread(target) : Promise.resolve(getState());
    const r = sectionEl.getBoundingClientRect();
    if (r.top < hudHeight() - 2 || r.bottom > window.innerHeight + 6) centerBookInViewport();
    return Promise.resolve(p).then(() => whenIdle());
  }

  let pendingOpenResolver = null;
  function settleOpenPromise(val) {
    const r = pendingOpenResolver;
    pendingOpenResolver = null;
    openPromise = null;
    openResolve = null;
    if (r) { try { r(val); } catch (_) {} }
  }

  function open(targetSpread) {
    if (mode === "reading" && !opening) {
      if (typeof targetSpread === "number") return goSpread(targetSpread).then(() => { centerBookInViewport(); return getState(); });
      centerBookInViewport();
      return Promise.resolve(getState());
    }
    if (opening && openPromise) {
      if (typeof targetSpread === "number") openWant = clamp(Math.round(targetSpread), 0, spreadCount() - 1);
      else if (pendingOpenSpread) openWant = clamp(Math.round(pendingOpenSpread), 0, spreadCount() - 1);
      pendingOpenSpread = 0;
      return openPromise;
    }
    flushAllBookSavers();
    runPageFlushes();
    openWant = typeof targetSpread === "number"
      ? clamp(Math.round(targetSpread), 0, spreadCount() - 1)
      : clamp(pendingOpenSpread || 0, 0, spreadCount() - 1);
    pendingOpenSpread = 0;

    opening = true;
    const myToken = ++openToken;
    openPromise = new Promise(res => { pendingOpenResolver = res; openResolve = res; });

    sectionEl.classList.add("is-reading");
    const hardcover = $("hardcover");
    const finishOpen = () => {
      if (coverTimer) { clearTimeout(coverTimer); coverTimer = null; }
      if (myToken !== openToken) return;
      if (hardcover) hardcover.removeEventListener("transitionend", onTrans);
      opening = false;
      mode = "reading";
      lastSingle = isSingle();
      viewIndex = clamp(openWant, 0, spreadCount() - 1);
      showReadingShell();
      renderSpread(viewIndex);
      centerBookInViewport();
      settleOpenPromise(getState());
    };
    const onTrans = e => {
      if (e.target === hardcover && e.propertyName === "transform") finishOpen();
    };

    if (hardcover && !isReduced()) {
      hardcover.addEventListener("transitionend", onTrans);
      hardcover.classList.add("is-opening");
      coverTimer = setTimeout(finishOpen, 1260);
    } else {
      coverTimer = setTimeout(finishOpen, 30);
    }
    setTimeout(() => { if (opening && myToken === openToken) centerBookInViewport(); }, 60);
    return openPromise;
  }

  function backToCover() {
    openToken++;
    if (coverTimer) { clearTimeout(coverTimer); coverTimer = null; }
    opening = false;
    flushAllBookSavers();
    cancelTurnNow();
    cleanupMounts();
    clearPageTimers();
    stopPostcard();
    mode = "cover";
    pendingTarget = null;
    sectionEl.classList.remove("is-reading");
    renderCover();
    centerBookInViewport();
    const st = getState();
    settleOpenPromise(st);
    return st;
  }

  async function openChapter(no) {
    const i = STATIONS.findIndex(s => s.no === String(no));
    if (i < 0) return getState();
    const page = chapterStart(i);
    const target = isSingle() ? page : Math.floor(page / 2);
    if (mode !== "reading") {
      pendingOpenSpread = target;
      await open(target);
      centerBookInViewport();
      return getState();
    }
    await goToPage(page);
    return getState();
  }

  let coverSavers = [];
  function coverSaversFlush() {
    const list = coverSavers.slice();
    coverSavers = [];
    list.forEach(fn => { try { fn(); } catch (_) {} });
  }
  function coverPhotoSrc() {
    const c = SV.state.cover || {};
    if (c.photo) return c.photo;
    return photoAt("01", 0).src || "";
  }
  function renderCover() {
    mode = "cover";
    sectionEl.classList.remove("is-reading");
    cleanupMounts();
    clearPageTimers();
    stopPostcard();
    const c = SV.state.cover || {};
    const design = COVER_DESIGNS.includes(c.design) ? c.design : "classic";
    const name = String(c.name || "").trim();
    const title = String(c.title || "A YEAR OF JOURNEYS").trim() || "A YEAR OF JOURNEYS";
    let presetNo = "01";
    STATIONS.forEach(s => {
      const p = photoAt(s.no, 0);
      if (p.src && c.photo === p.src) presetNo = s.no;
    });
    const options = STATIONS.map(s => '<option value="' + s.no + '"' + (s.no === presetNo ? " selected" : "") + '>' + s.no + " · " + esc(s.short) + "</option>").join("");
    root.innerHTML =
      '<div class="cover-desk" id="coverDesk">' +
        '<div class="cover-desk__stage">' +
          '<div class="hardcover hardcover--' + esc(design) + '" id="hardcover" role="button" tabindex="0" aria-label="Open my travel book">' +
            '<div class="hardcover__front">' +
              '<div class="hardcover__imgWrap"><img class="hardcover__img" id="coverImg" src="' + esc(coverPhotoSrc()) + '" alt="Travel book cover photograph"></div>' +
              '<div class="hardcover__map">' + coverMapSVG() + "</div>" +
              '<div class="hardcover__stamps">' +
                '<div class="sb-stamp sb-stamp--forest"><span>BHIGWAN</span><b>01</b><span>JAN 2027</span></div>' +
                '<div class="sb-stamp"><span>AARE-WARE</span><b>12</b><span>DEC 2027</span></div>' +
              "</div>" +
              '<div class="hardcover__stickers">' +
                '<span class="sb-sticker">WANDER · MH</span>' +
                '<span class="sb-sticker" style="background:#C87957;color:#fff">12 STOPS</span>' +
                '<span class="sb-sticker" style="background:#8faa96">ONE YEAR</span>' +
              "</div>" +
              '<div class="hardcover__content">' +
                '<div class="hardcover__brand">SOLIVAGENT</div>' +
                '<div class="hardcover__title"><div class="hardcover__year">2027</div><div class="hardcover__sub" id="coverSubText">' + esc(title) + '</div></div>' +
                '<div class="hardcover__tag">Twelve destinations · One year</div>' +
                '<div class="hardcover__name" id="coverNameText">' + (name ? "For " + esc(name) : "Made for your year") + "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="cover-desk__panel">' +
          '<div class="book-eyebrow" style="color:var(--sv-gold)">MY TRAVEL SCRAPBOOK · 2027</div>' +
          "<h3>A year of <em>journeys</em>, pasted in paper.</h3>" +
          '<p class="cover-desc">Twelve destinations across Maharashtra — a handmade landscape scrapbook for your photographs, tickets, stamps, washi tape and handwritten memories.</p>' +
          '<div class="cover-form">' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
              '<label class="cover-field"><span>Your name</span><input class="book-input" id="coverName" maxlength="60" value="' + esc(c.name || "") + '" placeholder="Traveller" autocomplete="off"></label>' +
              '<label class="cover-field"><span>Cover title</span><input class="book-input" id="coverTitle" maxlength="40" value="' + esc(c.title || "") + '" placeholder="A YEAR OF JOURNEYS" autocomplete="off"></label>' +
            "</div>" +
            '<div class="cover-field"><span>Design</span><div class="cover-designs">' +
              COVER_DESIGNS.map(d => '<button type="button" class="cover-design' + (d === design ? " is-active" : "") + '" data-cover-design="' + d + '">' + COVER_DESIGN_LABELS[d] + "</button>").join("") +
            "</div></div>" +
            '<div class="cover-field"><span>Cover photograph</span><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
              '<select class="book-select" id="coverTheme" aria-label="Cover photograph">' + options + "</select>" +
              '<button type="button" class="cover-design" id="coverPhotoBtn">Upload photo</button>' +
              '<input type="file" id="coverPhotoInput" accept="image/jpeg,image/png,image/webp" style="display:none">' +
            "</div></div>" +
          "</div>" +
          '<div class="book-eyebrow" id="coverMetaLine" style="letter-spacing:.08em;color:var(--sv-sage)">' + SV.state.planned.size + " planned · " + SV.state.visited.size + " stamped · " + (SV.state.memories || []).length + " photos</div>" +
          '<button type="button" class="book-ctl book-ctl--gold cover-open" id="openBookCta">Open my travel book →</button>' +
          '<div class="book-eyebrow" id="coverPhotoHint" style="font-size:9px;letter-spacing:.06em;color:var(--sv-sage)">Saved privately on this device. Click the cover or button to open.</div>' +
        "</div>" +
      "</div>";
  }
  function updateCoverPreview() {
    if (mode !== "cover") return;
    const c = SV.state.cover || {};
    const im = $("coverImg");
    if (im && c.photo) im.src = c.photo;
    const hc = $("hardcover");
    if (hc) {
      hc.classList.remove("hardcover--classic", "hardcover--botanical", "hardcover--linen", "hardcover--midnight");
      hc.classList.add("hardcover--" + (COVER_DESIGNS.includes(c.design) ? c.design : "classic"));
    }
    const nm = $("coverNameText");
    if (nm) nm.textContent = String(c.name || "").trim() ? "For " + String(c.name).trim() : "Made for your year";
    const sub = $("coverSubText");
    if (sub) sub.textContent = String(c.title || "A YEAR OF JOURNEYS").trim() || "A YEAR OF JOURNEYS";
    root.querySelectorAll("[data-cover-design]").forEach(b => b.classList.toggle("is-active", b.dataset.coverDesign === c.design));
    const meta = $("coverMetaLine");
    if (meta) meta.textContent = SV.state.planned.size + " planned · " + SV.state.visited.size + " stamped · " + (SV.state.memories || []).length + " photos";
  }

  function sbPhoto(src, alt, cap, style, cls, attrs) {
    return '<figure class="sb-photo sb-abs ' + (cls || "") + '" style="' + (style || "") + '"' + (attrs || "") + ">" +
      '<img src="' + esc(src) + '" alt="' + esc(alt || "") + '" loading="lazy">' +
      (cap ? '<figcaption class="sb-photo__cap">' + esc(cap) + "</figcaption>" : "") +
      "</figure>";
  }
  function sbTape(style, cls) {
    return '<span class="sb-tape sb-abs ' + (cls || "") + '" style="' + (style || "") + '"></span>';
  }
  function sbCorners(which) {
    return (which || ["tl", "br"]).map(w => '<span class="sb-corner sb-corner--' + w + '"></span>').join("");
  }
  function sbStamp(no, style, cls) {
    const s = stByNo(no);
    return '<div class="sb-stamp ' + (cls || "") + '" style="' + (style || "") + '"><span>' + esc(s.monthShort) + "</span><b>" + esc(s.short) + '</b><span>2027 · MH</span></div>';
  }
  function sbTapeFor(style, cls) { return sbTape(style, cls); }
  function sbDoodleArrow(style) {
    return '<svg class="sb-doodle" style="' + (style || "") + '" width="74" height="46" viewBox="0 0 74 46" fill="none"><path d="M4 38 C 18 8, 42 6, 66 22" stroke="#C87957" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 3"/><path d="M56 14 L 67 23 L 55 28" stroke="#C87957" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function sbPin(no, s) {
    return '<span class="sb-pin" style="left:' + (s.mapX / 600 * 100).toFixed(2) + '%;top:' + (s.mapY / 510 * 100).toFixed(2) + '%">' + esc(no) + "</span>";
  }
  function coverMapSVG() {
    const pts = STATIONS.map(s => s.mapX + "," + s.mapY).join(" ");
    return '<svg class="map-mini" viewBox="0 0 600 510" aria-hidden="true">' +
      '<path class="map-mini__shape" d="' + esc(typeof MH_OUTLINE === "string" ? MH_OUTLINE : "") + '"></path>' +
      '<polyline class="map-mini__route" points="' + pts + '"></polyline>' +
      STATIONS.map(s => '<circle class="map-mini__dot" cx="' + s.mapX + '" cy="' + s.mapY + '" r="8"></circle>').join("") +
      "</svg>";
  }
  function sbMapWithLabels() {
    const planned = SV.state.planned, visited = SV.state.visited;
    const pts = STATIONS.map(s => s.mapX + "," + s.mapY).join(" ");
    let svg = '<svg class="map-mini" viewBox="0 0 600 510" role="group" aria-label="Map of twelve Maharashtra destinations">';
    svg += '<path class="map-mini__shape" d="' + esc(typeof MH_OUTLINE === "string" ? MH_OUTLINE : "") + '"></path>';
    svg += '<polyline class="map-mini__route" points="' + pts + '"></polyline>';
    svg += '<g class="sb-map-compass" transform="translate(530,60)"><circle r="22" fill="none" stroke="#8a7355" stroke-width="1.4"/><path d="M0 -18 L5 0 L0 18 L-5 0 Z" fill="#C87957"/><text y="-26" text-anchor="middle" font-family="Special Elite,monospace" font-size="11" fill="#45372B">N</text></g>';
    STATIONS.forEach(s => {
      const cls = visited.has(s.no) ? "is-visited" : planned.has(s.no) ? "is-planned" : "";
      const lx = s.mapX > 420 ? s.mapX - 12 : s.mapX + 13;
      const anchor = s.mapX > 420 ? "end" : "start";
      svg += '<circle class="map-mini__dot ' + cls + '" cx="' + s.mapX + '" cy="' + s.mapY + '" r="9" data-no="' + s.no + '" role="button" tabindex="0" aria-label="' + esc(s.no + " " + s.name) + '" style="cursor:pointer"><title>' + esc(s.no + " · " + s.name) + '</title></circle>';
      svg += '<text x="' + lx + '" y="' + (s.mapY - 8) + '" text-anchor="' + anchor + '" font-family="Caveat,cursive" font-size="20" font-weight="600" fill="#263E32">' + esc(s.no + " " + s.short) + "</text>";
      svg += '<text x="' + lx + '" y="' + (s.mapY + 7) + '" text-anchor="' + anchor + '" font-family="Special Elite,monospace" font-size="8.5" fill="#8a6b48">' + esc(s.monthShort.toUpperCase()) + "</text>";
    });
    svg += "</svg>";
    return svg;
  }

  function pageLetter() {
    const name = String(SV.state.cover.name || "").trim();
    const p0 = photoAt("01", 0);
    const html =
      '<div class="sb-canvas">' +
        '<div class="sb-scrap sb-abs" style="left:5%;top:5%;width:46%;--rot:-1.5deg">' +
          '<div class="sb-mono">SOLIVAGENT · A YEAR OF JOURNEYS · 2027</div>' +
          '<h3 class="sb-title" style="margin-top:4px">This Book Belongs To</h3>' +
        "</div>" +
        sbTape("left:22%;top:3%;width:14%;--rot:-3deg", "sb-tape--sage") +
        '<div class="sb-abs" style="left:6%;top:27%;width:50%">' +
          '<div class="sb-hand" style="font-size:clamp(16px,2.6vh,24px);margin-bottom:4px">Property of</div>' +
          '<input class="sb-input" type="text" data-cover-name value="' + esc(name) + '" placeholder="Write your name here…" maxlength="60" aria-label="Your name">' +
          '<div class="sb-mono" style="margin-top:8px">YEAR &nbsp; 2027 &nbsp;·&nbsp; MAHARASHTRA, INDIA</div>' +
        "</div>" +
        '<div class="sb-note sb-abs" style="left:6%;top:49%;width:52%;--rot:1deg">' +
          "Dear " + (name ? esc(name) : "traveller") + ", twelve destinations across Maharashtra, one for each month of 2027 — from Bhigwan's winter backwaters to Aare-Ware's December sea. Fill these pages with your own plans, stamps, tickets and photographs." +
        "</div>" +
        '<div class="sb-hand sb-abs" style="left:8%;top:82%;--rot:-3deg">— ' + esc(name || "The Traveller") + " ✦</div>" +
        '<div class="sb-stamp sb-abs sb-stamp--forest" style="left:62%;top:74%;--sz:66px;--rot:12deg"><span>OWNED BY</span><b>' + esc(name ? name.slice(0, 10) : "YOU") + '</b><span>2027</span></div>' +
        sbPhoto(p0.src || p0.thumb, "Bhigwan Backwaters", "Where the year begins", "left:60%;top:7%;width:34%;height:50%;--rot:4deg", "sb-photo--polaroid") +
        sbTape("left:72%;top:5%;width:12%;--rot:6deg") +
        sbCorners(["tl", "br"]) +
        '<div class="sb-ticket sb-abs" style="left:62%;top:62%;width:30%;--rot:-2deg"><b>Admit one · 2027</b>Twelve places<br>One year</div>' +
        '<div class="sb-abs" style="left:6%;bottom:4%;display:flex;gap:6px;flex-wrap:wrap">' +
          '<button type="button" class="sb-btn sb-btn--dark" id="letterOpen" data-go-page="1">Open the map →</button>' +
          '<button type="button" class="sb-btn" id="letterFirst" data-go-page="4">January chapter</button>' +
        "</div>" +
      "</div>";
    return { label: "This book belongs to", html };
  }

  function pageMap() {
    const html =
      '<div class="sb-canvas">' +
        '<div class="sb-scrap sb-abs" style="left:4%;top:4%;width:52%;--rot:-1deg">' +
          '<div class="sb-mono">OUR MAHARASHTRA ADVENTURE · 12 STOPS</div>' +
          '<h3 class="sb-title" style="margin-top:2px">Twelve places, one year</h3>' +
        "</div>" +
        sbTape("left:16%;top:2%;width:13%;--rot:-4deg", "sb-tape--terra") +
        '<div class="sb-mapbox sb-abs" style="left:3%;top:19%;width:64%;height:73%;--rot:-1deg">' + sbMapWithLabels() + "</div>" +
        sbTape("left:5%;top:17%;width:10%;--rot:-8deg") +
        sbTape("left:56%;top:89%;width:10%;--rot:7deg", "sb-tape--sage") +
        '<div class="sb-scrap sb-scrap--kraft sb-abs" style="right:3%;top:19%;width:29%;--rot:2deg">' +
          '<div class="sb-hand" style="font-size:clamp(14px,2.1vh,19px);margin-bottom:6px">The year at a glance</div>' +
          '<div class="sb-body" style="margin-bottom:8px">A dotted trail through winter flamingos, tiger forests, crater lakes, ghats, waterfalls, caves and the Konkan sea.</div>' +
          '<div class="sb-mono" id="mapPlanned">' + SV.state.planned.size + ' planned</div>' +
          '<div class="sb-mono" id="mapVisited">' + SV.state.visited.size + ' stamped</div>' +
          '<div class="sb-mono" id="mapPhotos">' + (SV.state.memories || []).length + ' photos</div>' +
        "</div>" +
        '<div class="sb-abs sb-chain-wrap" style="right:3%;top:50%;width:29%;display:flex;flex-direction:column;gap:4px">' +
          '<div class="sb-mono" style="margin-bottom:2px">Tick the places you plan to go</div>' +
          '<div class="sb-chain">' + STATIONS.map(s =>
            '<button type="button" class="sb-btn' + (SV.state.planned.has(s.no) ? " sb-btn--on" : "") + '" data-map-dot="' + s.no + '" title="' + esc(s.name) + '" style="padding:3px 6px;font-size:9px">' + s.no + " " + esc(s.monthShort) + "</button>"
          ).join("") + "</div>" +
          '<div class="sb-chain" style="margin-top:4px">' +
            '<button type="button" class="sb-btn" id="mapSelectAll" data-map-batch="all">Plan all</button>' +
            '<button type="button" class="sb-btn" id="mapClear" data-map-batch="none">Clear</button>' +
            '<button type="button" class="sb-btn sb-btn--dark" id="mapNext" data-go-page="2">Bucket list →</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    return { label: "Our Maharashtra Adventure", html };
  }

  function pageOverview() {
    const html =
      '<div class="sb-canvas">' +
        '<div class="sb-scrap sb-abs" style="left:4%;top:3%;width:56%;--rot:-1deg">' +
          '<div class="sb-mono">THE BUCKET LIST · TAP TO OPEN A CHAPTER</div>' +
          '<h3 class="sb-title" style="margin-top:2px">Twelve places to go</h3>' +
        "</div>" +
        sbTape("left:18%;top:1%;width:12%;--rot:-3deg", "sb-tape--sage") +
        '<div class="sb-abs" style="left:3%;top:17%;width:94%;height:78%;display:grid;grid-template-columns:repeat(6,1fr);grid-template-rows:repeat(2,1fr);gap:2.2% 1.8%">' +
          STATIONS.map((s, i) => {
            const p = photoAt(s.no, 0);
            const dot = SV.state.visited.has(s.no) ? "sb-btn--terra" : SV.state.planned.has(s.no) ? "sb-btn--on" : "";
            return '<button type="button" class="sb-photo" data-ov-no="' + s.no + '" style="position:relative;--rot:' + ((i % 2 ? 1 : -1) * (1 + (i % 3))) + 'deg;width:100%;height:100%;padding:4px 4px 18px;cursor:pointer;text-align:left">' +
              '<img src="' + esc(p.thumb || p.src) + '" alt="' + esc(s.name) + '" loading="lazy">' +
              '<span class="sb-photo__cap">' + s.no + " · " + esc(s.short) + "</span>" +
              '<span class="sb-ticket ' + dot + '" style="position:absolute;top:-6px;right:-5px;padding:2px 5px;font-size:8px;--rot:8deg">' + esc(s.monthShort.toUpperCase()) + "</span>" +
              "</button>";
          }).join("") +
        "</div>" +
      "</div>";
    return { label: "The Bucket List", html };
  }

  function pageTimeline() {
    const html =
      '<div class="sb-canvas">' +
        '<div class="sb-scrap sb-abs" style="left:4%;top:3%;width:52%;--rot:1deg">' +
          '<div class="sb-mono">JANUARY TO DECEMBER · 2027</div>' +
          '<h3 class="sb-title" style="margin-top:2px">A year, month by month</h3>' +
        "</div>" +
        sbTape("left:20%;top:1%;width:11%;--rot:4deg", "sb-tape--terra") +
        '<div class="sb-abs" style="left:4%;top:18%;width:92%;height:78%;display:grid;grid-template-columns:repeat(2,1fr);grid-template-rows:repeat(6,1fr);gap:1.4% 2.5%">' +
          STATIONS.map(s => {
            const marks = SV.state.visited.has(s.no) ? "Stamped ✓" : SV.state.planned.has(s.no) ? "Planned" : s.monthShort;
            return '<button type="button" class="sb-ticket" data-tl-no="' + s.no + '" style="position:relative;--rot:' + ((Number(s.no) % 2 ? -1 : 1) * 0.8) + 'deg;display:flex;align-items:center;gap:10px;text-align:left;cursor:pointer;padding:4px 14px 4px 10px">' +
              "<b>" + s.no + " · " + esc(s.short) + "</b>" +
              '<span class="sb-mono" style="margin-left:auto">' + esc(marks) + " · " + daysFor(s.no) + "d</span>" +
              "</button>";
          }).join("") +
        "</div>" +
      "</div>";
    return { label: "A year, month by month", html };
  }

  function firstSentence(text) {
    const s = String(text || "").trim();
    const m = s.match(/^[^.!?]+[.!?]/);
    return m ? m[0].trim() : s;
  }

  const SB_COMP = [
    { hero:[1,3,50,86,-2], p1:[55,2,43,43,2], p2:[56,51,42,43,-2], tape:[22,0,12,-5] },
    { hero:[49,3,50,86,2], p1:[2,2,43,43,-2], p2:[2,51,43,43,2], tape:[62,0,12,5] },
    { hero:[14,2,72,52,-1], p1:[2,60,46,34,2], p2:[52,60,46,34,-2], tape:[44,0,12,-4] },
    { hero:[2,2,54,52,-2], p1:[60,2,38,52,2], p2:[12,60,62,34,-2], tape:[24,0,12,4] }
  ];
  const SB_HOOKS = [
    "Where the year begins — flamingos on the winter water.",
    "Into the tiger's forest, where every track tells a story.",
    "A meteor's mark, a salt-blue lake inside the earth.",
    "Mist, orchards and the quiet green of the Satpura hills.",
    "No cars, only footsteps and the ridge-line breeze.",
    "Monsoon cliffs, waterfalls and the roar of the gorge.",
    "A green hidden valley where the clouds come to rest.",
    "Silver water tumbling down a hundred stone steps.",
    "A plateau that blooms violet after the first rains.",
    "Stone carved into centuries of stillness and light.",
    "A calm lake cradled by Sahyadri peaks and starlight.",
    "The last light of the year on the Konkan shore."
  ];
  const SB_STICKERS = ["WANDER", "WILD", "CRATER", "HILLS", "RIDGE", "MONSOON", "CLOUDS", "FALLS", "BLOOM", "HERITAGE", "STARS", "SEA"];

  function pagePreview(i) {
    const s = STATIONS[i];
    const planned = SV.state.planned.has(s.no), visited = SV.state.visited.has(s.no);
    const p0 = photoAt(s.no, 0), p1 = photoAt(s.no, 1), p2 = photoAt(s.no, 2);
    const L = SB_COMP[i % SB_COMP.length];
    const box = a => "left:" + a[0] + "%;top:" + a[1] + "%;width:" + a[2] + "%;height:" + a[3] + "%;--rot:" + a[4] + "deg;";
    const html =
      '<div class="sb-canvas">' +
        '<div class="sb-pg sb-pg--preview">' +
          '<div class="sb-header">' +
            '<div class="sb-scrap sb-header__scrap" style="--rot:' + (i % 2 ? 1 : -1) + 'deg">' +
              '<div class="sb-mono">STATION ' + s.no + " · " + esc(s.month.toUpperCase()) + "</div>" +
              '<h3 class="sb-title">' + esc(s.name) + "</h3>" +
              '<div class="sb-hand sb-header__marathi">' + esc(s.marathi || "") + "</div>" +
            "</div>" +
            '<div class="sb-header__stamp">' +
              sbStamp(s.no, "--rot:" + (i % 2 ? 12 : -11) + "deg", visited ? "sb-stamp--forest" : "") +
            "</div>" +
          "</div>" +
          '<div class="sb-composition">' +
            sbTape("left:" + L.tape[0] + "%;top:" + L.tape[1] + "%;width:" + L.tape[2] + "%;--rot:" + (i % 2 ? 6 : -5) + "deg", i % 3 === 0 ? "sb-tape--sage" : i % 3 === 1 ? "sb-tape--terra" : "") +
            sbPhoto(p0.src || p0.thumb, p0.alt || s.name, p0.title || s.name, box(L.hero) + "cursor:pointer", "sb-photo--polaroid", ' data-pthumb="0" data-pno="' + s.no + '" tabindex="0" role="button"') +
            sbPhoto(p1.src || p1.thumb, p1.alt || s.name, p1.title || "", box(L.p1) + "cursor:pointer", "", ' data-pthumb="1" data-pno="' + s.no + '" tabindex="0" role="button"') +
            sbPhoto(p2.src || p2.thumb, p2.alt || s.name, p2.title || "", box(L.p2) + "cursor:pointer", "", ' data-pthumb="2" data-pno="' + s.no + '" tabindex="0" role="button"') +
          "</div>" +
          '<div class="sb-support" data-phook="' + s.no + '">' +
            '<div class="sb-note">' + esc(SB_HOOKS[i % SB_HOOKS.length]) + "</div>" +
            '<div class="sb-sticker" style="--rot:' + (i % 2 ? -10 : 9) + 'deg">' + esc(SB_STICKERS[i % SB_STICKERS.length]) + "</div>" +
          "</div>" +
          '<div class="sb-footer">' +
            '<div class="sb-mono sb-footer__credit">PHOTO · ' + esc(creditOf(s.no, 0)) + "</div>" +
            '<div class="sb-footer__row">' +
              '<button type="button" class="sb-btn' + (planned ? " sb-btn--on" : "") + '" data-plan="' + s.no + '" aria-pressed="' + planned + '">' + (planned ? "Planned ✓" : "Plan") + "</button>" +
              '<button type="button" class="sb-btn' + (visited ? " sb-btn--terra" : "") + '" data-visit="' + s.no + '" aria-pressed="' + visited + '">' + (visited ? "Stamped ✓" : "Stamp") + "</button>" +
              '<button type="button" class="sb-btn sb-btn--dark" data-open-guide="' + s.no + '">Field guide</button>' +
              '<button type="button" class="sb-btn" data-personal="' + s.no + '">My page →</button>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";
    return { label: s.no + " · " + s.short, html };
  }

  function personalStatusText(no) {
    const visited = SV.state.visited.has(no), planned = SV.state.planned.has(no);
    return visited ? ("Stamped · " + (SV.state.visitDates[no] || defaultDateStr(no))) : planned ? "On my plan" : "Not planned yet";
  }
  function personalPhotosHTML(no) {
    const mems = memoriesForNo(no);
    if (!mems.length) return '<div class="formula-note" style="grid-column:1/-1">No photographs yet — add your own above.</div>';
    return mems.slice(0, 6).map(m =>
      '<div class="pg__mini">' +
        '<img src="' + esc(m.thumb || m.data) + '" alt="' + esc(m.caption || m.note || "My photograph") + '" data-pview="' + esc(m.id) + '" data-pno="' + no + '" style="cursor:pointer">' +
        '<button type="button" data-pdel="' + esc(m.id) + '" data-pno="' + no + '" aria-label="Delete photograph">×</button>' +
      "</div>"
    ).join("");
  }
  function sbPersonalPhotos(no) {
    const mems = memoriesForNo(no);
    if (!mems.length) {
      return '<div class="sb-empty" data-pgrid="' + no + '"><span>Paste your own photographs here</span><span>Tap “+ Add photos” ✦</span></div>';
    }
    return '<div class="sb-polaroid-wall" data-pgrid="' + no + '">' + mems.slice(0, 6).map((m, i) => {
      const lay = sbMemLayout(m);
      const defX = [3, 27, 51, 15, 39, 3][i % 6], defY = [4, 3, 5, 52, 52, 52][i % 6];
      const x = lay.x != null ? lay.x : defX, y = lay.y != null ? lay.y : defY;
      const w = lay.w || 24, h = lay.h || 42, rot = lay.rot != null ? lay.rot : ((i % 2 ? 1 : -1) * (2 + (i % 3)));
      return '<div class="sb-pmin sb-dec" data-sbid="' + esc(m.id) + '" data-sbkind="memory" style="left:' + x + '%;top:' + y + '%;--w:' + w + '%;--h:' + h + '%;--rot:' + rot + 'deg;width:' + w + '%;height:' + h + '%">' +
        '<div class="sb-photo" style="width:100%;height:100%;--rot:0deg">' +
          '<img src="' + esc(m.thumb || m.data) + '" alt="' + esc(m.caption || m.note || "My photograph") + '" data-pview="' + esc(m.id) + '" data-pno="' + no + '" style="cursor:pointer">' +
          (m.caption ? '<figcaption class="sb-photo__cap">' + esc(m.caption) + "</figcaption>" : "") +
        "</div>" +
        '<button type="button" data-pdel="' + esc(m.id) + '" data-pno="' + no + '" aria-label="Delete photograph">×</button>' +
      "</div>";
    }).join("") + "</div>";
  }
  function sbMemLayout(m) {
    try { const o = JSON.parse(m.layout || "{}"); return o && typeof o === "object" ? o : {}; } catch (_) { return {}; }
  }
  function pagePersonal(i) {
    const s = STATIONS[i];
    const no = s.no;
    const planned = SV.state.planned.has(no), visited = SV.state.visited.has(no);
    const chk = (SV.state.itinerary.checklist && SV.state.itinerary.checklist[no]) || {};
    const note = SV.state.notes[no] || "";
    const days = daysFor(no);
    const it = SV.state.itinerary;
    const localExp = Math.round(days * ((Number(it.stayRate) || 0) + (Number(it.foodRate) || 0)));
    const mems = memoriesForNo(no);
    const html =
      '<div class="sb-canvas">' +
        '<div class="sb-pg sb-pg--personal">' +
          '<div class="sb-p-top">' +
            '<div class="sb-scrap sb-p-top__scrap" style="--rot:1deg">' +
              '<div class="sb-mono">MY MEMORIES · ' + esc(s.monthShort.toUpperCase()) + "</div>" +
              '<div class="sb-hand sb-p-top__title">' + esc(s.name) + "</div>" +
              '<div class="sb-mono" data-pstatusline="' + no + '">' + esc(personalStatusText(no)) + "</div>" +
            "</div>" +
            '<div class="sb-stamp' + (visited ? " sb-stamp--forest" : "") + '" data-pstamp="' + no + '" style="--sz:58px;--rot:7deg;opacity:' + (visited ? ".9" : ".32") + '"><span data-pstamptext="' + no + '">' + (visited ? "VISITED" : planned ? "PLANNED" : "OPEN") + '</span><b>' + esc(s.short) + '</b><span>2027</span></div>' +
          "</div>" +
          '<div class="sb-p-left">' +
            '<div class="sb-p-photos">' + sbPersonalPhotos(no) + "</div>" +
            '<div class="sb-p-notes">' +
              '<div class="sb-hand">My notes</div>' +
              '<textarea class="sb-textarea" data-pnote="' + no + '" maxlength="4000" placeholder="Routes, stays, small details...">' + esc(note) + "</textarea>" +
              '<div class="sb-mono"><span data-psaved="' + no + '">Saved locally</span> · <span data-pcount="' + no + '">' + note.length + "/4000</span></div>" +
            "</div>" +
          "</div>" +
          '<div class="sb-p-right">' +
            '<div class="sb-p-map">' +
              '<div class="sb-mapbox">' + sbLocatorSVG(no) + "</div>" +
              '<div class="sb-mono sb-p-map__label"><b>' + esc(s.name.toUpperCase()) + '</b><span>DIST. ' + esc(s.district.toUpperCase()) + "</span></div>" +
            "</div>" +
            '<div class="sb-scrap sb-scrap--kraft sb-p-checklist">' +
              '<div class="sb-hand">Things to do</div>' +
              '<div class="sb-chain">' + CHECK_ITEMS.map(([key, label]) => {
                const on = !!chk[key];
                return '<label class="sb-chk"><input type="checkbox" data-pcheck="' + key + '" data-pno="' + no + '"' + (on ? " checked" : "") + "><span>" + label + "</span></label>";
              }).join("") + "</div>" +
            "</div>" +
            '<div class="sb-ticket sb-p-ticket"><b>' + esc(s.monthShort.toUpperCase()) + " · " + days + "d</b>Stay + food ≈ ₹" + fmtINR(localExp) + "</div>" +
            '<div class="sb-mono sb-p-expense" data-p-expense="' + no + '">Travel on Budget page</div>' +
          "</div>" +
          '<div class="sb-p-bottom">' +
            '<div class="sb-p-bottom__fields">' +
              '<input class="sb-input" type="date" data-pdate="' + no + '" value="' + esc(SV.state.visitDates[no] || "") + '" aria-label="Visit date">' +
              '<input class="sb-input" type="number" data-pdays="' + no + '" min="0.25" max="60" step="0.25" value="' + days + '" aria-label="Days">' +
            "</div>" +
            '<div class="sb-p-bottom__actions">' +
              '<button type="button" class="sb-btn sb-btn--dark" data-pupbtn="' + no + '">+ Add photos</button>' +
              '<button type="button" class="sb-btn" data-sb-edit="' + no + '">✦ Decorate</button>' +
              '<button type="button" class="sb-btn" data-pbudget="' + no + '">Budget →</button>' +
              '<button type="button" class="sb-btn" data-go-page="' + (4 + 2 * i) + '">← Field page</button>' +
            "</div>" +
            '<span class="sb-mono" data-pupstatus="' + no + '" aria-live="polite">' + mems.length + (mems.length === 1 ? " photo" : " photos") + "</span>" +
            '<input type="file" data-pfile="' + no + '" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple style="display:none">' +
          "</div>" +
        "</div>" +
      "</div>";
    return { label: "My page · " + s.monthShort, html };
  }

  function placeOptionsHTML(selected, includeAll) {
    const opts = [];
    if (includeAll) opts.push('<option value="all"' + (selected === "all" ? " selected" : "") + ">All places</option>");
    STATIONS.forEach(s => {
      opts.push('<option value="' + s.no + '"' + (selected === s.no ? " selected" : "") + ">" + s.no + " · " + esc(s.name) + "</option>");
    });
    return opts.join("");
  }

  function planButtonsInPlace(no) {
    const planned = SV.state.planned.has(no), visited = SV.state.visited.has(no);
    const it = SV.state.itinerary || {};
    const days = daysFor(no);
    const localExp = Math.round(days * ((Number(it.stayRate) || 0) + (Number(it.foodRate) || 0)));
    root.querySelectorAll("[data-pplan]").forEach(b => {
      if (b.getAttribute("data-pplan") !== no) return;
      b.setAttribute("aria-pressed", String(planned));
      b.classList.toggle("sb-btn--on", planned);
      b.textContent = planned ? "Planned ✓" : "Plan it";
    });
    root.querySelectorAll("[data-plan]").forEach(b => {
      if (b.getAttribute("data-plan") !== no) return;
      b.setAttribute("aria-pressed", String(planned));
      b.classList.toggle("sb-btn--on", planned);
      b.textContent = planned ? "Planned ✓" : "Plan";
    });
    root.querySelectorAll("[data-pvisit]").forEach(b => {
      if (b.getAttribute("data-pvisit") !== no) return;
      b.setAttribute("aria-pressed", String(visited));
      b.classList.toggle("sb-btn--terra", visited);
      b.textContent = visited ? "Stamped ✓" : "Collect stamp";
    });
    root.querySelectorAll("[data-visit]").forEach(b => {
      if (b.getAttribute("data-visit") !== no) return;
      b.setAttribute("aria-pressed", String(visited));
      b.classList.toggle("sb-btn--terra", visited);
      b.textContent = visited ? "Stamped ✓" : "Stamp";
    });
    root.querySelectorAll("[data-pstamp]").forEach(el => {
      if (el.getAttribute("data-pstamp") !== no) return;
      el.classList.toggle("is-collected", visited);
      el.classList.toggle("sb-stamp--forest", visited);
      el.style.opacity = visited ? ".9" : (planned ? ".6" : ".32");
    });
    root.querySelectorAll("[data-pstamptext]").forEach(el => {
      if (el.getAttribute("data-pstamptext") !== no) return;
      el.textContent = visited ? "VISITED" : planned ? "PLANNED" : "OPEN";
    });
    root.querySelectorAll("[data-pstatusline]").forEach(el => {
      if (el.getAttribute("data-pstatusline") !== no) return;
      const target = el.querySelector("span") || el;
      target.textContent = personalStatusText(no);
    });
    root.querySelectorAll("[data-p-expense]").forEach(el => {
      if (el.getAttribute("data-p-expense") !== no) return;
      el.textContent = "Local stay + food ≈ ₹" + fmtINR(localExp) + " (" + days + "d; travel on Budget page).";
    });
  }

  function itTableHTML(ci) {
    let h = "<thead><tr><th>#</th><th>Place</th><th>Days</th><th>Leg km</th><th>Order</th></tr></thead><tbody>";
    if (!ci.rows.length) {
      h += '<tr data-rk="empty"><td colspan="5" style="text-align:left">No stops selected — pick places below to build a route.</td></tr>';
    } else {
      ci.rows.forEach((r, i) => {
        h += '<tr data-rk="row:' + r.no + '"><td>' + (i + 1) + "</td>" +
          "<td><b>" + r.no + "</b> " + esc(r.s.short || r.s.name) + "</td>" +
          '<td><input type="number" class="book-input" data-itdays="' + r.no + '" min="0.25" max="60" step="0.25" value="' + r.days + '" style="width:52px" aria-label="Days in ' + esc(r.s.name) + '"></td>' +
          "<td><span data-leg-km=\"" + r.no + '">' + r.leg.roadKm + "</span></td>" +
          '<td style="white-space:nowrap">' +
            '<button type="button" class="book-ctl book-ctl--sm" data-reorder="' + r.no + '" data-dir="-1"' + (i === 0 ? " disabled" : "") + ' aria-label="Move ' + esc(r.s.name) + ' earlier">↑</button> ' +
            '<button type="button" class="book-ctl book-ctl--sm" data-reorder="' + r.no + '" data-dir="1"' + (i === ci.rows.length - 1 ? " disabled" : "") + ' aria-label="Move ' + esc(r.s.name) + ' later">↓</button>' +
          "</td></tr>";
      });
    }
    h += '<tr class="is-return" data-rk="return"><td colspan="2">Return to ' + esc(ci.startLabel) + "</td><td></td>" +
      '<td><span data-return-km="' + ci.returnKm + '">' + ci.returnKm + "</span></td><td></td></tr>";
    h += '<tr class="is-total" data-rk="total"><td colspan="2">Total</td><td><span data-total-days>' + ci.totalDays + "</span></td>" +
      "<td><span data-total-km>" + ci.totalRoadKm + "</span></td><td></td></tr></tbody>";
    return h;
  }

  function pageItinerary() {
    const ci = computeItinerary();
    const it = ci.it;
    let chain = '<span class="it-chip it-chip--origin">' + esc(ci.startLabel) + "</span>";
    if (!ci.rows.length) {
      chain += '<span class="it-chip">No stops selected</span>';
    } else {
      ci.rows.forEach(r => { chain += '<span class="it-chip">' + r.no + " " + esc(r.s.short || r.s.name) + "</span>"; });
      chain += '<span class="it-chip it-chip--origin">Return</span>';
    }
    let donePrep = 0;
    ci.active.forEach(no => {
      const c = (it.checklist && it.checklist[no]) || {};
      if (CHECK_ITEMS.every(([k]) => !!c[k])) donePrep++;
    });
    const html =
      '<div class="book-eyebrow">MY ROUTE · MY ORDER</div>' +
      '<h3 class="book-title">Itinerary</h3>' +
      '<div class="it-chain" id="itChain">' + chain + "</div>" +
      '<div class="it-params" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:2px 0 4px">' +
        '<label class="pg__field"><span>Start</span><input class="book-input" id="itinStart" value="' + esc(it.startLocation || "") + '" maxlength="60"></label>' +
        '<label class="pg__field"><span>With</span><input class="book-input" id="itinCompanions" value="' + esc(it.companions || "") + '" maxlength="60"></label>' +
        '<label class="pg__field"><span>People</span><input class="book-input" id="itinTravellers" type="number" min="1" max="50" step="1" value="' + (Number(it.travellers) || 1) + '"></label>' +
        '<label class="pg__field"><span>Road factor</span><input class="book-input" id="itinRoadFactor" type="number" min="1" max="3" step="0.05" value="' + (Number(it.roadFactor) || 1.25) + '"></label>' +
      "</div>" +
      '<div class="itin-mid">' +
        "<div>" +
          '<div class="table-wrap"><table class="it-table" id="itTable">' + itTableHTML(ci) + "</table></div>" +
          '<div class="pg__actions" style="margin-top:2px">' +
            '<button type="button" class="book-ctl book-ctl--sm" id="itinAll">All</button>' +
            '<button type="button" class="book-ctl book-ctl--sm" id="itinClear">None</button>' +
            '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" id="itinCopy">Copy</button>' +
            '<button type="button" class="book-ctl book-ctl--sm" data-print="full">Print</button>' +
          "</div>" +
          '<div class="saved-hint" id="itinCopyStatus" aria-live="polite">' + donePrep + " of " + ci.active.length + " active checklists complete</div>" +
        "</div>" +
        '<div class="itin-side">' + mapSVG({ routeNos: ci.active }) + "</div>" +
      "</div>" +
      '<div class="itin-chips" style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px">' + STATIONS.map(s => {
        const on = SV.state.planned.has(s.no);
        return '<button type="button" class="book-ctl book-ctl--sm' + (on ? " book-ctl--dark" : "") + '" data-itin-toggle="' + s.no + '" aria-pressed="' + on + '" title="' + esc(s.name) + '" style="padding:2px 6px">' + s.no + "</button>";
      }).join("") + "</div>" +
      '<div class="formula-note">' + esc(FORMULA_NOTE) + "</div>";
    return { label: "Itinerary", html };
  }

  function refreshItineraryTable() {
    const tbl = $("itTable");
    if (!tbl) return;
    const ci = computeItinerary();
    const tmp = document.createElement("table");
    tmp.innerHTML = itTableHTML(ci);
    const newHead = tmp.querySelector("thead");
    const oldHead = tbl.querySelector("thead");
    if (newHead && (!oldHead || oldHead.innerHTML !== newHead.innerHTML)) {
      if (oldHead) oldHead.innerHTML = newHead.innerHTML;
      else tbl.insertBefore(newHead, tbl.firstChild);
    }
    let tbody = tbl.querySelector("tbody");
    const newBody = tmp.querySelector("tbody");
    if (!tbody) {
      tbody = document.createElement("tbody");
      tbl.appendChild(tbody);
    }
    if (newBody) {
      const pool = new Map(), anon = [];
      Array.from(tbody.children).forEach(tr => {
        const rk = tr.getAttribute("data-rk");
        if (rk && !pool.has(rk)) pool.set(rk, tr); else anon.push(tr);
      });
      const setTxt = (el, val) => { if (el && el.textContent !== val) el.textContent = val; };
      const placeRow = (node, idx) => {
        const curAt = tbody.children[idx];
        if (curAt === node) return;
        const activeEl = document.activeElement;
        const hadFocus = activeEl && node.contains(activeEl);
        tbody.insertBefore(node, curAt || null);
        if (hadFocus) { try { activeEl.focus({ preventScroll: true }); } catch (_) {} }
      };
      Array.from(newBody.children).forEach((src, i) => {
        const rk = src.getAttribute("data-rk") || "";
        let cur = pool.get(rk);
        if (cur) pool.delete(rk);
        if (!cur) {
          cur = src.cloneNode(true);
          placeRow(cur, i);
          return;
        }
        if (cur.className !== src.className) cur.className = src.className;
        if (rk.indexOf("row:") === 0) {
          setTxt(cur.children[0], src.children[0].textContent);
          if (cur.children[1] && src.children[1] && cur.children[1].textContent !== src.children[1].textContent) cur.children[1].innerHTML = src.children[1].innerHTML;
          const ciIn = cur.querySelector("input[data-itdays]"), siIn = src.querySelector("input[data-itdays]");
          if (ciIn && siIn && document.activeElement !== ciIn && ciIn.value !== siIn.value) ciIn.value = siIn.value;
          const legEl = cur.querySelector("[data-leg-km]"), sLeg = src.querySelector("[data-leg-km]");
          if (legEl && sLeg) setTxt(legEl, sLeg.textContent);
          cur.querySelectorAll("button[data-reorder]").forEach(b => {
            const nb = src.querySelector('button[data-reorder="' + b.getAttribute("data-reorder") + '"][data-dir="' + b.getAttribute("data-dir") + '"]');
            if (nb && b.disabled !== nb.disabled) b.disabled = nb.disabled;
          });
        } else if (rk === "return") {
          if (cur.children[0] && src.children[0]) setTxt(cur.children[0], src.children[0].textContent);
          const rEl = cur.querySelector("[data-return-km]"), sREl = src.querySelector("[data-return-km]");
          if (rEl && sREl) setTxt(rEl, sREl.textContent);
        } else if (rk === "total") {
          const td = cur.querySelector("[data-total-days]"), std = src.querySelector("[data-total-days]");
          if (td && std) setTxt(td, std.textContent);
          const tk = cur.querySelector("[data-total-km]"), stk = src.querySelector("[data-total-km]");
          if (tk && stk) setTxt(tk, stk.textContent);
        } else {
          if (cur.children[0] && src.children[0]) setTxt(cur.children[0], src.children[0].textContent);
        }
        placeRow(cur, i);
      });
      pool.forEach(tr => tr.remove());
      anon.forEach(tr => tr.remove());
    }
    const chain = $("itChain");
    if (chain) {
      let c = '<span class="it-chip it-chip--origin">' + esc(ci.startLabel) + "</span>";
      if (!ci.rows.length) c += '<span class="it-chip">No stops selected</span>';
      else { ci.rows.forEach(r => { c += '<span class="it-chip">' + r.no + " " + esc(r.s.short || r.s.name) + "</span>"; }); c += '<span class="it-chip it-chip--origin">Return</span>'; }
      chain.innerHTML = c;
    }
    root.querySelectorAll("[data-itin-toggle]").forEach(b => {
      const on = SV.state.planned.has(b.getAttribute("data-itin-toggle"));
      b.classList.toggle("book-ctl--dark", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const sideMap = root.querySelector(".itin-side");
    if (sideMap && !sideMap.matches(":hover")) {
      const oldSvg = sideMap.querySelector("svg");
      if (oldSvg) oldSvg.outerHTML = mapSVG({ routeNos: ci.active });
    }
    const body = tbl.closest(".book-page__body");
    if (body) fitBodyEl(body);
  }

  function budgetSummaryHTML(ci) {
    return (
      '<div class="bud-line"><span>Transport (road km × rate)</span><span data-bud="transport">' + ci.costs.transport + "</span></div>" +
      '<div class="bud-line"><span>Stay (days × stay rate)</span><span data-bud="stay">' + ci.costs.stay + "</span></div>" +
      '<div class="bud-line"><span>Food (days × food rate × people)</span><span data-bud="food">' + ci.costs.food + "</span></div>" +
      '<div class="bud-line"><strong>Estimated total (₹)</strong><strong data-bud="total" style="font-size:13px">' + ci.costs.total + "</strong></div>" +
      '<div class="bud-line"><span>Budget target (₹)</span><span data-bud="cap">' + ci.budgetCap + "</span></div>" +
      '<div class="bud-line"><span data-bud-diff-label>' + ci.diffLabel + '</span><span data-bud-diff="' + ci.diff + '">' + ci.diff + "</span></div>" +
      '<div class="bud-line"><span>Road km / total days</span><span><span data-bud="km" data-bud-km>' + ci.totalRoadKm + '</span> · <span data-bud="days" data-bud-days>' + ci.totalDays + "</span></span></div>"
    );
  }

  function pageBudget() {
    const ci = computeItinerary(), it = ci.it;
    const pct = ci.budgetCap > 0 ? clamp(Math.round(ci.costs.total / ci.budgetCap * 100), 0, 100) : 0;
    const html =
      '<div class="book-eyebrow">BUDGET · TRANSPARENT ESTIMATE</div>' +
      '<h3 class="book-title">Budget</h3>' +
      '<p class="pg__summary" id="budHuman">Est. ₹' + fmtINR(ci.costs.total) + " against ₹" + fmtINR(ci.budgetCap) + " target — " + esc(ci.diffLabel) + ".</p>" +
      '<div class="form-grid2">' +
        '<label class="pg__field"><span>Transport per km (₹)</span><input class="book-input" id="budTransport" type="number" min="0" step="0.5" value="' + (Number(it.transportRate) || 0) + '"></label>' +
        '<label class="pg__field"><span>Stay per day (₹)</span><input class="book-input" id="budStay" type="number" min="0" step="50" value="' + (Number(it.stayRate) || 0) + '"></label>' +
        '<label class="pg__field"><span>Food per person-day (₹)</span><input class="book-input" id="budFood" type="number" min="0" step="50" value="' + (Number(it.foodRate) || 0) + '"></label>' +
        '<label class="pg__field"><span>Budget target (₹)</span><input class="book-input" id="budCap" type="number" min="0" step="500" value="' + ci.budgetCap + '"></label>' +
      "</div>" +
      '<div id="budSummary" style="margin-top:4px">' + budgetSummaryHTML(ci) + "</div>" +
      '<div class="bud-bar"><i id="budBarFill" style="width:' + pct + '%"></i></div>' +
      '<div class="formula-note">Numbers above are plain ₹ figures. Balance = target − total (positive is under target). Road km and days come from your Itinerary page.</div>' +
      '<div class="pg__actions">' +
        '<button type="button" class="book-ctl book-ctl--sm" data-go-page="28">← Itinerary</button>' +
        '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" data-print="full">Print budget</button>' +
      "</div>";
    return { label: "Budget", html };
  }

  function updateBudgetSummary() {
    const box = $("budSummary");
    if (!box) return;
    const ci = computeItinerary();
    box.innerHTML = budgetSummaryHTML(ci);
    const it = ci.it;
    [["budTransport", it.transportRate], ["budStay", it.stayRate], ["budFood", it.foodRate], ["budCap", ci.budgetCap]].forEach(pair => {
      const el = $(pair[0]);
      if (!el) return;
      const s = String(Number(pair[1]) || 0);
      if (el.value === s) { delete el.dataset.budDirty; return; }
      if (document.activeElement !== el || el.dataset.budDirty !== "1") {
        el.value = s;
        delete el.dataset.budDirty;
      }
    });
    const pct = ci.budgetCap > 0 ? clamp(Math.round(ci.costs.total / ci.budgetCap * 100), 0, 100) : 0;
    const bar = $("budBarFill");
    if (bar) bar.style.width = pct + "%";
    const hum = $("budHuman");
    if (hum) hum.textContent = "Est. ₹" + fmtINR(ci.costs.total) + " against ₹" + fmtINR(ci.budgetCap) + " target — " + ci.diffLabel + ".";
  }

  function pagePassport(part) {
    const list = part === 0 ? STATIONS.slice(0, 6) : STATIONS.slice(6, 12);
    const vc = SV.state.visited.size;
    const unlocked = vc === 12;
    const html =
      '<div class="book-eyebrow">PASSPORT · ' + (part === 0 ? "STAMPS 01–06" : "STAMPS 07–12") + "</div>" +
      '<div class="p-head"><h3 class="book-title" style="margin:0">Passport</h3><div style="font-size:11px"><span' + (part === 0 ? ' id="passVisitedCount"' : '') + ' data-pass-vc="1">' + vc + '</span><span> / 12</span></div></div>' +
      '<div' + (part === 0 ? ' id="passUnlock"' : '') + ' class="formula-note' + (unlocked ? " is-unlocked" : "") + '" data-pass-unlock="1" data-unlocked="' + unlocked + '" style="' + (unlocked ? "border:1.5px solid #d6a15a;background:rgba(214,161,90,.14);padding:4px 6px;font-weight:600;color:#182923;" : "") + '">' +
        (unlocked ? esc(UNLOCK) : "Stamp all 12 places to unlock the year seal. Collected: " + vc + " of 12.") +
      "</div>" +
      '<div class="passport-grid">' + list.map(s => {
        const vis = SV.state.visited.has(s.no), pl = SV.state.planned.has(s.no);
        const vd = SV.state.visitDates[s.no] || "";
        return '<div class="passport-stamp' + (vis ? " is-visited" : "") + (pl ? " is-planned" : "") + '" data-passcard="' + s.no + '">' +
          '<span class="passport-stamp__seal" aria-hidden="true">' + (vis ? "✓" : "") + "</span>" +
          '<div class="passport-stamp__no">NO. ' + s.no + " · " + esc(s.monthShort.toUpperCase()) + "</div>" +
          '<div class="passport-stamp__name">' + esc(s.name) + "</div>" +
          '<div class="passport-stamp__date" data-passdate-label="' + s.no + '">' + (vd ? "Visited " + esc(vd) : "Not stamped") + "</div>" +
          '<input type="date" class="passport-stamp__input" data-passdate="' + s.no + '" value="' + esc(vd) + '" aria-label="Visit date for ' + esc(s.name) + '">' +
          '<button type="button" class="book-ctl passport-stamp__btn' + (vis ? " is-on" : "") + '" data-passbtn="' + s.no + '" aria-pressed="' + vis + '">' + (vis ? "Stamped" : "Collect stamp") + "</button>" +
        "</div>";
      }).join("") + "</div>" +
      '<div class="pg__actions">' +
        '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark"' + (part === 0 ? ' id="passPrint"' : '') + ' data-print="passport">Print passport PDF</button>' +
        (part === 0
          ? '<button type="button" class="book-ctl book-ctl--sm" data-go-page="31">Stamps 07–12 →</button>'
          : '<button type="button" class="book-ctl book-ctl--sm" data-go-page="30">← Stamps 01–06</button>') +
      "</div>";
    return { label: part === 0 ? "Passport I" : "Passport II", html };
  }

  function updatePassportInPlace(no) {
    const card = findByData(root, "data-passcard", no);
    const vis = SV.state.visited.has(no);
    if (card) {
      card.classList.toggle("is-visited", vis);
      card.classList.toggle("is-planned", SV.state.planned.has(no));
      const lbl = card.querySelector("[data-passdate-label]");
      if (lbl) lbl.textContent = SV.state.visitDates[no] ? "Visited " + SV.state.visitDates[no] : "Not stamped";
      const btn = card.querySelector("[data-passbtn]");
      if (btn) { btn.classList.toggle("is-on", vis); btn.setAttribute("aria-pressed", String(vis)); btn.textContent = vis ? "Stamped" : "Collect stamp"; }
      const seal = card.querySelector(".passport-stamp__seal");
      if (seal) seal.textContent = vis ? "✓" : "";
      const di = card.querySelector("[data-passdate]");
      if (di) di.value = SV.state.visitDates[no] || "";
    }
    const vc = SV.state.visited.size;
    root.querySelectorAll("[data-pass-vc]").forEach(countEl => { countEl.textContent = vc; });
    root.querySelectorAll("[data-pass-unlock]").forEach(un => {
      const u = vc === 12;
      un.dataset.unlocked = String(u);
      un.textContent = u ? UNLOCK : "Stamp all 12 places to unlock the year seal. Collected: " + vc + " of 12.";
      un.style.border = u ? "1.5px solid #d6a15a" : "";
      un.style.background = u ? "rgba(214,161,90,.14)" : "";
      un.style.padding = u ? "4px 6px" : "";
      un.style.fontWeight = u ? "600" : "";
    });
    planButtonsInPlace(no);
  }

  function albumWindowData() {
    const all = orderedMemories();
    const pages = Math.max(1, Math.ceil(all.length / ALBUM_SLOTS));
    albumBatch = clamp(albumBatch, 0, pages - 1);
    const start = albumBatch * ALBUM_SLOTS;
    return { all, items: all.slice(start, start + ALBUM_SLOTS), start, pages, page: albumBatch };
  }

  function albumGridInnerHTML() {
    const w = albumWindowData();
    let h = "";
    for (let i = 0; i < ALBUM_SLOTS; i++) {
      const m = w.items[i];
      if (m) {
        const s = stByNo(m.place);
        const cap = m.caption || m.date || "";
        h += '<div class="gr__item" data-album-slot="' + i + '" data-album-view="' + esc(m.id) + '" tabindex="0" role="button" style="cursor:pointer">' +
          '<img src="' + esc(m.thumb || m.data) + '" alt="' + esc(cap || s.name) + '">' +
          '<div class="gr__cap"><b>' + s.no + " · " + esc(s.short || s.name) + '</b>' + esc(String(cap).slice(0, 60)) + "</div>" +
          "</div>";
      } else {
        h += '<div class="gr__item gr__empty" data-album-slot="' + i + '">Empty frame</div>';
      }
    }
    return h;
  }

  function refreshAlbumInPlace() {
    const g = root.querySelector("[data-album-grid]");
    if (g) {
      const li = Math.max(0, LAYOUTS.indexOf(SV.state.album.layout));
      g.className = "gr " + LAYOUT_GR_CLASS[li];
      g.innerHTML = albumGridInnerHTML();
    }
    root.querySelectorAll("[data-album-layout]").forEach(b => {
      const on = b.getAttribute("data-album-layout") === SV.state.album.layout;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const w = albumWindowData();
    const info = $("albumWinInfo");
    if (info) info.textContent = w.all.length ? (w.start + 1) + "–" + Math.min(w.all.length, w.start + w.items.length) + " of " + w.all.length : "0 photographs yet";
    const prev = $("albumWinPrev"), next = $("albumWinNext");
    if (prev) prev.disabled = w.page <= 0;
    if (next) next.disabled = w.page >= w.pages - 1;
    if (g) { const b = g.closest(".book-page__body"); if (b) fitBodyEl(b); }
  }

  function pageAlbum() {
    const li = Math.max(0, LAYOUTS.indexOf(SV.state.album.layout));
    const w = albumWindowData();
    const html =
      '<div class="book-eyebrow">ALBUM · FIVE LAYOUTS</div>' +
      '<h3 class="book-title">Album</h3>' +
      '<div class="pg__actions album-layouts" style="margin-top:0">' + LAYOUTS.map((k, i) =>
        '<button type="button" class="book-ctl album-layout' + (i === li ? " is-active" : "") + '" data-album-layout="' + k + '" aria-pressed="' + (i === li) + '">' + esc(LAYOUT_LABELS[i].split(" ")[0]) + "</button>"
      ).join("") + "</div>" +
      '<div class="gr ' + LAYOUT_GR_CLASS[li] + '" data-album-grid data-fit-grid style="display:grid;width:100%;margin:6px 0">' + albumGridInnerHTML() + "</div>" +
      '<div class="pc-thumb-bar">' +
        '<div style="display:flex;gap:4px;align-items:center">' +
          '<button type="button" class="book-ctl book-ctl--sm" id="albumWinPrev"' + (w.page <= 0 ? " disabled" : "") + ">←</button>" +
          '<span id="albumWinInfo">' + (w.all.length ? (w.start + 1) + "–" + Math.min(w.all.length, w.start + w.items.length) + " of " + w.all.length : "0 photographs yet") + "</span>" +
          '<button type="button" class="book-ctl book-ctl--sm" id="albumWinNext"' + (w.page >= w.pages - 1 ? " disabled" : "") + ">→</button>" +
        "</div>" +
        '<div style="display:flex;gap:4px;align-items:center">' +
          '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" id="albumExportPng">Export PNG</button>' +
          '<button type="button" class="book-ctl book-ctl--sm" data-go-page="33">Arrange</button>' +
        "</div>" +
      "</div>" +
      '<div class="saved-hint" id="albumStatus">Add photographs on any personal page, then arrange captions and order on the Arrange page.</div>';
    return { label: "Album", html };
  }

  function arrFiltered() {
    const all = orderedMemories();
    return arrPlaceNo === "all" ? all : all.filter(m => m.place === arrPlaceNo);
  }

  function arrWindow() {
    const list = arrFiltered();
    const pages = Math.max(1, Math.ceil(list.length / ARR_PAGE_SIZE));
    arrangeBatch = clamp(arrangeBatch, 0, pages - 1);
    return { list, items: list.slice(arrangeBatch * ARR_PAGE_SIZE, arrangeBatch * ARR_PAGE_SIZE + ARR_PAGE_SIZE), base: arrangeBatch * ARR_PAGE_SIZE, pages, page: arrangeBatch };
  }

  function arrRowsHTML() {
    const w = arrWindow();
    if (!w.items.length) return '<p class="formula-note">No photographs in this view yet. Upload below or from a personal page.</p>';
    return w.items.map((m, i) => {
      const gi = w.base + i;
      const isFirst = gi === 0, isLast = gi === w.list.length - 1;
      return '<div class="arr-row" data-arrrow="' + esc(m.id) + '">' +
        '<img class="arr-thumb" src="' + esc(m.thumb || m.data) + '" alt="">' +
        '<div class="arr-fields">' +
          '<input class="arr-input book-input" type="text" data-arrcap="' + esc(m.id) + '" value="' + esc(m.caption || "") + '" maxlength="160" placeholder="Caption" aria-label="Caption">' +
          '<input class="arr-input book-input" type="text" data-arrnote="' + esc(m.id) + '" value="' + esc(m.note || "") + '" maxlength="500" placeholder="Note" aria-label="Note">' +
          '<div class="arr-meta" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            '<select class="book-select" data-arrplace="' + esc(m.id) + '" style="width:auto;max-width:48%" aria-label="Place">' + placeOptionsHTML(m.place, false) + "</select>" +
            '<label style="display:inline-flex;align-items:center;gap:3px"><input type="checkbox" data-arrshare="' + esc(m.id) + '"' + (m.shareable !== false ? " checked" : "") + '> Share</label>' +
          "</div>" +
        "</div>" +
        '<div class="arr-actions"><div class="arr-btns" style="display:flex;gap:2px">' +
          '<button type="button" class="book-ctl" data-arrmove="-1" data-arrid="' + esc(m.id) + '"' + (isFirst ? " disabled" : "") + ' aria-label="Move earlier">↑</button>' +
          '<button type="button" class="book-ctl" data-arrmove="1" data-arrid="' + esc(m.id) + '"' + (isLast ? " disabled" : "") + ' aria-label="Move later">↓</button>' +
          '<button type="button" class="book-ctl book-ctl--danger" data-arrdel="' + esc(m.id) + '">Del</button>' +
        "</div></div>" +
      "</div>";
    }).join("");
  }

  function arrPagerSync() {
    const w = arrWindow();
    const info = $("arrInfo"), prev = $("arrPrev"), next = $("arrNext");
    if (info) info.textContent = w.list.length ? (w.base + 1) + "–" + Math.min(w.list.length, w.base + w.items.length) + " of " + w.list.length : "0 items";
    if (prev) prev.disabled = w.page <= 0;
    if (next) next.disabled = w.page >= w.pages - 1;
  }

  function refreshArrList() {
    const list = $("arrList");
    if (list) {
      list.innerHTML = arrRowsHTML();
      arrPagerSync();
      const b = list.closest(".book-page__body");
      if (b) fitBodyEl(b);
    }
  }

  function pageArrange() {
    const w = arrWindow();
    const infoTxt = w.list.length ? (w.base + 1) + "–" + Math.min(w.list.length, w.base + w.items.length) + " of " + w.list.length : "0 items";
    const html =
      '<div class="book-eyebrow">ARRANGE · ORDER &amp; CAPTIONS</div>' +
      '<h3 class="book-title">Arrange</h3>' +
      '<div style="display:flex;gap:6px;align-items:center;margin-bottom:3px">' +
        '<select class="book-select" id="arrPlace" aria-label="Filter place" style="flex:1;min-width:0">' + placeOptionsHTML(arrPlaceNo, true) + "</select>" +
        '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" id="arrAddBtn">+ Add</button>' +
        '<input type="file" id="arrAddFile" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple style="display:none">' +
      "</div>" +
      '<div id="arrList">' + arrRowsHTML() + "</div>" +
      '<div class="pc-thumb-bar">' +
        '<div style="display:flex;gap:4px;align-items:center">' +
          '<button type="button" class="book-ctl book-ctl--sm" id="arrPrev"' + (w.page <= 0 ? " disabled" : "") + '>←</button><span id="arrInfo">' + infoTxt + '</span><button type="button" class="book-ctl book-ctl--sm" id="arrNext"' + (w.page >= w.pages - 1 ? " disabled" : "") + ">→</button>" +
        "</div>" +
        '<span class="saved-hint" id="arrStatus" style="margin:0" aria-live="polite"></span>' +
      "</div>";
    return { label: "Arrange", html };
  }

  function moveArrItem(idStr, delta) {
    const list = arrFiltered();
    const i = list.findIndex(m => String(m.id) === String(idStr));
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return false;
    const full = orderedMemories().map(m => m.id);
    const ia = full.indexOf(list[i].id), ib = full.indexOf(list[j].id);
    if (ia < 0 || ib < 0) return false;
    [full[ia], full[ib]] = [full[ib], full[ia]];
    batchSync(() => SV.setAlbum({ order: full }));
    const w = arrWindow();
    if (arrangeBatch >= w.pages) arrangeBatch = w.pages - 1;
    refreshArrList();
    const btns = root.querySelectorAll('[data-arrmove="' + delta + '"]');
    for (const b of btns) {
      if (String(b.getAttribute("data-arrid")) === String(idStr) && !b.disabled) { b.focus({ preventScroll: true }); break; }
    }
    return true;
  }

  function journalList() {
    const all = orderedMemories();
    return journalFilter === "all" ? all : all.filter(m => m.place === journalFilter);
  }

  function journalWindow() {
    const list = journalList();
    const pages = Math.max(1, Math.ceil(list.length / J_PAGE_SIZE));
    journalBatch = clamp(journalBatch, 0, pages - 1);
    return { list, items: list.slice(journalBatch * J_PAGE_SIZE, journalBatch * J_PAGE_SIZE + J_PAGE_SIZE), pages, page: journalBatch };
  }

  function journalRowsHTML() {
    const w = journalWindow();
    if (!w.items.length) return '<p class="formula-note">No journal entries here yet. Add one below or on a personal page.</p>';
    return w.items.map(m => {
      const s = stByNo(m.place);
      return '<div class="j-row" data-jrow="' + esc(m.id) + '">' +
        '<div class="j-row__top">' +
          '<img class="j-thumb" src="' + esc(m.thumb || m.data) + '" data-jview="' + esc(m.id) + '" alt="' + esc(s.name) + '">' +
          '<div class="j-fields">' +
            '<input class="book-input" data-jcap="' + esc(m.id) + '" value="' + esc(m.caption || "") + '" maxlength="160" placeholder="Caption" aria-label="Caption">' +
            '<input class="book-input" type="date" data-jdate="' + esc(m.id) + '" value="' + esc(m.date || "") + '" aria-label="Memory date">' +
            '<textarea class="book-textarea j-note" data-jnote="' + esc(m.id) + '" rows="2" maxlength="600" placeholder="Journal note…" style="grid-column:1/-1" aria-label="Journal note">' + esc(m.note || "") + "</textarea>" +
          "</div>" +
        "</div>" +
        '<div class="j-foot" style="display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap;margin-top:2px">' +
          '<select class="book-select" data-jplace="' + esc(m.id) + '" style="width:auto;max-width:44%" aria-label="Place">' + placeOptionsHTML(m.place, false) + "</select>" +
          '<label><input type="checkbox" data-jshare="' + esc(m.id) + '"' + (m.shareable !== false ? " checked" : "") + "> Share</label>" +
          '<div style="display:flex;gap:3px">' +
            '<button type="button" class="book-ctl book-ctl--sm" data-jopen="' + esc(m.id) + '">View</button>' +
            '<button type="button" class="book-ctl book-ctl--sm book-ctl--danger" data-jdel="' + esc(m.id) + '">Del</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    }).join("");
  }

  function journalPagerSync() {
    const w = journalWindow();
    const info = $("jInfo"), prev = $("jPrev"), next = $("jNext");
    if (info) info.textContent = w.list.length ? (w.page * J_PAGE_SIZE + 1) + "–" + Math.min(w.list.length, (w.page + 1) * J_PAGE_SIZE) + " of " + w.list.length : "0 entries";
    if (prev) prev.disabled = w.page <= 0;
    if (next) next.disabled = w.page >= w.pages - 1;
  }

  function refreshJournalList() {
    const list = $("jList");
    if (list) {
      list.innerHTML = journalRowsHTML();
      journalPagerSync();
      const b = list.closest(".book-page__body");
      if (b) fitBodyEl(b);
    }
  }

  function pageJournal() {
    const w = journalWindow();
    const infoTxt = w.list.length ? (w.page * J_PAGE_SIZE + 1) + "–" + Math.min(w.list.length, (w.page + 1) * J_PAGE_SIZE) + " of " + w.list.length : "0 entries";
    const html =
      '<div class="book-eyebrow">JOURNAL · MEMORIES</div>' +
      '<h3 class="book-title">Journal</h3>' +
      '<div style="display:grid;grid-template-columns:1fr auto;gap:5px;margin-bottom:3px">' +
        '<select class="book-select" id="jFilter" aria-label="Filter journal">' + placeOptionsHTML(journalFilter, true) + "</select>" +
        '<span style="display:inline-flex;gap:4px">' +
          '<select class="book-select" id="jAddPlace" aria-label="Add to place" style="width:78px">' + placeOptionsHTML(journalFilter !== "all" ? journalFilter : "01", false) + "</select>" +
          '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" id="jAddBtn">+ Add</button>' +
        "</span>" +
      "</div>" +
      '<input type="file" id="jAddFile" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple style="display:none">' +
      '<div id="jList">' + journalRowsHTML() + "</div>" +
      '<div class="pc-thumb-bar">' +
        '<div style="display:flex;gap:4px;align-items:center">' +
          '<button type="button" class="book-ctl book-ctl--sm" id="jPrev"' + (w.page <= 0 ? " disabled" : "") + '>←</button><span id="jInfo">' + infoTxt + '</span><button type="button" class="book-ctl book-ctl--sm" id="jNext"' + (w.page >= w.pages - 1 ? " disabled" : "") + ">→</button>" +
        "</div>" +
        '<span class="saved-hint" id="jStatus" style="margin:0" aria-live="polite"></span>' +
      "</div>";
    return { label: "Journal", html };
  }

  function pageRecap() {
    const vc = SV.state.visited.size, pc = SV.state.planned.size, mc = (SV.state.memories || []).length;
    const ci = computeItinerary();
    const nums = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
    const html =
      '<div class="book-eyebrow">YEAR IN REVIEW · 2027</div>' +
      '<h3 class="book-title">Recap</h3>' +
      '<div class="stat-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
        '<div class="stat-box"><span>Planned</span><strong id="recapPlanned">' + pc + "</strong></div>" +
        '<div class="stat-box"><span>Stamped</span><strong id="recapVisited">' + vc + "</strong></div>" +
        '<div class="stat-box"><span>Photos</span><strong id="recapPhotos">' + mc + "</strong></div>" +
        '<div class="stat-box"><span>Route days</span><strong id="recapDays">' + ci.totalDays + "</strong></div>" +
      "</div>" +
      mapSVG({ routeNos: selectedOrder().filter(no => SV.state.planned.has(no)) }) +
      '<div class="itin-chips" style="margin-top:4px">' + nums.map(no => {
        const vis = SV.state.visited.has(no);
        return '<span class="chk-chip' + (vis ? " is-on" : "") + '" style="justify-content:center">' + no + "</span>";
      }).join("") + "</div>" +
      '<div class="pg__quote" style="font-size:14px;margin:6px 0">' + esc(vc === 12 ? UNLOCK : SIGNATURE) + "</div>" +
      '<div class="pg__actions">' +
        '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" data-go-page="32">Album</button>' +
        '<button type="button" class="book-ctl book-ctl--sm" data-go-page="30">Passport</button>' +
        '<button type="button" class="book-ctl book-ctl--sm" data-go-page="34">Journal</button>' +
      "</div>";
    return { label: "Recap", html };
  }

  function pageColophon() {
    const html =
      '<div class="book-eyebrow">COLOPHON · SOLIVAGENT 2027</div>' +
      '<h3 class="book-title" style="font-size:20px">Colophon</h3>' +
      '<p style="font-size:10.5px">Twelve chapters, 72 curated photographs from Wikimedia Commons with artist and licence credits on each image, and a local-first personal journal. Your notes, dates, plans and uploads stay in this browser (localStorage and IndexedDB) unless you export them.</p>' +
      '<div class="pg__quote" style="font-size:12.5px;margin:5px 0">' + esc(SIGNATURE) + "</div>" +
      '<div class="pg__secTitle">BACKUP &amp; RESTORE</div>' +
      '<div class="pg__actions" style="margin-top:0">' +
        '<button type="button" class="book-ctl book-ctl--sm book-ctl--dark" id="backupExportBtn">Export backup JSON</button>' +
        '<button type="button" class="book-ctl book-ctl--sm" id="backupImportBtn">Import backup JSON</button>' +
        '<input type="file" id="backupImportFile" accept="application/json,.json" style="display:none">' +
      "</div>" +
      '<div class="saved-hint" id="backupStatus" aria-live="polite"></div>' +
      '<div class="pg__secTitle">PHOTO CREDITS &amp; LICENCES</div>' +
      '<div style="font-size:8px;line-height:1.32">' + STATIONS.map(s =>
        "<div><b>" + s.no + "</b> " + esc(s.short || s.name) + ": " + esc(creditOf(s.no, 0)) + "</div>"
      ).join("") + "</div>" +
      '<p class="formula-note" style="margin-top:3px">Full per-photograph credits and source links open with every photograph in the lightbox. Estimated distances and costs are illustrative, not live quotes.</p>';
    return { label: "Colophon", html };
  }

  function getPageData(pageIdx) {
    const idx = clamp(Number(pageIdx) || 0, 0, 37);
    try {
      if (idx === 0) return pageLetter();
      if (idx === 1) return pageMap();
      if (idx === 2) return pageOverview();
      if (idx === 3) return pageTimeline();
      if (idx < 28) {
        const off = idx - 4;
        return off % 2 === 0 ? pagePreview(off / 2) : pagePersonal((off - 1) / 2);
      }
      switch (idx) {
        case 28: return pageItinerary();
        case 29: return pageBudget();
        case 30: return pagePassport(0);
        case 31: return pagePassport(1);
        case 32: return pageAlbum();
        case 33: return pageArrange();
        case 34: return pageJournal();
        case 35: return pagePostcard();
        case 36: return pageRecap();
        case 37: return pageColophon();
        default: return pageLetter();
      }
    } catch (err) {
      console.error("Page build failed for", idx, err);
      return { label: "Page", html: '<div class="book-eyebrow">PAGE ERROR</div><h3 class="book-title">Could not render</h3><p class="formula-note">' + esc(err && err.message ? err.message : String(err)) + "</p>" };
    }
  }
  const pcView = {
    raf: 0,
    gen: 0,
    elapsed: 0,
    lastNow: 0,
    stillIdx: 0,
    currentKey: null,
    lastDotIdx: -1,
    lastDotCount: -1,
    dirty: true,
    busy: false,
    cancel: false,
    kind: null,
    cancelActive: null,
    loaded: new Map(),
    progressDone: 0,
    progressTotal: 0
  };
  const pcDraft = {};
  let printBusy = false;

  function pcSource() {
    const s = (SV.state.postcard && SV.state.postcard.source) || "destination";
    return (s === "destination" || s === "memories" || s === "mixed") ? s : "destination";
  }
  function pcDestFrames(no) {
    const s = stByNo(no);
    const list = (typeof PHOTOS !== "undefined" && Array.isArray(PHOTOS[s.no])) ? PHOTOS[s.no] : [];
    return list.map((p, i) => ({
      key: s.no + ":" + i,
      src: p.src || "",
      thumb: p.thumb || p.src || "",
      no: s.no,
      kind: "dest",
      idx: i
    }));
  }
  function pcMemFrames() {
    return orderedMemories().map(m => ({
      key: "m:" + m.id,
      id: String(m.id),
      src: m.data || m.thumb || "",
      thumb: m.thumb || m.data || "",
      no: m.place,
      kind: "mem",
      idx: -1
    }));
  }
  function pcAllFrames() {
    const src = pcSource();
    if (src === "memories") return pcMemFrames();
    const pc = SV.state.postcard || {};
    if (src === "mixed") return pcDestFrames(pc.place || "01").concat(pcMemFrames());
    return pcDestFrames(pc.place || "01");
  }
  function pcActiveFrames() {
    const all = pcAllFrames();
    const pc = SV.state.postcard || {};
    const ek = pc.enabledKeys;
    if (ek == null || !Array.isArray(ek)) return all.slice();
    if (!ek.length) return [];
    const byKey = new Map(all.map(f => [f.key, f]));
    const seen = new Set();
    const out = [];
    ek.forEach(k => {
      if (byKey.has(k) && !seen.has(k)) { seen.add(k); out.push(byKey.get(k)); }
    });
    return out;
  }
  function pcPalette(theme) {
    if (theme === "forest") {
      return { bg: "#182923", panel: "#20372e", ink: "#f5f1e8", sub: "#b8c9c1", line: "rgba(245,241,232,.24)", accent: "#d6a15a", stampBg: "#f5f1e8", stampInk: "#182923", photoBg: "#243f35", band: "rgba(214,161,90,.14)" };
    }
    if (theme === "sand") {
      return { bg: "#e6dac5", panel: "#efe5d3", ink: "#202720", sub: "#5a5043", line: "rgba(32,39,32,.24)", accent: "#355c4b", stampBg: "#f5f1e8", stampInk: "#202720", photoBg: "#d5c7ae", band: "rgba(53,92,75,.10)" };
    }
    return { bg: "#f5f1e8", panel: "#faf7f0", ink: "#202720", sub: "#4d554f", line: "rgba(32,39,32,.2)", accent: "#355c4b", stampBg: "#fffdf8", stampInk: "#202720", photoBg: "#d8cfc0", band: "rgba(53,92,75,.08)" };
  }
  const PC_SERIF = "Georgia, 'Times New Roman', serif";
  const PC_SANS = "'Inter', system-ui, -apple-system, sans-serif";
  const PC_MONO = "ui-monospace, 'SFMono-Regular', Menlo, monospace";

  function pcWrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let cur = "";
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWidth || !cur) {
        cur = test;
      } else {
        lines.push(cur);
        cur = words[i];
        if (lines.length === maxLines - 1) {
          const rest = [cur].concat(words.slice(i + 1)).join(" ");
          cur = rest;
          break;
        }
      }
    }
    if (cur) {
      let last = cur;
      while (lines.length >= maxLines - 1 && ctx.measureText(last + "…").width > maxWidth && last.length > 1) {
        last = last.slice(0, -1);
      }
      lines.push(last + (last !== cur ? "…" : ""));
    }
    return lines.slice(0, maxLines);
  }

  function pcStaticOpts() {
    const pc = SV.state.postcard || {};
    const src = pcSource();
    const cardTitle = src === "destination" ? stByNo(pc.place || "01").name : "My Maharashtra";
    const cardSub = src === "destination"
      ? (stByNo(pc.place || "01").month + " · " + stByNo(pc.place || "01").short + " · 2027")
      : ("Personal journal · " + (SV.state.memories || []).length + " photographs");
    return {
      theme: POSTCARD_THEMES.includes(pc.theme) ? pc.theme : "paper",
      captions: pc.captions !== false,
      to: pcDraft.to != null ? pcDraft.to : String(pc.to || ""),
      from: pcDraft.from != null ? pcDraft.from : String(pc.from || ""),
      message: pcDraft.message != null ? pcDraft.message : String(pc.message || SIGNATURE),
      cardTitle,
      cardSub
    };
  }

  function drawCoverImage(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width || 0, ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) return false;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale, dh = ih * scale;
    const dx = x + (w - dw) / 2, dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  function drawPostcardTo(ctx, W, H, img, opts = {}, idx = 0, total = 0) {
    const th = pcPalette(opts.theme);
    const sx = W / PC_GIF_W, sy = H / PC_GIF_H;
    ctx.save();
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, PC_GIF_W, PC_GIF_H);
    ctx.strokeStyle = th.line;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(6.5, 6.5, PC_GIF_W - 13, PC_GIF_H - 13);

    ctx.save();
    ctx.beginPath();
    ctx.rect(22, 22, 470, 344);
    ctx.clip();
    ctx.fillStyle = th.photoBg;
    ctx.fillRect(22, 22, 470, 344);
    let drew = false;
    if (img && !opts.placeholder) {
      try { drew = drawCoverImage(ctx, img, 22, 22, 470, 344); } catch (_) { drew = false; }
    }
    if (!drew) {
      ctx.fillStyle = th.sub;
      ctx.textAlign = "center";
      ctx.font = "600 20px " + PC_SERIF;
      ctx.fillText(opts.placeholderTitle || "No photograph selected", 257, 186, 430);
      ctx.font = "13px " + PC_SANS;
      ctx.fillText(opts.placeholderHint || "Choose source photographs below or press Select all.", 257, 214, 430);
      ctx.textAlign = "left";
    } else if (opts.captions !== false) {
      ctx.fillStyle = "rgba(24, 41, 35, 0.78)";
      ctx.fillRect(22, 324, 470, 42);
      ctx.fillStyle = "#f5f1e8";
      ctx.font = "600 15px " + PC_SERIF;
      const label = opts.captionText != null ? opts.captionText : (opts.cardTitle || "");
      ctx.fillText(label, 34, 350, 370);
      if (total > 0) {
        ctx.font = "500 11px " + PC_MONO;
        ctx.textAlign = "right";
        ctx.fillText(String(idx + 1) + " / " + String(total), 480, 350);
        ctx.textAlign = "left";
      }
    }
    ctx.strokeStyle = "rgba(255,255,255,.4)";
    ctx.lineWidth = 1;
    ctx.strokeRect(22.5, 22.5, 469, 343);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(504, 14, 295, 371);
    ctx.clip();
    ctx.fillStyle = th.accent;
    ctx.font = "700 10px " + PC_MONO;
    ctx.fillText("SOLIVAGENT · 2027", 512, 44);
    ctx.fillStyle = th.ink;
    ctx.font = "600 25px " + PC_SERIF;
    const titleLines = pcWrapLines(ctx, opts.cardTitle || "Maharashtra", 214, 3);
    titleLines.forEach((ln, i) => ctx.fillText(ln, 512, 78 + i * 29));

    const stampX = 730, stampY = 32;
    ctx.fillStyle = th.stampBg;
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(stampX, stampY, 50, 60);
    ctx.strokeRect(stampX + 4, stampY + 4, 42, 52);
    ctx.fillStyle = th.stampInk;
    ctx.textAlign = "center";
    ctx.font = "700 15px " + PC_SERIF;
    ctx.fillText("SV", stampX + 25, stampY + 30);
    ctx.font = "700 7px " + PC_MONO;
    ctx.fillText("2027", stampX + 25, stampY + 44);
    ctx.textAlign = "left";

    ctx.strokeStyle = th.line;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(686, 206, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(686, 206, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = th.sub;
    ctx.textAlign = "center";
    ctx.font = "700 8px " + PC_MONO;
    ctx.fillText("MAHARASHTRA", 686, 202);
    ctx.fillText("DEC · 2027", 686, 216);
    ctx.textAlign = "left";

    ctx.strokeStyle = th.line;
    ctx.beginPath();
    ctx.moveTo(512, 276);
    ctx.lineTo(786, 276);
    ctx.stroke();

    ctx.fillStyle = th.sub;
    ctx.font = "500 11.5px " + PC_SANS;
    const subLines = pcWrapLines(ctx, opts.cardSub || "", 270, 2);
    subLines.forEach((ln, i) => ctx.fillText(ln, 512, 298 + i * 17));

    ctx.fillStyle = th.accent;
    ctx.font = "700 9px " + PC_MONO;
    ctx.fillText("TWELVE PLACES · ONE YEAR", 512, 346);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 385, 809, 115);
    ctx.clip();
    ctx.fillStyle = th.band;
    ctx.fillRect(0, 385, 809, 115);
    ctx.strokeStyle = th.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(22, 397);
    ctx.lineTo(787, 397);
    ctx.stroke();

    ctx.fillStyle = th.sub;
    ctx.font = "600 11px " + PC_SANS;
    ctx.fillText("To", 22, 418);
    ctx.fillText("From", 428, 418);
    ctx.fillStyle = th.ink;
    ctx.font = "14px " + PC_SERIF;
    ctx.fillText(opts.to ? String(opts.to).slice(0, 60) : "A fellow traveller", 44, 418, 360);
    ctx.fillText(opts.from ? String(opts.from).slice(0, 40) : "SOLIVAGENT", 474, 418, 300);

    ctx.font = "15px " + PC_SERIF;
    ctx.fillStyle = th.ink;
    const msgLines = pcWrapLines(ctx, opts.message || SIGNATURE, 756, 2);
    msgLines.forEach((ln, i) => ctx.fillText(ln, 22, 444 + i * 21, 756));
    ctx.restore();

    ctx.restore();
  }

  function pcEnsureImage(frame) {
    if (!frame || !frame.src) return;
    if (pcView.loaded.has(frame.src)) return;
    loadImage(frame.src).then(im => {
      pcView.loaded.set(frame.src, im);
      if (mode === "reading") pcView.dirty = true;
    }).catch(() => {
      pcView.loaded.set(frame.src, null);
      if (mode === "reading") pcView.dirty = true;
    });
  }

  function pcDotsHTML(count) {
    const n = Math.min(Math.max(0, count), 24);
    let s = "";
    for (let i = 0; i < n; i++) s += '<i class="' + (i === 0 ? "is-active" : "") + '"></i>';
    return s;
  }
  function updatePcDots(activeIdx, total) {
    const wrap = $("pcDots");
    if (!wrap) return;
    const n = Math.min(Math.max(0, total), 24);
    if (wrap.children.length !== n) wrap.innerHTML = pcDotsHTML(n);
    const pos = total > 24 ? Math.floor((Math.max(0, activeIdx) / total) * n) : activeIdx;
    for (let i = 0; i < wrap.children.length; i++) {
      wrap.children[i].classList.toggle("is-active", total > 0 && i === pos);
    }
    pcView.lastDotIdx = activeIdx;
    pcView.lastDotCount = total;
  }

  function visiblePcCanvas() {
    const cv = $("pcCanvas");
    if (!cv) return null;
    const page = cv.closest(".book-page");
    if (page && page.hidden) return null;
    return cv;
  }

  function drawVisiblePreviewFrame(force) {
    const cv = visiblePcCanvas();
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const active = pcActiveFrames();
    const staticOpts = pcStaticOpts();
    if (!active.length) {
      drawPostcardTo(ctx, cv.width, cv.height, null, Object.assign({}, staticOpts, {
        placeholder: true,
        placeholderTitle: "No photographs enabled",
        placeholderHint: "Select frames below or press Select all."
      }), 0, 0);
      updatePcDots(-1, 0);
      pcView.currentKey = "__empty";
      pcView.dirty = false;
      return;
    }
    if (pcView.manualKey) {
      const all = pcAllFrames();
      const mi = all.findIndex(f => f.key === pcView.manualKey);
      const ai = active.findIndex(f => f.key === pcView.manualKey);
      const f = mi >= 0 ? all[mi] : active[0];
      const img = pcView.loaded.get(f.src) || null;
      drawPostcardTo(ctx, cv.width, cv.height, img, Object.assign({}, staticOpts, {
        captionText: f.kind === "dest" ? (stByNo(f.no).name + " · " + stByNo(f.no).short) : "My photograph",
        placeholder: !img && !force ? false : !img
      }), ai >= 0 ? ai : 0, active.length);
      updatePcDots(ai >= 0 ? ai : 0, active.length);
      pcView.dirty = false;
      return;
    }
    pcView.elapsed = clamp(pcView.elapsed, 0, Math.max(0, active.length * PC_SEC_MS - 1));
    const idx = Math.floor(pcView.elapsed / PC_SEC_MS) % active.length;
    const f = active[idx];
    pcEnsureImage(f);
    const img = pcView.loaded.get(f.src) || null;
    drawPostcardTo(ctx, cv.width, cv.height, img, Object.assign({}, staticOpts, {
      captionText: f.kind === "dest" ? (stByNo(f.no).name + " · " + stByNo(f.no).short) : "My photograph"
    }), idx, active.length);
    updatePcDots(idx, active.length);
    pcView.stillIdx = idx;
    pcView.currentKey = f.key;
    pcView.dirty = false;
  }

  function stopPostcard() {
    if (pcView.raf) cancelAnimationFrame(pcView.raf);
    pcView.raf = 0;
    pcView.gen++;
    pcView.lastNow = 0;
    pcView.lastDotIdx = -1;
    pcView.lastDotCount = -1;
  }

  function startPostcard(opts = {}) {
    stopPostcard();
    if (!opts.keepPosition) {
      pcView.elapsed = 0;
      pcView.stillIdx = 0;
      pcView.manualKey = null;
    }
    pcView.dirty = true;
    pcView.lastNow = 0;
    const myGen = pcView.gen;
    const preload = pcAllFrames();
    preload.forEach(pcEnsureImage);
    drawVisiblePreviewFrame(true);
    updatePcButtons();

    const tick = now => {
      if (pcView.gen !== myGen) { pcView.raf = 0; return; }
      if (mode !== "reading" || !visiblePcCanvas()) { pcView.raf = 0; return; }
      const dt = pcView.lastNow ? clamp(now - pcView.lastNow, 0, 250) : 0;
      pcView.lastNow = now;
      if (!pcView.busy && !pcView.manualKey) {
        const active = pcActiveFrames();
        if (active.length) {
          pcView.elapsed = (pcView.elapsed + dt) % (active.length * PC_SEC_MS);
          const idx = Math.floor(pcView.elapsed / PC_SEC_MS) % active.length;
          const f = active[idx];
          if (f.key !== pcView.currentKey || pcView.dirty) {
            drawVisiblePreviewFrame(false);
          }
        } else if (pcView.dirty || pcView.currentKey !== "__empty") {
          drawVisiblePreviewFrame(false);
        }
      } else if (pcView.dirty) {
        drawVisiblePreviewFrame(false);
      }
      pcView.raf = requestAnimationFrame(tick);
    };
    pcView.raf = requestAnimationFrame(tick);
  }

  function setPcStatus(text, isErr = false) {
    pcStillStatus = String(text || "");
    pcStillStatusErr = !!isErr;
    const el = $("pcStatus");
    if (el) {
      el.textContent = pcStillStatus;
      el.classList.toggle("is-error", !!isErr);
    }
  }

  function updatePcButtons() {
    const busy = !!pcView.busy;
    const empty = pcActiveFrames().length === 0;
    ["pcExportPng", "pcExportGif", "pcExportVideo", "pcShareBtn", "pcEmailBtn"].forEach(id => {
      const b = $(id);
      if (b) b.disabled = busy || empty;
    });
    const cancelB = $("pcCancelBtn");
    if (cancelB) cancelB.disabled = !busy;
    const wrap = $("pcProgressWrap");
    if (wrap) wrap.style.visibility = busy ? "visible" : "hidden";
    setPcProgress(pcView.progressDone, pcView.progressTotal);
  }

  function setPcProgress(done, total) {
    pcView.progressDone = Number(done) || 0;
    pcView.progressTotal = Number(total) || 0;
    const pct = total ? clamp(Math.round((done / total) * 100), 0, 100) : 0;
    const bar = $("pcProgress");
    if (bar) {
      bar.max = total > 0 ? total : 100;
      bar.value = total > 0 ? done : 0;
    }
    const t = $("pcProgressText");
    if (t) {
      t.textContent = pcView.busy
        ? (total > 0 ? ("Frame " + Math.min(done, total) + " of " + total + " (" + pct + "%)") : (pct + "%"))
        : "";
    }
  }

  function pcThumbBarSync(allCount) {
    const info = $("pcThumbInfo");
    const prev = $("pcThumbPrev"), next = $("pcThumbNext");
    const pages = Math.max(1, Math.ceil(allCount / PC_THUMB_BATCH));
    const start = allCount ? pcThumbBatch * PC_THUMB_BATCH + 1 : 0;
    const end = allCount ? Math.min(allCount, (pcThumbBatch + 1) * PC_THUMB_BATCH) : 0;
    if (info) info.textContent = start + "–" + end + " of " + allCount;
    if (prev) prev.disabled = pcThumbBatch <= 0;
    if (next) next.disabled = pcThumbBatch >= pages - 1;
    const countLabel = $("pcFrameCount");
    if (countLabel) {
      const n = pcActiveFrames().length;
      countLabel.textContent = n + " of " + allCount + (allCount === 1 ? " frame enabled" : " frames enabled");
    }
  }

  function pcThumbsHTML() {
    const all = pcAllFrames();
    const pages = Math.max(1, Math.ceil(all.length / PC_THUMB_BATCH));
    pcThumbBatch = clamp(pcThumbBatch, 0, pages - 1);
    const slice = all.slice(pcThumbBatch * PC_THUMB_BATCH, (pcThumbBatch + 1) * PC_THUMB_BATCH);
    const active = pcActiveFrames();
    const activeKeys = active.map(f => f.key);
    if (!slice.length) {
      return '<div class="formula-note" style="grid-column:1/-1">No photographs in this source yet. Choose another source above.</div>';
    }
    return slice.map(f => {
      const pos = activeKeys.indexOf(f.key);
      const on = pos !== -1;
      return '<div class="pc-frame' + (on ? "" : " is-off") + '">' +
        '<img src="' + esc(f.thumb || f.src) + '" alt="Frame preview" data-pcthumb="' + esc(f.key) + '" style="cursor:pointer">' +
        '<div class="pc-frame__bar">' +
          '<label style="display:flex;align-items:center;gap:2px"><input type="checkbox" data-pckey="' + esc(f.key) + '"' + (on ? " checked" : "") + ' aria-label="Include frame"></label>' +
          '<button type="button" data-pcmove="-1" data-pckey="' + esc(f.key) + '"' + (!on || pos === 0 ? " disabled" : "") + ' aria-label="Move frame earlier">↑</button>' +
          '<button type="button" data-pcmove="1" data-pckey="' + esc(f.key) + '"' + (!on || pos === activeKeys.length - 1 ? " disabled" : "") + ' aria-label="Move frame later">↓</button>' +
        "</div></div>";
    }).join("");
  }

  function refreshPcThumbs() {
    const wrap = $("pcThumbs");
    if (wrap) wrap.innerHTML = pcThumbsHTML();
    pcThumbBarSync(pcAllFrames().length);
  }

  function updatePostcardDOM(opts = {}) {
    const pc = SV.state.postcard || {};
    root.querySelectorAll("[data-pctheme]").forEach(b => {
      const on = b.getAttribute("data-pctheme") === pc.theme;
      b.classList.toggle("book-ctl--dark", on);
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const srcSel = $("pcSource");
    if (srcSel && document.activeElement !== srcSel) srcSel.value = pcSource();
    const placeSel = $("pcPlace");
    if (placeSel && document.activeElement !== placeSel) placeSel.value = pc.place || "01";
    if (placeSel) placeSel.disabled = pcSource() === "memories";
    const capEl = $("pcCaptions");
    if (capEl) capEl.checked = pc.captions !== false;
    [["pcTo", "to"], ["pcFrom", "from"], ["pcMsg", "message"]].forEach(([id, key]) => {
      const el = $(id);
      if (el && document.activeElement !== el && pcDraft[key] == null) el.value = pc[key] || "";
    });
    if (opts.rebuildThumbs !== false) refreshPcThumbs();
    pcView.dirty = true;
    drawVisiblePreviewFrame(true);
    updatePcButtons();
    if (!pcActiveFrames().length) setPcStatus("No frames enabled — select at least one frame to export.", true);
  }

  function pagePostcard() {
    const items = (SV.state.memorabilia || []).slice().sort((a, b) => b.created - a.created);
    const cards = items.map(m =>
      '<div style="display:flex;gap:10px;align-items:center;padding:8px;border:1px solid rgba(60,48,36,.18);background:#faf6ee;border-radius:4px">' +
        (m.thumb ? '<img src="' + esc(m.thumb) + '" alt="" style="width:76px;height:48px;object-fit:cover;border-radius:2px;flex:0 0 auto">' : "") +
        "<div>" +
          '<div style="font-family:var(--f-display,Georgia,serif);font-size:16px">' + esc(m.title || stByNo(m.place).name) + "</div>" +
          '<div style="font-size:11px;opacity:.72">' + esc(m.place) + " · " + esc(m.date || m.month || "") + (m.to ? " · To " + esc(m.to) : "") + "</div>" +
        "</div>" +
      "</div>"
    ).join("");
    const html =
      '<div class="book-kicker">POSTCARD STUDIO · CORRESPONDENCE</div>' +
      '<h2 style="font-family:var(--f-display,Georgia,serif);font-size:30px;margin:6px 0 10px">Letters From My Journey</h2>' +
      '<p style="font-size:14px;line-height:1.6;max-width:56ch;margin:0 0 16px">Your postcards live in the Postcard Studio, separate from this travel book. Create one there, fold it into an envelope, watch it travel, download it to send by hand, and add it to your travel memorabilia.</p>' +
      '<button type="button" class="book-ctl book-ctl--dark" data-open-studio>Open Postcard Studio →</button>' +
      (items.length
        ? '<div style="margin-top:22px;display:grid;gap:8px;max-width:60ch">' + cards + "</div>"
        : '<p style="font-size:13px;opacity:.7;margin-top:20px">No postcards added to your memorabilia yet.</p>');
    return {
      label: "Postcard",
      html,
      mount: () => {}
    };
  }

  function resetPcFramesUI() {
    pcThumbBatch = 0;
    pcView.manualKey = null;
    pcView.elapsed = 0;
    pcView.currentKey = null;
    pcView.dirty = true;
    updatePostcardDOM({ rebuildThumbs: true });
  }

  function pcToggleFrame(key, checked) {
    const all = pcAllFrames();
    const active = pcActiveFrames();
    let next = active.map(f => f.key);
    const k = String(key);
    if (checked) {
      if (!next.includes(k)) {
        const canonIdx = all.findIndex(f => f.key === k);
        let insertAt = next.length;
        for (let i = 0; i < next.length; i++) {
          const ci = all.findIndex(f => f.key === next[i]);
          if (canonIdx >= 0 && ci > canonIdx) { insertAt = i; break; }
        }
        next.splice(insertAt, 0, k);
      }
    } else {
      next = next.filter(x => x !== k);
    }
    batchSync(() => SV.setPostcard({ enabledKeys: next }));
    pcView.dirty = true;
    const rowBox = root.querySelector('input[data-pckey="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"]');
    if (rowBox) {
      const box = rowBox.closest(".pc-frame");
      if (box) {
        box.classList.toggle("is-off", !checked);
        const btns = box.querySelectorAll("[data-pcmove]");
        btns.forEach(b => { b.disabled = !checked; });
      }
    }
    refreshPcMoveDisabledOnly();
    pcThumbBarSync(all.length);
    pcView.currentKey = null;
    drawVisiblePreviewFrame(true);
    updatePcButtons();
    if (next.length) setPcStatus(next.length + (next.length === 1 ? " frame enabled." : " frames enabled."), false);
    else setPcStatus("No frames enabled — select at least one frame to export.", true);
  }

  function refreshPcMoveDisabledOnly() {
    const activeKeys = pcActiveFrames().map(f => f.key);
    root.querySelectorAll("[data-pcmove]").forEach(b => {
      const k = b.getAttribute("data-pckey");
      const pos = activeKeys.indexOf(k);
      const dir = Number(b.getAttribute("data-pcmove"));
      b.disabled = pos === -1 || (dir < 0 ? pos <= 0 : pos >= activeKeys.length - 1);
    });
  }

  function pcMoveFrame(key, delta) {
    const active = pcActiveFrames().map(f => f.key);
    const i = active.indexOf(String(key));
    if (i < 0) return;
    const j = i + (delta < 0 ? -1 : 1);
    if (j < 0 || j >= active.length) return;
    const tmp = active[i]; active[i] = active[j]; active[j] = tmp;
    batchSync(() => SV.setPostcard({ enabledKeys: active }));
    const newPos = active.indexOf(String(key));
    const total = active.length;
    pcView.elapsed = newPos * PC_SEC_MS;
    pcView.manualKey = null;
    pcView.currentKey = null;
    pcView.dirty = true;
    refreshPcThumbs();
    refreshPcMoveDisabledOnly();
    const sel = 'button[data-pcmove="' + (delta < 0 ? -1 : 1) + '"][data-pckey="' + (window.CSS && CSS.escape ? CSS.escape(String(key)) : String(key)) + '"]';
    const btn = root.querySelector(sel) || root.querySelector('button[data-pcmove="' + (delta < 0 ? 1 : -1) + '"][data-pckey="' + (window.CSS && CSS.escape ? CSS.escape(String(key)) : String(key)) + '"]');
    if (btn && !btn.disabled) { try { btn.focus({ preventScroll: true }); } catch (_) {} }
    drawVisiblePreviewFrame(true);
    void total;
  }

  async function renderPcPngBlob(frame) {
    const f = frame || pcActiveFrames()[clamp(pcView.stillIdx, 0, Math.max(0, pcActiveFrames().length - 1))] || null;
    if (!f) throw new Error("No frame selected");
    const im = await loadImage(f.src);
    const c = document.createElement("canvas");
    c.width = PC_W; c.height = PC_H;
    const ctx = c.getContext("2d");
    const active = pcActiveFrames();
    const idx = Math.max(0, active.findIndex(x => x.key === f.key));
    drawPostcardTo(ctx, PC_W, PC_H, im, Object.assign({}, pcStaticOpts(), {
      captionText: f.kind === "dest" ? (stByNo(f.no).name + " · " + stByNo(f.no).short) : "My photograph"
    }), idx, active.length);
    return await new Promise(res => c.toBlob(b => res(b), "image/png"));
  }

  async function exportPcPng() {
    if (pcView.busy) return { cancelled: true, reason: "busy" };
    if (!pcActiveFrames().length) {
      setPcStatus("No frames enabled — select at least one frame before exporting PNG.", true);
      updatePcButtons();
      return null;
    }
    try {
      const blob = await renderPcPngBlob();
      if (!blob) throw new Error("Could not encode PNG");
      downloadBlob(blob, "solivagent-postcard.png");
      setPcStatus("Saved PNG · " + PC_W + "×" + PC_H + " postcard.", false);
      return blob;
    } catch (err) {
      setPcStatus("PNG export failed: " + (err && err.message ? err.message : "unknown error"), true);
      return null;
    }
  }

  async function loadPcExportImages(frames) {
    const map = new Map();
    await Promise.all(frames.map(async f => {
      try {
        const im = await loadImage(f.src);
        pcView.loaded.set(f.src, im);
        map.set(f.key, im);
      } catch (_) {
        map.set(f.key, null);
      }
    }));
    return map;
  }

  async function exportPcGif() {
    if (pcView.busy) return { cancelled: true, reason: "busy" };
    const frames = pcActiveFrames();
    if (!frames.length) {
      setPcStatus("No frames enabled — select at least one frame before exporting GIF.", true);
      updatePcButtons();
      return null;
    }
    if (typeof window.encodeGIFStream !== "function") {
      setPcStatus("GIF encoder is unavailable in this build.", true);
      return null;
    }
    pcView.busy = true;
    pcView.cancel = false;
    pcView.kind = "gif";
    pcView.progressDone = 0;
    pcView.progressTotal = frames.length;
    setPcStatus("Preparing GIF photographs…", false);
    updatePcButtons();
    try {
      const imgs = await loadPcExportImages(frames);
      const okCount = Array.from(imgs.values()).filter(Boolean).length;
      if (!okCount) throw new Error("Could not load any selected photographs");
      const c = document.createElement("canvas");
      c.width = PC_GIF_W; c.height = PC_GIF_H;
      const gctx = c.getContext("2d", { willReadFrequently: true });
      const n = frames.length;
      const delayCs = n > 8 ? 8 : n > 4 ? 10 : 20;
      const staticOpts = pcStaticOpts();
      setPcStatus("Encoding GIF (" + n + " frames, " + (delayCs * n / 100).toFixed(1) + "s loop)…", false);
      const res = await window.encodeGIFStream({
        width: PC_GIF_W,
        height: PC_GIF_H,
        box: { x0: PC_BOX.x0, y0: PC_BOX.y0, x1: PC_BOX.x1, y1: PC_BOX.y1 },
        frameCount: n,
        delayCs,
        isCancelled: () => !!pcView.cancel,
        onProgress: (done, total) => setPcProgress(done, total || n),
        renderFrame: async k => {
          const f = frames[k];
          drawPostcardTo(gctx, PC_GIF_W, PC_GIF_H, imgs.get(f.key), Object.assign({}, staticOpts, {
            captionText: f.kind === "dest" ? (stByNo(f.no).name + " · " + stByNo(f.no).short) : "My photograph"
          }), k, n);
          return gctx.getImageData(0, 0, PC_GIF_W, PC_GIF_H).data;
        }
      });
      if (res && res.cancelled) {
        setPcStatus("GIF export cancelled — no file was saved.", false);
        return { cancelled: true, blob: null };
      }
      if (!res || !res.blob) throw new Error("Encoder returned no GIF data");
      downloadBlob(res.blob, "solivagent-postcard.gif");
      setPcStatus("Saved GIF · " + res.frames + " frames · " + (delayCs * res.frames / 100).toFixed(1) + "s loop.", false);
      return { cancelled: false, blob: res.blob, frames: res.frames, delayCs };
    } catch (err) {
      setPcStatus("GIF export failed: " + (err && err.message ? err.message : "unknown error"), true);
      return null;
    } finally {
      pcView.busy = false;
      pcView.kind = null;
      pcView.cancel = false;
      pcView.dirty = true;
      setPcProgress(0, 0);
      updatePcButtons();
    }
  }

  function pickVideoMime() {
    if (typeof MediaRecorder === "undefined") return null;
    const list = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];
    for (const m of list) {
      try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (_) {}
    }
    return null;
  }

  function exportPcVideo() {
    if (pcView.busy) return Promise.resolve({ cancelled: true, reason: "busy" });
    const frames = pcActiveFrames();
    if (!frames.length) {
      setPcStatus("No frames enabled — select at least one frame before exporting video.", true);
      updatePcButtons();
      return Promise.resolve(null);
    }
    const mime = pickVideoMime();
    if (!mime || typeof HTMLCanvasElement.prototype.captureStream !== "function") {
      setPcStatus("Video recording (MediaRecorder) is not supported in this browser.", true);
      updatePcButtons();
      return Promise.resolve(null);
    }
    const ext = mime.indexOf("mp4") >= 0 ? ".mp4" : ".webm";
    const n = frames.length;
    const totalMs = n * PC_SEC_MS;
    const c = document.createElement("canvas");
    c.width = 1280;
    c.height = 791;
    const ctx = c.getContext("2d");

    pcView.busy = true;
    pcView.cancel = false;
    pcView.kind = "video";
    pcView.progressDone = 0;
    pcView.progressTotal = 100;
    setPcStatus("Preparing video photographs…", false);
    updatePcButtons();

    let stream = null, recorder = null;
    return loadPcExportImages(frames).then(imgs => {
      if (!Array.from(imgs.values()).filter(Boolean).length) throw new Error("Could not load any selected photographs");
      const staticOpts = pcStaticOpts();
      const drawVideoIdx = idx => {
        const f = frames[clamp(idx, 0, n - 1)];
        drawPostcardTo(ctx, c.width, c.height, imgs.get(f.key), Object.assign({}, staticOpts, {
          captionText: f.kind === "dest" ? (stByNo(f.no).name + " · " + stByNo(f.no).short) : "My photograph"
        }), clamp(idx, 0, n - 1), n);
      };
      drawVideoIdx(0);
      stream = c.captureStream(30);
      const opts = { videoBitsPerSecond: 4000000 };
      try { opts.mimeType = mime; } catch (_) {}
      recorder = new MediaRecorder(stream, opts);
      const actualType = recorder.mimeType || mime;
      const realExt = actualType.indexOf("mp4") >= 0 ? ".mp4" : ext;
      const chunks = [];
      recorder.addEventListener("dataavailable", e => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      });

      setPcStatus("Recording postcard video in real time (" + (totalMs / 1000).toFixed(1) + "s, 2s per frame)…", false);
      return new Promise(resolve => {
        const track = stream.getVideoTracks()[0];
        const requestFrame = () => {
          if (track && typeof track.requestFrame === "function") {
            try { track.requestFrame(); } catch (_) {}
          }
        };
        let finished = false;
        let rafId = 0, endTimer = 0;
        const startNow = performance.now();
        let lastIdx = -1, lastDrawAt = -1e9;
        let stopSettled = false;
        const settleStop = () => {
          if (stopSettled) return;
          stopSettled = true;
          if (finishFallback) { clearTimeout(finishFallback); finishFallback = 0; }
          recorder.removeEventListener("stop", settleStop);
          recorder.removeEventListener("error", settleStop);
          try { stream.getTracks().forEach(t => t.stop()); } catch (_) {}
          if (pcView.cancel) {
            setPcStatus("Video export cancelled — no file was saved.", false);
            resolve({ cancelled: true, blob: null });
          } else {
            const blob = new Blob(chunks, { type: actualType.split(";")[0] || "video/webm" });
            if (!blob.size) {
              setPcStatus("Video export produced an empty recording.", true);
              resolve(null);
            } else {
              downloadBlob(blob, "solivagent-postcard" + realExt);
              setPcStatus("Saved video · " + (totalMs / 1000).toFixed(1) + "s (" + realExt.slice(1).toUpperCase() + ").", false);
              resolve({ cancelled: false, blob, ext: realExt, durationMs: totalMs });
            }
          }
        };
        let finishFallback = 0;
        const finish = () => {
          if (finished) return;
          finished = true;
          if (rafId) cancelAnimationFrame(rafId);
          if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
          recorder.addEventListener("stop", settleStop, { once: true });
          recorder.addEventListener("error", settleStop, { once: true });
          finishFallback = setTimeout(settleStop, 800);
          try { if (recorder.state !== "inactive") recorder.stop(); else settleStop(); } catch (_) {
            settleStop();
          }
        };
        pcView.cancelActive = () => { finish(); };
        const loop = now => {
          if (finished) return;
          const elapsed = now - startNow;
          if (pcView.cancel) { finish(); return; }
          if (elapsed >= totalMs + 40) {
            drawVideoIdx(n - 1);
            requestFrame();
            setPcProgress(100, 100);
            endTimer = setTimeout(() => { endTimer = 0; if (!finished) finish(); }, 60);
            return;
          }
          const idx = Math.min(n - 1, Math.floor(elapsed / PC_SEC_MS));
          if (idx !== lastIdx || now - lastDrawAt >= 40) {
            lastIdx = idx;
            lastDrawAt = now;
            drawVideoIdx(idx);
            requestFrame();
          }
          setPcProgress(Math.min(100, Math.floor((Math.min(elapsed, totalMs) / totalMs) * 100)), 100);
          rafId = requestAnimationFrame(loop);
        };
        try { recorder.start(200); } catch (_) {
          setPcStatus("Could not start video recorder in this browser.", true);
          resolve(null);
          return;
        }
        rafId = requestAnimationFrame(loop);
      });
    }).catch(err => {
      setPcStatus("Video export failed: " + (err && err.message ? err.message : "unknown error"), true);
      return null;
    }).finally(() => {
      if (stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (_) {} }
      pcView.busy = false;
      pcView.kind = null;
      pcView.cancelActive = null;
      pcView.cancel = false;
      pcView.dirty = true;
      setPcProgress(0, 0);
      updatePcButtons();
    });
  }

  function pcCancelExport() {
    if (!pcView.busy) return false;
    pcView.cancel = true;
    if (pcView.cancelActive) {
      const fn = pcView.cancelActive;
      try { fn(); } catch (_) {}
    }
    setPcStatus("Cancelling export…", false);
    return true;
  }

  async function sharePcPostcard() {
    if (pcView.busy) return null;
    if (!pcActiveFrames().length) {
      setPcStatus("No frames enabled — select at least one frame before sharing.", true);
      updatePcButtons();
      return null;
    }
    pcView.busy = true;
    pcView.kind = "share";
    updatePcButtons();
    try {
      const blob = await renderPcPngBlob();
      const file = typeof File === "function" ? new File([blob], "solivagent-postcard.png", { type: "image/png" }) : null;
      let shared = false;
      if (file && navigator.canShare && navigator.share) {
        let can = false;
        try { can = navigator.canShare({ files: [file] }); } catch (_) { can = false; }
        if (can) {
          try {
            await navigator.share({ files: [file], title: "SOLIVAGENT 2027 Postcard", text: "A postcard from my Maharashtra 2027 journey." });
            shared = true;
          } catch (err) {
            if (err && err.name === "AbortError") {
              setPcStatus("Share cancelled.", false);
              return { shared: false, cancelled: true };
            }
          }
        }
      }
      if (!shared) {
        downloadBlob(blob, "solivagent-postcard.png");
        setPcStatus("Direct file sharing isn't available here — downloaded the PNG postcard so you can share it anywhere.", false);
      } else {
        setPcStatus("Postcard shared.", false);
      }
      return { shared, fallback: !shared, blob };
    } catch (err) {
      setPcStatus("Share failed: " + (err && err.message ? err.message : "unknown error"), true);
      return null;
    } finally {
      pcView.busy = false;
      pcView.kind = null;
      updatePcButtons();
    }
  }

  async function emailPcPostcard() {
    if (pcView.busy) return null;
    if (!pcActiveFrames().length) {
      setPcStatus("No frames enabled — select at least one frame before emailing.", true);
      updatePcButtons();
      return null;
    }
    pcView.busy = true;
    pcView.kind = "email";
    updatePcButtons();
    try {
      const blob = await renderPcPngBlob();
      if (!blob) throw new Error("Could not create PNG");
      downloadBlob(blob, "solivagent-postcard.png");
      const subject = encodeURIComponent("A postcard from Maharashtra 2027");
      const body = encodeURIComponent((pcDraft.message != null ? pcDraft.message : (SV.state.postcard && SV.state.postcard.message) || SIGNATURE) + "\n\n(Postcard PNG downloaded — attach solivagent-postcard.png to this email.)");
      const a = document.createElement("a");
      a.href = "mailto:?subject=" + subject + "&body=" + body;
      a.style.display = "none";
      document.body.appendChild(a);
      try { a.click(); } catch (_) {}
      setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 1000);
      setPcStatus("Downloaded PNG and opened your email draft — attach solivagent-postcard.png manually (browsers can't auto-attach files).", false);
      return blob;
    } catch (err) {
      setPcStatus("Email helper failed: " + (err && err.message ? err.message : "unknown error"), true);
      return null;
    } finally {
      pcView.busy = false;
      pcView.kind = null;
      updatePcButtons();
    }
  }

  function clipText(s, n) {
    const t = String(s || "").trim();
    return t.length > n ? t.slice(0, n - 1) + "…" : t;
  }

  function bpBlock(cls, inner) {
    const el = document.createElement("section");
    el.className = "bp-block" + (cls ? " " + cls : "");
    el.innerHTML = inner;
    return el;
  }

  function buildPrintSheet(kind = "full") {
    const passportOnly = kind === "passport";
    const sheet = document.createElement("div");
    sheet.className = "book-print-sheet";
    sheet.setAttribute("aria-hidden", "true");
    const c = SV.state.cover || {};
    const vc = SV.state.visited.size, pcPlanned = SV.state.planned.size;
    const mems = orderedMemories();

    if (!passportOnly) {
      sheet.appendChild(bpBlock("bp-cover bp-only-full",
        '<div class="bp-kicker">SOLIVAGENT · MAHARASHTRA 2027</div>' +
        "<h1>" + esc(c.title || "A YEAR OF JOURNEYS") + "</h1>" +
        '<p class="bp-muted">' + (c.name ? "Made for " + esc(c.name) : "A personal travel almanac") + " · Twelve destinations across one year</p>" +
        '<img src="' + esc(coverPhotoSrc()) + '" alt="Book cover photograph">' +
        '<p class="bp-note">' + esc(SIGNATURE) + "</p>" +
        '<p class="bp-muted">' + pcPlanned + " planned · " + vc + " stamped · " + mems.length + " personal photographs</p>"
      ));
    }

    const pMeta = vc === 12
      ? ("All twelve stamped. " + UNLOCK)
      : ("Stamped " + vc + " of 12 destinations · " + pcPlanned + " planned for 2027.");
    sheet.appendChild(bpBlock("",
      '<div class="bp-kicker">SOLIVAGENT PASSPORT · 2027</div>' +
      "<h2>Twelve-place passport</h2>" +
      '<p class="bp-muted">' + esc(pMeta) + "</p>" +
      '<div class="bp-stampGrid">' + STATIONS.map(s => {
        const vis = SV.state.visited.has(s.no);
        const dt = SV.state.visitDates[s.no] || "";
        return '<div class="bp-stamp' + (vis ? " is-visited" : "") + '">' +
          '<div class="bp-stamp__no">STATION ' + s.no + " · " + esc(s.monthShort.toUpperCase()) + "</div>" +
          '<div class="bp-stamp__name">' + esc(s.name) + "</div>" +
          '<div class="bp-stamp__meta">' + (vis ? "STAMPED · " + esc(dt || "2027") : (SV.state.planned.has(s.no) ? "PLANNED" : "NOT YET STAMPED")) + "</div>" +
        "</div>";
      }).join("") + "</div>" +
      (vc === 12 ? '<p class="bp-note">' + esc(UNLOCK) + "</p>" : "")
    ));

    if (!passportOnly) {
      const ci = computeItinerary();
      const rowsHtml = ci.rows.map((r, i) =>
        "<tr><td>" + (i + 1) + "</td><td>" + esc(r.s.name) + " (" + esc(r.s.monthShort) + ")</td><td>" + esc(r.leg.fromName) + " → " + esc(r.s.short) + "</td><td>" + r.leg.roadKm + "</td><td>" + r.days + "</td></tr>"
      ).join("");
      const retHtml = ci.rows.length
        ? '<tr><td>↺</td><td colspan="2">Return to ' + esc(ci.startLabel) + "</td><td>" + ci.returnKm + "</td><td>—</td></tr>"
        : "";
      sheet.appendChild(bpBlock("bp-only-full",
        '<div class="bp-kicker">ROUTE · BUDGET · ORIGIN ' + esc(ci.startLabel.toUpperCase()) + "</div>" +
        "<h2>Itinerary &amp; budget</h2>" +
        '<p class="bp-muted">Companions: ' + esc(ci.it.companions || "Solo") + " · Travellers: " + (Number(ci.it.travellers) || 1) + " · Road factor: " + (Number(ci.it.roadFactor) || 1.25) + "</p>" +
        '<table><thead><tr><th>#</th><th>Place</th><th>Leg</th><th>Road km</th><th>Days</th></tr></thead><tbody>' +
          (ci.rows.length ? rowsHtml + retHtml : '<tr><td colspan="5">No stops selected yet.</td></tr>') +
          '<tr class="is-total"><td colspan="3">Total route &amp; days</td><td>' + ci.totalRoadKm + "</td><td>" + ci.totalDays + "</td></tr>" +
        "</tbody></table>" +
        '<dl><dt>Transport</dt><dd>₹' + fmtINR(ci.costs.transport) + '</dd><dt>Stay</dt><dd>₹' + fmtINR(ci.costs.stay) + '</dd><dt>Food</dt><dd>₹' + fmtINR(ci.costs.food) + '</dd><dt>Estimated total</dt><dd>₹' + fmtINR(ci.costs.total) + '</dd><dt>Budget cap</dt><dd>₹' + fmtINR(ci.budgetCap) + '</dd></dl>' +
        '<p class="bp-muted">' + esc(ci.diffLabel) + ": ₹" + fmtINR(Math.abs(ci.diff)) + " · Budget cap ₹" + fmtINR(ci.budgetCap) + " (estimated total ₹" + fmtINR(ci.costs.total) + ")</p>" +
        '<p class="bp-note">' + esc(FORMULA_NOTE) + "</p>"
      ));

      STATIONS.forEach(s => {
        const no = s.no;
        const note = SV.state.notes[no] || "";
        const vis = SV.state.visited.has(no);
        const statusLine = (vis ? "Stamped" + (SV.state.visitDates[no] ? " on " + SV.state.visitDates[no] : "") : SV.state.planned.has(no) ? "On the plan" : "Not yet planned") + " · " + daysFor(no) + " days";
        sheet.appendChild(bpBlock("bp-station bp-only-full",
          '<div class="bp-kicker">STATION ' + s.no + " · " + esc(s.month.toUpperCase()) + " · " + esc(s.time) + "</div>" +
          "<h2>" + esc(s.name) + "</h2>" +
          '<p class="bp-muted">' + esc(s.marathi || "") + (s.district ? " · " + esc(s.district) : "") + "</p>" +
          '<img src="' + esc(photoAt(no, 0).src || "") + '" alt="' + esc(s.name) + '" style="width:100%;height:64mm;object-fit:cover;display:block;margin:2mm 0 3mm;border:1px solid #d6a15a">' +
          "<dl>" +
            "<dt>Reach</dt><dd>" + esc(clipText(s.reach, 180)) + "</dd>" +
            "<dt>Best time</dt><dd>" + esc(clipText(s.best, 110)) + "</dd>" +
            "<dt>Field note</dt><dd>" + esc(clipText(s.tips, 180)) + "</dd>" +
          "</dl>" +
          '<div class="bp-avoid"><div class="bp-kicker">MY NOTES</div><p class="bp-note">' + esc(note ? clipText(note, 420) : "No personal notes yet.") + "</p>" +
          '<p class="bp-muted">' + esc(statusLine) + "</p></div>"
        ));
      });

      for (let i = 0; i < mems.length; i += 4) {
        const group = mems.slice(i, i + 4);
        sheet.appendChild(bpBlock("bp-only-full",
          '<div class="bp-kicker">MY ALBUM · PHOTOS ' + (i + 1) + "–" + (i + group.length) + " OF " + mems.length + "</div>" +
          '<div class="bp-grid2">' + group.map(m => {
            const s = stByNo(m.place);
            const cap = m.caption || m.note || "Personal photograph";
            return '<figure class="bp-figure"><img src="' + esc(m.data || m.thumb || "") + '" alt="' + esc(cap) + '">' +
              "<figcaption><b>" + esc(s.name) + "</b>" + (m.date ? " · " + esc(m.date) : "") + "<br>" + esc(clipText(cap, 90)) + "</figcaption></figure>";
          }).join("") + "</div>"
        ));
      }

      sheet.appendChild(bpBlock("bp-only-full",
        '<div class="bp-kicker">COLOPHON · PHOTOGRAPHIC CREDITS</div>' +
        "<h2>Credits &amp; colophon</h2>" +
        '<p class="bp-note">' + esc(SIGNATURE) + "</p>" +
        '<p class="bp-muted">' + esc(UNLOCK) + "</p>" +
        '<p class="bp-muted">72 curated photographs from Wikimedia Commons (all freely licensed; full per-image author and licence lines appear in the book lightbox). All personal plans, notes and uploads stay privately on this device.</p>' +
        STATIONS.map(s => '<div class="bp-credit">' + s.no + " · " + esc(s.name) + " — " + esc(creditOf(s.no, 0)) + "</div>").join("")
      ));
    }
    void passportOnly;
    return sheet;
  }

  async function blobToDataUrl(blob) {
    if (typeof SV.journal.toDataURL === "function") {
      try { return await Promise.resolve(SV.journal.toDataURL(blob)); } catch (_) {}
    }
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result || ""));
      fr.onerror = () => rej(new Error("FileReader failed"));
      fr.readAsDataURL(blob);
    });
  }

  async function readyImagesAndFonts(sheet) {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (_) {}
    const imgs = Array.prototype.slice.call(sheet.querySelectorAll("img"));
    await Promise.all(imgs.map(async img => {
      img.loading = "eager";
      const src = img.getAttribute("src") || "";
      try {
        if (src && !src.startsWith("data:")) {
          let dataUrl = "";
          if (src.startsWith("blob:")) {
            const b = await (await fetch(src)).blob();
            dataUrl = await blobToDataUrl(b);
          } else {
            const resp = await fetch(src, { credentials: "same-origin" });
            if (!resp.ok) throw new Error("HTTP " + resp.status);
            dataUrl = await blobToDataUrl(await resp.blob());
          }
          if (dataUrl) img.src = dataUrl;
        }
      } catch (_) {}
      if (img.complete && img.naturalWidth > 0) return;
      await new Promise(res => {
        let done = false;
        const finish = () => { if (!done) { done = true; res(); } };
        img.addEventListener("load", finish, { once: true });
        img.addEventListener("error", finish, { once: true });
        setTimeout(finish, 5000);
        if (img.complete) finish();
      });
      try { if (img.decode) await img.decode(); } catch (_) {}
    }));
  }

  async function preparePrint(kind = "full") {
    flushAllBookSavers();
    runPageFlushes();
    if (window.__svPrintSession && typeof window.__svPrintSession.cleanup === "function") {
      try { window.__svPrintSession.cleanup(); } catch (_) {}
    }
    const k = kind === "passport" ? "passport" : "full";
    const sheet = buildPrintSheet(k);
    await readyImagesAndFonts(sheet);
    document.body.appendChild(sheet);
    document.body.classList.add("is-printing-book");
    if (k === "passport") document.body.classList.add("is-printing-passport");
    else document.body.classList.remove("is-printing-passport");

    let cleaned = false;
    const session = { sheet, kind: k, blocks: 0, cleanup: null };
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove("is-printing-book", "is-printing-passport");
      if (sheet.parentNode) sheet.parentNode.removeChild(sheet);
      if (window.__svPrintSession === session) window.__svPrintSession = null;
      if (window.__svPrintCleanup === cleanup) window.__svPrintCleanup = null;
    };
    session.cleanup = cleanup;
    session.blocks = k === "passport"
      ? sheet.querySelectorAll(".bp-block:not(.bp-only-full)").length
      : sheet.querySelectorAll(".bp-block").length;
    window.__svPrintSession = session;
    window.__svPrintCleanup = cleanup;
    return session;
  }

  async function printBook(kind = "full") {
    if (printBusy) return { busy: true };
    printBusy = true;
    try {
      const sess = await preparePrint(kind);
      await new Promise(resolve => {
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          window.removeEventListener("afterprint", onAfter);
          sess.cleanup();
          resolve();
        };
        const onAfter = () => done();
        window.addEventListener("afterprint", onAfter);
        try { window.print(); } catch (_) {}
        setTimeout(done, 700);
      });
      return { printed: kind, cleaned: true };
    } catch (err) {
      document.body.classList.remove("is-printing-book", "is-printing-passport");
      if (window.__svPrintCleanup) { try { window.__svPrintCleanup(); } catch (_) {} }
      toast("Print could not start: " + (err && err.message ? err.message : "error"));
      return { error: err && err.message ? err.message : String(err) };
    } finally {
      printBusy = false;
    }
  }
  const coverPendingMap = new Map();
  let coverSaveTimer = 0;
  let p2ResizeTimer = 0;

  function flushCoverPending() {
    if (coverSaveTimer) { clearTimeout(coverSaveTimer); coverSaveTimer = 0; }
    if (!coverPendingMap.size) return;
    const merged = {};
    coverPendingMap.forEach((v, k) => { merged[k] = v; });
    coverPendingMap.clear();
    lastLocalInteractAt = Date.now();
    batchSync(() => SV.setCover(merged));
  }

  function scheduleCoverField(key, val) {
    lastTypingAt = Date.now();
    lastLocalInteractAt = Date.now();
    coverPendingMap.set(key, val);
    if (!coverSavers.includes(flushCoverPending)) coverSavers.push(flushCoverPending);
    if (coverSaveTimer) clearTimeout(coverSaveTimer);
    coverSaveTimer = setTimeout(flushCoverPending, 380);
    const c = Object.assign({}, SV.state.cover, { [key]: val });
    if (key === "name") {
      const nm = $("coverNameText");
      if (nm) nm.textContent = String(val || "").trim() ? "For " + String(val).trim() : "Made for your year";
    }
    if (key === "title") {
      const sub = $("coverSubText");
      if (sub) sub.textContent = String(val || "").trim() || "A YEAR OF JOURNEYS";
    }
    void c;
  }

  function renderSpreadPreserveFocus() {
    if (mode !== "reading") return;
    const desc = captureFocus();
    batchSync(() => { renderSpread(viewIndex); });
    if (desc) restoreFocus(desc);
  }

  function setTextIfChanged(sel, txt) {
    const el = $(sel);
    if (el && el.textContent !== txt) el.textContent = txt;
  }

  function refreshMapPageInPlace() {
    if (mode !== "reading") return;
    root.querySelectorAll("[data-map-dot]").forEach(b => {
      const on = SV.state.planned.has(b.getAttribute("data-map-dot"));
      b.classList.toggle("is-on", on);
      b.classList.toggle("sb-btn--on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    setTextIfChanged("mapPlanned", SV.state.planned.size + " planned");
    setTextIfChanged("mapVisited", SV.state.visited.size + " stamped");
    setTextIfChanged("mapPhotos", (SV.state.memories || []).length + " photos");
    root.querySelectorAll(".sb-mapbox > svg.map-mini").forEach(svg => {
      if (svg.querySelectorAll(".sb-map-compass").length) {
        const holder = document.createElement("div");
        holder.innerHTML = sbMapWithLabels();
        const fresh = holder.firstElementChild;
        if (fresh) svg.replaceWith(fresh);
      }
    });
    root.querySelectorAll(".book-page__body").forEach(body => fitBodyEl(body));
  }

  function refreshPersonalPhotos(no) {
    const grid = findByData(root, "data-pgrid", no);
    const body = grid ? grid.closest(".book-page__body") : null;
    if (grid) grid.outerHTML = sbPersonalPhotos(no);
    const cnt = findByData(root, "data-pupstatus", no);
    const mems = memoriesForNo(no);
    if (cnt) cnt.textContent = mems.length + (mems.length === 1 ? " photo" : " photos");
    if (body) fitBodyEl(body);
  }

  function wireArm(btn, onConfirm) {
    if (!btn) return;
    if (btn.classList.contains("is-armed")) {
      if (btn._armTid) { clearTimeout(btn._armTid); pageTimers.delete(btn._armTid); btn._armTid = 0; }
      const orig = btn.dataset.armOrig;
      btn.classList.remove("is-armed");
      btn.removeAttribute("data-arm-orig");
      if (btn.dataset.armWidth) { btn.style.width = btn.dataset.armWidth; delete btn.dataset.armWidth; }
      if (btn.dataset.armPad) { btn.style.padding = btn.dataset.armPad; delete btn.dataset.armPad; }
      if (orig != null) btn.innerHTML = orig;
      delete btn.dataset.armOrig;
      try { onConfirm(); } catch (err) { console.warn("Book action error:", err && err.message); }
      return;
    }
    btn.dataset.armOrig = btn.innerHTML;
    btn.classList.add("is-armed");
    if (btn.closest(".pg__mini")) {
      btn.dataset.armWidth = btn.style.width || "";
      btn.dataset.armPad = btn.style.padding || "";
      btn.style.width = "auto";
      btn.style.minWidth = "34px";
      btn.style.padding = "0 3px";
    }
    btn.textContent = "Sure?";
    btn.setAttribute("aria-label", "Confirm delete");
    btn._armTid = makeTimer(() => {
      if (!btn.classList.contains("is-armed")) return;
      const orig = btn.dataset.armOrig;
      btn.classList.remove("is-armed");
      delete btn.dataset.armOrig;
      if (btn.dataset.armWidth !== undefined) { btn.style.width = btn.dataset.armWidth; delete btn.dataset.armWidth; }
      if (btn.dataset.armPad !== undefined) { btn.style.padding = btn.dataset.armPad; delete btn.dataset.armPad; }
      if (orig != null) btn.innerHTML = orig;
      btn.setAttribute("aria-label", "Delete photograph");
    }, 3500);
  }

  function reorderItineraryItem(no, dir) {
    const ci = computeItinerary();
    const active = ci.active.slice();
    const i = active.indexOf(no);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= active.length) return;
    const tmp = active[i]; active[i] = active[j]; active[j] = tmp;
    const slots = selectedOrder().slice();
    let k = 0;
    for (let s = 0; s < slots.length; s++) {
      if (SV.state.planned.has(slots[s])) { slots[s] = active[k++]; }
    }
    lastLocalInteractAt = Date.now();
    batchSync(() => SV.setItinerary({ order: slots }));
    refreshItineraryTable();
    const sel = '[data-reorder="' + no + '"][data-dir="' + dir + '"]';
    let target = root.querySelector(sel);
    if (!target || target.disabled) target = root.querySelector('[data-reorder="' + no + '"][data-dir="' + (-dir) + '"]');
    if (target) { try { target.focus({ preventScroll: true }); } catch (_) {} }
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (_) { return false; }
  }

  function drawImageCoverToCtx(ctx, img, dx, dy, dw, dh) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return false;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale, sh = dh / scale;
    const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    return true;
  }

  async function exportAlbumPng() {
    const st = $("albumStatus");
    const say = (t, err) => { if (st) { st.textContent = t; st.style.color = err ? "#b34a2e" : ""; } };
    const grid = root.querySelector("[data-album-grid]");
    say("Rendering album…");
    try {
      const w = albumWindowData();
      const li = Math.max(0, LAYOUTS.indexOf(SV.state.album.layout));
      const rects = LAYOUT_RECTS[li] || LAYOUT_RECTS[0];
      const ratio = grid && grid.clientWidth ? (grid.clientHeight / grid.clientWidth) : (1 / 1.618);
      const W = 1800, H = Math.round(W * ratio);
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#f5f1e8";
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < ALBUM_SLOTS; i++) {
        const r = rects[i] || rects[0];
        const dx = r[0] * W, dy = r[1] * H, dw = (r[2] - r[0]) * W, dh = (r[3] - r[1]) * H;
        const m = w.items[i];
        ctx.save();
        ctx.beginPath();
        ctx.rect(dx, dy, dw, dh);
        ctx.clip();
        ctx.fillStyle = "#dcd4c5";
        ctx.fillRect(dx, dy, dw, dh);
        if (m) {
          try {
            const img = await loadImage(m.data || m.thumb);
            drawImageCoverToCtx(ctx, img, dx, dy, dw, dh);
          } catch (_) {}
        }
        ctx.strokeStyle = "#f5f1e8";
        ctx.lineWidth = 5;
        ctx.strokeRect(dx, dy, dw, dh);
        ctx.restore();
      }
      const blob = await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("Could not encode PNG.")), "image/png"));
      downloadBlob(blob, "solivagent-album-layout-" + (li + 1) + ".png");
      say("Saved album PNG (" + W + "×" + H + ").");
      return blob;
    } catch (err) {
      say("Album export failed: " + ((err && err.message) || "error"));
      return null;
    }
  }

  async function uploadFilesToPlace(files, placeNo, onStatus) {
    const list = Array.prototype.slice.call(files || []).filter(Boolean);
    if (!list.length) return { ok: 0, failed: 0 };
    let ok = 0, failed = 0;
    for (let i = 0; i < list.length; i++) {
      if (onStatus) onStatus("Adding photo " + (i + 1) + " of " + list.length + "…");
      try {
        const m = await withBatch(() => SV.uploadPhoto(list[i], placeNo, {}));
        if (m) ok++; else failed++;
      } catch (err) {
        failed++;
        toast(err && err.message ? err.message : "Could not add photo.");
      }
    }
    if (onStatus) onStatus("Added " + ok + " photo" + (ok === 1 ? "" : "s") + " to " + stByNo(placeNo).short + (failed ? " (" + failed + " skipped)" : "") + ".");
    return { ok, failed };
  }

  function saveMemoryField(id, field, value) {
    const m = findMem(id);
    if (!m) return Promise.resolve();
    m[field] = value;
    lastLocalInteractAt = Date.now();
    return withBatch(() => SV.journal.update(m)).catch(err => {
      toast("Could not save change: " + ((err && err.message) || "error"));
    });
  }

  const SB_DECOR_KINDS = ["polaroid", "tape", "sticker", "stamp", "label", "note", "arrow", "scrap", "corner", "ticket", "map"];
  const SB_DECOR_LABELS = {
    polaroid: "Polaroid", tape: "Washi tape", sticker: "Sticker", stamp: "Stamp", label: "Label",
    note: "Note", arrow: "Arrow", scrap: "Paper scrap", corner: "Photo corner", ticket: "Ticket", map: "Map"
  };
  const SB_DECOR_DEFAULTS = {
    polaroid: { w: 26, h: 34, rot: -3, text: "A memory" },
    tape: { w: 14, h: 3, rot: -4, text: "" },
    sticker: { w: 12, h: 9, rot: -8, text: "WANDER" },
    stamp: { w: 13, h: 17, rot: 11, text: "2027" },
    label: { w: 20, h: 5, rot: -1, text: "MAHARASHTRA" },
    note: { w: 30, h: 14, rot: 2, text: "Write a note here…" },
    arrow: { w: 10, h: 8, rot: 0, text: "" },
    scrap: { w: 24, h: 12, rot: 1, text: "A little scrap of paper" },
    corner: { w: 5, h: 5, rot: 0, text: "" },
    ticket: { w: 22, h: 11, rot: 2, text: "ADMIT ONE" },
    map: { w: 24, h: 26, rot: -2, text: "" }
  };
  let sbEditActive = false, sbEditNo = null, sbSelected = null;

  function sbScrapState() {
    const c = SV.state.cover;
    return c && c.scrap && typeof c.scrap === "object" && !Array.isArray(c.scrap) ? c.scrap : {};
  }
  function sbPersistScrap(obj) { SV.setCover({ scrap: obj }); }
  function sbKeyForPage(pageIdx) {
    if (pageIdx >= 4 && pageIdx < 28) return "s" + Math.floor((pageIdx - 4) / 2);
    return "p" + pageIdx;
  }
  function sbSideForPage(pageIdx) {
    if (pageIdx >= 4 && pageIdx < 28) return pageIdx % 2 === 0 ? "L" : "R";
    return "S";
  }
  function sbDecorationMarkup(d, editable) {
    const st = "left:" + d.x + "%;top:" + d.y + "%;width:" + d.w + "%;height:" + d.h + "%;--rot:" + (d.rot || 0) + "deg;";
    const controls = editable
      ? '<button type="button" data-sbdel="' + esc(d.id) + '" aria-label="Remove decoration">×</button><span class="sb-dec__handle" data-sbresize="' + esc(d.id) + '" title="Resize">◢</span><span class="sb-dec__spin" data-sbspin="' + esc(d.id) + '" title="Rotate">⟳</span>'
      : "";
    const wrap = inner => '<div class="sb-dec' + (editable ? "" : " sb-abs") + '" data-sbid="' + esc(d.id) + '" data-sbkind="' + esc(d.kind) + '" style="' + st + '">' + inner + controls + "</div>";
    const txt = esc(d.text || "");
    switch (d.kind) {
      case "polaroid": {
        const p = photoAt(sbEditNo || "01", 0);
        return wrap('<figure class="sb-photo" style="position:static;width:100%;height:100%;--rot:0deg"><img src="' + esc((p && (p.src || p.thumb)) || "") + '" alt="Pasted photograph">' + (txt ? '<figcaption class="sb-photo__cap">' + txt + "</figcaption>" : "") + "</figure>");
      }
      case "tape":
        return '<span class="sb-tape ' + (editable ? "sb-dec " : "sb-abs ") + (d.text === "sage" ? "sb-tape--sage" : d.text === "terra" ? "sb-tape--terra" : "") + '" data-sbid="' + esc(d.id) + '" data-sbkind="tape" style="' + st + '">' + controls + "</span>";
      case "sticker":
        return wrap('<div class="sb-sticker" style="width:100%;height:100%">' + txt + "</div>");
      case "stamp":
        return wrap('<div class="sb-stamp" style="--sz:100%;width:100%;height:100%"><span>2027</span><b>' + txt + '</b><span>MH</span></div>');
      case "label":
        return wrap('<div class="sb-label" style="display:block;text-align:center">' + txt + "</div>");
      case "note":
        return wrap('<div class="sb-note" style="width:100%;height:100%">' + txt + "</div>");
      case "arrow":
        return wrap(sbDoodleArrow("position:static;width:100%;height:100%;--rot:0deg"));
      case "scrap":
        return wrap('<div class="sb-scrap" style="width:100%;height:100%;padding:7px">' + txt + "</div>");
      case "corner":
        return '<span class="sb-corner sb-corner--tl ' + (editable ? "sb-dec " : "sb-abs ") + '" data-sbid="' + esc(d.id) + '" data-sbkind="corner" style="' + st + '">' + controls + "</span>";
      case "ticket":
        return wrap('<div class="sb-ticket" style="width:100%;height:100%"><b>' + txt + "</b>MAHARASHTRA · 2027</div>");
      case "map":
        return wrap('<div class="sb-mapbox" style="width:100%;height:100%">' + mapSVG({ routeNos: [sbEditNo || "01"] }) + "</div>");
      default:
        return "";
    }
  }
  function sbUpdateToolbar() {
    let host = document.getElementById("sbToolbarHost");
    if (!host) {
      host = document.createElement("div");
      host.id = "sbToolbarHost";
      sectionEl.appendChild(host);
    }
    host.innerHTML = sbToolHTML(sbEditNo);
  }
  function sbToolHTML(no) {
    if (!sbEditActive) return "";
    return '<div class="sb-toolbar" id="sbToolbar"><span class="sb-toolbar__title">✦ Scrapbook tools · ' + esc(stByNo(no).short) + "</span>" +
      SB_DECOR_KINDS.map(k => '<button type="button" class="sb-tool" data-sbadd="' + k + '">' + esc(SB_DECOR_LABELS[k]) + "</button>").join("") +
      '<button type="button" class="sb-tool" data-sbmem="1">+ Keepsake</button>' +
      '<button type="button" class="sb-tool sb-btn--dark" data-sbdone="1">Done ✓</button>' +
      '<input type="file" id="sbMemFile" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple style="display:none"></div>';
  }
  function sbInjectDecorations(body, pageIdx) {
    if (!body) return;
    const canvas = body.querySelector(".sb-canvas");
    if (!canvas) return;
    const key = sbKeyForPage(pageIdx);
    const list = sbScrapState()[key];
    const editable = sbEditActive && !body.closest(".book-leaf__face") && sbKeyForPage(sbEditNo != null ? 4 + 2 * Math.max(0, STATIONS.findIndex(s => s.no === sbEditNo)) : -1) === key;
    const side = sbSideForPage(pageIdx);
    if (Array.isArray(list)) {
      list.filter(d => !d.side || d.side === side).forEach(d => {
        const holder = document.createElement("div");
        holder.innerHTML = sbDecorationMarkup(d, editable);
        Array.from(holder.children).forEach(ch => canvas.appendChild(ch));
      });
    }
    if (editable) {
      canvas.classList.add("is-sb-editing");
      canvas.dataset.sbkey = key;
      canvas.querySelectorAll(".sb-dec, .sb-tape[data-sbid], .sb-corner[data-sbid], .sb-pmin").forEach(el => {
        if (el.classList.contains("sb-pmin")) el.classList.add("sb-dec");
      });
    }
  }
  function sbEnterEdit(no) {
    sbEditActive = true;
    sbEditNo = no;
    renderSpreadPreserveFocus();
    toast("Decorate mode: add, drag, resize or rotate.");
  }
  function sbExitEdit() {
    sbEditActive = false;
    sbEditNo = null;
    sbSelected = null;
    renderSpreadPreserveFocus();
  }
  function sbAddDecoration(kind) {
    if (!sbEditActive || !sbEditNo) return;
    const def = SB_DECOR_DEFAULTS[kind];
    if (!def) return;
    const key = sbKeyForPage(4 + 2 * Math.max(0, STATIONS.findIndex(s => s.no === sbEditNo)));
    const all = sbScrapState();
    const list = Array.isArray(all[key]) ? all[key].slice() : [];
    const d = Object.assign({ id: "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind, side: "R", x: 34 + (list.length % 4) * 7, y: 24 + (list.length % 3) * 9 }, def);
    list.push(d);
    all[key] = list;
    sbPersistScrap(all);
    renderSpreadPreserveFocus();
  }
  function sbRemoveDecoration(id) {
    if (!sbEditActive || !sbEditNo) return;
    const key = sbKeyForPage(4 + 2 * Math.max(0, STATIONS.findIndex(s => s.no === sbEditNo)));
    const all = sbScrapState();
    all[key] = (Array.isArray(all[key]) ? all[key] : []).filter(d => String(d.id) !== String(id));
    sbPersistScrap(all);
    renderSpreadPreserveFocus();
  }
  function sbSaveDecorPos(el) {
    const canvas = el.closest(".sb-canvas");
    if (!canvas) return;
    const id = el.getAttribute("data-sbid");
    const key = canvas.dataset.sbkey;
    const all = sbScrapState();
    const list = Array.isArray(all[key]) ? all[key] : [];
    const d = list.find(x => String(x.id) === String(id));
    if (!d) return;
    const st = el.style;
    const p = parseFloat(st.left), q = parseFloat(st.top);
    const w = parseFloat(st.width), h = parseFloat(st.height);
    const rot = (st.getPropertyValue("--rot") || "0deg").trim();
    if (Number.isFinite(p)) d.x = Math.round(p * 10) / 10;
    if (Number.isFinite(q)) d.y = Math.round(q * 10) / 10;
    if (Number.isFinite(w)) d.w = Math.round(w * 10) / 10;
    if (Number.isFinite(h)) d.h = Math.round(h * 10) / 10;
    d.rot = parseFloat(rot) || 0;
    sbPersistScrap(all);
  }
  function sbSaveMemPos(el) {
    const id = el.getAttribute("data-sbid");
    const m = findMem(id);
    if (!m) return;
    const st = el.style;
    const lay = sbMemLayout(m);
    const p = parseFloat(st.left), q = parseFloat(st.top), w = parseFloat(st.width), h = parseFloat(st.height);
    const rot = (st.getPropertyValue("--rot") || "0deg").trim();
    if (Number.isFinite(p)) lay.x = Math.round(p * 10) / 10;
    if (Number.isFinite(q)) lay.y = Math.round(q * 10) / 10;
    if (Number.isFinite(w)) lay.w = Math.round(w * 10) / 10;
    if (Number.isFinite(h)) lay.h = Math.round(h * 10) / 10;
    lay.rot = parseFloat(rot) || 0;
    const layoutStr = JSON.stringify(lay);
    m.layout = layoutStr;
    safeRun(SV.journal.update(Object.assign({}, m, { layout: layoutStr })));
  }

  let sbDrag = null;
  root.addEventListener("pointerdown", e => {
    if (!sbEditActive) return;
    const t = e.target;
    if (!t || !t.closest) return;
    const handle = t.closest("[data-sbresize], [data-sbspin]");
    const el = t.closest(".sb-dec[data-sbid], .sb-pmin[data-sbid], .sb-tape[data-sbid], .sb-corner[data-sbid]");
    if (!el || !root.contains(el)) return;
    if (t.closest("[data-sbdel], [data-pdel]")) return;
    const canvas = el.closest(".sb-canvas");
    if (!canvas || !canvas.classList.contains("is-sb-editing")) return;
    e.preventDefault();
    sbSelected = el;
    canvas.querySelectorAll(".is-selected").forEach(n => n.classList.remove("is-selected"));
    el.classList.add("is-selected");
    const cr = canvas.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    sbDrag = {
      el, canvas, mode: handle ? (handle.hasAttribute("data-sbspin") ? "spin" : "resize") : "move",
      x0: e.clientX, y0: e.clientY, cr, er,
      left: parseFloat(el.style.left) || 0, top: parseFloat(el.style.top) || 0,
      w: parseFloat(el.style.width) || 10, h: parseFloat(el.style.height) || 10,
      rot: parseFloat((el.style.getPropertyValue("--rot") || "0deg")) || 0,
      isMem: el.classList.contains("sb-pmin")
    };
    el.classList.add("is-dragging");
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  });
  root.addEventListener("pointermove", e => {
    if (!sbDrag) return;
    const d = sbDrag, cr = d.cr;
    const dx = (e.clientX - d.x0) / cr.width * 100;
    const dy = (e.clientY - d.y0) / cr.height * 100;
    if (d.mode === "move") {
      d.el.style.left = clamp(d.left + dx, -4, 96) + "%";
      d.el.style.top = clamp(d.top + dy, -4, 96) + "%";
    } else if (d.mode === "resize") {
      d.el.style.width = clamp(d.w + dx, 5, 100) + "%";
      d.el.style.height = clamp(d.h + dy, 3, 100) + "%";
    } else if (d.mode === "spin") {
      const cx = d.er.left + d.er.width / 2, cy = d.er.top + d.er.height / 2;
      const a = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
      const a0 = Math.atan2(d.y0 - cy, d.x0 - cx) * 180 / Math.PI;
      d.el.style.setProperty("--rot", Math.round(d.rot + (a - a0)) + "deg");
    }
  });
  function sbEndDrag() {
    if (!sbDrag) return;
    const { el, isMem } = sbDrag;
    el.classList.remove("is-dragging");
    sbDrag = null;
    suppressClickUntil = Date.now() + 350;
    if (isMem) sbSaveMemPos(el); else sbSaveDecorPos(el);
  }
  root.addEventListener("pointerup", sbEndDrag);
  root.addEventListener("pointercancel", sbEndDrag);

  function safeRun(promise) {
    if (promise && typeof promise.catch === "function") promise.catch(err => toast((err && err.message) || "Action failed."));
  }

  function openPreviewThumb(no, thumbIdx) {
    const list = [0, 1, 2].map(i => photoAt(no, i)).filter(p => p && (p.src || p.thumb));
    if (!list.length) return;
    openLb(lbPhotoItems(no, list), clamp(thumbIdx || 0, 0, list.length - 1));
  }

  sectionEl.addEventListener("click", e => {
    if (Date.now() < suppressClickUntil) return;
    const t = e.target;
    if (!t || !t.closest) return;

    const sbAdd = t.closest("[data-sbadd]");
    if (sbAdd && sectionEl.contains(sbAdd)) {
      e.preventDefault(); lastLocalInteractAt = Date.now();
      sbAddDecoration(sbAdd.getAttribute("data-sbadd"));
      return;
    }
    const sbDel = t.closest("[data-sbdel]");
    if (sbDel && sectionEl.contains(sbDel)) {
      e.preventDefault(); lastLocalInteractAt = Date.now();
      sbRemoveDecoration(sbDel.getAttribute("data-sbdel"));
      return;
    }
    const sbDone = t.closest("[data-sbdone]");
    if (sbDone && sectionEl.contains(sbDone)) {
      e.preventDefault(); lastLocalInteractAt = Date.now();
      sbExitEdit();
      return;
    }
    const sbMem = t.closest("[data-sbmem]");
    if (sbMem && sectionEl.contains(sbMem)) {
      e.preventDefault(); lastLocalInteractAt = Date.now();
      const fi = document.getElementById("sbMemFile");
      if (fi) fi.click();
      return;
    }
    const sbEdit = t.closest("[data-sb-edit]");
    if (sbEdit && root.contains(sbEdit)) {
      e.preventDefault(); lastLocalInteractAt = Date.now();
      sbEnterEdit(sbEdit.getAttribute("data-sb-edit"));
      return;
    }

    const openStudio = t.closest("[data-open-studio]");
    if (openStudio && root.contains(openStudio)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      const sec = document.getElementById("postcard-studio");
      if (sec) sec.scrollIntoView({ behavior: SV.reduced ? "auto" : "smooth", block: "start" });
      if (window.SVPostcardStudio) window.SVPostcardStudio.setView("landing");
      return;
    }

    const themeBtn = t.closest("[data-pctheme]");
    if (themeBtn && root.contains(themeBtn)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.setPostcard({ theme: themeBtn.getAttribute("data-pctheme") }));
      updatePostcardDOM({ rebuildThumbs: false });
      drawVisiblePreviewFrame(true);
      return;
    }

    const moveFrameBtn = t.closest("[data-pcmove]");
    if (moveFrameBtn && root.contains(moveFrameBtn)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      pcMoveFrame(moveFrameBtn.getAttribute("data-pckey"), Number(moveFrameBtn.getAttribute("data-pcmove")));
      return;
    }

    const pcThumbImg = t.closest("img[data-pcthumb]");
    if (pcThumbImg && root.contains(pcThumbImg)) {
      e.preventDefault();
      pcView.manualKey = pcThumbImg.getAttribute("data-pcthumb");
      pcView.dirty = true;
      drawVisiblePreviewFrame(true);
      setPcStatus("Previewing frame. Click the postcard canvas to resume the show.", false);
      return;
    }
    if (t.closest("#pcCanvas")) {
      pcView.manualKey = null;
      pcView.dirty = true;
      drawVisiblePreviewFrame(true);
      return;
    }

    const printBtn = t.closest("[data-print]");
    if (printBtn && root.contains(printBtn)) {
      e.preventDefault();
      safeRun(printBook(printBtn.getAttribute("data-print") || "full"));
      return;
    }

    const guideBtn = t.closest("[data-open-guide]");
    if (guideBtn && root.contains(guideBtn)) {
      e.preventDefault();
      e.stopPropagation();
      const no = guideBtn.getAttribute("data-open-guide");
      if (typeof window.openFieldGuide === "function") window.openFieldGuide(no);
      return;
    }

    const delP = t.closest("[data-pdel]");
    if (delP && root.contains(delP)) {
      e.preventDefault();
      const id = delP.getAttribute("data-pdel"), no = delP.getAttribute("data-pno");
      wireArm(delP, () => {
        safeRun(withBatch(() => SV.journal.remove(id)).then(() => refreshPersonalPhotos(no)));
      });
      return;
    }
    const delA = t.closest("[data-arrdel]");
    if (delA && root.contains(delA)) {
      e.preventDefault();
      const id = delA.getAttribute("data-arrdel");
      wireArm(delA, () => {
        safeRun(withBatch(() => SV.journal.remove(id)).then(() => refreshArrList()));
      });
      return;
    }
    const delJ = t.closest("[data-jdel]");
    if (delJ && root.contains(delJ)) {
      e.preventDefault();
      const id = delJ.getAttribute("data-jdel");
      wireArm(delJ, () => {
        safeRun(withBatch(() => SV.journal.remove(id)).then(() => refreshJournalList()));
      });
      return;
    }

    if (t.closest("#openBookCta") || t.closest(".cover-open")) {
      e.preventDefault();
      open().catch(() => {});
      return;
    }

    const coverDesign = t.closest("[data-cover-design]");
    if (coverDesign && root.contains(coverDesign)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.setCover({ design: coverDesign.getAttribute("data-cover-design") }));
      updateCoverPreview();
      return;
    }

    if (t.closest("#coverPhotoBtn")) {
      e.preventDefault();
      e.stopPropagation();
      const fi = $("coverPhotoInput");
      if (fi) fi.click();
      return;
    }

    if (mode === "cover" && t.closest("#hardcover")) {
      if (t.closest("input, select, textarea, button, a")) return;
      e.preventDefault();
      open().catch(() => {});
      return;
    }

    if (t.closest("#bookBackCover")) { e.preventDefault(); backToCover(); return; }
    if (t.closest("#bookPrev")) { e.preventDefault(); prev(); return; }
    if (t.closest("#bookNext")) { e.preventDefault(); next(); return; }

    const chapBtn = t.closest(".book-chapter-btn");
    if (chapBtn && root.contains(chapBtn)) {
      e.preventDefault();
      goToPage(Number(chapBtn.getAttribute("data-stop-page")));
      return;
    }

    const goPageBtn = t.closest("[data-go-page]");
    if (goPageBtn && root.contains(goPageBtn)) {
      e.preventDefault();
      goToPage(Number(goPageBtn.getAttribute("data-go-page")));
      return;
    }

    const pthumb = t.closest("[data-pthumb][data-pno]");
    if (pthumb && root.contains(pthumb)) {
      e.preventDefault();
      openPreviewThumb(pthumb.getAttribute("data-pno"), Number(pthumb.getAttribute("data-pthumb")));
      return;
    }

    const mapChip = t.closest("[data-map-dot]");
    if (mapChip && root.contains(mapChip)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      const no = mapChip.getAttribute("data-map-dot");
      batchSync(() => SV.togglePlanned(no));
      refreshMapPageInPlace();
      return;
    }

    const mapBatch = t.closest("[data-map-batch]");
    if (mapBatch && root.contains(mapBatch)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      const kind = mapBatch.getAttribute("data-map-batch");
      batchSync(() => {
        const nextSet = kind === "all" ? STATIONS.map(s => s.no) : [];
        SV.state.planned = new Set(nextSet);
        SV.persist();
        SV.emit("planned");
      });
      refreshMapPageInPlace();
      return;
    }

    const dot = t.closest(".map-mini__dot[data-no]");
    if (dot && root.contains(dot)) {
      e.preventDefault();
      openChapter(dot.getAttribute("data-no"));
      return;
    }

    const ovTile = t.closest("[data-ov-no]");
    if (ovTile && root.contains(ovTile)) {
      e.preventDefault();
      openChapter(ovTile.getAttribute("data-ov-no"));
      return;
    }
    const tlRow = t.closest("[data-tl-no]");
    if (tlRow && root.contains(tlRow)) {
      e.preventDefault();
      openChapter(tlRow.getAttribute("data-tl-no"));
      return;
    }

    const planB = t.closest("[data-pplan], [data-plan]");
    if (planB && root.contains(planB)) {
      e.preventDefault();
      const no = planB.getAttribute("data-pplan") || planB.getAttribute("data-plan");
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.togglePlanned(no));
      planButtonsInPlace(no);
      refreshMapPageInPlace();
      return;
    }

    const visB = t.closest("[data-pvisit], [data-visit]");
    if (visB && root.contains(visB)) {
      e.preventDefault();
      const no = visB.getAttribute("data-pvisit") || visB.getAttribute("data-visit");
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.toggleVisited(no));
      planButtonsInPlace(no);
      refreshMapPageInPlace();
      return;
    }

    const personalBtn = t.closest("[data-personal]");
    if (personalBtn && root.contains(personalBtn)) {
      e.preventDefault();
      const no = personalBtn.getAttribute("data-personal");
      const i = STATIONS.findIndex(s => s.no === no);
      if (i >= 0) goToPage(5 + 2 * i);
      return;
    }

    const pBudget = t.closest("[data-pbudget]");
    if (pBudget && root.contains(pBudget)) {
      e.preventDefault();
      goToPage(29);
      return;
    }

    const pUpBtn = t.closest("[data-pupbtn]");
    if (pUpBtn && root.contains(pUpBtn)) {
      e.preventDefault();
      const no = pUpBtn.getAttribute("data-pupbtn");
      const fi = findByData(root, "data-pfile", no);
      if (fi) fi.click();
      return;
    }

    const pview = t.closest("img[data-pview]");
    if (pview && root.contains(pview)) {
      e.preventDefault();
      const id = pview.getAttribute("data-pview"), no = pview.getAttribute("data-pno");
      const mems = memoriesForNo(no).slice(0, 6);
      const idx = Math.max(0, mems.findIndex(m => String(m.id) === String(id)));
      openLb(lbMemoryItems(mems), idx);
      return;
    }

    const albView = t.closest("[data-album-view]");
    if (albView && root.contains(albView)) {
      e.preventDefault();
      const id = albView.getAttribute("data-album-view");
      const list = orderedMemories();
      const idx = Math.max(0, list.findIndex(m => String(m.id) === String(id)));
      openLb(lbMemoryItems(list), idx);
      return;
    }

    const jView = t.closest("[data-jview], [data-jopen]");
    if (jView && root.contains(jView)) {
      e.preventDefault();
      const id = jView.getAttribute("data-jview") || jView.getAttribute("data-jopen");
      const w = journalWindow();
      let list = w.items;
      let idx = list.findIndex(m => String(m.id) === String(id));
      if (idx < 0) { list = w.list; idx = Math.max(0, list.findIndex(m => String(m.id) === String(id))); }
      openLb(lbMemoryItems(list), Math.max(0, idx));
      return;
    }

    const itToggle = t.closest("[data-itin-toggle]");
    if (itToggle && root.contains(itToggle)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.togglePlanned(itToggle.getAttribute("data-itin-toggle")));
      refreshItineraryTable();
      return;
    }
    if (t.closest("#itinAll")) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => { SV.state.planned = new Set(STATIONS.map(s => s.no)); SV.persist(); SV.emit("planned"); });
      refreshItineraryTable();
      return;
    }
    if (t.closest("#itinClear")) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => { SV.state.planned = new Set(); SV.persist(); SV.emit("planned"); });
      refreshItineraryTable();
      return;
    }
    const reorderBtn = t.closest("[data-reorder]");
    if (reorderBtn && root.contains(reorderBtn)) {
      e.preventDefault();
      reorderItineraryItem(reorderBtn.getAttribute("data-reorder"), Number(reorderBtn.getAttribute("data-dir")));
      return;
    }
    if (t.closest("#itinCopy")) {
      e.preventDefault();
      const ci = computeItinerary();
      const txt = itineraryText(ci);
      const chkMap = (ci.it.checklist && ci.it.checklist) || {};
      const donePrep = ci.active.filter(no => CHECK_ITEMS.every(([k]) => !!(chkMap[no] && chkMap[no][k]))).length;
      const restoreStatus = () => setTextIfChanged("itinCopyStatus", donePrep + " of " + ci.active.length + " active checklists complete");
      copyTextToClipboard(txt).then(ok => {
        setTextIfChanged("itinCopyStatus", ok ? "Itinerary copied to clipboard." : "Copy blocked — select and copy manually.");
        makeTimer(restoreStatus, 2600);
      });
      return;
    }

    const passBtn = t.closest("[data-passbtn]");
    if (passBtn && root.contains(passBtn)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.toggleVisited(passBtn.getAttribute("data-passbtn")));
      updatePassportInPlace(passBtn.getAttribute("data-passbtn"));
      refreshMapPageInPlace();
      return;
    }

    const albLayoutBtn = t.closest("[data-album-layout]");
    if (albLayoutBtn && root.contains(albLayoutBtn)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.setAlbum({ layout: albLayoutBtn.getAttribute("data-album-layout") }));
      refreshAlbumInPlace();
      return;
    }
    if (t.closest("#albumWinPrev")) { e.preventDefault(); albumBatch = Math.max(0, albumBatch - 1); refreshAlbumInPlace(); return; }
    if (t.closest("#albumWinNext")) { e.preventDefault(); albumBatch = albumBatch + 1; refreshAlbumInPlace(); return; }
    if (t.closest("#albumExportPng")) { e.preventDefault(); safeRun(exportAlbumPng()); return; }

    const arrMove = t.closest("[data-arrmove]");
    if (arrMove && root.contains(arrMove)) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      moveArrItem(arrMove.getAttribute("data-arrid"), Number(arrMove.getAttribute("data-arrmove")));
      return;
    }
    if (t.closest("#arrPrev")) { e.preventDefault(); arrangeBatch = Math.max(0, arrangeBatch - 1); refreshArrList(); return; }
    if (t.closest("#arrNext")) { e.preventDefault(); arrangeBatch = arrangeBatch + 1; refreshArrList(); return; }
    if (t.closest("#arrAddBtn")) { e.preventDefault(); e.stopPropagation(); const fi = $("arrAddFile"); if (fi) fi.click(); return; }

    if (t.closest("#jPrev")) { e.preventDefault(); journalBatch = Math.max(0, journalBatch - 1); refreshJournalList(); return; }
    if (t.closest("#jNext")) { e.preventDefault(); journalBatch = journalBatch + 1; refreshJournalList(); return; }
    if (t.closest("#jAddBtn")) { e.preventDefault(); e.stopPropagation(); const fi = $("jAddFile"); if (fi) fi.click(); return; }

    if (t.closest("#pcSelectAll")) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.setPostcard({ enabledKeys: null }));
      resetPcFramesUI();
      setPcStatus("All source frames enabled.", false);
      return;
    }
    if (t.closest("#pcClearAll")) {
      e.preventDefault();
      lastLocalInteractAt = Date.now();
      batchSync(() => SV.setPostcard({ enabledKeys: [] }));
      resetPcFramesUI();
      return;
    }
    if (t.closest("#pcThumbPrev")) { e.preventDefault(); pcThumbBatch = Math.max(0, pcThumbBatch - 1); refreshPcThumbs(); return; }
    if (t.closest("#pcThumbNext")) { e.preventDefault(); pcThumbBatch = pcThumbBatch + 1; refreshPcThumbs(); return; }
    if (t.closest("#pcExportPng")) { e.preventDefault(); safeRun(exportPcPng()); return; }
    if (t.closest("#pcExportGif")) { e.preventDefault(); safeRun(exportPcGif()); return; }
    if (t.closest("#pcExportVideo")) { e.preventDefault(); safeRun(exportPcVideo()); return; }
    if (t.closest("#pcShareBtn")) { e.preventDefault(); safeRun(sharePcPostcard()); return; }
    if (t.closest("#pcEmailBtn")) { e.preventDefault(); safeRun(emailPcPostcard()); return; }
    if (t.closest("#pcCancelBtn")) { e.preventDefault(); pcCancelExport(); return; }

    if (t.closest("#backupExportBtn")) {
      e.preventDefault();
      setTextIfChanged("backupStatus", "Preparing backup…");
      SV.exportBackup().then(data => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        downloadBlob(blob, "solivagent-backup-2027.json");
        setTextIfChanged("backupStatus", "Backup downloaded (" + data.memories.length + " photos).");
      }).catch(err => setTextIfChanged("backupStatus", "Backup failed: " + ((err && err.message) || "error")));
      return;
    }
    if (t.closest("#backupImportBtn")) {
      e.preventDefault();
      e.stopPropagation();
      const fi = $("backupImportFile");
      if (fi) fi.click();
      return;
    }

    if (t.closest(".chk-chip") && !t.closest("input")) {
      return;
    }

    if (mode === "reading" && !isEditingInBook() && !turning) {
      const sel = window.getSelection && window.getSelection();
      if (!sel || !sel.toString().trim()) {
        const pageEl = t.closest("#pgLeft, #pgRight");
        const interactive = t.closest('button, a, input, select, textarea, label, [role="button"], [tabindex], [data-pthumb], [data-phook], [data-pview], [data-album-view], [data-jview], [data-jopen], [data-plan], [data-visit], [data-personal], [data-open-guide], [data-go-page], [data-pbudget], [data-pupbtn], [data-sb-edit], .sb-photo, .sb-dec, .sb-toolbar, dialog');
        if (pageEl && !interactive) {
          e.preventDefault();
          if (isSingle()) {
            const r = pageEl.getBoundingClientRect();
            if (e.clientX < r.left + r.width * 0.5) prev(); else next();
          } else if (pageEl.id === "pgLeft") prev();
          else next();
        }
      }
    }
  });

  function onBookInput(e) {
    const t = e.target;
    if (!t || !root.contains(t)) return;
    lastTypingAt = Date.now();
    lastLocalInteractAt = Date.now();

    if (t.id === "coverName" || t.getAttribute("data-cover-name") != null) {
      scheduleCoverField("name", t.value);
      return;
    }
    if (t.id === "coverTitle" || t.getAttribute("data-cover-title") != null) {
      scheduleCoverField("title", t.value);
      return;
    }

    const pnote = t.getAttribute("data-pnote");
    if (pnote != null && t.hasAttribute("data-pnote")) {
      const no = pnote, val = t.value;
      const cnt = findByData(root, "data-pcount", no);
      const saved = findByData(root, "data-psaved", no);
      if (cnt) cnt.textContent = val.length + "/4000";
      if (saved) saved.textContent = "Saving…";
      const body = t.closest(".book-page__body");
      const sv = getBodySaver(body);
      const save = () => {
        batchSync(() => SV.setNote(no, val));
        const sNow = findByData(root, "data-psaved", no);
        if (sNow) sNow.textContent = "Saved locally";
      };
      if (sv) sv.schedule("pnote:" + no, save);
      else makeTimer(save, 380);
      return;
    }

    if (t.hasAttribute("data-pdays")) {
      const no = t.getAttribute("data-pdays");
      const raw = Number(t.value);
      if (Number.isFinite(raw) && raw >= 0.25 && raw <= 60) {
        batchSync(() => SV.setItinerary({ durations: { [no]: round2(raw) } }));
        planButtonsInPlace(no);
      }
      return;
    }

    if (t.id === "itinStart" || t.id === "itinCompanions") {
      const key = t.id === "itinStart" ? "startLocation" : "companions";
      const val = t.value;
      const sv = getBodySaver(t.closest(".book-page__body"));
      const save = () => {
        batchSync(() => SV.setItinerary({ [key]: val }));
        if (key === "startLocation") refreshItineraryTable();
      };
      if (sv) sv.schedule("itin:" + key, save);
      return;
    }

    if (t.id === "itinTravellers" || t.id === "itinRoadFactor") {
      if (document.activeElement === t) return;
      const key = t.id === "itinTravellers" ? "travellers" : "roadFactor";
      const raw = Number(t.value);
      if (Number.isFinite(raw)) {
        const v = key === "travellers" ? clamp(Math.round(raw), 1, 50) : clamp(raw, 1, 3);
        batchSync(() => SV.setItinerary({ [key]: v }));
        refreshItineraryTable();
      }
      return;
    }

    if (t.id === "budTransport" || t.id === "budStay" || t.id === "budFood" || t.id === "budCap") {
      const key = { budTransport: "transportRate", budStay: "stayRate", budFood: "foodRate", budCap: "budget" }[t.id];
      t.dataset.budDirty = "1";
      const n = Number(t.value);
      const val = Number.isFinite(n) && n >= 0 ? n : 0;
      batchSync(() => SV.setItinerary({ [key]: val }));
      updateBudgetSummary();
      return;
    }

    if (t.id === "pcTo" || t.id === "pcFrom" || t.id === "pcMsg") {
      const key = t.id === "pcTo" ? "to" : t.id === "pcFrom" ? "from" : "message";
      const val = t.value;
      pcDraft[key] = val;
      pcView.dirty = true;
      drawVisiblePreviewFrame(true);
      const sv = getBodySaver(t.closest(".book-page__body"));
      if (sv) sv.schedule("pcDraft:" + key, () => {
        batchSync(() => SV.setPostcard({ [key]: val }));
        if (pcDraft[key] === val) delete pcDraft[key];
      });
      return;
    }

    if (t.hasAttribute("data-arrcap")) {
      const id = t.getAttribute("data-arrcap"), val = t.value;
      const m = findMem(id); if (m) m.caption = val;
      const sv = getBodySaver(t.closest(".book-page__body"));
      if (sv) sv.schedule("arrCap:" + id, () => saveMemoryField(id, "caption", val));
      return;
    }
    if (t.hasAttribute("data-arrnote")) {
      const id = t.getAttribute("data-arrnote"), val = t.value;
      const m = findMem(id); if (m) m.note = val;
      const sv = getBodySaver(t.closest(".book-page__body"));
      if (sv) sv.schedule("arrNote:" + id, () => saveMemoryField(id, "note", val));
      return;
    }
    if (t.hasAttribute("data-jcap")) {
      const id = t.getAttribute("data-jcap"), val = t.value;
      const m = findMem(id); if (m) m.caption = val;
      const sv = getBodySaver(t.closest(".book-page__body"));
      if (sv) sv.schedule("jCap:" + id, () => saveMemoryField(id, "caption", val));
      return;
    }
    if (t.hasAttribute("data-jnote")) {
      const id = t.getAttribute("data-jnote"), val = t.value;
      const m = findMem(id); if (m) m.note = val;
      const sv = getBodySaver(t.closest(".book-page__body"));
      if (sv) sv.schedule("jNote:" + id, () => saveMemoryField(id, "note", val));
      return;
    }
  }

  function onBookChange(e) {
    const t = e.target;
    if (!t || !root.contains(t)) return;
    lastLocalInteractAt = Date.now();

    if (t.id === "coverTheme") {
      const no = t.value;
      if (NO_MAP[no]) {
        batchSync(() => SV.setCover({ photo: photoAt(no, 0).src }));
        updateCoverPreview();
      }
      return;
    }
    if (t.id === "coverName" || t.getAttribute("data-cover-name") != null) {
      scheduleCoverField("name", t.value);
      flushCoverPending();
      return;
    }
    if (t.id === "coverTitle" || t.getAttribute("data-cover-title") != null) {
      scheduleCoverField("title", t.value);
      flushCoverPending();
      return;
    }
    if (t.id === "coverPhotoInput") {
      const f = t.files && t.files[0];
      t.value = "";
      if (!f) return;
      if (!/^image\/(jpeg|png|webp|gif|avif)$/i.test(f.type || "")) {
        setTextIfChanged("coverPhotoHint", "Please choose a JPEG, PNG, WebP, GIF or AVIF photo.");
        return;
      }
      setTextIfChanged("coverPhotoHint", "Preparing cover photo…");
      SV.downscaleBlob(f, 1600, 0.84).then(blobToDataUrl).then(dataUrl => {
        lastLocalInteractAt = Date.now();
        batchSync(() => SV.setCover({ photo: dataUrl }));
        updateCoverPreview();
        setTextIfChanged("coverPhotoHint", "Cover photo saved on this device.");
      }).catch(err => setTextIfChanged("coverPhotoHint", "Cover photo failed: " + ((err && err.message) || "error")));
      return;
    }

    if (t.hasAttribute("data-pdate")) {
      const no = t.getAttribute("data-pdate");
      batchSync(() => SV.setVisitDate(no, t.value));
      planButtonsInPlace(no);
      return;
    }

    if (t.hasAttribute("data-pdays")) {
      const no = t.getAttribute("data-pdays");
      const raw = Number(t.value);
      const v = Number.isFinite(raw) && raw > 0 ? round2(clamp(raw, 0.25, 60)) : round2(defaultDaysOf(no));
      t.value = v;
      batchSync(() => SV.setItinerary({ durations: { [no]: v } }));
      planButtonsInPlace(no);
      return;
    }

    if (t.hasAttribute("data-pcheck")) {
      const key = t.getAttribute("data-pcheck");
      const no = t.getAttribute("data-pno");
      if (!no || !key) return;
      batchSync(() => {
        const chk = SV.state.itinerary.checklist || {};
        SV.setItinerary({ checklist: { [no]: Object.assign({}, chk[no] || {}, { [key]: !!t.checked }) } });
      });
      const chip = t.closest(".chk-chip");
      if (chip) chip.classList.toggle("is-on", !!t.checked);
      return;
    }

    if (t.hasAttribute("data-pnote")) {
      const body = t.closest(".book-page__body");
      const sv = getBodySaver(body);
      if (sv) sv.flushKey("pnote:" + t.getAttribute("data-pnote"));
      return;
    }

    if (t && t.id === "sbMemFile") {
      const no = sbEditNo;
      const files = Array.from(t.files || []);
      t.value = "";
      if (no && files.length) {
        uploadFilesToPlace(files, no, msg => toast(msg)).then(() => refreshPersonalPhotos(no));
      }
      return;
    }

    if (t.hasAttribute("data-pfile")) {
      const no = t.getAttribute("data-pno") || t.getAttribute("data-pfile");
      const files = Array.from(t.files || []);
      t.value = "";
      const stEl = findByData(root, "data-pupstatus", no);
      uploadFilesToPlace(files, no, msg => { if (stEl) stEl.textContent = msg; }).then(res => {
        refreshPersonalPhotos(no);
        const stAfter = findByData(root, "data-pupstatus", no);
        const total = memoriesForNo(no).length;
        if (stAfter) stAfter.textContent = total + (total === 1 ? " photo" : " photos") + " on this page" + (res.failed ? " (" + res.failed + " skipped)" : "");
      });
      return;
    }

    if (t.hasAttribute("data-itdays")) {
      const no = t.getAttribute("data-itdays");
      const raw = Number(t.value);
      const v = Number.isFinite(raw) && raw > 0 ? round2(clamp(raw, 0.25, 60)) : round2(defaultDaysOf(no));
      t.value = v;
      batchSync(() => SV.setItinerary({ durations: { [no]: v } }));
      refreshItineraryTable();
      return;
    }

    if (t.id === "itinStart" || t.id === "itinCompanions") {
      const body = t.closest(".book-page__body");
      const sv = getBodySaver(body);
      if (sv) sv.flushKey("itin:" + (t.id === "itinStart" ? "startLocation" : "companions"));
      refreshItineraryTable();
      return;
    }

    if (t.id === "itinTravellers" || t.id === "itinRoadFactor") {
      const key = t.id === "itinTravellers" ? "travellers" : "roadFactor";
      const raw = Number(t.value);
      const v = key === "travellers" ? clamp(Math.round(Number.isFinite(raw) ? raw : 1), 1, 50) : clamp(Number.isFinite(raw) && raw > 0 ? raw : 1.25, 1, 3);
      t.value = v;
      batchSync(() => SV.setItinerary({ [key]: v }));
      refreshItineraryTable();
      return;
    }

    if (t.id === "budTransport" || t.id === "budStay" || t.id === "budFood" || t.id === "budCap") {
      const key = { budTransport: "transportRate", budStay: "stayRate", budFood: "foodRate", budCap: "budget" }[t.id];
      const n = Number(t.value);
      const val = Number.isFinite(n) && n >= 0 ? n : 0;
      t.value = val;
      batchSync(() => SV.setItinerary({ [key]: val }));
      updateBudgetSummary();
      return;
    }

    if (t.hasAttribute("data-passdate")) {
      const no = t.getAttribute("data-passdate");
      batchSync(() => SV.setVisitDate(no, t.value));
      updatePassportInPlace(no);
      return;
    }

    if (t.hasAttribute("data-arrplace")) {
      const id = t.getAttribute("data-arrplace"), val = t.value;
      saveMemoryField(id, "place", val).then(() => refreshArrList());
      return;
    }
    if (t.hasAttribute("data-arrshare")) {
      const id = t.getAttribute("data-arrshare");
      saveMemoryField(id, "shareable", !!t.checked);
      return;
    }
    if (t.id === "arrPlace") {
      arrPlaceNo = t.value;
      arrangeBatch = 0;
      refreshArrList();
      return;
    }
    if (t.id === "arrAddFile") {
      const files = Array.from(t.files || []);
      t.value = "";
      const targetNo = arrPlaceNo !== "all" && NO_MAP[arrPlaceNo] ? arrPlaceNo : "01";
      uploadFilesToPlace(files, targetNo, msg => setTextIfChanged("arrStatus", msg)).then(() => {
        refreshArrList();
      });
      return;
    }

    if (t.hasAttribute("data-jplace")) {
      const id = t.getAttribute("data-jplace"), val = t.value;
      saveMemoryField(id, "place", val).then(() => refreshJournalList());
      return;
    }
    if (t.hasAttribute("data-jdate")) {
      const id = t.getAttribute("data-jdate");
      saveMemoryField(id, "date", t.value).then(() => refreshJournalList());
      return;
    }
    if (t.hasAttribute("data-jshare")) {
      const id = t.getAttribute("data-jshare");
      saveMemoryField(id, "shareable", !!t.checked);
      return;
    }
    if (t.hasAttribute("data-jcap") || t.hasAttribute("data-jnote")) {
      const body = t.closest(".book-page__body");
      const sv = getBodySaver(body);
      if (sv) {
        if (t.hasAttribute("data-jcap")) sv.flushKey("jCap:" + t.getAttribute("data-jcap"));
        if (t.hasAttribute("data-jnote")) sv.flushKey("jNote:" + t.getAttribute("data-jnote"));
      }
      return;
    }
    if (t.id === "jFilter") {
      journalFilter = t.value;
      journalBatch = 0;
      const addSel = $("jAddPlace");
      if (addSel) addSel.value = journalFilter !== "all" ? journalFilter : "01";
      refreshJournalList();
      return;
    }
    if (t.id === "jAddFile") {
      const files = Array.from(t.files || []);
      t.value = "";
      const addSel = $("jAddPlace");
      const targetNo = addSel && NO_MAP[addSel.value] ? addSel.value : (journalFilter !== "all" && NO_MAP[journalFilter] ? journalFilter : "01");
      uploadFilesToPlace(files, targetNo, msg => setTextIfChanged("jStatus", msg)).then(() => {
        refreshJournalList();
      });
      return;
    }

    if (t.id === "pcSource") {
      batchSync(() => SV.setPostcard({ source: t.value, enabledKeys: null }));
      resetPcFramesUI();
      return;
    }
    if (t.id === "pcPlace") {
      const src = pcSource() === "memories" ? "destination" : pcSource();
      batchSync(() => SV.setPostcard({ place: t.value, source: src, enabledKeys: null }));
      updatePostcardDOM({ rebuildThumbs: false });
      resetPcFramesUI();
      return;
    }
    if (t.id === "pcCaptions") {
      batchSync(() => SV.setPostcard({ captions: !!t.checked }));
      const chip = t.closest(".chk-chip");
      if (chip) chip.classList.toggle("is-on", !!t.checked);
      pcView.dirty = true;
      drawVisiblePreviewFrame(true);
      return;
    }
    if (t.matches('input[type="checkbox"][data-pckey]')) {
      pcToggleFrame(t.getAttribute("data-pckey"), !!t.checked);
      return;
    }

    if (t.id === "backupImportFile") {
      const f = t.files && t.files[0];
      t.value = "";
      if (!f) return;
      setTextIfChanged("backupStatus", "Importing backup…");
      f.text().then(txt => JSON.parse(txt)).then(data => withBatch(() => SV.importBackup(data))).then(() => {
        if (mode === "cover") renderCover();
        else renderSpreadPreserveFocus();
        setTextIfChanged("backupStatus", "Backup imported.");
        toast("Backup imported.");
      }).catch(err => {
        setTextIfChanged("backupStatus", "Import failed: " + ((err && err.message) || "invalid file"));
      });
      return;
    }
  }

  sectionEl.addEventListener("input", onBookInput);
  sectionEl.addEventListener("change", onBookChange);

  document.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (document.querySelector("dialog[open]")) return;

    if ((e.key === "Enter" || e.key === " ") && !e.shiftKey) {
      const t = e.target;
      if (t && t.closest && root.contains(t)) {
        const roleBtn = t.closest('[role="button"][tabindex]');
        if (roleBtn && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(roleBtn.tagName)) {
          e.preventDefault();
          roleBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
          return;
        }
      }
    }

    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : "";
    const onControl = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" ||
      (e.target && e.target.closest && e.target.closest('button, a, [contenteditable="true"], [role="button"]'));

    if (mode === "cover") {
      if (e.shiftKey || onControl) return;
      if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open().catch(() => {});
      }
      return;
    }

    if (mode !== "reading") return;
    if (e.shiftKey) return;
    if (isEditingInBook()) return;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); prev(); }
    else if (e.key === "Escape" || e.key === "Home") { e.preventDefault(); backToCover(); }
  });

  root.addEventListener("pointerdown", e => {
    if (e.pointerType !== "touch" && e.pointerType !== "pen") return;
    if (mode !== "reading") return;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() };
  });
  root.addEventListener("pointerup", e => {
    if (!ptr || ptr.id !== e.pointerId) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr = null;
    if (mode !== "reading") return;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClickUntil = Date.now() + 350;
      if (dx < 0) next(); else prev();
    }
  });
  root.addEventListener("pointercancel", () => { ptr = null; });

  window.addEventListener("resize", () => {
    if (p2ResizeTimer) clearTimeout(p2ResizeTimer);
    p2ResizeTimer = setTimeout(() => {
      p2ResizeTimer = 0;
      if (mode !== "reading") return;
      const nowSingle = isSingle();
      if (nowSingle !== lastSingle) {
        const curPage = lastSingle ? viewIndex : viewIndex * 2;
        cancelTurnNow();
        const nextView = nowSingle ? Math.min(37, curPage) : Math.min(18, Math.floor(curPage / 2));
        renderSpread(nextView);
        centerBookInViewport();
      } else {
        fitBookSize();
        fitVisiblePages();
        centerBookInViewport();
      }
    }, 100);
  });

  window.addEventListener("beforeunload", () => {
    try { flushCoverPending(); } catch (_) {}
    try { flushAllBookSavers(); } catch (_) {}
  });

  ["placeDialog", "lightbox"].forEach(id => {
    const dlg = document.getElementById(id);
    if (!dlg) return;
    dlg.addEventListener("close", () => {
      if (mode !== "reading" || turning) return;
      if (id === "lightbox" && !dialogDirty) return;
      dialogDirty = false;
      lastLocalInteractAt = 0;
      renderSpreadPreserveFocus();
    });
  });

  SV.on(reason => {
    if (reason === "quota") {
      toast("Storage is full — export a backup or remove a few photos.");
      return;
    }
    if (batchDepth > 0) return;
    if (mode === "cover") {
      if (Date.now() - lastLocalInteractAt > 200 && !opening) updateCoverPreview();
      return;
    }
    if (turning || opening) return;
    if (isEditingInBook()) return;
    if (Date.now() - lastLocalInteractAt < 250 || Date.now() - lastTypingAt < 1500) return;
    if (reason === "cover") { renderSpreadPreserveFocus(); return; }
    if (document.querySelector("dialog[open]")) { dialogDirty = true; return; }
    if (reason === "import") { renderSpreadPreserveFocus(); return; }
    if (["planned", "visited", "itinerary", "memories", "album", "postcard", "notes"].includes(reason)) {
      renderSpreadPreserveFocus();
    }
  });

  window.SVBook = {
    open: target => open(target),
    backToCover,
    openCover: backToCover,
    close: backToCover,
    closeBook: backToCover,
    openChapter,
    goToPage,
    goSpread,
    next,
    prev,
    getState,
    whenIdle,
    checkFit,
    fitBookSize,
    fitVisiblePages,
    printBook,
    printPassport: () => printBook("passport"),
    preparePrint,
    buildPrintSheet,
    exportBackup: () => SV.exportBackup(),
    importBackup: data => SV.importBackup(data),
    postcard: {
      exportPng: exportPcPng,
      exportGif: exportPcGif,
      exportVideo: exportPcVideo,
      cancel: pcCancelExport,
      view: pcView
    },
    album: { exportPng: exportAlbumPng },
    state: () => ({ mode, viewIndex, turning, pendingTarget })
  };

  renderCover();
  Promise.resolve(SV.ready).then(() => {
    if (mode === "cover" && !opening) renderCover();
  });
})();
