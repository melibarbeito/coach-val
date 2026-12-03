/* ============================================================
   COACH VAL
   1. Almacén: todo se guarda en este dispositivo (localStorage).
   2. Navegación: pestañas Hoy · Semana · Box · Marcas.
   3. Hoy: entreno, bienestar, comidas y totales de un día.
   4. Semana: resumen de 7 días.
   5. Box: WODs e historial.   6. Marcas: PRs, calculadora y gráfica.
   7. Ajustes: objetivos del plan y copias de seguridad.
   ============================================================ */
const $ = id => document.getElementById(id);
const KEY = "coachval-v1";
const DIAS = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const MESES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const LABELS = { kcal:["Calorías",""], p:["Proteína"," g"], hc:["Hidratos"," g"], g:["Grasas"," g"] };
const STATUS_TXT = { ok:"OK", low:"Bajo", high:"Alto", pend:"En curso" };

// ---------- 1. ALMACÉN ----------
let data = { days:{}, entrenos:[], marcas:[], plan:{} };
function load(){
  try { const d = JSON.parse(localStorage.getItem(KEY) || "{}");
    data = { days:d.days||{}, entrenos:d.entrenos||[], marcas:d.marcas||[], plan:d.plan||{} };
  } catch(e){}
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(data)); } catch(e){ alert("No se pudo guardar en este dispositivo."); } }

// ---------- utilidades ----------
const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const fromIso = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const hoyIso = () => iso(new Date());
const fechaCorta = f => { const [,m,d] = f.split("-"); return `${+d} ${MESES[m-1]}`; };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function toast(id, txt){ const t = $(id); t.textContent = txt; clearTimeout(t._t); t._t = setTimeout(() => t.textContent = "", 2500); }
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
const TITLES = { hoy:"Hoy", semana:"Semana", box:"Box", marcas:"Marcas" };
function go(screen){
  document.querySelectorAll(".screen").forEach(s => s.hidden = s.id !== "s-"+screen);
  document.querySelectorAll(".tabbar button").forEach(b => b.dataset.screen === screen ? b.setAttribute("aria-current","page") : b.removeAttribute("aria-current"));
  $("screenTitle").textContent = TITLES[screen];
  if (screen === "semana") renderWeek();
  if (screen === "box") renderHistorial();
  if (screen === "marcas") renderMarcas();
  if (screen === "hoy") renderDay();
  window.scrollTo(0, 0);
  try { sessionStorage.setItem("cv-screen", screen); } catch(e){}
}
document.querySelectorAll(".tabbar button").forEach(b => b.addEventListener("click", () => go(b.dataset.screen)));

// ---------- 3. HOY ----------
let curDay = hoyIso();
const kindSeg = segGroup("hKind", v => { rec().kind = v; commit(); });
const rec = () => (data.days[curDay] ||= { kind:"train", meals:[], well:{}, totals:{}, open: curDay >= hoyIso() });

function status(key, val, tgt, open){
  if (open) return "pend";
  const r = val / tgt;
  if (r < 0.9) return "low";
  if (r > 1.1) return key === "p" ? "ok" : "high";
  return "ok";
}
function targetFor(r){ return (r && r.target && Object.keys(r.target).length) ? r.target : data.plan; }

function macroBars(container, r, compact){
  container.replaceChildren();
  const t = r.totals || {}, g = targetFor(r) || {};
  let any = false;
  ["kcal","p","hc","g"].forEach(k => {
    if (t[k] == null || t[k] === "" || !g[k]) return;
    any = true;
    const st = status(k, +t[k], +g[k], r.open);
    const scale = 1.5;
    const bar = el("div", "bar");
    const fill = el("i", "bg-"+st); fill.style.width = Math.min(100, (t[k]/g[k])/scale*100) + "%";
    const tg = el("span", "tgt"); tg.style.left = (100/scale) + "%";
    bar.append(fill, tg);
    if (compact){
      const m = el("div", "minibar"); m.append(el("span", null, LABELS[k][0].slice(0,4)+" "+t[k])); m.append(bar); container.append(m);
    } else {
      const row = el("div", "macro");
      row.append(el("div", "macro-k", LABELS[k][0]));
      const v = el("div", "macro-v");
      const num = el("span"); num.append(el("b", "s-"+st, String(t[k]))); num.append(" / "+g[k]+LABELS[k][1]);
      v.append(num, el("span", "st s-"+st, STATUS_TXT[st]));
      row.append(v, bar); container.append(row);
    }
  });
  return any;
}

function dayTitle(isoStr){
  const d = fromIso(isoStr), today = hoyIso();
  const rel = isoStr === today ? "Hoy · " : isoStr === iso(addDays(new Date(), -1)) ? "Ayer · " : "";
  return rel + DIAS[(d.getDay()+6)%7].slice(0,3) + " " + d.getDate() + " " + MESES[d.getMonth()];
}

function renderDay(){
  $("dayLabel").textContent = dayTitle(curDay);
  const r = data.days[curDay] || { kind:"train", meals:[], well:{}, totals:{}, open: curDay >= hoyIso() };
  kindSeg.set(r.kind || "train");
  $("hTraining").value = r.training || "";
  $("hTrainingDetail").value = r.trainingDetail || "";
  $("hCardio").value = r.cardio || "";
  const w = r.well || {};
  document.querySelectorAll("#hWell .chip").forEach(c => {
    const k = c.dataset.k; c.setAttribute("aria-pressed", k === "period" ? !!r.period : !!w[k]);
  });
  $("hCabeza").value = w.cabeza || "";
  $("hAgujetas").value = w.agujetas || "";
  $("hMedicacion").value = w.medicacion || "";
  $("hOffPlan").value = r.offPlan || "";
  $("hNote").value = r.note || "";
  ["kcal","p","hc","g"].forEach(k => $("t-"+k).value = r.totals?.[k] ?? "");
  $("hClosed").checked = !r.open;
  renderMeals(r);
  renderBars();
}
function renderMeals(r){
  const ul = $("hMeals"); ul.replaceChildren();
  (r.meals || []).forEach((m, i) => {
    const li = el("li", "meal");
    const txt = el("div"); txt.append(el("span", "meal-k", m.k), el("span", "meal-v", m.v));
    const x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Quitar "+m.k);
    x.addEventListener("click", () => { rec().meals.splice(i, 1); commit(); renderMeals(rec()); });
    li.append(txt, x); ul.append(li);
  });
  if (!ul.childNodes.length) ul.append(el("li", "empty-meals", "Aún sin comidas apuntadas"));
}
function renderBars(){
  const r = data.days[curDay] || { totals:{} };
  const any = macroBars($("hBars"), r, false);
  const hasPlan = data.plan && data.plan.kcal;
  $("planHint").textContent = !hasPlan ? "Pon tus objetivos en Ajustes (rueda arriba a la derecha) para ver las barras." :
    any ? "La rayita marca el objetivo del plan. ±10% cuenta como en objetivo." : "";
}

let saveTimer;
function commit(){
  const r = rec();
  if (!r.target || !Object.keys(r.target).length) if (data.plan?.kcal) r.target = { ...data.plan };
  save();
  clearTimeout(saveTimer);
  $("savedMsg").textContent = "Guardado ✓";
  saveTimer = setTimeout(() => $("savedMsg").textContent = "", 1500);
}
const bindText = (id, setter) => $(id).addEventListener("input", e => { setter(rec(), e.target.value.trim()); commit(); });
bindText("hTraining", (r,v) => r.training = v);
bindText("hTrainingDetail", (r,v) => r.trainingDetail = v);
bindText("hCardio", (r,v) => r.cardio = v);
bindText("hMedicacion", (r,v) => { r.well ||= {}; r.well.medicacion = v; });
bindText("hOffPlan", (r,v) => r.offPlan = v);
bindText("hNote", (r,v) => r.note = v);
$("hCabeza").addEventListener("change", e => { (rec().well ||= {}).cabeza = e.target.value; commit(); });
$("hAgujetas").addEventListener("change", e => { (rec().well ||= {}).agujetas = e.target.value; commit(); });
$("hClosed").addEventListener("change", e => { rec().open = !e.target.checked; commit(); renderBars(); });
["kcal","p","hc","g"].forEach(k => $("t-"+k).addEventListener("input", e => {
  const r = rec(); r.totals ||= {}; const v = e.target.value;
  if (v === "") delete r.totals[k]; else r.totals[k] = +v;
  commit(); renderBars();
}));
$("hWell").addEventListener("click", e => {
  const c = e.target.closest(".chip"); if (!c) return;
  const on = c.getAttribute("aria-pressed") !== "true"; c.setAttribute("aria-pressed", on);
  const r = rec(), k = c.dataset.k;
  if (k === "period") r.period = on || undefined; else { r.well ||= {}; r.well[k] = on || undefined; }
  commit();
});
$("addMeal").addEventListener("submit", e => {
  e.preventDefault();
  const v = $("mealV").value.trim(); if (!v) return;
  (rec().meals ||= []).push({ k: $("mealK").value, v });
  $("mealV").value = ""; commit(); renderMeals(rec());
});
$("dayPrev").addEventListener("click", () => { curDay = iso(addDays(fromIso(curDay), -1)); renderDay(); });
$("dayNext").addEventListener("click", () => { curDay = iso(addDays(fromIso(curDay), 1)); renderDay(); });
$("dayLabel").addEventListener("click", () => { curDay = hoyIso(); renderDay(); });

// ---------- 4. SEMANA ----------
let weekStart = mondayOf(new Date());
function periodDay(isoStr){
  let n = 1, d = fromIso(isoStr);
  for (;;){ d = addDays(d, -1); const r = data.days[iso(d)]; if (r && r.period) n++; else break; }
  return n;
}
function renderWeek(){
  const end = addDays(weekStart, 6);
  $("weekLabel").textContent = weekStart.getDate() + (weekStart.getMonth() !== end.getMonth() ? " "+MESES[weekStart.getMonth()] : "") + " – " + end.getDate() + " " + MESES[end.getMonth()];
  const list = $("weekList"); list.replaceChildren();
  let train = 0, off = 0, okKcal = 0, logged = 0, pres = 0;
  const today = hoyIso();
  for (let i = 0; i < 7; i++){
    const d = addDays(weekStart, i), k = iso(d), r = data.days[k];
    const card = el("button", "wday"); card.type = "button";
    if (k === today) card.classList.add("today");
    const head = el("div", "wday-head");
    const date = el("div", "wday-date"); date.append(el("small", null, DIAS[i].slice(0,3)), el("b", null, String(d.getDate())));
    const main = el("div", "wday-main");
    head.append(date, main); card.append(head);
    if (!r){
      card.classList.add("empty");
      main.append(el("span", "wday-empty", k > today ? "Próximamente" : "Sin registro · toca para apuntar"));
    } else {
      logged++;
      if (r.kind === "train" || r.kind === "comp") train++;
      if (r.offPlan) off++;
      if (r.well?.presoterapia) pres++;
      const tg = targetFor(r);
      if (!r.open && r.totals?.kcal && tg?.kcal && status("kcal", r.totals.kcal, tg.kcal, false) === "ok") okKcal++;
      const kindTxt = r.training || (r.kind === "rest" ? "Descanso" : r.kind === "comp" ? "Competición" : "Entreno");
      main.append(el("span", "tag" + (r.kind === "rest" ? " rest" : r.kind === "comp" ? " comp" : ""), kindTxt));
      if (r.period){ card.classList.add("period"); main.append(el("span", "tag period", "Regla · día "+periodDay(k))); }
      const w = r.well || {};
      if (w.presoterapia) main.append(el("span", "tag well", "Presoterapia"));
      if (w.cabeza && w.cabeza !== "no") main.append(el("span", "tag bad", w.cabeza === "migraña" ? "Migraña" : "Dolor de cabeza"));
      if (r.offPlan) main.append(el("span", "tag bad", "Fuera de plan"));
      const mb = el("div", "minibars");
      if (macroBars(mb, r, true)) card.append(mb);
      else if (r.meals?.length) card.append(el("div", "wday-empty", r.meals.length + " comidas apuntadas"));
    }
    card.addEventListener("click", () => { curDay = k; go("hoy"); });
    list.append(card);
  }
  const pills = $("weekPills"); pills.replaceChildren();
  const pill = (n, t) => { const p = el("span", "pill"); p.append(el("b", null, n), t); return p; };
  pills.append(pill(train+"/5", "entrenos"), pill(pres+"/3", "presoterapia"), pill(String(okKcal), "días kcal OK"), pill(String(off), "fuera de plan"), pill(logged+"/7", "registrados"));
}
$("weekPrev").addEventListener("click", () => { weekStart = addDays(weekStart, -7); renderWeek(); });
$("weekNext").addEventListener("click", () => { weekStart = addDays(weekStart, 7); renderWeek(); });
$("weekLabel").addEventListener("click", () => { weekStart = mondayOf(new Date()); renderWeek(); });

// ---------- 5. BOX ----------
const rxSeg = segGroup("eRx"), feelSeg = segGroup("eFeel");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function vacio(t, s){ return `<div class="empty"><strong>${t}</strong><span>${s}</span></div>`; }

function renderHistorial(){
  const box = $("listaEntrenos");
  const lista = [...data.entrenos].sort((a,b) => b.fecha.localeCompare(a.fecha) || (b.creado||0) - (a.creado||0));
  if (!lista.length){ box.innerHTML = vacio("Aún no hay entrenos", "Registra el de hoy arriba y aparecerá aquí."); return; }
  box.innerHTML = lista.map(e => {
    const [,m,d] = e.fecha.split("-"); const s = +e.sensacion || 3;
    return `<article class="entry">
      <div class="date"><b>${+d}</b><small>${MESES[m-1]}</small></div>
      <div style="min-width:0">
        <p class="etitle">${esc(e.titulo)}</p>
        <div class="tags"><span class="tg">${esc(e.tipo)}</span><span class="tg ${e.rx==="RX"?"rx":""}">${esc(e.rx)}</span></div>
        ${e.descripcion ? `<pre class="wod">${esc(e.descripcion)}</pre>` : ""}
        <div class="result">${esc(e.resultado || "—")} <span class="feel">${"●".repeat(s)}${"○".repeat(5-s)}</span></div>
        <button class="link" type="button" data-borrar="entrenos" data-id="${esc(e.id)}">Borrar</button>
      </div></article>`;
  }).join("");
}
$("formEntreno").addEventListener("submit", e => {
  e.preventDefault();
  data.entrenos.push({ id: uid(), fecha: $("eFecha").value, tipo: $("eTipo").value, titulo: $("eTitulo").value.trim(),
    descripcion: $("eDesc").value.trim(), resultado: $("eResultado").value.trim(), rx: rxSeg.get(), sensacion: +feelSeg.get(), creado: Date.now() });
  save(); e.target.reset(); $("eFecha").value = hoyIso(); rxSeg.set("RX"); feelSeg.set("3");
  renderHistorial(); toast("toastEntreno", "Entreno guardado ✓");
});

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
function renderMarcas(){
  const best = bestByExercise(), nombres = Object.keys(best).sort((a,b) => a.localeCompare(b, "es"));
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
  if (isNaN(valor)){ toast("toastMarca", unidad === "tiempo" ? "Escribe el tiempo como mm:ss, p. ej. 6:42." : "Escribe un número, p. ej. 60."); return; }
  const item = { id: uid(), ejercicio: $("mEjercicio").value.trim(), valor, unidad, fecha: $("mFecha").value, creado: Date.now() };
  data.marcas.push(item); save(); st.sel = item.ejercicio;
  e.target.reset(); $("mFecha").value = hoyIso(); renderMarcas(); toast("toastMarca", "Marca guardada. ¡Bien hecho!");
});

// Borrar (con doble toque de confirmación)
document.addEventListener("click", e => {
  const b = e.target.closest("[data-borrar]"); if (!b) return;
  if (b.dataset.confirm){ const col = b.dataset.borrar; data[col] = data[col].filter(x => x.id !== b.dataset.id); save(); col === "entrenos" ? renderHistorial() : renderMarcas(); }
  else { b.dataset.confirm = "1"; b.textContent = "¿Seguro? Toca otra vez"; setTimeout(() => { delete b.dataset.confirm; b.textContent = "Borrar"; }, 3000); }
});

// ---------- 7. AJUSTES ----------
const dlg = $("settings");
$("openSettings").addEventListener("click", () => {
  ["kcal","p","hc","g"].forEach(k => $("plan-"+k).value = data.plan[k] ?? "");
  dlg.showModal();
});
["kcal","p","hc","g"].forEach(k => $("plan-"+k).addEventListener("input", e => {
  const v = e.target.value; if (v === "") delete data.plan[k]; else data.plan[k] = +v; save();
}));
dlg.addEventListener("close", () => { renderBars(); if (!$("s-semana").hidden) renderWeek(); });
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
    // Acepta la copia de esta app o exportaciones de Registro de Meli ({days}) y Box Log ({entrenos, marcas})
    const days = d.days || {}, entrenos = d.entrenos || [], marcas = d.marcas || [];
    if (!Object.keys(days).length && !entrenos.length && !marcas.length && !d.plan) throw new Error("vacío");
    Object.assign(data.days, days);
    const merge = (cur, add) => { const ids = new Set(cur.map(x => x.id)); add.forEach(x => { x.id ||= uid(); if (!ids.has(x.id)) cur.push(x); }); };
    merge(data.entrenos, entrenos); merge(data.marcas, marcas);
    if (d.plan) data.plan = { ...data.plan, ...d.plan };
    save(); renderDay();
    toast("toastData", `Importado: ${Object.keys(days).length} días, ${entrenos.length} entrenos, ${marcas.length} marcas ✓`);
  } catch(err){ toast("toastData", "Ese archivo no parece una copia válida."); }
  e.target.value = "";
});
$("wipeBtn").addEventListener("click", () => {
  if (!confirm("¿Borrar todos los datos de este móvil? No se puede deshacer. Exporta una copia antes si la quieres guardar.")) return;
  data = { days:{}, entrenos:[], marcas:[], plan:{} }; save(); dlg.close(); renderDay();
});

// ---------- ARRANQUE ----------
load();
$("eFecha").value = hoyIso(); $("mFecha").value = hoyIso();
let start = "hoy"; try { start = sessionStorage.getItem("cv-screen") || "hoy"; } catch(e){}
go(TITLES[start] ? start : "hoy");
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
