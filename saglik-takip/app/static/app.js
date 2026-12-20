"use strict";

// ================================================================ durum & yardımcılar
const S = {
  date: todayStr(),
  tab: localStorage.getItem("tab") || "ozet",
  settings: null,
  foodMode: "metin",
  review: null,        // metin ayrıştırma sonucu
  photo: null,         // foto analiz sonucu
  meal: null,
  dayName: localStorage.getItem("dayName") || null,
  exId: null,
};

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(s, n) {
  const d = new Date(s + "T12:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
function fmtDate(s, withDay = true) {
  const d = new Date(s + "T12:00:00");
  return `${d.getDate()} ${AYLAR[d.getMonth()]}` + (withDay ? ` ${GUNLER[d.getDay()]}` : "");
}
function shortDay(s) { return GUNLER[new Date(s + "T12:00:00").getDay()].slice(0, 3); }
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function n0(x) { return x == null ? "–" : Math.round(x).toLocaleString("tr-TR"); }
function n1(x) { return x == null ? "–" : (Math.round(x * 10) / 10).toLocaleString("tr-TR"); }
function signed(x, unit = "", digits = 1) {
  if (x == null) return "";
  const r = Math.round(x * 10 ** digits) / 10 ** digits;
  if (r === 0) return `±0${unit}`;
  return (r > 0 ? "+" : "−") + Math.abs(r).toLocaleString("tr-TR") + unit;
}
function hm(min) {
  if (min == null) return "–";
  return `${Math.floor(min / 60)} sa ${String(Math.round(min % 60)).padStart(2, "0")} dk`;
}
function num(v) { const x = parseFloat(String(v).replace(",", ".")); return isNaN(x) ? 0 : x; }
function nowHM() { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
function defaultMeal() {
  const h = new Date().getHours();
  if (h < 11) return "Kahvaltı";
  if (h < 16) return "Öğle";
  if (h < 22) return "Akşam";
  return "Ara öğün";
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
}

async function api(path, opts = {}) {
  const o = { method: opts.method || "GET", headers: {} };
  if (opts.body !== undefined) { o.body = JSON.stringify(opts.body); o.headers["Content-Type"] = "application/json"; }
  const r = await fetch(path, o);
  if (r.status === 401 && path !== "/api/login") { showLogin(); throw new Error("Giriş gerekli"); }
  let data = null;
  try { data = await r.json(); } catch { /* boş */ }
  if (!r.ok) {
    let msg = data && data.detail;
    if (Array.isArray(msg)) msg = "Geçersiz değer: " + msg.map(m => (m.loc || []).slice(-1)[0]).join(", ");
    throw new Error(msg || `Hata (${r.status})`);
  }
  return data;
}
const post = (p, b) => api(p, { method: "POST", body: b ?? {} });
const put = (p, b) => api(p, { method: "PUT", body: b });
const del = (p) => api(p, { method: "DELETE" });

function view() { return document.getElementById("view"); }
function $(sel, root = document) { return root.querySelector(sel); }
function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }
async function guard(fn) { try { await fn(); } catch (e) { toast(e.message); } }

// ================================================================ giriş
function showLogin() {
  $("#app").classList.add("hidden");
  $("#login").classList.remove("hidden");
  setTimeout(() => $("#pin").focus(), 50);
}
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-err").textContent = "";
  try {
    await api("/api/login", { method: "POST", body: { pin: $("#pin").value } });
    $("#pin").value = "";
    await start();
  } catch (err) { $("#login-err").textContent = err.message; }
});

async function start() {
  S.settings = await api("/api/settings");
  $("#login").classList.add("hidden");
  $("#app").classList.remove("hidden");
  render();
}

// ================================================================ gezinme
$$(".tabbar button").forEach(b => b.addEventListener("click", () => {
  S.tab = b.dataset.tab; localStorage.setItem("tab", S.tab); window.scrollTo(0, 0); render();
}));
$("#prev-day").addEventListener("click", () => { S.date = addDays(S.date, -1); clearDrafts(); render(); });
$("#next-day").addEventListener("click", () => { S.date = addDays(S.date, 1); clearDrafts(); render(); });
$("#date-label").addEventListener("click", () => {
  const i = $("#date-input"); i.value = S.date;
  if (i.showPicker) i.showPicker(); else i.click();
});
$("#date-input").addEventListener("change", (e) => { if (e.target.value) { S.date = e.target.value; clearDrafts(); render(); } });
function clearDrafts() { S.review = null; S.photo = null; }

function render() {
  const lbl = S.date === todayStr() ? `Bugün · ${fmtDate(S.date, false)}` : fmtDate(S.date);
  $("#date-label").textContent = lbl;
  $$(".tabbar button").forEach(b => b.classList.toggle("active", b.dataset.tab === S.tab));
  const fn = { ozet: renderOzet, yemek: renderYemek, uyku: renderUyku, antrenman: renderAntrenman,
               gunluk: renderGunluk, ayarlar: renderAyarlar }[S.tab] || renderOzet;
  guard(fn);
}

// ================================================================ grafikler (tek seri, SVG)
function barChart(points, { unit = "", fmt = (v) => v, height = 160, refLine = null } = {}) {
  const W = 340, H = height, padL = 6, padR = 6, padT = 18, padB = 22;
  const vals = points.map(p => p.value).filter(v => v != null);
  const max = Math.max(1, ...(refLine != null ? [refLine] : []), ...vals) * 1.1;
  const slot = (W - padL - padR) / points.length;
  const bw = Math.min(28, slot * 0.55);
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  s += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}"/>`;
  if (refLine != null) s += `<line class="grid" stroke-dasharray="4 4" x1="${padL}" x2="${W - padR}" y1="${y(refLine)}" y2="${y(refLine)}"/>`;
  points.forEach((p, i) => {
    const cx = padL + slot * i + slot / 2;
    if (p.value != null && p.value > 0) {
      const top = y(p.value), h = y(0) - top, r = Math.min(4, h);
      // üst köşeleri yuvarlak, tabana oturan çubuk
      s += `<path class="mark" d="M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z"/>`;
      s += `<text class="val" x="${cx}" y="${top - 5}" text-anchor="middle">${esc(fmt(p.value))}</text>`;
    } else {
      s += `<text x="${cx}" y="${y(0) - 5}" text-anchor="middle">–</text>`;
    }
    s += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(p.label)}</text>`;
    s += `<rect class="hit" x="${cx - slot / 2}" y="0" width="${slot}" height="${H}" data-tip="${esc(p.tip || "")}"/>`;
  });
  return s + `</svg><div class="chart-tip">Ayrıntı için bir çubuğa dokun.</div>`;
}

function lineChart(points, { height = 160, fmt = (v) => v } = {}) {
  const pts = points.filter(p => p.value != null);
  if (pts.length < 2) return `<p class="muted small">Grafik için en az 2 kayıt gerekli.</p>`;
  const W = 340, H = height, padL = 36, padR = 22, padT = 14, padB = 22;
  const vs = pts.map(p => p.value);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
  const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
  const n = points.length;
  const x = i => padL + (W - padL - padR) * (n === 1 ? 0.5 : i / (n - 1));
  const y = v => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  [lo + pad, (lo + hi) / 2, hi - pad].forEach(g => {
    s += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(g)}" y2="${y(g)}"/>`;
    s += `<text x="${padL - 4}" y="${y(g) + 4}" text-anchor="end">${esc(fmt(g))}</text>`;
  });
  // kayıt olmayan günlerde çizgi kesilir (veri uydurulmaz)
  let d = "", gap = true;
  points.forEach((p, i) => {
    if (p.value == null) { gap = true; return; }
    d += (gap ? " M" : " L") + `${x(i)},${y(p.value)}`; gap = false;
  });
  s += `<path class="line" d="${d}"/>`;
  points.forEach((p, i) => {
    if (p.value != null) s += `<circle class="dot" cx="${x(i)}" cy="${y(p.value)}" r="4"/>`;
  });
  const step = Math.max(1, Math.ceil(n / 6));
  points.forEach((p, i) => {
    if (i % step === 0 || i === n - 1) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(p.label)}</text>`;
    const w = (W - padL - padR) / Math.max(1, n - 1);
    s += `<rect class="hit" x="${x(i) - w / 2}" y="0" width="${w}" height="${H}" data-tip="${esc(p.tip || "")}"/>`;
  });
  return s + `</svg><div class="chart-tip">Ayrıntı için bir noktaya dokun.</div>`;
}

function wireCharts(root) {
  $$(".chart", root).forEach(svg => {
    const tip = svg.nextElementSibling;
    $$(".hit", svg).forEach(h => {
      const show = () => { if (h.dataset.tip) tip.textContent = h.dataset.tip; };
      h.addEventListener("mouseenter", show); h.addEventListener("click", show);
    });
  });
}

// ================================================================ ÖZET
async function renderOzet() {
  const s = await api(`/api/summary?date=${S.date}`);
  const t = s.today, w = s.week;
  const kLeft = t.kcal_left, pLeft = t.protein_left;
  const sl = t.sleep;
  const wo = t.workout;
  const supp = t.supplements;
  const stim = t.stimulants;
  const wk = w.weight;

  let nightsRows = w.nights.map(n => `<tr>
      <td>${new Date(n.date + "T12:00:00").getDate()} ${shortDay(n.date)}</td>
      <td class="num">${n.caffeine || "–"}</td>
      <td class="num">${n.last_caffeine || "–"}</td>
      <td class="num">${n.nicotine || "–"}${n.last_nicotine ? ` <span class="muted">(${n.last_nicotine})</span>` : ""}</td>
      <td class="num">${n.bed_at || "–"}</td>
      <td class="num">${n.caffeine_to_bed_h != null ? n1(n.caffeine_to_bed_h) + " sa" : "–"}</td>
      <td class="num">${n.sleep_minutes != null ? hm(n.sleep_minutes) : "–"}</td></tr>`).join("");

  view().innerHTML = `
  <div class="card">
    <h2>${S.date === todayStr() ? "Bugün" : fmtDate(S.date)}</h2>
    <div class="grid2">
      <div class="stat"><div class="v ${kLeft < 0 ? "bad" : ""}">${n0(kLeft)}</div><div class="k">kalan kcal<br>(${n0(t.kcal)} / ${n0(t.goals.kcal_goal)})</div></div>
      <div class="stat"><div class="v ${pLeft < 0 ? "good" : ""}">${n0(pLeft)} g</div><div class="k">kalan protein<br>(${n0(t.protein)} / ${n0(t.goals.protein_goal)} g)</div></div>
    </div>
    <div class="sep"></div>
    <div class="row"><span class="grow">😴 Dün geceki uyku</span><b>${sl ? hm(sl.minutes) : "—"}</b></div>
    ${sl ? `<div class="muted small">${sl.bed_at.slice(11, 16)} → ${sl.wake_at.slice(11, 16)}</div>` : ""}
    <div class="sep"></div>
    <div class="row"><span class="grow">🏋️ Antrenman</span><b>${wo.sets ? esc(wo.day_names.join(", ")) : "—"}</b></div>
    ${wo.sets ? `<div class="muted small">${wo.exercises} hareket · ${wo.sets} set</div>` : ""}
    <div class="sep"></div>
    <div class="row"><span class="grow">⚖️ Kilo</span><b>${t.weight != null ? n1(t.weight) + " kg" : "—"}</b></div>
    <div class="sep"></div>
    <div class="row"><span class="grow">💊 Supplement</span><b>${supp.filter(x => x.taken).length}/${supp.length}</b></div>
    <div class="muted small">${supp.map(x => (x.taken ? "✅ " : "⬜ ") + esc(x.name)).join(" · ")}</div>
    <div class="sep"></div>
    <div class="row"><span class="grow">☕ Kahve/enerji · 🚬 nikotin</span>
      <b>${stim.filter(x => x.kind !== "nikotin").length} · ${stim.filter(x => x.kind === "nikotin").length}</b></div>
    ${stim.length ? `<div class="muted small">${stim.map(x => `${esc(x.time)} ${x.kind === "kahve" ? "☕" : x.kind === "enerji" ? "⚡" : "🚬"}`).join(" · ")}</div>` : ""}
  </div>

  <div class="card">
    <h2>Son 7 gün</h2>
    <div class="muted small" style="margin-bottom:10px">${fmtDate(w.from, false)} – ${fmtDate(w.to, false)}</div>
    <div class="grid2">
      <div class="stat"><div class="v">${n0(w.avg_kcal)}</div><div class="k">ort. kcal (${w.food_days} gün kayıtlı)</div></div>
      <div class="stat"><div class="v">${n0(w.avg_protein)} g</div><div class="k">ort. protein</div></div>
      <div class="stat"><div class="v">${w.avg_sleep != null ? hm(w.avg_sleep) : "–"}</div><div class="k">ort. uyku (${w.sleep_days} gece)</div></div>
      <div class="stat"><div class="v">${w.workouts}</div><div class="k">antrenman</div></div>
    </div>
    <div class="sep"></div>
    <h3>Kilo trendi</h3>
    <div class="row"><span class="grow">7 günlük ort.</span><b>${wk.avg7 != null ? n1(wk.avg7) + " kg" : "–"}</b></div>
    <div class="row"><span class="grow">Önceki 7 gün ort.</span><b>${wk.prev_avg7 != null ? n1(wk.prev_avg7) + " kg" : "–"}</b></div>
    <div class="row"><span class="grow">Haftalık değişim</span><b>${wk.weekly_change != null ? signed(wk.weekly_change, " kg", 2) : "–"}</b></div>
    ${lineChart(w.weights.map(x => ({ label: shortDay(x.date), value: x.kg, tip: `${fmtDate(x.date)}: ${x.kg != null ? n1(x.kg) + " kg" : "kayıt yok"}` })), { fmt: v => n1(v) })}
  </div>

  <div class="card">
    <h2>Uyarıcılar ve uyku</h2>
    <p class="muted small">Her satır o günün kahve/enerji/nikotin kayıtları ve <b>o gece</b>ki uykudur (ertesi sabah kalkış).</p>
    <div style="overflow-x:auto">
    <table>
      <thead><tr><th>Gün</th><th class="num">☕⚡</th><th class="num">Son<br>kafein</th><th class="num">🚬</th><th class="num">Yatış</th><th class="num">Kafein→<br>yatış</th><th class="num">Uyku</th></tr></thead>
      <tbody>${nightsRows}</tbody>
    </table></div>
    <div class="sep"></div>
    <div class="row"><span class="grow">Son kafein ${w.late_caffeine_hour}:00 veya sonrası olan geceler</span><b>${w.sleep_after_late_caffeine != null ? hm(w.sleep_after_late_caffeine) : "–"}</b></div>
    <div class="muted small">${w.n_late} gece uyku kaydı var</div>
    <div class="row" style="margin-top:6px"><span class="grow">Diğer geceler</span><b>${w.sleep_other != null ? hm(w.sleep_other) : "–"}</b></div>
    <div class="muted small">${w.n_other} gece uyku kaydı var</div>
  </div>`;
  wireCharts(view());
}

// ================================================================ YEMEK
function macroBars(totals, goals) {
  const row = (name, val, goal, unit) => {
    const left = goal - val, pct = goal > 0 ? Math.min(100, (val / goal) * 100) : 0;
    return `<div class="macro">
      <div class="lbl"><span>${name}: <b class="${left < 0 ? "bad" : ""}">${left >= 0 ? n0(left) + unit + " kaldı" : n0(-left) + unit + " fazla"}</b></span>
      <span class="muted">${n0(val)} / ${n0(goal)}${unit}</span></div>
      <div class="bar ${left < 0 ? "over" : ""}"><div style="width:${pct}%"></div></div></div>`;
  };
  return `<div class="card macros">
    ${row("Kalori", totals.kcal, goals.kcal_goal, " kcal")}
    ${row("Protein", totals.protein, goals.protein_goal, " g")}
    ${row("Karbonhidrat", totals.carb, goals.carb_goal, " g")}
    ${row("Yağ", totals.fat, goals.fat_goal, " g")}
  </div>`;
}

function mealSelect(id, val) {
  return `<select id="${id}">${S.settings.meals.map(m => `<option ${m === val ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>`;
}

async function renderYemek() {
  const [day, favs] = await Promise.all([api(`/api/food/${S.date}`), api("/api/favorites")]);
  if (!S.meal) S.meal = defaultMeal();
  const ai = S.settings.ai_available;

  let input = "";
  if (S.foodMode === "metin") {
    input = S.review ? reviewHtml() : `
      <div class="field"><label>Ne yedin? (gramla)</label>
        <textarea id="food-text" placeholder="250 g tavuk göğsü, 500 g pişmiş makarna, 2 yumurta">${esc(S.lastText || "")}</textarea></div>
      <div class="muted small">Virgül, "ve" ya da yeni satırla ayır. Tabloda olmayanlar ${ai ? "Claude ile hesaplanır" : "elle girilir (API anahtarı yok)"}.</div>
      <button class="btn primary big" id="parse-btn">Hesapla</button>`;
  } else if (S.foodMode === "foto") {
    input = !ai ? `<p class="warn">Fotoğraf analizi için .env dosyasına ANTHROPIC_API_KEY eklemelisin.</p>` :
      S.photo ? photoHtml() : `
      <div class="field"><label>Tabak fotoğrafı</label>
        <input type="file" id="photo-file" accept="image/*"></div>
      <div class="field"><label>Not (isteğe bağlı)</label>
        <input id="photo-note" placeholder="örn. zeytinyağlı, yanında ayran"></div>
      <button class="btn primary big" id="photo-btn">Analiz et</button>
      <div id="photo-status" class="muted small" style="margin-top:8px"></div>`;
  } else {
    input = favs.length ? favs.map(f => `
      <div class="entry"><div class="top"><div><div class="name">${esc(f.name)}${f.grams ? ` <span class="muted">${n0(f.grams)} g</span>` : ""}</div>
      <div class="mac">${n0(f.kcal)} kcal · P ${n1(f.protein)} · K ${n1(f.carb)} · Y ${n1(f.fat)}</div></div>
      <div class="row" style="flex-wrap:nowrap"><button class="btn primary" data-fav-add="${f.id}">+ Ekle</button>
      <button class="btn icon danger" data-fav-del="${f.id}" aria-label="Sil">🗑</button></div></div></div>`).join("")
      : `<p class="muted">Henüz favori yok. Günlük listedeki bir kaydın ☆ butonuna dokunarak ekleyebilirsin.</p>`;
  }

  const meals = day.meals.map(m => `
    <div class="card">
      <div class="meal-h"><h3>${esc(m.meal)}</h3><span class="muted small">${n0(m.kcal)} kcal · P ${n0(m.protein)} g</span></div>
      ${m.entries.length ? m.entries.map(entryHtml).join("") : `<div class="muted small">Kayıt yok</div>`}
    </div>`).join("");

  view().innerHTML = `
    ${macroBars(day.totals, day.goals)}
    <div class="card">
      <div class="seg">
        <button class="btn ${S.foodMode === "metin" ? "on" : ""}" data-mode="metin">✍️ Gram</button>
        <button class="btn ${S.foodMode === "foto" ? "on" : ""}" data-mode="foto">📷 Foto</button>
        <button class="btn ${S.foodMode === "fav" ? "on" : ""}" data-mode="fav">⭐ Favori</button>
      </div>
      <div class="field"><label>Öğün</label>${mealSelect("meal-sel", S.meal)}</div>
      ${input}
    </div>
    ${meals}
    <div class="card"><div class="row"><b class="grow">Günlük toplam</b>
      <span>${n0(day.totals.kcal)} kcal</span></div>
      <div class="muted small">Protein ${n1(day.totals.protein)} g · Karbonhidrat ${n1(day.totals.carb)} g · Yağ ${n1(day.totals.fat)} g</div></div>`;

  const v = view();
  $("#meal-sel", v).addEventListener("change", e => { S.meal = e.target.value; });
  $$("[data-mode]", v).forEach(b => b.addEventListener("click", () => { S.foodMode = b.dataset.mode; render(); }));
  $$("[data-fav-add]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    await post(`/api/favorites/${b.dataset.favAdd}/add`, { date: S.date, meal: S.meal });
    toast("Eklendi"); render();
  })));
  $$("[data-fav-del]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    if (!confirm("Favori silinsin mi?")) return;
    await del(`/api/favorites/${b.dataset.favDel}`); render();
  })));
  wireEntries(v, day);

  if (S.foodMode === "metin") {
    if (S.review) wireReview(v);
    else $("#parse-btn", v).addEventListener("click", () => guard(async () => {
      const text = $("#food-text", v).value.trim();
      if (!text) return;
      S.lastText = text;
      const btn = $("#parse-btn", v); btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> Hesaplanıyor…`;
      try {
        const r = await post("/api/food/parse", { text });
        S.review = r; render();
      } finally { btn.disabled = false; btn.textContent = "Hesapla"; }
    }));
  }
  if (S.foodMode === "foto" && ai) {
    if (S.photo) wirePhoto(v);
    else $("#photo-btn", v).addEventListener("click", () => guard(() => analyzePhoto(v)));
  }
}

function entryHtml(e) {
  const est = e.source === "foto";
  return `<div class="entry" data-eid="${e.id}">
    <div class="top"><div><span class="name">${esc(e.name)}</span>${e.grams ? ` <span class="muted">${n0(e.grams)} g</span>` : ""}
      ${est ? `<span class="tag est">tahmini</span>` : e.source === "ai" ? `<span class="tag">AI</span>` : ""}</div>
      <b>${n0(e.kcal)}</b></div>
    <div class="mac">P ${n1(e.protein)} g · K ${n1(e.carb)} g · Y ${n1(e.fat)} g</div>
    ${e.note ? `<div class="muted small">${esc(e.note)}</div>` : ""}
    <div class="acts">
      <button class="btn small" data-act="fav">☆ Favori</button>
      <button class="btn small" data-act="edit">✎ Düzenle</button>
      <button class="btn small danger" data-act="del">🗑 Sil</button>
    </div>
    <div class="edit-box"></div>
  </div>`;
}

function wireEntries(v, day) {
  const all = Object.fromEntries(day.meals.flatMap(m => m.entries).map(e => [e.id, e]));
  $$(".entry[data-eid]", v).forEach(el => {
    const e = all[el.dataset.eid];
    el.querySelector('[data-act="del"]').addEventListener("click", () => guard(async () => {
      if (!confirm(`"${e.name}" silinsin mi?`)) return;
      await del(`/api/food/entries/${e.id}`); render();
    }));
    el.querySelector('[data-act="fav"]').addEventListener("click", () => guard(async () => {
      await post("/api/favorites", { name: e.name, grams: e.grams, kcal: e.kcal, protein: e.protein, carb: e.carb, fat: e.fat });
      toast("Favorilere eklendi");
    }));
    el.querySelector('[data-act="edit"]').addEventListener("click", () => {
      const box = el.querySelector(".edit-box");
      if (box.innerHTML) { box.innerHTML = ""; return; }
      box.innerHTML = `<div class="sep"></div>
        <div class="field"><label>Ad</label><input data-f="name" value="${esc(e.name)}"></div>
        <div class="grid2"><div class="field"><label>Gram</label><input data-f="grams" inputmode="decimal" value="${e.grams ?? ""}"></div>
        <div class="field"><label>Öğün</label><select data-f="meal">${S.settings.meals.map(m => `<option ${m === e.meal ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></div></div>
        <div class="grid4 mini">
          <div><label>kcal</label><input data-f="kcal" inputmode="decimal" value="${n1(e.kcal).replace(/\./g, "")}"></div>
          <div><label>Protein</label><input data-f="protein" inputmode="decimal" value="${n1(e.protein)}"></div>
          <div><label>Karb.</label><input data-f="carb" inputmode="decimal" value="${n1(e.carb)}"></div>
          <div><label>Yağ</label><input data-f="fat" inputmode="decimal" value="${n1(e.fat)}"></div></div>
        <button class="btn primary big" data-f="save">Kaydet</button>`;
      const g = k => box.querySelector(`[data-f="${k}"]`);
      // Gram değişince makroları orantılı güncelle
      g("grams").addEventListener("input", () => {
        const ng = num(g("grams").value);
        if (e.grams && ng > 0) {
          const f = ng / e.grams;
          g("kcal").value = Math.round(e.kcal * f);
          ["protein", "carb", "fat"].forEach(k => g(k).value = (Math.round(e[k] * f * 10) / 10).toString().replace(".", ","));
        }
      });
      g("save").addEventListener("click", () => guard(async () => {
        await put(`/api/food/entries/${e.id}`, {
          name: g("name").value.trim() || e.name, meal: g("meal").value, note: e.note,
          grams: g("grams").value ? num(g("grams").value) : null,
          kcal: num(g("kcal").value), protein: num(g("protein").value), carb: num(g("carb").value), fat: num(g("fat").value),
        });
        toast("Güncellendi"); render();
      }));
    });
  });
}

// ---------- metin ayrıştırma önizlemesi
function calcItem(it) {
  const o = it.options[it.selected];
  if (!o || it.grams == null) return it.manual || { kcal: 0, protein: 0, carb: 0, fat: 0 };
  const f = it.grams / 100;
  return { kcal: o.per100.kcal * f, protein: o.per100.protein * f, carb: o.per100.carb * f, fat: o.per100.fat * f };
}

function reviewHtml() {
  const r = S.review;
  const items = r.items.map((it, i) => {
    const m = calcItem(it);
    const noData = !it.options.length;
    return `<div class="review-item ${it.ask || noData ? "ask" : ""}" data-i="${i}">
      <div class="row"><input class="grow" data-f="name" value="${esc(it.name)}">
        <button class="btn icon danger" data-f="rm" aria-label="Kaldır">✕</button></div>
      <div class="muted small" style="margin:4px 0">Yazdığın: “${esc(it.input)}” · ${it.source === "tablo" ? "yerel tablo" : it.source === "ai" ? "Claude tahmini" : "bulunamadı"}</div>
      ${it.assumption ? `<div class="assume">⚠️ ${esc(it.assumption)}</div>` : ""}
      ${noData ? `<div class="assume">Değer bulunamadı — makroları elle gir.</div>` : ""}
      <div class="grid2">
        <div class="field"><label>Gram</label><input data-f="grams" inputmode="decimal" value="${it.grams ?? ""}"></div>
        ${it.options.length > 1 ? `<div class="field"><label>Hali</label><select data-f="state">${it.options.map((o, j) =>
          `<option value="${j}" ${j === it.selected ? "selected" : ""}>${esc(o.state)} (${n0(o.per100.kcal)} kcal/100g)</option>`).join("")}</select></div>` : "<div></div>"}
      </div>
      <div class="grid4 mini">
        <div><label>kcal</label><input data-m="kcal" inputmode="decimal" value="${Math.round(m.kcal)}"></div>
        <div><label>Protein</label><input data-m="protein" inputmode="decimal" value="${n1(m.protein)}"></div>
        <div><label>Karb.</label><input data-m="carb" inputmode="decimal" value="${n1(m.carb)}"></div>
        <div><label>Yağ</label><input data-m="fat" inputmode="decimal" value="${n1(m.fat)}"></div>
      </div></div>`;
  }).join("");
  return `${r.ai_error ? `<p class="warn small">${esc(r.ai_error)}</p>` : ""}
    <h3>Kontrol et ve kaydet</h3>${items}
    <div class="row" style="justify-content:space-between"><b>Toplam</b><b id="rv-total"></b></div>
    <button class="btn primary big" id="rv-save">Kaydet</button>
    <button class="btn big" id="rv-cancel">Vazgeç</button>`;
}

function wireReview(v) {
  const r = S.review;
  const readMacros = (el) => Object.fromEntries(["kcal", "protein", "carb", "fat"].map(k => [k, num(el.querySelector(`[data-m="${k}"]`).value)]));
  const updTotal = () => {
    let t = 0; $$(".review-item", v).forEach(el => t += readMacros(el).kcal);
    $("#rv-total", v).textContent = `${n0(t)} kcal`;
  };
  $$(".review-item", v).forEach(el => {
    const it = r.items[+el.dataset.i];
    const setM = () => {
      const m = calcItem(it);
      el.querySelector('[data-m="kcal"]').value = Math.round(m.kcal);
      ["protein", "carb", "fat"].forEach(k => el.querySelector(`[data-m="${k}"]`).value = n1(m[k]));
      updTotal();
    };
    el.querySelector('[data-f="name"]').addEventListener("input", e => it.name = e.target.value);
    el.querySelector('[data-f="grams"]').addEventListener("input", e => {
      it.grams = e.target.value === "" ? null : num(e.target.value);
      if (it.options.length) setM();
    });
    const st = el.querySelector('[data-f="state"]');
    if (st) st.addEventListener("change", e => { it.selected = +e.target.value; it.ask = false; el.classList.remove("ask"); setM(); });
    $$("[data-m]", el).forEach(inp => inp.addEventListener("input", () => { it.manual = readMacros(el); updTotal(); }));
    el.querySelector('[data-f="rm"]').addEventListener("click", () => { r.items.splice(+el.dataset.i, 1); if (!r.items.length) S.review = null; render(); });
  });
  updTotal();
  $("#rv-cancel", v).addEventListener("click", () => { S.review = null; render(); });
  $("#rv-save", v).addEventListener("click", () => guard(async () => {
    const pending = r.items.filter(it => it.ask);
    if (pending.length && !confirm(`${pending.map(p => p.name).join(", ")} için hal (çiğ/pişmiş) varsayımı onaylanmadı. Bu varsayımla kaydedilsin mi?`)) return;
    const items = $$(".review-item", v).map(el => {
      const it = r.items[+el.dataset.i], m = readMacros(el);
      const st = it.options.length > 1 ? it.options[it.selected].state : "";
      return { name: it.name + (st ? ` (${st})` : ""), grams: it.grams, ...m,
               source: it.source === "ai" ? "ai" : it.source === "tablo" ? "tablo" : "manuel" };
    });
    await post("/api/food/entries", { date: S.date, meal: S.meal, items });
    S.review = null; S.lastText = ""; toast("Kaydedildi"); render();
  }));
}

// ---------- fotoğraf
function resizeImage(file, maxSide = 1568, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const sc = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Görsel okunamadı")); };
    img.src = url;
  });
}

async function analyzePhoto(v, reuse) {
  let image = reuse && reuse.image;
  const note = reuse ? reuse.note : $("#photo-note", v).value;
  if (!image) {
    const f = $("#photo-file", v).files[0];
    if (!f) { toast("Önce fotoğraf seç"); return; }
    image = await resizeImage(f);
  }
  const status = $("#photo-status", v);
  const btn = $("#photo-btn", v) || $("#ph-redo", v);
  if (btn) { btn.disabled = true; }
  if (status) status.innerHTML = `<span class="spinner"></span> Analiz ediliyor (10-40 sn sürebilir)…`;
  try {
    const r = await post("/api/food/photo", { image, note });
    if (!r.is_food) { toast("Fotoğrafta yiyecek bulunamadı"); if (status) status.textContent = ""; return; }
    S.photo = { ...r, image, note };
    render();
  } finally {
    if (btn) btn.disabled = false;
    if (status && !S.photo) status.textContent = "";
  }
}

function photoHtml() {
  const p = S.photo;
  const rg = (r, u) => `${n0(r.min)}–${n0(r.max)}${u}`;
  return `
    <div class="estimate-banner">
      <div class="warn small"><b>TAHMİNİ DEĞER</b> — fotoğraftan porsiyon tahmini, gerçek değer farklı olabilir.</div>
      <div class="big-range">${rg(p.kcal_range, " kcal")}</div>
      <div class="small">Protein ${rg(p.protein_range, " g")} · Karb. ${rg(p.carb_range, " g")} · Yağ ${rg(p.fat_range, " g")}</div>
    </div>
    <img src="${p.image}" alt="" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px;margin-bottom:10px">
    ${p.assumptions.length ? `<h3>Varsayımlar</h3><ul class="small">${p.assumptions.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
    ${p.questions.length ? `<div class="review-item ask"><h3>❓ Netleştirmek için</h3><ul class="small">${p.questions.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
      <div class="field"><label>Cevabın / ek bilgi</label><input id="ph-note" value="${esc(p.note || "")}" placeholder="örn. ızgara, 1 yemek kaşığı yağ"></div>
      <button class="btn" id="ph-redo">Bu bilgiyle tekrar analiz et</button><div id="photo-status" class="muted small"></div></div>` : ""}
    <h3>Kalemler (düzenleyebilirsin)</h3>
    ${p.items.map((it, i) => `<div class="review-item" data-pi="${i}">
      <div class="row"><input class="grow" data-f="name" value="${esc(it.name)}"><button class="btn icon danger" data-f="rm" aria-label="Kaldır">✕</button></div>
      <div class="grid4 mini" style="margin-top:8px">
        <div><label>Gram</label><input data-f="grams" inputmode="decimal" value="${Math.round(it.grams)}"></div>
        <div><label>kcal</label><input data-f="kcal" inputmode="decimal" value="${Math.round(it.kcal)}"></div>
        <div><label>Protein</label><input data-f="protein" inputmode="decimal" value="${n1(it.protein)}"></div>
        <div><label>Karb.</label><input data-f="carb" inputmode="decimal" value="${n1(it.carb)}"></div>
        <div><label>Yağ</label><input data-f="fat" inputmode="decimal" value="${n1(it.fat)}"></div>
      </div></div>`).join("")}
    <div class="row" style="justify-content:space-between"><b>Toplam</b><b id="ph-total"></b></div>
    <button class="btn primary big" id="ph-save">Kaydet</button>
    <button class="btn big" id="ph-cancel">Vazgeç</button>`;
}

function wirePhoto(v) {
  const p = S.photo;
  const upd = () => {
    let t = 0; p.items.forEach(it => t += it.kcal);
    $("#ph-total", v).textContent = `${n0(t)} kcal`;
  };
  $$("[data-pi]", v).forEach(el => {
    const it = p.items[+el.dataset.pi];
    el.querySelector('[data-f="name"]').addEventListener("input", e => it.name = e.target.value);
    const gIn = el.querySelector('[data-f="grams"]');
    gIn.addEventListener("input", () => {
      // gram değişince makroları orantılı ölçekle
      const ng = num(gIn.value);
      if (it.grams > 0 && ng > 0) {
        const f = ng / it.grams;
        ["kcal", "protein", "carb", "fat"].forEach(k => { it[k] *= f; el.querySelector(`[data-f="${k}"]`).value = k === "kcal" ? Math.round(it[k]) : n1(it[k]); });
        it.grams = ng; upd();
      }
    });
    ["kcal", "protein", "carb", "fat"].forEach(k => el.querySelector(`[data-f="${k}"]`).addEventListener("input", e => { it[k] = num(e.target.value); upd(); }));
    el.querySelector('[data-f="rm"]').addEventListener("click", () => { p.items.splice(+el.dataset.pi, 1); render(); });
  });
  upd();
  const redo = $("#ph-redo", v);
  if (redo) redo.addEventListener("click", () => guard(() => analyzePhoto(v, { image: p.image, note: $("#ph-note", v).value })));
  $("#ph-cancel", v).addEventListener("click", () => { S.photo = null; render(); });
  $("#ph-save", v).addEventListener("click", () => guard(async () => {
    const note = `Fotoğraf tahmini, aralık ${n0(p.kcal_range.min)}–${n0(p.kcal_range.max)} kcal`;
    await post("/api/food/entries", { date: S.date, meal: S.meal, items: p.items.map(it => ({
      name: it.name, grams: it.grams, kcal: it.kcal, protein: it.protein, carb: it.carb, fat: it.fat, source: "foto", note })) });
    S.photo = null; toast("Kaydedildi"); render();
  }));
}

// ================================================================ UYKU
async function renderUyku() {
  const d = await api(`/api/sleep?date=${S.date}`);
  const existing = d.entries.find(e => e.wake_date === S.date);
  view().innerHTML = `
  <div class="card">
    <h2>Uyku kaydı</h2>
    <div class="field"><label>Kalkış günü</label><input type="date" id="sl-date" value="${S.date}"></div>
    <div class="grid2">
      <div class="field"><label>Yatış saati</label><input type="time" id="sl-bed" value="${existing ? existing.bed_at.slice(11, 16) : "23:30"}"></div>
      <div class="field"><label>Kalkış saati</label><input type="time" id="sl-wake" value="${existing ? existing.wake_at.slice(11, 16) : "07:30"}"></div>
    </div>
    <div class="row"><span class="grow muted">Süre</span><b id="sl-dur"></b></div>
    <button class="btn primary big" id="sl-save">${existing ? "Güncelle" : "Kaydet"}</button>
  </div>
  <div class="card">
    <div class="row"><h2 class="grow" style="margin:0">Son 7 gün</h2><b>ort. ${d.avg7 != null ? hm(d.avg7) : "–"}</b></div>
    ${barChart(d.last7.map(x => ({ label: shortDay(x.date), value: x.minutes != null ? x.minutes / 60 : null,
        tip: `${fmtDate(x.date)} sabahı: ${x.minutes != null ? hm(x.minutes) : "kayıt yok"}` })), { fmt: v => n1(v) + "s", refLine: d.avg7 != null ? d.avg7 / 60 : null })}
    <div class="muted small">Kesikli çizgi: 7 günlük ortalama</div>
  </div>
  <div class="card"><h3>Kayıtlar</h3>
    ${d.entries.length ? `<table><thead><tr><th>Kalkış</th><th class="num">Yatış</th><th class="num">Kalkış</th><th class="num">Süre</th><th></th></tr></thead><tbody>
      ${d.entries.map(e => `<tr><td>${fmtDate(e.wake_date)}</td><td class="num">${e.bed_at.slice(11, 16)}</td><td class="num">${e.wake_at.slice(11, 16)}</td>
      <td class="num">${hm(e.minutes)}</td><td class="num"><button class="btn small danger" data-sdel="${e.id}">🗑</button></td></tr>`).join("")}</tbody></table>`
      : `<p class="muted">Henüz kayıt yok.</p>`}
  </div>`;
  const v = view();
  const calc = () => {
    const [bh, bm] = $("#sl-bed", v).value.split(":").map(Number), [wh, wm] = $("#sl-wake", v).value.split(":").map(Number);
    if (isNaN(bh) || isNaN(wh)) { $("#sl-dur", v).textContent = "–"; return; }
    let m = (wh * 60 + wm) - (bh * 60 + bm); if (m <= 0) m += 1440;
    $("#sl-dur", v).textContent = hm(m);
  };
  ["#sl-bed", "#sl-wake"].forEach(s => $(s, v).addEventListener("input", calc)); calc();
  $("#sl-save", v).addEventListener("click", () => guard(async () => {
    const r = await post("/api/sleep", { wake_date: $("#sl-date", v).value, bed: $("#sl-bed", v).value, wake: $("#sl-wake", v).value });
    toast(`Kaydedildi: ${hm(r.minutes)}`); render();
  }));
  $$("[data-sdel]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    if (!confirm("Kayıt silinsin mi?")) return;
    await del(`/api/sleep/${b.dataset.sdel}`); render();
  })));
  wireCharts(v);
}

// ================================================================ ANTRENMAN
function diffHtml(dw, dr) {
  if (dw == null) return `<span class="muted">yeni set</span>`;
  const cls = x => x > 0 ? "good" : x < 0 ? "bad" : "muted";
  return `<span class="${cls(dw)}">${signed(dw, " kg", 2)}</span> · <span class="${cls(dr)}">${signed(dr, " tekrar", 0)}</span>`;
}

async function renderAntrenman() {
  const [w, exs] = await Promise.all([api(`/api/workout/${S.date}`), api("/api/exercises")]);
  const days = S.settings.workout_days;
  if (w.day_names.length && !S.dayNameTouched) S.dayName = w.day_names[0];
  if (!S.dayName || !days.includes(S.dayName)) S.dayName = days[0] || "Antrenman";
  const forDay = exs.filter(e => e.days.includes(S.dayName));
  const others = exs.filter(e => !e.days.includes(S.dayName));
  if (!exs.find(e => e.id === S.exId)) S.exId = (forDay[0] || others[0] || {}).id || null;

  const opt = e => `<option value="${e.id}" ${e.id === S.exId ? "selected" : ""}>${esc(e.name)}</option>`;
  const cards = w.exercises.map(x => `
    <div class="card">
      <div class="row"><h3 class="grow" style="margin:0">${esc(x.exercise)}</h3><span class="tag">${esc(x.day_name)}</span></div>
      <div class="muted small" style="margin:4px 0 8px">${x.prev_date ? `Önceki seans: ${fmtDate(x.prev_date)}` : "İlk seans"}</div>
      ${x.sets.map(s => `<div class="set-row">
        <div><div class="set-main">${s.set_no}. ${n1(s.weight)} kg × ${s.reps}</div>
          <div class="diff">${s.prev ? `<span class="muted">önceki ${n1(s.prev.weight)}×${s.prev.reps}:</span> ` : ""}${x.prev_date ? diffHtml(s.d_weight, s.d_reps) : ""}</div></div>
        <div class="row" style="flex-wrap:nowrap">
          <button class="btn icon small" data-sedit="${s.id}" data-w="${s.weight}" data-r="${s.reps}" aria-label="Düzenle">✎</button>
          <button class="btn icon small danger" data-sdel="${s.id}" aria-label="Sil">🗑</button></div>
      </div>`).join("")}
      ${x.prev_date ? `<div class="sep"></div><div class="small">
        En iyi set: <b>${n1(x.best.weight)}×${x.best.reps}</b> (önceki ${n1(x.prev_best.weight)}×${x.prev_best.reps}) → ${diffHtml(x.d_best_weight, x.d_best_reps)}<br>
        Hacim: <b>${n0(x.volume)} kg</b> (önceki ${n0(x.prev_volume)}) → <span class="${x.d_volume > 0 ? "good" : x.d_volume < 0 ? "bad" : "muted"}">${signed(x.d_volume, " kg", 0)}</span></div>` : ""}
    </div>`).join("");

  view().innerHTML = `
  <div class="card">
    <h2>Gün</h2>
    <div class="chips">${days.map(d => `<button class="chip ${d === S.dayName ? "on" : ""}" data-day="${esc(d)}">${esc(d)}</button>`).join("")}</div>
  </div>
  <div class="card">
    <h2>Set ekle</h2>
    ${exs.length ? `
    <div class="field"><label>Hareket</label><select id="ex-sel">
      ${forDay.length ? `<optgroup label="${esc(S.dayName)}">${forDay.map(opt).join("")}</optgroup>` : ""}
      ${others.length ? `<optgroup label="Diğer">${others.map(opt).join("")}</optgroup>` : ""}
    </select></div>
    <div id="prev-info" class="muted small" style="margin-bottom:8px"></div>
    <div class="field"><label>Ağırlık (kg)</label><div class="stepper">
      <button class="btn" data-step="w:-2.5">−</button><input id="set-w" inputmode="decimal" value="0"><button class="btn" data-step="w:2.5">+</button></div></div>
    <div class="field"><label>Tekrar</label><div class="stepper">
      <button class="btn" data-step="r:-1">−</button><input id="set-r" inputmode="numeric" value="8"><button class="btn" data-step="r:1">+</button></div></div>
    <button class="btn primary big" id="set-add">Set ekle</button>`
    : `<p class="muted">Önce aşağıdan hareket listeni oluştur.</p>`}
  </div>
  ${cards || `<div class="card muted">Bu gün için set kaydı yok.</div>`}
  <div class="card">
    <details id="ex-manage" ${exs.length ? "" : "open"}><summary>Hareket listesini düzenle (${exs.length})</summary>
      <div class="field" style="margin-top:8px"><label>Yeni hareket</label>
        <input id="ex-new" placeholder="örn. Bench Press"></div>
      <div class="chips" id="ex-new-days">${days.map(d => `<button class="chip ${d === S.dayName ? "on" : ""}" data-nd="${esc(d)}">${esc(d)}</button>`).join("")}</div>
      <button class="btn primary big" id="ex-add">Hareket ekle</button>
      <div class="sep"></div>
      ${exs.map(e => `<div class="entry" data-xid="${e.id}">
        <div class="row"><input class="grow" data-f="name" value="${esc(e.name)}"></div>
        <div class="chips" style="margin-top:6px">${days.map(d => `<button class="chip ${e.days.includes(d) ? "on" : ""}" data-xd="${esc(d)}">${esc(d)}</button>`).join("")}</div>
        <div class="acts"><button class="btn small" data-f="save">Kaydet</button><button class="btn small danger" data-f="del">Kaldır</button></div>
      </div>`).join("")}
      <p class="muted small">Kaldırılan hareketlerin geçmiş kayıtları silinmez.</p>
    </details>
  </div>`;

  const v = view();
  $$("[data-day]", v).forEach(b => b.addEventListener("click", () => {
    S.dayName = b.dataset.day; S.dayNameTouched = true; localStorage.setItem("dayName", S.dayName); S.exId = null; render();
  }));

  if (exs.length) {
    const sel = $("#ex-sel", v), wIn = $("#set-w", v), rIn = $("#set-r", v);
    const loadPrev = async () => {
      S.exId = +sel.value;
      const cur = w.exercises.find(x => x.exercise_id === S.exId);
      const last = await api(`/api/workout/last/${S.exId}?before=${S.date}`);
      $("#prev-info", v).innerHTML = last.date
        ? `Önceki (${fmtDate(last.date)}): ${last.sets.map(s => `${n1(s.weight)}×${s.reps}`).join(", ")}` : "Bu hareket için önceki kayıt yok.";
      // ön doldurma: bugünkü son set, yoksa önceki seansın aynı numaralı seti
      const nextNo = cur ? cur.sets.length + 1 : 1;
      const ref = last.sets[nextNo - 1] || (cur && cur.sets[cur.sets.length - 1]) || last.sets[last.sets.length - 1];
      if (ref) { wIn.value = String(ref.weight).replace(".", ","); rIn.value = ref.reps; }
    };
    sel.addEventListener("change", () => guard(loadPrev));
    guard(loadPrev);
    $$("[data-step]", v).forEach(b => b.addEventListener("click", () => {
      const [k, d] = b.dataset.step.split(":");
      const inp = k === "w" ? wIn : rIn;
      const nv = Math.max(0, num(inp.value) + Number(d));
      inp.value = String(Math.round(nv * 100) / 100).replace(".", ",");
    }));
    $("#set-add", v).addEventListener("click", () => guard(async () => {
      await post("/api/workout/sets", { date: S.date, day_name: S.dayName, exercise_id: +sel.value,
        weight: num(wIn.value), reps: Math.round(num(rIn.value)) });
      toast("Set eklendi"); render();
    }));
  }
  $$("[data-sdel]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    if (!confirm("Set silinsin mi?")) return;
    await del(`/api/workout/sets/${b.dataset.sdel}`); render();
  })));
  $$("[data-sedit]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    const wv = prompt("Ağırlık (kg)", String(b.dataset.w).replace(".", ","));
    if (wv === null) return;
    const rv = prompt("Tekrar", b.dataset.r);
    if (rv === null) return;
    await put(`/api/workout/sets/${b.dataset.sedit}`, { weight: num(wv), reps: Math.round(num(rv)) });
    render();
  })));

  // hareket yönetimi
  $$("[data-nd]", v).forEach(b => b.addEventListener("click", () => b.classList.toggle("on")));
  $("#ex-add", v).addEventListener("click", () => guard(async () => {
    const name = $("#ex-new", v).value.trim();
    if (!name) return;
    const dsel = $$("[data-nd].on", v).map(b => b.dataset.nd);
    await post("/api/exercises", { name, days: dsel });
    toast("Hareket eklendi"); S.exId = null; await renderAntrenman(); $("#ex-manage").open = true;
  }));
  $$("[data-xid]", v).forEach(el => {
    $$("[data-xd]", el).forEach(b => b.addEventListener("click", () => b.classList.toggle("on")));
    el.querySelector('[data-f="save"]').addEventListener("click", () => guard(async () => {
      await put(`/api/exercises/${el.dataset.xid}`, { name: el.querySelector('[data-f="name"]').value,
        days: $$("[data-xd].on", el).map(b => b.dataset.xd) });
      toast("Kaydedildi"); await renderAntrenman(); $("#ex-manage").open = true;
    }));
    el.querySelector('[data-f="del"]').addEventListener("click", () => guard(async () => {
      if (!confirm("Hareket listeden kaldırılsın mı? (Geçmiş kayıtlar kalır)")) return;
      await del(`/api/exercises/${el.dataset.xid}`); await renderAntrenman(); $("#ex-manage").open = true;
    }));
  });
}

// ================================================================ GÜNLÜK (kilo, supplement, uyarıcı)
async function renderGunluk() {
  const [wt, supp, stim] = await Promise.all([
    api(`/api/weight?date=${S.date}`), api(`/api/supplements/${S.date}`), api(`/api/stimulants/${S.date}`)]);
  const todayW = wt.entries.find(e => e.date === S.date);
  const last30 = [];
  const byDate = Object.fromEntries(wt.entries.map(e => [e.date, e.kg]));
  for (let i = 29; i >= 0; i--) { const d = addDays(S.date, -i); last30.push({ date: d, kg: byDate[d] ?? null }); }
  const emoji = { kahve: "☕", enerji: "⚡", nikotin: "🚬" };
  const isToday = S.date === todayStr();

  view().innerHTML = `
  <div class="card">
    <h2>⚖️ Kilo <span class="muted small">(isteğe bağlı)</span></h2>
    <div class="row"><input class="grow" id="kg" inputmode="decimal" placeholder="kg" value="${todayW ? String(todayW.kg).replace(".", ",") : ""}">
      <button class="btn primary" id="kg-save">Kaydet</button>
      ${todayW ? `<button class="btn icon danger" id="kg-del" aria-label="Sil">🗑</button>` : ""}</div>
    <div class="grid2" style="margin-top:10px">
      <div class="stat"><div class="v">${wt.avg7 != null ? n1(wt.avg7) : "–"}</div><div class="k">7 gün ort. (${wt.n7} kayıt)</div></div>
      <div class="stat"><div class="v">${wt.weekly_change != null ? signed(wt.weekly_change, "", 2) : "–"}</div><div class="k">haftalık değişim (kg)</div></div>
    </div>
    ${lineChart(last30.map(x => ({ label: fmtDate(x.date, false), value: x.kg, tip: `${fmtDate(x.date)}: ${x.kg != null ? n1(x.kg) + " kg" : "kayıt yok"}` })), { fmt: v => n1(v) })}
  </div>

  <div class="card">
    <h2>💊 Supplement</h2>
    <div class="toggle-list">${supp.map(s => `<button class="toggle ${s.taken ? "on" : ""}" data-supp="${esc(s.name)}">${s.taken ? "✅" : "⬜"} ${esc(s.name)}</button>`).join("")}</div>
  </div>

  <div class="card">
    <h2>☕ Kahve · Enerji · Nikotin</h2>
    <div class="field"><label>Saat ${isToday ? "(boş = şimdi)" : ""}</label><input type="time" id="stim-time" value="${isToday ? "" : "12:00"}"></div>
    <div class="stim-btns">
      <button class="btn" data-stim="kahve"><span class="e">☕</span>Kahve +</button>
      <button class="btn" data-stim="enerji"><span class="e">⚡</span>Enerji +</button>
      <button class="btn" data-stim="nikotin"><span class="e">🚬</span>Nikotin +</button>
    </div>
    <div class="row" style="margin-top:12px"><span class="grow muted">Bugün</span>
      <b>☕ ${stim.filter(x => x.kind === "kahve").length} · ⚡ ${stim.filter(x => x.kind === "enerji").length} · 🚬 ${stim.filter(x => x.kind === "nikotin").length}</b></div>
    ${stim.map(x => `<div class="set-row"><span>${emoji[x.kind]} ${esc(x.time)} <span class="muted">${esc(x.kind)}</span></span>
      <button class="btn icon small danger" data-stdel="${x.id}" aria-label="Sil">🗑</button></div>`).join("")}
  </div>`;

  const v = view();
  $("#kg-save", v).addEventListener("click", () => guard(async () => {
    const kg = num($("#kg", v).value);
    if (!kg) { toast("Kilo gir"); return; }
    await put(`/api/weight/${S.date}`, { kg }); toast("Kaydedildi"); render();
  }));
  const kd = $("#kg-del", v);
  if (kd) kd.addEventListener("click", () => guard(async () => { await del(`/api/weight/${S.date}`); render(); }));
  $$("[data-supp]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    await post("/api/supplements/toggle", { date: S.date, name: b.dataset.supp }); render();
  })));
  $$("[data-stim]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    const t = $("#stim-time", v).value || (isToday ? nowHM() : "12:00");
    await post("/api/stimulants", { date: S.date, kind: b.dataset.stim, time: t });
    toast(`${emoji[b.dataset.stim]} ${t} eklendi`); render();
  })));
  $$("[data-stdel]", v).forEach(b => b.addEventListener("click", () => guard(async () => {
    await del(`/api/stimulants/${b.dataset.stdel}`); render();
  })));
  wireCharts(v);
}

// ================================================================ AYARLAR
async function renderAyarlar() {
  const s = S.settings = await api("/api/settings");
  view().innerHTML = `
  <div class="card">
    <h2>Günlük hedefler</h2>
    <div class="grid2">
      <div class="field"><label>Kalori (kcal)</label><input id="g-kcal" inputmode="numeric" value="${s.kcal_goal}"></div>
      <div class="field"><label>Protein (g)</label><input id="g-p" inputmode="numeric" value="${s.protein_goal}"></div>
      <div class="field"><label>Karbonhidrat (g)</label><input id="g-c" inputmode="numeric" value="${s.carb_goal}"></div>
      <div class="field"><label>Yağ (g)</label><input id="g-f" inputmode="numeric" value="${s.fat_goal}"></div>
    </div>
  </div>
  <div class="card">
    <h2>Listeler</h2>
    <div class="field"><label>Antrenman gün adları (virgülle)</label><input id="s-days" value="${esc(s.workout_days.join(", "))}"></div>
    <div class="field"><label>Supplementler (virgülle)</label><input id="s-supp" value="${esc(s.supplements.join(", "))}"></div>
    <button class="btn primary big" id="s-save">Kaydet</button>
  </div>
  <div class="card">
    <h2>Durum</h2>
    <p>Claude API: ${s.ai_available ? `<b class="good">tanımlı</b>` : `<b class="warn">tanımlı değil</b> — .env içine ANTHROPIC_API_KEY ekleyip sunucuyu yeniden başlat`}</p>
    <p class="muted small">Tüm veriler bu bilgisayardaki data/takip.db dosyasında durur. Dışarıya yalnızca yemek analizi için Anthropic API çağrısı yapılır.</p>
    <button class="btn big" id="logout">Çıkış yap</button>
  </div>`;
  const v = view();
  $("#s-save", v).addEventListener("click", () => guard(async () => {
    const split = x => x.split(",").map(t => t.trim()).filter(Boolean);
    S.settings = { ...await put("/api/settings", {
      kcal_goal: num($("#g-kcal", v).value), protein_goal: num($("#g-p", v).value),
      carb_goal: num($("#g-c", v).value), fat_goal: num($("#g-f", v).value),
      workout_days: split($("#s-days", v).value), supplements: split($("#s-supp", v).value),
    }) };
    toast("Ayarlar kaydedildi"); render();
  }));
  $("#logout", v).addEventListener("click", () => guard(async () => { await post("/api/logout"); showLogin(); }));
}

// ================================================================ başlat
start().catch(() => showLogin());
