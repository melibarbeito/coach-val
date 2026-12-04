/* ============================================================
   COACH VAL
   1. Almacén (localStorage del móvil)   2. Navegación y botón +
   3. Alimentación: anillos, añadir comida (texto/voz + IA), registro, Ideas
   4. Bienestar   5. Entreno   6. Marcas   7. Ajustes
   ============================================================ */
const $ = id => document.getElementById(id);
const KEY = "coachval-v1";
const DIAS = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const MESES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const MACROS = [
  { k:"kcal", name:"Kcal", unit:"" , color:"var(--c-kcal)" },
  { k:"p",    name:"Prot", unit:"g", color:"var(--c-p)" },
  { k:"hc",   name:"Carbs",unit:"g", color:"var(--c-hc)" },
  { k:"g",    name:"Grasa",unit:"g", color:"var(--c-g)" },
];
const TIPOS = ["Desayuno","Media mañana","Comida","Merienda","Cena","Pre-entreno","Post-entreno","Batido","Snack"];

// ---------- 1. ALMACÉN ----------
let data = { days:{}, entrenos:[], marcas:[], plan:{} };
function load(){
  try { const d = JSON.parse(localStorage.getItem(KEY) || "{}");
    data = { days:d.days||{}, entrenos:d.entrenos||[], marcas:d.marcas||[], plan:d.plan||{} };
  } catch(e){}
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(data)); } catch(e){ alert("No se pudo guardar en este dispositivo."); } }
const getPin = () => { try { return localStorage.getItem("coachval-pin") || ""; } catch(e){ return ""; } };
const setPin = v => { try { localStorage.setItem("coachval-pin", v); } catch(e){} };

// ---------- utilidades ----------
const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const fromIso = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const hoyIso = () => iso(new Date());
const fechaCorta = f => { const [,m,d] = f.split("-"); return `${+d} ${MESES[m-1]}`; };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function toast(id, txt, err){ const t = $(id); t.textContent = txt; t.classList.toggle("err", !!err); clearTimeout(t._t); t._t = setTimeout(() => t.textContent = "", 4000); }
function segGroup(id, onChange){
  const g = $(id);
  g.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
    g.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); onChange && onChange(b.dataset.v); });
  return {
    get: () => g.querySelector('[aria-pressed="true"]')?.dataset.v,
    set: v => g.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === v))
  };
}

// ---------- 2. NAVEGACIÓN ----------
const TITLES = { comida:"Alimentación", bienestar:"Bienestar", entreno:"Entreno", marcas:"Marcas" };
let screen = "comida";
function go(s){
  screen = s;
  document.querySelectorAll(".screen").forEach(x => x.hidden = x.id !== "s-"+s);
  document.querySelectorAll(".tabbar [data-screen]").forEach(b => b.dataset.screen === s ? b.setAttribute("aria-current","page") : b.removeAttribute("aria-current"));
  $("screenTitle").textContent = TITLES[s];
  $("daynav").hidden = s === "marcas";
  renderScreen();
  window.scrollTo(0, 0);
  try { sessionStorage.setItem("cv-screen", s); } catch(e){}
}
function renderScreen(){
  $("dayLabel").textContent = dayTitle(curDay);
  if (screen === "comida") renderComida();
  if (screen === "bienestar") renderBienestar();
  if (screen === "entreno") renderEntreno();
  if (screen === "marcas") renderMarcas();
}
document.querySelectorAll(".tabbar [data-screen]").forEach(b => b.addEventListener("click", () => { closeQuick(); go(b.dataset.screen); }));

// Botón + central
const quick = $("quick"), plus = $("plusBtn");
function closeQuick(){ quick.hidden = true; plus.setAttribute("aria-expanded", "false"); }
plus.addEventListener("click", () => { const open = quick.hidden; quick.hidden = !open; plus.setAttribute("aria-expanded", String(open)); });
quick.addEventListener("click", e => {
  const b = e.target.closest("[data-go]");
  closeQuick();
  if (!b) return;
  curDay = hoyIso();
  go(b.dataset.go);
  if (b.dataset.go === "comida") setTimeout(() => { $("addCard").scrollIntoView({ block:"start" }); $("mealText").focus(); }, 50);
  if (b.dataset.go === "entreno") setTimeout(() => $("tType").focus(), 50);
});

// Día seleccionado (compartido por Alimentación, Bienestar y Entreno)
let curDay = hoyIso();
const rec = () => (data.days[curDay] ||= { meals:[], well:{}, totals:{}, open: curDay >= hoyIso() });
const peek = () => data.days[curDay] || { meals:[], well:{}, totals:{}, open: curDay >= hoyIso() };
function dayTitle(isoStr){
  const d = fromIso(isoStr);
  const rel = isoStr === hoyIso() ? "Hoy · " : isoStr === iso(addDays(new Date(), -1)) ? "Ayer · " : "";
  return rel + DIAS[(d.getDay()+6)%7].slice(0,3) + " " + d.getDate() + " " + MESES[d.getMonth()];
}
$("dayPrev").addEventListener("click", () => { curDay = iso(addDays(fromIso(curDay), -1)); renderScreen(); });
$("dayNext").addEventListener("click", () => { curDay = iso(addDays(fromIso(curDay), 1)); renderScreen(); });
$("dayLabel").addEventListener("click", () => { curDay = hoyIso(); renderScreen(); });

function commit(){
  const r = rec();
  if (!r.target?.kcal && currentPlan().kcal) r.target = { ...currentPlan() };
  save();
}
// Objetivo del día: el guardado en ese día; si no, el plan de Ajustes; si tampoco, el del último día que lo tenga.
function lastTarget(){
  const k = Object.keys(data.days).filter(d => data.days[d].target?.kcal).sort().pop();
  return k ? data.days[k].target : {};
}
const currentPlan = () => data.plan?.kcal ? data.plan : lastTarget();
const targetFor = r => (r && r.target && r.target.kcal) ? r.target : currentPlan();

// ---------- VOZ ----------
// En iPhone, dentro de la app instalada en la pantalla de inicio, Apple no deja usar el reconocimiento
// de voz del navegador: ahí vamos directos al dictado del teclado, que sí funciona siempre.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
const voiceOK = SR && !(isIOS && standalone);
const KEYBOARD_TIP = "Toca el micrófono 🎙 de tu teclado (abajo, junto a la barra espaciadora) y habla. Cuando acabes, pulsa el botón de añadir.";

function setupMic(btnId, areaId){
  const btn = $(btnId), area = $(areaId);
  const hint = el("p", "hint mic-hint"); hint.hidden = true;
  btn.closest(".voicebox").after(hint);
  const showTip = txt => { hint.textContent = txt; hint.hidden = false; area.focus(); };
  let rec = null;
  btn.addEventListener("click", () => {
    if (!voiceOK){ showTip(KEYBOARD_TIP); return; }
    if (rec){ rec.stop(); return; }
    hint.hidden = true;
    let heard = false, failed = false;
    rec = new SR(); rec.lang = "es-ES"; rec.interimResults = true; rec.continuous = false;
    const base = area.value ? area.value.trim() + " " : "";
    rec.onresult = e => { heard = true; area.value = base + Array.from(e.results).map(r => r[0].transcript).join(""); };
    rec.onerror = e => {
      failed = true;
      showTip(e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "El móvil no ha dado permiso al micrófono para la app. " + KEYBOARD_TIP
        : e.error === "no-speech" ? "No te he oído. Pulsa el micrófono rosa y habla justo después." : KEYBOARD_TIP);
    };
    rec.onend = () => {
      btn.classList.remove("on"); rec = null;
      if (!heard && !failed) showTip("No te he oído. " + KEYBOARD_TIP);
      else if (heard) { hint.textContent = "Revisa el texto y pulsa el botón de añadir."; hint.hidden = false; }
    };
    btn.classList.add("on");
    try { rec.start(); } catch(e){ btn.classList.remove("on"); rec = null; showTip(KEYBOARD_TIP); }
  });
}
setupMic("mealMic", "mealText");
setupMic("ideaMic", "ideaText");

// ---------- IA (funciones de Vercel) ----------
async function api(path, body){
  const pin = getPin();
  if (!pin) throw new Error("Pon tu PIN en Ajustes (rueda de arriba) para usar la IA.");
  let r;
  try { r = await fetch(path, { method:"POST", headers:{ "Content-Type":"application/json", "x-pin": pin }, body: JSON.stringify(body) }); }
  catch(e){ throw new Error("Sin conexión. Inténtalo cuando tengas internet."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "La IA no respondió. Inténtalo de nuevo.");
  return j;
}

// ---------- 3. ALIMENTACIÓN ----------
function defaultTipo(){
  const h = new Date().getHours();
  return h < 11 ? "Desayuno" : h < 13 ? "Media mañana" : h < 16 ? "Comida" : h < 20 ? "Merienda" : "Cena";
}
$("mealType").innerHTML = TIPOS.map(t => `<button type="button" data-v="${t}" aria-pressed="false">${t}</button>`).join("");
const tipoSeg = segGroup("mealType");
tipoSeg.set(defaultTipo());

function renderRings(){
  const r = peek(), t = r.totals || {}, g = targetFor(r) || {};
  const C = 2*Math.PI*40;
  $("rings").innerHTML = MACROS.map(m => {
    const val = Math.round(+t[m.k] || 0), tgt = +g[m.k] || 0;
    const frac = tgt ? val/tgt : 0;
    const main = Math.min(frac, 1), over = Math.max(0, Math.min(frac - 1, 1));
    const pct = tgt ? Math.round(frac*100) + "%" : "—";
    return `<div class="ring">
      <div class="ring-name">${m.name}</div>
      <div class="ring-wrap">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle class="track" cx="50" cy="50" r="40"/>
          <circle class="val" cx="50" cy="50" r="40" stroke="${m.color}" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-main)}"/>
          ${over ? `<circle class="over" cx="50" cy="50" r="40" stroke="var(--high)" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-over)}"/>` : ""}
        </svg>
        <div class="ring-pct">${pct}</div>
      </div>
      <div class="ring-num"><b style="color:${m.color}">${val}</b><span>/${tgt || "?"}${m.unit}</span></div>
    </div>`;
  }).join("");
  $("noPlan").hidden = !!g.kcal;
  $("rings").setAttribute("aria-label", MACROS.map(m => `${m.name}: ${Math.round(+t[m.k]||0)} de ${g[m.k]||"?"}`).join(", "));
}

function macroLine(m){
  if (m.kcal == null) return "";
  return `<div class="meal-m"><i class="k">${m.kcal} kcal</i><i class="p">P ${m.p}</i><i class="hc">C ${m.hc}</i><i class="g">G ${m.g}</i></div>`;
}
function renderMeals(){
  const r = peek(), ul = $("meals");
  const meals = r.meals || [];
  ul.innerHTML = meals.map((m, i) => `<li class="meal${m.off?" off":""}${m.kcal==null?" pending":""}">
      <div style="min-width:0"><span class="meal-k">${esc(m.k)}</span><span class="meal-v">${esc(m.v)}</span>
        ${m.kcal != null ? macroLine(m) : (m.legacy ? "" : `<div class="meal-m">Sin macros · <button class="link" type="button" data-calc="${i}">Calcular</button></div>`)}
      </div>
      <button class="x" type="button" data-del="${i}" aria-label="Quitar ${esc(m.k)}">×</button></li>`).join("")
    + (r.offPlan && !meals.some(m => m.off) ? `<li class="meal off"><div><span class="meal-k">Nota</span><span class="meal-v">${esc(r.offPlan)}</span></div></li>` : "");
  if (!meals.length && !r.offPlan) ul.innerHTML = `<li class="empty-meals">Aún no has apuntado nada hoy.</li>`;
  $("mealCount").textContent = meals.length ? meals.length + (meals.length === 1 ? " comida" : " comidas") : "";
  const pend = meals.filter(m => m.kcal == null && !m.legacy).length;
  if (pend > 1) ul.insertAdjacentHTML("afterbegin", `<li class="pend-all">${pend} comidas sin macros · <button class="link" type="button" data-calc="all">Calcular todas</button></li>`);
}
function renderComida(){
  const r = peek();
  renderRings(); renderMeals();
  MACROS.forEach(m => $("t-"+m.k).value = r.totals?.[m.k] ?? "");
  $("dayClosed").checked = !r.open;
}

// El total del día = "base" + suma de las comidas con macros calculados.
// La base guarda lo que no sale de esas comidas: los totales importados del registro antiguo
// y lo que ajustes a mano. Así el total se recalcula siempre y nunca se descuadra.
const mealSum = (r, k) => (r.meals || []).reduce((a, m) => a + (m.kcal != null ? (+m[k] || 0) : 0), 0);
function recalc(r){
  r.base ||= {}; r.totals = {};
  MACROS.forEach(({k}) => {
    const has = r.base[k] != null || (r.meals || []).some(m => m.kcal != null);
    if (has) r.totals[k] = Math.max(0, Math.round((+r.base[k] || 0) + mealSum(r, k)));
  });
}
const addMacros = r => recalc(r);
async function calcular(meal){
  const res = await api("/api/analizar", { texto: meal.v, tipo: meal.k });
  Object.assign(meal, { kcal: res.kcal, p: res.p, hc: res.hc, g: res.g, items: res.items });
  return res;
}

$("mealAdd").addEventListener("click", async () => {
  const v = $("mealText").value.trim();
  if (!v){ $("mealText").focus(); return; }
  const btn = $("mealAdd"); btn.disabled = true; btn.textContent = "Calculando…";
  const day = curDay;
  const meal = { id: uid(), k: tipoSeg.get() || defaultTipo(), v, off: $("mealOff").checked || undefined };
  let msg = "", err = false;
  try {
    const res = await calcular(meal);
    msg = `Añadido: ${res.kcal} kcal · P ${res.p} · C ${res.hc} · G ${res.g}` + (res.nota ? ` — ${res.nota}` : "");
  } catch(e){ msg = "Guardado sin macros. " + e.message; err = true; }
  const r = (data.days[day] ||= { meals:[], well:{}, totals:{}, open: day >= hoyIso() });
  (r.meals ||= []).push(meal);
  recalc(r);
  if (meal.off) r.offPlan = [r.offPlan, v].filter(Boolean).join(" · ");
  curDay = day; commit();
  $("mealText").value = ""; $("mealOff").checked = false;
  btn.disabled = false; btn.textContent = "Añadir y calcular";
  renderComida(); toast("toastMeal", msg, err);
});

$("meals").addEventListener("click", async e => {
  const del = e.target.closest("[data-del]"), calc = e.target.closest("[data-calc]");
  const r = rec();
  if (del){
    const i = +del.dataset.del, m = r.meals[i];
    if (!del.dataset.confirm){ del.dataset.confirm = "1"; del.textContent = "¿Quitar?"; del.style.fontSize = ".8rem"; setTimeout(() => renderMeals(), 2500); return; }
    r.meals.splice(i, 1);
    recalc(r);
    if (m.off && r.offPlan) r.offPlan = r.offPlan.split(" · ").filter(x => x !== m.v).join(" · ") || undefined;
    commit(); renderComida();
  }
  if (calc){
    const idx = calc.dataset.calc === "all" ? r.meals.map((m, i) => i).filter(i => r.meals[i].kcal == null && !r.meals[i].legacy) : [+calc.dataset.calc];
    calc.textContent = "Calculando…"; calc.disabled = true;
    let fallo = null;
    for (const i of idx){ try { await calcular(r.meals[i]); } catch(err){ fallo = err; break; } }
    recalc(r); commit(); renderComida();
    if (fallo) toast("toastMeal", fallo.message, true);
  }
});
MACROS.forEach(({k}) => $("t-"+k).addEventListener("change", e => {
  const r = rec(); r.base ||= {}; const v = e.target.value;
  if (v === "") delete r.base[k]; else r.base[k] = +v - mealSum(r, k);   // el total pasa a ser exactamente lo que escribes
  recalc(r); commit(); renderComida();
}));
$("dayClosed").addEventListener("change", e => { rec().open = !e.target.checked; commit(); });

// Ideas
async function ask(q){
  q = (q || "").trim(); if (!q) { $("ideaText").focus(); return; }
  const out = $("ideaOut"), btn = $("ideaAsk");
  const r = peek(), day = curDay;
  out.innerHTML = `<div class="thinking">Pensando…</div>`; btn.disabled = true;
  try {
    const res = await api("/api/ideas", { pregunta: q, plan: targetFor(r), consumido: r.totals || {}, comidas: (r.meals || []).map(m => ({ k:m.k, v:m.v })) });
    out.innerHTML = `<div class="answer"><p>${esc(res.respuesta)}</p></div>` + (res.ideas || []).map((it, i) => `
      <div class="idea"><b>${esc(it.titulo)}</b><p>${esc(it.descripcion)}</p>
        <div class="meal-m"><i class="k">${Math.round(it.kcal)} kcal</i><i class="p">P ${Math.round(it.p)}</i><i class="hc">C ${Math.round(it.hc)}</i><i class="g">G ${Math.round(it.g)}</i></div>
        <button class="link" type="button" data-idea="${i}">+ Apuntar como comida</button></div>`).join("");
    out._ideas = res.ideas || []; out._day = day;
    $("ideaText").value = "";
  } catch(e){ out.innerHTML = `<p class="toast err">${esc(e.message)}</p>`; }
  btn.disabled = false;
}
$("ideaAsk").addEventListener("click", () => ask($("ideaText").value));
$("ideaChips").addEventListener("click", e => { const c = e.target.closest(".chip"); if (c) ask(c.textContent); });
$("ideaOut").addEventListener("click", e => {
  const b = e.target.closest("[data-idea]"); if (!b) return;
  const it = $("ideaOut")._ideas[+b.dataset.idea]; curDay = $("ideaOut")._day;
  const meal = { id: uid(), k: tipoSeg.get() || defaultTipo(), v: `${it.titulo}: ${it.descripcion}`,
    kcal: Math.round(it.kcal), p: Math.round(it.p), hc: Math.round(it.hc), g: Math.round(it.g) };
  const r = rec(); (r.meals ||= []).push(meal); addMacros(r, meal, 1); commit();
  b.textContent = "✓ Apuntada"; b.disabled = true; renderRings(); renderMeals();
});

// ---------- 4. BIENESTAR ----------
const cabezaSeg = segGroup("hCabeza", v => { (rec().well ||= {}).cabeza = v; commit(); renderWeek(); });
const agujetasSeg = segGroup("hAgujetas", v => { (rec().well ||= {}).agujetas = v; commit(); });
function periodDay(isoStr){
  let n = 1, d = fromIso(isoStr);
  for (;;){ d = addDays(d, -1); const r = data.days[iso(d)]; if (r && r.period) n++; else break; }
  return n;
}
function renderBienestar(){
  const r = peek(), w = r.well || {};
  document.querySelectorAll("#hWell .chip").forEach(c => c.setAttribute("aria-pressed", !!w[c.dataset.k]));
  $("hPeriod").setAttribute("aria-pressed", !!r.period);
  $("periodHint").textContent = r.period ? `Día ${periodDay(curDay)} de regla` : "";
  cabezaSeg.set(w.cabeza || ""); agujetasSeg.set(w.agujetas || "");
  $("hMedicacion").value = w.medicacion || "";
  $("hNote").value = r.note || "";
  renderWeek();
}
$("hWell").addEventListener("click", e => {
  const c = e.target.closest(".chip"); if (!c) return;
  const on = c.getAttribute("aria-pressed") !== "true"; c.setAttribute("aria-pressed", on);
  (rec().well ||= {})[c.dataset.k] = on || undefined; commit(); renderWeek();
});
$("hPeriod").addEventListener("click", () => { const r = rec(); r.period = !r.period || undefined; commit(); renderBienestar(); });
$("hMedicacion").addEventListener("input", e => { (rec().well ||= {}).medicacion = e.target.value.trim(); commit(); });
$("hNote").addEventListener("input", e => { rec().note = e.target.value.trim(); commit(); });

function statusKcal(r){
  const t = r.totals?.kcal, g = targetFor(r)?.kcal;
  if (!t || !g || r.open) return null;
  const x = t/g; return x < 0.9 ? "low" : x > 1.1 ? "high" : "ok";
}
function renderWeek(){
  const start = mondayOf(fromIso(curDay)), end = addDays(start, 6);
  $("weekLabel").textContent = `${start.getDate()} ${MESES[start.getMonth()]} – ${end.getDate()} ${MESES[end.getMonth()]}`;
  let train = 0, pres = 0, ok = 0, off = 0;
  $("weekStrip").innerHTML = Array.from({ length:7 }, (_, i) => {
    const d = addDays(start, i), k = iso(d), r = data.days[k];
    const dots = [];
    if (r){
      if (trained(r)){ train++; dots.push("var(--accent)"); }
      if (r.well?.presoterapia){ pres++; dots.push("var(--well)"); }
      if (statusKcal(r) === "ok") ok++;
      if (r.offPlan){ off++; dots.push("var(--off-ink)"); }
    }
    return `<button type="button" class="wd${k===curDay?" sel":""}${r?.period?" period":""}" data-day="${k}">
      <small>${DIAS[i].slice(0,1)}</small><b>${d.getDate()}</b><span class="dots">${dots.map(c => `<i style="background:${c}"></i>`).join("")}</span></button>`;
  }).join("") + `<div class="legend" style="grid-column:1/-1"><span><i style="background:var(--accent)"></i>Entreno</span><span><i style="background:var(--well)"></i>Presoterapia</span><span><i style="background:var(--off-ink)"></i>Fuera de plan</span><span><i style="background:var(--period)"></i>Regla</span></div>`;
  const pill = (n, t) => `<span class="pill"><b>${n}</b>${t}</span>`;
  $("weekPills").innerHTML = pill(train+"/5", "entrenos") + pill(pres+"/3", "presoterapia") + pill(ok, "días kcal OK") + pill(off, "fuera de plan");
}
$("weekStrip").addEventListener("click", e => { const b = e.target.closest("[data-day]"); if (b){ curDay = b.dataset.day; renderScreen(); } });

// ---------- 5. ENTRENO ----------
// Tipo de entreno: se deduce del texto guardado (también del registro antiguo, p. ej. "Spinning 45 min").
const TIPOS_ENT = ["Spinning","CrossFit","Fuerza"];
function trainType(r){
  if (!r) return "";
  if (r.type) return r.type;
  const t = (r.training || "").trim();
  if (r.kind === "rest" || /^descanso$/i.test(t)) return "Descanso";
  if (!t || /^sin anotar$/i.test(t)) return "";
  return TIPOS_ENT.find(x => new RegExp(x, "i").test(t)) || "Otro";
}
// Cuenta como entreno: cualquier tipo salvo Descanso o sin elegir.
const trained = r => { const t = trainType(r); return !!t && t !== "Descanso"; };
// Texto de notas: lo que no es el tipo (resto del título antiguo + detalle).
function trainNotes(r){
  if (!r) return "";
  if (r.type) return r.trainingDetail || "";
  const t = (r.training || "").trim(), type = trainType(r);
  let rest = t;
  if (type === "Descanso" || /^sin anotar$/i.test(t)) rest = "";
  else if (type !== "Otro") rest = t.replace(new RegExp(type, "i"), "").trim();
  return [rest, r.trainingDetail].filter(Boolean).join(" · ");
}
const TYPE_COLOR = { Spinning:"var(--c-hc)", CrossFit:"var(--accent)", Fuerza:"var(--accent2)", Otro:"var(--well)", Descanso:"var(--muted)" };

function renderEntreno(){
  const r = data.days[curDay];
  $("tType").value = trainType(r);
  $("tNotes").value = trainNotes(r);
  renderGoal(); renderHistorial();
}
function saveTraining(){
  const r = rec(), type = $("tType").value, notes = $("tNotes").value.trim();
  r.type = type || undefined;
  r.training = type === "Otro" ? (notes.split(" · ")[0] || "Otro") : (type || undefined);
  r.trainingDetail = notes || undefined;
  r.kind = type === "Descanso" ? "rest" : type ? (r.kind === "comp" ? "comp" : "train") : undefined;
  commit(); renderGoal(); renderHistorial();
  $("tSaved").textContent = "Guardado ✓"; clearTimeout(saveTraining._t); saveTraining._t = setTimeout(() => $("tSaved").textContent = "", 1500);
}
$("tType").addEventListener("change", saveTraining);
$("tNotes").addEventListener("input", saveTraining);

function renderGoal(){
  const start = mondayOf(fromIso(curDay)), end = addDays(start, 6);
  const days = Array.from({ length:7 }, (_, i) => { const d = addDays(start, i), k = iso(d); return { d, k, r: data.days[k] }; });
  const n = days.filter(x => trained(x.r)).length;
  $("goalNum").textContent = n;
  const left = 5 - n, remainingDays = days.filter(x => x.k > hoyIso()).length + (days.some(x => x.k === hoyIso() && !trained(x.r)) ? 1 : 0);
  $("goalHint").textContent = `${start.getDate()} ${MESES[start.getMonth()]} – ${end.getDate()} ${MESES[end.getMonth()]} · ` +
    (n >= 5 ? "¡Objetivo cumplido! 🎉" : end < fromIso(hoyIso()) ? `Te faltaron ${left}` : `Te ${left === 1 ? "falta 1" : "faltan " + left}` + (remainingDays && end >= fromIso(hoyIso()) ? ` · quedan ${remainingDays} días` : ""));
  $("goalBar").innerHTML = Array.from({ length:5 }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("") + (n > 5 ? `<span class="extra">+${n-5}</span>` : "");
  $("goalWeek").innerHTML = days.map(({ d, k, r }, i) => {
    const t = trainType(r);
    return `<button type="button" class="gw${k===curDay?" sel":""}${k===hoyIso()?" today":""}" data-day="${k}" aria-label="${DIAS[i]} ${d.getDate()}: ${t || "sin registro"}">
      <small>${DIAS[i].slice(0,1)}</small><i style="${trained(r) ? `background:${TYPE_COLOR[t]};border-color:${TYPE_COLOR[t]}` : t === "Descanso" ? "border-style:solid" : ""}"></i></button>`;
  }).join("");
}
$("goalWeek").addEventListener("click", e => { const b = e.target.closest("[data-day]"); if (b){ curDay = b.dataset.day; renderScreen(); } });

function vacio(t, s){ return `<div class="empty"><strong>${t}</strong><span>${s}</span></div>`; }
let histLimit = 15;
function renderHistorial(){
  const box = $("listaEntrenos");
  const lista = Object.keys(data.days).filter(k => trained(data.days[k])).sort().reverse();
  if (!lista.length){ box.innerHTML = vacio("Aún no hay entrenos", "Elige el tipo de entreno de hoy arriba y aparecerá aquí."); $("histMore").hidden = true; return; }
  box.innerHTML = lista.slice(0, histLimit).map(k => {
    const r = data.days[k], t = trainType(r), [,m,d] = k.split("-"), notes = trainNotes(r);
    const dow = DIAS[(fromIso(k).getDay()+6)%7].slice(0,3);
    return `<button type="button" class="entry${k===curDay?" sel":""}" data-day="${k}">
      <div class="date"><b>${+d}</b><small>${MESES[m-1]}</small></div>
      <div style="min-width:0">
        <div class="tags"><span class="tg" style="color:${TYPE_COLOR[t]};border-color:${TYPE_COLOR[t]}">${t}</span>${r.kind === "comp" ? `<span class="tg rx">Competición</span>` : ""}<span class="hint">${dow}</span></div>
        ${notes ? `<p class="enotes">${esc(notes)}</p>` : ""}
      </div></button>`;
  }).join("");
  $("histMore").hidden = lista.length <= histLimit;
}
$("histMore").addEventListener("click", () => { histLimit += 15; renderHistorial(); });
$("listaEntrenos").addEventListener("click", e => { const b = e.target.closest("[data-day]"); if (b){ curDay = b.dataset.day; renderScreen(); window.scrollTo({ top: 0, behavior: "smooth" }); } });

// ---------- 6. MARCAS ----------
const st = { sel: null, modo: "pct", reps: 4 };
const aSegundos = t => { const p = String(t).trim().split(":").map(Number); return p.some(isNaN) ? NaN : p.length === 2 ? p[0]*60+p[1] : p[0]; };
const aMinSeg = s => `${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;
const formatoValor = m => m.unidad === "kg" ? `${m.valor} kg` : m.unidad === "reps" ? `${m.valor} reps` : aMinSeg(m.valor);
const mejor = (a,b,u) => u === "tiempo" ? (a.valor < b.valor ? a : b) : (a.valor > b.valor ? a : b);
function colorDisco(m){
  if (m.unidad !== "kg") return "var(--plate-5)";
  if (m.valor >= 100) return "var(--plate-25)"; if (m.valor >= 70) return "var(--plate-20)";
  if (m.valor >= 40) return "var(--plate-15)"; return "var(--plate-10)";
}
function bestByExercise(){
  const out = {};
  for (const m of data.marcas){ const k = m.ejercicio.trim(); out[k] = out[k] ? mejor(out[k], m, m.unidad) : m; }
  return out;
}
const EJ_BASE = ["Back squat","Front squat","Overhead squat","Deadlift","Clean","Clean & jerk","Snatch","Push press","Strict press","Strict pull-ups","Chest to bar","Ring dips","Toes to bar","Fran","Grace","Helen","Murph"];
function renderMarcas(){
  const best = bestByExercise(), nombres = Object.keys(best).sort((a,b) => a.localeCompare(b, "es"));
  $("ejercicios").innerHTML = [...new Set([...nombres, ...EJ_BASE])].map(n => `<option>${esc(n)}</option>`).join("");
  if (!nombres.length){
    $("prs").innerHTML = vacio("Sin marcas todavía", "Guarda tu primer PR abajo en «Nueva marca».");
    $("calcBoard").hidden = $("chartBoard").hidden = true; return;
  }
  if (!nombres.includes(st.sel)) st.sel = nombres[0];
  $("prs").innerHTML = nombres.map(n => { const pr = best[n];
    return `<button type="button" class="pr" style="--plate:${colorDisco(pr)}" aria-pressed="${n===st.sel}" data-ej="${esc(n)}">
      <span class="n">${esc(n)}</span><span class="v">${formatoValor(pr)}</span></button>`; }).join("");
  renderCalc(best[st.sel]); renderGrafica();
}
$("prs").addEventListener("click", e => {
  const b = e.target.closest(".pr"); if (!b) return;
  st.sel = b.dataset.ej; renderMarcas();
  const dest = !$("calcBoard").hidden ? $("calcBoard") : $("chartBoard");
  dest.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
});
const DISCOS = [[25,"var(--plate-25)",56],[20,"var(--plate-20)",56],[15,"var(--plate-15)",50],[10,"var(--plate-10)",44],
                [5,"var(--plate-5)",34],[2.5,"var(--plate-5)",28],[1.25,"var(--plate-5)",22],[0.5,"var(--plate-5)",18]];
const PCT_POR_REPS = {1:100,2:95,3:93,4:90,5:87,6:85,7:83,8:80,9:77,10:75,12:70,15:65};
const esMancuerna = n => /\b(db|kb)\b|mancuerna/i.test(n);
const redondear = (kg, paso) => Math.round(kg/paso)*paso;
const fmtKg = n => (Math.round(n*100)/100).toLocaleString("es-ES");
function discosPorLado(total, barra){
  let resto = (total - barra)/2; const usados = [];
  if (resto < 0) return null;
  for (const d of DISCOS) while (resto >= d[0] - 1e-9){ usados.push(d); resto -= d[0]; }
  return usados;
}
function renderCalc(pr){
  pr = pr || bestByExercise()[st.sel];
  const board = $("calcBoard");
  if (!pr || pr.unidad !== "kg"){ board.hidden = true; return; }
  board.hidden = false;
  const porReps = st.modo === "reps";
  const pct = porReps ? PCT_POR_REPS[st.reps] : +$("pctRange").value;
  const paso = +$("redondeo").value, barra = +$("barra").value, manc = esMancuerna(pr.ejercicio);
  const peso = redondear(pr.valor*pct/100, manc ? 1 : paso);
  $("pctRange").hidden = porReps; $("repsHint").hidden = !porReps;
  if (porReps) $("repsHint").textContent = `Peso aproximado para ${st.reps} ${st.reps===1?"repetición":"repeticiones"} cerca del fallo (≈${pct}% de tu RM). Si quieres que te sobren 1–2 reps, quita un 5%: unos ${fmtKg(redondear(pr.valor*(pct-5)/100, manc?1:paso))} kg.`;
  $("calcTitle").textContent = `Porcentajes · ${pr.ejercicio}`;
  $("calcBase").textContent = `Tu RM: ${fmtKg(pr.valor)} kg`;
  $("calcPeso").innerHTML = `${fmtKg(peso)}<small>kg</small>`;
  $("calcPct").textContent = porReps ? `${st.reps} reps` : `${pct}%`;
  $("platesBox").hidden = manc;
  if (!manc){
    const usados = discosPorLado(peso, barra);
    if (!usados){ $("platesTxt").textContent = `Menos que la barra de ${barra} kg.`; $("plates").innerHTML = ""; }
    else {
      $("platesTxt").textContent = usados.length ? `Por lado: ${usados.map(u => fmtKg(u[0])).join(" + ")} kg` : "Solo la barra.";
      $("plates").innerHTML = `<div class="barra"></div>` + usados.map(([p,c,h]) =>
        `<div class="plate" style="background:${c};height:${h}px;width:${p>=10?18:12}px">${p>=10?fmtKg(p):""}</div>`).join("");
    }
  }
  $("ptable").innerHTML = porReps
    ? Object.entries(PCT_POR_REPS).map(([r,p]) => `<button type="button" data-reps="${r}" aria-pressed="${+r===st.reps}"><span>${r} rep${r==1?"":"s"}</span><b>${fmtKg(redondear(pr.valor*p/100, manc?1:paso))}</b></button>`).join("")
    : [50,60,65,70,75,80,85,90,95,100].map(p => `<button type="button" data-pct="${p}" aria-pressed="${p===pct}"><span>${p}%</span><b>${fmtKg(redondear(pr.valor*p/100, manc?1:paso))}</b></button>`).join("");
}
function renderGrafica(){
  const puntos = data.marcas.filter(m => m.ejercicio.trim() === st.sel).sort((a,b) => a.fecha.localeCompare(b.fecha));
  $("chartBoard").hidden = false;
  $("chartTitle").textContent = `Evolución · ${st.sel}`;
  const box = $("chart");
  if (puntos.length < 2){ box.innerHTML = `<p class="hint">Con dos o más marcas de este ejercicio verás aquí la línea de progreso.</p>`; return; }
  const W=360,H=220,L=40,R=14,T=14,B=30, unidad = puntos[0].unidad, vals = puntos.map(p => p.valor);
  let min = Math.min(...vals), max = Math.max(...vals); const pad = (max-min)*0.15 || 1; min = Math.max(0, min-pad); max += pad;
  const t0 = fromIso(puntos[0].fecha).getTime(), t1 = fromIso(puntos.at(-1).fecha).getTime();
  const x = f => L + (t1===t0 ? 0.5 : (fromIso(f).getTime()-t0)/(t1-t0))*(W-L-R);
  const y = v => T + (1-(v-min)/(max-min))*(H-T-B);
  const fmt = v => unidad === "tiempo" ? aMinSeg(v) : Math.round(v*10)/10;
  const ticks = [0,1,2,3].map(i => min+(max-min)*i/3);
  const linea = puntos.map((p,i) => `${i?"L":"M"}${x(p.fecha).toFixed(1)},${y(p.valor).toFixed(1)}`).join(" ");
  const area = `${linea} L${x(puntos.at(-1).fecha).toFixed(1)},${H-B} L${x(puntos[0].fecha).toFixed(1)},${H-B} Z`;
  const showLbl = i => puntos.length <= 5 || i === 0 || i === puntos.length-1;
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Evolución de ${esc(st.sel)}">
    ${ticks.map(t => `<line x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${L-6}" y="${y(t)+4}" text-anchor="end">${fmt(t)}</text>`).join("")}
    <path d="${area}" fill="var(--accent)" fill-opacity=".12"/>
    <path d="${linea}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
    ${puntos.map((p,i) => { const last = i === puntos.length-1;
      return `<circle cx="${x(p.fecha)}" cy="${y(p.valor)}" r="${last?6:4}" fill="${last?"var(--accent2)":"var(--card)"}" stroke="${last?"var(--accent2)":"var(--accent)"}" stroke-width="2"><title>${fechaCorta(p.fecha)}: ${formatoValor(p)}</title></circle>
      ${showLbl(i) ? `<text x="${x(p.fecha)}" y="${H-8}" text-anchor="${i===0?"start":last?"end":"middle"}">${fechaCorta(p.fecha)}</text>` : ""}`; }).join("")}
  </svg>${unidad === "tiempo" ? `<p class="hint">En tiempo, más abajo es mejor.</p>` : ""}`;
}
$("pctRange").addEventListener("input", () => renderCalc());
$("redondeo").addEventListener("change", () => renderCalc());
$("barra").addEventListener("change", () => renderCalc());
$("ptable").addEventListener("click", e => {
  const b = e.target.closest("[data-pct]"); if (b){ $("pctRange").value = b.dataset.pct; renderCalc(); return; }
  const r = e.target.closest("[data-reps]"); if (r){ st.reps = +r.dataset.reps; renderCalc(); }
});
segGroup("modoCalc", v => { st.modo = v; renderCalc(); });
$("formMarca").addEventListener("submit", e => {
  e.preventDefault();
  const unidad = $("mUnidad").value;
  const valor = unidad === "tiempo" ? aSegundos($("mValor").value) : parseFloat($("mValor").value.replace(",", "."));
  if (isNaN(valor)){ toast("toastMarca", unidad === "tiempo" ? "Escribe el tiempo como mm:ss, p. ej. 6:42." : "Escribe un número, p. ej. 60.", true); return; }
  const item = { id: uid(), ejercicio: $("mEjercicio").value.trim(), valor, unidad, fecha: $("mFecha").value, creado: Date.now() };
  data.marcas.push(item); save(); st.sel = item.ejercicio;
  e.target.reset(); $("mFecha").value = hoyIso(); renderMarcas(); toast("toastMarca", "Marca guardada. ¡Bien hecho!");
});

document.addEventListener("click", e => {
  const b = e.target.closest("[data-borrar]"); if (!b) return;
  if (b.dataset.confirm){ const col = b.dataset.borrar; data[col] = data[col].filter(x => x.id !== b.dataset.id); save(); col === "entrenos" ? renderHistorial() : renderMarcas(); }
  else { b.dataset.confirm = "1"; b.textContent = "¿Seguro? Toca otra vez"; setTimeout(() => { delete b.dataset.confirm; b.textContent = "Borrar"; }, 3000); }
});

// ---------- 7. AJUSTES ----------
const dlg = $("settings");
$("openSettings").addEventListener("click", () => {
  MACROS.forEach(({k}) => $("plan-"+k).value = data.plan[k] ?? "");
  $("pinInput").value = getPin();
  dlg.showModal();
});
MACROS.forEach(({k}) => $("plan-"+k).addEventListener("input", e => {
  const v = e.target.value; if (v === "") delete data.plan[k]; else data.plan[k] = +v; save();
}));
$("noPlanBtn").addEventListener("click", () => { $("openSettings").click(); setTimeout(() => $("plan-kcal").focus(), 100); });
$("pinInput").addEventListener("input", e => setPin(e.target.value.trim()));
dlg.addEventListener("close", renderScreen);
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app:"coach-val", version:1, exportado:new Date().toISOString(), ...data }, null, 2)], { type:"application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `coach-val-${hoyIso()}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("toastData", "Copia descargada ✓");
});
$("importFile").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    const days = d.days || {}, entrenos = d.entrenos || [], marcas = d.marcas || [];
    if (!Object.keys(days).length && !entrenos.length && !marcas.length && !d.plan) throw new Error("vacío");
    Object.assign(data.days, days);
    const merge = (cur, add) => { const ids = new Set(cur.map(x => x.id)); add.forEach(x => { x.id ||= uid(); if (!ids.has(x.id)) cur.push(x); }); };
    merge(data.entrenos, entrenos); merge(data.marcas, marcas);
    if (d.plan) data.plan = { ...data.plan, ...d.plan };
    migrate(); save(); renderScreen();
    toast("toastData", `Importado: ${Object.keys(days).length} días, ${entrenos.length} entrenos, ${marcas.length} marcas ✓`);
  } catch(err){ toast("toastData", "Ese archivo no parece una copia válida.", true); }
  e.target.value = "";
});
$("wipeBtn").addEventListener("click", () => {
  if (!confirm("¿Borrar todos los datos de este móvil? No se puede deshacer. Exporta una copia antes si la quieres guardar.")) return;
  data = { days:{}, entrenos:[], marcas:[], plan:{} }; save(); dlg.close(); renderScreen();
});

// Las comidas importadas del registro antiguo no tienen macros por comida (solo totales del día):
// se marcan como "legacy" para no ofrecer recalcularlas y no descuadrar los totales.
function migrate(){
  for (const r of Object.values(data.days)){
    for (const m of (r.meals || [])) if (m.kcal == null && !m.id) { m.legacy = true; m.id = uid(); }
    if (r.base) continue;
    // Días anteriores al total recalculado: si traen comidas del registro antiguo (o solo totales),
    // esos totales pasan a la base; si todo son comidas nuevas, el total sale solo de ellas.
    const meals = r.meals || [];
    const keepBase = meals.some(m => m.legacy) || !meals.some(m => m.kcal != null);
    r.base = {};
    if (keepBase) MACROS.forEach(({k}) => { if (r.totals?.[k] != null && r.totals[k] !== "") r.base[k] = Math.max(0, +r.totals[k] - mealSum(r, k)); });
    recalc(r);
  }
  if (!data.plan?.kcal && lastTarget().kcal) data.plan = { ...lastTarget() };   // recupera el plan si faltara en Ajustes
}

// ---------- ARRANQUE ----------
load(); migrate(); save();
$("mFecha").value = hoyIso();
let start = "comida"; try { start = sessionStorage.getItem("cv-screen") || "comida"; } catch(e){}
go(TITLES[start] ? start : "comida");
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
