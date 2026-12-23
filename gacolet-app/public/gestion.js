/* Gacolet Gestion : écrans (repris du gestionnaire de l’agence). */
(function(){
"use strict";

/* ---------- Constantes ---------- */
let PEOPLE = ["Gabriel","Matis","Clara"];
let OWNERS = ["Gabriel","Matis","Clara","À attribuer"];
const POLES = [["00","DIRECTION"],["CO","COMMERCIAL"],["20","PRODUCTION"],["30","GRAPHISME & PRINT"],["50","PUBLICITÉ"],["60","WEB"],["99","AUTRES"]];
/* Anciennes catégories Stratégie & conseil et Réseaux sociaux : rangées dans Autres */
const POLE_OLD = { "10": "99", "40": "99" };
const poleOf = t => { const c = (t && t.pole) || "99"; return POLE_OLD[c] || c; };
const POLE = Object.assign(Object.fromEntries(POLES), { "10": "AUTRES", "40": "AUTRES" });
const EV_TYPES = ["Tournage","Éditorial","Maroudeur","Rendez-vous"];
const EV_STATUS = ["Prévu","Fait","Annulé"];
const CAMP_STATUS = ["En cours","À lancer","Arrêtée"];
const RUSH_STATUS = ["À monter","En montage","Monté"];
const POST_STATUS = ["À préparer","En montage","Monté","Relu","Programmé","Publié"];
const POST_TYPES = ["Réel","Carrousel","Vidéo publicitaire"];
const CADENCE = [3,7,14,30];
const MONTHS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const DAYS = ["lundi","mardi","mercredi","jeudi","vendredi","samedi","dimanche"];
const DEFAULT_COLORS = {"Agence Gacolet":"#1D1D1B","AR Climatisation":"#E8833A","Bonobo":"#2E9E5B","Delta Sud Formation":"#D6334A","Domaine Pagezi":"#7A1F3D","Flora Design":"#C25CC9","France Étanchéité":"#2F6FE4","Gaufrement Bon":"#E3B505","Hugo Maître Nageur":"#1BA6C9","Insolent":"#5C5C57","KR Thermolaquage":"#8C6239","La Vie La Construction":"#F06A1D","Le Petit Mas":"#6E8B3D","Locamex":"#E2559C","Meyer-Pic":"#3D4FB5","Only Clean":"#17A398","Paillotte Bassamoise":"#F2A93B","SOS Pare-Brise Codognan":"#9B2226","SOS Pare-Brise Vendargues":"#4A6C8C","Sport Défense":"#8E44AD","The New Me Montpellier":"#D98BA5","Total Habitat 360":"#6C7A2E"};
const VIEWS = [
  ["accueil","Accueil"],["agenda","Agenda"],["taches","Tâches"],["messagerie","Messagerie"],["vocal","Vocal"],["commercial","Commercial"],["clients","Calendrier clients"],
  ["montage","Rushs"],["tournage","Feuilles de tournage"],["publications","Publications"],["reels","Réels finis"],["atelier","Atelier montage"],["depot","Dépôt"],["campagnes","Campagnes"],["formation","Formation"],["parametres","Paramètres"],["fiches","Tableau clients"],["strategie","Stratégie"],["idees","Idées"],["focus","Focus"],["finance","Finance"],["chalet","Chalet"],["retours","Retours clients"],["espaces","Espaces clients"]
];
const NAV_GROUPS = [["",["accueil"]],["Au quotidien",["agenda","taches","messagerie","vocal"]],["Production",["idees","strategie","tournage","montage","reels","atelier","depot","publications"]],["Clients",["retours","espaces","commercial","fiches"]],["Publicité",["campagnes"]],["Ressources",["formation"]],["Compte",["parametres"]]];
/* Onglets fusionnés : le calendrier clients vit dans l’agenda, le montage dans les tâches. */
const MERGED = { clients: ["agenda","agHub"] };
/* Pages par défaut d’un compte sans réglage par prénom. Le serveur applique les mêmes limites aux données. */
const ROLE_LABEL = {owner:"Accès complet", member:"Accès par page", commercial:"Accès par page"};
/* Plus de rôles affichés (Matis, 14/11/2026) : les accès se règlent prénom par prénom. */
const fullNames = () => { const n = (S.team || S.users || []).filter(t => t.role === "owner" && !t.disabled).map(t => t.name); return n.length ? n.join(", ").replace(/, ([^,]*)$/, " et $1") : "l’agence"; };
/* Poste : le métier de la personne (affiché), distinct du rôle (les droits). */
const POSTES = ["Directeur","Direction","Responsable communication","Responsable vidéo","Commercial","Vidéaste","Monteur","Community manager","Graphiste","Chargé de communication","Photographe","Alternant","Stagiaire"];
function posteInput(id, value){ const i = el("input"); i.id = id; i.value = value || ""; i.placeholder = "Ex. Vidéaste"; i.maxLength = 60; const dl = el("datalist"); dl.id = id + "-l"; POSTES.forEach(x => { const o = el("option"); o.value = x; dl.appendChild(o); }); i.setAttribute("list", dl.id); return [i, dl]; }
const ROLE_VIEWS = {
  member: ["accueil","agenda","taches","messagerie","vocal","focus","formation","parametres"],
  commercial: ["accueil","agenda","taches","messagerie","vocal","focus","commercial","clients","montage","publications","idees","campagnes","formation","espaces","parametres"]
};
const HIDDEN = ["finance","chalet","focus"]; // pages supprimées le 14/11/2026 (Matis)
const canSee = k0 => { if (k0 === "reels" || k0 === "atelier") return canSee0("montage") || canSee0("publications"); const k = k0 === "depot" ? "publications" : k0; return canSee0(k); };
const canSee0 = k => HIDDEN.includes(k) ? false : !S.role || S.role === "owner" || (Array.isArray(S.views) ? S.views : ["accueil","parametres"].concat(ROLE_VIEWS[S.role] || [])).includes(k);
const COLLS = ["events","tasks","commercial","campaigns","rushes","publications","clients","cevents","keydates","posts","edtodo","meta","messages","formations","msheets","idees","pilotage","ca","finance","strategies","shoots","vrooms","cnotes","retours"];
const DUO = ["Matis","Gabriel"];

/* ---------- Outils ---------- */
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null && text !== "") n.textContent = text; return n; };
const pad = n => String(n).padStart(2,"0");
const iso = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parseISO = s => { const [y,m,d] = String(s).split("-").map(Number); return new Date(y, (m||1)-1, d||1); };
const isISO = s => /^\d{4}-\d{2}-\d{2}$/.test(s||"");
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate()+n); return iso(d); };
const addMonths = (s, n) => { const d = parseISO(s); d.setMonth(d.getMonth()+n); return iso(d); };
const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const nextWorkday = s => { let d = addDays(s,1); while ([0,6].includes(parseISO(d).getDay())) d = addDays(d,1); return d; };
const dow = s => DAYS[(parseISO(s).getDay()+6)%7];
const MSHORT = ["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const fmtD = s => { if (!isISO(s)) return s || ""; const d = parseISO(s); return d.getDate()+" "+MSHORT[d.getMonth()]; };
const fmtDL = s => { if (!isISO(s)) return s || ""; const d = parseISO(s); return dow(s)+" "+d.getDate()+" "+MONTHS[d.getMonth()]; };
const fmtFR = s => { if (!isISO(s)) return s || ""; const [y,m,d] = s.split("-"); return d+"/"+m+"/"+y; };
const hhmm = d => d.getHours() + " h" + (d.getMinutes() ? " " + String(d.getMinutes()).padStart(2,"0") : "");
const fmtTime = t => { if (!t) return ""; const [h,mi] = t.split(":"); return String(Number(h))+" h"+(mi && mi !== "00" ? " "+mi : ""); };
const fgOn = hex => { const h = String(hex||"#888888").replace("#",""); const r=parseInt(h.slice(0,2),16), g=parseInt(h.slice(2,4),16), b=parseInt(h.slice(4,6),16); return (0.299*r+0.587*g+0.114*b) > 150 ? "#1D1D1B" : "#FFFFFF"; };
const shortName = c => (c||"").replace("SOS Pare-Brise ","SOS ").replace("La Vie La Construction","LVLC").replace("Paillotte Bassamoise","Paillotte").replace("Delta Sud Formation","Delta Sud").replace("Hugo Maître Nageur","Hugo").replace("The New Me Montpellier","The New Me").replace("KR Thermolaquage","KR").replace("France Étanchéité","France Étanch.");
const plural = (n, s, p) => n + " " + (n > 1 ? (p || s+"s") : s);
const store = { get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} } };
const norm = s => String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();

/* ---------- État ---------- */
const S = { brut: {},
  me: store.get("gacolet-moi") || "",
  view: "accueil",
  db: null, canWrite: null, isOwner: false, ready: false, failed: "",
  d: Object.fromEntries(COLLS.map(c => [c, []])),
  got: {},
  ui: Object.assign({ agView:"month", agCursor:null, agSel:today(), agClient:"", agTypes:EV_TYPES.slice(), agWho:"", agLayers:["events","tasks","relances","cevents","keydates","edito","posts"],
        tWho:"", tShowDone:false, coKind:"Tous", coQ:"", ccClient:"", ccTab:"client", edMonth:"", ruClient:"" }, store.get("gacolet-ui") || {})
};
S.ui.agCursor = null;
if (!S.ui.agFi){ S.ui.agFi = 1; if (!(S.ui.agLayers || []).includes("edito")) S.ui.agLayers = (S.ui.agLayers || []).concat("edito"); }
const remember = () => { const u = Object.assign({}, S.ui); delete u.agCursor; store.set("gacolet-ui", u); };

function clientsAll(){
  const list = S.d.clients.filter(c => !c.archived).sort((a,b) => a.name.localeCompare(b.name,"fr"));
  if (!S.d.clients.length) return Object.keys(DEFAULT_COLORS).map(n => ({name:n, color:DEFAULT_COLORS[n]}));
  return list;
}
function colorOf(name){
  const c = S.d.clients.find(x => x.name === name);
  if (c && c.color) return c.color;
  if (DEFAULT_COLORS[name]) return DEFAULT_COLORS[name];
  const a = norm(name).replace(/[^a-z0-9]/g,""); const hit = S.d.clients.find(x => norm(x.name).replace(/[^a-z0-9]/g,"") === a); if (hit && hit.color) return hit.color;
  const k = Object.keys(DEFAULT_COLORS).find(n => name && (n.startsWith(name) || name.startsWith(n) || norm(n).replace(/[^a-z0-9]/g,"") === a));
  return k ? DEFAULT_COLORS[k] : "#8A8A84";
}
/* Espace client (Matis, 26/11/2026) : sur la page d’un client, les vues reprises (agenda, tournages, rushs, idées…) ne montrent que lui */
const esC = () => S.view === "espaces" ? (S.ui.esClient || "") : "";
const esReal = name => !!name && name !== AGENCE && S.d.clients.some(c => c.name === name && !c.archived);
function openEspace(name, tab){ S.ui.esClient = name; S.ui.esTab = tab || "apercu"; remember(); if ($("#overlay").classList.contains("open")) closeModal(); const h = "#espaces/" + encodeURIComponent(name); if (location.hash !== h) location.hash = h; else render(); }
function clientTag(name){ const s = el("span","cl"); const d = el("span","dot"); d.style.setProperty("--c", colorOf(name)); s.append(d, el("span",null,name||""));
  // Un clic sur le nom ouvre l’espace du client (sauf sur sa propre page)
  if (esReal(name) && canSee("espaces") && esC() !== name){ s.classList.add("cl-go"); s.title = "Ouvrir l’espace " + name; s.onclick = e => { e.stopPropagation(); e.preventDefault(); openEspace(name); }; }
  return s; }

/* ---------- Écriture ---------- */
let toastT = null;
function toast(msg){ let t = $(".toast"); if (!t){ t = el("div","toast"); document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200); }
function writable(){ return !!S.db && S.canWrite !== false; }
async function save(col, id, body, opts){
  if (!writable()) { toast("Consultation seule : demande l’accès Contributeur à Gabriel."); throw new Error("ro"); }
  const data = Object.assign({}, body, { updatedAt: new Date().toISOString(), updatedBy: S.me || "" });
  try {
    if (id && opts && opts.merge) await S.db.collection(col).doc(id).update(data);
    else if (id) await S.db.collection(col).doc(id).set(data);
    else { data.createdAt = data.updatedAt; data.createdBy = S.me || ""; const ref = S.db.collection(col).doc(); await ref.set(data); return ref.id; }
    return id;
  } catch(x){
    if (x && x.code === "invalid_argument" && S.canWrite == null){ S.canWrite = false; toast("Consultation seule : demande l’accès Contributeur à Gabriel."); }
    else toast("Enregistrement impossible pour l’instant. Réessaie dans un moment.");
    throw x;
  }
}
const patch = (col, id, body) => save(col, id, body, {merge:true});
async function remove(col, id){
  if (!writable()) return;
  try { await S.db.collection(col).doc(id).delete(); toast("Supprimé."); }
  catch(x){ toast("Suppression impossible pour l’instant."); throw x; }
}
const strip = o => { const c = Object.assign({}, o); delete c.id; return c; };

/* ---------- Retour du téléphone (glisser depuis le bord gauche, bouton retour Android) ----------
   Chaque conversation, fenêtre, menu ou visionneuse ouverte ajoute une étape à l’historique :
   le geste retour la referme au lieu de quitter la page. */
const BK_STACK = []; let CONV_L = 0, LAYER_N = 0, LAYER_IGN = 0, LAST_HASH = location.hash;
/* Fermer une fenêtre revient en arrière dans l'historique : on garde la position de la page telle quelle (sinon elle remontait en haut, 01/12/2026) */
try { history.scrollRestoration = "manual"; } catch(e){}
function layerOpen(fn){ const id = ++LAYER_N; BK_STACK.push({ id, fn, h: location.hash }); if (window.GCX_layers) GCX_layers(); try { history.pushState({ gcL: id }, "", location.href); } catch(e){} return id; }
let BK_PENDING = null, BK_RES = null; // une navigation demandée pendant qu’une étape se referme attend qu’elle soit retirée de l’historique
function layerClose(id){ const i = BK_STACK.findIndex(L => L.id === id); if (i < 0) return; const L = BK_STACK.splice(i, 1)[0]; if (window.GCX_layers) GCX_layers();
  if (!BK_PENDING) BK_PENDING = new Promise(r => { BK_RES = r; });
  setTimeout(() => { if (location.hash === L.h && history.state && history.state.gcL === id){ LAYER_IGN++; history.back(); setTimeout(bkDone, 400); } else bkDone(); }, 0); }
function bkDone(){ if (BK_RES){ const r = BK_RES; BK_RES = null; BK_PENDING = null; r(); } }
document.addEventListener("click", e => { if (!BK_PENDING || e.defaultPrevented) return; const a = e.target.closest && e.target.closest("a[href^='#']"); if (!a) return; e.preventDefault(); const h = a.getAttribute("href"); BK_PENDING.then(() => { location.hash = h; }); });
window.addEventListener("popstate", e => {
  if (LAYER_IGN){ LAYER_IGN--; bkDone(); return; }
  const cur = (e.state && e.state.gcL) || 0; let n = 0;
  while (BK_STACK.length && BK_STACK[BK_STACK.length - 1].id > cur){ const L = BK_STACK.pop(); n++; try { L.fn(); } catch(x){ console.error(x); } }
  if (cur && !BK_STACK.some(L => L.id === cur)) history.back(); // étape déjà refermée par un bouton : on la saute
});
/* ---------- Fenêtres et formulaires ---------- */
let MODAL_L = 0;
function openModal(build){ const m = $("#modal"); m.textContent = ""; m.className = "modal"; build(m); $("#overlay").classList.add("open"); if (!MODAL_L) MODAL_L = layerOpen(() => { MODAL_L = 0; $("#overlay").classList.remove("open"); }); const f = m.querySelector("input:not([type=checkbox]),select,textarea,button");
  /* Téléphone : on ne saute plus sur une liste déroulante ou une date à l'ouverture ; seul un champ texte en tête reçoit le clavier (01/12/2026) */
  if (f && matchMedia("(pointer:coarse)").matches){ if (f.matches("input[type=text],input:not([type]),textarea") && !f.value) f.focus(); return; }
  if (f) f.focus(); }
/* Téléphone : balayer une fenêtre vers le bas la ferme, comme sur iPhone (01/12/2026). Seulement quand son contenu est tout en haut, pour ne pas gêner le défilement. */
(function(){ const m = document.getElementById("modal"); if (!m) return; let y0 = null, dy = 0, from = 0;
  m.addEventListener("touchstart", e => { if (!$("#overlay").classList.contains("open") || m.scrollTop > 0 || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { y0 = null; return; } y0 = e.touches[0].clientY; from = Date.now(); dy = 0; }, { passive: true });
  m.addEventListener("touchmove", e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy < 0 || m.scrollTop > 0){ dy = 0; m.style.transform = ""; return; } if (e.cancelable) e.preventDefault(); /* la page derrière ne défile plus avec le doigt */ m.style.transition = "none"; m.style.transform = "translateY(" + dy + "px)"; }, { passive: false });
  m.addEventListener("touchend", () => { if (y0 == null) return; y0 = null; m.style.transition = "transform .2s ease-out";
    const fast = dy > 60 && Date.now() - from < 250;
    if (dy > 120 || fast){ m.style.transform = "translateY(100%)"; setTimeout(() => { m.style.transform = ""; m.style.transition = ""; const c = m.querySelector(".actions .btn:not(.lemon):not(.danger)"); if (c && /Annuler|Fermer/.test(c.textContent)) c.click(); else closeModal(); }, 180); }
    else { m.style.transform = ""; setTimeout(() => { m.style.transition = ""; }, 220); } }, { passive: true }); })();
function closeModal(){ $("#overlay").classList.remove("open"); if (MODAL_L){ const id = MODAL_L; MODAL_L = 0; layerClose(id); } }
/* Fenêtre : se ferme seulement si le clic commence ET finit sur le fond (une sélection de texte lâchée hors de la fenêtre ne la ferme plus).
   Entrée = bouton principal de la fenêtre (Enregistrer, Créer…) ; Maj + Entrée = retour à la ligne dans un texte long. */
let OV_DOWN = false;
$("#overlay").addEventListener("pointerdown", e => { OV_DOWN = e.target.id === "overlay"; });
$("#overlay").addEventListener("click", e => { if (e.target.id === "overlay" && OV_DOWN) closeModal(); OV_DOWN = false; });
$("#modal").addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.shiftKey || e.altKey || e.isComposing || e.defaultPrevented) return;
  const t = e.target; if (!t || t.tagName === "BUTTON" || t.tagName === "A" || t.isContentEditable || (t.type && /^(checkbox|radio|file|submit|button)$/.test(t.type))) return;
  if (t.closest && t.closest("[data-enter-own]")) return;
  // Listes « un par ligne » : Entrée garde son retour à la ligne
  if (t.tagName === "TEXTAREA"){ const lab = t.closest("label"); if (/par ligne/i.test((t.placeholder || "") + " " + (lab ? lab.textContent : ""))) return; }
  const ok = [...$("#modal").querySelectorAll(".actions .lemon, .actions .solid, .actions button[type=submit]")].filter(b => !b.disabled && b.offsetParent).pop();
  if (!ok) return; e.preventDefault(); ok.click();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

/* fields: [{k,label,type:text|textarea|date|time|select|check|number|who|list, options, list, half, ph}] */
function openForm(o){
  ITEM_FOR_TASK = null;
  /* Téléphone : formulaire façon Calendrier d'iPhone (01/12/2026) : Annuler / Enregistrer en haut, intitulé en grand, réglages en lignes « libellé | valeur », options rares repliées */
  const IOS = matchMedia("(pointer:coarse) and (max-width:640px)").matches;
  openModal(m => {
    if (IOS) m.classList.add("ios-form");
    const t = el("h3", null, o.title); t.id = "mtitle"; m.appendChild(t);
    if (o.intro && !IOS) m.appendChild(el("p","muted", o.intro));
    const f = el("form","form"); f.noValidate = true;
    let grp = null, more = null; const firstText = IOS && o.fields[0] && !o.fields[0].type && !o.fields[0].list ? o.fields[0].k : "";
    const v = Object.assign({}, o.values || {});
    const inputs = {};
    let row = null;
    o.fields.forEach((fd, i) => {
      let inp;
      const id = "f-" + (o.key || "x") + "-" + fd.k;
      if (fd.type === "textarea"){ inp = el("textarea"); inp.rows = fd.rows || 3; inp.value = v[fd.k] || ""; }
      else if (fd.type === "select"){ inp = el("select"); (fd.options||[]).forEach(x => { const op = el("option", null, Array.isArray(x) ? x[1] : x); op.value = Array.isArray(x) ? x[0] : x; inp.appendChild(op); }); inp.value = v[fd.k] != null ? v[fd.k] : ((fd.options||[])[0] && (Array.isArray(fd.options[0]) ? fd.options[0][0] : fd.options[0])); }
      else if (fd.type === "check"){ inp = el("input"); inp.type = "checkbox"; inp.checked = !!v[fd.k]; }
      else if (fd.type === "files"){ inp = filesField(v[fd.k] || [], id); }
      else if (fd.type === "who"){ inp = el("div","chips"); const set = new Set(v[fd.k] || []), gens = fd.options || PEOPLE; inp._get = () => gens.filter(p => set.has(p)); gens.forEach(p => { const b = el("button","chip",p); b.type = "button"; b.setAttribute("aria-pressed", String(set.has(p))); b.onclick = () => { set.has(p) ? set.delete(p) : set.add(p); b.setAttribute("aria-pressed", String(set.has(p))); }; inp.appendChild(b); }); }
      else { inp = el("input"); inp.type = fd.type || "text"; inp.value = v[fd.k] != null ? v[fd.k] : ""; if (fd.ph) inp.placeholder = fd.ph; if (fd.list){ const dl = el("datalist"); dl.id = id+"-l"; fd.list.forEach(x => { const op = el("option"); op.value = x; dl.appendChild(op); }); f.appendChild(dl); inp.setAttribute("list", dl.id); } }
      if (fd.type !== "who" && fd.type !== "files") inp.id = id;
      inputs[fd.k] = inp;
      let lab;
      if (fd.type === "check"){ lab = el("label","inline"); lab.append(inp, document.createTextNode(fd.label)); }
      else if (fd.type === "files"){ lab = el("div","form-who"); const s = el("div",null,fd.label); s.style.cssText = "font-size:13px;font-weight:600;margin-bottom:5px"; lab.append(s, inp); }
      else if (fd.type === "who"){ lab = el("div","form-who"); const s = el("div",null,fd.label); s.style.cssText = "font-size:13px;font-weight:600;margin-bottom:5px"; lab.append(s, inp); }
      else { lab = el("label", null, fd.label); lab.htmlFor = id; lab.appendChild(inp); }
      if (IOS){
        if (fd.k === firstText){ inp.classList.add("ios-title"); inp.placeholder = fd.ph || fd.label; inp.setAttribute("aria-label", fd.label); f.appendChild(inp); return; }
        if (lab.tagName === "LABEL" && lab.firstChild && lab.firstChild.nodeType === 3) lab.firstChild.textContent = lab.firstChild.textContent.replace(/\s*\([^)]*\)\s*$/, "");
        if (fd.type === "textarea" || fd.type === "who" || fd.type === "files") lab.classList.add("ios-wide");
        if (fd.more){ if (!more){ more = el("details","ios-more"); more.appendChild(el("summary",null,"Plus d’options")); more._g = el("div","ios-group"); more.appendChild(more._g); f.appendChild(more); } more._g.appendChild(lab); return; }
        if (!grp || more){ grp = el("div","ios-group"); f.appendChild(grp); } grp.appendChild(lab); return; }
      if (fd.half){ if (!row){ row = el("div","row2"); f.appendChild(row); row.appendChild(lab); } else { row.appendChild(lab); row = null; } }
      else { row = null; f.appendChild(lab); }
    });
    const err = el("div","err"); f.appendChild(err);
    const act = el("div","actions");
    if (o.onDelete && writable()){
      const del = el("button","btn danger left","Supprimer"); del.type = "button"; let armed = false;
      del.onclick = async () => { if (!armed){ armed = true; del.textContent = "Confirmer la suppression"; del.classList.add("armed"); err.textContent = "La ligne sera supprimée pour toute l’équipe."; return; } del.disabled = true; try { await o.onDelete(); closeModal(); } catch(x){ del.disabled = false; } };
      act.appendChild(del);
    }
    if (o.extra && writable()){ const xb = el("button","btn left", o.extra[0]); xb.type = "button"; xb.onclick = o.extra[1]; act.appendChild(xb); }
    const cancel = el("button","btn","Annuler"); cancel.type = "button"; cancel.onclick = () => o.onCancel ? o.onCancel() : closeModal();
    const ok = el("button","btn solid", o.okLabel || "Enregistrer"); ok.type = "submit";
    if (!writable()) ok.disabled = true;
    act.append(cancel, ok); f.appendChild(act);
    if (IOS){ const bar = el("div","ios-bar"); const c2 = el("button","ios-b","Annuler"); c2.type = "button"; c2.onclick = cancel.onclick;
      const o2 = el("button","ios-b ok", o.okLabel || (o.values && o.values.id ? "OK" : "Ajouter")); o2.type = "button"; o2.disabled = ok.disabled; o2.onclick = () => { const go = () => f.requestSubmit ? f.requestSubmit() : ok.click(); const a = document.activeElement;
        /* le clavier se ferme d'abord, puis la fenêtre : plus de saut ni d'écran noir (01/12/2026) */
        if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ a.blur(); setTimeout(go, 280); } else go(); };
      c2.onclick = () => { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ a.blur(); setTimeout(cancel.onclick, 280); } else cancel.onclick(); };
      bar.append(c2, t, o2); m.insertBefore(bar, m.firstChild); cancel.style.display = ok.style.display = "none"; if (!act.querySelector(".btn:not([style*='none'])")) act.style.display = "none"; }
    f.onsubmit = async ev => {
      ev.preventDefault(); err.textContent = "";
      const out = {};
      o.fields.forEach(fd => { const inp = inputs[fd.k]; out[fd.k] = fd.type === "check" ? inp.checked : (fd.type === "who" || fd.type === "files") ? inp._get() : fd.type === "number" ? (inp.value === "" ? "" : Number(inp.value)) : inp.value.trim(); });
      for (const fd of o.fields){ if (fd.req && !out[fd.k]){ err.textContent = fd.req; inputs[fd.k].focus && inputs[fd.k].focus(); return; } }
      if (f.querySelector(".files[data-busy='1']")){ err.textContent = "Attends la fin de l’envoi du fichier."; return; }
      ok.disabled = true;
      try { await o.onSave(out); closeModal(); toast(o.done || "Enregistré."); }
      catch(x){ ok.disabled = false; }
    };
    if (o.onChange) f.addEventListener("change", e => o.onChange(inputs, e));
    m.appendChild(f);
  });
}
/* Fichiers joints (capacité assets) */
const fmtSize = n => !n ? "" : n < 1024*1024 ? Math.max(1, Math.round(n/1024))+" ko" : (n/1024/1024).toFixed(1).replace(".",",")+" Mo";
const fileUrl = f => f.url || ("/_blob/" + f.id);
function filesList(files){
  if (!files || !files.length) return "";
  const w = el("div","files");
  files.forEach(f => { const r = el("div","fl"); const a = el("a",null,(f.name||"Fichier")); a.href = fileUrl(f); a.target = "_blank"; a.rel = "noopener"; r.append(a, el("span","sz",fmtSize(f.size))); w.appendChild(r); });
  return w;
}
function filesField(initial, id){
  const w = el("div","files"); let list = initial.slice(); const box = el("div","files");
  const draw = () => { box.textContent = ""; list.forEach((f, i) => { const r = el("div","fl"); const a = el("a",null,(f.name||"Fichier")); a.href = fileUrl(f); a.target = "_blank"; a.rel = "noopener"; const x = el("button",null,"×"); x.type = "button"; x.title = "Retirer ce fichier"; x.setAttribute("aria-label","Retirer "+(f.name||"le fichier")); x.onclick = () => { list.splice(i,1); draw(); }; r.append(a, el("span","sz",fmtSize(f.size)), x); box.appendChild(r); }); };
  draw(); w.appendChild(box);
  const msg = el("div","muted"); msg.style.fontSize = "13px";
  if (!S.assets){ msg.textContent = "Ajout de fichiers indisponible ici (accès Contributeur nécessaire)."; w.appendChild(msg); }
  else {
    const inp = el("input"); inp.type = "file"; inp.multiple = true; inp.id = id; inp.setAttribute("aria-label","Ajouter un fichier");
    inp.onchange = async () => {
      const picked = Array.from(inp.files || []); if (!picked.length) return;
      w.dataset.busy = "1"; inp.disabled = true;
      for (const file of picked){
        if (file.size > 280*1024*1024){ msg.textContent = file.name+" : trop lourd (280 Mo au plus)."; continue; }
        msg.textContent = "Envoi de "+file.name+"…";
        try { const r = await S.assets.upload(file); list.push({id:r.id, url:r.url, name:file.name, type:r.contentType||file.type||"", size:r.sizeBytes||file.size}); draw(); msg.textContent = ""; }
        catch(e){ const c = e && e.code; msg.textContent = file.name+" : "+(c === "unsupported_type" ? "type de fichier refusé (images, vidéos, PDF, texte, CSV)." : c === "quota_exceeded" ? "espace de stockage plein." : c === "not_granted" ? "envoi non autorisé pour ton accès." : "envoi impossible, réessaie."); }
      }
      inp.value = ""; inp.disabled = false; delete w.dataset.busy;
    };
    const pk = el("div","pick"); pk.appendChild(inp); w.append(pk, msg);
  }
  w._get = () => list.slice();
  return w;
}
function openFacts(o){
  openModal(m => {
    const t = el("h3", null, o.title); t.id = "mtitle"; m.appendChild(t);
    if (o.client) m.appendChild(clientTag(o.client));
    const it = ITEM_FOR_TASK; ITEM_FOR_TASK = null; const qk = (o.quick || []).slice(); if (it){ const tk = itemTaskOf(it); qk.push([tk ? "Déjà en tâche (" + quiTxt(tk) + ")" : "En faire une tâche", () => tk ? openTask(tk) : itemToTask(it)]); }
    if (qk.length && writable()){ const q = el("div","quick"); qk.forEach(([label, fn]) => { const b = el("button","btn sm", label); b.onclick = fn; q.appendChild(b); }); m.appendChild(q); }
    const dl = el("dl","facts");
    o.facts.forEach(([k,v]) => { if (v == null || v === "") return; dl.append(el("dt",null,k)); const dd = el("dd"); if (v instanceof Node) dd.appendChild(v); else dd.textContent = v; dl.append(dd); });
    m.appendChild(dl);
    const act = el("div","actions");
    // Supprimer directement depuis la fiche (deux clics : Supprimer puis Confirmer)
    // o.deletes : plusieurs boutons de suppression (ex. « Supprimer ce jour » et « Supprimer la série » d'un événement répété)
    if (writable()) (o.deletes || (o.onDelete ? [["Supprimer", o.onDelete]] : [])).forEach(([label, fn]) => { const del = el("button","btn danger left",label); del.type = "button"; let armed = false;
      del.onclick = async () => { if (!armed){ armed = true; del.textContent = "Confirmer"; del.classList.add("armed"); setTimeout(() => { armed = false; del.textContent = label; del.classList.remove("armed"); }, 4000); return; }
        del.disabled = true; try { await fn(); closeModal(); } catch(x){ del.disabled = false; } };
      act.appendChild(del); });
    const close = el("button","btn","Fermer"); close.onclick = closeModal; act.appendChild(close);
    if (o.onEdit && writable()){ const e = el("button","btn solid","Modifier"); e.onclick = o.onEdit; act.appendChild(e); }
    m.appendChild(act);
  });
}
const linkNode = (href, label) => { if (!/^https?:\/\//.test(href||"")) return href || ""; const a = el("a", null, label || "Ouvrir"); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };

/* ---------- Règles métier ---------- */
function lateDays(date){ if (!isISO(date)) return 0; const n = diffDays(date, today()); return n > 0 ? n : 0; }
function lateClass(n){ return n >= 14 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0; }
function latePill(n){ if (!n) return el("span"); return el("span","pill l"+(lateClass(n)||"0"), n+" j"); }
const openTasks = () => S.d.tasks.filter(t => !t.done);
// Personnes d’une tâche : « who » (la première) et « whos » (toutes), plusieurs personnes possibles (Matis, 07/12/2026)
const quiT = t => [...new Set([t && t.who, ...((t && Array.isArray(t.whos)) ? t.whos : [])].map(x => String(x || "").trim()).filter(Boolean))];
const quiTxt = t => quiT(t).join(", ") || "À attribuer";

/* Commercial : rythme J+3, J+7, J+14, J+30 */
function relanceN(r){ const m = /(\d+)\s*sur\s*4/.exec(r||""); return m ? Number(m[1]) : 0; }
function stamp(txt){ return fmtFR(today()) + " : " + txt; }
function coNoAnswer(c){
  const n = relanceN(c.relance) + 1;
  const j0 = isISO(c.j0) ? c.j0 : today();
  if (n > 4) return { stage:"à clore", relance:"4 sur 4", nextAction:"Envoyer le message de clôture", nextDate:today(), lastContact:stamp("pas de réponse (4e relance)"), j0 };
  let d = addDays(j0, CADENCE[n-1]); if (d < today()) d = today();
  return { relance:n+" sur 4", nextAction:"Relance "+(n+1 <= 4 ? n+1 : 4)+" sur 4", nextDate:d, lastContact:stamp("pas de réponse (relance "+n+")"), j0 };
}
function coQuote(c){ return { stage:"proposition envoyée", j0:today(), relance:"0 sur 4", nextAction:"Relance 1 sur 4", nextDate:addDays(today(),3), lastContact:stamp("devis envoyé") }; }
function coNotInterested(c){ return { stage:"pas intéressé, à recontacter", relance:"", nextAction:"Reprendre contact", nextDate:addMonths(today(),6), lastContact:stamp("pas intéressé") }; }
function coSigned(c){ return { kind:"Client", stage:"signé", relance:"", nextAction:"Démarrage (P2)", nextDate:nextWorkday(today()), lastContact:stamp("signé") }; }

/* Éditorial agence : colonnes calculées (mêmes règles que le tableau) */
function weekType(){ const m = S.d.meta.find(x => x.id === "semaine-type"); return m || null; }
function postStory(p){ const w = weekType(); if (!w || !w.days) return ""; const d = w.days.find(x => norm(x.day) === norm(dow(p.date))); return d ? d.story : ""; }
function postRepost(p){ return p.type === "Réel" ? "Film complet de " + (p.client||"") : p.type === "Vidéo publicitaire" ? "Résultat à publier sous 4 semaines" : ""; }
function postWho(p){ return p.type === "Carrousel" ? "Clara" : "Matis"; }
function postDue(p){ return p.type === "Carrousel" ? "" : addDays(p.date, -7); }
const POST_DONE = ["Monté","Relu","Programmé","Publié"];
function postLate(p){ const d = postDue(p); return d && d < today() && !POST_DONE.includes(p.status); }

/* Calendrier clients : date de préparation */
function leadOf(client){ const c = S.d.clients.find(x => x.name === client); return (c && Number(c.leadWeeks)) || 3; }
function prepBy(e){ return isISO(e.date) ? addDays(e.date, -7*leadOf(e.client)) : ""; }

/* ---------- Agenda : tous les calques ---------- */
// Couleur de chaque catégorie dans les pastilles « Afficher » de l'agenda
const AG_CHIP = { "Tournage":"#C6FF33", "Éditorial":"#5AC8FA", "Maroudeur":"#C49BFF", "Rendez-vous":"#FF9F5A", tasks:"#F5D04C", relances:"#FF6B8B", cevents:"#4CD9A0", keydates:"#7AA7FF", posts:"#EEEAE2", edito:"#5AC8FA", publi:"#2E8BFF" };
// Calendrier éditorial = toutes les fiches de contenu datées (idées sans rush grisées, en pointillés) ; Calendrier de publication = fiches Datée et après
const LAYERS = [["events","Événements"],["tasks","Tâches"],["relances","Relances"],["cevents","Temps forts clients"],["keydates","Dates clés"],["edito","Calendrier éditorial"],["publi","Calendrier de publication"],["posts","Com de l’agence"]];
const AGENCE = "Agence Gacolet";
/* Heures, durée, répétition et plusieurs jours des événements de l'agenda (comme Google Agenda) */
const REPEAT_L = { none:"Ne se répète pas", daily:"Tous les jours", weekdays:"Du lundi au vendredi", weekly:"Chaque semaine", monthly:"Chaque mois" };
const tmin = t => { const x = String(t || "").match(/^(\d{1,2}):(\d{2})/); return x ? Number(x[1]) * 60 + Number(x[2]) : null; };
const tstr = n => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
function evDur(e){ const a = tmin(e.time), b = tmin(e.end); return a != null && b != null && b > a ? b - a : 60; }
// Jours où un événement apparaît : répétitions (autour du mois affiché) et chaque jour d'un événement sur plusieurs jours
function evOccur(e){
  const span = isISO(e.endDate) && e.endDate > e.date ? Math.round((parseISO(e.endDate) - parseISO(e.date)) / 864e5) : 0, starts = [];
  if (!e.repeat || e.repeat === "none") starts.push(e.date);
  else { const c = agCursor(), lo = iso(new Date(c.getFullYear(), c.getMonth() - 1, 1)), hi = iso(new Date(c.getFullYear(), c.getMonth() + 3, 0)), until = isISO(e.until) ? e.until : "9999-12-31", d0 = parseISO(e.date);
    let d = new Date(d0), n = 0, mo = 0;
    while (n++ < 4000){ const k = iso(d); if (k > until || k > hi) break; if (k >= addDays(lo, -span) && !(e.skip || []).includes(k)) starts.push(k);
      if (e.repeat === "daily") d.setDate(d.getDate() + 1); else if (e.repeat === "weekly") d.setDate(d.getDate() + 7);
      else if (e.repeat === "weekdays"){ do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6); }
      else if (e.repeat === "monthly"){ mo++; d = new Date(d0.getFullYear(), d0.getMonth() + mo, d0.getDate()); } else break; } }
  const out = []; starts.forEach(st => { for (let i = 0; i <= span; i++) out.push({ date: addDays(st, i), occ: st, multi: span > 0, first: i === 0, last: i === span }); }); return out;
}
function agendaItems(){
  const L = new Set(S.ui.agLayers), out = [];
  if (L.has("events")) S.d.events.forEach(e => { if (!S.ui.agTypes.includes(e.type) || !isISO(e.date)) return; const rec = e.repeat && e.repeat !== "none";
    evOccur(e).forEach(o => out.push({k:"events", date:o.date, occ:o.occ, multi:o.multi, time: o.multi && !o.first ? "" : e.time||"", end: o.multi ? "" : e.end||"", client:e.client, label:e.title||e.type, who:e.who||[], ref:e,
      cls:"ev t-"+e.type+" s-"+(e.status||"Prévu")+(o.multi ? " multi"+(o.first ? " mstart" : "")+(o.last ? " mend" : "") : "")+(rec ? " rec" : ""), meta:[e.type, e.place, rec ? REPEAT_L[e.repeat] : "", (e.files||[]).length ? plural(e.files.length,"fichier") : ""].filter(Boolean).join(", "), tag:e.status||"Prévu"})); });
  if (L.has("tasks")) openTasks().forEach(t => { if (!isISO(t.date)) return; const late = lateDays(t.date) > 0; out.push({k:"tasks", date: t.date, client:t.client, label:t.title, who:quiT(t), ref:t, cls:"ev k-task"+(late?" late":""), meta:"Tâche, "+quiTxt(t), tag:late ? lateDays(t.date)+" j de retard" : "Tâche"}); });
  if (L.has("relances")) S.d.commercial.filter(coMine).forEach(c => { if (!isISO(c.nextDate)) return; out.push({k:"relances", date:c.nextDate, client:c.company, label:c.nextAction||"Relance", who:[coOwner(c)], ref:c, cls:"ev k-relance", meta:"Commercial, "+(c.stage||""), tag:c.kind}); });
  if (L.has("cevents")) S.d.cevents.forEach(e => { if (!isISO(e.date)) return; out.push({k:"cevents", date:e.date, client:e.client, label:e.subject, who:["Clara"], ref:e, cls:"ev k-cevent", meta:"Temps fort, préparer avant le "+fmtD(prepBy(e)), tag:e.piste ? "Piste" : (e.done ? "Fait" : "Temps fort")}); });
  if (L.has("keydates")) S.d.keydates.forEach(k => { if (!isISO(k.date)) return; out.push({k:"keydates", date:k.date, client:"", label:k.label, who:[], ref:k, cls:"ev k-keydate", meta:k.forWhom||"", tag:"Date clé"}); });
  if (L.has("edito") || L.has("publi")) (S.d.idees || []).forEach(f => { if (!isISO(f.date)) return; const st = fiStatut(f), pub = fiRank(st) >= fiRank("Datée"); if (!L.has("edito") && !pub) return;
    const sans = fiRank(st) < fiRank("Rush disponible");
    out.push({k:"fiche", date:f.date, client:f.client || "", label:ideaLabel(f), who:[], ref:f, cls:"ev k-fiche" + (sans ? " sans" : "") + (pub ? " pub" : ""), meta:[st, f.format, f.dateFixe ? "date confirmée" : "date envisagée"].filter(Boolean).join(", "), tag:st}); });
  if (L.has("posts")){
    S.d.posts.forEach(p => { if (!isISO(p.date)) return; out.push({k:"posts", date:p.date, client:AGENCE, label:(p.type||"")+(p.client ? ", "+shortName(p.client) : ""), who:[postWho(p)], ref:p, cls:"ev k-post"+(postLate(p) ? " late" : ""), meta:["Com de l’agence", p.format, p.client, p.status].filter(Boolean).join(", "), tag:postLate(p) ? "Montage en retard" : p.status}); });
    S.d.edtodo.forEach(x => { if (x.done || !isISO(x.date)) return; const late = lateDays(x.date) > 0; out.push({k:"edtodo", date:x.date, client:AGENCE, label:x.title, who:x.who ? [x.who] : [], ref:x, cls:"ev k-task"+(late?" late":""), meta:"Com de l’agence, à faire"+(x.who ? ", "+x.who : ""), tag:late ? lateDays(x.date)+" j de retard" : "À faire"}); });
  }
  const AC = esC() || S.ui.agClient;
  return out.filter(i =>
    (!AC || i.client === AC || (i.k === "keydates" && (i.ref.clients||[]).some(c => c === AC || c === "Tous"))) &&
    (!S.ui.agWho || !i.who.length || i.who.includes(S.ui.agWho))
  ).sort((a,b) => (a.date+(a.time||"99")+a.k).localeCompare(b.date+(b.time||"99")+b.k));
}

/* Agenda vers tâches : un élément de l'agenda (événement, publication, temps fort...) devient une tâche, seul ou en lot */
let ITEM_FOR_TASK = null;
const itemKey = i => i.k + ":" + (i.ref && i.ref.id);
const itemTaskOf = i => S.d.tasks.find(t => t.srcKey === itemKey(i)) || null;
function itemTaskDraft(i){ const r = i.ref || {}, isPost = i.k === "posts", reel = isPost && /réel/i.test(r.type || "");
  const who0 = (i.who || []).find(w => OWNERS.includes(w)) || (reel ? "Matis" : S.me || "À attribuer");
  const what = isPost ? [r.type, r.client].filter(Boolean).join(" agence, ") : (i.label || "");
  const title = reel ? montageTitle(AGENCE, "Edit " + (r.client || i.label)) : i.k === "events" && r.type === "Tournage" ? "Tourner « " + (r.title || r.client || "") + " »" : isPost ? "Préparer « " + what + " »" : "Préparer « " + (i.label || "") + " »";
  const date = isPost && postDue(r) ? postDue(r) : i.date;
  const pole = reel || (i.k === "events" && r.type === "Tournage") ? "20" : isPost || i.k === "cevents" ? "20" : "99";
  return { who: who0, pole, client: i.client || "", date, title, note: "Depuis l’agenda : " + fmtDL(i.date) + (i.meta ? ", " + (Array.isArray(i.meta) ? i.meta.filter(Boolean).join(", ") : i.meta) : ""), done: false, srcKey: itemKey(i) }; }
function itemToTask(i){ const d = itemTaskDraft(i); closeModal();
  openForm({ key:"itt", title: "En faire une tâche", intro: "La tâche garde le lien avec l’élément de l’agenda.", values: d,
    fields:[{k:"who",label:"Qui",type:"select",options:OWNERS,half:true},{k:"pole",label:"Catégorie",type:"select",options:POLES,half:true},{k:"client",label:"Client",list:clientNames(),half:true},{k:"date",label:"Pour le",type:"date",half:true},{k:"title",label:"À faire",req:"Écris ce qu’il faut faire."},{k:"note",label:"Note",type:"textarea",rows:2}],
    onSave: out => save("tasks", null, Object.assign({}, d, out)).then(() => toast("Tâche créée pour " + out.who + ".")) }); }
function itemsToTasks(){ if (!writable()) return;
  const cur = agCursor(), mk = iso(cur).slice(0, 7), list = agendaItems().filter(i => !["tasks","relances","keydates"].includes(i.k) && (i.date || "").slice(0, 7) === mk);
  openModal(m => { const t = el("h3", null, "Passer en tâches"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted", "Éléments affichés en " + MONTHS[cur.getMonth()] + " avec les filtres actuels. Coche ceux qui deviennent une tâche chacun. Ceux déjà en tâche sont décochés."));
    if (!list.length){ m.appendChild(el("p","empty","Rien à passer en tâches ce mois-ci avec ces filtres.")); }
    const row = el("div","row2"); const lw = el("label",null,"Qui (pour toutes)"); const sw = el("select"); [["","Selon l’élément"]].concat(OWNERS.map(x => [x,x])).forEach(([v,l]) => { const o = el("option",null,l); o.value = v; sw.appendChild(o); }); lw.appendChild(sw);
    const lp = el("label",null,"Catégorie (pour toutes)"); const sp = el("select"); [["","Selon l’élément"]].concat(POLES).forEach(([v,l]) => { const o = el("option",null,l); o.value = v; sp.appendChild(o); }); lp.appendChild(sp); row.append(lw, lp); const fw = el("div","form"); fw.appendChild(row); if (list.length) m.appendChild(fw);
    const box = el("div"); box.style.cssText = "max-height:48vh;overflow:auto;margin:12px 0;display:grid;gap:6px"; const checks = [];
    list.forEach(i => { const done = !!itemTaskOf(i), d = itemTaskDraft(i); const lab = el("label","inline"); lab.style.cssText = "align-items:flex-start;gap:10px;padding:8px 10px;border:1px solid var(--line-2);border-radius:10px";
      const c = el("input"); c.type = "checkbox"; c.checked = !done; checks.push([c, i]); const txt = el("div"); txt.appendChild(el("div","ttl", d.title)); txt.appendChild(el("div","note", fmtD(i.date) + ", " + (i.client || "") + (done ? ", déjà en tâche" : "") + ", pour " + d.who + (d.date !== i.date ? " le " + fmtD(d.date) : ""))); lab.append(c, txt); box.appendChild(lab); });
    if (list.length) m.appendChild(box);
    const act = el("div","actions"); const all = el("button","btn left","Tout cocher"); all.type = "button"; all.onclick = () => { const on = checks.some(([c]) => !c.checked); checks.forEach(([c]) => c.checked = on); all.textContent = on ? "Tout décocher" : "Tout cocher"; };
    const cancel = el("button","btn","Annuler"); cancel.onclick = closeModal; const ok = el("button","btn solid","Créer les tâches");
    ok.onclick = async () => { const sel = checks.filter(([c]) => c.checked).map(([, i]) => i); if (!sel.length) return toast("Coche au moins un élément."); ok.disabled = true;
      try { for (const i of sel){ const d = itemTaskDraft(i); if (sw.value) d.who = sw.value; if (sp.value) d.pole = sp.value; await save("tasks", null, d); } closeModal(); toast(plural(sel.length, "tâche créée", "tâches créées") + "."); } catch(x){ ok.disabled = false; } };
    if (list.length) act.appendChild(all); act.append(cancel); if (list.length) act.appendChild(ok); m.appendChild(act); }); }
function openItem(i){
  ITEM_FOR_TASK = i.k !== "tasks" && i.k !== "relances" && i.k !== "edtodo" ? i : null;
  if (i.k === "events") return openEvent(i.ref, i.occ);
  if (i.k === "tasks") return openTask(i.ref);
  if (i.k === "relances") return openCommercial(i.ref);
  if (i.k === "cevents") return openCevent(i.ref);
  if (i.k === "keydates") return openKeydate(i.ref);
  if (i.k === "posts") return openPost(i.ref);
  if (i.k === "edtodo") return editEdTodo(i.ref);
  if (i.k === "fiche") return editIdee(i.ref);
}

/* ---------- Fiches et formulaires par type ---------- */
const clientNames = () => clientsAll().map(c => c.name);

/* Événements de l'agenda */
function openEvent(e, occ){
  const d = occ || e.date, rec = e.repeat && e.repeat !== "none", me = S.me || "", rs = e.rsvp || {};
  const quick = [["Passer en Fait", () => patch("events", e.id, {status:"Fait"}).then(closeModal)],["Passer en Annulé", () => patch("events", e.id, {status:"Annulé"}).then(closeModal)]];
  // Plus de « Je viens / Je ne viens pas » (retiré à la demande de Matis, 01/12/2026) : les invités sont simplement listés
  const deletes = rec ? [["Supprimer ce jour", () => patch("events", e.id, { skip: [...new Set((e.skip || []).concat(d))] })], ["Supprimer la série", () => remove("events", e.id)]] : [["Supprimer", () => remove("events", e.id)]];
  const when = fmtDL(d) + " " + (d || "").slice(0, 4) + (e.time ? ", " + fmtTime(e.time) + (e.end ? " – " + fmtTime(e.end) : "") : "") + (isISO(e.endDate) && e.endDate > e.date ? ", jusqu’au " + fmtDL(e.endDate) : "");
  const rem = { "10":"10 min avant", "30":"30 min avant", "60":"1 h avant", "1440":"La veille" }[String(e.reminder || "")] || "";
  const answers = (e.who || []).join(", ");
  openFacts({ title: e.title || e.type, client: e.client,
    facts: [["Date", when],["Répétition", rec ? REPEAT_L[e.repeat] + (isISO(e.until) ? " jusqu’au " + fmtDL(e.until) : "") : ""],["Type", e.type],["Invités", answers],["Rappel", rem],["Statut", e.status||"Prévu"],["Lieu", e.place],["Note", e.note],["Fichiers", filesList(e.files)]],
    quick, deletes,
    onEdit: () => editEvent(e) });
}
function editEvent(e){
  openForm({ key:"ev", title: e.id ? "Modifier l’événement" : "Nouvel événement", values: Object.assign({type:"Tournage", status:"Prévu", who:[]}, e),
    /* Intitulé en premier : on écrit, le reste est déjà rempli (01/12/2026) */
    fields: [{k:"title",label:"Intitulé",ph:"Ex. 3 réels chantier, soirée d’ouverture"},
      {k:"client",label:"Client",type:"select",options:[["","Choisir un client"]].concat(clientNames().map(n=>[n,n])),half:true,req:"Choisis un client."},{k:"type",label:"Type",type:"select",options:EV_TYPES,half:true},
      {k:"date",label:"Date",type:"date",half:true,req:"Indique une date."},{k:"endDate",label:"Jusqu’au (sur plusieurs jours)",type:"date",half:true,more:true},
      {k:"time",label:"Heure de début (facultatif)",type:"time",half:true},{k:"end",label:"Heure de fin",type:"time",half:true},
      {k:"who",label:"Qui (invités : ils reçoivent une notification)",type:"who"},
      {k:"place",label:"Lieu",half:true,ph:"Adresse ou ville"},{k:"note",label:"Note",type:"textarea"},
      {k:"status",label:"Statut",type:"select",options:EV_STATUS,half:true,more:true},
      {k:"repeat",label:"Répétition",type:"select",options:Object.entries(REPEAT_L),half:true,more:true},{k:"until",label:"Répéter jusqu’au (facultatif)",type:"date",half:true,more:true},
      {k:"reminder",label:"Rappel",type:"select",options:[["","Aucun"],["10","10 min avant"],["30","30 min avant"],["60","1 h avant"],["1440","La veille"]],half:true,more:true},
      {k:"files",label:"Fichiers (feuille de tournage, devis, photos…)",type:"files",more:true}],
    onCancel: () => e.id ? openEvent(e) : closeModal(),
    onDelete: e.id ? () => remove("events", e.id) : null,
    onSave: out => save("events", e.id || null, Object.assign(e.id ? strip(e) : {}, out)).then(id => { tgFromEvent(e.id || id, out); return id; }) });
}

/* Tâches */
function openTask(t){
  openFacts({ title: t.title, client: t.client,
    facts: [["Qui", quiTxt(t)],["Catégorie", POLE[poleOf(t)] || t.pole],["À rendre le", t.date ? fmtDL(t.date)+" "+t.date.slice(0,4) : "Sans date"],["À poster le", isISO(t.postDate) ? fmtDL(t.postDate)+" "+t.postDate.slice(0,4)+(t.client ? ", dans le calendrier éditorial de "+t.client : "") : ""],["Retard", lateDays(t.date) && !t.done ? lateDays(t.date)+" jours" : ""],["Fait", t.done ? "Oui, le "+fmtFR(t.doneAt) : ""],["Note", t.note]],
    quick: t.done ? [["Rouvrir la tâche", () => patch("tasks", t.id, {done:false, doneAt:""}).then(closeModal)]] :
      [["C’est fait", () => patch("tasks", t.id, {done:true, doneAt:today()}).then(() => { closeModal(); toast("Tâche faite."); })],
       ["Décaler à demain", () => patch("tasks", t.id, {date:addDays(today(),1)}).then(closeModal)],
       ["Décaler d’une semaine", () => patch("tasks", t.id, {date:addDays(isISO(t.date) && t.date > today() ? t.date : today(),7)}).then(closeModal)]],
    onDelete: () => remove("tasks", t.id),
    onEdit: () => editTask(t) });
}
/* Message privé « Nouvelle tâche » avec bouton « Aller à la tâche » */
async function taskNotify(id, b, isNew){
  const me = S.me || "Gabriel", dest = quiT(b).filter(to => to !== me && (S.team || []).some(x => x.name === to && x.role));
  if (!id || !dest.length) { toast(quiT(b).includes(me) && quiT(b).length === 1 ? "Tâche pour toi : pas de message envoyé." : "Personne à prévenir introuvable : pas de message envoyé."); return; }
  const txt = (isNew ? "Nouvelle tâche pour toi : " : "Tâche mise à jour : ") + b.title + (b.client ? " (" + b.client + ")" : "") + (isISO(b.date) ? ", à rendre le " + fmtDL(b.date) : "") + (quiT(b).length > 1 ? "\nAvec " + quiT(b).join(", ") : "") + (b.note ? "\n" + b.note : "");
  const recus = [];
  for (const to of dest){ const k = dmKey(me, to); try { await save("messages", null, { ch: k, who: me, text: txt, task: id, at: new Date().toISOString() }); S.ui.dmOpen = [...new Set((S.ui.dmOpen || []).concat(k))]; recus.push(to); } catch(e){} }
  remember(); if (recus.length) setTimeout(() => toast(recus.join(", ") + (recus.length > 1 ? " ont reçu" : " a reçu") + " un message privé."), 1200);
}
function goTask(id){
  go("taches"); let n = 0;
  const tryOpen = () => { const t = (S.d.tasks || []).find(x => x.id === id); if (t) return openTask(t); if (++n < 30) setTimeout(tryOpen, 100); else toast("Tâche introuvable : elle a peut-être été supprimée."); };
  setTimeout(tryOpen, 60);
}
function editTask(t){
  openForm({ key:"ta", title: t.id ? "Modifier la tâche" : "Nouvelle tâche", intro: t.id ? "" : "Intitulé « Verbe + livrable ». Plusieurs personnes possibles.",
    values: Object.assign({}, t, {pole: poleOf(t), whos: quiT(t).length ? quiT(t).filter(n => PEOPLE.includes(n)) : [S.ui.tWho && S.ui.tWho !== "Tous" && S.ui.tWho !== "Terminées" ? S.ui.tWho : S.me].filter(Boolean)}),
    /* « À faire » en premier : on écrit la tâche tout de suite, le reste est déjà rempli (01/12/2026) */
    fields: [{k:"title",label:"À faire",req:"Écris ce qu’il faut faire.",ph:"Ex. Monter les 3 réels KR"},
      {k:"whos",label:"Qui",type:"who",options:PEOPLE},{k:"client",label:"Client",list:clientNames(),half:true},
      {k:"pole",label:"Catégorie",type:"select",options:POLES,half:true,more:true},
      {k:"date",label:"À rendre le",type:"date",half:true},{k:"postDate",label:"À poster le (date de la fiche du contenu)",type:"date",half:true,more:true},
      {k:"note",label:"Note",type:"textarea"},{k:"done",label:"Fait",type:"check"}].concat(OWNERS.length > 1 ? [{k:"notify",label:"Prévenir par message privé",type:"check"}] : []),
    onCancel: () => t.id ? openTask(t) : closeModal(),
    onDelete: t.id ? () => remove("tasks", t.id) : null,
    onSave: out => { const notify = out.notify; delete out.notify; const b = Object.assign(t.id ? strip(t) : {}, out); delete b.notify; b.doneAt = out.done ? (t.doneAt || today()) : "";
      b.whos = out.whos || []; b.who = b.whos[0] || "À attribuer";
      if (isISO(b.postDate) && !String(b.client || "").trim()) { toast("Indique le client : la date de publication va sur la fiche du contenu, dans son calendrier."); throw new Error("client"); }
      if (isISO(b.postDate) && isISO(b.date) && b.postDate < b.date) toast("Attention : la publication tombe avant la date de rendu.");
      return save("tasks", t.id || null, b).then(id => { if (notify) taskNotify(id || t.id, b, !t.id); if (isISO(b.postDate)) setTimeout(() => toast("Fiche du contenu datée du " + fmtD(b.postDate) + " (calendrier de publication de " + b.client + ")."), 60); }); } });
}

/* Commercial */
function openCommercial(c){
  const late = lateDays(c.nextDate);
  openFacts({ title: c.company,
    facts: [["Type", c.kind]].concat(c.hold ? [["En attente", c.holdCat + " (depuis le " + fmtFR(c.holdSince) + ")"],["Raison", c.holdReason]] : []).concat([["Provenance", c.source],["Étape", c.stage],["Prochaine action", c.nextAction],["Date", c.nextDate ? fmtDL(c.nextDate)+(late ? ", "+late+" j de retard" : "") : ""],["Dernier contact", c.lastContact],["J0", fmtFR(c.j0)],["Relance", c.relance],["Contact", c.contact],["Compte rendu", c.report],["Notes", c.notes]]),
    quick: [["Pas de réponse", () => applyCo(c, coNoAnswer(c), "Relance programmée.")],["Devis envoyé", () => applyCo(c, coQuote(c), "Relance 1 dans 3 jours.")],
            ["Date donnée", () => editCoDate(c)],["Pas intéressé", () => applyCo(c, coNotInterested(c), "Reprise de contact dans 6 mois.")],["Signé", () => applyCo(c, coSigned(c), "Signé : démarrage le prochain jour ouvré.")],
            ["Compte rendu", () => editCoReport(c)], c.hold ? ["Reprendre", () => applyCo(c, coResume(c), c.company + " sort de l’attente : à rappeler aujourd’hui.")] : ["En attente", () => editCoHold(c)]],
    onEdit: () => editCommercial(c) });
}
function applyCo(c, body, msg){ return patch("commercial", c.id, body).then(() => { closeModal(); toast(msg); }); }
function editCoDate(c){
  openForm({ key:"cod", title:"Date donnée par "+c.company, values:{nextDate:"", nextAction:c.nextAction||""},
    fields:[{k:"nextDate",label:"Prochaine action le",type:"date",req:"Indique la date."},{k:"nextAction",label:"Prochaine action"},{k:"txt",label:"Ce qu’il a dit",ph:"Ex. rappeler après son rendez-vous comptable"}],
    onCancel: () => openCommercial(c),
    onSave: o => patch("commercial", c.id, {nextDate:o.nextDate, nextAction:o.nextAction, lastContact: stamp(o.txt || "date donnée par le prospect")}) });
}
/* Mise en attente : raison obligatoire + catégorie ; la ligne passe dans la bande EN ATTENTE de sa catégorie. */
const CO_HOLD = ["Budget","Pas le bon moment","Décision à prendre en interne","A déjà un prestataire","Ne répond plus","Autre"];
function editCoHold(c){
  openForm({ key:"coh", title:"Mettre en attente, "+c.company, intro:"La ligne sort du suivi actif et se range dans la catégorie choisie. Elle revient dans les actions dues à la date de reprise.", values:{cat:"", reason:"", nextDate:addMonths(today(),1)},
    fields:[{k:"cat",label:"Catégorie",type:"select",options:[["","À choisir"]].concat(CO_HOLD),req:"Choisis une catégorie."},{k:"reason",label:"Raison",type:"textarea",rows:3,req:"Écris la raison de la mise en attente.",ph:"Ex. attend son bilan de fin d’année pour décider"},{k:"nextDate",label:"Refaire le point le",type:"date",req:"Indique la date de reprise."}],
    onCancel: () => openCommercial(c),
    onSave: o => { if (!String(o.cat||"").trim()) { toast("Choisis une catégorie."); throw new Error("cat"); } if (!String(o.reason||"").trim()) { toast("Écris la raison."); throw new Error("reason"); }
      return patch("commercial", c.id, { hold:true, holdCat:o.cat, holdReason:o.reason.trim(), holdSince:today(), holdStage:c.stage||"", stage:"en attente", nextAction:"Refaire le point", nextDate:o.nextDate, lastContact:stamp("mis en attente ("+o.cat.toLowerCase()+") : "+o.reason.trim()) }).then(() => toast(c.company+" en attente, catégorie "+o.cat+".")); } });
}
function coResume(c){ return { hold:false, holdCat:"", holdReason:"", holdSince:"", stage:c.holdStage && c.holdStage !== "en attente" ? c.holdStage : "à rappeler", nextAction:"Reprendre contact", nextDate:today(), lastContact:stamp("sorti de l’attente ("+(c.holdCat||"")+" : "+(c.holdReason||"")+")") }; }
function editCoReport(c){
  openForm({ key:"cor", title:"Compte rendu, "+c.company, intro:"Note l’échange. Utilise ensuite les boutons pour programmer la suite.", values:{txt:""},
    fields:[{k:"txt",label:"Échange",type:"textarea",rows:4,req:"Écris le compte rendu."}],
    onCancel: () => openCommercial(c),
    onSave: o => patch("commercial", c.id, {report: stamp(o.txt) + (c.report ? "\n" + c.report : ""), lastContact: stamp(o.txt)}) });
}
/* Commercial : chaque ligne a son commercial (Gabriel ou Julie). Une ligne sans commercial est à Gabriel.
   Chacun ne voit que les siennes ; avec l’accès complet, on peut voir celles de l’autre et réattribuer. */
const SALES = ["Gabriel","Julie"];
const coOwner = c => c.owner || "Gabriel";
const coMine = c => coOwner(c) === (S.me || "Gabriel");
/* Clients du commercial : Abonnement, Meta ou Prestation unique. Abonnement + Meta = Abonnement.
   Par défaut, déduit des packs cochés dans le Tableau clients (même nom d'entreprise) ; sinon choisi sur la fiche. */
const CO_CATS = ["Abonnement","Meta","Prestation unique"];
function coCat(c){
  if (CO_CATS.includes(c.cat)) return c.cat;
  const f = (S.d.clients || []).find(x => norm(x.name) === norm(c.company)); const sv = f ? svOf(f) : {};
  if (["perf","perfplus","gestion","sur"].some(k => k in sv)) return "Abonnement";
  if ("meta" in sv) return "Meta";
  if (["print","site","ponctuel"].some(k => k in sv)) return "Prestation unique";
  return "";
}
function editCommercial(c){
  const me = S.me || "Gabriel", own = S.role === "owner" ? SALES : [me];
  openForm({ key:"co", title: c.id ? "Modifier, "+c.company : "Nouveau prospect", values: Object.assign({kind:"Prospect", relance:"", owner: SALES.includes(me) ? me : "Gabriel"}, c, {owner: c.id ? coOwner(c) : (SALES.includes(me) ? me : (S.ui.coWho && SALES.includes(S.ui.coWho) ? S.ui.coWho : "Gabriel"))}),
    fields:[{k:"company",label:"Entreprise",req:"Indique l’entreprise."},{k:"owner",label:"Commercial",type:"select",options:own,half:true},{k:"kind",label:"Type",type:"select",options:["Prospect","Client"],half:true},{k:"cat",label:"Si client : catégorie",type:"select",options:[["","Selon le Tableau clients"]].concat(CO_CATS),half:true},{k:"stage",label:"Étape",half:true,type:"select",options:[["","À choisir"]].concat(["à contacter","à rappeler","rendez-vous pris","proposition envoyée","à clore","client actif","signé"].concat(c.stage && !["à contacter","à rappeler","rendez-vous pris","proposition envoyée","à clore","client actif","signé"].includes(c.stage) ? [c.stage] : []).map(x => [x, x.charAt(0).toUpperCase() + x.slice(1)]))},
      {k:"nextAction",label:"Prochaine action"},{k:"nextDate",label:"Date",type:"date",half:true},{k:"j0",label:"J0 (contact de départ)",type:"date",half:true},
      {k:"relance",label:"Relance",half:true,list:["0 sur 4","1 sur 4","2 sur 4","3 sur 4","4 sur 4"]},{k:"contact",label:"Contact",half:true},{k:"source",label:"Provenance",type:"select",options:[["","Non précisée"],"Réseaux sociaux","Recommandation","Prospection directe","Salon ou événement","Autre"]},
      {k:"lastContact",label:"Dernier contact",type:"textarea",rows:2},{k:"notes",label:"Notes",type:"textarea",rows:4}],
    onCancel: () => c.id ? openCommercial(c) : closeModal(),
    onDelete: c.id ? () => remove("commercial", c.id) : null,
    onSave: out => save("commercial", c.id || null, Object.assign(c.id ? strip(c) : {order: 999}, out)) });
}

/* Campagnes */
function editCampaign(k){
  if (!S.metaAds){ S.metaAds = []; GC.api("GET","/api/g-metaads").then(r => { S.metaAds = r.accounts || []; }).catch(() => {}); }
  openForm({ key:"ca", title: k.id ? "Campagne, "+k.client : "Nouvelle campagne", values: Object.assign({status:"À lancer"}, k),
    fields:[{k:"client",label:"Client",list:clientNames(),req:"Indique le client."},{k:"status",label:"Statut",type:"select",options:CAMP_STATUS,half:true},{k:"budget",label:"Budget",half:true,ph:"Ex. 500 € / mois"},
      {k:"launchedAt",label:"Lancée le",type:"date",half:true},{k:"link",label:"Suivi des contacts (lien)",half:true,ph:"https://"},
      {k:"adAccount",label:"Compte publicitaire Meta",type:"select",options:[["","Trouvé tout seul d’après le nom du client"]].concat((S.metaAds || []).map(a => [a.id, a.name]))},{k:"note",label:"À savoir",type:"textarea"}],
    onDelete: k.id ? () => remove("campaigns", k.id) : null,
    onSave: out => save("campaigns", k.id || null, Object.assign(k.id ? strip(k) : {order:999}, out)) });
}

/* Prêt à monter */
function editRush(r){
  if (!r.id) return openForm({ key:"ru", title: "Rushs disponibles", intro: "Un retour de tournage : écris un rush (un futur réel) par ligne. Chaque ligne arrive dans le stock.", values: { client: r.client || "", shotAt: today() },
    fields:[{k:"client",label:"Client",list:clientNames(),half:true,req:"Indique le client."},{k:"shotAt",label:"Tourné le",type:"date",half:true},
      {k:"shoot",label:"Nom du tournage (dossier du disque)",ph:"AAAA-MM_Tournage, puis AAAA-MM_Tournage2"},
      {k:"items",label:"Rushs tournés (un par ligne)",type:"textarea",rows:7,ph:"Ex.\nPrésentation de l'équipe\nAvant après cuisine\nAnecdote du chantier",req:"Indique au moins un rush."},
      {k:"link",label:"Lien des rushs",ph:"https://"},{k:"note",label:"À savoir (pour tous)",type:"textarea",rows:2}],
    onSave: async out => { const its = lines(out.items); if (!its.length) throw new Error("Indique au moins un rush.");
      for (const c of its) await save("rushes", null, { client: out.client, shotAt: out.shotAt, shoot: out.shoot || "", content: c, editor: "", link: out.link || "", note: out.note || "", status: "À monter" }); toast(plural(its.length, "rush ajouté", "rushs ajoutés") + "."); } });
  openForm({ key:"ru", title: "Rush, " + r.client, values: Object.assign({status:"À monter"}, r, { posted: r.status === "Posté" }),
    fields:[{k:"client",label:"Client",list:clientNames(),half:true,req:"Indique le client."},{k:"shotAt",label:"Tourné le",type:"date",half:true},
      {k:"shoot",label:"Nom du tournage (dossier du disque)",ph:"AAAA-MM_Tournage, puis AAAA-MM_Tournage2"},{k:"content",label:"Rush (futur réel)",req:"Indique le rush."},
      {k:"status",label:"Statut",type:"select",options:RUSH_STATUS.concat(["Posté"]),half:true},{k:"link",label:"Lien des rushs",ph:"https://"},{k:"note",label:"À savoir",type:"textarea"}],
    onDelete: () => remove("rushes", r.id),
    onSave: out => { delete out.posted; if (out.status === "Posté" && !r.postedAt) out.postedAt = today(); return save("rushes", r.id, Object.assign(strip(r), out)); } });
}

/* Publications */
function editPub(p){
  openForm({ key:"pu", title:"Publications, "+p.client, values:p,
    fields:[{k:"planned",label:"Prévues ce mois",type:"number",half:true},{k:"metricoolId",label:"Marque Metricool",half:true},
      {k:"published",label:"Publiées depuis le 1er",half:true},{k:"scheduled7",label:"Programmées 7 jours",half:true},
      {k:"waiting",label:"En attente client",half:true},{k:"refused",label:"Refusées",half:true},{k:"next",label:"Prochaine publication"},{k:"alert",label:"Alerte"}],
    onDelete: () => remove("publications", p.id),
    onSave: out => save("publications", p.id, Object.assign(strip(p), out)) });
}

/* Calendrier clients */
function openCevent(e){
  const pb = prepBy(e);
  openFacts({ title: e.subject, client: e.client,
    facts:[["Date", fmtDL(e.date)+" "+(e.date||"").slice(0,4)],["À faire", e.todo],["Préparer avant le", pb ? fmtDL(pb)+(pb < today() && !e.done ? ", en retard" : "") : ""],["Piste", e.piste ? "Idée à valider avec le client" : ""],["Fait", e.done ? "Oui" : "Non"],["Note", e.note]],
    quick:[[e.done ? "Rouvrir" : "C’est fait", () => patch("cevents", e.id, {done:!e.done}).then(closeModal)]],
    onEdit: () => editCevent(e) });
}
function editCevent(e){
  openForm({ key:"ce", title: e.id ? "Modifier le temps fort" : "Nouveau temps fort", values: Object.assign({client:S.ui.ccClient}, e),
    fields:[{k:"client",label:"Client",type:"select",options:clientsAll().filter(c => c.calendar !== false).map(c => c.name),half:true},{k:"date",label:"Date",type:"date",half:true,req:"Indique la date."},
      {k:"subject",label:"Quoi",req:"Indique le sujet.",ph:"Ex. Soirée du 12/12"},{k:"todo",label:"À faire",type:"textarea",rows:2},
      {k:"piste",label:"Piste (idée à valider avec le client)",type:"check"},{k:"done",label:"Fait",type:"check"},{k:"note",label:"Note",type:"textarea",rows:2}],
    onCancel: () => e.id ? openCevent(e) : closeModal(),
    onDelete: e.id ? () => remove("cevents", e.id) : null,
    onSave: out => save("cevents", e.id || null, Object.assign(e.id ? strip(e) : {}, out)) });
}
function openKeydate(k){
  openFacts({ title:k.label, facts:[["Date", fmtDL(k.date)+(k.end ? " au "+fmtDL(k.end) : "")],["Pour qui", k.forWhom || (k.clients||[]).join(", ")],["Préparer avant le", fmtDL(addDays(k.date,-21))],["Note", k.note]],
    onEdit: () => editKeydate(k) });
}
function editKeydate(k){
  openForm({ key:"kd", title: k.id ? "Modifier la date clé" : "Nouvelle date clé", values: Object.assign({}, k, {clientsTxt:(k.clients||[]).join(", ")}),
    fields:[{k:"label",label:"Événement",req:"Indique l’événement."},{k:"date",label:"Date",type:"date",half:true,req:"Indique la date."},{k:"end",label:"Jusqu’au (facultatif)",type:"date",half:true},
      {k:"clientsTxt",label:"Pour qui (clients séparés par des virgules, ou Tous)"},{k:"note",label:"Note"}],
    onDelete: k.id ? () => remove("keydates", k.id) : null,
    onSave: out => { const cl = out.clientsTxt.split(",").map(s => s.trim()).filter(Boolean); delete out.clientsTxt; return save("keydates", k.id || null, Object.assign(k.id ? strip(k) : {}, out, {clients:cl, forWhom:cl.join(", ")})); } });
}
/* Services vendus : les quatre packs, plus « Sur mesure » pour les clients d'avant les packs. Les anciennes fiches sont relues ainsi : publicité Meta (code 50) = Pack Meta, tout autre ancien service = Sur mesure. */
const SERVICES = [["perf","Pack Performance","Performance"],["perfplus","Pack Performance +","Performance +"],["gestion","Pack Gestion","Gestion"],["meta","Pack Meta","Meta"],["sur","Sur mesure","Sur mesure"],["print","Graphisme et print","Print"],["site","Site et référencement","Site"],["ponctuel","Prestation ponctuelle","Ponctuel"]];
const SV_KEYS = SERVICES.map(x => x[0]);
const svOf = c => { const o = {}; Object.entries(c.services || {}).forEach(([k, v]) => { const n = SV_KEYS.includes(k) ? k : k === "50" ? "meta" : k === "30" ? "print" : k === "60" ? "site" : "sur"; if (!(n in o) || (v && (!o[n] || v < o[n]))) o[n] = v || o[n] || ""; }); return o; };
/* Ce que chaque pack remplit tout seul dans la fiche (Formule, Publications / mois, Tournage, Réseaux), d'après les Offres */
const PACK_FILL = {
  perf:     { formula:"Pack Performance", perMonth:"8 (dont 4 vidéos)", shoot:"1 visite, 4 vidéos / mois", networks:"Facebook, Instagram" },
  perfplus: { formula:"Pack Performance +", perMonth:"12 (dont 8 vidéos)", shoot:"Sur mesure, 8 vidéos / mois", networks:"3 réseaux" },
  gestion:  { formula:"Pack Gestion", perMonth:"8 (dont 4 vidéos)", shoot:"1 visite, 4 vidéos / mois", networks:"Facebook, Instagram" },
  meta:     { formula:"Pack Meta", perMonth:"", shoot:"Tournage des publicités", networks:"Publicité Facebook et Instagram" },
  sur:      { formula:"Sur mesure", perMonth:"", shoot:"", networks:"" },
  print:    { formula:"Graphisme et print", perMonth:"", shoot:"", networks:"" },
  site:     { formula:"Site et référencement", perMonth:"", shoot:"", networks:"" },
  ponctuel: { formula:"Prestation ponctuelle", perMonth:"", shoot:"", networks:"" } };
/* Formule sans les prix (vue du Tableau clients) : « Standard, 500 € HT » → « Standard » ; une formule qui n'est qu'un prix → « — » */
const noPrice = t => String(t || "").replace(/\s*\([^)]*€[^)]*\)/g, "").replace(/(?:[,;:]|\s+à)?\s*\d[\d \u202f.]*\s*€(?:\s*HT)?(?:\s*\/\s*mois)?(?:\s*\([^)]*\))?/gi, "").replace(/^[\s,;:+]+|[\s,;:+]+$/g, "").replace(/\s{2,}/g, " ").trim() || (t ? "—" : "");
function packFill(keys){
  const on = SV_KEYS.filter(k => keys.includes(k) && PACK_FILL[k]); if (!on.length) return null;
  const main = PACK_FILL[on.find(k => ["perf","perfplus","gestion"].includes(k)) || on.find(k => k === "meta") || on[0]];
  return { formula: on.map(k => PACK_FILL[k].formula).join(" + "), perMonth: main.perMonth, shoot: main.shoot, networks: main.networks };
}
function editClient(c){
  const sv = svOf(c); const vals = Object.assign({}, c); SERVICES.forEach(([k]) => { vals["sv"+k] = k in sv; vals["sd"+k] = sv[k] || ""; });
  const svFields = []; SERVICES.forEach(([k, l]) => { svFields.push({k:"sv"+k, label:l, type:"check", half:true}); svFields.push({k:"sd"+k, label:"Depuis le", type:"date", half:true}); });
  let auto = packFill(Object.keys(sv)) || {};
  openForm({ key:"cf", title: c.id ? "Fiche, "+c.name : "Nouveau client", values:vals,
    extra: c.id && !c.archived ? ["Fin de collaboration", () => archiveClient(c)] : null,
    // Cocher ou décocher un pack réécrit la formule (et le rythme) d'après les packs cochés ; les champs vides du pack ne remplacent rien
    onChange: (inp, e) => { if (!e || !e.target || !/^f-cf-sv/.test(e.target.id || "")) return; const nx = packFill(SV_KEYS.filter(k => inp["sv"+k].checked)); if (!nx) return;
      ["formula","perMonth","shoot","networks"].forEach(k => { if (nx[k] || k === "formula") inp[k].value = nx[k]; }); auto = nx; },
    fields:(c.id ? [] : [{k:"name",label:"Nom du client",req:"Indique le nom du client."}]).concat([{k:"since",label:"Client depuis le",type:"date"}]).concat(svFields).concat([{k:"metier",label:"Métier (adapte les textes de son espace client)",ph:"Ex. restaurant, maçon, boutique de vêtements"},{k:"formula",label:"Formule"},{k:"perMonth",label:"Publications / mois"},{k:"shoot",label:"Tournage",half:true},{k:"networks",label:"Réseaux",half:true},
      {k:"contact",label:"Contact (rempli par le client dans son appli)"},{k:"tel",label:"Téléphone",type:"tel",half:true},{k:"email",label:"Courriel",type:"email",half:true},{k:"address",label:"Adresse (ajoutée aux descriptions du Dépôt)",ph:"N°, rue, code postal, ville"},{k:"site",label:"Site internet",half:true,ph:"https://"},{k:"instagram",label:"Instagram",half:true,ph:"@compte ou lien"},{k:"facebook",label:"Facebook",half:true,ph:"Lien de la page"},{k:"tiktok",label:"TikTok",half:true,ph:"@compte ou lien"},{k:"linkedin",label:"LinkedIn",half:true,ph:"Lien de la page"},{k:"youtube",label:"YouTube",half:true,ph:"Lien de la chaîne"},{k:"google",label:"Fiche Google",ph:"Lien de la fiche"},
      {k:"remember",label:"À retenir",type:"textarea"},{k:"ask",label:"À demander au client",type:"textarea"},{k:"descTone",label:"Ton des descriptions (Dépôt)",type:"textarea",ph:"Ex. : tutoiement, chaleureux, pas d’émoji, toujours finir par l’adresse du resto"},{k:"descNoTel",label:"Sans le téléphone dans les descriptions",type:"check",half:true},{k:"descNoEmail",label:"Sans le courriel dans les descriptions",type:"check",half:true},{k:"descNoAddress",label:"Sans l’adresse dans les descriptions",type:"check",half:true},{k:"leadWeeks",label:"Préparer combien de semaines avant",type:"number",half:true},{k:"color",label:"Couleur dans l’agenda",type:"color",half:true}]),
    onSave: out => { const services = {}; SERVICES.forEach(([k]) => { if (out["sv"+k]) services[k] = out["sd"+k] || ""; delete out["sv"+k]; delete out["sd"+k]; }); out.services = services;
      if (!c.id){ const n = String(out.name || "").trim(); if (S.d.clients.some(x => x.name.toLowerCase() === n.toLowerCase())){ toast("Ce client existe déjà."); return Promise.reject(new Error("doublon")); } out.name = n; out.calendar = true; }
      const svChanged = c.id && Object.keys(services).sort().join() !== Object.keys(c.services || {}).sort().join();
      return (svChanged ? espSnap(c.name) : Promise.resolve(null)).then(pre => save("clients", c.id || null, Object.assign(c.id ? strip(c) : {}, out)).then(r => { if (pre) setTimeout(() => espAfter(c.name, pre), 400); return r; })); } });
}
/* Fin de collaboration : le client passe dans l’onglet Archives avec ses services, le motif, une note et des pièces jointes (PDF, captures) */
const AR_MOTIFS = ["Fin de contrat","Budget","Résultats jugés insuffisants","Arrêt ou vente de l’activité","Passage en interne ou à une autre agence","Décision de l’agence","Autre"];
function archiveClient(c){
  const a = c.archive || {}, had = a.services || Object.keys(svOf(c)); const vals = { endedAt: a.endedAt || today(), reason: a.reason || AR_MOTIFS[0], note: a.note || "", files: a.files || [] };
  SERVICES.forEach(([k]) => { vals["av"+k] = had.includes(k); });
  openForm({ key:"ar", title: (c.archived ? "Archive, " : "Fin de collaboration, ") + c.name, okLabel: c.archived ? "Enregistrer" : "Archiver le client", done: c.archived ? "Enregistré." : c.name + " est dans les Archives.",
    intro: c.archived ? "" : "Le client quitte les listes de l’appli (agenda, tâches, calendrier) et passe dans l’onglet Archives du Tableau clients. Rien n’est supprimé : il peut être réactivé.",
    values: vals,
    fields:[{k:"endedAt",label:"Fin de la collaboration le",type:"date",req:"Indique la date de fin."}].concat(SERVICES.map(([k, l]) => ({k:"av"+k, label:l, type:"check", half:true})))
      .concat([{k:"reason",label:"Motif",type:"select",options:AR_MOTIFS},{k:"note",label:"Note",type:"textarea",rows:4,ph:"Ce qui s’est passé, ce qu’il faut retenir s’il revient"},{k:"files",label:"Documents (PDF, images, captures d’écran)",type:"files"}]),
    onCancel: () => c.archived ? openArchive(c) : editClient(c),
    onSave: out => { const sv = SERVICES.map(x => x[0]).filter(k => out["av"+k]); if (!sv.length){ toast("Coche au moins un service."); return Promise.reject(new Error("sv")); }
      const arch = { endedAt: out.endedAt, services: sv, reason: out.reason, note: out.note, files: out.files, by: a.by || S.me || "", at: a.at || new Date().toISOString(), calendar: "calendar" in a ? a.calendar : c.calendar !== false };
      return patch("clients", c.id, { archived: true, archive: arch, calendar: false }); } });
}
function openArchive(c){
  const a = c.archive || {}; const svl = (a.services || []).map(k => (SERVICES.find(x => x[0] === k) || [k, k])[1]).join(", ");
  openFacts({ title: c.name, facts:[["Client depuis le", c.since ? fmtFR(c.since) : ""],["Fin le", a.endedAt ? fmtFR(a.endedAt) : ""],["Services", svl],["Motif", a.reason],["Note", a.note],["Documents", a.files && a.files.length ? filesList(a.files) : ""],["Archivé par", a.by]],
    quick:[["Réactiver le client", () => { const b = Object.assign({}, c.archive); patch("clients", c.id, { archived: false, calendar: b.calendar !== false }).then(() => { toast(c.name + " est de nouveau dans les clients."); closeModal(); }); }],["Voir la fiche", () => editClient(c)]],
    onEdit: () => archiveClient(c) });
}
function vArchives(root){
  const list = S.d.clients.filter(c => c.archived).sort((a,b) => ((b.archive||{}).endedAt || "").localeCompare((a.archive||{}).endedAt || "") || a.name.localeCompare(b.name,"fr"));
  if (!list.length){ root.appendChild(el("p","empty","Aucun client archivé. Pour archiver un client : ouvre sa fiche dans l’onglet Clients, puis « Fin de collaboration ».")); return; }
  const {w, tb} = table(["Client","Depuis","Fin le","Services","Motif","~Note","Documents"]);
  list.forEach(c => { const a = c.archive || {}; const tr = el("tr","row fi-row"); tr.onclick = () => openArchive(c);
    td(tr, clientTag(c.name),"nw"); td(tr, c.since ? fmtFR(c.since) : "—","nw"); td(tr, a.endedAt ? fmtFR(a.endedAt) : "—","nw");
    const sv = el("div","fi-sv"); (a.services || []).forEach(k => { const s = SERVICES.find(x => x[0] === k); if (s){ const p = el("b","fi-code",s[2]); p.title = s[1]; sv.appendChild(p); } }); td(tr, sv,"nw");
    td(tr, a.reason || "—"); const nt = td(tr, a.note ? el("span","fi-1", a.note) : el("span","muted","—"), "hm"); if (a.note) nt.title = a.note;
    td(tr, a.files && a.files.length ? plural(a.files.length, "document") : "—","nw"); tb.appendChild(tr); });
  w.classList.add("fi-tw"); root.appendChild(w);
  root.appendChild(el("p","status", plural(list.length, "client archivé", "clients archivés") + ". Clique sur une ligne pour voir les documents, modifier ou réactiver le client."));
}
/* Coordonnées et réseaux d’un client : pastilles cliquables */
const NET_ICO = {
  tel:'<path d="M6.6 3.5h3l1.4 4.2-2 1.3a12 12 0 0 0 6 6l1.3-2 4.2 1.4v3a2 2 0 0 1-2.1 2A17 17 0 0 1 4.6 5.6a2 2 0 0 1 2-2.1z"/>',
  email:'<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  site:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>',
  instagram:'<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r=".6" fill="currentColor"/>',
  facebook:'<path d="M14.5 20v-7h2.4l.4-2.8h-2.8V8.5c0-.8.3-1.4 1.4-1.4h1.5V4.6a19 19 0 0 0-2.2-.1c-2.2 0-3.6 1.3-3.6 3.7v2H9.2V13h2.4v7"/>',
  tiktok:'<path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.4 2 4 4.5 4.2"/>',
  linkedin:'<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 10.5V16M8 7.8v.1M11.5 16v-5.5M11.5 13c0-1.6 1-2.5 2.2-2.5s2.1.8 2.1 2.5V16"/>',
  youtube:'<rect x="3.5" y="6" width="17" height="12" rx="3.5"/><path d="m10.5 9.5 4 2.5-4 2.5z"/>',
  google:'<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'
};
const NET_LAB = { tel:"Appeler", email:"Écrire", site:"Site internet", instagram:"Instagram", facebook:"Facebook", tiktok:"TikTok", linkedin:"LinkedIn", youtube:"YouTube", google:"Fiche Google" };
function netUrl(k, v){
  v = String(v || "").trim(); if (!v) return "";
  if (k === "tel") return "tel:" + v.replace(/[^\d+]/g, "");
  if (k === "email") return "mailto:" + v;
  if (/^https?:\/\//i.test(v)) return v;
  const h = v.replace(/^@/, "");
  if (k === "instagram") return "https://www.instagram.com/" + h;
  if (k === "tiktok") return "https://www.tiktok.com/@" + h;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(v)) return "https://" + v;
  if (k === "facebook") return "https://www.facebook.com/" + h;
  return "";
}
function netLinks(c, big){
  const box = el("div","net" + (big ? " big" : ""));
  Object.keys(NET_ICO).forEach(k => { const u = netUrl(k, c[k]); if (!u) return;
    const a = el("a","net-a net-" + k); a.href = u; if (!/^(tel|mailto):/.test(u)){ a.target = "_blank"; a.rel = "noopener"; }
    a.title = NET_LAB[k] + " : " + c[k]; a.setAttribute("aria-label", a.title); a.onclick = e => e.stopPropagation();
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + NET_ICO[k] + '</svg>'; box.appendChild(a); });
  return box;
}
/* ---------- Bilan mensuel : l'appli calcule, l'agence relit et complète, puis publie dans l'espace du client ---------- */
const BI = { list: null, m: "", data: {}, loading: {}, todo: null };
const biPrev = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
const biLabel = m => { const [y, mo] = m.split("-"); return MONTHS[Number(mo) - 1] + " " + y; };
function biLoadTodo(){ BI.todo = 0; GC.api("GET","/api/g-bilans?m=" + biPrev()).then(r => { const done = new Set((r.bilans || []).filter(b => b.savedAt).map(b => b.cid)); BI.todo = (S.cgroups || []).filter(g => !done.has(g.id)).length; renderSoon(); }).catch(() => {}); }
function biLoadList(m){ BI.m = m; BI.list = null; GC.api("GET","/api/g-bilans?m=" + m).then(r => { BI.list = r.bilans || []; renderSoon(); }).catch(e => { BI.list = []; toast(e.message); }); }
function biLoad(cid, m){ const k = cid + "|" + m; if (BI.loading[k]) return; BI.loading[k] = 1; GC.api("GET","/api/g-bilan/" + cid + "?m=" + m).then(r => { BI.data[k] = r; }).catch(e => { BI.data[k] = { error: e.message }; }).finally(() => { delete BI.loading[k]; renderSoon(); }); }
/* Le bilan en diapositives 16:9, sur le modèle des bilans faits à la main (Paillote Bassamoise, Locamex) :
   couverture, chiffres du mois, demandes Meta, ce qui a fonctionné / moins fonctionné,
   le mois prochain, ce dont on a besoin, en résumé. L'appli remplit ce qu'elle sait ; l'agence complète le reste. */
const biNum = v => { const n = Number(String(v == null ? "" : v).replace(/\s/g, "").replace(",", ".")); return isFinite(n) && String(v).trim() !== "" ? n : null; };
const biFmt = n => n == null ? "—" : Math.round(n).toLocaleString("fr-FR");
const biLines = t => String(t || "").split(/\n+/).map(l => l.trim()).filter(Boolean);
const biRange = m => { const [y, mo] = m.split("-").map(Number); const last = new Date(y, mo, 0).getDate(); return "01/" + String(mo).padStart(2, "0") + " au " + last + "/" + String(mo).padStart(2, "0") + "/" + y; };
function biEvo(label, a, b){ if (a == null || b == null) return null; const d = b - a; if (/abonn|demandes|publications|vidéos|réels|avis|appels|ventes|devis/i.test(label) || Math.abs(a) < 1) return { t: (d > 0 ? "+" : "") + biFmt(d), up: d >= 0 }; const p = Math.round(100 * d / a); return { t: (p > 0 ? "+" : "") + p + " %", up: p >= 0 }; }
function bilanSlides(d, x){
  x = x || {}; const W = el("div","bs-deck"); const P = d.period || { isMonth: true, range: biRange(d.month), days: new Date(Number(d.month.slice(0, 4)), Number(d.month.slice(5, 7)), 0).getDate() }, name = d.client.name, moName = P.isMonth ? MONTHS[Number(d.month.slice(5, 7)) - 1] : P.name, inP = P.isMonth ? "en " + moName : P.name, pv = d.prev, pvLabel = pv ? (String(pv.month).length > 7 ? "la période " + pv.label : biLabel(pv.month)) : "", pvIn = pv ? (String(pv.month).length > 7 ? "sur la période précédente" : "en " + MONTHS[Number(pv.month.slice(5, 7)) - 1]) : "";
  const slide = (dark, kick, title) => { const s = el("section","bs" + (dark ? " dark" : "")); if (kick) s.appendChild(el("p","bs-kick", kick)); if (title){ const h = el("h3","bs-h"); h.innerHTML = ""; h.textContent = title; s.appendChild(h); }
    if (!dark){ const f = el("footer","bs-foot"); f.append(el("span", null, name + " · Bilan du mois"), el("span", null, "Agence Gacolet")); s.appendChild(f); } W.appendChild(s); return s; };
  // 1. Couverture
  { const s = slide(true); const top = el("div","bs-top"); top.append(el("span","bs-brand","AGENCE GACOLET"), el("span","bs-cli", name)); s.appendChild(top);
    const h = el("h2","bs-cover"); h.append(document.createTextNode("Le bilan"), el("br")); if (P.isMonth) h.appendChild(document.createTextNode((/^[aeiouyéè]/i.test(moName) ? "d’" : "de "))); h.appendChild(el("em", null, moName)); s.appendChild(h);
    s.appendChild(el("p","bs-lead","Les chiffres du mois, ce qui a fonctionné, et ce que l’on propose pour le mois prochain."));
    s.appendChild(el("p","bs-small","Période du " + P.range + (pv ? ", comparée à " + pvLabel + "." : "."))); }
  // 2. Les chiffres du mois
  { const rows = [];
    if (d.client.modules.includes("com")) { rows.push(["Publications", "sur la période", pv ? pv.posts : null, d.posts.count]); const v = n => (n && (n["Réel"] || 0) + (n["Réel test"] || 0)) || 0; rows.push(["Réels", "vidéos publiées", pv ? v(pv.types) : null, v(d.posts.types)]); }
    if (d.meta){ rows.push(["Demandes Meta", "reçues sur la période", pv && pv.meta ? pv.meta.total : null, d.meta.total]); rows.push(["Demandes qualifiées", d.meta.goal ? "objectif : " + d.meta.goal : "validées", pv && pv.meta ? pv.meta.qualified : null, d.meta.qualified]); }
    biLines(x.chiffres).forEach(l => { const p = l.split(";").map(t => t.trim()); if (p[0]) rows.push([p[0], p[3] || "", biNum(p[1]), biNum(p[2])]); });
    const s = slide(false, "", "Les chiffres du mois"); const g = el("div","bs-grid2");
    const t = el("div","bs-table" + (rows.length > 7 ? " xdense" : rows.length > 5 ? " dense" : "")); const hd = el("div","bs-tr bs-th"); ["Indicateur","Avant","Ce mois","Évolution"].forEach(c => hd.appendChild(el("span", null, c))); t.appendChild(hd);
    rows.forEach(([l, sub, a, b]) => { const r = el("div","bs-tr"); const c1 = el("span"); c1.append(el("b", null, l), el("small", null, sub)); const e = biEvo(l, a, b); const ev = el("span"); if (e) ev.appendChild(el("i","bs-evo" + (e.up ? " up" : ""), e.t)); r.append(c1, el("span","bs-a", biFmt(a)), el("span","bs-b", biFmt(b)), ev); t.appendChild(r); });
    const box = el("div","bs-box dark"); box.append(el("p","bs-kick", x.topLabel || "Ce mois-ci"), el("b","bs-big", x.topNum || String(d.posts.count || (d.meta ? d.meta.total : 0))), el("p", null, x.topTxt || (x.topNum ? "" : d.posts.count ? "publications sur la période" : "demandes reçues")));
    g.append(t, box); s.insertBefore(g, s.querySelector(".bs-foot"));
    s.insertBefore(el("p","bs-src", x.source || ("Source : Metricool (publications) et relevés de l’agence, du " + P.range + (pv ? ", comparé à " + pvLabel : "") + ".")), s.querySelector(".bs-foot")); }
  // 3. Demandes Meta
  if (d.meta){ const m = d.meta, pc = m.goal ? Math.round(100 * m.qualified / m.goal) : null, bud = biNum(x.budget), cpl = bud != null && m.total ? bud / m.total : null;
    const s = slide(false, "Publicité Meta", m.total + " demande" + (m.total > 1 ? "s" : "") + " reçue" + (m.total > 1 ? "s" : "") + " " + inP); const k = el("div","bs-cards");
    const card = (n, txt, cls) => { const c = el("div","bs-card " + (cls || "")); c.append(el("b","bs-big", n), el("p", null, txt)); k.appendChild(c); };
    card(String(m.total), "demandes reçues du " + P.range + (pv && pv.meta ? " (" + pv.meta.total + " " + pvIn + ")" : ""));
    card(String(m.qualified), "demande" + (m.qualified > 1 ? "s" : "") + " qualifiée" + (m.qualified > 1 ? "s" : "") + (m.goal ? " pour " + m.goal + " visées" : ""), "dark");
    if (pc != null) card(pc + " %", "de l’objectif de contacts qualifiés atteint");
    if (cpl != null) card(cpl.toFixed(2).replace(".", ",") + " €", "par demande, pour " + biFmt(bud) + " € de budget sur la période", "lemon");
    s.insertBefore(k, s.querySelector(".bs-foot"));
    const wk = el("div","bs-bars"); const mx = Math.max(1, ...m.byWeek); m.byWeek.forEach((v, i) => { const r = el("div","bs-bar"); const tr = el("span","bs-track"); const f = el("i"); f.style.width = Math.round(100 * v / mx) + "%"; tr.appendChild(f); r.append(el("span", null, "Semaine " + (i + 1)), tr, el("b", null, v + " demande" + (v > 1 ? "s" : ""))); wk.appendChild(r); });
    s.insertBefore(wk, s.querySelector(".bs-foot"));
    if (m.def) s.insertBefore(el("p","bs-quote","Demande qualifiée : " + m.def), s.querySelector(".bs-foot"));
    s.insertBefore(el("p","bs-src","Source : demandes saisies par l’agence dans l’appli, du " + P.range + (bud != null ? " ; budget relevé dans le gestionnaire de publicités Meta" : "") + "."), s.querySelector(".bs-foot")); }
  // 5 et 6. Ce qui a fonctionné / moins fonctionné
  [["okPhrase","okList","Ce qui a marché","Ce qui a fonctionné"],["koPhrase","koList","À corriger","Ce qui a moins fonctionné"]].forEach(([p, l, k, t]) => { if (!x[p] && !x[l]) return;
    const s = slide(false, k, t); const g = el("div","bs-grid2 wide"); const b = el("div","bs-box dark"); b.append(el("p","bs-sub","En une phrase"), el("p","bs-txt", x[p] || "")); const ul = el("ul","bs-ul"); biLines(x[l]).forEach(i => ul.appendChild(el("li", null, i.replace(/^[-•]\s*/, "")))); g.append(b, ul); s.insertBefore(g, s.querySelector(".bs-foot")); });
  // 7. Le mois prochain
  { const ds = biLines(x.decisions).slice(0, 4); if (ds.length){ const s = slide(false, "", "Le mois prochain, on propose"); const g = el("div","bs-cards dec"); ds.forEach((l, i) => { const [a, ...b] = l.split(":"); const c = el("div","bs-card " + (i === ds.length - 1 ? "lemon" : "dark")); c.append(el("p","bs-kick","Décision " + (i + 1)), el("b","bs-sub", b.length ? a.trim() : "Décision " + (i + 1)), el("p", null, (b.length ? b.join(":") : a).trim())); g.appendChild(c); }); s.insertBefore(g, s.querySelector(".bs-foot")); } }
  // 8. Ce dont on a besoin
  { const bs = biLines(x.besoins); if (bs.length){ const s = slide(false, "", "Ce dont on a besoin de votre part"); const g = el("div","bs-checks"); bs.forEach(i => { const c = el("div","bs-check"); c.append(el("i"), el("span", null, i)); g.appendChild(c); }); s.insertBefore(g, s.querySelector(".bs-foot")); } }
  // 9. En résumé
  if (x.resumeTitre || x.resumeTxt){ const s = slide(true, "En résumé"); const h = el("h2","bs-cover sm"); const ls = biLines(x.resumeTitre); ls.forEach((l, i) => { if (i) h.appendChild(el("br")); h.appendChild(i === ls.length - 1 && ls.length > 1 ? el("em", null, l) : document.createTextNode(l)); }); s.append(h, el("p","bs-lead", x.resumeTxt || "")); }
  return W;
}
function vBilans(root){
  // Page volontairement minimale : un client, un mois, un bouton. Le bilan généré s'affiche dessous, prêt à imprimer ou à envoyer.
  // Période libre (client arrivé en cours de mois…) ; par défaut, le mois dernier entier
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const pm = biPrev(), pmEnd = iso(new Date(Number(pm.slice(0, 4)), Number(pm.slice(5, 7)), 0));
  const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
  let from = okD(S.ui.biFrom) ? S.ui.biFrom : pm + "-01", to = okD(S.ui.biTo) ? S.ui.biTo : pmEnd; if (to < from) to = from;
  const fullMonth = from.slice(8) === "01" && to === iso(new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)), 0));
  const m = fullMonth ? from.slice(0, 7) : from + "_" + to;
  if (!BI.cl){ if (!BI.clLoading){ BI.clLoading = true; GC.api("GET","/api/g-bilan-clients").then(r => { BI.cl = r.clients || []; }).catch(() => { BI.cl = (S.cgroups || []).map(c => ({ id: c.id, name: c.name, space: true })); }).then(() => { BI.clLoading = false; render(); }); }
    root.appendChild(el("div","sk sk-page")); return; }
  const cls = BI.cl.filter(c => !/^test/i.test(c.name)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  if (!cls.length) return;
  const cur = cls.some(c => String(c.id) === String(S.ui.biC)) ? cls.find(c => String(c.id) === String(S.ui.biC)).id : cls[0].id, curC = cls.find(c => c.id === cur) || {};
  const f = el("div","filters ag-f");
  const pick = (id, label, opts, val, on) => { const g = el("div","fgroup"); const lb = el("label","flabel", label); lb.htmlFor = id; const sel = el("select","pick"); sel.id = id;
    opts.forEach(([v, t]) => { const o = el("option", null, t); o.value = String(v); sel.appendChild(o); }); sel.value = String(val); sel.onchange = () => on(sel.value); g.append(lb, sel); f.appendChild(g); };
  pick("bi-c", "Client", cls.map(c => [c.id, c.name]), cur, v => { S.ui.biC = /^b\d+$/.test(v) ? v : Number(v); remember(); render(); });
  const dateF = (id, label, val, on) => { const g = el("div","fgroup"); const lb = el("label","flabel", label); lb.htmlFor = id; const i = el("input","pick"); i.type = "date"; i.id = id; i.value = val; i.onchange = () => { if (okD(i.value)) on(i.value); }; g.append(lb, i); f.appendChild(g); };
  dateF("bi-du", "Du", from, v => { S.ui.biFrom = v; if (!okD(S.ui.biTo) || S.ui.biTo < v) S.ui.biTo = to < v ? v : to; remember(); render(); });
  dateF("bi-au", "Au", to, v => { S.ui.biTo = v; if (!okD(S.ui.biFrom)) S.ui.biFrom = from; remember(); render(); });
  const k = cur + "|" + m, r = BI.data[k];
  const genB = btn(r && r.saved ? "Regénérer le bilan" : "Générer le bilan", "lemon", async () => {
    genB.disabled = true; genB.textContent = "Calcul en cours…";
    try { const out = await GC.api("POST","/api/g-bilan/" + cur + "/genere", { m }); const sv = await GC.api("PUT","/api/g-bilan/" + cur, { m, extra: out.extra || {} });
      BI.data[k] = Object.assign(BI.data[k] || {}, { saved: sv.saved, draft: null }); delete BI.data[k].error; BI.list = null; BI.todo = null; delete BI.data[k].data;
      if (out.warn && out.warn.length) toast(out.warn.join(" ")); biLoad(cur, m); }
    catch(e){ toast(e.message); genB.disabled = false; genB.textContent = "Générer le bilan"; } });
  f.appendChild(genB); root.appendChild(f);
  if (!r){ biLoad(cur, m); return; }
  if (r.error || !r.data || !r.saved) return;
  const sv = r.saved, x = sv.extra || {};
  const acts = el("div","bi-acts"); acts.style.margin = "14px 0";
  acts.appendChild(btn("Imprimer ou PDF","", () => window.print()));
  if (curC.space){ let armed = false; const sendB = btn(sv.sent ? "Renvoyer au client" : "Envoyer au client","", async () => {
      if (!armed){ armed = true; sendB.textContent = "Confirmer l’envoi"; sendB.classList.add("armed"); return; }
      sendB.disabled = true; try { const out = await GC.api("PUT","/api/g-bilan/" + cur, { m, extra: x, send: true, html: deck.outerHTML }); r.saved = out.saved; toast("Bilan envoyé dans l’espace du client."); render(); } catch(e){ toast(e.message); sendB.disabled = false; } });
    acts.appendChild(sendB); }
  const deck = bilanSlides(r.data, x); root.append(acts, deck);
}

/* Offres de l'agence, d'après la plaquette v12 du 03/11/2026 ; le Pack Meta (campagnes seules, hors pack) n'y figure pas : conditions tirées de agence.md (campagnes Meta). */
const OFFRES = [
  { k:"perf", name:"Pack Performance", price:"999 €", per:"HT par mois", tag:"L’offre principale", sub:"dont 450 € payés au résultat",
    items:["1 visite par mois chez le client","4 vidéos tournées sur son lieu de travail, chaque mois","2 publications par semaine sur Facebook et Instagram","Fiche Google tenue à jour, réponse à chaque avis","Avis clients récoltés chaque mois","Publicité Facebook et Instagram, payée au résultat","Bilan mensuel des demandes"],
    notes:["Budget publicitaire en plus, conseillé à partir de 17 € par jour, payé par le client directement à Meta.","Payé au résultat : objectif de contacts fixé ensemble ; s’il n’est pas atteint, les 450 € baissent d’autant."] },
  { k:"perfplus", name:"Pack Performance +", price:"1 999 €", per:"HT par mois", tag:"Le service communication complet", sub:"",
    items:["Visites sur mesure, selon l’activité","8 vidéos par mois","3 publications par semaine sur 3 réseaux","Fiche Google, avis clients et bilan mensuel","Un témoignage client filmé chaque trimestre","Un point toutes les deux semaines","Publicité en option : 450 € payés au résultat, soit 2 449 € au plus"],
    notes:["Argument : moins cher qu’un chargé de communication (32 700 à 34 650 € bruts par an en Occitanie hors charges, Michael Page, étude de rémunérations 2027)."] },
  { k:"gestion", name:"Pack Gestion", price:"650 €", per:"HT par mois", tag:"Sans publicité", sub:"« Sans publicité » dans la plaquette",
    items:["1 visite par mois chez le client","4 vidéos tournées sur son lieu de travail","2 publications par semaine sur Facebook et Instagram","Fiche Google, avis clients et bilan mensuel","Un renfort selon le secteur : Google renforcé (2 publications par semaine sur la fiche, suivi de la place dans les recherches) ou autre, sur mesure"],
    notes:["Pour les métiers où la publicité n’est pas la bonne solution."] },
  { k:"meta", name:"Pack Meta", price:"450 €", per:"HT par mois au plus", tag:"Hors pack, campagnes Meta seules", sub:"Pas dans la plaquette : offre à part, vendue seule",
    items:["Conception et pilotage des campagnes Facebook et Instagram","Tournage et montage des publicités (lancement, puis tournages suivants compris dans les honoraires)","Honoraires au prorata des contacts qualifiés obtenus, plafonnés à 450 €","Définition écrite du contact qualifié dans le contrat","Bilan mensuel des demandes"],
    notes:["Frais de démarrage : 300 € HT de référence (200 € accordés à certains clients), couvrent le premier tournage.","Budget publicitaire payé par le client directement à Meta, sur son propre compte : 500 € par mois conseillés au minimum.","Jamais de volume garanti sans définition écrite du contact compté."] }
];
const UNITES = [["Identité et imprimés",[["Logo","450 €"],["Charte complète","1 200 €"],["Refonte de charte","650 €"],["Visuel à imprimer","150 €"]]],
  ["Web et Google",[["Création de fiche Google","150 €"],["Optimisation de fiche Google","350 €"],["Site et référencement","2 800 €"],["Refonte de site","1 900 €"],["Campagnes Google locales","250 € / mois"]]],
  ["Tournage et vidéo",[["Captation caméra, 1 h","175 €"],["Interview, 1 h","250 €"],["Captation drone, 1 h","350 €"],["Format complet, 1 h","435 €"],["Demi-journée caméra","600 €"],["Journée caméra","1 035 €"],["Demi-journée format complet","1 200 €"],["Journée format complet","1 915 €"]]],
  ["Photo, studio, montage",[["Shooting photo","350 €"],["Studio","75 € / h"],["Montage d’une vidéo courte","60 €"],["Vidéo longue","250 €"]]]];
function vOffres(root){
  const n = k => S.d.clients.filter(c => c.name !== AGENCE && !c.archived && k in svOf(c)).length;
  const g = el("div","of-grid");
  OFFRES.forEach(o => { const c = el("article","of-card" + (o.k === "meta" ? " hors" : ""));
    c.append(el("span","of-tag", o.tag), el("h2", null, o.name));
    const pr = el("div","of-pr"); pr.append(el("b", null, o.price), el("span", null, o.per)); c.appendChild(pr);
    if (o.sub) c.appendChild(el("p","of-sub", o.sub));
    const ul = el("ul","of-ul"); o.items.forEach(x => ul.appendChild(el("li", null, x))); c.appendChild(ul);
    o.notes.forEach(x => c.appendChild(el("p","of-note", x)));
    const cl = el("button","of-n", plural(n(o.k), "client") + " sur ce pack"); cl.type = "button"; cl.onclick = () => { S.ui.fiTab = "clients"; S.ui.fiSv = o.k; remember(); render(); }; c.appendChild(cl);
    g.appendChild(c); });
  root.appendChild(g);
  root.appendChild(el("h2","fin-h of-uh","Sur mesure et prestations à l’unité"));
  const u = el("div","of-units");
  { const b = el("div","of-ub of-sm"); b.appendChild(el("h3", null, "Sur mesure")); [["Prix","Sur devis"],["Pour","Un besoin hors packs"],["Contenu","Prestations choisies avec le client"],["Clients d’avant les packs","Anciennes formules gardées"]].forEach(([l, p]) => { const r = el("div","of-ur"); r.append(el("span", null, l), el("b", null, p)); b.appendChild(r); });
    const cl = el("button","of-n", plural(n("sur"), "client") + " en sur mesure"); cl.type = "button"; cl.onclick = () => { S.ui.fiTab = "clients"; S.ui.fiSv = "sur"; remember(); render(); }; b.appendChild(cl); u.appendChild(b); }
  UNITES.forEach(([t, rows]) => { const b = el("div","of-ub"); b.appendChild(el("h3", null, t)); rows.forEach(([l, p]) => { const r = el("div","of-ur"); r.append(el("span", null, l), el("b", null, p)); b.appendChild(r); }); u.appendChild(b); });
  root.appendChild(u);
}
function vFiches(root){
  const fiTab = ["offres","bilans","archives"].includes(S.ui.fiTab) ? S.ui.fiTab : "clients";
  root.appendChild(head("Tableau clients", fiTab === "archives" ? "Les clients partis : services, motif et notes. Ils n’apparaissent plus dans les listes." : fiTab === "bilans" ? "" : fiTab === "offres" ? "Les offres de l’agence et ce que chaque pack comprend. Prix hors taxes." : "Services, formule, contacts et notes de chaque client." + (S.role === "owner" ? "" : " Seuls " + fullNames() + " peuvent les modifier."), [segm([["clients","Clients"],["offres","Offres"],["bilans","Bilans"],["archives","Archives"]], fiTab, v => { S.ui.fiTab = v; remember(); render(); }), fiTab === "clients" ? addBtn("Nouveau client", () => editClient({})) : null]));
  if (fiTab === "offres") return vOffres(root);
  if (fiTab === "bilans") return vBilans(root);
  if (fiTab === "archives") return vArchives(root);
  const f = el("div","filters ag-f"); const g = el("div","fgroup"); const lb = el("label","flabel","Service"); lb.htmlFor = "fi-sv"; const sel = el("select","pick"); sel.id = "fi-sv";
  [["","Tous les services"]].concat(SERVICES.map(x => [x[0], x[1]])).forEach(([v,l]) => { const o = el("option",null,l); o.value = v; sel.appendChild(o); }); sel.value = S.ui.fiSv || ""; sel.onchange = () => { S.ui.fiSv = sel.value; remember(); render(); };
  g.append(lb, sel); f.appendChild(g); root.appendChild(f);
  const list = S.d.clients.filter(c => c.name !== AGENCE && !c.archived && (!SV_KEYS.includes(S.ui.fiSv) || S.ui.fiSv in svOf(c))).sort((a,b) => (a.since || "9999").localeCompare(b.since || "9999") || a.name.localeCompare(b.name,"fr"));
  const {w, tb} = table(["Client","Depuis","Services","Contact et réseaux","~Formule","~Publications / mois","~À penser"]);
  const line = (tr, txt, cls) => { const c = td(tr, txt ? el("span","fi-1", txt) : el("span","muted","—"), cls); if (txt) c.title = txt; return c; };
  list.forEach(c => { const tr = el("tr","row fi-row"); tr.onclick = () => editClient(c);
    td(tr, clientTag(c.name),"nw"); td(tr, c.since ? fmtFR(c.since) : "—","nw");
    const so = svOf(c), ks = SV_KEYS.filter(k => k in so), sv = el("div","fi-sv");
    ks.forEach(k => { const s = SERVICES.find(x => x[0] === k); const p = el("b","fi-code",s[2]); p.title = s[1] + (so[k] ? ", depuis " + fmtFR(so[k]) : ""); sv.appendChild(p); });
    if (!ks.length) sv.appendChild(el("span","muted","À renseigner"));
    td(tr, sv,"nw"); const nl = netLinks(c); if (!nl.childNodes.length) nl.appendChild(el("span","muted","À renseigner")); td(tr, nl,"nw"); { const fz = noPrice(c.formula); line(tr, fz === "—" ? (ks.map(k => SERVICES.find(x => x[0] === k)[1]).join(" + ") || "—") : fz, "hm"); } line(tr, c.perMonth, "hm"); line(tr, [c.remember, c.ask ? "À demander : " + c.ask : ""].filter(Boolean).join(" "), "hm");
    tb.appendChild(tr); });
  w.classList.add("fi-tw");
  root.appendChild(list.length ? w : el("p","empty","Aucun client pour ce service."));
  root.appendChild(el("p","status", plural(list.length,"client")+". Clique sur une ligne pour voir et modifier toute la fiche : tournage, réseaux, à penser."));
}

/* Éditorial agence */
function openPost(p){
  openFacts({ title: fmtDL(p.date)+", "+p.type, client:p.client,
    facts:[["Format", p.format],["Secteur", p.sector],["Carton", p.carton],["Story du jour", postStory(p)],["Republication", postRepost(p)],["Qui", postWho(p)],["À remettre le", postDue(p) ? fmtDL(postDue(p))+(postLate(p) ? ", en retard" : "") : ""],["Statut", p.status],["Film en ligne", p.filmOnline ? "Oui" : "Non"],["Notes", p.notes]],
    onEdit: () => editPost(p) });
}
function editPost(p){
  openForm({ key:"po", title: p.id ? "Publication du "+fmtDL(p.date) : "Nouvelle publication", values: Object.assign({type:"Réel", status:"À préparer"}, p),
    fields:[{k:"date",label:"Date",type:"date",half:true,req:"Indique la date."},{k:"type",label:"Type",type:"select",options:POST_TYPES,half:true},
      {k:"format",label:"Format de montage",half:true,list:["Bande-annonce","Phrase du client","Geste du métier","Le détail","Photos du shooting","Micro-édit de la publicité"]},{k:"client",label:"Client",list:clientNames(),half:true},
      {k:"sector",label:"Secteur",half:true},{k:"carton",label:"Texte du carton",half:true},{k:"status",label:"Statut",type:"select",options:POST_STATUS,half:true},{k:"filmOnline",label:"Film en ligne chez le client",type:"check",half:true},
      {k:"notes",label:"Notes",type:"textarea"}],
    onCancel: () => p.id ? openPost(p) : closeModal(),
    onDelete: p.id ? () => remove("posts", p.id) : null,
    onSave: out => {
      if (out.status === "Publié" && out.type === "Réel" && !out.filmOnline) return Promise.reject(toast("Un réel n’est publié que si le film complet est en ligne chez le client."));
      return save("posts", p.id || null, Object.assign(p.id ? strip(p) : {}, out)); } });
}
function editEdTodo(t){
  openForm({ key:"et", title: t.id ? "Modifier" : "Nouvelle tâche éditoriale", values: Object.assign({who:S.me||"Clara"}, t),
    fields:[{k:"date",label:"Pour le",type:"date",half:true},{k:"who",label:"Qui",type:"select",options:PEOPLE,half:true},{k:"title",label:"Tâche",req:"Écris la tâche."},{k:"done",label:"Fait",type:"check"},{k:"note",label:"Notes",type:"textarea",rows:2}],
    onDelete: t.id ? () => remove("edtodo", t.id) : null,
    onSave: out => save("edtodo", t.id || null, Object.assign(t.id ? strip(t) : {}, out)) });
}

/* ---------- Gabarits ---------- */
function head(title, sub, tools){
  const h = el("header","head"); const l = el("div");
  const h1 = el("h1"); if (Array.isArray(title)){ h1.append(document.createTextNode(title[0]+" ")); h1.appendChild(el("span","yr",title[1])); } else h1.textContent = title;
  l.appendChild(h1); if (sub) l.appendChild(el("p","sub",sub)); h.appendChild(l);
  if (tools){ const t = el("div","tools"); tools.forEach(x => x && t.appendChild(x)); h.appendChild(t); if (t.querySelector(".btn.add")) h.classList.add("has-add"); if (!t.children.length) t.remove(); }
  return h;
}
function btn(label, cls, fn){ const b = el("button","btn "+(cls||""), label); b.onclick = fn; return b; }
function addBtn(label, fn){ const b = btn(label, "lemon add", fn); b.setAttribute("aria-label", label); b.title = label; if (!writable()) b.disabled = true; return b; }
function segm(options, value, onPick){ const s = el("div","seg"); s.setAttribute("role","group"); options.forEach(([v,l]) => { const b = el("button",null,l); b.setAttribute("aria-pressed", String(v === value)); b.onclick = () => onPick(v); s.appendChild(b); }); requestAnimationFrame(() => { const on = s.querySelector("[aria-pressed=true]"); if (on && s.scrollWidth > s.clientWidth) s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }); return s; }
function chipBar(options, value, onPick, counts){ const c = el("div","chips"); options.forEach(([v,l]) => { const b = el("button","chip",l); if (counts && counts[v] != null) b.appendChild(el("span","c",String(counts[v]))); b.setAttribute("aria-pressed", String(v === value)); b.onclick = () => onPick(v); c.appendChild(b); }); return c; }
function table(cols){ const w = el("div","tw"); const t = el("table","t"); const th = el("tr"); cols.forEach(c => th.appendChild(el("th", c[0] === "~" ? "hm" : null, c.replace(/^~/,"")))); const thead = el("thead"); thead.appendChild(th); t.appendChild(thead); const tb = el("tbody"); t.appendChild(tb); w.appendChild(t); return {w, tb}; }
function mo(cell, txt){ if (txt) cell.appendChild(el("div","mo",txt)); return cell; }
function td(tr, content, cls){ const c = el("td", cls); if (content instanceof Node) c.appendChild(content); else if (content != null) c.textContent = content; tr.appendChild(c); return c; }
function band(tb, label, n, cols){ const tr = el("tr","band"); const c = el("td"); c.colSpan = cols; c.textContent = label; if (n != null) c.appendChild(el("span",null,plural(n,"ligne"))); tr.appendChild(c); tb.appendChild(tr); }
function checkbox(checked, onChange, label){ const c = el("input","ck"); c.type = "checkbox"; c.checked = !!checked; c.setAttribute("aria-label", label || "Fait"); c.disabled = !writable(); c.onclick = e => e.stopPropagation(); c.onchange = () => onChange(c.checked); return c; }
function item(a, b, sub, c, onClick, color){
  const r = el("button","it"); r.appendChild(el("span","a",a));
  const m = el("span","b"); const bb = el("b"); if (color){ const d = el("span","dot"); d.style.setProperty("--c", color); d.style.marginRight = "6px"; bb.appendChild(d); } bb.appendChild(document.createTextNode(b)); m.appendChild(bb); if (sub) m.appendChild(el("span",null,sub));
  r.appendChild(m); r.appendChild(c instanceof Node ? c : el("span", null, c || "")); r.onclick = onClick; return r;
}

/* ---------- Accueil ---------- */
/* Nouvel accueil (01/12/2026, validé par Matis sur maquette) : la date en grand dans la typo de l'agence, une carte citron pour ce qui arrive maintenant, puis « Ensuite ».
   ARCHIVE : l'ancien accueil est gardé tel quel plus bas (vAccueilV1). Pour revenir en arrière : passer ACCUEIL_V1 à true. */
const ACCUEIL_V1 = false;
function vAccueil(root){ if (ACCUEIL_V1) return vAccueilV1(root);
  const me = S.me || "Gabriel", t0 = today(), now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  const DAYS_L = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"], MON_L = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  const mine = e => !(e.who || []).length || (e.who || []).includes(me);
  const evs = S.d.events.filter(e => e.date === t0 && e.status !== "Annulé" && e.type !== "Éditorial" && mine(e)).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  const endOf = e => { const a = tmin(e.time); return a == null ? 24 * 60 : a + evDur(e); };
  const tasks = openTasks().filter(x => quiT(x).includes(me) && isISO(x.date) && x.date <= t0).sort((a, b) => a.date.localeCompare(b.date));
  const evTitle = e => (e.type === "Tournage" ? "Tournage " : e.type === "Rendez-vous" ? "Rendez-vous " : "") + (e.client || "") + (e.title && e.type !== "Tournage" ? (e.client ? " · " : "") + e.title : "") || e.title || e.type || "Événement";
  const W = el("section","ac2");
  const top = el("div","ac2-top"); const brand = el("div","ac2-brand"); const mk = document.createElement("img"); mk.className = "ac2-mark"; mk.src = "/icon-v4-512.png"; mk.alt = ""; brand.append(mk, el("span",null,"Agence Gacolet")); top.appendChild(brand);
  const av = avatarEl(me, 34); av.classList.add("av-click"); av.onclick = () => profileCard(me); top.appendChild(av); W.appendChild(top);
  const date = el("h1","ac2-date"); date.append(el("span",null, DAYS_L[now.getDay()].replace(/^./, c => c.toUpperCase()) + " " + now.getDate()), el("span","ac2-mon", MON_L[now.getMonth()])); W.appendChild(date);
  const hello = now.getHours() < 5 ? "Bonne nuit" : now.getHours() < 18 ? "Bonjour" : "Bonsoir";
  const nEv = evs.length; W.appendChild(el("p","ac2-say", hello + " " + me + ", " + (nEv ? nEv + (nEv > 1 ? " rendez-vous" : " rendez-vous") + " aujourd’hui." : tasks.length ? (tasks.length > 1 ? tasks.length + " tâches à rendre." : "une tâche à rendre.") : "rien de prévu aujourd’hui.")));
  // La carte citron : l'événement en cours ou le prochain, sinon la tâche la plus urgente
  const cur = evs.find(e => endOf(e) > nowMin);
  const card = el("div","ac2-card");
  if (cur){
    const st = tmin(cur.time), mins = st == null ? null : st - nowMin;
    const when = st == null ? "Aujourd’hui" : mins <= 0 ? "En cours" : mins < 60 ? "Dans " + mins + " min" : "Dans " + Math.floor(mins / 60) + " h" + (mins % 60 ? " " + String(mins % 60).padStart(2, "0") : "");
    const hd = el("div","ac2-c-hd"); hd.append(el("span",null,when), el("span",null, cur.time ? fmtTime(cur.time) + (cur.end ? " – " + fmtTime(cur.end) : "") : "Journée")); card.appendChild(hd);
    card.appendChild(el("div","ac2-c-t", evTitle(cur)));
    if (cur.place) card.appendChild(el("div","ac2-c-s", cur.place));
    const acts = el("div","ac2-c-a");
    if (cur.place){ const a = el("a","ac2-b dark"); a.href = "https://maps.apple.com/?q=" + encodeURIComponent(cur.place); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Itinéraire"; acts.appendChild(a); }
    const o = el("button","ac2-b" + (cur.place ? "" : " dark"),"Détails"); o.type = "button"; o.onclick = () => openEvent(cur); acts.appendChild(o);
    card.appendChild(acts);
  } else if (tasks.length){
    const k = tasks[0], late = k.date < t0;
    const hd = el("div","ac2-c-hd"); hd.append(el("span",null, late ? "En retard" : "À rendre aujourd’hui"), el("span",null, k.client || "")); card.appendChild(hd);
    card.appendChild(el("div","ac2-c-t", k.title || "Tâche"));
    const acts = el("div","ac2-c-a");
    const d = el("button","ac2-b dark","C’est fait"); d.type = "button"; d.onclick = () => { if (!writable()) return; patch("tasks", k.id, { done: true, doneAt: today() }).then(() => toast("Tâche cochée.")).catch(() => {}); }; acts.appendChild(d);
    const o = el("button","ac2-b","Ouvrir"); o.type = "button"; o.onclick = () => openTask(k); acts.appendChild(o);
    card.appendChild(acts);
  } else {
    card.classList.add("calm"); card.appendChild(el("div","ac2-c-hd")).appendChild(el("span",null,"Aujourd’hui"));
    card.appendChild(el("div","ac2-c-t","Journée libre"));
    const acts = el("div","ac2-c-a"); const n = el("button","ac2-b dark","Nouvelle tâche"); n.type = "button"; n.onclick = () => editTask({}); acts.appendChild(n); card.appendChild(acts);
  }
  W.appendChild(card);
  // Ensuite : la suite de la journée (événements puis tâches), trois lignes au plus
  const next = [];
  evs.filter(e => e !== cur && endOf(e) > nowMin).forEach(e => next.push({ who: e.client, label: evTitle(e), when: e.time ? fmtTime(e.time) : "Journée", go: () => openEvent(e) }));
  tasks.filter(k => !(cur === undefined && k === tasks[0])).forEach(k => next.push({ who: k.client, label: k.title || "Tâche", when: k.date < t0 ? "Retard" : "Aujourd’hui", late: k.date < t0, go: () => openTask(k) }));
  if (next.length){
    W.appendChild(el("div","ac2-lab","Ensuite"));
    const L = el("div","ac2-list");
    next.slice(0, 3).forEach(x => { const r = el("button","ac2-row"); r.type = "button";
      const p = el("span","ac2-pill", (x.who || "·").replace(/[^A-Za-zÀ-ÿ0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "·"); if (x.who) p.style.setProperty("--c", colorOf(x.who));
      r.append(p, el("span","ac2-r-t", x.label), el("span","ac2-r-w" + (x.late ? " late" : ""), x.when)); r.onclick = x.go; L.appendChild(r); });
    W.appendChild(L);
  }
  root.appendChild(W);
}
function vAccueilV1(root){
  const me = S.me || "Gabriel", t0 = today(), now = new Date(), hr = now.getHours(), wd = now.getDay(), t1 = addDays(t0, 1);
  const weekend = wd === 0 || wd === 6, evening = hr >= 18;
  const evOf = d => S.d.events.filter(e => e.date === d && e.status !== "Annulé" && e.type !== "Éditorial" && (!(e.who||[]).length || (e.who||[]).includes(me))).sort((a,b) => (a.time||"99").localeCompare(b.time||"99"));
  const evs = evening || weekend ? evOf(t1) : evOf(t0);
  const hello = hr < 5 ? "Bonne nuit" : hr < 12 ? "Bonjour" : hr < 14 ? "Bon appétit" : hr < 18 ? "Bon après-midi" : "Bonsoir";
  let say;
  if (weekend) say = "C’est le week-end, rien ne presse. Profite.";
  else if (hr < 5) say = "Il est tard. Le meilleur travail se fait après une bonne nuit.";
  else if (hr < 12) say = wd === 1 ? "Nouvelle semaine, page blanche. Le café d’abord, le reste suivra." : wd === 5 ? "Vendredi. Dernière ligne droite, on finit la semaine en beauté." : "Le café d’abord, le reste suivra.";
  else if (hr < 14) say = "Une vraie pause, puis on reprend tranquillement.";
  else if (hr < 18) say = wd === 5 ? "Encore quelques heures et c’est le week-end." : "Encore un bel après-midi devant toi.";
  else say = "La journée touche à sa fin. Beau travail aujourd’hui.";
  if (evs.length){ const e = evs[0]; const what = e.type === "Tournage" ? "tournage " + e.client : e.type === "Rendez-vous" ? "rendez-vous " + e.client : e.client; say = (evening || weekend ? "Demain" : "Aujourd’hui") + " : " + what + (e.time ? ", " + fmtTime(e.time) : "") + "."; }
  else if (weekend) say = "C’est le week-end, profite.";
  const W = el("section","welcome2");
  const mug = document.createElement("div"); mug.className = "w2-mug"; mug.setAttribute("aria-hidden","true");
  mug.innerHTML = '<svg viewBox="0 0 64 64"><path class="st" d="M24 6c-3 4 3 6 0 10M32 4c-3 4 3 6 0 10M40 6c-3 4 3 6 0 10"/><path d="M12 24h36v14a14 14 0 0 1-14 14h-8a14 14 0 0 1-14-14z"/><path d="M48 28h3a7 7 0 0 1 0 14h-4"/><path d="M8 58h44"/></svg>';
  W.appendChild(mug);
  const h1 = el("h1","w2-h"); h1.append(document.createTextNode(hello + " "), el("span", null, me)); W.appendChild(h1);
  W.appendChild(el("p","w2-say", say));
  const t14 = addDays(t0, 14), t7 = addDays(t0, 7);
  const myTasks = openTasks().filter(t => quiT(t).includes(me) && (!isISO(t.date) || t.date <= t7)).length;
  const tiles = [];
  if (S.role && S.role !== "owner"){ if (canSee("commercial")) tiles.push([S.d.commercial.filter(c => coMine(c) && isISO(c.nextDate) && c.nextDate <= t0).length, "relances", () => go("commercial")]); }
  else if (me === "Matis"){
    tiles.push([S.d.events.filter(e => e.type === "Tournage" && e.status === "Prévu" && e.date >= t0 && e.date <= t7).length, "tournages", () => go("agenda")]);
  } else if (me === "Clara"){
    // Com de l'agence : anciens posts non repris + fiches du client Agence Gacolet pas encore en validation, dans les 14 jours
    tiles.push([S.d.posts.filter(p => postWho(p) === "Clara" && !POST_DONE.includes(p.status) && p.date >= t0 && p.date <= t14).length
      + (S.d.idees || []).filter(f => f.client === AGENCE && isISO(f.date) && f.date >= t0 && f.date <= t14 && fiRank(fiStatut(f)) < fiRank("Chez le client")).length, "posts à préparer", () => { S.ui.agClient = AGENCE; go("agenda"); }]);
    tiles.push([S.d.cevents.filter(e => !e.done && prepBy(e) && prepBy(e) <= t14 && e.date >= t0).length, "temps forts clients", () => { S.ui.ccTab = "soon"; go("clients"); }]);
  } else {
    tiles.push([S.d.commercial.filter(c => coMine(c) && isISO(c.nextDate) && c.nextDate <= t0).length, "relances", () => go("commercial")]);
    tiles.push([S.d.campaigns.filter(c => c.status === "À lancer").length, "campagnes à lancer", () => go("campagnes")]);
  }
  ["main","shoot"].forEach(md => { const pre = md === "shoot" ? "tg:" : "", chs = msgChannels(md);
    const isC = k => k.startsWith(pre + "c:") || k.replace(/^tg:/, "").startsWith("cg:") || k.startsWith("cdm:");
    const team = chs.filter(k => !isC(k)), cli = chs.filter(isC);
    const nt = team.reduce((n, k) => n + unreadIn(k), 0), nc = cli.reduce((n, k) => n + unreadIn(k), 0), fc = cli.find(k => unreadIn(k));
    const open = k => () => { S.ui.msgMode = md; if (md === "shoot") S.ui.msgShoot = k; else S.ui.msgCh = k; remember(); go("messagerie"); };
    const sfx = md === "shoot" ? ", tournage" : "";
    if (nt) tiles.push([nt, (nt > 1 ? "messages" : "message") + (md === "shoot" ? " tournage" : ""), open(team[0])]);
    if (nc) tiles.push([nc, (nc > 1 ? "messages clients" : "message client") + (md === "shoot" ? " tournage" : ""), open(fc)]); });
  tiles.unshift([myTasks, myTasks > 1 ? "tâches" : "tâche", () => { S.ui.tWho = me; go("taches"); }]);
  if (S.role === "owner" && new Date().getDate() <= 5){ if (BI.todo == null) biLoadTodo(); else if (BI.todo) tiles.push([BI.todo, "bilans de " + MONTHS[Number(biPrev().slice(5, 7)) - 1] + " à préparer", () => { S.ui.fiTab = "bilans"; S.ui.biM = biPrev(); remember(); go("fiches"); }]); }
  const s = el("div","w2-tiles");
  tiles.forEach(([n, l, f], i) => { const t = el("button","w2-tile" + (n ? "" : " zero")); t.style.animationDelay = (0.45 + i*0.08) + "s"; t.append(el("b",null,String(n)), el("span",null,l)); if (!n) t.appendChild(el("i",null,"C’est calé")); t.onclick = f; s.appendChild(t); });
  W.appendChild(s);
  /* Le Hameau : le jeu de l’agence, sur ordinateur */
  if (matchMedia("(pointer:fine)").matches && innerWidth >= 900){ const g = el("a","w2-game"); g.href = "/jeu"; g.append(el("b",null,"Entrer dans le Hameau"), el("span",null,"Tes tâches deviennent des quêtes")); W.appendChild(g); }
  root.appendChild(W);
}

/* ---------- Tableau de pilotage (repris du tableau Veleda) ---------- */
let comAt = 0; function loadCom(){ if (Date.now() - comAt < 5 * 60000) return; comAt = Date.now(); GC.api("GET","/api/g-com").then(r => { const was = JSON.stringify(S.com || {}); S.com = r; if (JSON.stringify(r) !== was) renderSoon(); }).catch(() => {}); }
const COM_GOAL = { reels: 10, stories: 2 };
const monthKey = (d) => (d || today()).slice(0, 7);
const MONTHS_FR = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const monthLabel = k => MONTHS_FR[Number(k.slice(5, 7)) - 1] + " " + k.slice(0, 4);
const euro = n => (Math.round(Number(n) || 0)).toLocaleString("fr-FR") + " €";
const pilot = id => S.d.pilotage.find(x => x.id === id) || {};
function bump(col, id, key, delta, base){ const cur = (col === "ca" ? S.d.ca : S.d.pilotage).find(x => x.id === id); const v = Math.max(0, (Number(cur && cur[key]) || 0) + delta);
  return save(col, id, Object.assign({}, cur ? strip(cur) : base || {}, { [key]: v })).catch(() => {}); }
function counter(label, val, goal, onPlus, onMinus, unit){
  const c = el("div","pb-count" + (goal && val >= goal ? " done" : ""));
  const top = el("div","pb-ctop"); const n = el("b",null,String(val)); top.append(n, el("span",null, goal ? "/ " + goal + (unit ? " " + unit : "") : (unit || "")));
  const bar = el("div","pb-bar"); const fill = el("i"); fill.style.width = (goal ? Math.min(100, val / goal * 100) : 0) + "%"; bar.appendChild(fill);
  const bs = el("div","pb-btns"); const m = btn("−","sm", onMinus); m.setAttribute("aria-label","Retirer un, " + label); const p = btn("+","sm lemon", onPlus); p.setAttribute("aria-label","Ajouter un, " + label); bs.append(m, p);
  c.append(el("p","pb-clab", label), top, bar, bs); return c; }
function boardInto(W){
  if (S.role && S.role !== "owner") return;
  const B = el("section","pboard"); B.appendChild(el("h2","w2-lab","Tableau de l’agence"));
  const grid = el("div","pb-grid");
  // La com de Gabriel : 10 réels et 2 stories par jour, relevés automatiquement dans Metricool (marque GABRIEL)
  { const mc = S.com && S.com.ok ? S.com.days || {} : null, id = "com-" + today(), base = { date: today(), who: "Gabriel" };
    const val = (day, k) => mc ? ((mc[day] || {})[k] || 0) : Number(pilot("com-" + day)[k]) || 0;
    const card = el("article","pb-card pb-com"); const h = el("div","pb-h"); h.append(el("h3",null,"La com de Gab, aujourd’hui"), el("span","pb-lock", mc ? "Relié à Metricool" : "Saisie à la main")); card.appendChild(h);
    const row = el("div","pb-row");
    const r1 = counter("Réels", val(today(), "reels"), COM_GOAL.reels, () => bump("pilotage", id, "reels", 1, base), () => bump("pilotage", id, "reels", -1, base)), r2 = counter("Stories", val(today(), "stories"), COM_GOAL.stories, () => bump("pilotage", id, "stories", 1, base), () => bump("pilotage", id, "stories", -1, base));
    if (mc) [r1, r2].forEach(c => c.querySelector(".pb-btns").remove()); row.append(r1, r2); card.appendChild(row);
    const wk = el("div","pb-week"); for (let i = 6; i >= 0; i--){ const day = addDays(today(), -i), rr = val(day, "reels"), ss = val(day, "stories"), ok = rr >= COM_GOAL.reels && ss >= COM_GOAL.stories;
      const dot = el("span", "pb-day" + (ok ? " ok" : (rr || ss) ? " part" : "")); dot.title = fmtDL(day) + " : " + rr + " réels, " + ss + " stories"; dot.textContent = dow(day).slice(0, 1).toUpperCase(); wk.appendChild(dot); }
    card.append(el("p","pb-note","Objectif : " + COM_GOAL.reels + " réels et " + COM_GOAL.stories + " stories par jour sur Instagram. Les 7 derniers jours :"), wk);
    if (!mc) card.appendChild(el("p","pb-note", S.com && S.com.reason === "no-token" ? "Metricool n’est pas encore relié : il manque la clé API Metricool sur le serveur." : "Metricool ne répond pas pour l’instant : saisie à la main."));
    grid.appendChild(card); loadCom(); }
  B.appendChild(grid); W.appendChild(B);
}

/* ---------- Finance : prélèvements, encaissements, à venir, projets (Matis et Gabriel) ---------- */
const FIN = () => S.d.finance || [];
const prList = () => FIN().filter(x => x.kind === "prelevement" && x.active !== false).sort((a, b) => (a.client || "").localeCompare(b.client || "", "fr"));
const pjList = () => FIN().filter(x => x.kind === "projet").sort((a, b) => (a.client || "").localeCompare(b.client || "", "fr"));
const prDate = (p, mk) => mk + "-" + String(Math.min(28, Number(p.day) || 5)).padStart(2, "0");
const FIN_START = "2026-11"; // suivi des prélèvements à partir de novembre 2026
const prRunsIn = (p, mk) => mk >= FIN_START && (!p.start || p.start <= mk) && (!p.end || mk <= p.end) && !(p.skip || []).includes(mk);
// CA estimé d'un mois : abonnements prélevés ce mois-là (montant maximum pour les variables) et échéances de projets prévues
const nextMonth = () => addMonths(monthKey() + "-01", 1).slice(0, 7);
function caEstimate(mk){ const subs = prList().filter(p => prRunsIn(p, mk)), s = subs.reduce((a, p) => a + (Number(p.amount) || 0), 0), dues = pjList().reduce((a, j) => a + (j.due || []).filter(x => !x.done && (x.date || "").slice(0, 7) === mk).reduce((b, x) => b + (Number(x.amount) || 0), 0), 0); return { total: s + dues, subs: s, dues, n: subs.length }; }
const payOf = (p, mk) => { const v = (p.paid || {})[mk]; return v ? (typeof v === "object" ? v : { date: v, amount: Number(p.amount) || 0 }) : null; };
function finEvents(){ // tout ce qui est arrivé, tous types confondus
  const out = []; prList().forEach(p => Object.keys(p.paid || {}).forEach(mk => { const v = payOf(p, mk); out.push({ date: v.date, client: p.client, label: "Prélèvement " + monthLabel(mk) + (p.label ? ", " + p.label : ""), amount: Number(v.amount) || 0 }); }));
  pjList().forEach(j => (j.payments || []).forEach(x => out.push({ date: x.date, client: j.client, label: (j.title || "Projet") + (x.label ? ", " + x.label : ""), amount: Number(x.amount) || 0 })));
  return out.sort((a, b) => (b.date || "").localeCompare(a.date || "")); }
function finUpcoming(days){ const t0 = today(), t1 = addDays(t0, days), out = [], mks = [monthKey(), addMonths(monthKey() + "-01", 1).slice(0, 7), addMonths(monthKey() + "-01", 2).slice(0, 7)];
  prList().forEach(p => mks.forEach(mk => { if (!prRunsIn(p, mk) || payOf(p, mk)) return; const d = prDate(p, mk); if (d <= t1) out.push({ date: d, client: p.client, label: "Prélèvement " + monthLabel(mk) + (p.variable ? " (montant variable)" : ""), amount: Number(p.amount) || 0, late: d < t0, pr: p, mk }); }));
  pjList().forEach(j => (j.due || []).forEach(x => { if (x.date <= t1 && !x.done) out.push({ date: x.date, client: j.client, label: (j.title || "Projet") + (x.label ? ", " + x.label : ""), amount: Number(x.amount) || 0, late: x.date < t0, pj: j, due: x }); }));
  return out.sort((a, b) => a.date.localeCompare(b.date)); }
function markPaid(p, mk){ openForm({ key:"fpp", title:"Prélèvement encaissé, " + p.client, intro: monthLabel(mk), values:{ date: today(), amount: p.amount || "" },
  fields:[{k:"date",label:"Encaissé le",type:"date",half:true,req:"Indique la date."},{k:"amount",label:"Montant (€ HT)",type:"number",half:true}],
  onSave: o => patch("finance", p.id, { paid: Object.assign({}, p.paid || {}, { [mk]: { date: o.date, amount: Number(o.amount) || 0 } }) }) }); }
function editPr(p){ openForm({ key:"fpr", title: p.id ? "Prélèvement, " + p.client : "Nouveau prélèvement", values: Object.assign({ day: 5, active: true }, p, { skipTxt: (p.skip || []).join(", ") }),
  fields:[{k:"client",label:"Client",list:clientNames(),req:"Indique le client."},{k:"label",label:"Formule",half:true},{k:"amount",label:"Montant mensuel (€ HT)",type:"number",half:true},
    {k:"day",label:"Jour du prélèvement",type:"number",half:true},{k:"start",label:"Premier mois",type:"month",half:true},{k:"end",label:"Dernier mois (vide si sans fin)",type:"month",half:true},{k:"skipTxt",label:"Mois sans prélèvement",ph:"Ex. 2026-11, 2027-01",half:true},{k:"variable",label:"Montant variable (au prorata)",type:"check"},{k:"active",label:"Prélèvement actif",type:"check"}],
  onDelete: p.id ? () => remove("finance", p.id) : null,
  onSave: o => { const skip = String(o.skipTxt || "").split(/[ ,;]+/).filter(x => /^\d{4}-\d{2}$/.test(x)); delete o.skipTxt; save("finance", p.id || null, Object.assign(p.id ? strip(p) : { kind: "prelevement", paid: {} }, o, { amount: Number(o.amount) || 0, day: Number(o.day) || 5, skip })); } }); }
function editPj(j){ openForm({ key:"fpj", title: j.id ? (j.title || "Projet") : "Nouveau projet", values: Object.assign({}, j),
  fields:[{k:"client",label:"Client",list:clientNames(),req:"Indique le client."},{k:"title",label:"Projet",ph:"Ex. site internet, film de présentation"},{k:"total",label:"Montant total (€ HT)",type:"number",half:true},{k:"note",label:"Détail",half:true}],
  onDelete: j.id ? () => remove("finance", j.id) : null,
  onSave: o => save("finance", j.id || null, Object.assign(j.id ? strip(j) : { kind: "projet", payments: [], due: [] }, o, { total: Number(o.total) || 0 })) }); }
function vFinance(root){
  if (!DUO.includes(S.me)){ root.appendChild(el("p","empty","Réservé à Matis et Gabriel.")); return; }
  const mk = monthKey(), prs = prList(), ev = finEvents(), up = finUpcoming(35);
  const expected = prs.filter(p => prRunsIn(p, mk)).reduce((a, p) => a + (Number(p.amount) || 0), 0), inMonth = ev.filter(e => (e.date || "").slice(0, 7) === mk).reduce((a, e) => a + e.amount, 0);
  const next30 = up.filter(x => x.date <= addDays(today(), 30)).reduce((a, x) => a + x.amount, 0), pjLeft = pjList().reduce((a, j) => a + Math.max(0, (Number(j.total) || 0) - (j.payments || []).reduce((s, x) => s + (Number(x.amount) || 0), 0)), 0);
  root.appendChild(head("Finance", "Prélèvements, encaissements et projets. Visible par Matis et Gabriel seulement.", [addBtn("Nouveau prélèvement", () => editPr({})), addBtn("Nouveau projet", () => editPj({}))]));
  const nm = nextMonth(), est = caEstimate(nm);
  const k = el("div","fin-kpis"); [[euro(est.total), "CA estimé en " + monthLabel(nm) + " (" + plural(est.n, "abonnement") + (est.dues ? " et " + euro(est.dues) + " d’échéances" : "") + ")"],[euro(expected), "prélèvements prévus en " + monthLabel(mk)],[euro(inMonth), "encaissés en " + monthLabel(mk)],[euro(next30), "à venir sur 30 jours"],[euro(pjLeft), "reste à encaisser sur les projets"]].forEach(([n, l]) => { const c = el("div","fin-kpi"); c.append(el("b",null,n), el("span",null,l)); k.appendChild(c); }); root.appendChild(k);
  // À venir
  root.appendChild(el("h2","fin-h","Ce qui va arriver"));
  { const {w, tb} = table(["Date","Client","Objet","Montant",""]); if (!up.length) root.appendChild(el("p","empty","Rien de prévu sur les 35 prochains jours."));
    S.ui.finOpen = S.ui.finOpen || {};
    const groups = {}; up.filter(x => x.pr).forEach(x => (groups[x.date] = groups[x.date] || []).push(x));
    const shown = new Set(); up.forEach(x => { if (!x.pr || groups[x.date].length < 3) return; if (shown.has(x.date)) return; shown.add(x.date); const g = groups[x.date], open = !!S.ui.finOpen[x.date];
      const tr = el("tr","row fin-grp" + (x.late ? " r2" : "")); tr.onclick = () => { S.ui.finOpen[x.date] = !open; render(); };
      td(tr, fmtD(x.date) + (x.late ? ", en retard" : ""),"nw"); td(tr, (open ? "▾ " : "▸ ") + plural(g.length, "client"),"nw"); td(tr, el("div","note","Prélèvements de " + monthLabel(x.mk) + (open ? "" : ", clique pour le détail"))); td(tr, euro(g.reduce((a, y) => a + y.amount, 0)),"nw");
      const all = btn("Tout encaissé","sm", e => { e.stopPropagation(); if (!confirm("Noter les " + g.length + " prélèvements du " + fmtFR(x.date) + " comme encaissés, au montant prévu ?")) return; g.forEach(y => patch("finance", y.pr.id, { paid: Object.assign({}, y.pr.paid || {}, { [y.mk]: { date: x.date <= today() ? x.date : today(), amount: y.amount } }) })); }); td(tr, all, "nw"); tb.appendChild(tr);
      if (open) g.forEach(y => tb.appendChild(upRow(y))); });
    function upRow(x){ const tr = el("tr","row" + (x.late ? " r2" : "")); td(tr, fmtD(x.date) + (x.late ? ", en retard" : ""),"nw"); td(tr, clientTag(x.client),"nw"); td(tr, el("div","note",x.label)); td(tr, euro(x.amount),"nw");
      const b = btn("Encaissé","sm lemon", e => { e.stopPropagation(); if (x.pr) markPaid(x.pr, x.mk); else { const due = (x.pj.due || []).map(d => d === x.due ? Object.assign({}, d, { done: true }) : d); patch("finance", x.pj.id, { due, payments: (x.pj.payments || []).concat([{ date: today(), amount: x.amount, label: x.due.label || "échéance" }]) }); } }); td(tr, b, "nw"); return tr; }
    up.filter(x => !x.pr || groups[x.date].length < 3).forEach(x => tb.appendChild(upRow(x)));
    if (false) up.forEach(x => { const tr = el("tr","row" + (x.late ? " r2" : "")); td(tr, fmtD(x.date) + (x.late ? ", en retard" : ""),"nw"); td(tr, clientTag(x.client),"nw"); td(tr, el("div","note",x.label)); td(tr, euro(x.amount),"nw");
      const b = btn("Encaissé","sm lemon", e => { e.stopPropagation(); if (x.pr) markPaid(x.pr, x.mk); else { const due = (x.pj.due || []).map(d => d === x.due ? Object.assign({}, d, { done: true }) : d); patch("finance", x.pj.id, { due, payments: (x.pj.payments || []).concat([{ date: today(), amount: x.amount, label: x.due.label || "échéance" }]) }); } }); td(tr, b, "nw"); tb.appendChild(tr); });
    if (up.length) root.appendChild(w); }
  // Prélèvements
  root.appendChild(el("h2","fin-h","Prélèvements mensuels"));
  { const {w, tb} = table(["Client","Formule","Montant","Jour","~" + monthLabel(mk)]);
    prs.forEach(p => { const tr = el("tr","row"); tr.onclick = () => editPr(p); const v = payOf(p, mk); td(tr, clientTag(p.client),"nw"); td(tr, el("div","note",(p.label || "") + (p.start && p.start > mk ? ", dès " + monthLabel(p.start) : "") + (p.end ? ", jusqu’à " + monthLabel(p.end) : "") + ((p.skip || []).length ? ", pas en " + p.skip.map(monthLabel).join(", ") : "")));
      td(tr, euro(p.amount) + (p.variable ? " max" : ""),"nw"); td(tr, "le " + (p.day || 5),"nw hm");
      if (!prRunsIn(p, mk)) td(tr, "pas encore","nw hm muted"); else if (v) td(tr, el("span","pill ok","Encaissé le " + fmtFR(v.date)),"nw hm"); else { const b = btn("Encaissé","sm", e => { e.stopPropagation(); markPaid(p, mk); }); td(tr, b, "nw hm"); } tb.appendChild(tr); });
    const tr = el("tr","band"); const c = el("td",null,"TOTAL " + euro(prs.reduce((a, p) => a + (Number(p.amount) || 0), 0)) + " HT PAR MOIS"); c.colSpan = 5; tr.appendChild(c); tb.appendChild(tr); root.appendChild(w); }
  // Projets
  root.appendChild(el("h2","fin-h","Projets"));
  { const g = el("div","pb-grid"); pjList().forEach(j => { const pays = (j.payments || []).slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")), got = pays.reduce((a, x) => a + (Number(x.amount) || 0), 0), total = Number(j.total) || 0;
      const card = el("article","pb-card"); const h = el("div","pb-h"); h.append(el("h3",null, j.title || j.client), btn("Modifier","sm", () => editPj(j))); card.appendChild(h); card.appendChild(el("p","pb-note", j.client + (j.note ? ", " + j.note : "")));
      const big = el("div","pb-big"); big.append(el("b",null, euro(got)), el("span",null, total ? "encaissés sur " + euro(total) : "encaissés, montant total à renseigner (Modifier)")); card.appendChild(big);
      const bar = el("div","pb-bar xl"); const fill = el("i"); fill.style.width = (total ? Math.min(100, got / total * 100) : 0) + "%"; bar.appendChild(fill); card.appendChild(bar);
      if (total) card.appendChild(el("p","pb-note" + (total - got > 0 ? " pb-due" : ""), total - got > 0 ? "Il manque " + euro(total - got) + "." : "Tout est encaissé."));
      const lst = (arr, done) => { const ul = el("ul","pb-pays"); arr.forEach(x => { const li = el("li"); li.append(el("span",null, fmtFR(x.date) + (x.label ? ", " + x.label : "") + (done ? "" : x.done ? " (payée)" : " (prévue)")), el("b",null, euro(x.amount)));
        li.appendChild(btn("Retirer","sm", () => { if (!confirm("Retirer cette ligne ?")) return; patch("finance", j.id, done ? { payments: (j.payments || []).filter(y => y !== x) } : { due: (j.due || []).filter(y => y !== x) }); })); ul.appendChild(li); }); return ul; };
      if (pays.length){ card.appendChild(el("p","pb-clab","Encaissé")); card.appendChild(lst(pays, true)); }
      const due = (j.due || []).filter(x => !x.done); if (due.length){ card.appendChild(el("p","pb-clab","Échéances prévues")); card.appendChild(lst(due, false)); }
      const bs = el("div","fin-btns");
      bs.append(btn("Ajouter un encaissement","sm lemon", () => openForm({ key:"fpa", title:"Encaissement, " + (j.title || j.client), values:{ date: today(), amount: "", label: "" }, fields:[{k:"date",label:"Date",type:"date",half:true,req:"Indique la date."},{k:"amount",label:"Montant (€ HT)",type:"number",half:true,req:"Indique le montant."},{k:"label",label:"Objet",ph:"Ex. acompte 30 %"}],
        onSave: o => patch("finance", j.id, { payments: (j.payments || []).concat([{ date: o.date, amount: Number(o.amount) || 0, label: o.label || "" }]) }) })),
        btn("Prévoir une échéance","sm", () => openForm({ key:"fpd", title:"Échéance, " + (j.title || j.client), values:{ date: addDays(today(), 15), amount: "", label: "" }, fields:[{k:"date",label:"Date prévue",type:"date",half:true,req:"Indique la date."},{k:"amount",label:"Montant (€ HT)",type:"number",half:true,req:"Indique le montant."},{k:"label",label:"Objet",ph:"Ex. solde à la livraison"}],
        onSave: o => patch("finance", j.id, { due: (j.due || []).concat([{ date: o.date, amount: Number(o.amount) || 0, label: o.label || "" }]) }) })));
      card.appendChild(bs); g.appendChild(card); });
    if (!pjList().length) root.appendChild(el("p","empty","Aucun projet en cours.")); root.appendChild(g); }
  // Ce qui est arrivé
  root.appendChild(el("h2","fin-h","Ce qui est arrivé"));
  { if (!ev.length) root.appendChild(el("p","empty","Aucun encaissement noté pour l’instant. Utilise les boutons Encaissé."));
    else { const {w, tb} = table(["Date","Client","Objet","Montant"]); ev.slice(0, 60).forEach(e => { const tr = el("tr","row"); td(tr, fmtFR(e.date),"nw"); td(tr, clientTag(e.client),"nw"); td(tr, el("div","note",e.label)); td(tr, euro(e.amount),"nw"); tb.appendChild(tr); }); root.appendChild(w); } }
}

/* ---------- Chalet : plan de chiffre d'affaires et objectifs de Gab (d'après le Google Sheet du plan chalet) ---------- */
function vChalet(root){
  if (!DUO.includes(S.me)){ root.appendChild(el("p","empty","Réservé à Matis et Gabriel.")); return; }
  const P = S.d.ca.find(x => x.id === "plan-chalet"); if (!P || !P.months){ root.appendChild(head("Chalet","Le plan se charge…")); return; }
  const doc = id => S.d.ca.find(x => x.id === id) || {}, mk = monthKey(), mi = Math.max(0, P.months.findIndex(m => m.month === mk)), M = P.months[mi] || P.months[0], md = doc("m-" + M.month);
  const days = Math.round((parseISO(P.deadline) - parseISO(today())) / 864e5);
  root.appendChild(head("Objectif chalet", "Acte au plus tard le " + fmtFR(P.deadline) + ". Chalet visé " + euro(P.price) + ", trésorerie à l’acte " + euro(P.cashNeeded) + ". Visible par Matis et Gabriel seulement."));
  const nm = nextMonth(), nM = P.months.find(m => m.month === nm), est = caEstimate(nm);
  const k = el("div","fin-kpis"); [[String(days), "jours avant l’acte"],[euro(est.total), "CA estimé en " + monthLabel(nm) + (nM ? " sur " + euro(nM.caObj) + " visés" + (est.total < nM.caObj ? ", il manque " + euro(nM.caObj - est.total) : "") : "")],[euro(Number(md.real) || 0), "CA de " + monthLabel(M.month) + " sur " + euro(M.caObj)],[euro(Number(doc("m-" + M.month).apport) || 0), "apport disponible, visé " + euro(M.apport)],[euro(P.apportGoal), "apport à 50/50 visé fin septembre 2027"]].forEach(([n, l]) => { const c = el("div","fin-kpi"); c.append(el("b",null,n), el("span",null,l)); k.appendChild(c); }); root.appendChild(k);
  const editMonth = m => { const d = doc("m-" + m.month); openForm({ key:"chm", title: monthLabel(m.month), intro:"Objectif du mois : " + euro(m.caObj) + " (minimum " + euro(m.caMin) + ").", values:{ real: d.real || "", tG: d.tG || "", tP: d.tP || "", apport: d.apport || "", signs: d.signs || "" },
    fields:[{k:"real",label:"CA HT fait ce mois (€)",type:"number",half:true},{k:"signs",label:"Signatures cumulées",type:"number",half:true},{k:"tG",label:"Trésorerie Gacolet fin de mois (€)",type:"number",half:true},{k:"tP",label:"Trésorerie Paul Audio fin de mois (€)",type:"number",half:true},{k:"apport",label:"Apport chalet disponible (€)",type:"number"}],
    onSave: o => save("ca", "m-" + m.month, Object.assign({}, d.id ? strip(d) : {}, { month: m.month, real: Number(o.real) || 0, signs: Number(o.signs) || 0, tG: Number(o.tG) || 0, tP: Number(o.tP) || 0, apport: Number(o.apport) || 0 })) }); };
  // Mois en cours
  { const card = el("article","pb-card ch-now"); const h = el("div","pb-h"); h.append(el("h3",null,"CA de " + monthLabel(M.month)), btn("Saisir le mois","sm lemon", () => editMonth(M))); card.appendChild(h);
    const real = Number(md.real) || 0, miss = Math.max(0, M.caObj - real); const big = el("div","pb-big"); big.append(el("b",null, euro(real)), el("span",null, "sur " + euro(M.caObj) + " visés, minimum " + euro(M.caMin))); card.appendChild(big);
    const bar = el("div","pb-bar xl"); const f = el("i"); f.style.width = Math.min(100, real / M.caObj * 100) + "%"; bar.appendChild(f); card.appendChild(bar);
    card.appendChild(el("p","pb-note" + (miss ? " pb-due" : ""), miss ? "Il manque " + euro(miss) + " pour l’objectif du mois." : "Objectif du mois atteint (" + Math.round(real / M.caObj * 100) + " %)."));
    card.appendChild(el("p","pb-note","Mettre de côté ce mois-ci : " + euro(M.gSave) + " chez Gacolet (trésorerie visée " + euro(M.gTreso) + ") et " + euro(M.pSave) + " chez Paul Audio (trésorerie visée " + euro(M.pTreso) + ")."));
    root.appendChild(card); }
  // Les 12 mois
  root.appendChild(el("h2","fin-h","Les 12 mois du plan"));
  { const {w, tb} = table(["Mois","CA visé","~Minimum","CA estimé","CA fait","Écart","~Trésorerie Gacolet","~Trésorerie Paul Audio","~Apport visé","~Apport réel","~Signatures"]);
    P.months.forEach(m => { const d = doc("m-" + m.month), real = d.real != null ? Number(d.real) : null, past = m.month < mk; const tr = el("tr","row" + (m.month === mk ? " pub" : "") + (real != null && real < m.caMin && past ? " r2" : "")); tr.onclick = () => editMonth(m);
      td(tr, monthLabel(m.month),"nw ttl"); td(tr, euro(m.caObj),"nw"); td(tr, euro(m.caMin),"nw hm"); td(tr, m.month >= mk ? euro(caEstimate(m.month).total) : "","nw hm"); td(tr, real != null ? euro(real) : "","nw"); td(tr, real != null ? (real >= m.caObj ? "+" : "") + euro(real - m.caObj) : "","nw");
      td(tr, (d.tG ? euro(d.tG) : "") + " / " + euro(m.gTreso),"nw hm"); td(tr, (d.tP ? euro(d.tP) : "") + " / " + euro(m.pTreso),"nw hm"); td(tr, euro(m.apport),"nw hm"); td(tr, d.apport ? euro(d.apport) : "","nw hm"); td(tr, (d.signs || "") + " / " + m.signs,"nw hm"); tb.appendChild(tr); });
    root.appendChild(w); }
  // Objectifs de Gab : semaine en cours
  root.appendChild(el("h2","fin-h","Objectifs de Gab"));
  { const W = P.week, mon = (() => { const d = parseISO(today()), wd = (d.getDay() + 6) % 7; return addDays(today(), -wd); })(), id = "w-" + mon, d = doc(id), num = Math.floor((parseISO(mon) - parseISO(W.start)) / (7 * 864e5)) + 1;
    const card = el("article","pb-card"); const h = el("div","pb-h"); h.append(el("h3",null,"Semaine " + num + ", du " + fmtFR(mon))); card.appendChild(h);
    card.appendChild(el("p","pb-note","Objectifs de la semaine (onglet Suivi). Chaque jour : " + P.day.calls + " appels et " + P.day.rdvP + " rendez-vous pris. " + P.signRule));
    const row = el("div","pb-row");
    [["calls","Appels",W.calls],["convs","Conversations",W.convs],["rdvP","RDV pris",W.rdvP],["rdvT","RDV tenus",W.rdvT],["props","Propositions",W.props],["signs","Signatures",W.signs]].forEach(([key, lab, goal]) =>
      row.appendChild(counter(lab, Number(d[key]) || 0, goal, () => bump("ca", id, key, 1, { week: mon }), () => bump("ca", id, key, -1, { week: mon }))));
    card.appendChild(row);
    const v = el("div","fin-btns"); v.appendChild(btn("Virements de la semaine","sm", () => openForm({ key:"chv", title:"Virements de la semaine " + num, values:{ virG: d.virG || "", virP: d.virP || "" }, fields:[{k:"virG",label:"Virement Gacolet (€)",type:"number",half:true},{k:"virP",label:"Virement Paul Audio (€)",type:"number",half:true}],
      onSave: o => save("ca", id, Object.assign({}, d.id ? strip(d) : { week: mon }, { virG: Number(o.virG) || 0, virP: Number(o.virP) || 0 })) })));
    const tot = S.d.ca.filter(x => /^w-/.test(x.id)).reduce((a, x) => a + (Number(x.virG) || 0) + (Number(x.virP) || 0), 0); v.appendChild(el("span","pb-note","Réserve cumulée : " + euro(tot) + (d.virG || d.virP ? ", cette semaine " + euro((Number(d.virG) || 0) + (Number(d.virP) || 0)) : "")));
    card.appendChild(v); root.appendChild(card);
    const weeks = S.d.ca.filter(x => /^w-\d{4}-\d{2}-\d{2}$/.test(x.id) && x.id !== id).sort((a, b) => b.id.localeCompare(a.id)).slice(0, 8);
    if (weeks.length){ const {w, tb} = table(["Semaine","Appels","Conversations","RDV pris","RDV tenus","Propositions","Signatures"]); weeks.forEach(x => { const tr = el("tr","row"); td(tr, "du " + fmtFR(x.id.slice(2)),"nw"); ["calls","convs","rdvP","rdvT","props","signs"].forEach(k2 => td(tr, (x[k2] || 0) + " / " + W[k2],"nw")); tb.appendChild(tr); }); root.appendChild(w); } }
  // Portes de décision
  root.appendChild(el("h2","fin-h","Portes de décision"));
  { const g = el("div","pb-grid"); (P.gates || []).forEach(gt => { const r = doc("gate-" + gt.n), card = el("article","pb-card" + (gt.date < today() && !r.result ? " ch-late" : ""));
      const h = el("div","pb-h"); h.append(el("h3",null,"Porte " + gt.n + ", " + fmtFR(gt.date))); const sel = el("select","pick"); [["","Résultat à noter"],["ok","Objectif atteint"],["mid","Entre minimum et objectif"],["low","Sous le minimum"]].forEach(([v, l]) => { const o = el("option",null,l); o.value = v; sel.appendChild(o); }); sel.value = r.result || "";
      sel.onchange = () => save("ca", "gate-" + gt.n, { result: sel.value, at: today() }); h.appendChild(sel); card.appendChild(h);
      card.append(el("p","pb-note","Objectif : " + gt.goal), el("p","pb-note","Minimum ou alerte : " + gt.min));
      const dec = r.result ? gt[r.result] : ""; if (dec) card.appendChild(el("p","ch-dec","Décision : " + dec)); g.appendChild(card); }); root.appendChild(g); }
  root.appendChild(el("p","status","Chiffres repris du fichier « " + P.source + " » sur le Drive."));
}

/* ---------- Tâches ---------- */
/* Rushs à monter, dans les tâches : retour de tournage, qui monte, statut */
function rushBlock(root, who){
  const rows = S.d.rushes.filter(r => r.kind !== "reel" && !rushReady(r) && r.status !== "Posté" && (who === "Tous" || !r.editor || r.editor === who)).sort((a,b) => (RUSH_STATUS.indexOf(a.status) - RUSH_STATUS.indexOf(b.status)) || (a.shotAt||"").localeCompare(b.shotAt||""));
  const h = el("div","rb-h"); h.append(el("h2","fin-h","Rushs à monter" + (rows.length ? " (" + rows.length + ")" : "")), btn("Rushs disponibles","sm lemon", () => editRush({client:""}))); root.appendChild(h);
  if (!rows.length){ root.appendChild(el("p","empty","Aucun rush en attente de montage. Après un tournage, clique sur Rushs disponibles.")); return; }
  const {w, tb} = table(["Client","Tourné le","Ce qui a été tourné","Qui monte","Statut","~Rushs"]);
  rows.forEach(r => { const tr = el("tr","row"); tr.onclick = () => editRush(r);
    td(tr, clientTag(r.client),"nw"); td(tr, fmtFR(r.shotAt),"nw"); td(tr, r.content,"ttl w"); td(tr, r.editor || el("span","pill l2","À préciser"));
    const sg = segm(RUSH_STATUS.map(x => [x,x]), r.status, v => writable() && patch("rushes", r.id, {status:v})); sg.onclick = e => e.stopPropagation(); sg.style.transform = "scale(.88)"; sg.style.transformOrigin = "left center"; td(tr, sg,"nw");
    const l = linkNode(r.link, "Rushs"); if (l instanceof Node) l.onclick = e => e.stopPropagation(); td(tr, l, "hm"); tb.appendChild(tr); });
  root.appendChild(w); root.appendChild(el("h2","fin-h","Tâches"));
}
function vTaches(root){
  const who = S.ui.tWho || S.me || "Gabriel";
  const list = who === "Terminées" ? null : S.d.tasks.filter(t => (who === "Tous" || quiT(t).includes(who)) && !t.done);
  const counts = Object.fromEntries(OWNERS.map(p => [p, openTasks().filter(t => quiT(t).includes(p)).length])); counts["Tous"] = openTasks().length; counts["Terminées"] = S.d.tasks.filter(t => t.done).length;
  root.appendChild(head("Tâches", "Une tâche peut avoir plusieurs personnes. Une tâche cochée part dans les archives.", [addBtn("Ajouter une tâche", () => editTask({}))]));
  const f = el("div","filters"); f.appendChild(chipBar(OWNERS.concat(["Tous","Terminées"]).map(p => [p, p === "Terminées" ? "Archives" : p]), who, v => { S.ui.tWho = v; remember(); render(); }, counts));
  const tri = ["date","client"].includes(S.ui.tSort) ? S.ui.tSort : "pole";
  if (who !== "Terminées") f.appendChild(segm([["pole","Par catégorie"],["client","Par client"],["date","Par date"]], tri, v => { S.ui.tSort = v; remember(); render(); }));
  root.appendChild(f);
  if (who === "Terminées"){
    const done = S.d.tasks.filter(t => t.done).sort((a,b) => (b.doneAt||"").localeCompare(a.doneAt||""));
    const {w, tb} = table(["Terminée le","Personne","Client","Tâche","Note",""]);
    if (!done.length) root.appendChild(el("p","empty","Aucune tâche archivée."));
    done.forEach(t => { const tr = el("tr","row done"); tr.onclick = () => openTask(t); td(tr, fmtFR(t.doneAt),"nw"); td(tr, quiTxt(t)); td(tr, clientTag(t.client),"nw"); td(tr, t.title,"ttl w"); td(tr, el("div","note",t.note)); const b = btn("Rouvrir","sm", e => { e.stopPropagation(); patch("tasks", t.id, {done:false, doneAt:""}); }); b.disabled = !writable(); td(tr, b); tb.appendChild(tr); });
    root.appendChild(w); return;
  }
  const {w, tb} = table(["Fait","~Client","À faire","Date","~Retard","~Note"].concat(who === "Tous" ? ["Qui"] : []));
  const cols = who === "Tous" ? 7 : 6;
  const byDate = (a,b) => { const da = isISO(a.date) ? a.date : "9999", db = isISO(b.date) ? b.date : "9999"; return da.localeCompare(db) || (a.createdAt||a.updatedAt||"").localeCompare(b.createdAt||b.updatedAt||""); };
  // Par catégorie : dans chaque catégorie, les tâches sont rangées par client puis par date ; par client : un bandeau par client
  const byClient = (a,b) => (a.client || "~").localeCompare(b.client || "~", "fr") || byDate(a, b);
  const groups = tri === "date" ? [["", null, list.slice().sort(byDate)]]
    : tri === "client" ? [...new Set(list.map(t => t.client || ""))].sort((a,b) => (a || "~").localeCompare(b || "~", "fr")).map(c => [c, (c || "Sans client").toUpperCase(), list.filter(t => (t.client || "") === c).sort(byDate)])
    : POLES.map(([code, label]) => [code, label, list.filter(t => poleOf(t) === code).sort(byClient)]);
  groups.forEach(([code, label, rows]) => {
    if (!rows.length) return;
    if (label) band(tb, label, rows.length, cols);
    rows.forEach(t => {
      const n = t.done ? 0 : lateDays(t.date);
      const tr = el("tr","row"+(t.done ? " done" : "")+(lateClass(n) ? " r"+lateClass(n) : "")); tr.onclick = () => openTask(t);
      td(tr, checkbox(t.done, v => patch("tasks", t.id, {done:v, doneAt: v ? today() : ""}).then(() => v && toast("Tâche faite, rangée dans les archives."))));
      td(tr, clientTag(t.client),"nw hm"); mo(td(tr, t.title,"ttl w"), [t.client, n ? n+" j de retard" : ""].filter(Boolean).join(", ")); { const c = td(tr, t.date ? fmtD(t.date) : "—","nw"); if (isISO(t.postDate)) c.appendChild(el("div","note","posté le " + fmtD(t.postDate))); } td(tr, n ? n+" j" : "","nw hm"); td(tr, el("div","note",t.note),"hm");
      if (who === "Tous") td(tr, quiTxt(t),"nw");
      tb.appendChild(tr);
    });
  });
  if (!list.length) root.appendChild(el("p","empty","Aucune tâche ouverte pour "+who+". Ajoute-en une avec le bouton en haut."));
  else root.appendChild(w);
  root.appendChild(el("p","status","Couleurs : jaune de 3 à 6 jours de retard, orange de 7 à 13, rouge à partir de 14."));
}

/* ---------- Commercial ---------- */
function vCommercial(root){
  const q = norm(S.ui.coQ), me = S.me || "Gabriel", full = S.role === "owner";
  const who = full ? (["Tous"].concat(SALES).includes(S.ui.coWho) ? S.ui.coWho : (SALES.includes(me) ? me : "Tous")) : me;
  const base = S.d.commercial.filter(c => who === "Tous" || coOwner(c) === who);
  if (S.ui.coKind === "Appels"){ root.appendChild(head(full ? "Commercial" : "Mes prospects", "Listes d’appels : génère une liste d’entreprises à appeler, appelle, et passe en prospect celles qui sont intéressées.", [addBtn("Générer une liste", () => callGen())]));
    const f0 = el("div","filters");
    if (full){ const cnt = Object.fromEntries(SALES.map(p => [p, S.d.commercial.filter(c => c.kind === "Appel" && coOwner(c) === p).length])); cnt.Tous = S.d.commercial.filter(c => c.kind === "Appel").length; f0.appendChild(chipBar(SALES.concat(["Tous"]).map(p => [p, p]), who, v => { S.ui.coWho = v; remember(); render(); }, cnt)); }
    f0.appendChild(segm([["Tous","Tous"],["Clients","Clients"],["Prospects","Prospects"],["Appels","Listes d’appels"]], S.ui.coKind, v => { S.ui.coKind = v; remember(); render(); })); root.appendChild(f0);
    return vCalls(root, base.filter(c => c.kind === "Appel"), who, full); }
  const all = base.filter(c => c.kind !== "Appel" && (S.ui.coKind === "Tous" || c.kind === (S.ui.coKind === "Clients" ? "Client" : "Prospect")) && (!q || norm([c.company,c.stage,c.notes,c.contact,c.nextAction,c.holdCat,c.holdReason].join(" ")).includes(q)));
  const due = base.filter(c => isISO(c.nextDate) && c.nextDate <= today()).length;
  root.appendChild(head(full ? "Commercial" : "Mes prospects", plural(due,"action due","actions dues")+" aujourd’hui ou en retard, rythme de relance J+3, J+7, J+14, J+30", [addBtn("Nouveau prospect", () => editCommercial({}))]));
  const f = el("div","filters");
  if (full){ const cnt = Object.fromEntries(SALES.map(p => [p, S.d.commercial.filter(c => c.kind !== "Appel" && coOwner(c) === p).length])); cnt.Tous = S.d.commercial.filter(c => c.kind !== "Appel").length;
    f.appendChild(chipBar(SALES.concat(["Tous"]).map(p => [p, p]), who, v => { S.ui.coWho = v; remember(); render(); }, cnt)); }
  f.appendChild(segm([["Tous","Tous"],["Clients","Clients"],["Prospects","Prospects"],["Appels","Listes d’appels"]], S.ui.coKind, v => { S.ui.coKind = v; remember(); render(); }));
  const s = el("input","search"); s.id = "co-q"; s.type = "search"; s.placeholder = "Chercher une entreprise"; s.value = S.ui.coQ; s.oninput = () => { S.ui.coQ = s.value; renderSoon(); };
  f.appendChild(s); root.appendChild(f);
  const showWho = full && who === "Tous";
  const {w, tb} = table(["Entreprise","~Étape","Prochaine action","Date","~Retard","~Dernier contact","~Relance"].concat(showWho ? ["Commercial"] : []));
  const RS = c => c.kind === "Prospect" && c.source === "Réseaux sociaux";
  const holdCat = c => CO_HOLD.includes(c.holdCat) ? c.holdCat : "Autre";
  [["Abonnement","ABONNEMENT"],["Meta","META"],["Prestation unique","PRESTATION UNIQUE"],["?","À CLASSER"],["Réseaux","PROSPECTS RÉSEAUX"],["Prospect","PROSPECTS"]].concat(CO_HOLD.map(h => ["H:"+h, "EN ATTENTE · "+h.toUpperCase()])).forEach(([k, label]) => {
    const rows = all.filter(c => k.startsWith("H:") ? c.hold && holdCat(c) === k.slice(2) : c.hold ? false : k === "Réseaux" ? RS(c) : k === "Prospect" ? c.kind === "Prospect" && !RS(c) : c.kind === "Client" && (coCat(c) || "?") === k).sort((a,b) => (a.nextDate||"9999").localeCompare(b.nextDate||"9999"));
    if (!rows.length) return; band(tb, label, rows.length, showWho ? 8 : 7);
    rows.forEach(c => { const n = lateDays(c.nextDate); const tr = el("tr","row"+(lateClass(n) ? " r"+lateClass(n) : "")); tr.onclick = () => openCommercial(c);
      mo(td(tr, c.company,"ttl w"), c.stage); td(tr, el("div","note",c.hold ? "En attente : " + (c.holdReason||"") : c.stage),"hm"); td(tr, el("div","note",c.nextAction)); td(tr, fmtD(c.nextDate),"nw"); td(tr, n ? n+" j" : "","nw hm"); td(tr, el("div","note",c.lastContact),"hm"); td(tr, c.relance,"nw hm");
      if (showWho){ const sel = el("select","inl"); SALES.forEach(x => { const o = el("option",null,x); o.value = x; sel.appendChild(o); }); sel.value = coOwner(c); sel.disabled = !writable(); sel.onclick = e => e.stopPropagation(); sel.onchange = () => patch("commercial", c.id, {owner: sel.value}).then(() => toast(c.company + " attribué à " + sel.value + ".")); td(tr, sel, "nw"); }
      tb.appendChild(tr); });
  });
  if (!all.length) root.appendChild(el("p","empty", S.ui.coQ ? "Aucune entreprise ne correspond." : "Aucune fiche pour l’instant."));
  else root.appendChild(w);
  root.appendChild(el("p","status","Ouvre une ligne pour appliquer un compte rendu : pas de réponse, devis envoyé, date donnée, pas intéressé, signé ou en attente."));
}

/* ---------- Listes d'appels ----------
   Lignes « Appel » du Commercial : une liste = un nom commun. On appelle, on note le résultat, et un bouton fait passer la ligne en prospect.
   Génération : annuaire public des entreprises (activité, zone, taille), sans les entreprises déjà connues. Import : coller une liste (Claude, Sheets, fichier). */
const CALL_DOMAINS = [["Plombiers, chauffagistes, climatisation","43.22A,43.22B"],["Électriciens","43.21A"],["Maçons, gros œuvre","43.99C,41.20A,41.20B"],["Menuisiers, charpentiers","43.32A,43.32B,43.91A"],
  ["Couvreurs, étanchéité","43.91B,43.99A"],["Peintres, plâtriers, carreleurs","43.34Z,43.31Z,43.33Z"],["Paysagistes, jardins","81.30Z"],["Piscines, travaux spécialisés","43.99D,43.99E"],
  ["Restaurants","56.10A,56.10C"],["Bars, cafés","56.30Z"],["Boulangeries, pâtisseries","10.71C,10.71D"],["Coiffeurs, instituts de beauté","96.02A,96.02B"],["Garages, réparation auto","45.20A,45.20B"],
  ["Vente de voitures","45.11Z"],["Agences immobilières","68.31Z"],["Salles de sport, coachs","93.13Z,93.12Z,85.51Z"],["Boutiques de vêtements","47.71Z"],["Nettoyage, propreté","81.21Z,81.22Z"],
  ["Organismes de formation","85.59A,85.59B"],["Santé, bien-être","86.90E,86.90F"],["Hôtels, hébergement","55.10Z,55.20Z,55.30Z"],["Location de matériel","77.32Z,77.39Z"],["Commerce de gros","46.90Z,46.73A,46.69B"],["Autre (mot-clé seul)",""]];
const CALL_ST = [["","À appeler"],["rappeler","À rappeler"],["absent","Pas de réponse"],["non","Pas intéressé"]];
const callFind = c => "https://www.google.com/search?q=" + encodeURIComponent([c.company, c.city, "téléphone"].filter(Boolean).join(" "));
function vCalls(root, rows, who, full){
  const lists = [...new Set(rows.map(c => c.list || "Sans nom"))].sort((a, b) => a.localeCompare(b, "fr"));
  if (!rows.length){ const e = el("div","empty"); e.append(el("p", null, "Aucune liste d’appels pour l’instant."), btn("Générer une liste","lemon", () => callGen()), document.createTextNode(" "), btn("Coller une liste","", () => callImport())); root.appendChild(e); return; }
  const cur = lists.includes(S.ui.clList) ? S.ui.clList : lists[0];
  const bar = el("div","filters"); bar.appendChild(chipBar(lists.map(l => [l, l]), cur, v => { S.ui.clList = v; remember(); render(); }, Object.fromEntries(lists.map(l => [l, rows.filter(c => (c.list || "Sans nom") === l && c.callStatus !== "non").length]))));
  bar.appendChild(btn("Coller une liste","sm", () => callImport())); root.appendChild(bar);
  const L = rows.filter(c => (c.list || "Sans nom") === cur), st = CALL_ST.some(x => x[0] === S.ui.clSt) ? S.ui.clSt : "";
  const acts = el("div","fin-btns");
  acts.appendChild(segm(CALL_ST.map(([k, l]) => [k, l + " " + L.filter(c => (c.callStatus || "") === k).length]), st, v => { S.ui.clSt = v; remember(); render(); }));
  if (full){ const sel = el("select","inl"); [["","Donner toute la liste à…"]].concat(SALES.map(p => [p, p])).forEach(([v, l]) => { const o = el("option", null, l); o.value = v; sel.appendChild(o); });
    sel.onchange = async () => { if (!sel.value) return; try { await GC.api("POST","/api/g-calllist", { name: cur, action: "owner", owner: sel.value }); toast("Liste « " + cur + " » donnée à " + sel.value + "."); } catch(e){ toast(e.message); } }; acts.appendChild(sel); }
  acts.appendChild(btn("Renommer","sm", () => openForm({ key:"clr", title:"Renommer la liste", values:{ to: cur }, fields:[{k:"to",label:"Nouveau nom",req:"Donne un nom."}], onSave: async o => { await GC.api("POST","/api/g-calllist", { name: cur, action: "rename", to: o.to }); S.ui.clList = o.to; remember(); } })));
  let armed = false; const del = btn("Supprimer la liste","sm danger", async () => { if (!armed){ armed = true; del.textContent = "Confirmer : supprimer " + L.length + " lignes"; return; } try { await GC.api("POST","/api/g-calllist", { name: cur, action: "delete" }); toast("Liste supprimée (les lignes passées en prospect restent)."); } catch(e){ toast(e.message); } }); acts.appendChild(del);
  root.appendChild(acts);
  if (L[0] && L[0].target) root.appendChild(el("p","muted", "Ciblage : " + L[0].target));
  const show = L.filter(c => (c.callStatus || "") === st).sort((a, b) => (a.city || "").localeCompare(b.city || "", "fr") || a.company.localeCompare(b.company, "fr"));
  if (!show.length){ root.appendChild(el("p","empty", st === "" ? "Toute la liste est appelée. Bravo." : "Personne dans cette case.")); return; }
  const {w, tb} = table(["Entreprise","Ville","Téléphone","Résultat","Note"].concat(full ? ["Commercial"] : []).concat([""]));
  show.forEach(c => { const tr = el("tr","row");
    const c0 = el("div"); c0.append(el("div","ttl", c.company)); const sub = el("div","note"); [c.contact, c.rating ? "★ " + c.rating : ""].filter(Boolean).forEach((t, i) => sub.append((i ? " · " : "") + t));
    if (c.email){ const a = el("a","cl-web", c.email); a.href = "mailto:" + c.email; a.onclick = e => e.stopPropagation(); sub.append(sub.childNodes.length ? " · " : "", a); }
    if (c.insta){ const a = el("a","cl-web", c.insta); a.href = "https://www.instagram.com/" + c.insta.replace(/^@/, "") + "/"; a.target = "_blank"; a.rel = "noopener"; a.onclick = e => e.stopPropagation(); sub.append(sub.childNodes.length ? " · " : "", a); }
    if (c.web){ const a = el("a","cl-web","site"); a.href = c.web; a.target = "_blank"; a.rel = "noopener"; a.onclick = e => e.stopPropagation(); sub.append(sub.childNodes.length ? " · " : "", a); } else if (c.rating) sub.append(" · sans site"); c0.appendChild(sub); td(tr, c0, "w"); td(tr, c.city || "", "nw");
    const ph = el("div","cl-ph"); if (c.phone){ const a = el("a","cl-tel", c.phone); a.href = "tel:" + c.phone.replace(/[^\d+]/g, ""); ph.appendChild(a); }
    const pi = el("input","inl cl-pin"); pi.type = "tel"; pi.placeholder = c.phone ? "Changer" : "Numéro"; pi.value = ""; pi.onchange = () => { const v = pi.value.trim(); if (v) patch("commercial", c.id, { phone: v }); }; if (!c.phone) ph.appendChild(pi);
    const fd = el("a","cl-find", c.phone ? "" : "Trouver"); fd.href = callFind(c); fd.target = "_blank"; fd.rel = "noopener"; fd.title = "Chercher le numéro sur Google"; if (!c.phone) ph.appendChild(fd); td(tr, ph, "nw");
    const ss = el("select","inl"); CALL_ST.forEach(([k, l]) => { const o = el("option", null, l); o.value = k; ss.appendChild(o); }); ss.value = c.callStatus || ""; ss.disabled = !writable();
    ss.onchange = () => patch("commercial", c.id, { callStatus: ss.value, calledAt: today(), calledBy: S.me || "" }); td(tr, ss, "nw");
    const ni = el("input","inl"); ni.placeholder = "Note d’appel"; ni.value = c.notes || ""; ni.onchange = () => patch("commercial", c.id, { notes: ni.value.trim() }); td(tr, ni);
    if (full){ const so = el("select","inl"); SALES.forEach(x => { const o = el("option", null, x); o.value = x; so.appendChild(o); }); so.value = coOwner(c); so.onchange = () => patch("commercial", c.id, { owner: so.value }).then(() => toast(c.company + " : " + so.value + ".")); td(tr, so, "nw"); }
    const go2 = btn("Prospect →","sm lemon", () => patch("commercial", c.id, { kind: "Prospect", stage: "rendez-vous pris" === c.stage ? c.stage : "à contacter", source: "Prospection directe", j0: today(), fromList: c.list || "", lastContact: (c.notes ? "Appel du " + fmtFR(today()) + " : " + c.notes : "Appel du " + fmtFR(today())), nextAction: "Rappeler", nextDate: addDays(today(), 3) }).then(() => toast(c.company + " passe en prospect (relance dans 3 jours).")));
    go2.disabled = !writable(); td(tr, go2, "nw"); tb.appendChild(tr); });
  root.appendChild(w);
  root.appendChild(el("p","status","Le numéro n’est pas dans l’annuaire public : « Trouver » ouvre la recherche Google, colle le numéro dans la case. Avec Google Maps, les numéros, sites et avis arrivent tout seuls. Une entreprise « sans site » est souvent une bonne cible."));
}
function callGen(){
  const me = S.me || "Gabriel", full = S.role === "owner";
  openModal(m => {
    const t = el("h3", null, "Générer une liste d’appels"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted","Les entreprises déjà dans l’appli (clients, prospects, listes) sont écartées."));
    const f = el("div","form"), row = () => { const r = el("div","row2"); f.appendChild(r); return r; }, lab = (txt, inp, r) => { const l = el("label", null, txt); l.appendChild(inp); (r || f).appendChild(l); return inp; };
    const dom = el("select"); CALL_DOMAINS.forEach(([l, v], i) => { const o = el("option", null, l); o.value = String(i); dom.appendChild(o); }); lab("Domaine", dom);
    const r1 = row(); const kw = lab("Mot-clé en plus (facultatif)", Object.assign(el("input"), { placeholder: "Ex. piscine, pizza" }), r1); const zone = lab("Où (villes ou départements)", Object.assign(el("input"), { value: "Nîmes", placeholder: "Nîmes, Alès ou 30" }), r1);
    const r3 = row(); const n = lab("Nombre", Object.assign(el("input"), { type: "number", value: "30", min: "5", max: "150" }), r3); const own = el("select"); (full ? SALES : [me]).forEach(p => { const o = el("option", null, p); o.value = p; own.appendChild(o); }); own.value = SALES.includes(S.ui.coWho) ? S.ui.coWho : SALES.includes(me) ? me : SALES[0]; lab("Commercial qui appelle", own, r3);
    const vw = el("div","cl-via"); vw.appendChild(el("span","flabel","Moyen de contact (garde celles qui en ont au moins un)")); const via = {};
    [["tel","Numéro"],["mail","Mail"],["insta","Insta"]].forEach(([k, l]) => { const lb = el("label","cl-ck"); const ck = el("input"); ck.type = "checkbox"; ck.checked = S.ui["clVia" + k] !== false; ck.onchange = () => { S.ui["clVia" + k] = ck.checked; remember(); }; via[k] = ck; lb.append(ck, document.createTextNode(" " + l)); vw.appendChild(lb); });
    const vnote = el("p","muted cl-vnote",""); vw.appendChild(vnote); f.appendChild(vw);
    GC.api("GET","/api/g-places").then(r => { if (!r.ok) vnote.textContent = "Sans la clé Google Maps (Paramètres > Liaisons), l’appli ne trouve pas les sites, donc ni mail, ni numéro, ni Insta : décoche tout pour une liste de l’annuaire seul."; }).catch(() => {});
    const name = lab("Nom de la liste", Object.assign(el("input"), { placeholder: "Rempli tout seul" }));
    const tg = lab("Ciblage (pourquoi cette cible, angle d’appel)", Object.assign(el("textarea"), { rows: 2, placeholder: "Ex. artisans sans réseaux sociaux à jour, proposer le Pack Gestion" }));
    m.appendChild(f);
    const res = el("div","cl-res"); m.appendChild(res); const err = el("div","err"); m.appendChild(err);
    const act = el("div","actions"); const go = btn("Chercher","lemon"); const mk = btn("Créer la liste",""); mk.disabled = true; act.append(btn("Annuler","", closeModal), go, mk); m.appendChild(act);
    let found = [];
    const autoName = () => (CALL_DOMAINS[dom.value][1] ? CALL_DOMAINS[dom.value][0].split(",")[0] : (kw.value.trim() || "Liste")) + " " + zone.value.trim().split(/\s*[,;]\s*/).join("-") + " " + fmtD(today());
    go.onclick = async () => { err.textContent = ""; go.disabled = true; go.textContent = Object.values(via).some(c => c.checked) ? "Recherche des contacts… (jusqu’à 1 min)" : "Recherche…"; res.textContent = "";
      try { const what = [CALL_DOMAINS[dom.value][1] ? CALL_DOMAINS[dom.value][0].split(",")[0] : "", kw.value.trim()].filter(Boolean).join(" ");
        const q = new URLSearchParams({ what, where: zone.value.trim(), naf: CALL_DOMAINS[dom.value][1], q: kw.value.trim(), n: n.value, via: Object.keys(via).filter(k => via[k].checked).join(",") });
        const r = await GC.api("GET","/api/g-callsearch?" + q), g = r.src === "google"; found = r.rows.map(x => Object.assign(x, { on: true }));
        res.appendChild(el("p","muted", found.length + " entreprise" + (found.length > 1 ? "s" : "") + " trouvée" + (found.length > 1 ? "s" : "") + ", sans celles déjà dans l’appli. Décoche celles à écarter."));
        const ul = el("ul","cl-list"); found.forEach(x => { const li = el("li"); const ck = el("input"); ck.type = "checkbox"; ck.checked = true; ck.onchange = () => { x.on = ck.checked; mk.textContent = "Créer la liste (" + found.filter(y => y.on).length + ")"; };
          const tx = el("div"); tx.append(el("b", null, x.company), el("span","note", " " + [x.city, x.contact, x.phone, x.email, x.insta, x.rating ? "★ " + x.rating : "", x.web || !g ? "" : "sans site"].filter(Boolean).join(", "))); li.append(ck, tx); ul.appendChild(li); }); res.appendChild(ul);
        if (!name.value.trim()) name.value = autoName(); mk.disabled = !found.length; mk.className = "btn solid"; mk.textContent = "Créer la liste (" + found.length + ")";
      } catch(e){ err.textContent = e.message; } go.disabled = false; go.textContent = "Chercher à nouveau"; };
    mk.onclick = async () => { const rows = found.filter(x => x.on); if (!rows.length) return; mk.disabled = true;
      try { const nm = name.value.trim() || autoName(); const r = await GC.api("POST","/api/g-calllist", { name: nm, owner: own.value, target: [CALL_DOMAINS[dom.value][0], kw.value.trim(), zone.value.trim(), tg.value.trim()].filter(Boolean).join(" · "), rows });
        S.ui.coKind = "Appels"; S.ui.clList = nm; S.ui.clSt = ""; remember(); closeModal(); toast("Liste « " + nm + " » créée : " + r.n + " entreprises pour " + own.value + "."); render(); } catch(e){ err.textContent = e.message; mk.disabled = false; } };
  });
}
// Fichier glissé dans « Coller une liste » : colonnes reconnues par leur titre (entreprise, téléphone, ville, contact, mail, Insta), le reste en note
async function callDrop(m){
  const ta = m && m.querySelector("textarea"); if (!ta) return; ta.placeholder = "Glisse ici un fichier Excel ou CSV, ou colle la liste.";
  const box = m; let xl = null;
  const loadXL = () => xl || (xl = new Promise((ok, ko) => { if (window.XLSX) return ok(window.XLSX); const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; sc.onload = () => ok(window.XLSX); sc.onerror = () => ko(new Error("Lecture Excel indisponible : exporte en CSV.")); document.head.appendChild(sc); }));
  const toRows = async file => { const name = file.name.toLowerCase();
    if (/\.(xlsx|xls|ods|numbers)$/.test(name)) { if (/\.numbers$/.test(name)) throw new Error("Numbers : Fichier > Exporter vers > CSV, puis glisse le CSV."); const X = await loadXL(); const wb = X.read(await file.arrayBuffer(), { type: "array" }); return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" }); }
    const t = (await file.text()).replace(/^\ufeff/, ""), first = t.split("\n")[0], sep = first.includes("\t") ? "\t" : (first.split(";").length >= first.split(",").length ? ";" : ",");
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += ch; }
    if (cur || row.length) { row.push(cur); rows.push(row); } return rows; };
  const fold = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const KEYS = [["company",/entreprise|societe|raison|enseigne|^nom$|nom de l|commerce|etablissement|company|business/],["phone",/tel|phone|portable|mobile|numero/],["city",/ville|commune|city|localite/],["contact",/contact|dirigeant|gerant|prenom|interlocuteur|responsable/],["email",/mail|courriel/],["insta",/insta/]];
  const fill = rows => { rows = rows.map(r => r.map(x => String(x == null ? "" : x).replace(/[\t\n\r;|]+/g, " ").trim())).filter(r => r.some(Boolean)); if (!rows.length) throw new Error("Fichier vide.");
    const h = rows[0].map(fold), col = {}; KEYS.forEach(([k, re]) => { const i = h.findIndex((x, j) => re.test(x) && !Object.values(col).includes(j)); if (i >= 0) col[k] = i; });
    const body = "company" in col ? rows.slice(1) : rows; if (!("company" in col)) col.company = 0;
    const order = ["company","phone","city","contact","email","insta"], used = new Set(Object.values(col));
    const lines = body.filter(r => r[col.company]).map(r => order.map(k => k in col ? r[col[k]] : "").concat(r.filter((x, j) => !used.has(j) && x).join(" ")).join(" ; ").replace(/( ; )+$/, ""));
    ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + lines.join("\n"); ta.dispatchEvent(new Event("input", { bubbles: true })); toast(lines.length + " entreprises lues dans le fichier. Vérifie, puis enregistre."); };
  box.addEventListener("dragover", e => { e.preventDefault(); ta.classList.add("cl-drop"); });
  box.addEventListener("dragleave", e => { if (!box.contains(e.relatedTarget)) ta.classList.remove("cl-drop"); });
  box.addEventListener("drop", async e => { e.preventDefault(); ta.classList.remove("cl-drop"); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return; try { fill(await toRows(f)); } catch(er){ toast(er.message); } });
  const pick = el("button","btn sm","Choisir un fichier…"); pick.type = "button"; const inp = el("input"); inp.type = "file"; inp.accept = ".csv,.tsv,.txt,.xlsx,.xls,.ods"; inp.hidden = true;
  inp.onchange = async () => { const f = inp.files[0]; if (f) try { fill(await toRows(f)); } catch(er){ toast(er.message); } inp.value = ""; }; pick.onclick = () => inp.click(); ta.insertAdjacentElement("afterend", pick); pick.after(inp);
}
function callImport(){
  const me = S.me || "Gabriel", full = S.role === "owner";
  setTimeout(() => callDrop($("#modal")), 0);
  openForm({ key:"cli", title:"Coller une liste d’appels", intro:"Glisse un fichier (Excel, CSV, Numbers exporté en CSV) dans la case, ou colle la liste : une entreprise par ligne, Entreprise ; téléphone ; ville ; contact ; mail ; Insta ; note. Seule l’entreprise est obligatoire.",
    values:{ owner: SALES.includes(S.ui.coWho) ? S.ui.coWho : SALES.includes(me) ? me : SALES[0], name: "Liste du " + fmtD(today()) },
    fields:[{k:"name",label:"Nom de la liste",half:true,req:"Donne un nom."},{k:"owner",label:"Commercial qui appelle",type:"select",options:full ? SALES : [me],half:true},{k:"target",label:"Ciblage (facultatif)"},{k:"txt",label:"La liste",type:"textarea",rows:10,req:"Colle la liste."}],
    onSave: async o => { const rows = o.txt.split("\n").map(l => l.trim()).filter(Boolean).map(l => l.split(/\t|\s*[;|]\s*/)).filter(c => c[0] && !/^entreprise$/i.test(c[0])).map(c => { const r = { company: c[0], phone: c[1] || "", city: c[2] || "", contact: c[3] || "", email: "", insta: "", notes: "" }; const rest = c.slice(4).filter(Boolean);
        rest.forEach(x => { if (!r.email && /^\S+@\S+\.\w+$/.test(x)) r.email = x; else if (!r.insta && /^@[\w.]+$|instagram\.com\//i.test(x)) r.insta = "@" + x.replace(/^.*instagram\.com\/|^@|\/.*$/gi, ""); else r.notes += (r.notes ? " " : "") + x; }); return r; });
      if (!rows.length){ toast("Aucune ligne lisible."); throw new Error("vide"); }
      const r = await GC.api("POST","/api/g-calllist", { name: o.name, owner: o.owner, target: o.target, rows }); S.ui.coKind = "Appels"; S.ui.clList = o.name; S.ui.clSt = ""; remember(); toast(r.n + " entreprises ajoutées à « " + o.name + " »."); },
    done: "Liste créée." });
}
(function(){ const st = document.createElement("style"); st.textContent = ".cl-ph{display:flex;gap:8px;align-items:center}.cl-tel{color:#C6FF33;font-weight:600;white-space:nowrap}.cl-pin{width:120px}.cl-web{color:#C6FF33}.cl-find{font-size:12px;color:var(--muted,#9a9a94);text-decoration:underline}.cl-res .cl-list{list-style:none;margin:6px 0;padding:0;max-height:38vh;overflow:auto;display:grid;gap:4px}.cl-list li{display:flex;gap:10px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line-2)}"; document.head.appendChild(st); })();

/* ---------- Campagnes ---------- */
// Ce que Meta dit d'une campagne (lu par le serveur toutes les heures)
function metaNote(c){ const m = c.meta; if (!m) return null; const d = el("div","mt-meta");
  if (m.source === "tableau" && m.campaigns){ const eur = n => Math.round(n).toLocaleString("fr-FR") + " €", since = m.since ? new Date(m.since + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "";
    d.textContent = "Meta : " + (m.live.length ? plural(m.live.length, "active", "actives") : "rien d’actif") + (m.live.length && m.spentToDate ? ", " + eur(m.spentToDate) + " dépensés" + (since ? " depuis le " + since : "") : "") + (m.live.length ? ", " + plural(m.leadsToDate || 0, "contact") : "") + (m.daily ? ", " + eur(m.daily) + " par jour" : "");
    d.title = (m.account || "") + "\n" + m.campaigns.map(x => x.name + " : " + (x.status || "?") + (x.spent != null ? ", " + eur(x.spent) + " dépensés" : "") + (x.leads != null ? ", " + plural(x.leads, "contact") : "")).join("\n") + "\nTableau " + (m.file || "") + (m.readAt ? ", mis à jour le " + m.readAt : ""); return d; }
  d.textContent = "Meta : " + (m.live && m.live.length ? plural(m.live.length, "active", "actives") : "rien d’actif") + (m.spend ? ", " + Math.round(m.spend) + " € ce mois" : "") + (m.leads ? ", " + plural(m.leads, "contact") : "");
  d.title = (m.account || "") + (m.live && m.live.length ? " : " + m.live.join(", ") : "") + "\nLu le " + (m.at ? new Date(m.at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""); return d; }
(function(){ const st = document.createElement("style"); st.textContent = ".pb-drop{margin:22px 0 8px;padding:20px 22px;border:1.5px dashed rgba(198,255,51,.45);border-radius:18px;background:var(--card)}.pb-dh{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px}.pb-dh h2{margin:0;font:400 var(--fs-3xl)/1 var(--display);font-style:italic;text-transform:uppercase}.pb-dh .note{flex:1 1 320px;margin:0}.pb-open{margin-top:18px;display:grid;gap:8px}.dp-sum{margin:18px 0 10px}.dp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}.dp-tile{display:flex;flex-direction:column;text-align:left;padding:0;border:1px solid var(--line-2);border-radius:14px;background:var(--card);color:var(--ink);overflow:hidden;cursor:pointer;font:inherit}.dp-tile:hover{border-color:#C6FF33}.dp-th{position:relative;aspect-ratio:9/16;max-height:240px;background:#000}.dp-th video,.dp-th img{width:100%;height:100%;object-fit:cover;display:block}.dp-st{position:absolute;left:8px;bottom:8px;right:8px;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(0,0,0,.72);color:#fff;text-align:center}.dp-st.run{color:#C6FF33;animation:dp-p 1.6s ease-in-out infinite}.dp-st.ok{background:#C6FF33;color:#111}.dp-st.l3{color:#ff8a7a}@keyframes dp-p{50%{opacity:.55}}.dp-b{display:grid;gap:4px;padding:10px 12px 12px}.dp-n{font-size:13px;font-weight:600;line-height:1.3;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pd-page{margin-top:18px}.pd-page .pd-body{max-height:none}.pd-st.run{color:#C6FF33}.pd-st.ok{color:var(--ok,#9BD85C)}.pd-tr{border:1px solid var(--line-2);border-radius:10px;padding:8px 12px;font-size:13px}.pd-tr summary{cursor:pointer;color:var(--muted)}.pd-tr p{margin:8px 0 2px;line-height:1.5;white-space:pre-wrap}.pb-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:8px 0;border-top:1px solid var(--line-2)}.pb-row .note{flex:1 1 200px}.pb-bh{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px;margin-top:34px}.pb-bh .fin-h{margin:0}.pb-nav{display:flex;gap:6px;flex-wrap:wrap}"; document.head.appendChild(st); })();
(function(){ const st = document.createElement("style"); st.textContent = ".mt-meta{margin-top:4px;min-width:150px;font-size:var(--fs-xs,12px);line-height:1.35;color:var(--muted);white-space:normal}"; document.head.appendChild(st); })();
function metaSyncBtn(){ const b = btn("Actualiser depuis Meta","", async () => { b.disabled = true; b.textContent = "Lecture de Meta…";
    try { const r = await GC.api("POST","/api/g-metaads/sync"); toast("État des campagnes lu sur Meta (" + plural(r.accounts, "compte") + ")."); } catch(e){ toast(e.message); } b.disabled = false; b.textContent = "Actualiser depuis Meta"; }); return b; }
function vCampagnes(root){
  root.appendChild(head("Campagnes", "Budget payé par le client directement à Meta. État mis à jour toutes les heures.", [addBtn("Nouvelle campagne", () => editCampaign({}))]));
  const CATS = [["En cours","EN COURS"],["À lancer","À LANCER"],["Arrêtée","ARRÊTÉES"]];
  const cur = CATS.some(c => c[0] === S.ui.cpStatus) ? S.ui.cpStatus : "";
  { const f = el("div","filters ag-f"); const g = el("div","fgroup"); const lb = el("label","flabel","Statut"); lb.htmlFor = "cp-status"; const s = el("select","pick"); s.id = "cp-status";
    [["","Toutes les campagnes"],["En cours","En cours"],["À lancer","À lancer"],["Arrêtée","Arrêtées"]].forEach(([v,l]) => { const n = v ? S.d.campaigns.filter(c => c.status === v).length : S.d.campaigns.length; const o = el("option",null,l+" ("+n+")"); o.value = v; s.appendChild(o); });
    s.value = cur; s.onchange = () => { S.ui.cpStatus = s.value; remember(); render(); }; g.append(lb, s); f.appendChild(g); root.appendChild(f); }
  const {w, tb} = table(["Client","Statut","Budget","Lancée le","À savoir","Suivi"]);
  CATS.filter(c => !cur || c[0] === cur).forEach(([k,label]) => {
    const rows = S.d.campaigns.filter(c => c.status === k).sort((a,b) => (a.order||0)-(b.order||0)); if (!rows.length) return;
    band(tb, label, rows.length, 6);
    rows.forEach(c => { const tr = el("tr","row"); tr.onclick = () => editCampaign(c);
      td(tr, clientTag(c.client),"nw");
      const sel = el("select","inl"); CAMP_STATUS.forEach(x => { const o = el("option",null,x); o.value = x; sel.appendChild(o); }); sel.value = c.status; sel.disabled = !writable(); sel.onclick = e => e.stopPropagation(); sel.onchange = () => patch("campaigns", c.id, {status:sel.value}).then(() => toast("Campagne passée en « "+sel.value+" ». Pense à la fiche 50_PUBLICITE."));
      { const sc = el("div"); sc.appendChild(sel); const mn = metaNote(c); if (mn) sc.appendChild(mn); td(tr, sc); } td(tr, c.budget,"nw"); td(tr, fmtFR(c.launchedAt),"nw"); td(tr, el("div","note",c.note));
      const l = linkNode(c.link, "Contacts"); if (l instanceof Node) l.onclick = e => e.stopPropagation(); td(tr, l);
      tb.appendChild(tr); });
  });
  root.appendChild(S.d.campaigns.some(c => !cur || c.status === cur) ? w : el("p","empty", cur ? "Aucune campagne dans cette catégorie." : "Aucune campagne pour l’instant."));
}

/* ---------- Meta : une page par client ---------- */
let META_LOAD = 0;
function loadMeta(force){
  if ((S.meta && !force) || META_LOAD) return; META_LOAD = 1;
  GC.api("GET","/api/g-meta").then(r => { S.meta = r; }).catch(e => { S.meta = { clients: [], leads: [], error: e.message }; }).finally(() => { META_LOAD = 0; render(); });
}
const CAMP_RANK = { "En cours":0, "À lancer":1, "Arrêtée":2 };
/* Tableaux de suivi copiés depuis Google Sheets par Make (lecture seule, mis à jour automatiquement) */
const msBase = n => norm(n).replace(/\s*\(.*\)\s*$/, "").replace(/\s+/g, " ").trim();
const sheetsOf = name => (S.d.msheets || []).filter(x => msBase(x.client) === msBase(name) || norm(x.client) === norm(name));
const isContactTab = x => /^contacts$/i.test(x.tab) || ((x.rows || [])[0] || []).some(v => /^re[çc]u le$/i.test(String(v).trim()));
const TAB_RANK = t => /^contacts$|^leads$/i.test(t) ? 0 : /factur/i.test(t) ? 1 : /r[ée]cap/i.test(t) ? 2 : /mode d/i.test(t) ? 9 : 5;
const msDate = v => { const s = String(v || "").trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + "-" + m[2].padStart(2,"0") + "-" + m[1].padStart(2,"0"); m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ""; };
const msStatusCol = h => { const i = h.findIndex(x => /^statut final$/i.test(x)); if (i >= 0) return i; const j = h.findIndex(x => /^statut$/i.test(x)); if (j >= 0) return j; return h.findIndex(x => /^suite$/i.test(x)); };
const msTone = v => /^(qualifié|commande|signé|oui$)/i.test(v) ? "ok" : /^(non qualifié|exclu|pas de commande|sans suite|non$)/i.test(v) ? "l2" : v ? "l3" : "";
function msContacts(name){
  // Tous les onglets de contacts du client (Locamex : « Leads » et « Piscinistes »), chacun avec ses propres colonnes
  const tabs = sheetsOf(name).filter(x => isContactTab(x) && x.rows && x.rows.length > 1); if (!tabs.length) return null;
  const rows = [], sh = tabs[0], h = sh.rows[0];
  tabs.forEach(t => { const th = t.rows[0], di = th.findIndex(x => /^re[çc]u le$/i.test(String(x).trim())), si = msStatusCol(th);
    t.rows.slice(1).filter(r => r.some(v => v !== "")).forEach(r => { const o = r.slice(); o._d = di >= 0 ? msDate(r[di]) : ""; o._s = si >= 0 ? r[si] : ""; rows.push(o); }); });
  return { sh, h, rows, date: r => r._d || "", status: r => r._s || "" };
}
function msStats(name, month){
  const c = msContacts(name); if (!c) return null;
  const lm = c.rows.filter(r => c.date(r).slice(0, 7) === month), real = r => !/^exclu/i.test(c.status(r));
  return { month: lm.filter(real).length, qualified: lm.filter(r => /^(qualifié|commande)/i.test(c.status(r))).length, last: c.rows.map(c.date).filter(Boolean).sort().pop() || "" };
}
function msCell(v, tone){ if (tone && v) return el("span","pill" + (tone === "ok" ? " ok" : tone === "l2" ? " l2" : " l3"), v); const s = el("span","ms-c", v); if (v && v.length > 28) s.title = v; return s; }
function msRowCard(h, r, title){
  openModal(m => { const t = el("h3",null,title); t.id = "mtitle"; m.appendChild(t); const dl = el("dl","ms-dl");
    h.forEach((k, i) => { if (!k || r[i] === "" || r[i] == null) return; dl.append(el("dt",null,k), el("dd",null,r[i])); }); m.appendChild(dl);
    const a = el("div","actions"); a.appendChild(btn("Fermer","", () => closeModal())); m.appendChild(a); });
}
function msSection(root, name){
  const all = sheetsOf(name).sort((a, b) => TAB_RANK(a.tab) - TAB_RANK(b.tab) || a.tab.localeCompare(b.tab, "fr"));
  if (!all.length) return false;
  const key = "msTab:" + msBase(name), cur = all.find(x => x.tab === S.ui[key]) || all[0];
  const bar = el("div","ms-tabs"); all.forEach(x => { const b = el("button",null, x.tab); b.type = "button"; b.setAttribute("aria-selected", String(x === cur)); b.onclick = () => { S.ui[key] = x.tab; remember(); render(); }; bar.appendChild(b); });
  root.appendChild(bar);
  const rows = (cur.rows || []).filter(r => r.some(v => v !== ""));
  if (/mode d/i.test(cur.tab)){ const box = el("div","ms-doc"); rows.forEach(r => { const t = r.filter(Boolean).join(" "); const p = el("p", /^[A-ZÀ-Ý][^.:]{0,40}$/.test(t) ? "ms-dh" : null, t); box.appendChild(p); }); root.appendChild(box); }
  else if ((isContactTab(cur) || /factur/i.test(cur.tab)) && rows.length){
    const h = rows[0]; let data = rows.slice(1);
    const used = h.map((_, i) => data.some(r => r[i] !== "")), si = msStatusCol(h);
    const tools = el("div","filters ag-f");
    const q = el("input","search"); q.type = "search"; q.id = "ms-q"; q.placeholder = "Chercher un nom, un numéro, une commune"; q.value = S.ui.msQ || ""; q.oninput = () => { S.ui.msQ = q.value; renderSoon(); }; tools.appendChild(q);
    if (si >= 0){ const vals = [...new Set(data.map(r => r[si]).filter(Boolean))].sort(); const g = el("div","fgroup"); const lb = el("label","flabel", h[si]); lb.htmlFor = "ms-st"; const sel = el("select","pick"); sel.id = "ms-st";
      [["","Tous (" + data.length + ")"]].concat(vals.map(v => [v, v + " (" + data.filter(r => r[si] === v).length + ")"])).forEach(([v, l]) => { const o = el("option",null,l); o.value = v; sel.appendChild(o); });
      sel.value = vals.includes(S.ui.msSt) ? S.ui.msSt : ""; sel.onchange = () => { S.ui.msSt = sel.value; remember(); render(); }; g.append(lb, sel); tools.appendChild(g); }
    root.appendChild(tools);
    const t = norm(S.ui.msQ); if (t) data = data.filter(r => norm(r.join(" ")).includes(t));
    if (si >= 0 && S.ui.msSt && data.some(r => r[si] === S.ui.msSt)) data = data.filter(r => r[si] === S.ui.msSt);
    const so = S.ui.msSort && S.ui.msSort.tab === cur.tab ? S.ui.msSort : null;
    if (so && so.col < h.length){ const num = v => { const x = parseFloat(String(v).replace(/\s/g, "").replace(",", ".")); return isNaN(x) ? null : x; };
      data = data.slice().sort((a, b) => { const A = a[so.col], B = b[so.col], da = msDate(A), db = msDate(B), na = num(A), nb = num(B);
        const r = da && db ? da.localeCompare(db) || String(A).localeCompare(String(B)) : na != null && nb != null ? na - nb : String(A).localeCompare(String(B), "fr"); return so.dir * r; }); }
    else data = data.slice().reverse();
    const w = el("div","tw ms-tw"); const tb = el("table","t ms-t"); const trh = el("tr");
    h.forEach((k, i) => { if (!used[i]) return; const th = el("th", i < 3 ? "ms-stick s" + i : null, k + (so && so.col === i ? (so.dir > 0 ? " ↑" : " ↓") : "")); th.onclick = () => { S.ui.msSort = { tab: cur.tab, col: i, dir: so && so.col === i ? -so.dir : 1 }; remember(); render(); }; trh.appendChild(th); });
    const th0 = el("thead"); th0.appendChild(trh); tb.appendChild(th0); const body = el("tbody");
    data.forEach(r => { const tr = el("tr","row"); tr.onclick = () => msRowCard(h, r, (r[2] || r[1] || "Ligne") + (r[0] ? ", n° " + r[0] : ""));
      h.forEach((k, i) => { if (!used[i]) return; const c = el("td", i < 3 ? "ms-stick s" + i : null); c.appendChild(msCell(r[i], i === si ? msTone(r[i]) : "")); tr.appendChild(c); }); body.appendChild(tr); });
    tb.appendChild(body); w.appendChild(tb);
    root.appendChild(data.length ? w : el("p","empty", rows.length > 1 ? "Aucune ligne ne correspond." : "Aucune ligne pour l’instant."));
  } else {
    const w = el("div","tw ms-tw"); const tb = el("table","t ms-t ms-grid"); const body = el("tbody");
    const hi = rows.findIndex(r => r.filter(Boolean).length >= 3 && r.every(v => String(v).length <= 40));
    rows.forEach((r, ri) => { const tr = el("tr", ri === hi ? "ms-hr" : null); const n = Math.max(...rows.map(x => { let k = x.length; while (k && x[k - 1] === "") k--; return k; }));
      for (let i = 0; i < n; i++){ const c = el(ri === hi ? "th" : "td"); c.appendChild(msCell(r[i] || "")); tr.appendChild(c); } body.appendChild(tr); });
    tb.appendChild(body); w.appendChild(tb); root.appendChild(w);
  }
  const st = el("p","status","Copie du tableau Google Sheets, relue toutes les 10 minutes" + (cur.syncedAt ? " (dernière mise à jour le " + fmtFR(cur.syncedAt.slice(0, 10)) + " à " + fmtTime(cur.syncedAt.slice(11, 16)) + ", heure UTC)" : "") + ". Le client et l’agence continuent de remplir le Sheets. ");
  if (cur.url){ const a = el("a",null,"Ouvrir le Sheets"); a.href = cur.url; a.target = "_blank"; a.rel = "noopener"; st.appendChild(a); }
  root.appendChild(st);
  return true;
}
function vMeta(root){
  loadMeta();
  const M = S.meta || { clients: [], leads: [] };
  const base = n => norm(n).replace(/\s*\(.*\)\s*$/, "").trim();
  const mc = n => M.clients.find(c => norm(c.name) === norm(n)) || M.clients.find(c => base(c.name) === base(n));
  const names = [...new Set(S.d.campaigns.map(c => c.client).filter(Boolean).concat(M.clients.map(c => c.name)).concat((S.d.msheets || []).filter(x => !S.d.campaigns.some(c => msBase(c.client) === msBase(x.client))).map(x => x.client)))]
    .sort((a, b) => { const ra = Math.min(...S.d.campaigns.filter(c => c.client === a).map(c => CAMP_RANK[c.status] ?? 3), 3), rb = Math.min(...S.d.campaigns.filter(c => c.client === b).map(c => CAMP_RANK[c.status] ?? 3), 3); return ra - rb || a.localeCompare(b, "fr"); });
  const cur = names.includes(S.ui.mtTab) ? S.ui.mtTab : "";
  const month = today().slice(0, 7);
  const leadsOf = n => { const c = mc(n); return c ? M.leads.filter(l => l.client_id === c.id) : []; };

  /* Onglets par état des campagnes, puis le choix du client dans l'onglet */
  const rank = n => Math.min(...S.d.campaigns.filter(c => c.client === n).map(c => CAMP_RANK[c.status] ?? 3), 3);
  const CATS4 = [[-1,"Toutes"],[0,"En cours"],[1,"À lancer"],[2,"Arrêtées"],[3,"Sans campagne"]].filter(([r]) => r < 0 || names.some(n => rank(n) === r));
  const mtCat = CATS4.some(([r]) => r === S.ui.mtCat) ? S.ui.mtCat : -1;
  const tabs = el("div","filters ag-f mt-pick");
  tabs.appendChild(segm(CATS4.map(([r, l]) => [String(r), l + " " + (r < 0 ? names.length : names.filter(n => rank(n) === r).length)]), String(mtCat), v => { S.ui.mtCat = Number(v); S.ui.mtTab = ""; remember(); render(); })); { const g = el("div","fgroup"); const lb = el("label","flabel","Client"); lb.htmlFor = "mt-client"; const sel = el("select","pick"); sel.id = "mt-client";
    const o0 = el("option", null, "Vue d’ensemble, " + plural(names.filter(n => mtCat < 0 || rank(n) === mtCat).length, "client")); o0.value = ""; sel.appendChild(o0);
    [[0,"Campagnes en cours"],[1,"À lancer"],[2,"Arrêtées"],[3,"Sans campagne"]].forEach(([r, lab]) => { const ns = names.filter(n => rank(n) === r && (mtCat < 0 || r === mtCat)); if (!ns.length) return; const og = el("optgroup"); og.label = lab;
      ns.forEach(n => { const o = el("option", null, n); o.value = n; og.appendChild(o); }); sel.appendChild(og); });
    sel.value = cur; sel.onchange = () => { S.ui.mtTab = sel.value; remember(); render(); }; g.append(lb, sel);
    if (cur){ const d = el("span","mt-dot"); d.style.setProperty("--c", colorOf(cur)); g.appendChild(d); }
    tabs.appendChild(g); }
  if (!cur){
    root.appendChild(head("Meta", "Un onglet par client. Budget payé par le client directement à Meta, état mis à jour toutes les heures.", [addBtn("Nouvelle campagne", () => editCampaign({}))]));
    root.appendChild(tabs);
    const {w, tb} = table(["Client","Campagne","Budget","~Contacts ce mois","~Qualifiés ce mois","~Dernier contact"]);
    names.filter(n => mtCat < 0 || rank(n) === mtCat).forEach(n => {
      const cs = S.d.campaigns.filter(c => c.client === n).sort((a, b) => (CAMP_RANK[a.status] ?? 3) - (CAMP_RANK[b.status] ?? 3));
      const top = cs[0], ls = leadsOf(n), lm = ls.filter(l => (l.date || "").slice(0, 7) === month), c = mc(n), ms = msStats(n, month);
      const tr = el("tr","row"); tr.onclick = () => { S.ui.mtTab = n; remember(); render(); };
      td(tr, clientTag(n),"nw");
      { const sc = el("div"); sc.appendChild(top ? el("span","pill" + (top.status === "En cours" ? " ok" : top.status === "Arrêtée" ? " l2" : ""), top.status + (cs.length > 1 ? " (" + cs.length + ")" : "")) : el("span","muted","Aucune")); const mn = top && metaNote(top); if (mn) sc.appendChild(mn); td(tr, sc); }
      td(tr, top ? top.budget || "—" : "—","nw");
      td(tr, ms ? String(ms.month) : c ? lm.length + (c.goal ? " / " + c.goal : "") : "—","nw hm");
      td(tr, ms ? String(ms.qualified) : c ? String(lm.filter(l => l.qualified === 1).length) : "—","nw hm");
      td(tr, ms && ms.last ? fmtD(ms.last) : ls[0] ? fmtD(ls[0].date) : "—","nw hm");
      tb.appendChild(tr); });
    root.appendChild(names.length ? w : el("p","empty","Aucune campagne pour l’instant."));
    if (M.error) root.appendChild(el("p","status","Suivi des contacts indisponible : " + M.error));
    else root.appendChild(el("p","status","Contacts : lus dans les tableaux de suivi Google Sheets, mis à jour toutes les 10 minutes. Ouvre un client pour le détail."));
    return;
  }

  const c = mc(cur), cs = S.d.campaigns.filter(x => x.client === cur).sort((a, b) => (CAMP_RANK[a.status] ?? 3) - (CAMP_RANK[b.status] ?? 3));
  const ls = leadsOf(cur), lm = ls.filter(l => (l.date || "").slice(0, 7) === month);
  const tools = [addBtn("Nouvelle campagne", () => editCampaign({ client: cur }))];
  if (c) tools.push(btn("Ajouter un contact","", () => addLead(c)));
  root.appendChild(head(cur, "Publicité Meta, budget payé par le client directement à Meta.", tools));
  root.appendChild(tabs);

  const k = el("div","mt-kpis");
  const kpi = (v, l) => { const b = el("div","mt-kpi"); b.append(el("b",null,v), el("span",null,l)); k.appendChild(b); };
  const live = cs.filter(x => x.status === "En cours");
  kpi(String(live.length), live.length > 1 ? "campagnes en cours" : "campagne en cours");
  kpi(live[0] ? live[0].budget || "—" : "—", "budget en cours");
  const ms = msStats(cur, month);
  kpi(ms ? String(ms.month) : c ? lm.length + (c.goal ? " / " + c.goal : "") : "—", "contacts ce mois");
  kpi(ms ? String(ms.qualified) : c ? String(lm.filter(l => l.qualified === 1).length) : "—", ms ? "qualifiés ou commandes ce mois" : "qualifiés ce mois");
  root.appendChild(k);

  root.appendChild(el("h3","mt-h","Campagnes"));
  if (cs.length){
    const {w, tb} = table(["Statut","Budget","Lancée le","À savoir","Suivi"]);
    cs.forEach(x => { const tr = el("tr","row"); tr.onclick = () => editCampaign(x);
      const sel = el("select","inl"); CAMP_STATUS.forEach(v => { const o = el("option",null,v); o.value = v; sel.appendChild(o); }); sel.value = x.status; sel.disabled = !writable(); sel.onclick = e => e.stopPropagation(); sel.onchange = () => patch("campaigns", x.id, {status:sel.value}).then(() => toast("Campagne passée en « "+sel.value+" »."));
      { const sc = el("div"); sc.appendChild(sel); const mn = metaNote(x); if (mn) sc.appendChild(mn); td(tr, sc); } td(tr, x.budget,"nw"); td(tr, fmtFR(x.launchedAt),"nw"); td(tr, el("div","note",x.note));
      const l = linkNode(x.link, "Tableau"); if (l instanceof Node) l.onclick = e => e.stopPropagation(); td(tr, l); tb.appendChild(tr); });
    root.appendChild(w);
  } else root.appendChild(el("p","empty","Aucune campagne pour ce client."));

  root.appendChild(el("h3","mt-h","Suivi des contacts"));
  { const gs = cs.map(x => x.link).concat(sheetsOf(cur).map(x => x.url)).find(u => /^https:\/\/docs\.google\.com\/spreadsheets\/d\//.test(u || ""));
    if (gs){ const id = gs.match(/\/d\/([\w-]+)/)[1], src = "https://docs.google.com/spreadsheets/d/" + id + "/edit?rm=minimal";
      const box = el("div","gs-box"); const fr = document.createElement("iframe"); fr.src = src; fr.title = "Tableau de suivi " + cur; fr.loading = "lazy"; fr.allow = "clipboard-read; clipboard-write"; box.appendChild(fr); root.appendChild(box);
      /* Souris sur le tableau : seule la feuille défile ; souris à côté : la page défile. */
      const lock = on => document.documentElement.classList.toggle("gs-lock", on);
      box.onmouseenter = () => lock(true); box.onmouseleave = () => lock(false); fr.onmouseleave = () => lock(false);
      const st = el("p","status","Le vrai tableau Google Sheets, modifiable ici. Il faut être connecté au compte Google de l’agence dans ce navigateur. "); const a = el("a",null,"Ouvrir dans Google Sheets"); a.href = "https://docs.google.com/spreadsheets/d/" + id + "/edit"; a.target = "_blank"; a.rel = "noopener"; st.appendChild(a); root.appendChild(st); return; } }
  if (msSection(root, cur)) return;
  if (!c){ root.appendChild(el("p","empty","Pas encore de tableau de suivi pour ce client. Pour qu’il arrive ici tout seul, range son tableau Google Sheets dans le dossier des tableaux de suivi Meta du Drive de l’agence.")); return; }
  root.appendChild(el("p","status", c.qualifiedDef ? "Contact qualifié : " + c.qualifiedDef : "Pas encore de définition écrite du contact qualifié : à fixer avec le client avant d’annoncer un chiffre."));
  if (!ls.length){ root.appendChild(el("p","empty","Aucun contact enregistré.")); return; }
  const {w, tb} = table(["Date","Contact","~Détail","Qualifié"]);
  let mo2 = "";
  ls.forEach(l => { const m = (l.date || "").slice(0, 7); if (m !== mo2){ mo2 = m; const d = parseISO(l.date); band(tb, (MONTHS[d.getMonth()] + " " + d.getFullYear()).toUpperCase(), ls.filter(x => (x.date || "").slice(0, 7) === m).length, 4); }
    const tr = el("tr","row"); td(tr, fmtD(l.date),"nw"); td(tr, l.title,"ttl w"); td(tr, el("div","note",l.detail),"hm");
    const s2 = segm([[1,"Oui"],[0,"Non"],[null,"À voir"]], l.qualified === 1 ? 1 : l.qualified === 0 ? 0 : null, async v => { if (!writable()) return; try { await GC.api("PATCH","/api/g-meta/lead/" + l.id, { qualified: v }); l.qualified = v; render(); } catch(e){ toast(e.message); } });
    s2.style.transform = "scale(.88)"; s2.style.transformOrigin = "left center"; td(tr, s2,"nw"); tb.appendChild(tr); });
  root.appendChild(w);
}
function addLead(c){
  openForm({ key:"ld", title: "Nouveau contact, " + c.name, values: { date: today() },
    fields:[{k:"date",label:"Date",type:"date",half:true,req:"Indique la date."},{k:"title",label:"Contact",half:true,ph:"Nom, ou objet de la demande",req:"Indique le contact."},{k:"detail",label:"Détail",type:"textarea"}],
    onSave: async out => { try { await GC.api("POST","/api/g-meta/lead", Object.assign({ clientId: c.id }, out)); } catch(e){ toast(e.message); throw e; } loadMeta(true); } });
}

/* ---------- Prêt à monter ---------- */
const lines = t => String(t || "").split(/\n+/).map(x => x.replace(/^[\s\-•*\d.)]+/, "").trim()).filter(Boolean);
const RUSHES = () => S.d.rushes.filter(r => r.kind !== "reel");
// Un rush est prêt à poster quand il est passé sur Monté, ou quand la tâche de montage créée depuis lui est cochée
const rushTask = r => S.d.tasks.find(t => t.rushId === r.id) || null;
const rushReady = r => r.status === "Monté" || !!(rushTask(r) || {}).done;
const rushDone = r => r.status === "Posté";
/* Nom commun des tâches de montage : « Montage · <Sujet> » (le client est déjà dans sa colonne) */
const montageTitle = (client, what) => "Montage · " + String(what || "").replace(/^(réel|edit)\s*[:«]\s*/i, m => /edit/i.test(m) ? "Edit " : "").replace(/\s*»\s*$/, "").trim();
function rushToTask(r){ if (!writable()) return; openForm({ key:"rut", title: "Tâche de montage, " + r.client, intro: "Quand la tâche sera cochée, le réel passera dans Prêt à poster.", values: { who: "Matis", date: addDays(today(), 3), title: montageTitle(r.client, r.content) },
  fields:[{k:"who",label:"Qui",type:"select",options:OWNERS},{k:"date",label:"À rendre le",type:"date",half:true},{k:"postDate",label:"À poster le",type:"date",half:true},{k:"title",label:"À faire",req:"Écris ce qu’il faut faire."}],
  onSave: async out => { await save("tasks", null, { who: out.who, pole: "20", client: r.client, date: out.date, postDate: out.postDate || "", title: out.title, note: [r.shoot ? "Tournage : " + r.shoot : "", r.note || ""].filter(Boolean).join(". ") + (r.link ? (r.note ? " " : "") + "Rushs : " + r.link : ""), done: false, rushId: r.id });
    await patch("rushes", r.id, { status: "En montage", editor: out.who === "À attribuer" ? (r.editor || "") : out.who }); } }); }
function vMontage(root){
  const C = esC() || S.ui.ruClient || "", inC = r => !C || r.client === C, all = RUSHES();
  root.appendChild(head("Rushs", "À gauche, le stock à monter. À droite, ce qui est monté et prêt à poster.", [addBtn("Rushs disponibles", () => editRush({client:C}))]));
  const stock = all.filter(r => !rushReady(r) && !rushDone(r)), ready = all.filter(r => rushReady(r) && !rushDone(r));
  const f = el("div","filters"); const g = el("div","fgroup"); const lb = el("label","flabel","Client"); lb.htmlFor = "ru-client"; g.appendChild(lb);
  const sel = el("select","pick"); sel.id = "ru-client";
  const used = new Set(all.map(r => r.client).filter(Boolean)); const names = clientNames(); used.forEach(n => { if (!names.includes(n)) names.push(n); });
  [["","Tous les clients"]].concat(names.map(n => { const a = stock.filter(r => r.client === n).length, b = ready.filter(r => r.client === n).length; return [n, n + (a || b ? " (" + [a ? a + " en stock" : "", b ? b + " prêt" + (b > 1 ? "s" : "") : ""].filter(Boolean).join(", ") + ")" : "")]; })).forEach(([val,l]) => { const o = el("option",null,l); o.value = val; sel.appendChild(o); });
  sel.value = C; sel.onchange = () => { S.ui.ruClient = sel.value; remember(); render(); }; g.appendChild(sel); f.appendChild(g); if (!esC()) root.appendChild(f);
  // Deux colonnes : stock à gauche, prêt à poster à droite (l'une sous l'autre sur petit écran)
  const cols = el("div"); cols.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:24px;align-items:start"; const colA = el("section"), colB = el("section"); cols.append(colA, colB); root.appendChild(cols);
  const rows = stock.filter(inC).sort((a,b) => (a.client||"").localeCompare(b.client||"","fr") || (a.shotAt||"").localeCompare(b.shotAt||""));
  colA.appendChild(el("h2","fin-h","Stock de rushs" + (rows.length ? " (" + rows.length + ")" : "")));
  { const {w, tb} = table(["Client","Rush","Tâche"]);
    rows.forEach(r => { const tr = el("tr","row"); tr.onclick = () => editRush(r); const t = rushTask(r);
      const cc = el("div"); cc.appendChild(clientTag(r.client)); if (r.shotAt) cc.appendChild(el("div","note","tourné le " + fmtD(r.shotAt))); td(tr, cc,"nw");
      const c = el("div"); c.appendChild(el("div","ttl", r.content || "")); if (r.shoot) c.appendChild(el("div","note", "tournage : " + r.shoot.replace(/\s+[-–]\s+(Matis|Clara)\s*$/i, ""))); if (r.note) c.appendChild(el("div","ru-note", r.note)); const l = linkNode(r.link, "Rushs"); if (l instanceof Node){ l.onclick = e => e.stopPropagation(); c.appendChild(l); } td(tr, c,"w");
      if (t) td(tr, el("span","pill l1", (quiT(t).length ? quiTxt(t) : "Tâche") + (t.date ? ", " + fmtD(t.date) : "")),"nw");
      else { const b = btn("+ Tâche","sm", e => { e.stopPropagation(); rushToTask(r); }); b.title = "Créer la tâche de montage"; b.disabled = !writable(); td(tr, b,"nw"); }
      tb.appendChild(tr); });
    colA.appendChild(rows.length ? w : el("p","empty", C ? "Aucun rush en stock pour ce client." : "Aucun rush en stock. Au retour d'un tournage, clique sur Rushs disponibles.")); }
  const rd = ready.filter(inC).sort((a,b) => (a.client||"").localeCompare(b.client||"","fr") || (a.shotAt||"").localeCompare(b.shotAt||""));
  colB.appendChild(el("h2","fin-h","Prêt à poster" + (rd.length ? " (" + rd.length + ")" : "")));
  { const {w, tb} = table(["Client","Réel",""]); rd.forEach(r => tb.appendChild(readyRow(r, false)));
    colB.appendChild(rd.length ? w : el("p","empty", "Rien de monté en attente. Un réel arrive ici quand sa tâche de montage est cochée.")); }
  const posted = all.filter(r => rushDone(r) && inC(r)).sort((a,b) => (b.postedAt||"").localeCompare(a.postedAt||""));
  if (posted.length){ colB.appendChild(btn((S.ui.ruPosted ? "Masquer" : "Voir") + " les réels postés (" + posted.length + ")","sm", () => { S.ui.ruPosted = !S.ui.ruPosted; render(); }));
    if (S.ui.ruPosted){ const {w, tb} = table(["Client","Réel","Posté"]); posted.slice(0, 80).forEach(r => tb.appendChild(readyRow(r, true))); colB.appendChild(w); } }
  function readyRow(r, done){ const tr = el("tr","row" + (done ? " done" : "")); tr.onclick = () => editRush(r); const t = rushTask(r);
    td(tr, clientTag(r.client),"nw"); const c = el("div"); c.appendChild(el("div","ttl", r.content || "")); const sub = [r.shoot ? r.shoot + "," : "", r.editor ? "monté par " + r.editor : "", t && t.doneAt ? "le " + fmtD(t.doneAt) : ""].filter(Boolean).join(" "); if (sub) c.appendChild(el("div","note", sub)); td(tr, c,"w");
    if (done) td(tr, fmtD(r.postedAt),"nw"); else { const b = btn("Posté","sm lemon", e => { e.stopPropagation(); patch("rushes", r.id, { status: "Posté", postedAt: today() }); }); b.disabled = !writable(); td(tr, b, "nw"); }
    return tr; }
}

/* ---------- Publications ---------- */
/* ---------- Stratégie : une fiche par client (reprise des fichiers CLIENT_Strategie.md de Clara), objectifs suivis, plans A, B, C ---------- */
// Règles (Clara, 03/11/2026) : trajectoire en ligne droite du départ à l'échéance ; plan B sous 60 % de la progression attendue ;
// accélérer au-dessus de 120 % ; plan C en fin de cycle sous 50 % ; observation pendant les 4 premières semaines ; relevé à refaire après 10 jours.
const STRATS = () => (S.d.strategies || []).slice().sort((a, b) => (a.client || "").localeCompare(b.client || "", "fr"));
const sxNum = s => { const m = String(s || "").replace(/[\u00a0\u202f]/g, " ").match(/-?\d[\d ]*(?:[.,]\d+)?/); return m ? Number(m[0].replace(/ /g, "").replace(",", ".")) : null; };
const sxDate = s => { const m = String(s || "").match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + "-" + m[2] + "-" + m[1] : ""; };
const sxUnesc = t => String(t || "").replace(/\\([\\#\-_*|>\[\]().!+`~])/g, "$1").replace(/[ \t]+\n/g, "\n").replace(/\r/g, "");
function sxParse(raw){
  const lines = String(raw || "").split("\n"), out = { title: "", head: {}, sections: [] }; let cur = null;
  lines.forEach(l => { const h1 = l.match(/^#\s+(.*)/), h2 = l.match(/^##\s+(.*)/);
    if (h2){ cur = { title: h2[1].trim(), md: [] }; out.sections.push(cur); return; }
    if (h1 && !out.title){ out.title = h1[1].replace(/^Stratégie\s*:\s*/i, "").trim(); return; }
    if (cur) cur.md.push(l); else { const kv = l.match(/^(Dernière mise à jour|Code Metricool|Plan en cours)\s*:\s*(.*)$/i); if (kv) out.head[kv[1].toLowerCase()] = kv[2].trim(); } });
  out.sections.forEach(s => s.md = s.md.join("\n").trim());
  const plan = out.head["plan en cours"] || "", cyc = (plan.match(/du (\d{2}\/\d{2}\/\d{4}) au (\d{2}\/\d{2}\/\d{4})/) || []);
  const obj = out.sections.find(s => /^Objectifs/i.test(s.title)), per = obj ? (obj.md.match(/du (\d{2}\/\d{2}\/\d{4}) au (\d{2}\/\d{2}\/\d{4})/) || obj.md.match(/(\d{2}\/\d{2}\/\d{4}) au (\d{2}\/\d{2}\/\d{4})/) || []) : [];
  out.start = sxDate(per[1] || cyc[1] || ""); out.end = sxDate(per[2] || cyc[2] || "");
  out.plan = (plan.match(/^\s*([ABC])\b/) || [])[1] || (/accél/i.test(plan) ? "Accélérer" : "");
  out.goals = [];
  if (obj) obj.md.split("\n").filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1).forEach(l => { const c = l.split("|").slice(1, -1).map(x => x.trim()); if (c.length < 5) return;
    const g = { volet: c[0], ind: c[1], depTxt: c[2], cibTxt: c[3], echTxt: c[4], src: c[5] || "" };
    g.dep = sxNum(c[2]); g.cib = sxNum(c[3]); g.t0 = sxDate(c[2]) || out.start; g.t1 = sxDate(c[4]) || out.end;
    if (/non mesur/i.test(c[2])) g.dep = null; out.goals.push(g); });
  return out; }
function sxState(st, g){
  const reads = (st.reads || []).filter(r => r.ind === g.ind).sort((a, b) => (a.date || "").localeCompare(b.date || "")), last = reads[reads.length - 1] || null, t = today();
  const r = { last, expected: null, seuilB: null, accel: null, ratio: null, label: "", cls: "" };
  if (g.dep == null || g.cib == null || !g.t0 || !g.t1 || g.t1 <= g.t0){ r.label = g.dep == null ? "À mesurer" : "Suivi libre"; r.cls = "l1"; return r; }
  const span = diffDays(g.t0, g.t1), at = Math.max(0, Math.min(span, diffDays(g.t0, t))), f = at / span, d = g.cib - g.dep;
  r.expected = g.dep + d * f; r.seuilB = g.dep + d * f * 0.6; r.accel = g.dep + d * f * 1.2;
  if (!last){ r.label = "Aucun relevé"; r.cls = "l2"; return r; }
  const fL = Math.max(0, Math.min(span, diffDays(g.t0, last.date))) / span, expL = g.dep + d * fL;
  r.ratio = expL === g.dep ? null : (Number(last.val) - g.dep) / (expL - g.dep);
  if (diffDays(g.t0, last.date) < 28) { r.label = "Observation"; r.cls = "l1"; }
  else if (r.ratio != null && r.ratio < (g.t1 <= t ? 0.5 : 0.6)) { r.label = g.t1 <= t ? "Plan C" : "Plan B"; r.cls = "l3"; }
  else if (r.ratio != null && r.ratio > 1.2) { r.label = "Accélérer"; r.cls = "ok"; }
  else { r.label = "Sur la trajectoire"; r.cls = "ok"; }
  if (diffDays(last.date, t) > 10) r.stale = true;
  return r; }
const sxFmt = n => n == null || !isFinite(n) ? "" : Math.round(n).toLocaleString("fr-FR");
/* Rendu Markdown simple : titres, listes, tableaux, gras */
function sxMd(md){
  const box = el("div","sx-md"), lines = String(md || "").split("\n"); let i = 0;
  const inline = (node, txt) => { String(txt).split(/(\*\*[^*]+\*\*)/).forEach(p => { if (/^\*\*.+\*\*$/.test(p)) node.appendChild(el("b", null, p.slice(2, -2))); else if (p) node.appendChild(document.createTextNode(p)); }); return node; };
  while (i < lines.length){ const l = lines[i];
    if (/^\s*\|/.test(l)){ const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]); const cells = rows.filter(r => !/^\s*\|\s*:?-/.test(r)).map(r => r.trim().split("|").slice(1, -1).map(x => x.trim()));
      const w = el("div","tw"), t = el("table","t"); cells.forEach((c, k) => { const tr = el("tr"); c.forEach(x => tr.appendChild(inline(el(k ? "td" : "th"), x))); t.appendChild(tr); }); w.appendChild(t); box.appendChild(w); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)){ const ul = el(/^\s*\d+\./.test(l) ? "ol" : "ul"); while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])){ const li = el("li"); if (/^\s{2,}/.test(lines[i])) li.style.marginLeft = "18px"; inline(li, lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "")); ul.appendChild(li); i++; } box.appendChild(ul); continue; }
    if (/^###\s+/.test(l)){ box.appendChild(el("h4", null, l.replace(/^###\s+/, ""))); i++; continue; }
    if (l.trim()) box.appendChild(inline(el("p"), l)); i++; }
  return box; }
function sxClientOf(file, title){ const key = norm(String(file || "").replace(/_Strategie.*$/i, "")).replace(/[^a-z0-9]/g, ""), names = clientNames();
  return names.find(n => norm(n).replace(/[^a-z0-9]/g, "") === key) || names.find(n => norm(title || "").replace(/[^a-z0-9]/g, "") === norm(n).replace(/[^a-z0-9]/g, "")) || (title ? title.charAt(0) + title.slice(1).toLowerCase() : key); }
async function sxImport(files){ let n = 0;
  for (const f of files){ const raw = sxUnesc(await f.text()), p = sxParse(raw); if (!p.sections.length){ toast(f.name + " : pas une fiche stratégie."); continue; }
    const client = sxClientOf(f.name, p.title), ex = (S.d.strategies || []).find(s => s.file === f.name || s.client === client);
    await save("strategies", ex ? ex.id : null, Object.assign(ex ? strip(ex) : { reads: [], points: [] }, { client, file: f.name, raw, importedAt: today(), importedBy: S.me || "" })); n++; }
  toast(plural(n, "fiche importée", "fiches importées") + "."); }
function sxSetSection(raw, title, fn){ const L = String(raw).split("\n"), h = L.findIndex(l => /^##\s+/.test(l) && l.replace(/^##\s+/, "").trim() === title);
  if (h < 0) return String(raw).replace(/\s*$/, "") + "\n\n## " + title + "\n" + fn("");
  let e = h + 1; while (e < L.length && !/^##\s+/.test(L[e])) e++;
  const body = L.slice(h + 1, e).join("\n"), nb = fn(body).replace(/\s*$/, "") + (e < L.length ? "\n" : "");
  return L.slice(0, h + 1).concat(nb.split("\n"), L.slice(e)).join("\n"); }
function sxReading(st, g){ const p = sxParse(st.raw), goals = g ? [g] : p.goals.filter(x => x.dep != null || x.cib != null);
  openForm({ key:"sxr", title: g ? "Relevé, " + g.ind : "Point de la semaine, " + st.client, intro: g ? st.client : "Une valeur par indicateur (laisse vide ce que tu n'as pas relevé), et une note si besoin.",
    values: Object.assign({ date: today() }, ...goals.map((x, k) => ({ ["v" + k]: "" }))),
    fields: [{k:"date",label:"Relevé le",type:"date",half:true,req:"Indique la date."}].concat(goals.map((x, k) => ({ k: "v" + k, label: x.ind + (x.cib != null ? " (cible " + sxFmt(x.cib) + ")" : ""), type: "number" })), g ? [] : [{k:"note",label:"Note du point",type:"textarea",rows:3}]),
    onSave: o => { const reads = (st.reads || []).slice(); goals.forEach((x, k) => { const v = o["v" + k]; if (v !== "" && v != null) reads.push({ date: o.date, ind: x.ind, val: Number(v), by: S.me || "" }); });
      const points = (st.points || []).slice(); if (!g) points.push({ date: o.date, by: S.me || "", note: o.note || "" });
      return patch("strategies", st.id, { reads, points }); } }); }
function sxPlan(st){ const p = sxParse(st.raw), opts = ["A","B"].concat(S.me === "Gabriel" ? ["C"] : []);
  openForm({ key:"sxp", title: "Changer de plan, " + st.client, intro: "Plan actuel : " + ((p.head["plan en cours"] || "non précisé")) + ". Une ligne datée est ajoutée dans « Ce qui change ». Le plan C est décidé par Gabriel.",
    values: { plan: p.plan === "B" ? "A" : "B", why: "" }, fields: [{k:"plan",label:"Nouveau plan",type:"select",options:opts,half:true},{k:"why",label:"Pourquoi, et sur quoi",type:"textarea",rows:3,req:"Explique en une phrase."}],
    onSave: o => { const d = fmtFR(today()); const cyc = ((p.head["plan en cours"] || "").match(/Cycle[^.]*\./) || [""])[0]; let raw = st.raw.replace(/^(Plan en cours\s*:\s*).*$/m, (m, h) => h + o.plan + " (depuis le " + d + "). " + cyc);
      raw = sxSetSection(raw, "Ce qui change", body => "- " + d + " : passage au plan " + o.plan + " (" + (S.me || "") + "). " + o.why.replace(/\n+/g, " ") + "\n" + body.replace(/^\n+/, ""));
      return patch("strategies", st.id, { raw }); } }); }
function sxEdit(st, sec){ const p = sxParse(st.raw), s = sec ? p.sections.find(x => x.title === sec) : null;
  openForm({ key:"sxe", title: sec ? sec + ", " + st.client : "Modifier la fiche, " + st.client, intro: "Texte au format des fichiers de Clara (Markdown : « - » pour une liste, « | » pour un tableau).",
    values: { md: sec ? (s ? s.md : "") : st.raw }, fields: [{k:"md",label: sec || "Fiche complète",type:"textarea",rows:18}],
    onDelete: sec ? null : () => remove("strategies", st.id),
    onSave: o => { let raw = sec ? sxSetSection(st.raw, sec, () => o.md.trim() + "\n") : o.md; raw = raw.replace(/^(Dernière mise à jour\s*:\s*).*$/m, "$1" + fmtFR(today())); return patch("strategies", st.id, { raw }); } }); }
function sxPick(){ const inp = el("input"); inp.type = "file"; inp.accept = ".md,text/markdown,text/plain"; inp.multiple = true; inp.onchange = () => { if (inp.files.length) sxImport([...inp.files]).catch(x => toast(x.message || "Import impossible.")); }; inp.click(); }
/* Fiche stratégie en PDF (document interne) : objectifs et leur état, puis toute la fiche, aux couleurs de l'agence */
function sxPdf(st){
  const p = sxParse(st.raw), E = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
  const goals = p.goals.map(g => { const x = sxState(st, g); return "<tr><td><b>" + E(g.ind) + "</b><br><small>" + E(g.volet) + "</small></td><td>" + E(g.depTxt) + "</td><td>" + E(g.cibTxt + (g.echTxt ? ", " + g.echTxt : "")) + "</td><td>" + (x.last ? E(sxFmt(x.last.val) + ", " + fmtD(x.last.date)) : "—") + "</td><td>" + E(x.label) + "</td></tr>"; }).join("");
  const secs = p.sections.map(x => "<section><h2>" + E(x.title) + "</h2>" + sxMd(x.md).innerHTML + "</section>").join("");
  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Stratégie ' + E(st.client) + '</title><style>'
    + '@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:11.5px/1.5 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#1D1D1B;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + 'header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #C6FF33;padding-bottom:8px;margin-bottom:14px}h1{margin:0;font:italic 800 28px/1 "Helvetica Neue",Arial,sans-serif;text-transform:uppercase}'
    + 'h1 small{display:block;font-size:12px;font-weight:600;font-style:normal;text-transform:none;color:#6b6b66;margin-top:5px}.ag{font-weight:800;letter-spacing:.2em;font-size:10px}'
    + 'h2{font:italic 800 15px/1.2 "Helvetica Neue",Arial,sans-serif;text-transform:uppercase;margin:18px 0 6px;padding-left:8px;border-left:4px solid #C6FF33;break-after:avoid}'
    + 'h4{margin:10px 0 4px;font-size:12px}table{width:100%;border-collapse:collapse;margin:6px 0;break-inside:auto}th,td{border:1px solid #ddd;padding:4px 6px;text-align:left;vertical-align:top;font-size:10.5px}th{background:#1D1D1B;color:#fff}tr{break-inside:avoid}'
    + 'ul,ol{margin:4px 0;padding-left:18px}p{margin:4px 0}section{break-inside:auto}footer{margin-top:14px;font-size:9.5px;color:#6b6b66}.tw{overflow:visible}'
    + '</style></head><body><header><h1>Stratégie<small>' + E(st.client) + ' · plan ' + E(p.plan || "?") + (p.end ? ', cycle jusqu’au ' + E(fmtFR(p.end)) : '') + ' · fiche mise à jour le ' + E(p.head["dernière mise à jour"] || "?") + '</small></h1><span class="ag">AGENCE GACOLET</span></header>'
    + (goals ? '<h2>Objectifs</h2><table><tr><th>Objectif</th><th>Départ</th><th>Cible</th><th>Dernier relevé</th><th>État</th></tr>' + goals + '</table>' : '')
    + secs + '<footer>Document interne de l’Agence Gacolet, édité le ' + E(fmtFR(today())) + '.</footer></body></html>';
  const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(fr);
  fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
  setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch(e){ toast("Impression impossible : " + e.message); } setTimeout(() => fr.remove(), 60000); }, 300);
  toast("Choisis « Enregistrer en PDF » dans la fenêtre d’impression.");
}
function vStrategie(root){
  const all = STRATS(), cur = esC() ? (all.find(s => s.client === esC()) || all.find(s => esSame(s.client, esC())) || null) : all.find(s => s.id === S.ui.sxId) || null;
  const sel = el("select","pick"); [["","Vue d’ensemble"]].concat(all.map(s => [s.id, s.client])).forEach(([v, l]) => { const o = el("option", null, l); o.value = v; sel.appendChild(o); }); sel.value = cur ? cur.id : ""; sel.onchange = () => { S.ui.sxId = sel.value; remember(); render(); };
  root.appendChild(head("Stratégie", "Les objectifs de chaque client et où on en est. Interne.", [esC() ? null : sel, addBtn("Importer", sxPick)]));
  if (esC() && !cur){ root.appendChild(el("p","empty","Pas encore de fiche stratégie pour ce client. Importe son fichier CLIENT_Strategie.md (dossier 10_STRATEGIE-CONTENUS > clients) avec le bouton Importer.")); return; }
  if (!all.length){ root.appendChild(el("p","empty","Aucune fiche pour l’instant. Importe les fichiers CLIENT_Strategie.md du dossier 10_STRATEGIE-CONTENUS > clients.")); return; }
  if (!cur){
    const g = el("div","pb-grid");
    all.forEach(st => { const p = sxParse(st.raw), card = el("article","pb-card"); card.style.cursor = "pointer"; card.onclick = () => { S.ui.sxId = st.id; remember(); render(); window.scrollTo(0, 0); };
      const h = el("div","pb-h"); h.append(el("h3", null, shortName(st.client)), el("span","pill " + (p.plan === "C" ? "l3" : p.plan === "B" ? "l2" : "l1"), "Plan " + (p.plan || "?"))); card.appendChild(h);
      card.appendChild(el("p","pb-note", ["mise à jour le " + (p.head["dernière mise à jour"] || "?"), p.end ? "cycle jusqu’au " + fmtFR(p.end) : ""].filter(Boolean).join(", ")));
      const ul = el("ul","sx-goals"); p.goals.slice(0, 3).forEach(gl => { const s = sxState(st, gl), li = el("li"); li.append(el("span", null, gl.ind), el("span","pill " + s.cls, s.label + (s.last ? " (" + sxFmt(s.last.val) + ")" : ""))); ul.appendChild(li); }); card.appendChild(ul);
      const lastPt = (st.points || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
      card.appendChild(el("p","pb-note" + (!lastPt || diffDays(lastPt.date, today()) > 7 ? " pb-due" : ""), lastPt ? "Dernier point le " + fmtFR(lastPt.date) : "Pas encore de point de la semaine"));
      g.appendChild(card); });
    root.appendChild(g); return; }
  const p = sxParse(cur.raw), bar = el("div","fin-btns");
  bar.append(esC() ? null : btn("‹ Tous les clients","sm", () => { S.ui.sxId = ""; remember(); render(); }), btn("Point de la semaine","sm lemon", () => sxReading(cur)), btn("Changer de plan","sm", () => sxPlan(cur)), btn("PDF","sm", () => sxPdf(cur)));
  root.appendChild(bar);
  root.appendChild(el("p","muted", ["Plan " + (p.plan || "?"), p.end ? "cycle jusqu’au " + fmtFR(p.end) : "", "fiche mise à jour le " + (p.head["dernière mise à jour"] || "?")].filter(Boolean).join(" · ")));
  root.appendChild(el("h2","fin-h","Objectifs"));
  { const {w, tb} = table(["Objectif","Cible","Dernier relevé","État"]);
    p.goals.forEach(gl => { const s = sxState(cur, gl), tr = el("tr","row" + (s.cls === "l3" ? " r2" : "")); tr.onclick = () => sxReading(cur, gl);
      td(tr, el("div","ttl", gl.ind), "w");
      td(tr, el("div","note", gl.cibTxt + (gl.echTxt ? ", " + gl.echTxt : "")));
      td(tr, s.last ? sxFmt(s.last.val) + ", " + fmtD(s.last.date) + (s.stale ? " (à refaire)" : "") : "—","nw");
      const sc = el("div"); sc.appendChild(el("span","pill " + s.cls, s.label)); if (s.expected != null) sc.appendChild(el("div","note", "attendu : " + sxFmt(s.expected))); td(tr, sc,"nw");
      tr.title = "Cliquer pour noter un relevé"; tb.appendChild(tr); });
    root.appendChild(p.goals.length ? w : el("p","empty","Pas de tableau d’objectifs dans la fiche.")); }
  const pts = (cur.points || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  if (pts.length){ root.appendChild(el("h2","fin-h","Derniers points")); const ul = el("ul","sx-pts"); pts.slice(0, 3).forEach(x => ul.appendChild(el("li", null, fmtFR(x.date) + (x.by ? ", " + x.by : "") + (x.note ? " : " + x.note : "")))); root.appendChild(ul); }
  const fh = el("h2","fin-h","La fiche complète"); const mb = btn("Modifier","sm", () => sxEdit(cur)); mb.style.marginLeft = "10px"; fh.appendChild(mb); root.appendChild(fh);
  p.sections.forEach((s, k) => { const d = el("details","sx-sec"); const sm = el("summary"); sm.append(el("span", null, s.title)); const eb = btn("Modifier","sm", e => { e.preventDefault(); e.stopPropagation(); sxEdit(cur, s.title); }); eb.disabled = !writable(); sm.appendChild(eb); d.append(sm, sxMd(s.md)); root.appendChild(d); });
}
(function(){ const st = document.createElement("style"); st.textContent = ".sx-goals{list-style:none;margin:12px 0 4px;padding:0;display:grid;gap:6px}.sx-goals li{display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:13px}.sx-goals li span:first-child{color:var(--muted,#9a9a94)}"
  + ".sx-sec{border:1px solid var(--line-2);border-radius:14px;margin:10px 0;padding:0 16px;background:var(--card)}.sx-sec summary{cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 0;font-weight:700;list-style:none}.sx-sec summary::-webkit-details-marker{display:none}.sx-sec[open] summary{border-bottom:1px solid var(--line-2);margin-bottom:10px}"
  + ".sx-md{padding-bottom:12px;font-size:14px;line-height:1.55}.sx-md p{margin:6px 0}.sx-md ul,.sx-md ol{margin:6px 0;padding-left:20px}.sx-md li{margin:3px 0}.sx-md .tw{margin:10px 0}.sx-md th{text-align:left}.sx-md td,.sx-md th{vertical-align:top;font-size:13px}.sx-pts{margin:6px 0 10px;padding-left:18px;font-size:14px}.sx-pts li{margin:4px 0}"; document.head.appendChild(st); })();

/* Dépôt de productions : on dépose les vidéos et visuels d'un client, l'appli propose les dates (rythme de sa formule, après ce qui est déjà
   programmé) et trois descriptions écrites par Claude d'après sa fiche et sa stratégie ; on choisit, on corrige, puis tout part dans Metricool. */
// Le dépôt en cours survit à la fermeture de la fenêtre et au rechargement de la page : on peut faire autre chose pendant que Claude écrit
// Un dépôt par client : on peut en lancer un autre pendant que Claude écrit pour le premier
// Les dépôts en cours sont gardés sur le serveur (/api/g-prod/drafts) : mêmes fichiers sur l'ordinateur et le téléphone, rien ne se perd
// en fermant une fenêtre ou en ouvrant l'appli dans deux fenêtres. Seul l'envoi du fichier lui-même dépend de la fenêtre qui l'a lancé.
// « fin » : les réels finis (onglet Réels finis), rangés à part pour ne pas apparaître dans le Dépôt tant que Clara ne les y a pas passés
const PD = { all: {}, fin: {}, sent: {}, redraw: null, t: 0, loaded: false,
  dev: (() => { let d = store.get("pdDev"); if (!d){ d = Math.random().toString(36).slice(2, 10); store.set("pdDev", d); } return d; })(),
  newId(){ return "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
  list(c){ return PD.all[c] || (PD.all[c] = []); }, count(c){ return (PD.all[c] || []).length; },
  flist(c){ return PD.fin[c] || (PD.fin[c] = []); },
  changed(){ clearTimeout(PD.ct); PD.ct = setTimeout(() => { if ((S.view === "depot" || S.view === "reels" || S.view === "espaces") && !PD.typing()) render(); }, 500); },
  typing(){ const a = document.activeElement; return !!(a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.closest(".pd-body, .pd-page, .pd-modal")); },
  ser(x){ const y = {}; ["client","name","kind","url","date","time","reco","text","props","transcript","wait","asked","err","pct","up","upAt","upDev","type","nets","fini","fiche"].forEach(k => { if (x[k] !== undefined) y[k] = x[k]; }); return y; },
  save(){ PD.changed(); clearTimeout(PD.st); PD.st = setTimeout(PD.flush, 400); },
  flush(){ if (!PD.loaded) return; const seen = new Set();
    [PD.all, PD.fin].forEach(B => Object.keys(B).forEach(c => B[c].forEach(x => { if (!x.id) x.id = PD.newId(); x.client = c; seen.add(x.id); const j = JSON.stringify(PD.ser(x)); if (PD.sent[x.id] === j) return; PD.sent[x.id] = j;
      GC.api("PUT","/api/g-prod/drafts/" + x.id, PD.ser(x)).catch(() => { delete PD.sent[x.id]; }); })));
    Object.keys(PD.sent).forEach(id => { if (!seen.has(id)){ delete PD.sent[id]; GC.api("DELETE","/api/g-prod/drafts/" + id).catch(() => {}); } }); },
  async load(){ try { const r = await GC.api("GET","/api/g-prod/drafts"); return PD.apply(r.items || []); } catch(e){ return []; } },
  // Fusion avec le serveur : ce qui est en cours de saisie ou d'envoi ici est gardé, le reste vient du serveur ; renvoie les fichiers dont les descriptions viennent d'arriver
  apply(list){ const before = JSON.stringify([PD.all, PD.fin]), ready = [], byId = {}; list.forEach(s => { byId[s.id] = s; });
    const local = {}; [PD.all, PD.fin].forEach(B => Object.keys(B).forEach(c => B[c].forEach(x => { if (x.id) local[x.id] = x; })));
    const next = {}, nextF = {}, put = (x, c) => { const T = x.fini ? nextF : next; (T[c] = T[c] || []).push(x); };
    list.forEach(s => { let x = local[s.id]; const dirty = x && PD.sent[s.id] !== JSON.stringify(PD.ser(x));
      if (!x){ x = Object.assign({}, s); } else if (!dirty){ const had = x.wait; Object.keys(x).forEach(k => { if (!(k in s) && !["busy","pct","_file"].includes(k)) delete x[k]; }); Object.assign(x, s); if (had && !x.wait && x.props) ready.push(x); }
      if (!dirty) PD.sent[s.id] = JSON.stringify(PD.ser(x)); put(x, x.client || s.client); });
    Object.values(local).forEach(x => { if (byId[x.id]) return; if (PD.sent[x.id] && !x.busy){ delete PD.sent[x.id]; return; } put(x, x.client); });
    new Set(Object.keys(PD.all).concat(Object.keys(next))).forEach(c => { const arr = PD.list(c); arr.splice(0, arr.length, ...(next[c] || [])); });
    new Set(Object.keys(PD.fin).concat(Object.keys(nextF))).forEach(c => { const arr = PD.flist(c); arr.splice(0, arr.length, ...(nextF[c] || [])); });
    if (!PD.loaded){ PD.loaded = true;
      // Ancien dépôt gardé dans ce navigateur : remonté une fois sur le serveur
      const old = store.get("pdDrafts") || {}; let n = 0; Object.keys(old).forEach(c => (old[c] || []).forEach(x => { if (!x || !x.url || list.some(s => s.url === x.url)) return; const y = Object.assign({}, x, { id: PD.newId(), client: c, busy: false }); delete y._file; PD.list(c).push(y); n++; }));
      store.set("pdDrafts", null); store.set("pdItems", null); PD.flush(); }
    if (JSON.stringify([PD.all, PD.fin]) !== before && !PD.typing()){ if (!(PD.redraw && PD.redraw()) && (S.view === "depot" || S.view === "reels" || S.view === "espaces")) render(); }
    return ready; } };
// Statut d'un fichier déposé, le même dans la fenêtre de dépôt et sur la page Dépôt
function pdState(it){
  if (it.busy) return ["Envoi du fichier…" + (it.pct ? " " + it.pct + " %" : ""), "run"];
  if (!it.url && it.up && it.upDev !== PD.dev && Date.now() - (Number(it.upAt) || 0) < 120000) return ["Envoi en cours sur un autre appareil…" + (it.pct ? " " + it.pct + " %" : ""), "run"];
  if (!it.url) return ["Envoi interrompu, redépose ce fichier", "l3"];
  if (it.wait) return [it.kind === "video" ? "Claude transcrit la vidéo et écrit…" : "Claude regarde le visuel et écrit…", "run"];
  if (it.props) return ["Descriptions prêtes", "ok"];
  if (it.err) return [it.err, "l3"];
  return [it.kind === "video" ? "Réel" : "Publication", ""];
}
function pdPoll(){ if (PD.t) return; const tick = async () => { PD.t = 0;
    if (GC.loggedIn && !GC.loggedIn()) { PD.t = setTimeout(tick, 30000); return; }
    const ready = await PD.load();
    ready.forEach(it => { if (!(PD.redraw && document.querySelector(".pd-body"))) toast("Descriptions prêtes pour « " + it.name + " » : elles sont dans l’onglet Dépôt."); });
    const busy = Object.values(PD.all).flat().some(x => x.wait || x.busy || (x.up && !x.url));
    PD.t = setTimeout(tick, S.view === "depot" || S.view === "reels" || PD.redraw || busy ? 8000 : 60000); };
  PD.t = setTimeout(tick, 1500); }
setTimeout(pdPoll, 500);
async function pdDelete(client, it){ if (!confirm("Supprimer « " + it.name + " » ? Le fichier est effacé du serveur, ses descriptions aussi.")) return false;
  if (it.url) await GC.api("POST","/api/g-prod/delete", { url: it.url });
  const l = PD.list(client), k = l.indexOf(it); if (k >= 0) l.splice(k, 1); PD.save(); toast("« " + it.name + " » supprimé."); return true; }
function prodDrop(clients, host, opts){ opts = opts || {};
  if (!clients.length){ if (host){ host.appendChild(el("p","empty","Lecture de la liste des clients…")); return; } toast("Liste des clients Metricool en cours de chargement, réessaie dans un instant."); return; }
  let next = {}, showNext = () => {};
  const loadNext = async () => { if (!client) return; try { const r = await GC.api("GET","/api/g-prod/slots?client=" + encodeURIComponent(client) + "&n=1"); const s0 = r.slots[0] || {}; next = { date: s0.date || "", time: s0.time || "", why: s0.why || "" }; showNext(); } catch(e){} };
  let client = opts.client !== undefined ? opts.client : clients.includes(S.ui.prodC) ? S.ui.prodC : clients.find(c => PD.count(c)) || clients[0], items = client ? PD.list(client) : [], status = null, mode = ["draft","review","publish"].includes(S.ui.prodMode) ? S.ui.prodMode : "review";
  // Une fenêtre par production : ouverte depuis sa vignette, elle ne montre et n'envoie que ce fichier
  const only = opts.only || "", shown = () => only ? items.filter(x => x.id === only) : items;
  const VERB = () => ({ draft: "Mettre en brouillon", review: "Envoyer en validation", publish: "Programmer" })[mode];
  const NETL = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", linkedin: "LinkedIn", youtube: "YouTube" }, ALLN = Object.keys(NETL);
  const netsFor = c => ((S.pdNets || {})[c] || []).length ? S.pdNets[c] : ["instagram","facebook"];
  let defType = ["post","reel","story"].includes(S.ui.prodType) ? S.ui.prodType : "reel", defDraw = () => {};
  const defNets = () => { const ok = netsFor(client), saved = ((S.ui.prodNets || {})[client] || S.ui.prodNetsAll || []).filter(n => ok.includes(n)); if (saved.length) return saved; const igfb = ok.filter(n => n === "instagram" || n === "facebook"); return igfb.length ? igfb : ok.slice(); };
  GC.api("GET","/api/g-prod/status").then(r => { status = r; draw(); }).catch(() => {});
  let m0; PD.redraw = () => { if (!m0 || !document.body.contains(m0)) { PD.redraw = null; return false; } draw(); return true; };
  const draw = () => { if (!m0) return; PD.save(); const body = m0.querySelector(".pd-body"); body.textContent = "";
    if (items.length && !only){ const clr = btn("Tout retirer pour " + client,"sm", () => { if (!confirm("Retirer les " + items.length + " fichiers en cours pour " + client + " ? Ils disparaissent aussi des autres appareils.")) return; items.filter(x => x.url && !x.busy).forEach(x => GC.api("POST","/api/g-prod/delete", { url: x.url }).catch(() => {})); items.length = 0; draw(); }); clr.style.justifySelf = "start"; body.appendChild(clr); }
    if (!shown().length) body.appendChild(el("p","empty", only ? "Cette production a été envoyée ou supprimée." : "Dépose une ou plusieurs vidéos ou visuels ci-dessus. Pour chacun : la date conseillée (modifiable) ; Claude écoute la vidéo (ou regarde le visuel) et propose trois descriptions."));
    shown().forEach((it, i) => { const c = el("div","pd-it");
      const top = el("div","pd-top"); const th = it.kind === "video" ? el("video","pd-th") : el("img","pd-th"); if (it.url){ th.src = it.url + (it.kind === "video" ? "#t=1" : ""); if (it.kind === "video"){ th.muted = true; th.preload = "metadata"; } } top.appendChild(th);
      const meta = el("div","pd-meta"); meta.appendChild(el("b", null, it.name)); const [pl, pc] = pdState(it), pst = el("span","note pd-st" + (pc ? " " + pc : ""), pl); if (it.busy) pst.dataset.pdPct = it.id || it.name; meta.appendChild(pst);
      const dr = el("div","pd-dt"); if (it.reco) dr.appendChild(el("span","note pd-reco","Date conseillée")); const di = el("input"); di.type = "date"; di.value = it.date || ""; di.onchange = () => { it.date = di.value; PD.save(); }; const ti = el("input"); ti.type = "time"; ti.value = it.time || ""; ti.onchange = () => { it.time = ti.value; PD.save(); }; dr.append(di, ti); meta.appendChild(dr);
      // Type de publication Metricool et réseaux (seulement ceux reliés à la marque du client)
      if (!it.type) it.type = defType === "reel" && it.kind !== "video" ? "post" : defType;
      const okN = netsFor(client);
      if (!Array.isArray(it.nets)) it.nets = defNets();
      const tsel = el("select","pd-type"); [["post","Publication"],["reel","Réel"],["story","Story"]].forEach(([v, l]) => { if (v === "reel" && it.kind !== "video") return; const o = el("option", null, l); o.value = v; tsel.appendChild(o); });
      tsel.value = it.type; tsel.onchange = () => { it.type = tsel.value; PD.save(); draw(); }; meta.appendChild(tsel);
      const NL = NETL;
      const nw = el("div","pd-nets"); ALLN.forEach(n => { const off = !okN.includes(n) || (it.type === "story" && n !== "instagram" && n !== "facebook") || (n === "youtube" && it.kind !== "video");
        const lb = el("label","pd-net" + (off ? " off" : "")); const cb = el("input"); cb.type = "checkbox"; cb.checked = !off && it.nets.includes(n); cb.disabled = off;
        cb.onchange = () => { it.nets = cb.checked ? [...new Set(it.nets.concat(n))] : it.nets.filter(x => x !== n); PD.save(); }; lb.append(cb, document.createTextNode(" " + NL[n])); if (off) lb.title = !okN.includes(n) ? "Pas relié à la marque Metricool de ce client" : it.type === "story" ? "La story n’existe que sur Instagram et Facebook" : "YouTube : vidéo seulement"; nw.appendChild(lb); });
      meta.appendChild(nw);
      // Fiche du contenu (une seule fiche par contenu) : elle passe Chez le client ou Programmée à l'envoi, avec la date choisie
      { const fs = el("select","pd-fiche"), L = pdFiches(client, it); [["","Nouvelle fiche (pas d’idée prévue)"]].concat(L.map(f => [f.id, ideaLabel(f) + " · " + fiStatut(f) + (isISO(f.date) ? " · " + fmtD(f.date) : "")])).forEach(([v, l]) => { const o = el("option", null, l); o.value = v; fs.appendChild(o); });
        if (it.fiche === undefined){ const g = pdDevine(it, L); it.fiche = g ? g.id : ""; } fs.value = it.fiche || ""; fs.title = "Fiche du contenu"; fs.setAttribute("aria-label","Fiche du contenu");
        fs.onchange = () => { it.fiche = fs.value; const f = L.find(x => x.id === fs.value); if (f && isISO(f.date) && f.dateFixe && !it.date){ it.date = f.date; draw(); } PD.save(); }; meta.appendChild(fs); }
      const del = btn("Supprimer","sm rmb", async () => { del.disabled = true; try { if (await pdDelete(client, it)) draw(); else del.disabled = false; } catch(e){ toast(e.message); del.disabled = false; } });
      del.title = "Effacer ce fichier du dépôt et du serveur"; const bb = el("div","pd-bb"); bb.append(del); meta.appendChild(bb); top.appendChild(meta); const L = el("div","pd-l"), Rr = el("div","pd-r"); c.append(L, Rr); L.appendChild(top);
      const gb = btn(it.props ? "Autres propositions" : "Proposer des descriptions","sm lemon", async () => { if (!it.url){ toast("Attends la fin de l’envoi du fichier."); return; } gb.disabled = true; gb.textContent = "Claude regarde la vidéo…";
        try { const r = await pdDecrire({ client, url: it.url, file: it.name, kind: it.kind });
          if (r.queued){ it.wait = r.queued; PD.save(); draw(); pdPoll(); return; }
          it.props = r.propositions; if (!it.text && it.props[0]) it.text = it.props[0]; draw(); } catch(e){ toast(e.message); gb.disabled = false; gb.textContent = "Proposer des descriptions"; } });
      if (it.wait){ gb.disabled = true; gb.textContent = it.kind === "video" ? "Claude écoute la vidéo et écrit les descriptions (2 à 4 min)…" : "Claude regarde le visuel et écrit les descriptions (2 à 4 min)…"; }
      L.appendChild(gb);
      // Chaque production part seule, sans attendre les autres fichiers du même client
      if (!only && items.length > 1){ const sb = btn(VERB() + " celle-ci","sm solid", () => sendList([it], sb)); sb.disabled = !it.url || !!it.busy; L.appendChild(sb); }
      if (it.url && !it.props && !it.wait && !it.asked){ it.asked = true; setTimeout(() => gb.click(), 0); }   // dès que le fichier est envoyé, Claude s'en occupe sans qu'on lui explique
      if (it.transcript){ const d = el("details","pd-tr"); d.appendChild(el("summary", null, "Ce que Claude a entendu")); d.appendChild(el("p", null, it.transcript)); L.appendChild(d); }
      if (it.props) { const pp = el("div","pd-props"); it.props.forEach((p, k) => { const o = el("button","pd-prop" + (it.text === p ? " on" : ""), p); o.type = "button"; o.onclick = () => { it.text = p; draw(); }; pp.appendChild(o); }); Rr.appendChild(pp); }
      const ta = el("textarea"); ta.rows = 5; ta.placeholder = "Description qui sera publiée"; ta.value = it.text || ""; const fit = () => { ta.style.height = "auto"; ta.style.height = (ta.scrollHeight + 2) + "px"; }; ta.oninput = () => { it.text = ta.value; PD.save(); fit(); }; Rr.appendChild(ta); requestAnimationFrame(fit);
      body.appendChild(c); });
    const go = m0.querySelector(".pd-go"), sh = shown(); go.disabled = !sh.length || sh.some(x => x.busy || !x.url); go.textContent = only || sh.length <= 1 ? VERB() : "Tout " + VERB().charAt(0).toLowerCase() + VERB().slice(1) + " (" + sh.length + ")"; };
  const slots = async () => { if (!client) return; const need = items.filter(x => !x.date); if (!need.length) return;
    if (next.date && !items.some(x => x.date === next.date)){ const x0 = need.shift(); x0.date = next.date; x0.time = next.time; x0.reco = next.edited ? "date choisie" : next.why || true; draw(); if (!need.length) return; }
    try { const r = await GC.api("GET","/api/g-prod/slots?client=" + encodeURIComponent(client) + "&n=" + items.length);
    const used = new Set(items.filter(x => x.date).map(x => x.date)); const free = r.slots.filter(s => !used.has(s.date)); need.forEach(x => { const s = free.shift(); if (s){ x.date = s.date; x.time = s.time; x.reco = s.why || true; } }); draw(); } catch(e){ toast(e.message); } };
  const build = m => { m0 = m; m.classList.add(host ? "pd-page" : "pd-modal"); m.dataset.enterOwn = "1";   // Entrée = retour à la ligne dans les descriptions, jamais l'envoi à Metricool
    if (!host){ const one = only && items.find(x => x.id === only); const t = el("h3", null, one ? one.name.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ") : "Déposer des fichiers"); t.id = "mtitle"; m.appendChild(t);
      // Croix en haut à droite : on ferme la fenêtre, les envois et Claude continuent en fond
      const x = el("button","pd-x"); x.type = "button"; x.setAttribute("aria-label","Fermer (les envois continuent)"); x.title = "Fermer : les envois et les descriptions continuent en fond"; x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'; x.onclick = closeModal; m.appendChild(x); }
    m.appendChild(el("p","muted","Les dates suivent le rythme de la formule du client, après ce qui est déjà programmé. Tout est modifiable avant l’envoi." + (host ? "" : " Tu peux fermer cette fenêtre et faire autre chose : Claude continue, et tu retrouves tout ici en la rouvrant.")));
    const f = el("div","form"); const l = el("label", null, "Client"); const sel = el("select"); if (!client){ const o0 = el("option", null, "Choisir le client…"); o0.value = ""; sel.appendChild(o0); } clients.forEach(n => { const o = el("option", null, n + (PD.count(n) ? " (" + plural(PD.count(n), "fichier") + " en cours)" : "")); o.value = n; sel.appendChild(o); }); sel.value = client;
    sel.onchange = () => { client = sel.value; if (!client) return; const z = sel.querySelector("option[value='']"); if (z) z.remove(); S.ui.prodC = client; remember(); items = PD.list(client); next = {}; defDraw(); loadNext(); slots(); draw(); }; l.appendChild(sel); f.appendChild(l);
    const dz = el("label","pd-drop"); dz.innerHTML = "<b>Choisir ou glisser les vidéos et visuels</b><span>MP4, MOV, JPG, PNG</span>"; const fi = el("input"); fi.type = "file"; fi.multiple = true; fi.accept = "video/*,image/*"; fi.hidden = true; dz.appendChild(fi);
    const add = files => { if (!client){ toast("Choisis d’abord le client."); sel.focus(); return; } const cl = client; [...files].forEach(file => { const it = { id: PD.newId(), client: cl, name: file.name, kind: /^video\//.test(file.type) ? "video" : "image", busy: true, up: true, upDev: PD.dev, upAt: Date.now(), url: "", text: "" }; items.push(it); PD.save();
      const send = n => S.assets.upload(file, f => { const pc = Math.floor(f * 100); if (pc !== it.pct){ it.pct = pc; it.upAt = Date.now(); PD.save(); const z = document.querySelectorAll("[data-pd-pct]"); z.forEach(x => { if (x.dataset.pdPct === it.id) x.textContent = "Envoi du fichier… " + pc + " %"; }); } }).then(r => { it.url = r.url; it.busy = false; it.up = false; it.err = ""; PD.save(); if (!(PD.redraw && PD.redraw())) { it.asked = true; pdDecrire({ client: cl, url: it.url, file: it.name, kind: it.kind }).then(q => { if (q.queued){ it.wait = q.queued; PD.save(); pdPoll(); } }).catch(e => { it.asked = !!(e && e.refus); }); } }).catch(e => { if (n < 4) return new Promise(ok => setTimeout(ok, 5000 * (n + 1))).then(() => send(n + 1)); it.busy = false; it.up = false; it.err = e.message || "Envoi interrompu"; PD.save(); toast(file.name + " : envoi interrompu, redépose ce fichier."); draw(); }); send(0); }); draw(); slots(); };
    fi.onchange = () => add(fi.files); dz.ondragover = e => { e.preventDefault(); dz.classList.add("on"); }; dz.ondragleave = () => dz.classList.remove("on"); dz.ondrop = e => { e.preventDefault(); dz.classList.remove("on"); add(e.dataTransfer.files); };
    f.appendChild(dz);
    const ml = el("div","form-who"); ml.appendChild(el("div","flabel","Envoi dans Metricool"));
    const mnote = el("p","note"); const MODES = { draft: "Brouillon : rien n’est publié, à reprendre dans Metricool.", review: "Validation client : Metricool envoie au client, à l’adresse de sa fiche, un lien pour valider ; une fois validée, elle part toute seule à la date choisie.", publish: "Programmer : publiée à la date choisie, sans validation." };
    const mkSeg = () => segm([["draft","Brouillon"],["review","Validation client"],["publish","Programmer"]], mode, v => { mode = v; S.ui.prodMode = v; remember(); mnote.textContent = MODES[v]; const n2 = mkSeg(); sg.replaceWith(n2); sg = n2; draw(); });
    let sg = mkSeg(); ml.appendChild(sg);
    mnote.textContent = MODES[mode]; ml.appendChild(mnote); f.appendChild(ml);
    // Type de publication et réseaux, visibles dès l'ouverture : ils s'appliquent aux productions de la fenêtre et aux fichiers déposés ensuite
    // (chaque production garde ses propres réglages, modifiables dans sa carte)
    const tl = el("div","form-who pd-def"); f.appendChild(tl);
    defDraw = () => { tl.textContent = ""; tl.appendChild(el("div","flabel","Type de publication"));
      const tseg = segm([["post","Publication"],["reel","Réel"],["story","Story"]], defType, v => { defType = v; S.ui.prodType = v; remember();
        shown().forEach(x => { x.type = v === "reel" && x.kind !== "video" ? "post" : v; }); defDraw(); draw(); }); tl.appendChild(tseg);
      tl.appendChild(el("div","flabel pd-defn","Réseaux"));
      // Tous les réseaux toujours affichés ; ceux qui ne sont pas reliés à la marque du client sont grisés
      const okN = client ? netsFor(client) : ALLN, cur = client ? defNets() : (S.ui.prodNetsAll || ["instagram","facebook"]), nw = el("div","pd-nets");
      ALLN.forEach(n => { const nolink = !okN.includes(n), off = nolink || (defType === "story" && n !== "instagram" && n !== "facebook"); const lb = el("label","pd-net" + (off ? " off" : "")); const cb = el("input"); cb.type = "checkbox"; cb.checked = !off && cur.includes(n); cb.disabled = off;
        if (off) lb.title = nolink ? "Pas relié à la marque Metricool de ce client" : "La story n’existe que sur Instagram et Facebook";
        cb.onchange = () => { const next = cb.checked ? [...new Set(cur.concat(n))] : cur.filter(x => x !== n); if (client) S.ui.prodNets = Object.assign({}, S.ui.prodNets, { [client]: next }); else S.ui.prodNetsAll = next; remember(); shown().forEach(x => { x.nets = next.slice(); }); defDraw(); draw(); };
        lb.append(cb, document.createTextNode(" " + NETL[n])); nw.appendChild(lb); });
      tl.appendChild(nw); if (defType === "story") tl.appendChild(el("p","note","Story : Instagram et Facebook seulement, publiée sans texte.")); };
    defDraw();
    // Date conseillée visible dès l'ouverture (modifiable) : elle sert de date au premier fichier déposé
    const rl = el("div","form-who pd-next"); rl.appendChild(el("div","flabel","Prochaine date conseillée"));
    const rrow = el("div","pd-dt"); const rd = el("input"); rd.type = "date"; const rt = el("input"); rt.type = "time"; const rwhy = el("span","note pd-reco");
    rd.onchange = () => { next.date = rd.value; next.edited = true; }; rt.onchange = () => { next.time = rt.value; next.edited = true; };
    rrow.append(rd, rt); rl.append(rrow, rwhy); f.appendChild(rl); m.appendChild(f);
    showNext = () => { rd.value = next.date || ""; rt.value = next.time || ""; rwhy.textContent = ""; };
    if (only){ dz.style.display = "none"; rl.style.display = "none"; tl.style.display = "none"; sel.disabled = true; }
    loadNext();
    m.appendChild(el("div","pd-body"));
    // Envoi d'une liste de productions (une seule, ou toutes celles affichées)
    const sendList = async (list, b) => {
      const bad = list.find(x => x.url && (!x.date || !x.time)); if (!list.some(x => x.url)){ toast("Aucun fichier envoyé à programmer."); return; } if (bad){ toast("Il manque la date ou l’heure de « " + bad.name + " »."); return; }
      // Le client ne voit rien d'incomplet : pas d'envoi en validation ni de programmation sans fichier arrivé ni description
      if (mode !== "draft"){ const up = list.find(x => !x.url || x.busy); if (up){ toast("« " + up.name + " » est encore en cours d’envoi : attends la fin."); return; }
        const nt = list.find(x => x.type !== "story" && !String(x.text || "").trim()); if (nt){ toast(nt.wait ? "Claude écrit encore la description de « " + nt.name + " » : attends qu’elle arrive." : "Il manque la description de « " + nt.name + " »."); return; } }
      const nn = list.find(x => !(x.nets || []).length); if (nn){ toast("Coche au moins un réseau pour « " + nn.name + " »."); return; }
      if (PD.sending) return; PD.sending = true; const lab = b.textContent; b.disabled = true; b.textContent = "Envoi à Metricool…";
      try { const r = await GC.api("POST","/api/g-prod/schedule", { client, mode, items: list.filter(x => x.url).map(x => ({ id: x.id, url: x.url, kind: x.kind, text: x.text, date: x.date, time: x.time, type: x.type, networks: x.nets, fiche: x.fiche || "", name: x.name })) });
        const ok = r.results.filter(x => x.ok).length, ko = r.results.filter(x => !x.ok), done = new Set(r.results.filter(x => x.ok && x.id).map(x => x.id));
        // Seuls les fichiers bien reçus par Metricool quittent le dépôt (le serveur les a déjà retirés) : un échec ne fait rien disparaître, un nouvel essai ne crée pas de doublon
        for (let k = items.length - 1; k >= 0; k--) if (done.has(items[k].id)){ delete PD.sent[items[k].id]; items.splice(k, 1); } PD.save();
        const av = r.results.find(x => x.ok && x.avertissement);
        if (ko.length) toast((ok ? ok + " envoyée(s), " : "") + ko.length + " refusée(s) : " + ko[0].error); else if (av) { toast(av.avertissement + " Ajoute son courriel dans sa fiche client."); if (!shown().length) (host ? render() : closeModal()); } else { toast(ok + " publication" + (ok > 1 ? "s" : "") + (mode === "draft" ? " en brouillon dans Metricool" : mode === "review" ? " envoyée" + (ok > 1 ? "s" : "") + " en validation à " + client : " programmée" + (ok > 1 ? "s" : "") + " dans Metricool") + "."); if (!shown().length) (host ? render() : closeModal()); }
        if (typeof loadPubs === "function") loadPubs(S.ui.pubM || monthKey(), true);
      } catch(e){ toast(e.message); } PD.sending = false; b.disabled = false; b.textContent = lab; draw(); };
    const act = el("div","actions"); const go = btn(VERB(),"lemon pd-go", () => sendList(shown(), go));
    if (!host) act.appendChild(btn("Fermer (l’envoi continue)","", closeModal)); act.appendChild(go); m.appendChild(act); draw();
  };
  if (host){ const m = el("div"); host.appendChild(m); build(m); } else openModal(build);
}
(function(){ const st = document.createElement("style"); st.textContent = ".modal.pd-modal{width:min(1320px,100%);max-width:none;position:relative}.pd-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid var(--line-2);background:rgba(255,255,255,.04);color:var(--ink);display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:2}.pd-x:hover{border-color:#C6FF33;color:#C6FF33}.pd-x svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}.pd-bb{display:flex;gap:6px;flex-wrap:wrap}.pd-type{max-width:180px}.pd-def .seg{margin-bottom:4px}.pd-defn{margin-top:10px}.pd-nets .pd-net{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:6px;margin:0!important;font-size:14px;font-weight:500;text-transform:none;letter-spacing:0;color:var(--ink)}.pd-nets .pd-net input{width:auto!important;margin:0}.pd-def .pd-nets{gap:8px 18px;margin-top:4px}.pd-nets{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13px}.pd-net{display:inline-flex;align-items:center;gap:4px;cursor:pointer}.pd-net.off{opacity:.4;cursor:default}.pd-l,.pd-r{display:grid;gap:10px;align-content:start;min-width:0}.pd-l>.btn.lemon,.pd-l>button.lemon{justify-self:start;width:auto;padding-left:16px;padding-right:16px}@media(min-width:900px){.pd-it{grid-template-columns:300px minmax(0,1fr)!important;gap:20px!important}.pd-props{grid-template-columns:repeat(3,minmax(0,1fr))!important}}.dp-del{justify-self:start;margin-top:4px}.pd-drop{display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px;border:1.5px dashed rgba(198,255,51,.45);border-radius:16px;background:rgba(198,255,51,.03);cursor:pointer;text-align:center;transition:border-color .15s,background .15s}.pd-drop:hover,.pd-drop.on{border-color:#C6FF33;background:rgba(198,255,51,.07)}.pd-drop b{font-size:15px}.pd-drop span{font-size:12px;color:var(--muted)}"
  + ".pd-body{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;margin:14px 0;min-width:0}.pd-it{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;padding:16px;border:1px solid var(--line-2);border-radius:16px;background:var(--card)}.pd-top{display:flex;gap:16px}.pd-th{width:90px;height:160px;object-fit:cover;border-radius:10px;background:#000;flex:none}"
  + ".pd-meta{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}.pd-meta b{overflow-wrap:anywhere;font-size:14px}.pd-meta>.btn,.pd-meta>button{align-self:flex-start;width:auto}.pd-dt{display:flex;gap:6px;flex-wrap:wrap}.pd-dt input{max-width:150px}.pd-it input,.pd-it textarea{width:100%;min-width:0;box-sizing:border-box}.pd-it textarea{background:var(--paper,#0d0d0c);color:var(--ink);border:1px solid var(--line-2);border-radius:12px;padding:12px 14px;font:inherit;font-size:14px;line-height:1.55;resize:vertical;min-height:150px;overflow:hidden}.pd-it textarea:focus{outline:none;border-color:#C6FF33}.pd-it>.btn.lemon,.pd-it>button.lemon{justify-self:start;width:auto;padding-left:16px;padding-right:16px}.pd-it input::placeholder{text-overflow:ellipsis}"
  + ".pd-props{display:grid;gap:6px}.pd-props{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.pd-prop{text-align:left;white-space:pre-wrap;font:inherit;font-size:13px;line-height:1.45;padding:12px;border-radius:12px;border:1px solid var(--line-2);background:rgba(255,255,255,.02);color:var(--ink);cursor:pointer}.pd-prop:hover{border-color:rgba(198,255,51,.5)}.pd-prop.on{border-color:#C6FF33;background:rgba(198,255,51,.06)}"; document.head.appendChild(st); })();
/* Récap d'un client dans Publications : ce qui est posté, programmé, en erreur sur Metricool, et ce que le client a validé ou refusé dans son espace */
function pubRecap(r, mk, ok){
  openModal(m => {
    m.classList.add("pr-modal");
    const t = el("h3", null, r.client + ", " + monthLabel(mk)); t.id = "mtitle"; m.appendChild(t);
    const items = (r.items || []).slice().sort((a, b) => (a.d || "").localeCompare(b.d || "")), decs = r.decisions || [];
    const n = (f) => items.filter(f).length, refused = decs.filter(d => d.status === "no"), mods = decs.filter(d => d.status === "mod");
    const k = el("div","pr-kpis"); [[n(x => x.st === "done"), "postées"], [n(x => x.st === "sched"), "programmées"], [refused.length, "refusées"], [mods.length, "à modifier"]].concat(n(x => x.st === "err") ? [[n(x => x.st === "err"), "en erreur"]] : []).concat(n(x => x.st === "late") ? [[n(x => x.st === "late"), "non publiées"]] : [])
      .forEach(([v, l]) => { const c = el("div","pr-kpi"); c.append(el("b", null, String(v)), el("span", null, l)); k.appendChild(c); }); m.appendChild(k);
    { const pl = (Number(r.stat) || 0) + (Number(r.video) || 0), dn = (r.statDone || 0) + (r.vidDone || 0); m.appendChild(el("p","muted", "Prévu au mois : " + pl + " post" + (pl > 1 ? "s" : "") + ". Publié" + (dn > 1 ? "s" : "") + " : " + dn + ".")); }
    { const KL = { carrousel: "Carrousel", parle: "Réel parlé", bio: "Réel lire la bio", statique: "Post statique" }, kOf = x => x.kind === "reel" ? (x.sub === "bio" ? "bio" : "parle") : x.kind || (x.vid ? "parle" : "statique");
      const posted = items.filter(x => x.st === "done"); m.appendChild(el("h4","pr-h","Posts déjà publiés, par type"));
      const kt = el("div","pr-kpis"); Object.keys(KL).forEach(k => { const c = el("div","pr-kpi"); c.append(el("b", null, String(posted.filter(x => kOf(x) === k).length)), el("span", null, KL[k])); kt.appendChild(c); }); m.appendChild(kt);
      m.__kOf = kOf; m.__KL = KL; }
    if (decs.length){ const dt = el("details","pr-fold"), sm = el("summary","pr-h", "Retours du client dans son espace (" + decs.length + ")"); dt.appendChild(sm); m.appendChild(dt);
      const ul = el("ul","pr-list"); decs.slice().sort((a, b) => (a.date || "").localeCompare(b.date || "")).forEach(d => { const li = el("li");
        li.append(el("span","pill " + (d.status === "ok" ? "ok" : d.status === "mod" ? "l2" : d.status === "no" ? "l3" : "l1"), { ok: "Validée", mod: "À modifier", no: "Refusée", wait: "À valider" }[d.status] || d.status));
        const tx = el("div"); tx.append(el("b", null, d.title || "Publication"), el("div","note", (d.date ? fmtFR(d.date.slice(0, 10)) : "") + (d.by ? ", " + d.by : "") + (d.note ? " : " + d.note : ""))); li.appendChild(tx); ul.appendChild(li); });
      dt.appendChild(ul); }
    m.appendChild(el("h4","pr-h","Sur Metricool"));
    if (!ok) m.appendChild(el("p","empty","Metricool n’a pas répondu."));
    else if (r.err) m.appendChild(el("p","empty", r.err));
    else if (!items.length) m.appendChild(el("p","empty","Rien de posté ni de programmé ce mois-ci."));
    else { const ul = el("ul","pr-list"); items.forEach(x => { const li = el("li");
        li.append(el("span","pill " + (x.st === "done" ? "ok" : x.st === "err" || x.st === "late" ? "l3" : "l1"), x.st === "done" ? "Postée" : x.st === "err" ? "Erreur" : x.st === "late" ? "Non publiée" : "Programmée"));
        if (x.img){ const im = el("img","pr-th"); im.src = x.img; im.alt = ""; im.loading = "lazy"; li.appendChild(im); } else li.appendChild(el("span","pr-th pr-th-v", x.vid ? "▶" : ""));
        const k = m.__kOf(x), kp = el(x.kind === "reel" && x.id ? "button" : "span","pr-kind" + (k === "bio" ? " bio" : ""), m.__KL[k] + (x.kind === "carrousel" && x.nImg ? ", " + x.nImg + " visuels" : ""));
        if (kp.tagName === "BUTTON"){ kp.type = "button"; kp.title = "Cliquer pour passer en " + (k === "bio" ? "réel parlé" : "réel lire la bio");
          kp.onclick = async () => { const sub = x.sub === "bio" ? "parle" : "bio"; try { await GC.api("POST","/api/g-pubkind",{ id: x.id, sub }); x.sub = sub; closeModal(); pubRecap(r, mk, ok); loadPubs(mk, true); } catch(e){ toast(e.message); } }; }
        const tx = el("div"); tx.append(kp, el("b", null, (x.d ? fmtFR(x.d.slice(0, 10)) + " à " + x.d.slice(11, 16).replace(":", " h ") : "")), el("div","note", x.text || "(sans texte)")); li.appendChild(tx);
        if (x.url){ const a = el("a","pr-lnk","Voir"); a.href = x.url; a.target = "_blank"; a.rel = "noopener"; li.appendChild(a); }
        ul.appendChild(li); }); m.appendChild(ul); }
    const act = el("div","actions");
    if (r.blogId){ const a = el("a","btn solid","Ouvrir son Metricool"); a.href = "https://app.metricool.com/planner?blogId=" + encodeURIComponent(r.blogId) + "&userId=4634230"; a.target = "_blank"; a.rel = "noopener"; act.appendChild(a); }
    act.appendChild(btn("Fermer","", closeModal)); m.appendChild(act);
  });
}
(function(){ const st = document.createElement("style"); st.textContent = ".pr-modal{max-width:640px}.pr-kpis{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.pr-kpi{flex:1;min-width:90px;background:var(--card-2,rgba(255,255,255,.04));border:1px solid var(--line-2);border-radius:12px;padding:10px 12px}.pr-kpi b{display:block;font-size:22px}.pr-kpi span{font-size:12px;color:var(--muted,#9a9a94)}"
  + ".pr-h{margin:16px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#9a9a94)}.pr-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}.pr-modal{overscroll-behavior:contain;scroll-behavior:smooth}.pr-fold>summary{cursor:pointer;list-style:none}.pr-fold>summary::-webkit-details-marker{display:none}.pr-fold>summary::after{content:'  ▸';color:#C6FF33}.pr-fold[open]>summary::after{content:'  ▾'}.pr-list li{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line-2)}.pr-list li > div{flex:1;min-width:0}.pr-list .note{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pr-lnk{font-size:13px;color:#C6FF33;white-space:nowrap}.pr-th{width:44px;height:55px;object-fit:cover;border-radius:6px;flex:none;background:var(--line-2);display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--muted,#9a9a94)}.pr-kind{display:inline-block;margin:0 8px 2px 0;padding:1px 8px;border-radius:999px;font-size:12px;border:1px solid var(--line-2);background:transparent;color:inherit;font:inherit;font-size:12px}button.pr-kind{cursor:pointer}button.pr-kind:hover{border-color:#C6FF33}.pr-kind.bio{border-color:#C6FF33;color:#C6FF33}"
  /* 23/11 : fenêtre large et lisible (Matis : « petit et illisible ») */
  + "@media(min-width:760px){.modal.pr-modal{width:min(1100px,100%);max-width:none;padding:32px 36px 24px}}.modal.pr-modal{overflow-x:hidden}.pr-modal h3{font-size:42px;margin-bottom:14px}.pr-modal>.muted{font-size:15px}"
  + ".pr-kpis{gap:12px;margin:12px 0}.pr-kpi{min-width:120px;padding:14px 18px;border-radius:14px}.pr-kpi b{font-size:30px;line-height:1.1}.pr-kpi span{font-size:14px}.pr-h{margin:26px 0 10px;font-size:14px}"
  + ".pr-list{gap:0}.pr-list li{gap:16px;padding:14px 0;align-items:center}.pr-list li>.pill{flex:none;min-width:96px;text-align:center;font-size:13px}.pr-th{width:72px;height:128px;border-radius:10px;font-size:20px}"
  + ".pr-list li>div>b{font-size:16px}.pr-list .note{white-space:normal;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:15px;line-height:1.5;margin-top:6px;color:var(--ink);opacity:.85}.pr-kind{font-size:13px;padding:3px 10px;margin-bottom:6px}.pr-lnk{font-size:14px;padding:8px 12px;border:1px solid var(--line-2);border-radius:999px}.pr-lnk:hover{border-color:#C6FF33}"
  + ".pr-modal .actions{display:flex;justify-content:flex-end;gap:10px}"; document.head.appendChild(st); })();
/* Publications : chaque client face à ce qui est prévu au mois (statiques et vidéos Paul Audio), lu en direct dans Metricool */
let pubAt = {}; function loadPubs(mk, force){ if (!force && Date.now() - (pubAt[mk] || 0) < 3 * 60000) return; pubAt[mk] = Date.now();
  GC.api("GET", "/api/g-pubs?month=" + mk + (force ? "&fresh=1" : "")).then(r => { S.pubs = Object.assign({}, S.pubs, { [mk]: r }); renderSoon(); }).catch(() => {}); }
/* Accord avant tout envoi à Claude (Anthropic) : transcription ou visuel + fiche du client (Apple 5.1.2(i), RGPD). Une fois par personne et par appareil ; modifiable dans Paramètres > Mon compte */
const claudeCle = () => "accordClaude-" + (S.me || "");
const claudeEtat = () => { try { const v = localStorage.getItem(claudeCle()); return v === "1" ? true : v === "0" ? false : null; } catch(e){ return null; } };
const claudeFixer = ok => { try { localStorage.setItem(claudeCle(), ok ? "1" : "0"); } catch(e){} };
let CLAUDE_Q = null;
function claudeAccord(){
  const e = claudeEtat(); if (e !== null) return Promise.resolve(e);
  if (CLAUDE_Q) return CLAUDE_Q;
  return CLAUDE_Q = new Promise(ok => { const w = el("div","cl-acc"), c = el("div","cl-acc-c"); w.setAttribute("role","dialog"); w.setAttribute("aria-modal","true"); w.appendChild(c);
    const fin = v => { w.remove(); CLAUDE_Q = null; if (v !== null) claudeFixer(v); ok(!!v); };
    c.append(el("h3", null, "Descriptions par Claude"), el("p", null, "Pour te proposer trois descriptions, l’appli envoie à Claude, l’intelligence artificielle de la société Anthropic (États-Unis) :"));
    const ul = el("ul"); ["la transcription de la vidéo (ce qui y est dit), ou le visuel déposé ;","la fiche du client : formule, réseaux, points à retenir, extrait de sa stratégie."].forEach(t => ul.appendChild(el("li", null, t))); c.appendChild(ul);
    c.appendChild(el("p","muted","Rien n’est envoyé sans ton accord. Si tu refuses, tu écris les descriptions toi-même. Tu peux changer d’avis dans Paramètres > Mon compte."));
    const a = el("a", null, "Lire la page de confidentialité"); a.href = "/confidentialite"; a.target = "_blank"; a.rel = "noopener"; c.appendChild(a);
    const act = el("div","actions"); act.append(btn("Non, j’écris moi-même","", () => fin(false)), btn("J’accepte l’envoi à Claude","lemon", () => fin(true))); c.appendChild(act);
    w.onclick = ev => { if (ev.target === w) fin(null); }; document.body.appendChild(w); }); }
async function pdDecrire(body){
  if (!(await claudeAccord())) throw Object.assign(new Error("Sans ton accord pour Claude, écris la description toi-même (Paramètres > Mon compte pour changer d’avis)."), { refus: true });
  return GC.api("POST","/api/g-prod/describe", body);
}
/* Fiches proposées dans le Dépôt : celles du client pas encore programmées ni publiées, celles avec un rush d'abord */
function pdFiches(client, it){ return (S.d.idees || []).filter(f => norm(f.client) === norm(client) && (fiRank(fiStatut(f)) < fiRank("Programmée") || f.id === it.fiche))
  .sort((a, b) => (b.rushId ? 1 : 0) - (a.rushId ? 1 : 0) || fiRank(fiStatut(b)) - fiRank(fiStatut(a)) || String(a.date || "9").localeCompare(String(b.date || "9"))); }
/* Fiche devinée d'après le nom du fichier (au moins deux mots en commun avec le titre), sinon aucune */
function pdDevine(it, L){ const A = fiMots(String(it.name || "").replace(/\.[a-z0-9]+$/i, "").replace(/([a-zà-ÿ])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ")); let best = null, bn = 1;
  L.filter(f => f.rushId).forEach(f => { let n = 0; fiMots(ideaLabel(f)).forEach(w => { if (A.has(w)) n++; }); if (n > bn){ bn = n; best = f; } }); return best; }
/* Dépôt : on dépose les vidéos et visuels d'un client, Claude les transcrit (ou les regarde), propose dates et descriptions, puis tout part dans Metricool */
/* ---------- Réels finis (Matis, 23/11/2026) : Matis y dépose ses réels montés, Clara les passe au Dépôt sans rien télécharger.
   Gratuit : les fichiers restent sur le serveur de l'appli, comme ceux du Dépôt, puis suivent la purge du Dépôt (supprimés dès que Metricool a sa copie).
   Un réel jamais passé au Dépôt est supprimé au bout de 30 jours. ---------- */
const RF_DAYS = 30;
function rfDelete(c, it, ask){ if (ask && !confirm("Supprimer « " + it.name + " » ? Le fichier est effacé du serveur.")) return;
  if (it.url) GC.api("POST","/api/g-prod/delete", { url: it.url }).catch(() => {});
  const l = PD.flist(c), k = l.indexOf(it); if (k >= 0) l.splice(k, 1); PD.save(); if (ask) toast("« " + it.name + " » supprimé."); render(); }
function rfToDepot(c, it){ if (!it.url){ toast("Le fichier n’est pas encore arrivé."); return; }
  const l = PD.flist(c), k = l.indexOf(it); if (k >= 0) l.splice(k, 1); it.fini = false; PD.list(c).push(it); PD.save();
  // Comme un dépôt normal : Claude écoute la vidéo et prépare les descriptions tout de suite
  it.asked = true; pdDecrire({ client: c, url: it.url, file: it.name, kind: "video" }).then(q => { if (q.queued){ it.wait = q.queued; PD.save(); pdPoll(); } }).catch(e => { it.asked = !!(e && e.refus); });
  toast("« " + it.name + " » est dans le Dépôt de " + c + ". Claude écrit les descriptions."); render(); }
/* ---------- Atelier montage (Matis, 23/11/2026) : la page du pôle montage (installer un poste, rangement, circuit, outils, agents,
   signature, feuille de route). Source : Drive 20_PRODUCTION/Module Claude/page atelier/ ; copiée ici dans public/atelier-montage.html. */
function vAtelier(root){
  root.appendChild(head("Atelier montage", "Le pôle montage en une page : installer un poste, où tout est rangé, le circuit d’un réel, les outils, les agents Claude et la signature Gacolet."));
  const f = el("iframe","atelier-frame"); f.src = "/atelier-montage.html?v=2"; f.title = "Atelier montage";
  f.style.cssText = "display:block;width:100%;height:calc(100dvh - 190px);min-height:520px;border:0;border-radius:14px;background:transparent";
  root.appendChild(f);
}
function vReels(root){
  if (!S.pdCl && !S.pdClLoad){ S.pdClLoad = true; GC.api("GET","/api/g-prod/clients").then(r => { S.pdCl = (r.clients || []).map(c => c.name); S.pdNets = {}; (r.clients || []).forEach(c => { S.pdNets[c.name] = c.nets || []; }); render(); }).catch(() => {}).then(() => { S.pdClLoad = false; }); }
  const clients = S.pdCl && S.pdCl.length ? S.pdCl : clientNames();
  if (esC()) S.ui.rfC = esC();
  const fi = el("input"); fi.type = "file"; fi.multiple = true; fi.accept = "video/*"; fi.hidden = true;
  const pick = () => { if (!S.ui.rfC){ toast("Choisis d’abord le client."); const s = document.getElementById("rf-client"); if (s) s.focus(); return; } if (!S.assets){ toast("Envoi de fichiers indisponible ici."); return; } fi.click(); };
  root.appendChild(head("Réels finis", "Les réels montés, prêts à passer au Dépôt. Supprimés tout seuls après la publication, ou au bout de " + RF_DAYS + " jours.", [addBtn("Déposer des réels", pick)]));
  root.appendChild(fi);
  const add = files => { const c = S.ui.rfC; [...files].forEach(file => { const it = { id: PD.newId(), client: c, name: file.name, kind: "video", fini: true, busy: true, up: true, upDev: PD.dev, upAt: Date.now(), url: "" }; PD.flist(c).push(it); PD.save();
    const send = n => S.assets.upload(file, f => { const pc = Math.floor(f * 100); if (pc !== it.pct){ it.pct = pc; it.upAt = Date.now(); document.querySelectorAll("[data-rf-pct]").forEach(x => { if (x.dataset.rfPct === it.id) x.textContent = "Envoi… " + pc + " %"; }); } })
      .then(r => { it.url = r.url; it.busy = false; it.up = false; it.err = ""; PD.save(); render(); })
      .catch(e => { if (n < 4) return new Promise(ok => setTimeout(ok, 5000 * (n + 1))).then(() => send(n + 1)); it.busy = false; it.up = false; it.err = e.message || "Envoi interrompu"; PD.save(); toast(file.name + " : envoi interrompu, redépose ce fichier."); render(); });
    send(0); }); render(); };
  fi.onchange = () => { add(fi.files); fi.value = ""; };
  // Client + zone de dépôt
  const f = el("div","filters"); const g = el("div","fgroup"); const lb = el("label","flabel","Client"); lb.htmlFor = "rf-client"; g.appendChild(lb);
  const sel = el("select","pick"); sel.id = "rf-client"; const o0 = el("option", null, "Choisir le client…"); o0.value = ""; sel.appendChild(o0);
  clients.forEach(n => { const k = PD.flist(n).length; const o = el("option", null, n + (k ? " (" + k + ")" : "")); o.value = n; sel.appendChild(o); });
  sel.value = clients.includes(S.ui.rfC) ? S.ui.rfC : ""; sel.onchange = () => { S.ui.rfC = sel.value; remember(); render(); }; g.appendChild(sel); f.appendChild(g); if (!esC()) root.appendChild(f);
  const dz = el("div","pd-drop rf-drop"); dz.innerHTML = "<b>Choisir ou glisser les réels montés</b><span>MP4, MOV</span>"; dz.onclick = pick;
  dz.ondragover = e => { e.preventDefault(); dz.classList.add("on"); }; dz.ondragleave = () => dz.classList.remove("on");
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove("on"); if (!S.ui.rfC){ toast("Choisis d’abord le client."); sel.focus(); return; } add(e.dataTransfer.files); };
  root.appendChild(dz);
  // Liste : tous les réels envoyés, tous clients confondus (le client choisi ne sert qu’au dépôt)
  const lim = Date.now() - RF_DAYS * 86400000, all = [];
  Object.keys(PD.fin).filter(c => !esC() || c === esC()).forEach(c => PD.fin[c].slice().forEach(it => { if (it.url && !it.busy && it.at && Date.parse(it.at) < lim) return rfDelete(c, it, false); all.push([c, it]); }));
  if (!all.length){ root.appendChild(el("p","empty", PD.loaded ? "Aucun réel fini en attente." : "Lecture en cours…")); return; }
  all.sort((a, b) => String(b[1].at || "").localeCompare(String(a[1].at || "")) || a[0].localeCompare(b[0], "fr"));
  const grid = el("div","rf-grid");
  all.forEach(([c, it]) => { const t = el("div","rf-tile");
    if (it.url){ const v = el("video"); v.src = it.url; v.controls = true; v.preload = "metadata"; v.playsInline = true; t.appendChild(v); }
    else { const ph = el("div","rf-ph", it.busy ? "Envoi…" + (it.pct ? " " + it.pct + " %" : "") : it.up && it.upDev !== PD.dev ? "Envoi sur un autre appareil…" : "Envoi interrompu, redépose ce fichier"); if (it.busy) ph.dataset.rfPct = it.id; t.appendChild(ph); }
    const m = el("div","rf-meta"); m.appendChild(clientTag(c)); m.appendChild(el("b", null, it.name.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ")));
    const sub = [it.by ? "déposé par " + it.by : "", it.at ? "le " + fmtD(String(it.at).slice(0, 10)) : ""].filter(Boolean).join(" "); if (sub) m.appendChild(el("div","note", sub));
    t.appendChild(m);
    const a = el("div","rf-act"); const b1 = btn("Envoyer au Dépôt","sm send", () => rfToDepot(c, it)); b1.disabled = !it.url || !writable(); a.appendChild(b1);
    if (it.url){ const dl = el("a","btn sm","Télécharger"); dl.href = it.url; dl.download = it.name; a.appendChild(dl); }
    const b3 = btn("Supprimer","sm", () => rfDelete(c, it, true)); b3.disabled = !writable() || !!it.busy; a.appendChild(b3);
    t.appendChild(a); grid.appendChild(t); });
  root.appendChild(grid);
}
(function(){ const st = document.createElement("style"); st.textContent = ".rf-drop{display:flex;flex-direction:column;align-items:center;gap:4px;margin:6px 0 18px;cursor:pointer}.rf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}.rf-tile{display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--line-2);border-radius:14px;background:var(--card);min-width:0}"
  + ".rf-tile video,.rf-ph{width:100%;aspect-ratio:9/16;border-radius:10px;background:#000;object-fit:cover}.rf-ph{display:flex;align-items:center;justify-content:center;text-align:center;padding:10px;font-size:13px;color:var(--muted,#9a9a94)}.rf-meta{display:flex;flex-direction:column;gap:4px;min-width:0}.rf-meta b{font-size:14px;overflow-wrap:anywhere}.rf-act{display:flex;flex-wrap:wrap;gap:6px}"; document.head.appendChild(st); })();

function vDepot(root){
  const mk = monthKey(); loadPubs(mk); const R = (S.pubs || {})[mk];
  // Clients proposés : toutes les marques Metricool (lues par le serveur), sinon le plan de publication
  if (!S.pdCl && !S.pdClLoad){ S.pdClLoad = true; GC.api("GET","/api/g-prod/clients").then(r => { S.pdCl = (r.clients || []).map(c => c.name); S.pdNets = {}; (r.clients || []).forEach(c => { S.pdNets[c.name] = c.nets || []; }); render(); }).catch(() => {}).then(() => { S.pdClLoad = false; }); }
  const clients = S.pdCl && S.pdCl.length ? S.pdCl : R && (R.rows || R.plan) ? ["Agence Gacolet","Gabriel"].concat((R.rows || R.plan).filter(r => r.blogId).map(r => r.client)) : [];
  // Liste des clients relue au clic (elle arrive de Metricool après le premier affichage) ; une production ouverte seule n'a besoin que de son client
  const launch = (c, id) => { const R2 = (S.pubs || {})[mk], cl = S.pdCl && S.pdCl.length ? S.pdCl : R2 && (R2.rows || R2.plan) ? ["Agence Gacolet","Gabriel"].concat((R2.rows || R2.plan).filter(r => r.blogId).map(r => r.client)) : clients;
    prodDrop(cl.length ? cl : c ? [c] : cl, null, { client: c, only: id || "" }); };
  root.appendChild(head("Dépôt", "Dépose les vidéos et visuels d’un client. Claude propose la date et trois descriptions, tu peux fermer la fenêtre.", [addBtn("Déposer des fichiers", () => launch(esC()))]));
  const all = []; Object.keys(PD.all).filter(c => !esC() || c === esC()).forEach(c => PD.all[c].forEach(it => all.push([c, it])));
  if (!all.length){ root.appendChild(el("p","empty", PD.loaded ? "Rien en cours. Clique sur « Déposer des fichiers » pour commencer." : "Lecture des dépôts en cours…")); return; }
  const st = pdState;
  const order = it => it.busy || it.wait ? 1 : it.props ? 0 : 2;
  all.sort((a, b) => order(a[1]) - order(b[1]) || a[0].localeCompare(b[0], "fr"));
  const n = k => all.filter(([, it]) => k(it)).length;
  root.appendChild(el("p","note dp-sum", [plural(all.length, "fichier") + " en cours", n(it => it.props) ? plural(n(it => it.props), "prêt", "prêts") + " à relire" : "", n(it => it.busy || it.wait) ? n(it => it.busy || it.wait) + " chez Claude" : ""].filter(Boolean).join(" · ")));
  const g = el("div","dp-grid");
  all.forEach(([c, it]) => { const t = el("div","dp-tile"); t.tabIndex = 0; t.setAttribute("role","button"); t.onkeydown = e => { if (e.key === "Enter" && e.target === t) launch(c, it.id); }; t.title = "Ouvrir cette production";
    const th = el("div","dp-th"); if (it.url){ const v = it.kind === "video" ? el("video") : el("img"); v.src = it.url + (it.kind === "video" ? "#t=1" : ""); if (it.kind === "video"){ v.muted = true; v.preload = "metadata"; } th.appendChild(v); }
    const [lab, cls] = st(it); th.appendChild(el("span","dp-st " + cls, lab)); t.appendChild(th);
    const b = el("div","dp-b"); b.append(clientTag(c), el("div","dp-n", it.name.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ")), el("div","note", it.date ? fmtD(it.date) + (it.time ? " à " + it.time : "") : "date à choisir"));
    const del = btn("Supprimer","sm rmb dp-del", async e => { e.stopPropagation(); del.disabled = true; try { if (await pdDelete(c, it)) render(); else del.disabled = false; } catch(x){ toast(x.message); del.disabled = false; } }); b.appendChild(del); t.appendChild(b);
    t.onclick = () => launch(c, it.id); g.appendChild(t); });
  root.appendChild(g);
}
function vPublications(root){
  const mk = S.ui.pubM || monthKey(), R = (S.pubs || {})[mk]; loadPubs(mk);
  const mnav = [btn("‹","icon", () => { S.ui.pubM = addMonths(mk + "-01", -1).slice(0, 7); render(); }), btn("Ce mois","", () => { S.ui.pubM = ""; render(); }), btn("›","icon", () => { S.ui.pubM = addMonths(mk + "-01", 1).slice(0, 7); render(); }), btn("Actualiser","", () => { loadPubs(mk, true); toast("Lecture de Metricool…"); })];
  const rows = R ? (R.rows || R.plan || []) : [], tot = k => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const plan = r => (Number(r.stat) || 0) + (Number(r.video) || 0), done = r => (r.statDone || 0) + (r.vidDone || 0), sched = r => (r.statSched || 0) + (r.vidSched || 0), totP = rows.reduce((a, r) => a + plan(r), 0);
  root.appendChild(head(["Publications", monthLabel(mk)], "Le bilan du mois lu sur Metricool. Pour déposer des vidéos et visuels à publier : onglet Dépôt.", [addBtn("Aller au Dépôt", () => go("depot"))]));
  // 2. Bilan du mois
  { const h = el("div","pb-bh"); h.appendChild(el("h2","fin-h","Bilan du mois")); const tl = el("div","pb-nav"); mnav.forEach(b => tl.appendChild(b)); h.appendChild(tl); root.appendChild(h);
    root.appendChild(el("p","note", totP + " posts prévus au mois, face à ce qui est réellement posté sur Metricool (un post compté une fois, sur Instagram, ou Facebook à défaut ; stories exclues). Clique sur un client pour le détail.")); }
  if (!R){ root.appendChild(el("p","empty","Lecture de Metricool…")); return; }
  if (!R.ok) root.appendChild(el("p","status", R.reason === "no-token" ? "Metricool n’est pas encore relié au serveur : il manque la clé API Metricool (METRICOOL_USER_TOKEN) dans les variables d’environnement Infomaniak. Le prévu s’affiche, les compteurs se rempliront dès que la clé sera ajoutée." : "Metricool ne répond pas pour l’instant."));
  const t = today(), past = mk < monthKey(), cur = mk === monthKey();
  // Le chiffre principal est ce qui est réellement posté ; les programmées sont indiquées en dessous
  const cell = (done, sched, plan) => { const c = el("div"); if (!plan && !done && !sched){ c.textContent = "—"; return c; }
    const b = el("b", null, (R.ok ? done : "—") + " / " + plan); b.style.color = !R.ok ? "" : done >= plan ? "var(--ok, #9BD85C)" : ""; c.appendChild(b);
    if (R.ok && sched) c.appendChild(el("div","note", "+ " + sched + " programmée" + (sched > 1 ? "s" : ""))); return c; };
  const {w, tb} = table(["Client","Posts publiés","Reste à poster","Prochaine"]);
  rows.forEach(r => { const tr = el("tr","row"); tr.style.cursor = "pointer"; tr.title = "Voir le récap du mois"; tr.onclick = () => pubRecap(r, mk, R.ok); td(tr, clientTag(r.client),"nw");
    td(tr, cell(done(r), sched(r), plan(r)),"nw");
    const left = Math.max(0, plan(r) - done(r)), unplanned = Math.max(0, plan(r) - done(r) - sched(r));
    const lc = el("div"); if (!R.ok) lc.textContent = "—"; else if (!left) lc.appendChild(el("span","pill ok","Complet")); else { lc.appendChild(el("span","pill " + (unplanned ? "l3" : "l1"), left + " à poster")); if (unplanned) lc.appendChild(el("div","note", unplanned + " pas encore programmée" + (unplanned > 1 ? "s" : ""))); }
    td(tr, lc,"nw");
    td(tr, r.err ? el("span","note", r.err) : r.next ? fmtD(r.next) : "","nw"); tb.appendChild(tr); });
  const band2 = el("tr","band"); const c = el("td"); c.colSpan = 4; c.textContent = "TOTAL : " + totP + " POSTS PRÉVUS" + (R.ok ? ", " + (tot("statDone") + tot("vidDone")) + " PUBLIÉS, " + (tot("statSched") + tot("vidSched")) + " PROGRAMMÉS" : ""); band2.appendChild(c); tb.appendChild(band2);
  root.appendChild(w);
  if (R.ok) root.appendChild(el("p","note", "Lu dans Metricool à " + hhmm(new Date(R.at)) + ". Se met à jour chaque minute tant que la page est ouverte, ou avec Actualiser. Les compteurs repartent de zéro chaque 1er du mois."));
  if (cur && R.ok){ clearTimeout(window.__pubT); window.__pubT = setTimeout(() => { if (S.view === "publications") { loadPubs(mk, true); } }, 60000); }
}

/* ---------- Calendrier clients (Clara) ---------- */
function vClients(root){
  const tab = S.ui.ccTab || "client";
  root.appendChild(head("Calendrier clients", "Événements, fêtes et demandes des clients. À préparer 3 semaines avant (6 pour la Paillotte).",
    [segm([["client","Par client"],["soon","À préparer"],["dates","Dates clés"],["recap","Récap"]], tab, v => { S.ui.ccTab = v; remember(); render(); })]));
  const cal = clientsAll().filter(c => c.calendar);
  if (tab === "dates"){
    const tools = el("div","filters"); tools.appendChild(addBtn("Ajouter une date clé", () => editKeydate({}))); root.appendChild(tools);
    const {w, tb} = table(["Date","Événement","Pour qui","Préparer avant le"]);
    let cur = "";
    S.d.keydates.slice().sort((a,b) => a.date.localeCompare(b.date)).forEach(k => {
      const m = k.date.slice(0,7); if (m !== cur){ cur = m; const d = parseISO(k.date); band(tb, (MONTHS[d.getMonth()]+" "+d.getFullYear()).toUpperCase(), null, 4); }
      const pb = addDays(k.date,-21); const tr = el("tr","row"+(k.date < today() ? " done" : "")); tr.onclick = () => openKeydate(k);
      td(tr, fmtD(k.date)+(k.end ? " → "+fmtD(k.end) : ""),"nw"); td(tr, k.label,"ttl w"); td(tr, el("div","note",k.forWhom || (k.clients||[]).join(", "))); td(tr, fmtD(pb),"nw"); tb.appendChild(tr); });
    root.appendChild(w); return;
  }
  if (tab === "recap"){
    const {w, tb} = table(["Client","Publications / mois","Dont réels","LinkedIn / mois","Tournages / mois","Réseaux","À confirmer"]);
    const sum = [0,0,0,0];
    cal.forEach(c => { const r = c.recap || {}; const tr = el("tr","row"); tr.onclick = () => { S.ui.ccClient = c.name; S.ui.ccTab = "client"; remember(); render(); };
      td(tr, clientTag(c.name),"nw"); [r.pubs, r.reels, r.linkedin, r.shoots].forEach((v,i) => { sum[i] += Number(v)||0; td(tr, v || "—","nw"); }); td(tr, r.networks); td(tr, el("div","note",r.confirm)); tb.appendChild(tr); });
    const tr = el("tr","band"); const c = el("td"); c.colSpan = 7; c.textContent = "TOTAL PAR MOIS : "+sum[0]+" PUBLICATIONS, DONT "+sum[1]+" RÉELS, "+sum[2]+" LINKEDIN, "+sum[3]+" TOURNAGES"; tr.appendChild(c); tb.appendChild(tr);
    root.appendChild(w); return;
  }
  if (tab === "soon"){
    const rows = S.d.cevents.filter(e => !e.done && e.date >= today() && prepBy(e) <= addDays(today(), 28)).sort((a,b) => prepBy(a).localeCompare(prepBy(b)));
    const {w, tb} = table(["Fait","Préparer avant le","Client","Date","Quoi","À faire"]);
    rows.forEach(e => { const pb = prepBy(e); const late = pb < today(); const tr = el("tr","row"+(late ? " r3" : "")); tr.onclick = () => openCevent(e);
      td(tr, checkbox(e.done, v => patch("cevents", e.id, {done:v}))); td(tr, fmtD(pb),"nw"); td(tr, clientTag(e.client),"nw"); td(tr, fmtD(e.date),"nw");
      const q = el("span","ttl", e.subject); const cell = td(tr, q,"w"); if (e.piste) cell.appendChild(el("span","pill",  "Piste")); td(tr, el("div","note",e.todo)); tb.appendChild(tr); });
    root.appendChild(el("p","status","Temps forts à préparer dans les 4 prochaines semaines, tous clients. En rouge : la date de préparation est passée."));
    root.appendChild(rows.length ? w : el("p","empty","Rien à préparer dans les 4 semaines."));
    return;
  }
  if (!S.ui.ccClient || !cal.find(c => c.name === S.ui.ccClient)) S.ui.ccClient = (cal[0] || {}).name || "";
  const split = el("div","split");
  const L = el("div","clist");
  cal.forEach(c => { const b = el("button"); const d = el("span","dot"); d.style.setProperty("--c", c.color || colorOf(c.name)); b.append(d, el("span",null,c.name));
    const n = S.d.cevents.filter(e => e.client === c.name && !e.done && e.date >= today() && prepBy(e) < today()).length; if (n) b.appendChild(el("span","pill l3",String(n)));
    b.setAttribute("aria-pressed", String(c.name === S.ui.ccClient)); b.onclick = () => { S.ui.ccClient = c.name; remember(); render(); }; L.appendChild(b); });
  split.appendChild(L);
  const R = el("div"); const c = cal.find(x => x.name === S.ui.ccClient);
  if (c){
    const t = el("h2","ctitle"); const d = el("span","dot"); d.style.cssText = "width:16px;height:16px"; d.style.setProperty("--c", c.color || colorOf(c.name)); t.append(d, document.createTextNode(c.title || c.name));
    R.appendChild(t);
    const tools = el("div","filters"); tools.appendChild(addBtn("Ajouter un temps fort", () => editCevent({client:c.name}))); tools.appendChild(el("span","muted","Préparer "+(c.leadWeeks||3)+" semaines avant la date. Les pistes sont des idées à valider avec le client.")); R.appendChild(tools);
    const rows = S.d.cevents.filter(e => e.client === c.name).sort((a,b) => a.date.localeCompare(b.date));
    const {w, tb} = table(["Date","Quoi","À faire","Préparer avant le","Fait"]);
    let cur = "";
    rows.forEach(e => { const m = (e.date||"").slice(0,7); if (m !== cur){ cur = m; const dd = parseISO(e.date); band(tb, (MONTHS[dd.getMonth()]+" "+dd.getFullYear()).toUpperCase(), null, 5); }
      const pb = prepBy(e); const late = !e.done && pb && pb < today() && e.date >= today();
      const tr = el("tr","row"+(e.done ? " done" : "")+(late ? " r3" : "")+(e.date < today() && !e.done ? " done" : "")); tr.onclick = () => openCevent(e);
      td(tr, fmtD(e.date),"nw"); const q = td(tr, el("span","ttl",e.subject),"w"); if (e.piste){ q.appendChild(document.createTextNode(" ")); q.appendChild(el("span","pill","Piste")); }
      td(tr, el("div","note",e.todo)); td(tr, fmtD(pb),"nw"); td(tr, checkbox(e.done, v => patch("cevents", e.id, {done:v}))); tb.appendChild(tr); });
    R.appendChild(rows.length ? w : el("p","empty","Aucun temps fort pour ce client. Ajoute le premier avec le bouton ci-dessus."));
  }
  split.appendChild(R); root.appendChild(split);
}

/* ---------- Éditorial agence ---------- */
function vEditorial(root){
  const months = Array.from(new Set(S.d.posts.map(p => p.date.slice(0,7)))).sort();
  if (!S.ui.edMonth || !months.includes(S.ui.edMonth)) S.ui.edMonth = months.find(m => m >= today().slice(0,7)) || months[0] || today().slice(0,7);
  const m = S.ui.edMonth, d0 = parseISO(m+"-01");
  const rows = S.d.posts.filter(p => p.date.slice(0,7) === m).sort((a,b) => a.date.localeCompare(b.date));
  root.appendChild(head([MONTHS[d0.getMonth()], String(d0.getFullYear())], "Compte Instagram de l’agence, 7 publications par semaine et des stories tous les jours",
    [segm(months.map(x => { const d = parseISO(x+"-01"); return [x, MONTHS[d.getMonth()].replace(/^./, c => c.toUpperCase())]; }), m, v => { S.ui.edMonth = v; remember(); render(); }), addBtn("Ajouter", () => editPost({date:m+"-01"}))]));
  const st = el("div","stats"); const late = rows.filter(postLate).length;
  [[rows.filter(p => p.type === "Réel").length,"réels"],[rows.filter(p => p.type === "Carrousel").length,"carrousels"],[rows.filter(p => p.type === "Vidéo publicitaire").length,"vidéos publicitaires"],[rows.filter(p => p.status === "Publié").length+" / "+rows.length,"publiés"]].forEach(([n,l]) => { const s = el("div","stat"); s.append(el("b",null,String(n)), el("span",null,l)); st.appendChild(s); });
  root.appendChild(st);
  if (late) root.appendChild(el("p","status", plural(late,"montage")+" en retard : date de remise passée, ni Monté, ni Relu, ni Programmé, ni Publié."));
  const {w, tb} = table(["Date","Type","~Format","~Client","~Story du jour","~Qui","À remettre le","Statut","~Film en ligne","~Notes"]);
  rows.forEach(p => { const tr = el("tr","row"+(p.status === "Publié" ? " pub" : postLate(p) ? " r3" : "")); tr.onclick = () => openPost(p);
    td(tr, dow(p.date).slice(0,3)+". "+fmtD(p.date),"nw"); mo(td(tr, p.type,"nw ttl"), [p.client, postWho(p)].filter(Boolean).join(", ")); td(tr, p.format,"nw hm"); td(tr, clientTag(p.client),"nw hm"); td(tr, el("div","note",postStory(p)),"hm w");
    td(tr, postWho(p),"nw hm"); td(tr, postDue(p) ? fmtD(postDue(p)) : "—","nw");
    const sel = el("select","inl"); POST_STATUS.forEach(x => { const o = el("option",null,x); o.value = x; sel.appendChild(o); }); sel.value = p.status; sel.disabled = !writable(); sel.onclick = e => e.stopPropagation();
    sel.onchange = () => { if (sel.value === "Publié" && p.type === "Réel" && !p.filmOnline){ sel.value = p.status; toast("Un réel n’est publié que si le film complet est en ligne chez le client. Propose le prochain réel prêt du même secteur."); return; } patch("posts", p.id, {status:sel.value}); };
    td(tr, sel); td(tr, checkbox(p.filmOnline, v => patch("posts", p.id, {filmOnline:v}), "Film en ligne chez le client"),"hm"); td(tr, el("div","note",p.notes),"hm w"); tb.appendChild(tr); });
  root.appendChild(rows.length ? w : el("p","empty","Aucune publication prévue ce mois-ci."));
  edExtras(root);
}
function edExtras(root){
  /* À faire */
  const h = el("h2","sec","À faire"); h.appendChild(el("small",null,"validations, programmations, bilans")); root.appendChild(h);
  const tl = el("div","filters"); tl.appendChild(addBtn("Ajouter", () => editEdTodo({}))); root.appendChild(tl);
  const t = table(["Fait","Pour le","Tâche","Qui","Notes"]);
  S.d.edtodo.slice().sort((a,b) => (a.done - b.done) || (a.date||"").localeCompare(b.date||"")).forEach(x => { const n = x.done ? 0 : lateDays(x.date); const tr = el("tr","row"+(x.done ? " done" : "")+(lateClass(n) ? " r"+lateClass(n) : "")); tr.onclick = () => editEdTodo(x);
    td(tr, checkbox(x.done, v => patch("edtodo", x.id, {done:v}))); td(tr, fmtD(x.date),"nw"); td(tr, x.title,"ttl w"); td(tr, x.who,"nw"); td(tr, el("div","note",x.note)); t.tb.appendChild(tr); });
  root.appendChild(t.w);
  /* Semaine type */
  const wt = weekType();
  if (wt){
    const det = el("details","box"); det.appendChild(el("summary",null,"Semaine type et règles"));
    if (wt.intro) det.appendChild(el("p","muted",wt.intro));
    const s = table(["Jour","Publication","Format de montage","Story du jour"]); (wt.days||[]).forEach(x => { const tr = el("tr"); td(tr, x.day,"ttl nw"); td(tr, x.type); td(tr, x.format); td(tr, x.story); s.tb.appendChild(tr); }); det.appendChild(s.w);
    [["Textes des cartons", wt.cartons],["Règles", wt.rules],["Mode d’emploi", wt.instructions]].forEach(([title, arr]) => { if (!arr || !arr.length) return; det.appendChild(el("h2","sec",title)); const dl = el("dl","rules"); arr.forEach(r => dl.append(el("dt",null,r.label), el("dd",null,r.text))); det.appendChild(dl); });
    root.appendChild(det);
  }
}

/* ---------- Agenda ---------- */
function agCursor(){ if (!S.ui.agCursor){ const d = parseISO(S.ui.agSel || today()); S.ui.agCursor = new Date(d.getFullYear(), d.getMonth(), 1); } return S.ui.agCursor; }
function evNode(i, compact){
  const b = el("button", i.cls); const c = colorOf(i.client); b.style.setProperty("--c", c); b.style.setProperty("--fg", fgOn(c));
  if (i.time) b.appendChild(el("span","tm", fmtTime(i.time) + (i.end && tmin(i.end) > tmin(i.time) ? " – " + fmtTime(i.end) : "")));
  if (i.gl) b.appendChild(el("span","gl", i.gl));
  const who = i.client ? (compact ? shortName(i.client)+" " : "") : "";
  b.appendChild(el("span","tx", compact ? who + i.label : (i.client || i.label)));
  if (!compact && i.client) b.appendChild(el("span","tx", i.label));
  b.title = [i.client, i.label, i.meta, i.who.join(", ")].filter(Boolean).join("\n");
  b.onclick = e => { e.stopPropagation(); openItem(i); };
  // Glisser-déposer sur un autre jour (comme Google Agenda) : événements, tâches, temps forts, posts de l'agence
  if (AG_MOVE.includes(i.k) && i.ref && i.ref.id && writable()){ b.draggable = true;
    b.ondragstart = e => { AGDRAG = i; AGOFF = b.classList.contains("wk-ev") ? Math.max(0, Math.min(b.offsetHeight, e.clientY - b.getBoundingClientRect().top)) || 0 : 0; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", i.ref.id); } catch(x){} b.classList.add("dragging"); document.body.classList.add("ag-dragging"); };
    b.ondragend = () => { AGDRAG = null; b.classList.remove("dragging"); document.body.classList.remove("ag-dragging"); document.querySelectorAll(".drop-on").forEach(x => x.classList.remove("drop-on")); }; }
  return b;
}
const AG_MOVE = ["events","tasks","cevents","posts","fiche"]; let AGDRAG = null, AGOFF = 0;
const WK_H0 = 7, WK_H1 = 22, WK_PX = 52;   // grille des heures : 7 h à 22 h, 52 px par heure
const wkMin = (col, y, off) => { const r = col.getBoundingClientRect(); return Math.max(WK_H0 * 60, Math.min(WK_H1 * 60 - 15, WK_H0 * 60 + Math.round(((y - r.top - (off || 0)) / WK_PX * 60) / 15) * 15)); };
function wkTimeAt(col, y, off){ return tstr(wkMin(col, y, off)); }
// Déplacement d'un élément vers un jour (et une heure) : un événement sur plusieurs jours ou répété garde sa forme, toute la série bouge
function agMove(it, k, time){
  const r = it.ref, base = it.occ || it.date, delta = Math.round((parseISO(k) - parseISO(base)) / 864e5), body = {};
  if (delta){ body.date = addDays(r.date, delta); if (it.k === "events" && isISO(r.endDate)) body.endDate = addDays(r.endDate, delta); }
  if (time && (it.k === "events" || it.k === "posts") && time !== r.time){ body.time = time; if (it.k === "events" && r.end) body.end = tstr(Math.min(23 * 60 + 45, tmin(time) + evDur(r))); }
  if (!Object.keys(body).length) return;
  Object.assign(r, body); render(); const rec = it.k === "events" && r.repeat && r.repeat !== "none";
  patch(it.k === "fiche" ? "idees" : it.k, r.id, body).then(() => toast((rec ? "Toute la série déplacée" : "Déplacé") + " au " + fmtDL(k) + (body.time ? " à " + body.time.replace(":", " h ") : "") + ".")).catch(() => render());
}
function agDropTimed(col, k){
  let ghost = null;
  col.addEventListener("dragover", e => { if (!AGDRAG) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; const m = wkMin(col, e.clientY, AGOFF), d = AGDRAG.k === "events" ? evDur(AGDRAG.ref) : 60;
    if (!ghost){ ghost = el("div","wk-ghost"); col.appendChild(ghost); } ghost.style.top = ((m - WK_H0 * 60) / 60 * WK_PX) + "px"; ghost.style.height = (d / 60 * WK_PX - 3) + "px"; ghost.textContent = fmtTime(tstr(m)); });
  col.addEventListener("dragleave", e => { if (!col.contains(e.relatedTarget) && ghost){ ghost.remove(); ghost = null; } });
  col.addEventListener("drop", e => { if (!AGDRAG) return; e.preventDefault(); e.stopPropagation(); if (ghost){ ghost.remove(); ghost = null; }
    const it = AGDRAG; AGDRAG = null; agMove(it, k, wkTimeAt(col, e.clientY, AGOFF)); });
}
// Une case jour (mois) ou la rangée « Journée » accepte un élément glissé : il prend cette date, l'heure ne change pas
function agDropTarget(node, k){
  node.addEventListener("dragover", e => { if (!AGDRAG) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; node.classList.add("drop-on"); });
  node.addEventListener("dragleave", e => { if (!node.contains(e.relatedTarget)) node.classList.remove("drop-on"); });
  node.addEventListener("drop", e => { if (!AGDRAG) return; e.preventDefault(); e.stopPropagation(); node.classList.remove("drop-on"); const it = AGDRAG; AGDRAG = null; agMove(it, k, null); });
}
// Grille des heures pour la semaine (7 jours) ou un jour : durée, étirer pour changer la fin, tirer sur un créneau vide pour créer
function agTimeGrid(root, days, map, t0){
  const sx = el("div","tw wk2" + (days.length === 1 ? " wk-day" : "")); sx.style.borderTop = "0";
  /* Téléphone (30/11/2026, façon Google Agenda) : les 7 jours tiennent dans l'écran, le doigt fait défiler, un appui sur un créneau crée l'événement */
  const narrow = matchMedia("(max-width:640px)").matches;
  const cols = narrow ? "30px repeat(" + days.length + ",minmax(0,1fr))" : "52px repeat(" + days.length + ",minmax(" + (days.length === 1 ? 0 : 110) + "px,1fr))";
  if (narrow) sx.classList.add("wk-narrow");
  const head = el("div","wk-row wk-head"), ad = el("div","wk-row wk-ad"), body = el("div","wk-body"), grid = el("div","wk-row wk-grid"); [head, ad, grid].forEach(r => { r.style.gridTemplateColumns = cols; });
  head.appendChild(el("div","wk-gut")); ad.appendChild(el("div","wk-gut wk-adl","Journée"));
  const gut = el("div","wk-gut wk-hours"); for (let h = WK_H0; h < WK_H1; h++) gut.appendChild(el("div","wk-h", h + " h")); grid.appendChild(gut);
  days.forEach(k => { const d = parseISO(k);
    const h = el("div","whead" + (k === t0 ? " today" : "")); h.append(el("b",null,String(d.getDate())), el("span",null,narrow && days.length > 1 ? DAYS[(d.getDay()+6)%7].slice(0,3) : DAYS[(d.getDay()+6)%7])); h.style.cursor = "pointer"; h.onclick = () => { S.ui.agSel = k; S.ui.agView = "day"; remember(); render(); }; head.appendChild(h);
    const a = el("div","wk-adc"); a.onclick = e => { if (e.target === a) newOnDay(k); }; agDropTarget(a, k); ad.appendChild(a);
    const col = el("div","wk-col" + (k === t0 ? " today" : "")); col.style.height = ((WK_H1 - WK_H0) * WK_PX) + "px";
    const its = map[k] || [], timed = its.filter(it => !it.multi && tmin(it.time) != null);
    { const allDay = its.filter(it => !timed.includes(it)), cap = narrow && days.length > 1 ? 2 : Infinity;
      allDay.slice(0, cap).forEach(it => a.appendChild(evNode(it, true)));
      if (allDay.length > cap){ const more = el("button","wk-more","+" + (allDay.length - cap)); more.type = "button"; more.title = "Voir toute la journée"; more.onclick = e => { e.stopPropagation(); S.ui.agSel = k; S.ui.agView = "day"; remember(); render(); }; a.appendChild(more); } }
    // Événements qui se chevauchent : côte à côte, comme Google Agenda
    const evs = timed.map(it => { const st = tmin(it.time); return { it, s: st, e: st + Math.max(30, it.k === "events" ? evDur(it.ref) : 60) }; }).sort((x, y) => x.s - y.s || y.e - x.e);
    let cl = [], lanes = [], clEnd = -1; const flush = () => { cl.forEach(x => { x.n = lanes.length; }); cl = []; lanes = []; clEnd = -1; };
    evs.forEach(x => { if (cl.length && x.s >= clEnd) flush(); let l = lanes.findIndex(end => end <= x.s); if (l < 0){ l = lanes.length; lanes.push(x.e); } else lanes[l] = x.e; x.l = l; cl.push(x); clEnd = Math.max(clEnd, x.e); }); flush();
    evs.forEach(x => { const top = Math.max(0, x.s - WK_H0 * 60), node = evNode(x.it, false); node.classList.add("wk-ev");
      node.style.top = (top / 60 * WK_PX) + "px"; node.style.height = Math.max(20, (x.e - Math.max(x.s, WK_H0 * 60)) / 60 * WK_PX - 3) + "px";
      node.style.left = "calc(" + (x.l * 100 / x.n) + "% + 2px)"; node.style.width = "calc(" + (100 / x.n) + "% - 4px)";
      // Poignée en bas : étirer pour changer l'heure de fin
      if (x.it.k === "events" && writable()){ const rs = el("div","wk-rs"); rs.title = "Étirer pour changer l’heure de fin"; node.appendChild(rs);
        rs.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); node.draggable = false; rs.setPointerCapture(e.pointerId); const y0 = e.clientY, d0 = x.e - x.s; let end = x.e;
          const tm = node.querySelector(".tm");
          rs.onpointermove = ev => { end = Math.max(x.s + 15, Math.min(WK_H1 * 60, x.s + Math.round((d0 + (ev.clientY - y0) / WK_PX * 60) / 15) * 15)); node.style.height = ((end - Math.max(x.s, WK_H0 * 60)) / 60 * WK_PX - 3) + "px"; if (tm) tm.textContent = fmtTime(x.it.time) + " – " + fmtTime(tstr(end)); };
          rs.onpointerup = () => { rs.onpointermove = rs.onpointerup = null; node.draggable = true; if (end === x.e) return; x.it.ref.end = tstr(end); patch("events", x.it.ref.id, { end: tstr(end) }).then(() => toast("Fin à " + fmtTime(tstr(end)) + ".")).catch(() => render()); }; };
        rs.onclick = e => e.stopPropagation(); }
      col.appendChild(node); });
    if (k === t0){ const now = new Date(), nm = now.getHours() * 60 + now.getMinutes() - WK_H0 * 60; if (nm >= 0 && nm <= (WK_H1 - WK_H0) * 60){ const ln = el("div","wk-now"); ln.style.top = (nm / 60 * WK_PX) + "px"; col.appendChild(ln); } }
    // Tirer sur un créneau vide : nouvel événement de cette durée (un simple clic : une heure)
    col.addEventListener("pointerdown", e => { col._pt = e.pointerType; }, true);
    // Au doigt : pas de tracé (le doigt fait défiler la grille) ; un simple appui crée un événement d'une heure sur la demi-heure touchée
    col.onclick = e => { if (col._pt !== "touch" || e.target !== col || !writable()) return; const m = Math.floor(wkMin(col, e.clientY, 0) / 30) * 30; newOnDay(k, tstr(m), tstr(Math.min(m + 60, 23 * 60 + 45))); };
    col.onpointerdown = e => { if (e.pointerType === "touch" || e.target !== col || e.button !== 0 || !writable()) return; e.preventDefault(); col.setPointerCapture(e.pointerId);
      const a0 = Math.floor((wkMin(col, e.clientY, 0) - 0) / 15) * 15; let b0 = a0; const g = el("div","wk-ghost wk-new"); col.appendChild(g);
      const show = () => { const lo = Math.min(a0, b0), hi = Math.max(a0, b0) + (b0 === a0 ? 60 : 15); g.style.top = ((lo - WK_H0 * 60) / 60 * WK_PX) + "px"; g.style.height = ((hi - lo) / 60 * WK_PX - 3) + "px"; g.textContent = fmtTime(tstr(lo)) + " – " + fmtTime(tstr(hi)); };
      show(); col.onpointermove = ev => { b0 = wkMin(col, ev.clientY, 0); show(); };
      col.onpointerup = () => { col.onpointermove = col.onpointerup = null; g.remove(); const lo = Math.min(a0, b0), hi = Math.max(a0, b0) + (b0 === a0 ? 60 : 15); newOnDay(k, tstr(lo), tstr(Math.min(hi, 23 * 60 + 45))); }; };
    agDropTimed(col, k); grid.appendChild(col); });
  body.appendChild(grid); sx.append(head, ad, body); root.appendChild(sx);
  requestAnimationFrame(() => { body.scrollTop = (8 - WK_H0) * WK_PX; });
}
function lrow(i){
  const r = el("button","lrow"+(i.k === "events" ? " s-"+(i.ref.status||"Prévu") : "")); r.style.setProperty("--c", i.client ? colorOf(i.client) : "var(--muted)");
  r.appendChild(el("span","lm", i.time ? fmtTime(i.time) : i.k === "events" ? "Journée" : ({tasks:"Tâche",relances:"Relance",cevents:"Client",keydates:"Date clé",posts:"Agence",edtodo:"Agence"}[i.k])));
  r.appendChild(el("span","sw"+(i.k === "events" && i.ref.type === "Tournage" ? " fill" : "")));
  const mid = el("span"); mid.append(el("div","lt", (i.client ? i.client+" : " : "")+i.label), el("div","lm", [i.meta, i.who.join(", ")].filter(Boolean).join(", ")));
  r.appendChild(mid); r.appendChild(el("span","pill tag", i.tag || ""));
  r.onclick = () => openItem(i); return r;
}
function newOnDay(k, time, end){ if (!writable()) return; editEvent({date:k, time: time || "", end: end || "", repeat:"none", reminder:"30", client:esC()||S.ui.agClient||"", type: S.ui.agTypes.length === 1 ? S.ui.agTypes[0] : "Tournage", who: S.ui.agWho ? [S.ui.agWho] : [], status:"Prévu"}); }
/* Calendrier éditorial d'un client en PDF : une page A4 paysage par mois, aux couleurs de l'agence (impression du navigateur > Enregistrer en PDF) */
function edPdf(y, m){
  const client = S.ui.agClient && S.ui.agClient !== AGENCE ? S.ui.agClient : "";
  if (!client){ openForm({ key:"edp", title:"Calendrier éditorial en PDF", intro:"Choisis le client.", values:{ c: "" }, fields:[{k:"c",label:"Client",type:"select",options:[["","À choisir"]].concat(clientNames().filter(n => n !== AGENCE).map(n => [n, n])),req:"Choisis le client."}], okLabel:"Créer le PDF",
    onSave: o => { setTimeout(() => edPdfDo(o.c, y, m), 50); return Promise.resolve(); }, done:"Préparation du PDF…" }); return; }
  edPdfDo(client, y, m);
}
function edPdfDo(client, y, m){
  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]);
  const mk = y + "-" + String(m + 1).padStart(2, "0");
  const items = S.d.events.filter(e => e.type === "Éditorial" && e.client === client && (e.date || "").slice(0, 7) === mk && e.status !== "Annulé")
    .concat((S.d.idees || []).filter(f => f.client === client && isISO(f.date) && f.date.slice(0, 7) === mk && fiRank(fiStatut(f)) >= fiRank("Datée")).map(f => ({ date: f.date, time: "", title: ideaLabel(f) })))
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const first = new Date(y, m, 1), start = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  let cells = ""; for (let i = 0; i < start; i++) cells += '<div class="c out"></div>';
  for (let d = 1; d <= days; d++){ const iso = mk + "-" + String(d).padStart(2, "0"), its = items.filter(e => e.date === iso);
    cells += '<div class="c"><b>' + d + '</b>' + its.map(e => '<div class="p"><span>' + (e.time ? esc(e.time.slice(0, 5).replace(":", " h ")) + " · " : "") + '</span>' + esc(e.title || "Publication") + '</div>').join("") + '</div>'; }
  const n = items.length, html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Calendrier éditorial ' + esc(client) + ' ' + esc(MONTHS[m]) + ' ' + y + '</title><style>'
    + '@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{margin:0;font:12px/1.35 -apple-system,"Helvetica Neue",Arial,sans-serif;color:#1D1D1B;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + 'header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #C6FF33;padding-bottom:8px;margin-bottom:10px}h1{margin:0;font:italic 800 26px/1 "Helvetica Neue",Arial,sans-serif;text-transform:uppercase;letter-spacing:.5px}'
    + 'h1 small{display:block;font-size:13px;font-weight:600;font-style:normal;text-transform:none;color:#6b6b66;margin-top:4px}.ag{font-weight:800;letter-spacing:.2em;font-size:11px}'
    + '.g{display:grid;grid-template-columns:repeat(7,1fr);border-left:1px solid #ddd;border-top:1px solid #ddd}.h{background:#1D1D1B;color:#fff;font-weight:700;text-align:center;padding:5px 0;font-size:11px;border-right:1px solid #1D1D1B}'
    + '.c{min-height:86px;border-right:1px solid #ddd;border-bottom:1px solid #ddd;padding:4px 5px}.c.out{background:#f6f6f4}.c b{display:block;font-size:12px;margin-bottom:3px}'
    + '.p{background:#F2FFD1;border-left:3px solid #9BCB1C;border-radius:3px;padding:3px 5px;margin-bottom:3px;font-size:10.5px}.p span{color:#5a6b1e;font-weight:700}footer{margin-top:8px;font-size:10px;color:#6b6b66;display:flex;justify-content:space-between}'
    + '</style></head><body><header><h1>Calendrier éditorial<small>' + esc(client) + ', ' + esc(MONTHS[m].toLowerCase()) + ' ' + y + ' : ' + n + ' publication' + (n > 1 ? 's' : '') + ' prévue' + (n > 1 ? 's' : '') + '</small></h1><span class="ag">AGENCE GACOLET</span></header>'
    + '<div class="g">' + ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"].map(x => '<div class="h">' + x + '</div>').join("") + cells + '</div>'
    + '<footer><span>Dates et heures prévues, susceptibles d’ajustement après validation des contenus.</span><span>Édité le ' + esc(fmtFR(today())) + '</span></footer></body></html>';
  const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(fr);
  fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
  setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch(e){ toast("Impression impossible : " + e.message); } setTimeout(() => fr.remove(), 60000); }, 300);
  toast(n ? "Choisis « Enregistrer en PDF » dans la fenêtre d’impression." : "Aucune publication éditoriale ce mois-ci pour " + client + " : le PDF sera vide.");
}
function vAgenda(root){
  const cur = agCursor(), y = cur.getFullYear(), m = cur.getMonth(), t0 = today(), v = S.ui.agView;
  let title = [MONTHS[m], String(y)];
  let monday, sunday;
  if (v === "week"){ const base = parseISO(S.ui.agSel); monday = new Date(base); monday.setDate(base.getDate()-((base.getDay()+6)%7)); sunday = new Date(monday); sunday.setDate(monday.getDate()+6);
    title = [monday.getDate()+(monday.getMonth() !== sunday.getMonth() ? " "+MONTHS[monday.getMonth()].slice(0,4)+"." : "")+" au "+sunday.getDate(), MONTHS[sunday.getMonth()]]; }
  if (v === "day"){ const dd0 = parseISO(S.ui.agSel); title = [DAYS[(dd0.getDay()+6)%7] + " " + dd0.getDate(), MONTHS[dd0.getMonth()]]; }
  const step = dir => { if (v === "week" || v === "day"){ S.ui.agSel = addDays(S.ui.agSel, (v === "day" ? 1 : 7)*dir); const s = parseISO(S.ui.agSel); S.ui.agCursor = new Date(s.getFullYear(), s.getMonth(), 1); } else { S.ui.agCursor = new Date(y, m+dir, 1); const s = parseISO(S.ui.agSel); if (s.getMonth() !== S.ui.agCursor.getMonth() || s.getFullYear() !== S.ui.agCursor.getFullYear()) S.ui.agSel = iso(S.ui.agCursor); } render(); };
  const prev = btn("‹","icon", () => step(-1)); prev.setAttribute("aria-label","Période précédente");
  const next = btn("›","icon", () => step(1)); next.setAttribute("aria-label","Période suivante");
  root.appendChild(head(title, esC() ? "Tout ce qui concerne " + esC() + " : rendez-vous, tournages, temps forts, tâches." : "Agenda de l’agence", [prev, btn("Aujourd’hui","", () => { S.ui.agSel = t0; S.ui.agCursor = null; render(); }), next,
    segm([["day","Jour"],["week","Semaine"],["month","Mois"],["list","Liste"]], v, x => { S.ui.agView = x; remember(); render(); }), btn("En tâches","", itemsToTasks), btn("PDF","", () => edPdf(y, m)), btn("Google Agenda","", agIcsBox), addBtn("Ajouter", () => newOnDay(S.ui.agSel))]));
  root.lastChild.classList.add("ag-head");
  AG_KEYS.step = step; AG_KEYS.today = () => { S.ui.agSel = t0; S.ui.agCursor = null; render(); };
  /* Filtres : quatre menus déroulants */
  const f = el("div","filters ag-f");
  const dd = (id, label, opts, val, on) => { const g = el("div","fgroup"); const lb = el("label","flabel",label); lb.htmlFor = id; const s = el("select","pick"); s.id = id;
    opts.forEach(([v,l]) => { const o = el("option",null,l); o.value = v; s.appendChild(o); }); s.value = val; s.onchange = () => { on(s.value); remember(); render(); }; g.append(lb, s); f.appendChild(g); };
  if (!esC()) dd("ag-client","Client", [["","Tous les clients"]].concat(clientNames().map(n => [n,n])), S.ui.agClient, x => { S.ui.agClient = x; if (x === AGENCE && !S.ui.agLayers.includes("posts")) S.ui.agLayers = S.ui.agLayers.concat("posts"); });
  dd("ag-who","Qui", [["","Tout le monde"]].concat(PEOPLE.map(p => [p,p])), S.ui.agWho, x => { S.ui.agWho = x; });
  /* Un seul menu « Afficher » : tout, un type d’événement, ou une autre catégorie */
  const allL = LAYERS.map(x => x[0]);
  root.appendChild(f);
  // Afficher : liste à gauche du calendrier, comme « Mes agendas » dans Google Agenda (case de couleur, nombre d'éléments sur la période)
  { const lay = el("div","ag-lay"), side = el("aside","ag-side"), mainC = el("div","ag-main"); lay.append(side, mainC); root.appendChild(lay);
    const from = v === "week" ? iso(monday) : v === "day" ? S.ui.agSel : iso(new Date(y, m, 1)), to = v === "week" ? iso(sunday) : v === "day" ? S.ui.agSel : iso(new Date(y, m + 1, 0));
    const keepL = S.ui.agLayers, keepT = S.ui.agTypes; S.ui.agLayers = allL.slice(); S.ui.agTypes = EV_TYPES.slice();
    const every = agendaItems().filter(i => i.date >= from && i.date <= to); S.ui.agLayers = keepL; S.ui.agTypes = keepT;
    const nOf = key => every.filter(i => EV_TYPES.includes(key) ? i.k === "events" && i.ref && i.ref.type === key : key === "edito" ? i.k === "fiche" : key === "publi" ? i.k === "fiche" && / pub\b/.test(i.cls) : i.k === key).length;
    const isOn = key => EV_TYPES.includes(key) ? S.ui.agLayers.includes("events") && S.ui.agTypes.includes(key) : S.ui.agLayers.includes(key);
    const toggle = key => { if (EV_TYPES.includes(key)){ let ty = S.ui.agLayers.includes("events") ? S.ui.agTypes.slice() : []; ty = ty.includes(key) ? ty.filter(x => x !== key) : ty.concat(key);
        S.ui.agTypes = ty.length ? ty : EV_TYPES.slice(); S.ui.agLayers = ty.length ? [...new Set(S.ui.agLayers.concat("events"))] : S.ui.agLayers.filter(x => x !== "events"); }
      else S.ui.agLayers = S.ui.agLayers.includes(key) ? S.ui.agLayers.filter(x => x !== key) : S.ui.agLayers.concat(key);
      remember(); render(); };
    const only = key => { if (EV_TYPES.includes(key)){ S.ui.agLayers = ["events"]; S.ui.agTypes = [key]; } else { S.ui.agLayers = [key]; S.ui.agTypes = EV_TYPES.slice(); } remember(); render(); };
    const head = el("div","ag-sh"); head.appendChild(el("b",null,"Afficher"));
    const all = S.ui.agLayers.length === allL.length && S.ui.agTypes.length === EV_TYPES.length;
    if (!all){ const r = el("button","ag-reset","Tout"); r.type = "button"; r.onclick = () => { S.ui.agLayers = allL.slice(); S.ui.agTypes = EV_TYPES.slice(); remember(); render(); }; head.appendChild(r); }
    side.appendChild(head);
    const row = (key, label) => { const on = isOn(key), n = nOf(key), b = el("div","ag-it" + (on ? " on" : "") + (n ? "" : " zero")); b.setAttribute("role","checkbox"); b.setAttribute("aria-checked", String(on)); b.tabIndex = 0; b.style.setProperty("--c", AG_CHIP[key]);
      const box = el("span","ag-box"); box.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.6 3.6"/></svg>';
      const o = el("button","ag-only","Seul"); o.type = "button"; o.title = "N’afficher que « " + label + " »"; o.onclick = e => { e.stopPropagation(); only(key); };
      b.append(box, el("span","ag-lb",label), el("span","ag-n", n ? String(n) : ""), o);
      b.onclick = () => toggle(key); b.onkeydown = e => { if (e.key === " " || e.key === "Enter"){ e.preventDefault(); toggle(key); } }; return b; };
    side.appendChild(el("div","ag-grp","Événements")); EV_TYPES.forEach(t => side.appendChild(row(t, t === "Tournage" ? "Tournages" : t)));
    side.appendChild(el("div","ag-grp","Autres")); LAYERS.filter(x => x[0] !== "events").forEach(([k, l]) => side.appendChild(row(k, l)));
    side.appendChild(el("p","ag-per", (v === "week" ? "Nombres de la semaine" : v === "day" ? "Nombres du jour" : "Nombres du mois")));
    root = mainC; }
  const items = agendaItems(); const map = {}; items.forEach(i => (map[i.date] = map[i.date] || []).push(i));
  if (v === "month"){
    const dw = el("div","dow"); ["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].forEach(d => dw.appendChild(el("span",null,d)));
    const g = el("div","cal"); const first = new Date(y, m, 1); const off = (first.getDay()+6)%7; const start = new Date(y, m, 1-off);
    const weeks = Math.ceil((off + new Date(y, m+1, 0).getDate())/7);
    for (let i = 0; i < weeks*7; i++){
      const d = new Date(start); d.setDate(start.getDate()+i); const k = iso(d);
      const cell = el("div","day"); cell.setAttribute("role","button"); cell.tabIndex = 0; cell.setAttribute("aria-label", DAYS[(d.getDay()+6)%7]+" "+d.getDate()+" "+MONTHS[d.getMonth()]);
      if (d.getMonth() !== m) cell.classList.add("out"); else if (i%7 >= 5) cell.classList.add("we");
      if (k === t0) cell.classList.add("today"); if (k === S.ui.agSel) cell.classList.add("sel");
      cell.appendChild(el("span","num", String(d.getDate())));
      const evs = map[k] || [];
      evs.slice(0,5).forEach(i => cell.appendChild(evNode(i, true)));
      if (evs.length > 5){ const more = el("button","more","+ "+(evs.length-5)+" autres"); more.onclick = e => { e.stopPropagation(); S.ui.agSel = k; S.ui.agView = "week"; remember(); render(); }; cell.appendChild(more); }
      const dots = el("div","dots"); evs.forEach(i => { const dt = el("span","dot"); dt.style.setProperty("--c", i.client ? colorOf(i.client) : "var(--muted)"); dots.appendChild(dt); }); cell.appendChild(dots);
      const pick = () => { if (window.matchMedia("(max-width:760px)").matches){ S.ui.agSel = k; render(); } else newOnDay(k); };
      cell.onclick = pick; cell.onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); pick(); } };
      agDropTarget(cell, k); g.appendChild(cell);
    }
    root.append(dw, g);
    const p = el("section","daypanel"); p.setAttribute("aria-live","polite"); p.appendChild(el("h2",null, fmtDL(S.ui.agSel)));
    const evs = map[S.ui.agSel] || []; if (!evs.length) p.appendChild(el("p","empty","Rien de prévu ce jour-là.")); evs.forEach(i => p.appendChild(lrow(i)));
    const a = addBtn("Ajouter ce jour-là", () => newOnDay(S.ui.agSel)); a.style.marginTop = "10px"; p.appendChild(a); root.appendChild(p);
  } else if (v === "week" || v === "day"){
    const days = v === "day" ? [S.ui.agSel] : Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return iso(d); });
    agTimeGrid(root, days, map, t0);
  } else {
    const from = iso(new Date(y, m, 1)), to = iso(new Date(y, m+1, 0));
    const days = Object.keys(map).filter(k => k >= from && k <= to).sort();
    if (!days.length) root.appendChild(el("p","empty","Rien de prévu ce mois-ci avec ces filtres."));
    days.forEach(k => { const d = parseISO(k); const row = el("div","lday"); const dd = el("div","ldate"); dd.append(el("b",null,fmtD(k)), el("span",null,dow(k)));
      const its = el("div","litems"); map[k].forEach(i => its.appendChild(lrow(i))); row.append(dd, its); root.appendChild(row); });
  }
  if (!esC() && S.ui.agClient === AGENCE) agAgence(root, iso(new Date(y, m, 1)).slice(0,7));
}
/* Com de l'agence : ce qui était l'onglet Éditorial agence, affiché quand le filtre Client est sur Agence Gacolet */
function agAgence(root, m){
  const h0 = el("h2","sec","Com de l’agence"); h0.appendChild(el("small",null,"compte Instagram, 7 publications par semaine et des stories tous les jours")); root.appendChild(h0);
  const rows = S.d.posts.filter(p => (p.date||"").slice(0,7) === m);
  const st = el("div","stats"); const late = S.d.posts.filter(postLate).length;
  [[rows.filter(p => p.type === "Réel").length,"réels"],[rows.filter(p => p.type === "Carrousel").length,"carrousels"],[rows.filter(p => p.type === "Vidéo publicitaire").length,"vidéos publicitaires"],[rows.filter(p => p.status === "Publié").length+" / "+rows.length,"publiés"]].forEach(([n,l]) => { const s = el("div","stat"); s.append(el("b",null,String(n)), el("span",null,l)); st.appendChild(s); });
  root.appendChild(st);
  if (late) root.appendChild(el("p","status", plural(late,"montage")+" en retard : date de remise passée, ni Monté, ni Relu, ni Programmé, ni Publié."));
  const tl0 = el("div","filters"); tl0.appendChild(addBtn("Publication", () => editPost({date: S.ui.agSel && S.ui.agSel.slice(0,7) === m ? S.ui.agSel : m+"-01"}))); root.appendChild(tl0);
  edExtras(root);
}

/* ---------- Messagerie ---------- */
const CHANNELS = [["general","Équipe Gacolet"]];   /* nomenclature validée par Matis le 01/12/2026 */
const MSG_ROLE = {Gabriel:["main","shoot"], Clara:["main"], Matis:["shoot"]};
function dmKey(a, b){ return "dm:" + [a, b].sort().join("|"); }
function dmOther(k){ const me = S.me || "Gabriel"; return String(k).slice(3).split("|").find(n => n !== me) || me; }
function dmChannels(){ const me = S.me || "Gabriel"; const set = new Set((S.ui.dmOpen || []).filter(k => k.startsWith("dm:") && k.slice(3).split("|").includes(me))); S.d.messages.forEach(m => { if (String(m.ch).startsWith("dm:") && m.ch.slice(3).split("|").includes(me)) set.add(m.ch); }); return [...set]; }
function cgChannels(){ return (S.cgroups || []).map(g => g.ch); }
/* Conversations privées ouvertes par un client avec moi : « cdm:<id client>|<mon nom> » */
function cdmChannels(){ const me = S.me || "Gabriel"; const set = new Set((S.ui.cdmOpen || []).filter(k => k.endsWith("|" + me))); S.d.messages.forEach(m => { const k = String(m.ch || ""); if (k.startsWith("cdm:") && k.split("|")[1] === me) set.add(k); }); return [...set]; }
function cdmClient(k){ const g = (S.cgroups || []).find(x => x.id === Number(String(k).slice(4).split("|")[0])); return g ? g.name : "Client"; }
function cgOf(k){ return (S.cgroups || []).find(g => g.ch === k); }
/* Membres de l’équipe d’un groupe client : principal = Gabriel et Clara, tournage = Gabriel et Matis, modifiable (bouton Membres) */
function cgTeam(k, mode){ const g = cgOf(String(k).replace(/^tg:/, "")); return g && g.team ? (mode === "shoot" ? g.team.shoot : g.team.main) || [] : []; }
// Groupe supprimé (il revient tout seul si quelqu'un y écrit ensuite)
function cgHidden(k, mode){ const g = cgOf(String(k).replace(/^tg:/, "")); return !!(g && g.hidden && g.hidden[mode === "shoot" ? "shoot" : "main"]); }
// Membre du groupe (principal ou tournage) : seules les personnes cochées le voient, accès complet compris
function cgIn(k, mode){ const g = cgOf(String(k).replace(/^tg:/, "")); if (!g) return false; if (g.in) return !!g.in[mode === "shoot" ? "shoot" : "main"]; return !g.team || cgTeam(k, mode).includes(S.me); }
function cgMembersBox(k, mode){ const g = cgOf(String(k).replace(/^tg:/, "")); if (!g) return;
  // Comme les infos d'un groupe WhatsApp : les membres (retirer), puis « Ajouter des membres » ; chaque changement est enregistré tout de suite
  const team = ((S.team || []).filter(t => !t.disabled).map(t => t.name)).concat(PEOPLE).filter((n, i, a) => n && a.indexOf(n) === i);
  let cur = cgTeam(k, mode).slice();
  const saveM = async names => { try { const r = await GC.api("POST","/api/g-cgroups/members", { id: g.id, mode, names }); g.team = r.team; if (g.in) g.in[mode === "shoot" ? "shoot" : "main"] = (mode === "shoot" ? r.team.shoot : r.team.main).includes(S.me); cur = cgTeam(k, mode).slice(); return true; } catch(e){ toast(e.message); return false; } };
  openModal(m => { m.classList.add("sheet","cgm"); const draw = () => { m.textContent = "";
    const h = el("h3",null,(mode === "shoot" ? "Groupe tournage, " : "Groupe ") + g.name); h.id = "mtitle"; m.appendChild(h);
    m.appendChild(el("p","muted", (g.people || []).length ? "Côté client : " + g.people.join(", ") + ". Ils voient les noms de l’équipe." : "Le client ne s’est pas encore inscrit."));
    m.appendChild(el("div","cgm-lab", plural(cur.length, "membre") + " de l’équipe"));
    const l = el("div","cgm-list"); cur.forEach(n => { const r = el("div","cgm-row"); r.append(avatarEl(n, 34), el("span","cgm-n", n + (n === S.me ? " (toi)" : "")));
      const x = btn("Retirer","sm", async () => { if (cur.length < 2){ toast("Le groupe doit garder au moins une personne de l’équipe."); return; } if (n === S.me && !confirm("Te retirer du groupe ? Tu ne le verras plus.")) return; x.disabled = true; if (await saveM(cur.filter(y => y !== n))){ toast(n + " retiré du groupe."); if (n === S.me){ closeModal(); render(); } else draw(); } else x.disabled = false; });
      r.appendChild(x); l.appendChild(r); }); m.appendChild(l);
    const others = team.filter(n => !cur.includes(n));
    if (others.length){ m.appendChild(el("div","cgm-lab","Ajouter des membres")); const l2 = el("div","cgm-list"); others.forEach(n => { const r = el("button","cgm-row cgm-add"); r.type = "button"; r.append(avatarEl(n, 34), el("span","cgm-n", n), el("span","cgm-plus","+"));
        r.onclick = async () => { r.disabled = true; if (await saveM(cur.concat(n))){ toast(n + " ajouté au groupe."); draw(); } else r.disabled = false; }; l2.appendChild(r); }); m.appendChild(l2); }
    const a = el("div","actions");
    // Supprimer le groupe : ses messages sont effacés et il disparaît de la liste (il revient si le client y écrit)
    if (S.role === "owner"){ const del = btn("Supprimer le groupe","danger left", async () => { if (!confirm("Supprimer le groupe " + (mode === "shoot" ? "tournage " : "") + "« " + g.name + " » ? Tous ses messages sont effacés pour toute l’équipe.")) return;
        del.disabled = true; try { await GC.api("POST","/api/g-cgroups/delete", { id: g.id, mode }); g.hidden = Object.assign({}, g.hidden, { [mode === "shoot" ? "shoot" : "main"]: true }); toast("Groupe supprimé."); S.ui.msgCh = ""; S.ui.msgShoot = ""; S.ui.waConv = false; remember(); closeModal(); render(); } catch(e){ toast(e.message); del.disabled = false; } }); a.appendChild(del); }
    a.appendChild(btn("Fermer","", () => { closeModal(); render(); })); m.appendChild(a); }; draw(); }); }
/* Les conversations d’un client : [type, canal, libellé] */
function cliChans(name, mode, pre){ const n = norm(name), out = [], g = (S.cgroups || []).find(x => norm(x.name) === n);
  if (g && cgIn(g.ch, mode)) out.push(["cli", pre + g.ch, "Avec le client"]);
  if (mode !== "shoot") cdmChannels().filter(k => norm(cdmClient(k)) === n).forEach(k => out.push(["prv", k, "Privé"]));
  return out; }
async function loadCgroups(){ try { const r = await GC.api("GET","/api/g-cgroups"); S.cgroups = r.groups || []; renderSoon(); } catch(e){} }
const cliShown = () => { const acc = new Set((S.cgroups || []).map(g => norm(g.name))); return clientNames().filter(n => n !== AGENCE && (acc.has(norm(n)) || (S.d.messages || []).some(m => m.ch === "c:" + n || m.ch === "tg:c:" + n))); };
function msgChannels(mode){ const pre = mode === "shoot" ? "tg:" : ""; return (mode === "shoot" ? [] : CHANNELS.map(c => c[0])).concat(mode === "shoot" ? [] : dmChannels()).concat(mode === "shoot" ? cgChannels().filter(k => cgIn(k, "shoot") && !cgHidden(k, "shoot")).map(k => "tg:" + k) : cgChannels().filter(k => cgIn(k, "main") && !cgHidden(k, "main")).concat(cdmChannels())); } /* Plus de conversations internes « Entre nous » par client (Matis, 01/12/2026 : inutiles) */
function lastSeenAt(k){ let t = new Date().toISOString(); (S.d.messages || []).forEach(m => { if (m.ch === k && (m.at || "") > t) t = m.at; }); return t; }
function seenKey(k){ return "seen_" + (S.me || "Gabriel") + "_" + k; }
function unreadIn(k){ const me = S.me || "Gabriel", a = S.ui[seenKey(k)] || "", b = ((window.GC_LIVE || {}).mine || {})[k] || "", s = a > b ? a : b; return S.d.messages.filter(m => m.ch === k && m.who !== me && (m.at || "") > s).length; }
function unreadMode(mode){ return msgChannels(mode).reduce((n, k) => n + unreadIn(k), 0); }
function unreadRole(){ return ["main","shoot"].reduce((n, m) => n + unreadMode(m), 0); }
function shootLabel(e){ return fmtD(e.date) + ", " + e.client; }
function chName(k){ if (String(k).startsWith("dm:")) return dmOther(k); if (String(k).startsWith("cdm:")) return cdmClient(k); if (String(k).replace(/^tg:/, "").startsWith("cg:")){ const g = cgOf(String(k).replace(/^tg:/, "")); return g ? g.name : "Groupe client"; } k = k.replace(/^tg:/, ""); const c = CHANNELS.find(x => x[0] === k); return c ? c[1] : k.replace(/^c:/, ""); }
/* ---------- Messages vocaux ---------- */
let REC = null;
const AUDIO_EL = new Map();
function recLabel(){ const t = REC ? Math.floor((Date.now() - REC.start) / 1000) : 0; return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }
async function recStart(ch){
  if (!navigator.mediaDevices || !window.MediaRecorder){ toast("Le micro n’est pas disponible sur cet appareil."); return; }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch(e){ toast("Accès au micro refusé. Autorise-le dans les réglages du navigateur."); return; }
  const type = ["audio/webm;codecs=opus","audio/mp4","audio/webm"].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
  const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const r = { mr, chunks: [], start: Date.now(), ch, stream, cancel: false };
  mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); };
  mr.onstop = async () => {
    clearInterval(r.timer); r.stream.getTracks().forEach(t => t.stop()); REC = null; render();
    const dur = Math.round((Date.now() - r.start) / 1000);
    if (r.cancel || !r.chunks.length || dur < 1) return;
    const mime = (r.mr.mimeType || "audio/webm").split(";")[0];
    const file = new File(r.chunks, "vocal" + (mime.includes("mp4") ? ".m4a" : ".webm"), { type: mime });
    let wave = null; try { wave = await peaksOf(file); } catch(e){}
    try { if (!S.assets) throw new Error("x"); toast("Envoi du vocal…"); const up = await S.assets.upload(file);
      await save("messages", null, Object.assign({ ch: r.ch, text: "", audio: up.url, dur, who: S.me || "Gabriel", at: new Date().toISOString() }, wave ? { wave } : {})); }
    catch(e){ toast("Le vocal n’a pas pu être envoyé."); }
  };
  REC = r; mr.start(1000);
  r.timer = setInterval(() => { const el2 = document.getElementById("rec-time"); if (el2) el2.textContent = recLabel(); if (Date.now() - r.start > 5 * 60000) recStop(false); }, 250);
  render();
}
function recStop(cancel){ if (!REC) return; REC.cancel = !!cancel; try { REC.mr.stop(); } catch(e){} }
const fmtS = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
function wavePeaks(buf, n){ const d = buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / n)), out = [];
  for (let i = 0; i < n; i++){ let s = 0; for (let j = i * step; j < (i + 1) * step && j < d.length; j++) s += d[j] * d[j]; out.push(Math.sqrt(s / step)); }
  const mx = Math.max(...out) || 1; return out.map(v => Math.round(v / mx * 100) / 100); }
async function peaksOf(src){ const ab = src instanceof Blob ? await src.arrayBuffer() : await (await fetch(src)).arrayBuffer();
  const C = window.AudioContext || window.webkitAudioContext; const ctx = new C();
  try { const buf = await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)); return wavePeaks(buf, 40); } finally { try { ctx.close(); } catch(e){} } }
function audioFor(m){
  let w = AUDIO_EL.get(m.id); if (w) return w;
  const N = 40, PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  w = el("div","vw"); const a = document.createElement("audio"); a.preload = "metadata"; a.src = m.audio;
  const play = el("button","vw-play"); play.type = "button"; play.setAttribute("aria-label","Écouter le vocal"); play.innerHTML = PLAY;
  const bars = el("div","vw-bars"); for (let i = 0; i < N; i++) bars.appendChild(el("span"));
  const tm = el("span","vw-time", fmtS(m.dur || 0));
  const total = () => isFinite(a.duration) && a.duration > 0 ? a.duration : (m.dur || 1);
  const setPeaks = pk => [...bars.children].forEach((b, i) => { b.style.height = (4 + Math.round((pk[i] == null ? .1 : pk[i]) * 26)) + "px"; });
  setPeaks(m.wave || Array(N).fill(.15)); if (!m.wave) peaksOf(m.audio).then(setPeaks).catch(() => {});
  let raf; const draw = () => { const k = Math.round(Math.min(1, a.currentTime / total()) * N); [...bars.children].forEach((b, i) => b.classList.toggle("on", i < k));
    tm.textContent = fmtS(a.paused && a.currentTime === 0 ? (m.dur || 0) : a.currentTime); if (!a.paused) raf = requestAnimationFrame(draw); };
  play.onclick = () => { if (a.paused){ document.querySelectorAll(".vw audio").forEach(x => { if (x !== a) x.pause(); }); a.play().catch(() => toast("Lecture impossible sur cet appareil.")); } else a.pause(); };
  a.onplay = () => { play.innerHTML = PAUSE; w.classList.add("playing"); draw(); };
  a.onpause = () => { play.innerHTML = PLAY; w.classList.remove("playing"); cancelAnimationFrame(raf); draw(); };
  a.onended = () => { try { a.currentTime = 0; } catch(e){} draw(); };
  bars.onclick = e => { const r = bars.getBoundingClientRect(); try { a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total(); } catch(_){} draw(); };
  w.append(play, bars, tm, a); AUDIO_EL.set(m.id, w); return w;
}
/* ---------- Avatars ---------- */
const AV_COLORS = ["#C6FF33","#5AC8FA","#FF9F5A","#C49BFF","#4CD9A0","#FF6B8B","#F5D04C","#7AA7FF"];
function avColor(s){ let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AV_COLORS[h % AV_COLORS.length]; }
function initials(s){ const w = String(s || "?").replace(/\(.*?\)/g, " ").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/); return ((w[0] || "?")[0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); }
function personAvatar(name){ const t = (S.team || []).find(x => x.name === name); return t && t.avatar ? t.avatar : ""; }
const clientLogo = n => ((S.d && S.d.clients || []).find(c => c.name === n) || {}).logo || "";
function avatarEl(name, size, opts){
  opts = opts || {};
  const a = el("span","av"); a.style.width = a.style.height = size + "px"; a.style.fontSize = Math.round(size * .38) + "px";
  if (opts.bw) a.classList.add("av-bw");
  const src = opts.src != null ? opts.src : personAvatar(name);
  if (opts.logo){ a.classList.add("av-logo"); a.innerHTML = '<svg viewBox="140 158 561 281" aria-hidden="true"><path transform="matrix(1,0,0,-1,700.5803,436.46803)" d="M0 0-147.532-1.615-193.477 45.57-273.888 22.275-261.335 93.466-366.182 35.258-183.556 179.076Z"/><path transform="matrix(1,0,0,-1,232.1747,348.0155)" d="M0 0V0L-91.997-90.068 179.263 118.781 271.552 107.27 190.836 189.479 31.32 30.024"/></svg>'; return a; }
  if (src){ const i = document.createElement("img"); i.src = src; i.alt = ""; i.loading = "lazy"; a.appendChild(i); return a; }
  const c = opts.color || avColor(name); a.textContent = initials(name);
  if (opts.soft){ a.classList.add("av-soft"); a.style.color = c; a.style.background = "color-mix(in srgb, " + c + " 20%, #141413)"; a.style.borderColor = "color-mix(in srgb, " + c + " 35%, transparent)"; }
  else a.style.background = c;
  return a;
}
function chAvatar(k, size){ if (String(k).startsWith("dm:")) return avatarEl(dmOther(k), size); if (String(k).startsWith("cdm:") || String(k).replace(/^tg:/, "").startsWith("cg:")){ const n = chName(k), cn = String(k).startsWith("cdm:") ? cdmClient(k) : n, lg = clientLogo(cn) || clientLogo(n); return avatarEl(n, size, lg ? { src: lg, bw: true } : { src: "", color: colorOf(n) }); } const base = String(k).replace(/^tg:/, ""); if (base.startsWith("c:")){ const n = base.slice(2), lg = clientLogo(n); return avatarEl(n, size, lg ? { src: lg, bw: true } : { src: "", color: colorOf(n), soft: true }); } return avatarEl("Équipe", size, { logo: true }); }

/* ---------- Pièces jointes ---------- */

const isImg = f => /^image\//.test(f.type || "") || /\.(jpe?g|png|gif|webp|heic)$/i.test(f.name || "");
const isVid = f => /^video\//.test(f.type || "") || /\.(mp4|mov|webm|m4v)$/i.test(f.name || "");
function msgPreview(m){
  if (m.audio) return "Message vocal";
  const f = m.files || [];
  if (f.length && !m.text) return f.length > 1 ? f.length + " fichiers" : isImg(f[0]) ? "Photo" : isVid(f[0]) ? "Vidéo" : f[0].name;
  return String(m.text || "");
}
// Médias du fil gardés d'un rendu à l'autre : le GIF ou la photo n'est pas rechargé, ne repart pas de zéro et ne fait plus sauter le fil.
let MEDIA_KEEP = new Map(), MEDIA_NEXT = null; const MEDIA_DIM = {};
function mediaSize(n, f){ const d = (f.w && f.h) ? f.w + "/" + f.h : MEDIA_DIM[f.url]; if (d) n.style.aspectRatio = d;
  const k = () => { const w = n.naturalWidth || n.videoWidth, h = n.naturalHeight || n.videoHeight; if (w && h){ MEDIA_DIM[f.url] = w + "/" + h; n.style.aspectRatio = MEDIA_DIM[f.url]; } };
  n.addEventListener(n.tagName === "IMG" ? "load" : "loadedmetadata", k, { once: true }); }
function mediaKeep(key, make){ let n = key ? MEDIA_KEEP.get(key) : null; if (!n) n = make(); if (key && MEDIA_NEXT) MEDIA_NEXT.set(key, n); return n; }
function mediaBegin(){ MEDIA_NEXT = new Map(); }
function mediaEnd(){ if (MEDIA_NEXT){ MEDIA_KEEP = MEDIA_NEXT; MEDIA_NEXT = null; } }
// Conversation collée en bas tant qu'on y est : images, vidéos, clavier ou nouveaux messages qui arrivent ne la décalent plus (29/11/2026)
function mediaStick(list, bottom){ list._stick = bottom !== false;
  const go = () => { if (list._stick && list.isConnected) list.scrollTop = list.scrollHeight; };
  /* Seul un geste du doigt (ou de la molette) décolle le fil du bas : un défilement fait par la page elle-même (mise en page, animation d'ouverture, appli iPhone) le recale en bas (30/11/2026) */
  list._touch = 0; const touched = () => { list._touch = Date.now(); };
  ["touchstart","touchmove","wheel","keydown"].forEach(ev => list.addEventListener(ev, touched, { passive: true }));
  list.addEventListener("scroll", () => { const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    if (near) list._stick = true; else if (Date.now() - list._touch < 1500) list._stick = false; else if (list._stick) go(); }, { passive: true });
  if (window.ResizeObserver){ const ro = new ResizeObserver(go); ro.observe(list); [...list.children].forEach(c => ro.observe(c)); }
  list.querySelectorAll("img,video").forEach(x => x.addEventListener(x.tagName === "IMG" ? "load" : "loadedmetadata", go, { once: true }));
  go(); }
/* Photo en grand dans l'appli (plus d'ouverture dans le navigateur) */
function photoView(url, name){
  document.querySelectorAll(".ph-view").forEach(x => x.remove());
  const ov = el("div","ph-view"); ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-label", name || "Photo");
  const top = el("div","ph-top"); const dl = el("a","ph-btn","Télécharger"); dl.href = url; dl.setAttribute("download", name || "photo");
  const x = el("button","ph-btn","Fermer"); x.type = "button"; top.append(dl, x);
  const img = document.createElement("img"); img.src = url; img.alt = name || "Photo"; ov.append(top, img);
  let LID = 0; const key = e => { if (e.key === "Escape") close(); };
  function close(){ document.removeEventListener("keydown", key); ov.remove(); if (LID){ const id = LID; LID = 0; layerClose(id); } }
  x.onclick = close; ov.onclick = e => { if (e.target === ov) close(); }; document.addEventListener("keydown", key);
  document.body.appendChild(ov); LID = layerOpen(() => { LID = 0; close(); });
}
/* Smileys : panneau au-dessus de la barre, un clic ajoute le smiley là où est le curseur */
const EMOJIS = "😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 😉 😍 🥰 😘 😎 🤩 🥳 😏 🤔 🤨 😐 😶 🙄 😬 😴 😌 😛 😜 🤪 😝 🤗 🤭 🫡 🤫 😇 🥲 😢 😭 😤 😡 🤯 😳 🥵 🥶 😱 😨 😰 🤤 🤮 🤒 🤕 😷 🤠 🤑 💀 👻 🤡 💩 👍 👎 👌 ✌️ 🤞 🤙 👏 🙌 🙏 💪 👀 👋 🫶 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💯 🔥 ✨ ⭐ 🎉 🎊 🎁 🏆 🥇 ✅ ❌ ⚠️ ❓ ❗ 💡 📌 📅 ⏰ 📸 🎥 🎬 🎙️ 🎧 📱 💻 📈 📉 💰 💸 🚀 ☕ 🍕 🍻 🥂 ☀️ 🌧️ 🌊 🏊 🚗 🏠 🎯 👑".split(" ");
function emojiPanel(btnEl, ta, after){
  const open = document.querySelector(".emo-pan"); if (open){ open.remove(); return; }
  const p = el("div","emo-pan"); p.setAttribute("role","dialog"); p.setAttribute("aria-label","Smileys");
  EMOJIS.forEach(k => { const b = el("button",null,k); b.type = "button"; b.setAttribute("aria-label", k);
    b.onmousedown = e => e.preventDefault();
    b.onclick = e => { e.stopPropagation(); const a = ta.selectionStart != null ? ta.selectionStart : ta.value.length, z = ta.selectionEnd != null ? ta.selectionEnd : a;
      ta.value = ta.value.slice(0, a) + k + ta.value.slice(z); const c = a + k.length; try { ta.setSelectionRange(c, c); } catch(x){} if (after) after(); }; p.appendChild(b); });
  const form = btnEl.closest("form") || document.body; form.appendChild(p);
  const shut = e => { if (!p.contains(e.target) && e.target !== btnEl){ p.remove(); document.removeEventListener("pointerdown", shut, true); } };
  setTimeout(() => document.addEventListener("pointerdown", shut, true), 0);
}
const EMO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/></svg>';
function attachEl(f, key){
  if (isImg(f)){ const a = el("a","wa-img"); a.href = f.url; a.onclick = e => { e.preventDefault(); e.stopPropagation(); photoView(f.url, f.name); };
    a.appendChild(mediaKeep(key, () => { const i = document.createElement("img"); i.src = f.url; i.alt = f.name || "Photo"; i.decoding = "async"; mediaSize(i, f); return i; })); return a; }
  if (isVid(f)) return mediaKeep(key, () => { const v = document.createElement("video"); v.className = "wa-vid"; v.src = f.url; v.controls = true; v.preload = "metadata"; v.playsInline = true; mediaSize(v, f); return v; });
  const a = el("a","wa-file"); a.href = f.url; a.target = "_blank"; a.rel = "noopener"; a.setAttribute("download", f.name || "");
  const ic = el("span","wa-fic", (String(f.name || "").split(".").pop() || "").slice(0, 4).toUpperCase() || "FICHIER");
  const tx = el("span","wa-ftx"); tx.append(el("b",null,f.name || "Fichier"), el("small",null,(f.size ? fmtSize(f.size) : "") + (f.size ? ", " : "") + "Télécharger"));
  a.append(ic, tx); return a;
}
let CHAT_PREV = null; let PENDING = { ch: "", files: [], busy: 0 };
async function addFiles(ch, list){
  if (!S.assets){ toast("Envoi de fichiers indisponible."); return; }
  if (PENDING.ch !== ch) PENDING = { ch, files: [], busy: 0 };
  for (const file of list){
    if (file.size > 2048 * 1048576){ toast(file.name + " dépasse 2 Go."); continue; }
    const item = { name: file.name, type: file.type, size: file.size, url: "", local: (isImg(file) ? URL.createObjectURL(file) : "") };
    PENDING.files.push(item); PENDING.busy++; render();
    try { const r = await S.assets.upload(file); item.url = r.url; item.type = r.contentType || file.type; item.size = r.sizeBytes || file.size; }
    catch(e){ PENDING.files = PENDING.files.filter(x => x !== item); toast("« " + file.name + " » n’a pas pu être envoyé."); }
    PENDING.busy--; render();
  }
}

/* ---------- Infos d'une conversation, comme WhatsApp : participants, médias, documents, liens, recherche ---------- */
function waInfo(ch, mode, tab){
  document.querySelectorAll(".wi-wrap").forEach(x => x.remove());
  const me = S.me || "Gabriel", isDm = ch.startsWith("dm:"), isCdm = ch.startsWith("cdm:"), isCg = ch.replace(/^tg:/, "").startsWith("cg:"), g = isCg ? cgOf(ch.replace(/^tg:/, "")) : isCdm ? (S.cgroups || []).find(x => x.id === Number(ch.slice(4).split("|")[0])) : null;
  const msgs = (S.d.messages || []).filter(m => m.ch === ch).sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  const files = []; msgs.forEach(m => (m.files || []).forEach(f => files.push(Object.assign({ who: m.who, at: m.at, mid: m.id }, f))));
  const media = files.filter(f => isImg(f) || isVid(f)), docs = files.filter(f => !isImg(f) && !isVid(f)).concat(msgs.filter(m => m.audio).map(m => ({ url: m.audio, name: "Message vocal de " + m.who, who: m.who, at: m.at, mid: m.id, audio: true })));
  const links = []; msgs.forEach(m => (String(m.text || "").match(/https?:\/\/[^\s<>"]+/g) || []).forEach(u => links.push({ url: u.replace(/[).,;!?]+$/, ""), who: m.who, at: m.at, mid: m.id, text: m.text })));
  const wrap = el("div","wi-wrap"), pan = el("aside","wi"); pan.setAttribute("role","dialog"); pan.setAttribute("aria-label","Infos de la conversation"); wrap.appendChild(pan);
  let LID = 0; const close = () => { wrap.remove(); document.removeEventListener("keydown", esc); layerClose(LID); }, esc = e => { if (e.key === "Escape") close(); };
  wrap.onclick = e => { if (e.target === wrap) close(); }; document.addEventListener("keydown", esc); LID = layerOpen(close);
  const jump = mid => { close(); const t = document.getElementById("m-" + mid); if (t){ t.scrollIntoView({ block: "center", behavior: "smooth" }); t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); } };
  const head = el("div","wi-top"); const x = el("button","wi-x"); x.type = "button"; x.setAttribute("aria-label","Fermer"); x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'; x.onclick = close;
  const view = tab || "home";
  if (view === "home"){
    head.append(x, el("b",null, isDm ? "Infos du contact" : isCdm ? "Infos de la conversation" : "Infos du groupe")); pan.appendChild(head);
    const id = el("div","wi-id"); id.append(chAvatar(ch, 96), el("h2",null, (mode === "shoot" ? "Tournage, " : "") + chName(ch)));
    const team = isCg ? cgTeam(ch, mode) : isDm ? [me, dmOther(ch)] : isCdm ? [me] : PEOPLE.slice(), people = (g && g.people) || [];
    id.appendChild(el("p","wi-sub", isDm ? ((S.team || []).find(t => t.name === dmOther(ch)) || {}).poste || "Conversation privée" : isCdm ? "Conversation privée avec le client" : "Groupe · " + plural(team.length + people.length, "participant")));
    pan.appendChild(id);
    // Médias, liens et documents
    const md = el("button","wi-sec wi-media"); md.type = "button"; const mh = el("div","wi-row"); mh.append(el("span",null,"Médias, liens et documents"), el("span","wi-n", String(media.length + docs.length + links.length) + " ›")); md.appendChild(mh);
    const strip = el("div","wi-strip"); media.slice(0, 4).forEach(f => strip.appendChild(waThumb(f))); if (media.length) md.appendChild(strip);
    md.onclick = () => waInfo(ch, mode, "media"); pan.appendChild(md);
    // Rechercher dans la conversation
    const sr = el("div","wi-sec"); const inp = el("input","wi-search"); inp.type = "search"; inp.placeholder = "Rechercher dans la conversation"; const res = el("div","wi-res"); sr.append(inp, res); pan.appendChild(sr);
    inp.oninput = () => { res.textContent = ""; const q = norm(inp.value); if (q.length < 2) return; const hit = msgs.filter(m => norm(m.text || "").includes(q)).slice(0, 30);
      if (!hit.length){ res.appendChild(el("p","wi-empty","Aucun message trouvé.")); return; }
      hit.forEach(m => { const b = el("button","wi-hit"); b.type = "button"; b.append(el("small",null, m.who + ", " + fmtDL((m.at || "").slice(0, 10))), el("span",null, m.text)); b.onclick = () => jump(m.id); res.appendChild(b); }); };
    // Participants
    if (!isDm){ const ps = el("div","wi-sec"); ps.appendChild(el("div","wi-lab", plural(team.length + people.length, "participant")));
      if (isCg && S.role === "owner"){ const add = el("button","wi-p wi-add"); add.type = "button"; const pl = el("span","wi-plus","+"); add.append(pl, el("b",null,"Ajouter ou retirer des membres")); add.onclick = () => { close(); cgMembersBox(ch, mode); }; ps.appendChild(add); }
      team.forEach(n => { const t = (S.team || []).find(y => y.name === n) || {}; const r = el("button","wi-p"); r.type = "button"; const tx = el("span","wi-pt"); tx.append(el("b",null, n === me ? "Toi" : n), el("small",null, t.poste || "Équipe"));
        r.append(avatarEl(n, 40), tx); if (n !== me){ r.title = "Écrire à " + n + " en privé"; r.onclick = () => { close(); const k = dmKey(me, n); S.ui.dmOpen = [...new Set((S.ui.dmOpen || []).concat(k))]; S.ui.msgMode = "main"; S.ui.msgCh = k; S.ui.waConv = true; remember(); render(); }; } ps.appendChild(r); });
      if (g && people.length && !isCdm){ const r = el("button","wi-p wi-add"); r.type = "button"; r.append(el("span","wi-plus","✉"), el("b",null,"Message privé au client")); r.onclick = () => { close(); const k = "cdm:" + g.id + "|" + me; S.ui.cdmOpen = [...new Set((S.ui.cdmOpen || []).concat(k))]; S.ui.msgMode = "main"; S.ui.msgCh = k; S.ui.waConv = true; remember(); render(); }; ps.appendChild(r); }
      people.forEach(n => { const r = el("div","wi-p"); const tx = el("span","wi-pt"); tx.append(el("b",null,n), el("small",null,"Client, " + (g ? g.name : ""))); r.append(avatarEl(n, 40), tx, el("span","wi-tag","Client")); ps.appendChild(r); });
      pan.appendChild(ps); }
    else { const ps = el("div","wi-sec"); const r = el("button","wi-p"); r.type = "button"; r.append(el("span","wi-pt", "Voir le profil de " + dmOther(ch))); r.onclick = () => { close(); profileCard(dmOther(ch)); }; ps.appendChild(r); pan.appendChild(ps); }
    if (isCg && S.role === "owner"){ const dz = el("div","wi-sec"); const del = el("button","wi-danger","Supprimer le groupe"); del.type = "button";
      del.onclick = async () => { if (!confirm("Supprimer le groupe « " + chName(ch) + " » ? Tous ses messages sont effacés pour toute l’équipe.")) return; try { await GC.api("POST","/api/g-cgroups/delete", { id: g.id, mode }); g.hidden = Object.assign({}, g.hidden, { [mode === "shoot" ? "shoot" : "main"]: true }); toast("Groupe supprimé."); S.ui.msgCh = ""; S.ui.msgShoot = ""; S.ui.waConv = false; remember(); close(); render(); } catch(e){ toast(e.message); } };
      dz.appendChild(del); pan.appendChild(dz); }
  } else {
    // Médias / Documents / Liens, en onglets
    const back = el("button","wi-x"); back.type = "button"; back.setAttribute("aria-label","Retour"); back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'; back.onclick = () => waInfo(ch, mode);
    head.append(back, el("b",null, chName(ch))); pan.appendChild(head);
    const cur = ["media","docs","links"].includes(view) ? view : "media";
    pan.appendChild(segm([["media","Médias (" + media.length + ")"],["docs","Documents (" + docs.length + ")"],["links","Liens (" + links.length + ")"]], cur, v => waInfo(ch, mode, v)));
    const body = el("div","wi-body"); pan.appendChild(body);
    if (cur === "media"){ if (!media.length) body.appendChild(el("p","wi-empty","Aucune photo ni vidéo échangée.")); const grid = el("div","wi-grid"); media.forEach((f, i) => { const t = waThumb(f); t.onclick = e => { e.stopPropagation(); waLight(media, i); }; grid.appendChild(t); }); body.appendChild(grid); }
    if (cur === "docs"){ if (!docs.length) body.appendChild(el("p","wi-empty","Aucun document échangé.")); docs.forEach(f => { const r = el("a","wi-doc"); r.href = f.url; r.target = "_blank"; r.rel = "noopener"; if (!f.audio) r.setAttribute("download", f.name || "");
      r.append(el("span","wa-fic", f.audio ? "♪" : (String(f.name || "").split(".").pop() || "").slice(0, 4).toUpperCase()), Object.assign(el("span","wi-pt"), {}));
      r.lastChild.append(el("b",null,f.name || "Fichier"), el("small",null, [f.size ? fmtSize(f.size) : "", f.who, fmtD((f.at || "").slice(0, 10))].filter(Boolean).join(" · "))); body.appendChild(r); }); }
    if (cur === "links"){ if (!links.length) body.appendChild(el("p","wi-empty","Aucun lien échangé.")); links.forEach(l => { const r = el("div","wi-link"); const a = el("a",null,l.url.replace(/^https?:\/\/(www\.)?/, "")); a.href = l.url; a.target = "_blank"; a.rel = "noopener";
      const meta = el("small",null, l.who + " · " + fmtD((l.at || "").slice(0, 10)) + " · "); const go = el("button","wi-go","voir le message"); go.type = "button"; go.onclick = () => jump(l.mid); meta.appendChild(go);
      r.append(el("span","wi-lic","🔗"), Object.assign(el("span","wi-pt"), {})); r.lastChild.append(a, meta); body.appendChild(r); }); }
  }
  document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add("open"));
}
// Vignette carrée d'une photo ou d'une vidéo
function waThumb(f){ const t = el("button","wi-th"); t.type = "button"; if (isImg(f)){ const i = document.createElement("img"); i.src = f.url; i.alt = ""; i.loading = "lazy"; t.appendChild(i); }
  else { const v = document.createElement("video"); v.src = f.url + "#t=0.5"; v.muted = true; v.preload = "metadata"; t.appendChild(v); t.appendChild(el("span","wi-play","▶")); } return t; }
// Visionneuse plein écran (flèches pour passer d'un média à l'autre)
function waLight(list, i){
  let LID = 0; const ov = el("div","wl"), close = () => { ov.remove(); document.removeEventListener("keydown", key, true); layerClose(LID); };
  const show = () => { ov.textContent = ""; const f = list[i]; const x = el("button","wl-x","×"); x.onclick = close; const cnt = el("span","wl-n", (i + 1) + " / " + list.length + " · " + (f.who || "") + " · " + fmtD((f.at || "").slice(0, 10)));
    const box = el("div","wl-box"); if (isImg(f)){ const im = document.createElement("img"); im.src = f.url; box.appendChild(im); } else { const v = document.createElement("video"); v.src = f.url; v.controls = true; v.autoplay = true; v.playsInline = true; box.appendChild(v); }
    const dl = el("a","wl-dl","Télécharger"); dl.href = f.url; dl.setAttribute("download", f.name || ""); ov.append(x, cnt, dl, box);
    if (list.length > 1){ const p = el("button","wl-p","‹"), n = el("button","wl-nx","›"); p.onclick = e => { e.stopPropagation(); i = (i - 1 + list.length) % list.length; show(); }; n.onclick = e => { e.stopPropagation(); i = (i + 1) % list.length; show(); }; ov.append(p, n); } };
  const key = e => { if (e.key === "Escape"){ e.stopPropagation(); close(); } else if (e.key === "ArrowLeft" && list.length > 1){ i = (i - 1 + list.length) % list.length; show(); } else if (e.key === "ArrowRight" && list.length > 1){ i = (i + 1) % list.length; show(); } };
  ov.onclick = e => { if (e.target === ov) close(); }; document.addEventListener("keydown", key, true); show(); document.body.appendChild(ov); LID = layerOpen(close);
}

/* ---------- Messagerie (façon messagerie de téléphone) ---------- */
function msgMenu(anchor, m, ch, mine){
  document.querySelectorAll(".wa-menu").forEach(x => x.remove());
  const me = S.me || "Gabriel", menu = el("div","wa-menu");
  const item = (label, fn, cls) => { const b = el("button", cls || null, label); b.type = "button"; b.onclick = e => { e.stopPropagation(); fn(b); }; menu.appendChild(b); return b; };
  const er = el("div","wa-menu-re"); REACTS.forEach(k => { const b = el("button", ((m.re || {})[k] || []).includes(me) ? "on" : null, k); b.type = "button"; b.setAttribute("aria-label","Réagir " + k); b.onclick = e => { e.stopPropagation(); menu.remove(); react(m, k); }; er.appendChild(b); }); menu.appendChild(er);
  item("Répondre", () => { menu.remove(); replyTo(m, ch); });
  item("Transférer", () => { menu.remove(); forwardMsg(m); });
  item("En faire une tâche", () => { menu.remove(); editTask({who: me, title: (m.text || (m.audio ? "Écouter le message vocal" : "Voir le fichier de " + m.who)).slice(0,120), client: ch.replace(/^tg:/, "").startsWith("c:") ? ch.replace(/^tg:/, "").slice(2) : ""}); });
  if (m.text && navigator.clipboard) item("Copier le texte", () => { navigator.clipboard.writeText(m.text).catch(() => {}); menu.remove(); });
  if (mine || S.role === "owner"){ let armed = false; item("Retirer", b => { if (!armed){ armed = true; b.textContent = "Confirmer le retrait"; return; } menu.remove(); AUDIO_EL.delete(m.id); remove("messages", m.id); }, "rm"); }
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  let x = mine ? r.right - w : r.left, y = r.bottom + 6;
  if (y + h > innerHeight - 8) y = r.top - h - 6;
  menu.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + "px"; menu.style.top = Math.max(8, y) + "px";
  const off = e => { if (!menu.contains(e.target)){ menu.remove(); document.removeEventListener("pointerdown", off, true); } };
  setTimeout(() => document.addEventListener("pointerdown", off, true), 0);
}
function forwardMsg(m){
  const me = S.me || "Gabriel";
  const team = (S.team || []).filter(t => t.name !== me && t.role).map(t => dmKey(me, t.name));
  const grp = k => k.startsWith("dm:") ? 0 : k.startsWith("tg:") ? 3 : k.startsWith("c:") ? 2 : 1;
  const keys = [...new Set(team.concat(msgChannels("main")).concat(msgChannels("shoot")))].filter(k => k !== m.ch).sort((a, b) => grp(a) - grp(b));
  const label = k => (k.startsWith("tg:") ? "Tournage, " : "") + chName(k);
  openModal(md => {
    md.classList.add("fw-modal");
    const h = el("h3",null,"Transférer à"); h.id = "mtitle"; md.appendChild(h);
    const q = el("input"); q.type = "search"; q.placeholder = "Rechercher une conversation"; md.appendChild(q);
    const ls = el("div","fw-list"); md.appendChild(ls);
    const draw = () => { ls.textContent = ""; const t = q.value.trim().toLowerCase();
      keys.filter(k => !t || label(k).toLowerCase().includes(t)).forEach(k => {
        const b = el("button","fw-row"); b.type = "button"; const nm = el("span",null,label(k)); b.append(chAvatar(k, 36), nm);
        b.onclick = () => openModal(cm => {
          const t = el("h3",null,"Transférer ce message ?"); t.id = "mtitle"; cm.appendChild(t);
          cm.appendChild(el("p","muted","Il sera envoyé à " + label(k) + ", avec la mention « Transféré »."));
          const pv = el("div","fw-pv"); pv.textContent = m.text || (m.audio ? "Message vocal" : (m.files || []).map(f => f.name).join(", ") || "Pièce jointe"); cm.appendChild(pv);
          const a = el("div","actions"); a.append(btn("Annuler","", () => forwardMsg(m)), btn("Transférer","lemon", async () => { closeModal(); try { await save("messages", null, Object.assign({ ch: k, who: me, text: m.text || "", at: new Date().toISOString(), fwd: m.who || "1" }, m.files ? { files: m.files } : {}, m.audio ? { audio: m.audio, dur: m.dur } : {}, m.wave ? { wave: m.wave } : {})); toast("Message transféré à " + label(k)); } catch(e){} }));
          cm.appendChild(a); });
        ls.appendChild(b); }); };
    q.oninput = draw; draw();
    const act = el("div","actions"); act.appendChild(btn("Annuler","", () => closeModal())); md.appendChild(act);
  });
}
function profileCard(name){
  const me = S.me || "Gabriel", t = (S.team || []).find(x => x.name === name) || { name };
  openModal(m => {
    m.classList.add("pf-modal");
    const big = avatarEl(name, 132); big.classList.add("pf-av");
    if (t.avatar){ big.classList.add("av-click"); big.title = "Voir en grand"; big.onclick = () => window.open(t.avatar, "_blank", "noopener"); }
    const h = el("h3",null,name); h.id = "mtitle";
    m.append(big, h, el("p","pf-role", t.poste || ""));
    const dl = el("dl","pf-dl");
    if (t.email){ const a = el("a",null,t.email); a.href = "mailto:" + t.email; dl.append(el("dt",null,"Courriel"), (() => { const d = el("dd"); d.appendChild(a); return d; })()); }
    if (t.tel){ const a = el("a",null,t.tel); a.href = "tel:" + t.tel.replace(/\s/g, ""); dl.append(el("dt",null,"Téléphone"), (() => { const d = el("dd"); d.appendChild(a); return d; })()); }
    if (dl.children.length) m.appendChild(dl);
    const act = el("div","actions");
    if (name !== me && t.role) act.appendChild(btn("Message privé","lemon", () => { const k = dmKey(me, name); S.ui.dmOpen = [...new Set((S.ui.dmOpen || []).concat(k))]; S.ui.msgMode = "main"; S.ui.msgCh = k; S.ui.waConv = true; remember(); closeModal(); go("messagerie"); render(); }));
    if (name === me) act.appendChild(btn("Modifier mon profil","", () => { closeModal(); S.ui.pmTab = "compte"; remember(); go("parametres"); }));
    act.appendChild(btn("Fermer","", () => closeModal()));
    m.appendChild(act);
  });
}
function newDm(){
  const me = S.me || "Gabriel";
  const open = k => { if (k.startsWith("cdm:")) S.ui.cdmOpen = [...new Set((S.ui.cdmOpen || []).concat(k))]; else S.ui.dmOpen = [...new Set((S.ui.dmOpen || []).concat(k))];
    S.ui.msgMode = "main"; S.ui.msgCh = k; S.ui.waConv = true; remember(); closeModal(); go("messagerie"); render(); };
  openModal(m => {
    const t = el("h3",null,"Nouvelle conversation privée"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted","Visible uniquement par vous deux."));
    // Deux catégories : l'équipe, puis les clients (une conversation privée avec l'espace du client, que lui seul voit avec toi)
    m.appendChild(el("div","dm-cat","Équipe"));
    const l = el("div","dm-list");
    (S.team || []).filter(x => x.name !== me).forEach(x => { const b = el("button","wa-row"); b.type = "button"; const tx = el("span","wa-rtx"); tx.append(el("b",null,x.name), el("small",null,x.poste || ""));
      b.append(avatarEl(x.name, 40), tx); b.onclick = () => open(dmKey(me, x.name)); l.appendChild(b); });
    if (!l.children.length) l.appendChild(el("p","muted","Personne d’autre dans l’équipe pour l’instant."));
    m.appendChild(l);
    const cl = (S.cgroups || []).filter(g => (g.people || []).length).sort((a, b) => a.name.localeCompare(b.name, "fr"));
    m.appendChild(el("div","dm-cat","Client"));
    const l2 = el("div","dm-list");
    cl.forEach(g => { const b = el("button","wa-row"); b.type = "button"; const tx = el("span","wa-rtx"); tx.append(el("b",null,g.name), el("small",null,g.people.join(", ")));
      b.append(avatarEl(g.name, 40), tx); b.onclick = () => open("cdm:" + g.id + "|" + me); l2.appendChild(b); });
    if (!cl.length) l2.appendChild(el("p","muted","Aucun client inscrit dans son espace pour l’instant."));
    m.appendChild(l2);
  });
}
function gifPicker(ch, me){
  openModal(m => {
    m.classList.add("gif-modal");
    const t = el("h3",null,"GIF"); t.id = "mtitle"; m.appendChild(t);
    const q = el("input","gif-q"); q.type = "search"; q.placeholder = "Rechercher un GIF"; m.appendChild(q);
    const grid = el("div","gif-grid"); m.appendChild(grid);
    m.appendChild(el("p","gif-by","Propulsé par GIPHY"));
    let tm = 0, seq = 0;
    const load = async () => { const my = ++seq; grid.textContent = ""; grid.appendChild(skeleton(3));
      try { const r = await GC.api("GET","/api/g-gifs?q=" + encodeURIComponent(q.value.trim())); if (my !== seq) return; grid.textContent = "";
        if (!r.gifs.length) grid.appendChild(el("p","muted","Aucun GIF trouvé."));
        r.gifs.forEach(g => { const b = el("button","gif-it"); b.type = "button"; b.title = g.title || "GIF"; const i = document.createElement("img"); i.src = g.small || g.url; i.alt = g.title || "GIF"; i.loading = "lazy"; b.appendChild(i);
          b.onclick = async () => { closeModal(); try { await save("messages", null, { ch, who: me, text: "", at: new Date().toISOString(), files: [Object.assign({ url: g.url, name: "GIF", type: "image/gif", gif: true }, g.w && g.h ? { w: g.w, h: g.h } : {})] }); } catch(e){} };
          grid.appendChild(b); }); }
      catch(x){ if (my !== seq) return; grid.textContent = ""; grid.appendChild(el("p","muted", x.message)); } };
    q.oninput = () => { clearTimeout(tm); tm = setTimeout(load, 350); };
    load(); setTimeout(() => q.focus(), 50);
  });
}
function waTime(at){ const d = new Date(at || 0), k = iso(d); if (k === today()) return hhmm(d); if (k === addDays(today(), -1)) return "Hier"; return fmtD(k); }
/* Salons vocaux intégrés : son, caméra et partage d’écran de pair à pair (WebRTC). Le serveur ne relaie que la mise en relation. */
const VOICE = [["equipe","Salon équipe","Discussions au fil de la journée"],["tournage","Salon tournage","Préparer et suivre les tournages"],["reunion","Réunion","Points d’équipe, réunions avec un client"]];
const HEADSET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="13.5" width="4" height="6.5" rx="1.5"/><rect x="16.5" y="13.5" width="4" height="6.5" rx="1.5"/></svg>';
const VC_ICO = {
  mic:'<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  micOff:'<svg viewBox="0 0 24 24"><path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5M5 11a7 7 0 0 0 11.3 5.5M19 11a7 7 0 0 1-.6 2.8M12 18v3M4 4l16 16"/></svg>',
  cam:'<svg viewBox="0 0 24 24"><rect x="3" y="6.5" width="13" height="11" rx="2"/><path d="m16 10.5 5-3v9l-5-3"/></svg>',
  screen:'<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16.5V20M12 13V8M9.5 10.5 12 8l2.5 2.5"/></svg>',
  leave:'<svg viewBox="0 0 24 24"><path d="M4.5 13.5c4.6-4 10.4-4 15 0l-1.8 2.3-3-1.2v-2.2a9 9 0 0 0-5.4 0v2.2l-3 1.2z"/></svg>',
  full:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull:'<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  grid:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>',
  spot:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="13" height="16" rx="1.5"/><rect x="18" y="4" width="3" height="4" rx=".8"/><rect x="18" y="10" width="3" height="4" rx=".8"/><rect x="18" y="16" width="3" height="4" rx=".8"/></svg>'
};
const VC = { room: "", label: "", pid: "", local: null, video: null, kind: "", muted: false, peers: new Map(), polling: false, speak: {}, chat: [], focus: "" };
S.rtc = { rooms: {} };
function voiceHere(room){ return (S.rtc.rooms[room] || []).slice(); }
let RTC_T = 0;
async function rtcState(){ try { const r = await GC.api("GET","/api/rtc/state"); const a = JSON.stringify(S.rtc.rooms); S.rtc.rooms = r.rooms || {}; if (JSON.stringify(S.rtc.rooms) !== a){ if (S.view === "vocal") render(); else renderTabs(); } } catch(e){} }
function rtcTick(){ clearTimeout(RTC_T); if (S.ready && GC.loggedIn && GC.loggedIn()) rtcState(); RTC_T = setTimeout(rtcTick, VC.room || S.view === "vocal" ? 4000 : 15000); }
const rtcSend = (to, data) => GC.api("POST","/api/rtc/signal",{ room: VC.room, pid: VC.pid, to, data }).catch(() => {});
function vcPeer(pid, name){
  if (VC.peers.has(pid)) return VC.peers.get(pid);
  const pc = new RTCPeerConnection({ iceServers: [{ urls: ["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"] }] });
  const P = { pid, name, pc, polite: VC.pid > pid, makingOffer: false, ignoreOffer: false, stream: new MediaStream(), astream: new MediaStream(), audio: document.createElement("audio"), vsender: null };
  /* Son sans délai : l’audio voyage seul (pas synchronisé sur l’image) et se joue avec le plus petit tampon possible */
  P.audio.autoplay = true; P.audio.srcObject = P.astream; vcBox().appendChild(P.audio);
  VC.local.getAudioTracks().forEach(t => pc.addTrack(t, VC.local));
  if (VC.video) P.vsender = pc.addTrack(VC.video);
  pc.ontrack = e => { if (!P.stream.getTracks().includes(e.track)) P.stream.addTrack(e.track);
    if (e.track.kind === "audio"){ if (!P.astream.getTracks().includes(e.track)) P.astream.addTrack(e.track); try { e.receiver.jitterBufferTarget = 0; } catch(x){} try { e.receiver.playoutDelayHint = 0; } catch(x){} } e.track.onended = e.track.onmute = e.track.onunmute = () => vcRender(); P.stream.onremovetrack = () => vcRender(); vcMeter(pid, P.stream); vcRender(); };
  pc.onicecandidate = e => { if (e.candidate) rtcSend(pid, { candidate: e.candidate }); };
  pc.onnegotiationneeded = async () => { try { P.makingOffer = true; await pc.setLocalDescription(); rtcSend(pid, { description: pc.localDescription }); } catch(e){} finally { P.makingOffer = false; } };
  pc.onconnectionstatechange = () => vcRender();
  VC.peers.set(pid, P); vcRender(); return P;
}
async function vcSignal(from, data){
  const P = VC.peers.get(from); if (!P) return; const pc = P.pc;
  try {
    if (data.description){
      const offerCollision = data.description.type === "offer" && (P.makingOffer || pc.signalingState !== "stable");
      P.ignoreOffer = !P.polite && offerCollision; if (P.ignoreOffer) return;
      await pc.setRemoteDescription(data.description);
      if (data.description.type === "offer"){ await pc.setLocalDescription(); rtcSend(from, { description: pc.localDescription }); }
    } else if (data.candidate){ try { await pc.addIceCandidate(data.candidate); } catch(e){ if (!P.ignoreOffer) throw e; } }
  } catch(e){ console.warn(e); }
}
function vcDrop(pid){ const P = VC.peers.get(pid); if (!P) return; try { P.pc.close(); } catch(e){} P.audio.remove(); VC.peers.delete(pid); delete VC.speak[pid]; vcRender(); }
async function vcPoll(){
  VC.polling = true; const room = VC.room, pid = VC.pid;
  while (VC.room === room && VC.pid === pid){
    try { const r = await GC.api("GET","/api/rtc/poll?room=" + room + "&pid=" + pid);
      if (r.gone){ toast("La connexion au salon a été perdue."); vcLeave(true); break; }
      for (const ev of r.events || []){
        if (ev.type === "join") vcPeer(ev.pid, ev.name);
        else if (ev.type === "leave") vcDrop(ev.pid);
        else if (ev.type === "signal"){ if (!VC.peers.has(ev.from)) continue; await vcSignal(ev.from, ev.data); }
        else if (ev.type === "chat"){ VC.chat.push({ name: ev.name, text: ev.text }); vcChat(); if (S.view !== "vocal") toast(ev.name + " : " + ev.text.slice(0, 80)); }
      }
    } catch(e){ await new Promise(r => setTimeout(r, 2000)); }
  }
  VC.polling = false;
}
let VC_AC = null;
function vcMeter(id, stream){
  if (!stream.getAudioTracks().length) return;
  try { VC_AC = VC_AC || new (window.AudioContext || window.webkitAudioContext)(); const src = VC_AC.createMediaStreamSource(stream), an = VC_AC.createAnalyser(); an.fftSize = 512; src.connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    const tick = () => { if (!VC.room || (id !== "me" && !VC.peers.has(id))) return; an.getByteFrequencyData(buf); let s = 0; for (const v of buf) s += v; const on = s / buf.length > 18 && !(id === "me" && VC.muted);
      if (on !== !!VC.speak[id]){ VC.speak[id] = on; document.querySelectorAll('[data-vc="' + id + '"]').forEach(x => x.classList.toggle("talk", on)); } setTimeout(tick, 200); };
    tick(); } catch(e){}
}
async function vcJoin(room, label){
  if (VC.room === room){ go("vocal"); return; }
  if (VC.room) await vcLeave();
  let local; try { local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch(e){ toast("Micro refusé ou introuvable : autorise le micro pour rejoindre le salon."); return; }
  let r; try { r = await GC.api("POST","/api/rtc/join",{ room }); } catch(e){ local.getTracks().forEach(t => t.stop()); toast(e.message); return; }
  Object.assign(VC, { room, label, pid: r.pid, local, video: null, kind: "", muted: false, speak: {}, chat: [] });
  vcMeter("me", local);
  (r.peers || []).forEach(p => vcPeer(p.pid, p.name));
  vcPoll(); rtcTick(); vcRender(); if (S.view === "vocal") render();
}
async function vcLeave(silent){
  if (!VC.room) return; const room = VC.room, pid = VC.pid;
  [...VC.peers.keys()].forEach(vcDrop);
  if (VC.local) VC.local.getTracks().forEach(t => t.stop()); if (VC.video) VC.video.stop();
  Object.assign(VC, { room: "", label: "", pid: "", local: null, video: null, kind: "" });
  if (!silent) GC.api("POST","/api/rtc/leave",{ room, pid }).catch(() => {});
  vcRender(); rtcTick(); if (S.view === "vocal") render();
}
function vcMute(){ VC.muted = !VC.muted; if (VC.local) VC.local.getAudioTracks().forEach(t => { t.enabled = !VC.muted; }); vcRender(); if (S.view === "vocal") render(); }
async function vcVideo(kind){
  if (VC.kind === kind){ vcStopVideo(); return; }
  let track;
  try { const st = kind === "screen" ? await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }) : await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }); track = st.getVideoTracks()[0]; }
  catch(e){ if (kind !== "screen") toast("Caméra refusée ou introuvable."); return; }
  if (VC.video){ const old = VC.video; VC.local.removeTrack(old); VC.local.addTrack(track); VC.video = track; VC.peers.forEach(P => { if (P.vsender) P.vsender.replaceTrack(track); else P.vsender = P.pc.addTrack(track); }); old.stop(); }
  else { VC.video = track; VC.local.addTrack(track); VC.peers.forEach(P => { P.vsender = P.pc.addTrack(track); }); }
  VC.kind = kind; track.onended = () => { if (VC.video === track) vcStopVideo(); };
  vcRender(); if (S.view === "vocal") render();
}
function vcStopVideo(){
  if (!VC.video) return; const t = VC.video; VC.video = null; VC.kind = "";
  VC.peers.forEach(P => { if (P.vsender){ try { P.pc.removeTrack(P.vsender); } catch(e){} P.vsender = null; } });
  try { VC.local.removeTrack(t); } catch(e){} t.stop(); vcRender(); if (S.view === "vocal") render();
}
function vcBox(){ let b = document.getElementById("vc-audio"); if (!b){ b = el("div"); b.id = "vc-audio"; b.hidden = true; document.body.appendChild(b); } return b; }
function vcBtn(ico, label, on, fn, cls){ const b = el("button","vc-b" + (on ? " on" : "") + (cls ? " " + cls : "")); b.type = "button"; b.title = label; b.setAttribute("aria-label", label); b.innerHTML = VC_ICO[ico]; b.onclick = fn; return b; }
function vcControls(){ const c = el("div","vc-ctl");
  c.append(vcBtn(VC.muted ? "micOff" : "mic", VC.muted ? "Activer le micro" : "Couper le micro", VC.muted, vcMute, VC.muted ? "warn" : ""),
    vcBtn("cam", VC.kind === "cam" ? "Couper la caméra" : "Activer la caméra", VC.kind === "cam", () => vcVideo("cam")),
    vcBtn("screen", VC.kind === "screen" ? "Arrêter le partage d’écran" : "Partager l’écran", VC.kind === "screen", () => vcVideo("screen")),
    vcBtn(vcSpotOn() ? "grid" : "spot", vcSpotOn() ? "Tout le monde en grand" : "Mettre une image en grand", false, vcToggleSpot),
    vcBtn(vcIsFull() ? "unfull" : "full", vcIsFull() ? "Quitter le plein écran" : "Plein écran", vcIsFull(), vcFull),
    vcBtn("leave", "Quitter le salon", false, () => vcLeave(), "end"));
  return c; }
/* Plein écran et image principale : partage d’écran en grand, caméras en petit sur le côté */
function vcIsFull(){ const f = document.fullscreenElement || document.webkitFullscreenElement; return !!(f && (f.id === "vc-stage" || (f === document.documentElement && VC.full))); }
function vcFull(){ const st = document.getElementById("vc-stage"); if (!st) return;
  if (vcIsFull()){ (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  const d = document.documentElement, go = d.requestFullscreen || d.webkitRequestFullscreen; if (!go) return; VC.full = true;
  try { const r = go.call(d); if (r && r.catch) r.catch(() => { VC.full = false; toast("Plein écran refusé par le navigateur."); }); } catch(e){ VC.full = false; } }
function vcFsChange(){ if (!(document.fullscreenElement || document.webkitFullscreenElement)) VC.full = false; document.documentElement.classList.toggle("vc-full", vcIsFull()); if (vcIsFull()) vcStage(); else render(); }
function vcHasV(stream){ return !!(stream && stream.getVideoTracks().some(x => x.readyState === "live" && !x.muted)); }
function vcMain(){
  if (VC.focus === "grid") return "";
  if (VC.focus && (VC.focus === "me" || VC.peers.has(VC.focus))) return VC.focus;
  let m = ""; VC.peers.forEach((P, k) => { if (!m && vcHasV(P.stream)) m = k; });
  if (!m && VC.kind === "screen") m = "me";
  return m;
}
function vcSpotOn(){ return !!vcMain(); }
function vcToggleSpot(){
  if (vcSpotOn()) VC.focus = "grid";
  else { let m = ""; VC.peers.forEach((P, k) => { if (!m) m = k; }); VC.focus = m || "me"; }
  vcStage();
}
document.addEventListener("fullscreenchange", vcFsChange);
document.addEventListener("webkitfullscreenchange", vcFsChange);
/* Barre d’appel flottante, visible dans tous les onglets pendant un appel */
function vcRender(){
  let bar = document.getElementById("vc-bar");
  if (!VC.room || S.view === "vocal"){ if (bar) bar.remove(); if (S.view === "vocal" && VC.room) vcStage(); return; }
  if (!bar){ bar = el("div","vc-bar"); bar.id = "vc-bar"; document.body.appendChild(bar); }
  bar.textContent = "";
  const info = el("button","vc-info"); info.type = "button"; info.onclick = () => go("vocal");
  info.append(el("b",null,VC.label), el("small",null, VC.peers.size ? (VC.peers.size + 1) + " dans le salon" : "Seul dans le salon"));
  bar.append(info, vcControls());
}
function vcTile(id, name, stream, isMe){
  const t = el("div","vc-tile"); t.dataset.vc = id; if (VC.speak[id]) t.classList.add("talk");
  const v = stream && stream.getVideoTracks().find(x => x.readyState === "live" && !x.muted);
  if (v){ const vid = document.createElement("video"); vid.autoplay = true; vid.playsInline = true; vid.muted = true; vid.srcObject = new MediaStream([v]); if (isMe && VC.kind === "cam") vid.classList.add("mirror"); t.appendChild(vid); t.classList.add("has-v"); }
  else t.appendChild(avatarEl(name, 84));
  const lb = el("span","vc-name", name + (isMe ? " (toi)" : "")); if (isMe && VC.muted) lb.appendChild(el("i",null," micro coupé")); t.appendChild(lb);
  return t;
}
function vcStage(){
  const st = document.getElementById("vc-stage"); if (!st) return; const keep = document.getElementById("vc-in"), kv = keep ? keep.value : "", kf = keep && document.activeElement === keep; st.textContent = "";
  setTimeout(() => { const i = document.getElementById("vc-in"); if (i){ i.value = kv; if (kf) i.focus(); } }, 0);
  const me = S.me || "Gabriel"; const main = vcMain(); let grid;
  const pick = id => { VC.focus = VC.focus === id || (!VC.focus && main === id) ? "grid" : id; vcStage(); };
  const tile = (id, name, stream, isMe) => { const t = vcTile(id, name, stream, isMe); t.classList.add("pick"); t.title = "Cliquer pour mettre en grand"; t.onclick = () => pick(id); return t; };
  if (main){
    grid = el("div","vc-spot"); const big = el("div","vc-big"), side = el("div","vc-side");
    const P = main === "me" ? null : VC.peers.get(main);
    big.appendChild(main === "me" ? vcTile("me", me, VC.local, true) : vcTile(P.pid, P.name, P.stream, false));
    big.firstChild.title = "Cliquer pour revenir à la grille"; big.firstChild.onclick = () => { VC.focus = "grid"; vcStage(); };
    if (main !== "me") side.appendChild(tile("me", me, VC.local, true));
    VC.peers.forEach(Q => { if (Q.pid !== main) side.appendChild(tile(Q.pid, Q.name, Q.stream, false)); });
    grid.append(big); if (side.childNodes.length) grid.append(side); else grid.classList.add("solo");
  } else {
    grid = el("div","vc-grid n" + Math.min(VC.peers.size + 1, 6));
    grid.appendChild(tile("me", me, VC.local, true));
    VC.peers.forEach(P => grid.appendChild(tile(P.pid, P.name, P.stream, false)));
  }
  st.classList.toggle("is-full", vcIsFull());
  const hd = el("div","vc-sh"); hd.append(el("b",null,VC.label), el("span","muted", VC.peers.size ? (VC.peers.size + 1) + " personnes" : "En attente des autres"));
  const body = el("div","vc-body"); const ch = el("section","vc-chat"); ch.appendChild(el("h3",null,"Discussion du salon"));
  const ms = el("div","vc-msgs"); ms.id = "vc-msgs"; ch.appendChild(ms);
  const f = el("form","vc-cf"); const inp = el("input"); inp.id = "vc-in"; inp.placeholder = "Écrire dans le salon"; inp.maxLength = 2000; inp.autocomplete = "off"; const sb = el("button","btn sm send","Envoyer"); sb.type = "submit"; f.append(inp, sb);
  f.onsubmit = async e => { e.preventDefault(); const t = inp.value.trim(); if (!t || !VC.room) return; inp.value = ""; VC.chat.push({ name: me, text: t, mine: true }); vcChat(); try { await GC.api("POST","/api/rtc/chat",{ room: VC.room, pid: VC.pid, text: t }); } catch(x){} };
  ch.appendChild(f); body.append(grid, ch);
  st.append(hd, body, vcControls()); vcChat();
}
function vcChat(){ const box = document.getElementById("vc-msgs"); if (!box) return; box.textContent = "";
  if (!VC.chat.length) box.appendChild(el("p","muted","Messages visibles par les personnes présentes, effacés à la fin de l’appel."));
  VC.chat.forEach(m => { const d = el("div","vc-m" + (m.mine ? " mine" : "")); if (!m.mine) d.appendChild(el("b",null,m.name)); d.appendChild(document.createTextNode(m.text)); box.appendChild(d); }); box.scrollTop = box.scrollHeight; }
/* Appel ouvert depuis l'appli iPhone, iPad ou Mac (Matis, 05/12/2026 : « quand on appelle ça ouvre le site au lieu d'être intégré ») :
   gestion.html?appel=<salle>&nom=<nom>#vocal n'affiche que la salle, sans le menu du site, et entre dedans tout seul. */
const APPEL = (() => { try { const q = new URLSearchParams(location.search), room = q.get("appel"); return room ? { room, nom: q.get("nom") || "Appel", lance: false } : null; } catch(e){ return null; } })();
if (APPEL){ document.documentElement.classList.add("appel-seul"); const st = document.createElement("style");
  /* Habillé comme l'appli (Matis, 06/12/2026 : « ça fait page web ») : fond de l'appli, pas de cadre autour de la salle,
     pas de titre en double (l'appli l'affiche), vignettes et discussion en panneaux sobres, « Quitter » laissé au bouton Raccrocher de l'appli. */
  st.textContent = ".appel-seul .side,.appel-seul .mbar,.appel-seul .mtabs,.appel-seul .vc-bar,.appel-seul .gx-head{display:none!important}.appel-seul .main{margin-left:0!important}"
    + "html.appel-seul,html.appel-seul body,.appel-seul .main{background:#0A0B0C!important}.appel-seul .main{padding:0 20px 20px!important;max-width:none!important}"
    + ".appel-seul .vc-stage{border:0!important;background:none!important;padding:0!important;margin:0!important;min-height:calc(100vh - 24px)}"
    + ".appel-seul .vc-sh{display:none!important}.appel-seul .vc-body{flex:1;grid-template-columns:minmax(0,1fr) 320px;gap:16px}"
    + ".appel-seul .vc-tile{background:linear-gradient(180deg,#18191D,#111215);border:1px solid rgba(255,255,255,.06);border-radius:16px}"
    + ".appel-seul .vc-chat{background:linear-gradient(180deg,#18191D,#111215);border:1px solid rgba(255,255,255,.06);border-radius:16px;max-height:none}"
    + ".appel-seul .vc-chat h3{border:0;padding:14px 16px 4px;font-size:12px;font-weight:600;letter-spacing:.02em;color:#8A8B91}"
    + ".appel-seul .vc-cf{border:0;padding:10px}.appel-seul .vc-cf input{border-radius:999px;background:#0A0B0C;border:1px solid rgba(255,255,255,.08);padding:9px 14px}"
    + ".appel-seul .vc-ctl .end{display:none!important}.appel-seul .vc-ctl{padding-top:4px}";
  document.head.appendChild(st); }
function vVocal(root){
  if (APPEL){
    if (VC.room === APPEL.room){ const st = el("section","vc-stage"); st.id = "vc-stage"; root.appendChild(st); setTimeout(vcStage, 0); return; }
    const h = el("section","vx-hero"); const tx = el("div","vx-htx"); tx.append(el("h2", null, APPEL.nom), el("p","muted", APPEL.lance ? "Connexion à la salle…" : "Autorise le micro pour entrer dans la salle."));
    const a = el("div","vx-hact"); a.appendChild(btn("Rejoindre","lemon vx-join", () => vcJoin(APPEL.room, APPEL.nom))); tx.appendChild(a); h.appendChild(tx); root.appendChild(h); return;
  }
  root.appendChild(head("Vocal", "La salle de réunion de l’agence : micro, caméra et partage d’écran, sans rien installer."));
  if (VC.room){ const st = el("section","vc-stage"); st.id = "vc-stage"; root.appendChild(st); setTimeout(vcStage, 0); }
  /* Réunion puis un grand rectangle par salon privé ; visios clients et prospects restent dans le + */
  const me0 = S.me || "Gabriel";
  const hero = (room, name, idle, menu, del) => { const here = voiceHere(room), mine = VC.room === room;
    const h = el("section","vx-hero" + (here.length ? " live" : "") + (mine ? " mine" : ""));
    const orb = el("div","vx-orb"); const ic = el("span","vx-oic"); ic.innerHTML = HEADSET; orb.appendChild(ic);
    if (here.length){ const ring = el("div","vx-ring"); here.slice(0, 6).forEach(n => { const av = avatarEl(n, 34); av.title = n; ring.appendChild(av); }); orb.appendChild(ring); }
    const tx = el("div","vx-htx");
    tx.append(el("span","vx-st", here.length ? "En direct" : "Libre"), el("h2", null, name),
      el("p","muted", here.length ? (here.length === 1 ? here[0] + " est dans la salle" : here.slice(0, -1).join(", ") + " et " + here[here.length - 1] + " sont dans la salle") : idle));
    const a = el("div","vx-hact");
    const R = room === "reunion"; a.appendChild(mine ? btn(R ? "Quitter la réunion" : "Quitter le salon","vx-leave", () => vcLeave()) : btn(VC.room ? (R ? "Passer en réunion" : "Passer dans ce salon") : (R ? "Rejoindre la réunion" : "Rejoindre le salon"),"lemon vx-join", () => vcJoin(room, name)));
    if (menu){
      const more = el("button","vx-more" + (VX_MENU ? " on" : "")); more.type = "button"; more.setAttribute("aria-haspopup","menu"); more.setAttribute("aria-expanded", String(VX_MENU)); more.setAttribute("aria-label","Créer un salon ou ouvrir une visio"); more.title = "Créer un salon ou ouvrir une visio"; more.textContent = "+";
      more.onclick = e => { e.stopPropagation(); VX_MENU = !VX_MENU; if (VX_MENU && (S.role === "owner" || canSee("commercial")) && !S.invites && !S.invLoading){ S.invLoading = true; GC.api("GET","/api/rtc/invites").then(r => { S.invites = r.invites; }).catch(() => { S.invites = []; }).finally(() => { S.invLoading = false; render(); }); } render(); };
      const wrapM = el("div","vx-mw"); wrapM.appendChild(more); if (VX_MENU) wrapM.appendChild(vxMenu()); a.appendChild(wrapM);
    }
    if (del) a.appendChild(del);
    tx.appendChild(a); h.append(orb, tx); root.appendChild(h); };
  hero("reunion", "Réunion", "Points d’équipe et réunions avec un client. Personne pour l’instant.", true);
  (S.d.vrooms || []).filter(r => (r.members || []).includes(me0)).sort((x, y) => (x.at || "").localeCompare(y.at || "")).forEach(r => {
    const others = (r.members || []).filter(n => n !== me0); let x = null;
    if (r.by === me0){ x = el("button","vx-cp vx-del","Supprimer"); x.type = "button"; x.onclick = e => { e.stopPropagation(); if (x.dataset.armed){ remove("vrooms", r.id).then(() => toast("Salon « " + r.name + " » supprimé.")); return; } x.dataset.armed = "1"; x.textContent = "Confirmer la suppression"; x.classList.add("armed"); }; }
    hero(r.room, r.name, "Salon privé avec " + (others.length ? others.join(", ") : "toi seul") + ". Personne pour l’instant.", false, x); });
  { const others = [].concat((S.cgroups || []).filter(x => cgIn(x.ch, "main")).map(x => [x.room, "Visio, " + x.name])).concat((S.invites || []).map(x => [x.room, x.label])).filter(([k]) => voiceHere(k).length && VC.room !== k);
    if (others.length){ const lv = el("div","vx-live"); others.forEach(([k, l]) => { const c = el("button","vx-chip"); c.type = "button"; c.append(el("i"), el("span", null, l + " : " + voiceHere(k).join(", "))); c.onclick = () => vcJoin(k, l); lv.appendChild(c); }); root.appendChild(lv); }
  }
  root.appendChild(el("p","status","Le son et l’image passent directement d’un ordinateur à l’autre. On peut changer d’onglet pendant un appel : une barre reste en bas de l’écran."));
}
/* Menu du + : on choisit le salon ou la visio à rejoindre */
let VX_MENU = false;
document.addEventListener("click", e => { if (VX_MENU && !e.target.closest(".vx-menu")){ VX_MENU = false; if (S.view === "vocal") render(); } });
document.addEventListener("keydown", e => { if (VX_MENU && e.key === "Escape"){ VX_MENU = false; render(); } });
function vxMenu(){
  const m = el("div","vx-menu"); m.setAttribute("role","menu"); m.onclick = e => e.stopPropagation();
  const item = (label, sub, room, title, extra) => { const here = voiceHere(room), mine = VC.room === room;
    const b = el("button","vx-mi" + (here.length ? " live" : "") + (mine ? " mine" : "")); b.type = "button"; b.setAttribute("role","menuitem");
    const t = el("span","vx-mt"); t.append(el("b", null, label), el("small", null, mine ? "Tu es dans ce salon" : here.length ? here.join(", ") : sub)); b.appendChild(t);
    if (extra) b.appendChild(extra);
    b.onclick = () => { VX_MENU = false; if (mine) render(); else vcJoin(room, title || label); }; m.appendChild(b); };
  const sec = t => m.appendChild(el("div","vx-ms", t));
  sec("Salons privés");
  const nr = el("button","vx-mi vx-new"); nr.type = "button"; nr.setAttribute("role","menuitem"); nr.append(el("span","vx-plus","+"), el("b", null, "Créer un salon")); nr.onclick = () => { VX_MENU = false; render(); newVroom(); }; m.appendChild(nr);
  const cv = (S.cgroups || []).filter(x => (x.people || []).length);
  if (cv.length){ sec("Visios clients"); cv.forEach(x => item(x.name, "Le client la rejoint depuis son espace", x.room, "Visio, " + x.name)); }
  if (S.role === "owner" || canSee("commercial")){
    sec("Rendez-vous prospects");
    (S.invites || []).forEach(x => { const cp = el("span","vx-cp","Copier le lien"); cp.onclick = e => { e.stopPropagation(); copyInvite(x.link); }; item(x.label, "Valable jusqu’au " + fmtFR(new Date(x.exp).toISOString().slice(0, 10)), x.room, x.label, cp); });
    if (!S.invites) m.appendChild(skeleton(2));
    const nb = el("button","vx-mi vx-new"); nb.type = "button"; nb.setAttribute("role","menuitem"); nb.append(el("span","vx-plus","+"), el("b", null, "Inviter un prospect")); nb.onclick = () => { VX_MENU = false; newInvite(); }; m.appendChild(nb);
  }
  return m;
}
/* Salon vocal privé : un nom, des participants. Les autres ne le voient pas (filtré par le serveur). */
function newVroom(){
  if (!writable()) return;
  const me = S.me || "Gabriel", pick = new Set([me]);
  openModal(m => { const t = el("h3", null, "Créer un salon"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted","Seules les personnes cochées voient ce salon et peuvent y entrer."));
    const f = el("form","form"); f.onsubmit = e => e.preventDefault();
    const l = el("label", null, "Nom du salon"); const inp = el("input"); inp.type = "text"; inp.placeholder = "Ex. Point Meta, Montage Locamex"; inp.maxLength = 60; l.appendChild(inp); f.appendChild(l);
    const w = el("div","form-who"); w.appendChild(el("div","flabel","Participants")); const ch = el("div","chips");
    PEOPLE.forEach(p => { const b = el("button","chip", p); b.type = "button"; const up = () => b.setAttribute("aria-pressed", String(pick.has(p))); up(); if (p === me){ b.disabled = true; b.title = "Tu participes toujours au salon que tu crées"; } else b.onclick = () => { pick.has(p) ? pick.delete(p) : pick.add(p); up(); }; ch.appendChild(b); });
    w.appendChild(ch); f.appendChild(w); m.appendChild(f);
    const err = el("p","err"); m.appendChild(err);
    const a = el("div","actions"); const c = el("button","btn","Annuler"); c.type = "button"; c.onclick = closeModal;
    const ok = el("button","btn solid","Créer"); ok.type = "button";
    ok.onclick = async () => { const name = inp.value.trim(); if (!name){ err.textContent = "Donne un nom au salon."; inp.focus(); return; } if (pick.size < 2){ err.textContent = "Choisis au moins une autre personne."; return; }
      const room = "sx" + Array.from(crypto.getRandomValues(new Uint8Array(12)), x => "abcdefghijklmnopqrstuvwxyz"[x % 26]).join("");
      ok.disabled = true; try { await save("vrooms", null, { name, room, members: [...pick], by: me, at: new Date().toISOString() }); closeModal(); toast("Salon « " + name + " » créé pour " + [...pick].filter(n => n !== me).join(", ") + "."); } catch(e){ ok.disabled = false; } };
    a.append(c, ok); m.appendChild(a); });
}
function copyInvite(link){ const u = location.origin + link; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast("Lien copié, à envoyer au prospect."), () => prompt("Lien à envoyer au prospect", u)); }
function newInvite(){
  openForm({ key:"iv", title:"Inviter un prospect", intro:"Le lien est copié tout de suite. La visio s’ouvre dans le navigateur du prospect, sans rien installer.", values:{ days: 7 },
    fields:[{k:"label",label:"Nom du rendez-vous",ph:"Ex. Découverte, Boulangerie Martin",req:"Donne un nom au rendez-vous."},{k:"days",label:"Lien valable (jours)",type:"number",half:true}],
    onSave: async out => { try { const r = await GC.api("POST","/api/rtc/invites",{ label: out.label, days: Number(out.days) || 7 }); copyInvite(r.link); S.invites = null; render(); } catch(e){ toast(e.message); throw e; } } });
}
window.addEventListener("beforeunload", () => { if (VC.room) navigator.sendBeacon && fetch("/api/rtc/leave", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", "Authorization": "Bearer " + (localStorage.getItem("gacolet-gestion-cle") || "") }, body: JSON.stringify({ room: VC.room, pid: VC.pid }) }).catch(() => {}); });
/* Messagerie en direct : réponses, réactions, « en train d’écrire », « vu », sans saut de page */
const REACTS = ["👍","❤️","😂","😮","🙏","🔥"];
const MSG_SHOWN = new Set(); let MSG_CH = "", SEEN_SENT = "", TYPING_AT = 0;
/* Seuls les derniers messages de la conversation sont affichés : avec des milliers de bulles, chaque lettre tapée recalculait toute la page (Matis, 09/12/2026) */
const MSG_PAGE = 150, MSG_LIM = {}; let MSG_OLDER = null;
function msgShowOlder(ch, n, then){ const l = document.getElementById("chat-list"); MSG_OLDER = l ? { ch, h: l.scrollHeight, top: l.scrollTop, then } : null; MSG_LIM[ch] = Math.max(MSG_LIM[ch] || MSG_PAGE, n || 0) + (n ? 0 : MSG_PAGE); render(); }
async function react(m, e){ const me = S.me || "Gabriel"; const re = Object.assign({}, m.re || {}); const had = (re[e] || []).includes(me);
  Object.keys(re).forEach(k => { re[k] = (re[k] || []).filter(n => n !== me); if (!re[k].length) delete re[k]; }); if (!had) re[e] = (re[e] || []).concat(me);
  m.re = re; render(); try { await GC.api("POST","/api/g-react", { id: m.id, e }); } catch(x){ toast(x.message); } }
// Qui a réagi : fenêtre façon WhatsApp (onglets Tous / par émoji, photo + nom, toucher sa ligne pour retirer)
function reactSheet(m, start){
  document.querySelectorAll(".rx-ov").forEach(x => x.remove());
  const me = S.me || "Gabriel", ov = el("div","rx-ov"), sh = el("div","rx-sheet"); sh.setAttribute("role","dialog"); sh.setAttribute("aria-label","Réactions");
  const grip = el("div","rx-grip"), tabs = el("div","rx-tabs"), list = el("div","rx-list"); let cur = start && (m.re || {})[start] ? start : "";
  let LID = 0; const esc = e => { if (e.key === "Escape") close(); };
  function close(){ document.removeEventListener("keydown", esc); sh.classList.add("out"); ov.classList.add("out"); setTimeout(() => ov.remove(), 160); if (LID){ const id = LID; LID = 0; layerClose(id); } }
  function draw(){
    const re = m.re || {}, ks = Object.keys(re).filter(k => (re[k] || []).length);
    if (!ks.length) return close();
    if (cur && !ks.includes(cur)) cur = "";
    const all = []; ks.forEach(k => re[k].forEach(n => all.push([n, k]))); all.sort((a, b) => (a[0] === me ? -1 : b[0] === me ? 1 : 0));
    tabs.textContent = "";
    [["", "Tous", all.length]].concat(ks.map(k => [k, k, re[k].length])).forEach(([k, lab, n]) => { const b = el("button", k ? "emo" : null); b.type = "button"; b.setAttribute("aria-pressed", String(cur === k)); b.append(document.createTextNode(lab), el("span",null,String(n))); b.onclick = () => { cur = k; draw(); }; tabs.appendChild(b); });
    list.textContent = "";
    all.filter(x => !cur || x[1] === cur).forEach(([n, k]) => { const mine = n === me, r = el(mine ? "button" : "div","rx-row" + (mine ? " mine" : "")); if (mine) r.type = "button";
      const t = el("div","rx-t"); t.append(el("b",null, mine ? "Vous" : n)); if (mine) t.append(el("span",null,"Toucher pour retirer"));
      r.append(avatarEl(n, 40), t, el("span","rx-e",k));
      if (mine) r.onclick = () => { react(m, k); draw(); };
      list.appendChild(r); });
  }
  sh.append(grip, tabs, list); ov.appendChild(sh); draw();
  ov.onclick = e => { if (e.target === ov) close(); }; document.addEventListener("keydown", esc);
  let y0 = null; grip.onpointerdown = e => { y0 = e.clientY; grip.setPointerCapture(e.pointerId); }; grip.onpointermove = e => { if (y0 != null) sh.style.transform = "translateY(" + Math.max(0, e.clientY - y0) + "px)"; };
  grip.onpointerup = e => { const d = y0 == null ? 0 : e.clientY - y0; y0 = null; sh.style.transform = ""; if (d > 70) close(); };
  document.body.appendChild(ov); LID = layerOpen(() => { LID = 0; close(); });
}
function linkify(node, text){ const re = /\b((?:https?:\/\/|www\.)[^\s<>"]+)/gi; let i = 0, mm; text = String(text || "");
  while ((mm = re.exec(text))){ let u = mm[1]; const trail = (u.match(/[).,;:!?»"']+$/) || [""])[0]; if (trail) u = u.slice(0, -trail.length);
    if (mm.index > i) node.appendChild(document.createTextNode(text.slice(i, mm.index)));
    const a = document.createElement("a"); a.className = "wa-link"; a.href = /^www\./i.test(u) ? "https://" + u : u; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = u;
    a.addEventListener("click", e => e.stopPropagation()); node.appendChild(a); i = mm.index + u.length; re.lastIndex = i; }
  if (i < text.length) node.appendChild(document.createTextNode(text.slice(i))); return node; }
function replyTo(m, ch){ S.ui.reply = { ch, id: m.id, who: m.who, text: (m.text || msgPreview(m)).slice(0, 140) }; render(); setTimeout(() => { const t = document.getElementById("chat-input"); if (t) t.focus(); }, 30); }
function typingPing(ch){ const n = Date.now(); if (n - TYPING_AT < 2500) return; TYPING_AT = n; GC.api("POST","/api/g-typing", { ch }).catch(() => {}); }
function liveFill(){
  const L = window.GC_LIVE || {}, ch = MSG_CH, me = S.me || "Gabriel";
  const ty = document.getElementById("wa-typing");
  if (ty){ const who = ((L.typing || {})[ch] || []).filter(n => n !== me); ty.hidden = !who.length;
    const lb = ty.querySelector("span:not(.wa-ty-av)"); if (lb) lb.textContent = who.length ? (who.length === 1 ? who[0] + " écrit" : who.join(" et ") + " écrivent") : "";
    const avk = who.slice(0, 3).join("|"); if (ty.dataset.av !== avk){ ty.dataset.av = avk; ty.querySelectorAll(".wa-ty-av").forEach(a => a.remove()); const box = el("div","wa-ty-av"); who.slice(0, 3).forEach(n => box.appendChild(avatarEl(n, 26))); ty.prepend(box); }
    if (who.length){ const l = document.getElementById("chat-list"); if (l && l.scrollHeight - l.scrollTop - l.clientHeight < 120) l.scrollTop = l.scrollHeight; } }
  const r0 = (L.reads || {})[ch] || {}, readers = Object.keys(r0).filter(n => n !== me);
  document.querySelectorAll(".wa-tk").forEach(t => { const by = readers.filter(n => r0[n] >= (t.dataset.at || "")); t.classList.toggle("read", !!by.length); t.title = by.length ? "Lu par " + by.join(", ") : "Envoyé"; });
  const hs = document.querySelector(".wa-head .wa-htx small");
  if (hs){ if (!hs.dataset.base) hs.dataset.base = hs.textContent; const who = ((L.typing || {})[ch] || []).filter(n => n !== me); hs.textContent = who.length ? (ch.startsWith("dm:") ? "écrit…" : who.join(", ") + (who.length > 1 ? " écrivent…" : " écrit…")) : hs.dataset.base; hs.classList.toggle("typing", !!who.length); }
  const sv = document.getElementById("wa-seen");
  if (sv){ const at = sv.dataset.at || "", r = (L.reads || {})[ch] || {}; const by = Object.keys(r).filter(n => n !== me && r[n] >= at);
    sv.textContent = by.length ? (ch.startsWith("dm:") ? "Lu" : "Lu par " + by.join(", ")) : "Distribué"; sv.classList.toggle("on", !!by.length); }
}
window.addEventListener("gc-live", () => { if (S.view === "messagerie") liveFill(); if (S.ready && !vcIsFull()) { try { renderTabs(); syncBadge(); } catch(e){} } });
function vMessagerie(root){
  const me = S.me || "Gabriel";
  const OLD = document.getElementById("chat-list"), OLD_IN = document.getElementById("chat-input"), P = CHAT_PREV; CHAT_PREV = null;
  const keep = OLD ? { ch: OLD.dataset.ch, top: OLD.scrollTop, bottom: OLD.scrollHeight - OLD.scrollTop - OLD.clientHeight < 80 } : P;
  const keepIn = OLD_IN && document.activeElement === OLD_IN ? { a: OLD_IN.selectionStart, b: OLD_IN.selectionEnd } : (P && P.inp);
  const mode = S.ui.msgMode || "main";
  const pre = mode === "shoot" ? "tg:" : "";
  let ch = mode === "shoot" ? (S.ui.msgShoot || "") : (S.ui.msgCh || "general");
  // Onglet Tournage : plus de groupe d'équipe, on ouvre le premier groupe client de tournage (le plus récent)
  if (!msgChannels(mode).includes(ch)){ if (mode === "shoot"){ const lastAt = k => ((S.d.messages || []).filter(m => m.ch === k).map(m => m.at || "").sort().pop() || ""); const cand = msgChannels("shoot").sort((x, y) => lastAt(y).localeCompare(lastAt(x))); ch = cand[0] || "tg:general"; } else ch = "general"; }
  if (unreadIn(ch) && (S.ui.waConv || !window.matchMedia("(max-width:900px)").matches)){ S.ui[seenKey(ch)] = lastSeenAt(ch); remember(); setTimeout(renderTabs, 0); }
  const sgEl = ((() => { const sg = segm([["main","Principal"],["shoot","Tournage"]], mode, v => { S.ui.msgMode = v; S.ui.waConv = false; remember(); render(); }); [...sg.querySelectorAll("button")].forEach((b, i) => { const n = unreadMode(i ? "shoot" : "main"); if (n) b.appendChild(el("span","cnt",String(n))); }); return sg; })());
  const wrap = el("div","wa " + (S.ui.waConv ? "show-conv" : "show-list"));

  /* Liste des conversations */
  const side = el("nav","wa-list");
  const top = el("div","wa-top"); const plus = el("button","wa-new"); plus.type = "button"; plus.title = "Nouvelle conversation privée"; plus.setAttribute("aria-label", plus.title); plus.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'; plus.onclick = () => newDm();
  const tl = el("div","wa-tl"); tl.append(el("h1",null,"Messagerie"), plus); top.append(tl, sgEl); side.appendChild(top);
  const lastOf = {}; S.d.messages.forEach(m => { if (!lastOf[m.ch] || (m.at || "") > (lastOf[m.ch].at || "")) lastOf[m.ch] = m; });
  const row = (k, label) => {
    const b = el("button","wa-row"); b.type = "button"; b.setAttribute("aria-pressed", String(k === ch));
    const lm = lastOf[k], un = k === ch && S.ui.waConv !== false ? 0 : unreadIn(k);
    const tx = el("span","wa-rtx"); const top = el("span","wa-rtop"); top.append(el("b",null,label), el("small",null, lm ? waTime(lm.at) : ""));
    const bot = el("span","wa-rbot"); bot.append(el("span",null, lm ? (lm.who === me ? "Toi : " : String(k).startsWith("dm:") ? "" : lm.who + " : ") + msgPreview(lm) : "Aucun message")); if (un) bot.appendChild(el("span","cnt",String(un)));
    tx.append(top, bot); b.append(chAvatar(k, 44), tx); if (un) b.classList.add("unread");
    b.onclick = () => { if (mode === "shoot") S.ui.msgShoot = k; else S.ui.msgCh = k; S.ui[seenKey(k)] = lastSeenAt(k); S.ui.waConv = true; remember(); render(); };
    side.appendChild(b); return b;
  };
  // Nomenclature validée par Matis (01/12/2026) : « Équipe » (Équipe Gacolet et privés de l'équipe), « Clients » (groupe principal, « · Tournage », privés clients), « Archivées » (clients archivés)
  const recent = (x, y) => ((lastOf[y] || {}).at || "").localeCompare((lastOf[x] || {}).at || "");
  const archived = k => { const n = String(k).startsWith("cdm:") ? cdmClient(k) : ((cgOf(String(k).replace(/^tg:/, "")) || {}).name || ""); return !!n && (S.d.clients || []).some(c => c.archived && norm(c.name).trim() === norm(n).trim()); };
  const pose = list => list.sort((x, y) => recent(x[0], y[0]) || x[1].localeCompare(y[1], "fr")).forEach(([k, l]) => { const b = row(k, l); if (k === ch) b.setAttribute("aria-pressed","true"); });
  if (mode !== "shoot"){ side.appendChild(el("span","wa-lab","Équipe")); CHANNELS.forEach(([k,l]) => row(pre+k, l)); pose(dmChannels().map(k => [k, dmOther(k)])); }   // onglet Tournage : pas de groupe d'équipe (inutile)
  const cli = cgChannels().filter(k => cgIn(k, mode) && !cgHidden(k, mode)).map(k => [pre + k, chName(k) + (mode === "shoot" ? " · Tournage" : "")])
    .concat(mode !== "shoot" ? cdmChannels().map(k => [k, cdmClient(k) + " (privé)"]) : []);
  const actifs = cli.filter(([k]) => !archived(k)), arch = cli.filter(([k]) => archived(k));
  if (actifs.length){ side.appendChild(el("span","wa-lab","Clients")); pose(actifs); }
  if (arch.length){ side.appendChild(el("span","wa-lab","Archivées")); pose(arch); }

  /* Conversation */
  const main = el("section","wa-conv");
  const hd = el("header","wa-head");
  const back = el("button","wa-back"); back.type = "button"; back.setAttribute("aria-label","Retour aux conversations"); back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'; back.onclick = () => { S.ui.waConv = false; remember(); render(); };
  const ht = el("div","wa-htx"); const isCli = ch.replace(/^tg:/,"").startsWith("c:");
  const isDm = ch.startsWith("dm:"), isCdm = ch.startsWith("cdm:"), isCg = ch.replace(/^tg:/, "").startsWith("cg:");
  ht.append(el("b",null,(mode === "shoot" ? "Tournage, " : "") + chName(ch)), el("small",null, isDm ? "Conversation privée, visible de vous deux seulement" : isCdm ? "Conversation privée avec le client, toi seul la vois" : isCg ? (mode === "shoot" ? "Tournages, partagé avec le client" : "Groupe partagé avec le client") + ((cgOf(ch.replace(/^tg:/, "")) || {}).people || []).filter(Boolean).map((p, i) => (i ? ", " : " : ") + p).join("") : isCli ? "Échanges de l’équipe sur ce client, le client ne les voit pas" : (S.team || []).map(t => t.name).join(", ")));
  // Clic sur le logo ou le nom : infos de la conversation, comme WhatsApp (participants, médias, documents, liens, recherche)
  const hav = chAvatar(ch, 40); hav.classList.add("av-click"); ht.classList.add("av-click"); hav.title = ht.title = "Infos"; hav.onclick = ht.onclick = () => waInfo(ch, mode);
  hd.append(back, hav, ht);
  if (isCg){ const tm = cgTeam(ch, mode); if (tm.length){ const sm = ht.querySelector("small"); if (sm) sm.textContent += " · Équipe : " + tm.join(", "); }
  }   // membres, message privé, médias : dans les infos (clic sur le logo ou le nom), comme WhatsApp
  main.appendChild(hd);
  const list = el("div","wa-msgs"); list.id = "chat-list"; list.dataset.ch = ch;
  mediaBegin(); const msgs = S.d.messages.filter(m => m.ch === ch).sort((a,b) => (a.at||"").localeCompare(b.at||""));
  const firstPaint = MSG_CH !== ch; MSG_CH = ch; const lastMine = [...msgs].reverse().find(m => m.who === me);
  if (!msgs.length) list.appendChild(el("p","wa-empty","Aucun message ici pour l’instant. Écris le premier."));
  const lim = MSG_LIM[ch] || MSG_PAGE, shown = msgs.length > lim ? msgs.slice(-lim) : msgs;
  if (shown.length < msgs.length){ const ob = el("button","btn sm wa-older","Messages plus anciens"); ob.type = "button"; ob.onclick = () => msgShowOlder(ch); list.appendChild(ob); }
  let prev = null;
  shown.forEach(m => {
    const md = new Date(m.at||0), d = iso(md);
    if (!prev || iso(new Date(prev.at||0)) !== d){ const dl = fmtDL(d); list.appendChild(el("div","wa-day", (d === today() ? "Aujourd’hui" : d === addDays(today(), -1) ? "Hier" : dl.charAt(0).toUpperCase()+dl.slice(1)) + " " + hhmm(md))); prev = null; }
    else if (Date.parse(m.at) - Date.parse(prev.at) > 3600000){ list.appendChild(el("div","wa-day", hhmm(md))); prev = null; }
    const mine = m.who === me, grouped = prev && prev.who === m.who && (Date.parse(m.at) - Date.parse(prev.at)) < 5*60000;
    const fresh = !firstPaint && !MSG_SHOWN.has(m.id); MSG_SHOWN.add(m.id);
    const line = el("div","wa-line" + (mine ? " mine" : "") + (grouped ? " cont" : "") + (fresh ? " new" : "")); line.id = "m-" + m.id;
    // Photo (ou initiale) sur chaque message ; l'affichage ne la montre que sur le dernier d'une suite (« tail »)
    if (!mine){ const av = avatarEl(m.who, 30); av.classList.add("av-click"); av.title = "Voir le profil de " + m.who; av.onclick = () => profileCard(m.who); line.appendChild(av); }
    const bub = el("div","wa-bub");
    let nm = null; if (!mine && !grouped){ nm = el("b","wa-name",m.who || ""); nm.onclick = e => { e.stopPropagation(); profileCard(m.who); }; }
    if (m.fwd) bub.appendChild(el("span","wa-fwd","Transféré"));
    if (m.rep){ const q = el("button","wa-quote"); q.type = "button"; q.append(el("b",null,m.rep.who === me ? "Vous" : m.rep.who), el("span",null,m.rep.text || ""));
      q.onclick = e => { e.stopPropagation(); const t = document.getElementById("m-" + m.rep.id); if (!t){ const ix = msgs.findIndex(x => x.id === m.rep.id); if (ix >= 0) msgShowOlder(ch, msgs.length - ix + 20, () => { const t2 = document.getElementById("m-" + m.rep.id); if (t2){ t2.scrollIntoView({ block: "center" }); t2.classList.add("flash"); } }); return; } if (t){ t.scrollIntoView({ block: "center", behavior: "smooth" }); t.classList.remove("flash"); void t.offsetWidth; t.classList.add("flash"); } }; bub.appendChild(q); }
    (m.files || []).forEach((f, fx) => bub.appendChild(attachEl(f, m.id + ":" + fx)));
    if (m.audio) bub.appendChild(audioFor(m));
    if (m.text) bub.appendChild(linkify(el("div","wa-txt"), m.text));
    if (m.task){ const gt = el("button","btn sm wa-task","Aller à la tâche"); gt.type = "button"; gt.onclick = e => { e.stopPropagation(); goTask(m.task); }; bub.appendChild(gt); }
    const tm = el("span","wa-time", hhmm(md));
    if (mine){ const tk = el("span","wa-tk"); tk.dataset.at = m.at || ""; tk.innerHTML = '<svg viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6.5 4.5 10 11 2.5M7 9.5l.5.5L14 2.5"/></svg>'; tk.title = "Envoyé"; tm.appendChild(tk); }
    bub.appendChild(tm);
    const col = el("div","wa-col"), brow = el("div","wa-brow"); if (nm) col.appendChild(nm); brow.appendChild(bub); col.appendChild(brow);
    const rk = Object.keys(m.re || {}).filter(k => (m.re[k] || []).length);
    if (rk.length){ const rr = el("div","wa-re"); rk.forEach(k => { const b = el("button", (m.re[k].includes(me) ? "on" : null)); b.type = "button"; b.title = m.re[k].join(", "); b.append(document.createTextNode(k), el("span",null,String(m.re[k].length))); b.onclick = e => { e.stopPropagation(); reactSheet(m, k); }; rr.appendChild(b); }); col.appendChild(rr); }
    if (lastMine && m.id === lastMine.id){ const sv = el("span","wa-seen","Distribué"); sv.id = "wa-seen"; sv.dataset.at = m.at || ""; col.appendChild(sv); }
    bub.title = hhmm(md);
    line.appendChild(col);
    bub.ondblclick = e => { e.preventDefault(); react(m, "❤️"); };
    let lpT = 0, lastTap = 0, moved = false;
    bub.addEventListener("touchstart", () => { moved = false; clearTimeout(lpT); lpT = setTimeout(() => { lpT = 0; if (moved) return; try { navigator.vibrate && navigator.vibrate(15); } catch(x){} msgMenu(bub, m, ch, mine); }, 450); }, { passive: true });
    bub.addEventListener("touchmove", () => { moved = true; clearTimeout(lpT); }, { passive: true });
    bub.addEventListener("touchend", e => { const held = !lpT; clearTimeout(lpT); lpT = 0; if (held || moved) { if (held) e.preventDefault(); return; }
      const t = Date.now(); if (t - lastTap < 320){ lastTap = 0; e.preventDefault(); try { navigator.vibrate && navigator.vibrate(10); } catch(x){} react(m, "❤️"); } else lastTap = t; });
    bub.addEventListener("contextmenu", e => { if (matchMedia("(hover:none)").matches) e.preventDefault(); });
    let sx = 0, sy = 0, dx = 0;
    line.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; }, { passive: true });
    line.addEventListener("touchmove", e => { const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy; if (Math.abs(y) > Math.abs(x)) return; dx = Math.max(0, Math.min(80, x)); col.style.transform = "translateX(" + dx + "px)"; }, { passive: true });
    line.addEventListener("touchend", () => { col.style.transform = ""; if (dx > 60){ try { navigator.vibrate && navigator.vibrate(10); } catch(e){} replyTo(m, ch); } dx = 0; });
    const dots = el("button","wa-dots"); dots.type = "button"; dots.title = "Plus d’options"; dots.setAttribute("aria-label", dots.title);
    dots.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
    dots.onclick = e => { e.stopPropagation(); msgMenu(dots, m, ch, mine); };
    brow.append(dots, el("span","wa-stime", hhmm(md)));
    list.appendChild(line); prev = m;
  });
  const ls = [...list.querySelectorAll(".wa-line")]; ls.forEach((l, i) => { const n = ls[i + 1]; if (!n || !n.classList.contains("cont") || n.previousElementSibling !== l) l.classList.add("tail"); });
  const ty = el("div","wa-typing"); ty.id = "wa-typing"; ty.hidden = true; ty.append(el("i"), el("i"), el("i"), el("span")); list.appendChild(ty);
  main.appendChild(list);
  const down = el("button","wa-down"); down.type = "button"; down.setAttribute("aria-label","Aller aux derniers messages"); down.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  down.onclick = () => { list._stick = true; list.scrollTo({ top: list.scrollHeight, behavior: "smooth" }); };
  list.addEventListener("scroll", () => down.classList.toggle("on", list.scrollHeight - list.scrollTop - list.clientHeight > 240), { passive: true });
  main.appendChild(down);

  /* Saisie */
  const form = el("form","wa-form");
  if (PENDING.ch === ch && PENDING.files.length){
    const pv = el("div","wa-pend");
    PENDING.files.forEach(f => { const c = el("span","wa-chip" + (f.url ? "" : " busy")); if (f.local){ const i = document.createElement("img"); i.src = f.local; c.appendChild(i); } c.appendChild(el("span",null, f.url ? f.name : "Envoi de " + f.name + "…"));
      const x = el("button",null,"Retirer"); x.type = "button"; x.onclick = () => { PENDING.files = PENDING.files.filter(y => y !== f); render(); }; c.appendChild(x); pv.appendChild(c); });
    form.appendChild(pv);
  }
  const rep = S.ui.reply && S.ui.reply.ch === ch ? S.ui.reply : null;
  if (rep){ const rb = el("div","wa-repbar"); const tx = el("div"); tx.append(el("b",null,"Réponse à " + (rep.who === me ? "vous" : rep.who)), el("span",null,rep.text)); const x = el("button","wa-ic"); x.type = "button"; x.setAttribute("aria-label","Annuler la réponse"); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'; x.onclick = () => { S.ui.reply = null; render(); }; rb.append(tx, x); form.appendChild(rb); }
  const bar = el("div","wa-bar");
  const fi = el("input"); fi.type = "file"; fi.multiple = true; fi.hidden = true; fi.onchange = () => { addFiles(ch, [...fi.files]); fi.value = ""; };
  const gif = el("button","wa-ic wa-gif","GIF"); gif.type = "button"; gif.title = "Envoyer un GIF"; gif.onclick = () => gifPicker(ch, me);
  const clip = el("button","wa-ic"); clip.type = "button"; clip.title = "Joindre une photo, une vidéo ou un fichier"; clip.setAttribute("aria-label", clip.title);
  clip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5 12.4 19a5 5 0 0 1-7.1-7.1l8-8a3.4 3.4 0 0 1 4.8 4.8l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.3-7.3"/></svg>';
  clip.onclick = () => fi.click();
  const ta = el("textarea"); ta.id = "chat-input"; ta.rows = 1; ta.placeholder = "Message"; ta.value = S.ui.msgDraft || "";
  const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-4 16-4-6.5z"/><path d="M12 13.5 20 4"/></svg>';
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const go2 = el("button","wa-send"); go2.type = "submit";
  const ready = () => !!ta.value.trim() || (PENDING.ch === ch && PENDING.files.some(f => f.url));
  const setBtn = () => { const r = ready(); if (go2.dataset.mode === (r ? "send" : "mic")) return; go2.innerHTML = r ? SEND : MIC; go2.setAttribute("aria-label", r ? "Envoyer" : "Enregistrer un message vocal"); go2.dataset.mode = r ? "send" : "mic"; };
  // Hauteur = contenu + bordures (sinon le champ perd 2 px à la première lettre et la barre descend)
  const fit = () => { ta.style.height = "auto"; if (!ta.value) return; ta.style.height = Math.min(140, ta.scrollHeight + ta.offsetHeight - ta.clientHeight) + "px"; };
  ta.oninput = () => { S.ui.msgDraft = ta.value; fit(); setBtn(); if (ta.value.trim()) typingPing(ch); };
  const send = async () => {
    if (PENDING.ch === ch && PENDING.busy){ toast("Attends la fin de l’envoi des fichiers."); return; }
    const t = ta.value.trim(), files = PENDING.ch === ch ? PENDING.files.filter(f => f.url).map(f => ({ url: f.url, name: f.name, type: f.type, size: f.size })) : [];
    if (!t && !files.length){ if (REC) recStop(true); recStart(ch); return; }
    const rp = S.ui.reply && S.ui.reply.ch === ch ? { id: S.ui.reply.id, who: S.ui.reply.who, text: S.ui.reply.text } : null;
    S.ui.msgDraft = ""; ta.value = ""; PENDING = { ch: "", files: [], busy: 0 }; S.ui.reply = null; TYPING_AT = 0; GC.api("POST","/api/g-typing", { ch, stop: 1 }).catch(() => {});
    try { await save("messages", null, Object.assign({ch, text: t, who: me, at: new Date().toISOString()}, files.length ? { files } : {}, rp ? { rep: rp } : {})); } catch(e){ S.ui.msgDraft = t; }
  };
  ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey){ e.preventDefault(); if (ready()) send(); } };
  form.onsubmit = e => { e.preventDefault(); send(); };
  if (REC && REC.ch === ch){
    const rb = el("div","rec"); const tm = el("b",null,recLabel()); tm.id = "rec-time"; rb.append(el("span","rec-dot"), el("span",null,"Enregistrement"), tm);
    const cb = btn("Annuler","", () => recStop(true)); const ok = btn("Envoyer le vocal","send", () => recStop(false));
    cb.type = "button"; ok.type = "button";
    form.onsubmit = e => { e.preventDefault(); recStop(false); };
    bar.append(rb, cb, ok);
  } else { setBtn(); const emo = el("button","wa-ic wa-emo"); emo.type = "button"; emo.title = "Smileys"; emo.setAttribute("aria-label", emo.title); emo.innerHTML = EMO_SVG; emo.onclick = () => emojiPanel(emo, ta, () => ta.oninput()); bar.append(fi, clip, gif, emo, ta, go2); }
  form.appendChild(bar);
  main.ondragover = e => { e.preventDefault(); main.classList.add("drop"); };
  main.ondragleave = () => main.classList.remove("drop");
  main.ondrop = e => { e.preventDefault(); main.classList.remove("drop"); if (e.dataTransfer.files.length) addFiles(ch, [...e.dataTransfer.files]); };
  main.appendChild(form);
  /* Flèche « derniers messages » toujours 12 px au-dessus de la saisie, quelle que soit sa hauteur (téléphone, réponse, pièces jointes) */
  const placeDown = () => { down.style.bottom = (form.offsetHeight + 12) + "px"; }; placeDown(); if (window.ResizeObserver) new ResizeObserver(placeDown).observe(form);
  wrap.append(side, main); root.appendChild(wrap);
  mediaEnd();
  const same = keep && keep.ch === ch, held = same && !keep.bottom;
  const older = MSG_OLDER && MSG_OLDER.ch === ch ? MSG_OLDER : null; MSG_OLDER = null;
  if (older) list.scrollTop = older.top + list.scrollHeight - older.h; else if (held) list.scrollTop = keep.top; mediaStick(list, !held && !older);
  requestAnimationFrame(() => { const l = document.getElementById("chat-list");
    if (l){ if (older){ l.scrollTop = older.top + l.scrollHeight - older.h; if (older.then) older.then(); } else if (l._stick) l.scrollTop = l.scrollHeight; else if (held) l.scrollTop = keep.top; }
    if (ta.value) fit();
    if (keepIn && same){ ta.focus({ preventScroll: true }); try { ta.setSelectionRange(keepIn.a, keepIn.b); } catch(e){} }
    liveFill(); });
  const last = msgs[msgs.length - 1];
  if (last && !document.hidden && (S.ui.waConv || window.matchMedia("(min-width:901px)").matches)){ const k = ch + "|" + last.at; if (k !== SEEN_SENT){ SEEN_SENT = k; GC.api("POST","/api/g-seen", { ch, at: last.at }).catch(() => {}); } }
}

/* ---------- Salon focus : travail au calme, ensemble ---------- */
const FOCUS_TOOLS = ["Premiere Pro","After Effects","DaVinci Resolve","CapCut","Photoshop","Lightroom","Illustrator","Canva","Metricool","Meta Business","Google Drive","Mails et appels"];
const FOCUS = { on: false, task: "", tool: "", people: [], vid: null, radio: null, sound: false, vol: 0.5, timer: null, mode: "", end: 0, loaded: false };
function focusApi(body){ return GC.api(body ? "POST" : "GET", "/api/focus", body).then(r => { FOCUS.people = r.people || []; FOCUS.loaded = true; if (S.view === "focus") focusPeople(); renderTabs(); }).catch(() => {}); }
setInterval(() => { if (!S.ready) return; if (FOCUS.on) focusApi({ task: FOCUS.task, tool: FOCUS.tool }); else if (S.view === "focus" || !FOCUS.loaded) focusApi(); }, 20000);
window.addEventListener("beforeunload", () => { if (FOCUS.on) fetch("/api/focus", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", "Authorization": "Bearer " + (localStorage.getItem("gacolet-gestion-cle") || "") }, body: JSON.stringify({ on: false }) }).catch(() => {}); });
function focusDur(ms){ const m = Math.max(0, Math.floor(ms / 60000)); if (m < 1) return "un instant"; return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); }
/* Ambiances et radios du salon : uniquement des directs YouTube en continu (24 h sur 24).
   Un seul lecteur pour l’image et un seul pour la musique : changer de paysage ou de station ne recharge rien.
   Si un direct s’arrête ou ne répond plus, on passe tout seul au suivant de la même liste. */
const FIRES = ["mKCieTImjvU","ITBtNXd5WJs","9xFr2HRttck","-5k7kSe8xck"];
const CLAUDE_FM = "https://www.youtube.com/live/AUQKjgKQF7w";
/* Paysages en image ou en vidéo en boucle (pas de YouTube) */
const FO_CHAMBRE = "data:image/webp;base64,UklGRpRLAABXRUJQVlA4IIhLAADwVQKdASrgAlAEPmEwlUgkIrMtoLNo+mAMCWlulpy3le07J5I+jCu97wHPg8pgAyoO8HfU5fdocxUrur+l4uSAlhb45HSd8lOeRwP//51xTnS2n+4/44BfGfzb/7+iz6d/sdsr9F5nNf1ht7hH/X44/t//BpTfB8cvIz0DeQCec/3/239kH750YP//92f7bBUayE0Nwkh7CaM6mH/2COWx2EkQX31jW/Hsu349atmPD17/aG/7Eg9YFsAwxOtRHAxVYEtGIDjF4vYzBDuSwAqlsyCDcqy9KVUAQeaNHx6hHf2q8bPgBF6AKPIUDx7sCVjFG7/IlTd64pqACP5TlEnbEBgX2D1gWvx61bMg9YFsEc+qDHxxjvmReVsDyOt+HvSuz0Dj5dO56UD5WnXK+WZimUAQesC1+PWr9DH6LZ9huY36CiEUEgvetRQGPLXcwL+zUWxU9jmC+lhVC1rSgWvx62VERx503f8LFWO+Hs0qjdlGO9dEkvUXG5rz6dHp+gJ5H8+kPf5BrpC+0Wmxy4esC1+PWyWyD1gSzGRxZGJJ5MnJLjsnX97gBXOqcll7Upv0nNtDn04CJ9WeM8KzRAIH2QEHrAtfutmUHWRXnJqSgsgXsK1xJnKxXz8ZcFDeDn/fLerSVgCmdxx3UgExeGyZM/uk5+FVAEHrAt4z61a066h0aaC8itzhVhQzs5ToAbBitN26qVYNnddS9OlQg/q8PbV61adKZOQ2IBbzvnTIor/tPJBcR9TeAYje0xhhkd+gYq+kKsPQQBJEXIDGVIwHZFyKucM79EwVWE1fLTIPNGj49atmQeru47zbxVf9mB1qREy4N1g67IoX7W+Ogps+6+Pnr/AOZ6U5YbZ8xbikC4MSEZS0WQz0INY7kD62VKCgWvuQoqpEQB/FWWHXmjktMVJUAqsOZpVDxaXx/HcePHDhcAxQbmioq8LQ6+HrY2JYqwgO6AWvx61bMg9YFp1+VPP415FiEAW7RtFJLFpSqLMfoIQkYgQ6ZeNwpO3h8XGiRv/RFJTTM3wo9HpGvU2QesC1+PWIpUMRG+AHrLgSIbD/s0wljTma4czBhB10WYCCMfI0gO1NuWYPf/JfulK+NAZaggOtmQesCzAwkDNJeKyhN7huyo5Dj9XiUuHdVPsIiCuEEfEssnoUwoa+wDB3hDI0Lkl64Nw86eY5wlO1Ud0bsY09H1wUJdCiKzS/iwBPLykA3faUCIXuefyOCdQZdftYIpnHMjEsS5n+aGKJi7T+STwPcZM7xojdf5gwAHIR1D+nCRqzvLDOsv8Ep/bsRFdqyb8aOhH4oZFikGLtkbpIXgpLyHnudrqzf6JU71gavKQcmrsDvivahm1aMCv/ZkBMFqR+TzldvqF5OegoSmXq5N2S/taMCil7XG4m0jgTNsTB9dSHfXQUoUKKh5vtl2fuDV1egpKK/idZU1y8gnOe3jGrQMTSYqWQzTT8KLXZF/hBjJmQz0kucFI+R36KvodfOei3K5U93cqCcC0gy4k+nQ4/jZgWmoFy5tUC5Y0p5wyIbZ3e7OFKbi2WymFb37pZGGBnzNNKSJImSbceg/whSmTIovO4Idm2a+YxW84gVrX7SbQfrT1s/iUPUI8fdlLaI8UKhfVSg5tsN3FDOA7F2rMcK34Q4j/Kd2PBSBHDk3A238tCiQqtDsBOhDXk/pQ/mMJPug5Gno+BRchSlp1QOhbQqnzYwj2zeKsa0MxXvkTHG7rKI39JZvfbHaf8sR7ufsEqYvARwe4zzuRVYPMKz0VbtA/Rp7ZkKO8eWTzyd+ukRZuNaxrpFJbsx2a3x77TW5yzopu1R6eZExIkOqcSA4p+IOjM7DP7OiybUljoHKp1Ni8mRs2AlIhGubOHwx8QWy/49Tfv5IeKHjmBeR5iFuzK0GxnG7O/WE+CB54P90OqcvKJR+2hISzPNASibKlXkeGhuHzsArPpPnwRpI68/shI3WKa9XKTYAT3llsL85SRXSYtPk5GTvVJjCoGsrZdo8kSRC+Yg7oYs7wfKxye5YvRdbo4xQfRYHARCdZSCQhrSG6EZSfDtPdlBVl3gPr76ixIvhljDcFldjUvjRN57cEbrjPvDz3ukKbWG2+bXVuOfahBeSBigleSPsqKjrkpyDkxIO3ENR2rJEgkP7F3txFuxJCwteVrSEaCU4aI0hI6SU0A+8dpMFfytDitMuTtOKQHC0hTkVo6daviiOY/1dL6yE6/TMrXZBLzUPpCywzw4dFIvu8AAkiRTcIetm8AF0iZ3wKShzGqg2JXC8n0ynoPE1fx+GWQUYHE6BK+Mr7bjotdFitZO7bdix0ufKVUB7Qzb6WRDCQLZxeqxhmQQeqCv5AWZLcy3LLJE6TA1KCsV7Y+n8PakedGFcLJjraP2Khw/S8u8GmT3SNmm8lO/v+PGDKLVqH58pINdyOe+rWSlUuzsq5yRMToGkfdw3YUqW+Fpnqmt/1XM06trFvyuIsCj8rHEhFQrBOh+RNjDt9flQdzrQmxfd94hH9B+48St4IUjLD6VO3zYKAg9xbRBlp9nG9/s2/BdQ0zss2u8kSPtt7EAHUnHw+dYKPRNj89fsw1N9hTMCan1J6e6CvJiNlL5q/cv8y79D+b0OAGqxDQPmk/FbAcDx5dGq0+GWEPFyKmUH6Iqw7vQ1DItIup3sNHyxYWh3TToWFk2I+uthepz19KyTdeiap+F22RrLaq62ycu+N/N9OosTp4mWRiMHIuwiqjyHNsvoDJOyp+Hx9FsydfvaQ93jWEohLE96MvBHl6XAJk/ckYY3YX/8JuwVJWoCNp7Z6fZDStXFbPGJmeqqCTf2NegdkUjx6Br0VokDAn8RXoiXuDvaM5CkhYh8We0yK3QuAaPjH2OmmMbMR+bfkPEfZQzNEJ52+bW7epZMFRwpTjsUFahYlh5cerxqmV55uVY/l6+cK5xaAUnsC25MwCFwcDfObnFjFZ7it3mQmpxq7XNGySpGpk+Zc2udt6DDWhxpyOHipTqOwUYMIz0/BZHLdnRqxw5ciwAKYqsWze9aBrNFL1xwcHR7eaUk4yelfe6MegRrENp/Uz7AbvUJ+RdRvRE+FIyh45RKRdLoi8VN/eAobqG6NuyukXwl2yRHauv8/0pgu09zp4HOm14gcilvMp7HkWA5MkJIt8DO2qhG/IIA1b0iU25+p6/DOPSgBZHgerS7UEQwOLA8YgaZumG3D7KVpIuAOBUdqZBUdaEdiYmquhT0Vg5cVxHXgQp9yuj+ZjdQRNgtlLjWbBksI0q3uOmVJEvR8rjZqJdn2RkF3yHgWy8icPEQWcEJCcQek1eFpuaBsMTq2Gf3K/XW/BC9HPwiPjG6omM+63J6J+JjYmzaYe0YwBTjI6NtxCpgLEeCHghikIrv/7pXNYIuYtknX7KOX8DZ90CxHbD0HIeARG1U07PBRDaZswHdWmc46NvOKtneb0qZo3ZZF18ickeIHTLpArM7WlHmpfWvJqsmWWtYyCgmI8ch8FCUT/LQGDz7OL3FeONHcx/riNmtqHHzY9qm24mZ8Yys/yjeSf9fFCNK+JYwuNyMla9SSPEbb0jpdxpvKbHlZnNHbueqMJ28qnjIih94c4jgQfYBwwq598RrO5mE1JGWLCMjjCnIaWFh+DJoKbDDAFDOl3ZXu6Zy1TR0VqIvs7tYHx0GygHg383el1uxlOTvocuHXIGtuWKlmLLb6HEE/FTutX6EfHMjt/kwNvNB9xEt9EjY2ozz/tEnrDYcE16fAx+cdm1Jp0FzpkDKSskOPgAbIwVnmn0lYASn9EzoTY+s8M/heFU40EkAHJIHODvbuIsHswzAVyqhRzSw73m1GKJK6akVGZbfaQAhJGPCF8QSZAkUY80kkhpn9tfdA39KkmQRQvu+zEilt6YDv07AJRVD5d4PdcXldRdSi2Us/PmFbgv4GUp0ddvLwPJ7FbfMi8UHL/Mz+WKQFwgrWyCE8eWbtvDUI0OcfhPRw7WrHSGDUVfT1w8/xWsaObtSCT+55037HIedC2MLpZxmSYzKBT/FS/IehP/eKtGtAinern6DaUTnNhXaSZBc/4Z07/UWq5GhyXRj9zOgGP+pX1M00XaVqmLq7fO2L/ppbzvVxPtPzZAUeIrS+NU+nGk8c3f7Wsk7YIN1gfUih/+Tkw1f40iKfK8xtZiKg27zogd4fPVCQQRnWyTkQ7xzw1dWgGTKpN7XvL51rhHiTowQRoW3U1T0z8BaOpI5nCyk97JJhexkGZRLM923Ja/rHTdtzbrfRjHid9Oge05cdWwBRgiknDeDE0q2XWPBWsvB1nMO+W3FEbPVM/VEwTjsRkSVYQzD83KxM2OGXIuM34KoO+3IFIwh5+X/yWaY1+SjL5fu1xNexHwoxZ2X+U2jxwol+5vzQHr3sLuHgcRQGjrwiVpZ5A/1N5NeO6CmJgdCJFUmQ+zCm7WpEWbob7ubXyoJkBd5xL694DqdabRZU0Ly3VFeEQi5N8jVQWrlcc4LzvDGcEEUGU0mmGJIfT864VHjcQ+1gqeLB9AXSyPNVcClFt53TYcXhAjtCbfgNo6ItrzlOhZvw26wc8r1ZnXU3vG+J5GMlfeAO/mdzUzyxxEARW41rMOkRAZnUUYD+6J5j5uEbjuK0af+Ls71lEl5xT+E6su2FtOCZnge/qB9x5xIVR2kdosDwO7guCCteE44Xpw6o3beyBBiYNYoFJeQYeMAHCZrAx/yKTDZLre1YuEkNi6znwrrJ4l5nHVAeGpsv+R8qt8VR9haSyEZ6KH53DVHw4gev6lSYmIeMEQhTm++4ehbFfkcJD+5pETZiKvERmFcR+dP9Gpb5iOenq6RH8PsQg6kHDW10p8zGigpcXW+xfCtoFKETXYeLS+r4EWGHrmaR7s77yQK2sH4a5aN6HdSkeDr+pboStW5IvIC+kCRoEbNXdL/srCGX00R/NgFA2hO4mZDC92DppntEb0qVmYcB5uRrbk3rcWTqB3YKrt3fogHHZ3jf1XGl5waTtUoE6hnmSInWQVm5JwnVqx9Wr/Uctct99YioqFJtL9cmNkOVj8BF3ItB+IwEG2SXtqJlor6Xk2UpuULuytNbZmyhBVQsT9pDekGmuaOkVUTlnGdjde1WywEx70vPpDqxfqkHKMR5agU9zW3ii9EnR8Vrx+xCoR5IRva+5HBL5KJL+wPtrXoZK+jGJBcGP9Me76w5Yq+PL9cPerzDV3t+HGsNBLLqnJB6XWTIJXaFNNnuVmDCeXF4Z9nIPvV3BMzT9orcCpjiT45n23ZyyWQEcHNBF7+dqjMvDBqIvz7WkwjB01pdKsiN6F4JwfkZVWGfijLbf7WUKCGKPLS2i7X4EjP0LCNBmQHyS2Y2tmJuufzjxQPEW2xJ66N7aj1Y8n4bNrPTi9wzrb7eAKXHaA3F7XTHtwk7ASwd9JXSqkO2Qls1Ajdpl1MIgCRV9GIF5Ul4mEsBj9OfkkSJKZrbhK5c716E6G5KDJwFBhJa3rQyRZRBEYQZTXmVJ0nqxTNDfClvmrtnc3xfe537OZPbcHEFtpep6rKw8ZXoio7RLJkurT0majcWpQYHgOwhcf/ABLDtv9Vl+UYm7GfC1yf0GqPInbHv6alO801iEccnQ8zo538AKXVsD8IeNRdg06NYAg9Zo268YYd/1l4pR5kxmV64wDvrYgUQQjYgV0HrA3qR4y3EhMYPEEvoW36YK9GOQ96a9dEGGe8OcR8kD8kiQ7A5xQLKwJE9olwiRUqqv2DjRJL7S7IpwMLSnIs8bgXX6HLujRkO5BCQU35AOOSdStrsFQQyiH+qRCQvC0000WsQYzI9wJt9H3xigu8nIvM7XLcCb5PwGrNe3FvEnsxdpv3GK4EPDAEFQT1LmkXzAYanKeWbw6hvmE65je3XIrCRdr3VDk7/6fOkqVOdxZERIBohJLQVd1jJAMjQ110OBQice8l+aqt8Fqeoq8tZup5CWw3WQenQwYZXfoxwCiIKYkcVB+pHe7fhGjvtlGkfL4CUDSi6MWWTSXZj9SMHJFDLbBCYv9rWkjUMVsjiADDkjRnaGV3RXoqr9WiUKc4vhzHoALh99hTGT0Aw3rAp1WQ8T6euTuaVFLZ66c6tXTOcyuu4y8RjTdQcZmTLeQ9k9UpKrLLUeF5BnoJuWsYf9q0d0j+7Q3t04aI1YEeCaT7ebD4PO+vQIT3owOl6Qztidh9atklEL+HFJdNfZwsotCmFoOYomr68NYVhRR6vRx6SrrG+ca7dQOQqoIdJb8brEJ790TCR7EHsRtSxPVrVqKrCy7JKKmU8Y9Zxf3frI0efMFzLpn4S/YtH6HTzKIPWB8C2KtaXLmPmC/gZR9qQakRjxqbbIIeLKhyNu8hWIRJ2JIe2ctadsgMTZQP7C8SAZAMRAAP76QiYzDWtYTnr0BAqdGt6E7aIhRvTkTZoQlOwtAgGq7KT7WgYaKPTcHh87RCVdG4OzRv4or8KGyFlCadCQ0v0nGBuhcs55xlrw+6T47ftLt682YfE44BdSqfqBQam56yKNVjSg11A5eBVxNDtgSJHQB8WE7l8j63Q5dzbyGN+AdRBUESkOh0+VFm7ZOweGGACPORwyaqgdyE9EKFEj2YmZ8kswaGpNGvsj+zNvcn/GV6l8fwAd/Jj0FlyYaINeIw/njl2YMUL1ljrS7rR3bjAqoyewoNjvMsDKSmF6TOEcClYpGr3aziqsbTrYdVmTUm8LkC9GIvEQJLh7e/yAA7UH8eAA9rViU270FQRq2lDnVpG0K949wXjyzIwCXT6gOU6gfL18pmQ+/PsU5VAVn5cVG4HUKi7iVFwv56GXTgTsgJSPbw3PkqSxZBbh9xgCc+B/ZQLE3Y4KM3+C6lwhEFOdcwAPXL4AAs4fL4uBOj6Ictso5kDsyl49UW6L3tS32MQ4ol4JqYAGz4ghI5WMoc/YTI64J0sohdL0Yjp4DMTx5wjSEda3XnVvv/6qBAC7xxOM5OXRGBPlaCAHT8sVvx2r+/wQIr4vOIsnAf+56LMABz8pRDdB0wD9gAkaQDTXhCeXLM8/uqbHZr4+2lnFK1r+Hcdvl5EpGMycW+1CsrMB+lQxkfc+r7q7SzT/5revPjV/LsnH059yvzFlFxXq52gDeZKmy2zbr8FosXGo/nW3+cplKAIJayeAP0D9KnbfjyYppP3T1fdS23eAABLhVJzu8JyBwkTgptgBpRhZOyd7k+A+DqYAY/HLiOEuCWic+C896qZ4+mkpwjxDd/gPwb9s9y24w/bL7wQajRvKIVn1N4C/nY5AUF/wfVrVnBfYl+09GPANh5RbmbKJNX77bupd4mX4X6BDJMXjOZfU/eSGUIAAOqKgJC1eAAplB8MZodFvomoU4mfg1OfL7hidrhDlY0U6UOlCmBPNtO3p72KFVtFBIDYUxFrbzmZBFFsOkIJoXEbF7Tea3HjaWlgBaF1BwFOBEb+idMszlJ4IMJ4Smxurs219/LsU5HLzqgjPEPEQaPuOAJjCCH64b/C0Cc0pDtzwlnMPE2FdjDohnMAA6LgA0KR8rJHMyQPuLEynzJaLuGANJhAZRIXSnf5UqLl8Mi3DqfQXwda/HnwqYGk434PoOWsYOZyGe3AkleV1fpaQ4Aw+eKh4nb0knaepAKm9agNxXm6sbiCDhSAm8/OWErdiTT8Z/90amJiYX5m7IhMQAVhgCEEijD4jY1Ye7ET24FvFbRkFGUr3KkCU1mO0UiyPcuTqACGNXcNrZg944gwwj9kSX08WfY/EI+sFI9xFGse89b4Tpe3NdI7BhIU1sRmCE4+acC2gIXMkMOfdkbqQEbK3QWiUmk5XpCesKtX4JdjP3bEQQKWEZXUM6xAAyZnvkAso4wAvgIT9KQc4pv74Msn/yim0yUCynFeVfhm8ZR27axqvTozdcHv7d8fygkQN8Gvrbvjz/r918UFQLIDF33VQSrKI9MbAGMpnrH8UbSy90uBqAUNlljfDy/0A9tUJ+uYGl0myIt9nGwsx85pKPbP0cgZCef1Vs2ATDjNKIZ8VeWeGs+ZuRyKyPpNYp8x40E8koKcY9uv5C1sMeZPFy9QitSw8pDdaaWuAxZEQAAQt2T8wT3IqW1GSQjIv+Bh355APh44wbV4WsevnUACtxHm4jobIYPezdKPHxuuzIn5zzX1TT661fZyNN0C0RGyajp+FMRpBb7Agh7n1HDcxs9vGzQwzJhZqUcmk1nimEx4GDgtZ8alkL7uX9NpolW9f3RCzatTDZM8J/xglny52MAD542OCYcTouwY3e5MF21UQEzq8clPjQkJjFtaocPveJ26hxH1Cdo778xANVU7M8wpRgUOz1Fe2+KvNFsRhaAEFlCJSYcouAAAGdW3wBJ7WAwQ48/fjjE1SwS7GxTmYR4A7TkC8tDhNFx/Bvk7354O35zk0DJvojwdofxGA3LoFs4xyFWHZu6VtH3ysXfS354QO9zJhMn3jaVqUfwk3w2b1V14uwSyqqCjl9ORjLqsAlgmDUBRQeAx4PnwCuhubpB+ASKo25EO+tHzzG+CxekL2vcKB8Gayxq/LQkcgeayISQVVN98NJMdDXpqx9HB/iLhReccfQs3pG7F7diPi6OojUC1STQhH+cRaM9UQVgFlAAn20AAAjcrFgPkax2xivIQd/GahOoymLRBM19pL1vrKEx+IlF2AJexzIlbPx85GvzF99/7HDkqow++/xCtQgdubycxSiNq8wqcrHkTYS+12u85PRKVioj/skL0PcJSBLrmL9EATZMrYC9zXcfzgvbRXbZCgZ+ZJ1rIqE9n5n/1QsCT1q76o+neNEFq9PVqzOoZoe+6/BSHDPZQLOUb4hNhbwPtB0Vg03SK+vY0vETOJ6lypqUC9A1xLUKvJn+a8huyjnZwnty/kD6MnOYcsnbaoP3faG84OffCAAAFKCJvNpRdQQL7gcLjXUMmz4oWPBCATM31HjlwL8BYcRv0t5XRHT6/czVbx2tuMA6m1eAkNcpU+88lX8Z89wpaEPKPYI7lfmbxijlU+Z3TVS9R9Hcl3aS5sHw4i44L4Hq4D2F+q6UZ9a9pfIhh+7FZji4CdNQuBrnLeJ78Z5Ovg6RjKItMlzKGoRPG9bt97Gqc/ADaxRACYjPvJltysT4gTH3Ihjy5pPyBjI/1SuLTfEgEmkAJ5uS5HKC5d+0AhODYzKPNzjrUIa6UrJqQgKw43G2k6/VcvMSttBe76iP566ukdztVfAMEt/QMzA7YDCrJpApGLvzb9NReXFajHjhSTWbblN7OulYHJZ6U2j4A3hWUS4SEsVed3ZVJkvuuwntG3oKtkl/M6EgracCKVbJSouFQ/E7LxVCCpYDlRJSZ6BiXMXMYN7HlrQW6vH4L9z19nXVdy2GLA6WPVWQiR+bNYZWCOC5NmIwx6Okh9KqOXU9/VUoTccOFFWKQy1bNhKGoWGnDB8SW3krpDrMatjJA7AnKOHl3sSU9R1irlipyYCgdwfAzQ/wGcvvXRjqNiehJufzxPh+3digWDYtWfxE5xb3OD4zXoyEX/r6XCL8QgZyAWTm+oyWP1+GmTtu0aSeWK6E/YgjHiIioKhR+cFc/vvwWNPIs3EyjSpy5UEzV+kAVhnDeLGptIaA2wWbT8sHu0leYT5zYovYy6KSIvEL/MadKRRWK/Ub/eyIa2Hdi9TaXyJzOaqd6lrXRGEW97TaNeJO3JaPip0geTmrdS2Mp22zGzlmECw40sJnT3gDLJn6XvnuPEYSIWtK8yb8hasJxv4WW9jjRrsSNo3kSDvn4mS1r7dgyJT8ifoKNp+J0Z/KGaDWprSg8A3gNkHTQknLilmha+xHtZdpf4MdfJHcN00jQD8y5mANOtqnFo4MrJQaX93ktYetAGc+E1Z5V1sAbOUfwMTE/HIKri5LeCCy/r/HG/SWCMPMjvnyQ6QzA4g0vW3th0rpvrwzUOVIsEJzto49aOT64ZG1hKKY2erVUYyyW3fFw8jH3r3Uw9ZrAUjUjRZcqlDv07BLQANi4Axg2gtFthguD6nXEthavGMDayUKu4ZLpDQYtwNiuKQ3Ufn76w+yWg97WGPHmAfU7SwdjcgRcfXVfrGB8ErbH+2H65XKoJb2MY4oPO/nBdw6BVmMrIR9rnmlBn4TC4AhiC89aPJlvvz1x+fJOrnzkoEB+eJbeMVSLtehsQR+IJ2gXpRaIblFBJlxRaszTwWPXEhFvP6FqH3XW91UJfsAWs6OxfSTX8zlig8LbGorRHgw6OoBtWUtKA2WRLrZ9dLKLaEwyMO9tiDc6OLAlHOXM1b3oN+rCCy6vkuqTZpx//+mf93qR8BlxSdmko6q7Y5pIPLn/zUNCvH1HLvxuhNrFEmC9Ssm1K1Jd4UBGJ+v3oTPl6CME2r3q4/OhizWpGu84nQh8EW+drUh1t+DaMBtRNmtyonvWKgwUFJhpgMmeh1R8CxMR6KP/eb05QfuJZOPdpPZLaCH2+JahSyN2VLuyyCLyp1F8Ya00Lv2+bh5KVkIIqCb7fyVy2efuCHyJpiS0F4UKjSm4ursBTBGWy5iaTwPEEmRUqFQ3XheeSbEtE0IpQFlFHJUaOap+cQPx/fX0TGFxXvSa1jHjHitTUMZaCDUr9gLKDIS1s90Iz5tyrDGn7oTRXJSEt25h1VK7VQRVC4rli60/XyMe4QWq7g2sKM5P//7V+w7yDwmGCL3aMen9jCRUMbEXSg2g4qAie4E85vgXWa1a/sTWutVUgQkl/9bxtSwvQHQuDYC/bKWsuMZgDhfuh/gPEPRKrLWOF7+qybE82/ng3jJIO9+4K8tsVbKrEJhEkLufnIFJG7SRN9sFNeiuMjSrw4zCYjUa/0ZyOPqJ1LyB1rf14IPlcKy/gCVZpt4CEi3EbANYJ7UbCeqOIsvuyqQosYarwLcg9IC3h3XT8xjwaFDNTmgIWuuYHgJMSVHTFPzHg4B1LE0kUVMufs5mpFNFHZSkFi5BnDAl1D57g0lK15vqw4ShfzM+vdcN5U5kiAVPg3Not/MBf7Mbjl2Jeb1vayou24KfUdIZNFYi4xMt90yJb/lJUxXSQx55gqfVDguqYEnlTsLfM3DIDl0y/6z94BwRTNZFRFItDLrcv/wDXSBXXaLEaO1pVyMg1dvu6aeXUdGexh5/LhWo3k+zX2xotmQg1uyfIU3GMrlzlF7kyLnaS5YepE4y8YfH5Z6ZaIoTAiOaVPZKS3ngCc/Xs4giEo/55ZzCZdST2zPYByrgPh2T2zg83AVoVNI2ma+VuuW1CoO4GZaB7ZuJBcZXRUmAPlXR1vius+rfqxiFzJlglFRer7tt3Cy+3mFLVaEhDEpSPgbSWcZUAt5n5uYFrZx+Ws6IiTvw6khY+b0QrQewDFESqiKKwd3xDdwUl2ACaYMudkPOncOFpf+mSAiNYq5D61q2WHKH+jClsnG/fd3/EJ3Kt6KGgshJ/VAGW5CogrK5LYbe+RFmSzLIQr3UN2W7aW3c/FInzxpNa/9VvIWP3b4F1F3ojev4FFisII9DRjEjHK2eLbcB1Uop9o4/o7O7n5h2hCzbqlHrJarKqH3msV3AfamDyUr/wltxXXBQ82WjIMN5GurjvMXt7zmUGU5irjcjVwh/ZmJRBvOuLC87lY8hVEbvjkbyreqC6K2I3ksrMwIdyrkk9hhQXeIV45qq1mHyPDuu2+RZnze9ParbaXiGFsKj7iyvzEUQ0VzpCLfb97YUIcAZ4Dw1WXv5Jaqu/OeRN82/VjBuiQYIsIBeqHyMPRdLNDO356UT1M0uzXYan+6SFlOl3R7aCUs53MfGVUOShDPTykrlq9R4i9WKw+vmlEJTN4lCd7msP3vOJlPxFxKvkQdh/wbHzQ1YZCYli7fzMjPEIGVS6jW2pGGLO6aIg/KWPET55hPhXF5mBSMGF7ggPeZqChdhQ7HG+H1xqdGjBTUn6mSwp1PPekyJc4dHucU7AKvUBnAZLjgHsMHhAAipze9F2delYgllAnw0H0zDYMClHKinDa4n5O/wpFBmBl9kiYRTLIa1e5vJsvMo74mVqmwjA+ktCyspNP0WzsoF/BOZLsdyRPvz9KfwHP6f4hf6wgmoEf3gZ2wCU9v7PbxThh3znwyS1ROkRtNsCH+Yo/0esVkEh1jC7dk8rSMbWYU3Cogng/DH1zC2yytit62ZQmRJV+mPVJgSeCwEa+dKXY46W3cJDkGOWn+jKwrGBDsnHgKuGK22uMWLEMfgivoUK9rTZdoMRCtKetOu5jEZblVD59tpiZHTlrQKR2cKBd+PCvi8pWI4ybS+TavPb+YXfPm7z7ydPObv/H5EG9g/OtZsUvNM602FwKvXcVT8++qpqMmw8TgAg78YLwYBz73OJRHLioa1R0FlTfkwIpNBL0nn3NcM3R30+bQHDTlNpd99nxPBQEzhRQitJA3gL5yXCwDFCcOEZW70hpIALflkpMIOKCFUZt2F+HJhTMiM89KR9gsVAMla0l225/hya2v5IrOdJv8mzd3dLYj2I38Nx1vbI5RJ34gGqGLkYDM/bENx/G71Ujiu97gs76kXfk7+SXHNWKKj/eoTDeo6KG23Hak295sOsTJmSpoXTXxfF8TmZWM2IKzUzddzId23ssG46hQnTaErB3MccinRkkUXXrahizBxv8IQuAw7FahrLrSsyT2cvSHBCzT/lTk4c2IsCIj08ErNMU7BEt2F2J3ZQgzBFwzXLRjrr2zVkB+qrlCefTruBSIew2FCTz0Hu9erblt5SyFkJFPftrVDOl2AAPtwMghrR92J+20eeKovwoV2wSOHOeyhKCCYg+3TYfuM4/kRnbX9SQF0ARth82e2H+qGcbdPaa7Hb2gOLRyDwpMa4UXjNDPi+0s9qeQLpP5Rt4NxoCLnrL3AGgxskcuuNa0M7RgOTiziyh5L25O9up3SKgYGJLGwIG2hbLifqQ2s3A2hNgoAVvjBuAnNuiDxHHb+AzhwXkgrzZu2b373422UkrOfKzwxfAGKbbPwPKflIfk2UuJOn0y79eZWThHcVqLjOTfe60mQVDbykvIqEKrCd9bvaw0/RyiMhnKcSloztYYwir3ikxcIt4eCldFjX1tcdCCH/uzsyoNLzBbNc8FfIG9OFfkmDLddHThMQMizUf5NirrFAv764tmt1u1glg5HewW/FHpWWeh27/BcwQ7QWUZ18bZofNYMMATtmxsii55DaKijEfUXRjB2+lgu+e4yU37warHkW9Rr+/DujPW9Mxqrg9JZg+8SiMlrY/DVNuL50s4ItilHotki7zQmAMVccHMZKpIYGktviu/vVbKcOFvYNtbYaE8HyWZvfJgj/5t4ra0f3RYBmBmHX3UXpTZxLojcnICdN8aJSHUWUj2G0XWa5IIN7EtBazXpKIjSu8ziDzDSiCQW/Fk+0TJfYzV24O/kmv1sOF7wMEZZxOz2SVJukEKo6xw8zqbF4Pw7ooQNWUHk0ABzjUVLkvkAR+KnPcA28S8YZ3tWU0OU/FtivJhVfC+avGct1UD/8jBvb5mprCWMYUnG8i9Lb0YQG857I5o3UAz3dWQIoIPXImtBZRKfqBWQ3s3pcTSW0dG0rqvCeFCCqMa1JhlrEE6vZt1fPWwI4T94fm3v+JfdZOd2Tx4+NjiTqHCTfmOCzH1ejfKtHc3n+PrFTGGFCdQhmaawfMaezYFLRtn/LpoEroxNZ0earvjEzzEUoU4Chw3FqVejGH645J8DjWRo6ky6syanI8FxUE20v5KSHrMKHgtIczRYe1M0DacIGK8jWKmRjYiodF2vO84HFUjGBp3qD6vw9cLi/o6rz/+W40Xg0bLOtxmdJb04ZY17X2UhU0Go1Boh8j3jrYtlF6v9PzRZgPPt/Jis0jBRWjGHrGTA8TPVtl8ko/ASwxYltPPSpjP+4OeK/g2fm3URtBaDNtMMDGoguYcBAiM81Fi2X7cunlP9LvYmNQpPlzCBj+b6MIi+IodKal84bOhMP8EZFIfVXaVEiEkpjmIDQ8J8CvyLnRvfxbrzk63WS3FJJTKogJhwurEk0IIDgjxNyLcl8n0HpxNZ9nFeI1RbQ8knvupWuQ6vcMRM63+ssjK8B5bPfZOG53RmZ0a6ijr0yCIWbk3roIs2oifSQE7GvvpCxo0u+fFBxvSYQl0B9AZwBhQPdafT7YUpvd9xLSA6dO9Dz2FY0JuV+q2xMKNgmSkTArUogMPAAp7IpulsRMGwFT0NQQ+iWnOPv95kMKApuj+maZqo+jY6fq3GEYuI4UVWsNO3a4p19VSowCnQcCHIl4iDHArh+tTS7FecRjZJunBJmYSlt26OfH+bqKj3FCNuoHwYh5KextjnTFGTHbsqG62SVuUIgc2wmQdLyvCk5mGkgOLustXvF1kBjvh9m8XZdxBYeML01zjvSezyVMkbVTIEtFY/cF0Ny41e+AFMSumrUVE7x+sJFNM3U7DGmWbxnYkWo9r7/biU4IrOf67YCOQBHav2RS/eQ8kTmYiIlyyiuQvqL2vU8QpONnm6Gc7dYMULMr+dwcwV9l/7kDxCvvgC8ZjeCpFXW3ymQZ3O6gz9MdclirNeJhw/C8ZWyvXZxmH12Qlv/rY5URpL0c6QwAM2XLLDq/rWFKxpVDK00g3dJR/Xa1/kitD4XejJRhjSfds//KDXvxx0mPvnKHec10vwQshQ4mwpdCZuxWalIi7UuXc2EY2QCN5QsK5kGMxpPwFRqTBTnCVJXNdpJ+aAngs2eknWa5aWkWnKG3m3t6S7NPPNzo0Y72+3nM9hAkNZa3P71Cmkcn38O8TdEorz/FgbrMmqvKCO1nSYuamloxy7xBsAERt9U2UW0nKLV31mXRI4aE8Id8+Q6mD4Q+kJaLQyjZzYCwTpSa2fvVuZRdT4FZ/8X3tV2ErSY/4uSt6gNdqBaDZRu8KFRgjEOjWd0O/GJt239CPfyE49/OMkIwqRLK3usvYMV625Jbs3/dHSv/MgkdhD6H8YptQtxKNGmdWnabE1JrHtIy+T4ud4rqDjrczK92XJQu+D+KW0HNYfk34RtQHMUSxhlCDCRTkZIA77jKiqr0cCCapJdmwg/V8DsXBqp2UU5KYggvJRkaqKShu4yxwDlhD0259x+V54arQwWBQJbaDSma447QFDKNACqqWUoBouVu3t6f8ULlU4mSt0Bd+ZjD9d9+d+Je+xXh592IYAV2ONopxacliCAMSFaJvuEoxJbs0ltmz8vkgrb9zwKjP7XsrDHV0z8xADlftaIStlXdehn+PojfJt/eK3Wb2IRaaqTQtMwvEwxZNXdwkcV2mkragooDTKaiwXX8Fu48p8nWIJJkPaN/LsP3YnYa/1+Xvxz1tvzRXea5AYdmTi0YIuC1E/zz5QGaev03+/DZQMJg4l2QrdttMra7d1mH13Yo/vdsoGG+6hYw302LH02HD3D3Nyv8BGFiH+AuXoed1LN1fX4R5T0mrcynAfIMWzqBOtMid5SFdjUWco8VQEOXorrU9oF+XDPgIhGsYFN56JGnPqR3xxSrRw1jbYKCLHQbEH3uBu0PMSiPkkDTu89BzLtBHh6TdsyuKddLKH0yEPCPmb5oKgpnJsczNNHdjpujWf1BDBIGPheu+fegvSz3uCTIPFFu00c9LydjxquGDVT4MlphcEbFfhoKi9dMF2f7ct2DE5IG8fvHvRbpky7ga0VvBoEKDwlMJPCqUadv47gfLkT2Q3mJmoRmrZct+ZSxgQ63YFJSjib/kr/jmAXlkng96UCD4pboxxZ4W/43xo9LEFFmaQYSK0Fxj5FzrBKxUalhBITVVkDJOi3qDoj+kxK/OHv5SIuUv+HgjaNcDSxCSKP8aoN0P/SeYwbNIewjlCbw8QK6E7vCLIm/KqcSW4V+960UK1CIZUwoPAuajR/8mSLpiuYMNuCBemAmk4qEQESpwfhxo4a+R/s92WOz2irkVgScop2t4M/BIZUEfIvFnKkxoYcnl48kElEnzjRng5rzANURwXhwWIXFrMM8DguZ1JGibrNWPNIMBBaGUdWzrKb98678N1zuOS7/MDwnQO+SypsAWKxB2MuGawnPtTiDlMF6KOlMkXnzIsNX3j3hj8u2ByiCjeuACY+TsuypGgiFdTt/oWW6BuArnMG2b27gGL1WkNLghLZKXZt3vjRblFinDymp0pn1eHaRwTduZbSS8k1P6ziZv3qWqHWbHGvlAQR2OlM5xIw46ef9XkUIrE+9k6MwtMAEPmuRYeEg2K0G2YO7cTLGrkTGZG0vOgmPv7w8lkfBvznKhISJDVFbMRMi3si8CjWR1J1kt5cxua4bGi63gd6Hm7sqktl2JaOoVT6wGB3KHA8DmsfaotzhrK1mCoMv4te+Qz6URWhADTNzgdA+ERGrT3RbxG0QSixq35BgW7OlrXdQBL47fUNVEmiNNkp21OWHj74JGYtKWuFRBDEy+F/b3qCsx9gXt9hyqcob4qSL96ijoqNXdcBtQr3iit3J2YAXnlJD6DPKlzS4WcmkRujM5dgvlCspGkE0Danz/YgC0rB5jmFMPhlcVGL+clUZsT3e3sWhJvGlxszSoaIRF1SQy0lpRJDxhcTjYC2Uo44fHrW1qWUW4JHP4hAqIZs0JshlFpZG33k7gbFTElYzLbRX+urQWNAHGfLRsrVSWztJxQuq0fzv7N+UrHGCsYvBXWxMlVIFeAcHZ3k6F/A6MB13ICIdbX0lQM2s+qknKKG4duruRsZqW7HmwwNBu5D28NuXvxuLSOIHGVHXzO/fAQom9BkcPl90/z834KvBMOqELY0QQ7XKvNYkUGiJ7d3Xp//tv2dPgujdFVuq7mcUgMv3m+uoinSLGeTk069/C78nQedDP5S6gpqHQ6009I9f2GiI75Qcg498kvWyDoI0cDBNSIH2sAOZyX70th4hW1eelKaxhIfbw6V0YnvvwQ0GIlwE0o1Lqottt2FoskbVopdyyscPB3heiIiy+GdbdBY9LSCWv+cymVXmAECApkQvgCI42yNbYHW2AaDlUB7zr8ozSs+nEIn4wbT7V/UbCMoE0t+B0fPlOADsnyQrhrfYG5s1x43OluNStlBUEC+u5zrj1dyI6+KkLytTY8KKE4RBW+P7DTG8czlXE4uSx95H9PVkcmjfLZpQBNAFnnAl9olQCKiA4he7ZzH/HCROyIXE9Bzp9TU2OH4mj7eeeMtTzUiVIIJ3l3fuENFRvECbvdGYAkYw2H2XWhYK7Yn2QZ3mn81bj2UJ1Q183W9ehNBqRblyIItQCzBt/2yQuoaSn6vKvcggllmuRChs9UBozwHxCbg/Et5QjDcPHrKPIK8/k6orfSNFMeVVmGGsKuNRsaKAxAPcnMP6o/FRbYEJTnR3z7a3IIjSd/1O1pmYKHg5E+wdnxxCBnoftfHY27FljatfvpTcgkAgZ5uUrxCnlaDSY8tUKXS0j/+e1wzTlwk1cd1edgzVn0VXSU2Y30O3o1BWZsfdp9ZTQ8C120JlscYM7fJVzmSYyt4SabxAfKX76t3y7KfaExvthYLu3rhLZtBLwrMlpSHYvMqXAWNxanRklFA/BadKNY5tK45JUCTEi8i7+/S2fepdZB1eFCfHW9qhnM8fBr0ORyKNEn6PEiYFcriHhlATj4TOVRRpX8WUKMYQsag7VLY1lJplX3xnMdMLleU5uvhUG7/VhljxpovGw40c0RUwMPpnj1PEipdzUh5jsOelJmLAEdrRwDt1pTYVgsMQBQtAotIflEmS/6tmuhK6tWnbpVmxpw/v1uuxNfK+ay+1N45u+bSGpTEj5UxJyLsUZLGQy6vj1LWPfDFNk6aaI0QOJpAFkal9IzTl+6dhKft9mXyVUV6Qr2bNjvMF69nf4NoaJZ/6q8VsDiDIkyqJX0RAW19lZuXswiEftJ0ZHV8VY0A/DhlNEI4eIf9/OGss9EfEaPfluX0RLU4O+OG09Mm9fS7Ii4Pbg0LHia0UzTONQtgP2h+1o42+0TmTaocdJcyp9kEhR9FQQlFeV1LAVDgtvm8EArq2IKnLyBxch96cFh3b3XTaJSvG8VysSWLq51uEGuinZkKAFs9/TWYvNlE1TippuW7ajaYtZL6C3H4+88xmqOxzlCvElR0TkDLuO2KZzIsVlZpDimD6BuI9PwByDhH573fOawy2KKwJ4MAGJF1U2MFSrJBOA9mIUy8NM9a63KCxyEwC5x9jzz45FEj3my1LOQHJ5SKOxcldYghGFcVwIuc0TcfxKSa79v9+zk1KoMtC6pKFt/XuzAQAe5v1JMgWie02NdCNNoBhg4t3Xl/hgySIn1/4eZ4VY3cLmeXyck0TOYo4LDhBoFv0JMd/mLyRW7xmyHtPQ4LUaAtrOSFfQkRXYjKAtGFDQiSc7HPkuqOz7KwCm1EB01tSEde4MR+tluWuJY3AbAE8eQ1RoHievBikeoG08ow21UZGY3ggnp6r58jCrA50qHj6mevYSCRe8EftzoGFBHUnV6wLWqH5edqlOxaXBid+Dd5RcrrhrQ0JLc9lEV+fYTGfbfJy9o43SxmsNKiRmfIk2hwZ2BJNOarn2J33uJPBsOXJqAg10sfDhOiMBo4TONpDs/sWQVgfOc+80WK62KxpZYWHM5Vala9lXtWEGU4hlfPC0Ov87RwYp9L1+0WnWjPplrkokTbd4ViVbru8yUiBDXfurIIv3V+7r3awyMV5JFZZPBRJ0HN5pd5J+GOU9i/lRQYFpwSYYBF9eOvf7QSq4r6DDvycVRfLqdFiqxzVMy9qkkcvX650lXZNd4DrI643AB170e7Fkn+7W+eebzT/qbVqlQ33q5wYaVTyIL0icyBk8LZ4slXFZuWmgN8sjnZO90DaGK8nNeqjY5oQyEvioMpYQMm74x57FX8z8Spym+KhsWS8hpnvsFZkrOQBJkkYFBW8x//Kyxb+kuYxdzj7S6mBzg1QxmwlTQqZ9ZtlPTRXBO5N9ZygBNbvZt5nCKFa49jhDV4lqtff9wBh1fPjjL0pOwyvtgyHnX+94Qff4cOlJDMx1YMCWJ7k1Dyk84+j1lyS4xHljNRTzybywW1mSsJD4tSGtXTNKucLBhUN3+/kbut0/0hflIGSeGSpC2QNT6QmwMxwn+ApXPzzIcgKPHHjpGyCt5yMS3xkxv45fwpW9iuJ6x9F0DC/kS8iSbbQbqui6GRlgoDKiuyViNKvpjny8rL0VQV/VelGZf9NyoKZCZkV2TrVtsfuWfVOzPeGawdQAkh46ZvhbIGlmpqmz6GpGuXm5AvUWY+NbDHZMCdj18FAooe+63XrJYJG/eTEu7bjR3WL8eIGIbdn+1FE3pQ/FbRxdcbqg44P7QewxRo6CvFLGf4wylW7x7haAEdW7I5Vqbk81xLhGvdI7jDpB1MpxfoLCrFxyQ/J47t4Lj1S0I0pA8TQf8FmzmW1g1UpF3gXRPGeCSpe9QWgeE5S/bg8ooyf+F3KQiG9HApktYykDMdc7oHc+dxk2rm5IkfCPbAGMWi7fO2PS0d16vDKZVJRMXJD682tiJKQrOscL+jxrUS2eKc/xHCRhxl809+SG3+47ziLbniJob4O/7sxfKwPSGpdPZ+IQhGxkNLJDqHgbqWEXt0/ZkIzorEIjfVT1QvDPKgyEP4xW2bGYJjuMUhbnJNcc3V+FwNnzM2SKgdtqW1k2n9ei6fvFC37JZEtKIeOhWVx7DXiV/larslz2wtHo5cmRbT5M79yr6bZ7XC/edMRYLG5kdlAGRSHJbTDWIX8Gn97WuhIe8gPAdh4Trh5VceJCrQoV0I/bvU9ng5d4c8HI54UoAu0OujKZpkvBAt++oYLmFLTodvrgMGMxcWPI+FDlJwAdAOrckEgrnG6Hm2TjOWB31AXw9JIEUnFxgoFC865IIC4VF6+OGNnS4U7gbfHNhanDBr0snT+fJP03mFzaf6PxK7FCZI/9kvWVCc36s3Iga7TfEayEFpgxz/8MsQG664pmUtx5wMyn9kFH8VsB22Ptz6UV40npGoj9+c4Xw97nllJC4zket1Oo60yZvW2b8g9e/YENZ1A62B8dFnfSS8ROx1VwczwLMuzwYtTOlsQQ5BoWYsY6qu63PY1GfGa8frabsjuNxULz86jIc/y4Z0mQyGCiu1BvOTkA4hfISPt/cQfPx7TQd7wVkLeYJrDvH19gVMoosPXL3ZtYYkc/nYKlQ9K0dNr3a6lf1melBlLL8tDbQJh2iusrn7f1q5WAsqPAGksvauRW3tCfdGXY06sVCEpxeZRsVbdDL5tptobWaT8Gz3nB5AgN7baZ5ucM1wZpzZvi2EELFDE/jurTU95/IeXpwGH1vq0wEuP+om6g9AztLMzWU2x9OCfMP2erzrvm0/dTJsu4DZ5hNBUAZyyJq23C495X5TydFg36dVjM4TgXSjGJbCsiJcf0P2XuzBKDPbGsAv+390RhAFno7z59cO34qEeM0a6r4V1u+7cQ6GKoe/dAdW3zfmrI+rqB6IbyY0RE9+2SBWNBDINeVl5Qz2AE3iX4EJx3nF/6KmeFG8w2DQ4OfKKpfnPrxkQEjjJbgCChYDlwHo1F0A7F6PLBhUi02lLb+UMvKubBBW2vf+CDPrhGPk+FohV//xIT5UV9fG9gmvfkCnmSgyPA0C2ua7j7J16b2jOyaPjDE16VmUDn0eK7ImD0BpLNbqeVoFw7LGlUuugcAlc1exRNMgb0S9U27hOmD8DFuw6L+CWGdg9HIBqgea+9QETHUa+0j319wahALOglGqcY9SCGtpdc1RQufp/g74QNAgLpT46Z4thKFqIbohbyZ4seuFPRlAN5va/oCiAyAzsChiblZ9GVTByoniFHLSP3eNZNdbMlMVbg1ERufCo7mA49zcGpVYe2x3HrLwgrvnrHGvK6ya2kEXUN03bH2GcHcj6BK2Kj9M+2LKcde6+fBUkJRngmIouOVgJhTVP8hYXVrSKMRiaSCZwZKTdPPhEBgYNC9BgS/I/zt6TZR/siBUa9b/nbLyzEafskLA0J6elIxK2iIbDXrhXDzsQtSx3tENcIE30cLd3O5FxSX9ITV4IP4k8vh5N/hmEx1mNX7D+VStgG/WbZzopmD752+na/d0mqcZJIUgGCOJW+2PEx1QdaJqEUzGDOcN/Q3Hm4eZ1Eobyf/sZytFyTilbUClJe4UdJNKA6FdvIWh9sWjcjxY96YDyoXn8AyymwqeeJIp1PCzjODxAQDIJpw0ZYQ0IK754lxSqXDJMcGZaE+Dc2+bRtyYhFq3HH3DpGI+qUOJHXNMbwjVRsu1Ft25xc+vVX1JkRmTB0e2Rd+dyQUlCvgxtIgXOqyAddLKrtZVfAIPJzDfH9YrNP1u5aRsIW9QDvWBzPV/XmlrBkogAa0TZw/gY+mE8HcxkICnHrg7FTpmBlleknW5EHGcfio7heCo0uLqDNkeo5va1RExsmbYk3j6BBXB1Lf15EwrSTwtqr3j0bBrGx76xOKOv5IA2hMy8QaTKaSCv5n7wf9pr1cvizrL4lmdpmjn0PuA/fq6VR/aeX3P7mS6wNU+5tAgZSUBs741XIG9zOTOWwZyES9me37t6rcGl25qqDxcimu3srxKrbWNnA2EKNqfPspmX6z9XEhBvxj3Hjd2nMVvHbX0jzyA0hW1ToJ1nhwjdVc5PO47z/qZO+wPTJZLF2fiHDCbmN/99ltCpKwXdBnk3IkGi7dboK+efYa7BL4TYiYCx1vrawYp3oXR0s9xbZBd6zSTcymQqyPz/m++IUErK2IjIgwYhK8jcfNGmpMDhvV+H8H2Nf7UK78CZ/8o99ogzmCHPP9X+W/QyP4LGiPnG/oxr43ODYcKDB/SIzNPVgNHlwenWA2mUmccV/Ri++9QRo6sAuDlKSYLvAzURoYIO+W9qwlhQbW+9AVWF0og++zNpeGI16+WsNQDVnB+MWo8S1Y3fBhXjdl6s6nD4AyDfbN/3Iw7fjxOAab8zc+WvL45OwnrMVwelQUdz4q4ELviWayOU01op/nQJ17ppWyME0TpmhiABPO87M17zwirGFb+I6r1jlPZXn28ZdBGvvnUeFeZ946lQPllUa0e0oWVgjAOy/W0+boubjVRnTHBT+GHkUbfvE6kI3mqTZ+aQKh6HfqpM/PPccK4d/VEOdPtfF1MS7Jhkg0KFDWAUJy43CpZTrRATpaEKj8qm5cD1HyAXwRFe9kpsJLutH6x7VLw2yWg2CGnrrzeRm0LzpYIGJLcI7xY+H/p+Ipg2skzi0S5EppUET15H0iYlyQiOCSGa+OJe16VuAaI5UDWW0goXLljFH1p84PtsGi1CKGUgZ2H2cRjleUIu1KynbMlE2bWNYDBg6MhFHwXn27byWfkF71KqYKeLki1LH/sYR9MsfEE4W2ZfrxoARSVMseVzr7EbRB8/gD5WFGK0VRO65MOFMH+ugOcWiIi/2OVqkpb9oO0RYYr2g4uQUybxHNdWRlZyOD2WgiJxQmZK+r+AAJidCRFhowzQtiLSD2QyFBLKKAG55lCQmUYqmBT1DxiFnYeAkth+7WD4XuF3hOq/3vnCDx5rejC5YkcOjC7NM2Y45fCE/yVyDNYSlqXrcXUoFNlrdOU0+kmLmT4/sZldrccizEQwLhgShMbwUZH2KFOgf4fraDhA8z+fOdxNJsPBT0y5Q+lDQF4hBTpAoflnORFSFif4eDYwDJdP6novDvBoWhmP1IZxOrKlj882YJIRJTMLAUqqr26hUk+sGnq0dEg9F64kroI3+rYoi6GHDNoESIrDZmiGB98lhVpQ8sMXJvxQtpbfPul4GeIGmm1fJQp0IUzvwKap4v+IByOodJ9sWTPQ8Aa52Ag6bCALXWQeJAYAYAFwQO1BChdck9au9h2Hx2dbuOEguLHOmkiHFwhoPqPO17Dajzg07ZIOimwyKA/0hp5CAMP3lXJXDeABvW7/lvNdhAjMBmRTKPxcewShPG0R+WKPH2cLLAy45KDfYnTiAv54oasRAN7p8lMRmHE/uJPAAAcMJjR4w4S+IOmKH034FwAD+lWUmdE3zz3HK96xyj66oanvrm8FoKhHDZPBFkOUVYk4Jl4l5wlznSzQy9UTSKtCuBvtrm6FpeL4e14/sD6mJ+9UJlfhDJbWfjMtFboevNAqEprO9dMBsm0YkPO3Ze4y0qjaq6FDGdSdaIiSE0IioiD3jiuH9OkcP0Rtq6GiB8+R62+r/Ady92TlAd60VEe0xsnriv0DJADYJTJQn1UmwV4mAh2PwwABW/W2EX6I+CQjjOlIAAU6xZhGX+xJRb6E7E2aXhrj2svvUaIkADBkYI+HSQZS/5ZnYKug/htZO+p9DpTh+nRzDVsuCZER1wAPTFOfGIOAF5+kzM0eFrANwDgNBDUuupQHjI1FBeKQgYTcMosRoj98Q5lAN6eGGKFgdB3ansq2ot1drPKwhmN4YCmKJx2CD4hElpPorZ6E/tyadQDckysbmBoh0D8AT8SpegqLhBgBqLVD8U44UlZ3TKrenkR9At07KsUZ4P3vaVXdAf4ZDPTHK+YbCeegqeohvqk3yTVi9Mte6LtK3EA2yamAe8XsbyTaNoFWShAh7oP30DqxXbNDz55lUipq3f9ww2roGoYvUUYdHNG+GPdQTrQRiL28yQns4Lbb+NL3nNRIMYL/SFaD7eZX8cBumeAX6mJ63OEZx4ubchdwfU9fRcJD33m6MpTUEx9ixLolgfU67IIeezCtMSxvzYPiVqS3EsgGnjG3Fn9NTvtaYIw29FW2dX53z/4XEPJZwyfrxZN1Rp3saUPMIpLYQZV8FVVn5Y7n2UEss49TbWSxnMMSX0k5xAsEfyiHJKAjt1b6hBPb0Dm5iKoi6huR544IUa0f5u88dtV4zUd9tja4L+097vHhqRXf8TKag6KHnJVsRZP2tSk05DADH8TGC7y05FE/loY2UIz5FahQXITiA9aNoPV4ZxTM7IEBE/oUncyyaE2F/DhM6X7T939cOD8npVYwONmE5++Vt58I2+hwLhy4Cv1z5kMjLkY2xRoO1Qxh6ZyqvR3BucJ9nr8MM/S3xWXwLqqdzMhHgYe3MuEE0TwvwaIpR7aPcFh6lkz/y6wA28Ae0xYuagdpQ+LtWZ3xLOvPYUi9roh7ZIU4yTNfdIeYHiwHONxO5+h9P3ubqDDZrbgM5PhmG+2qjZsy+fLeERdxguky83+MhagQT+m9DQYquZ7o5iH03noUpGMAGCL9vqKM++XEwx2/Glma78SduMBD8QdKrZqw90HnwZfUWqr7CsjdgpjXWXRBmjZcr7xzVcL9UaC2O+iN8w/TYEbl6XDeUKFPpudK5qQ51U6rR/R0WdtlDVTfGo4626jKPPNz9awJAq7W7IIWw4WKruwuzsEDglOxaKx//NrQr7Z1SsciY1gRccf3jQNzYl72WxKyJO6Qtgp2QwGHY4bUtCSP9UOc8snCjFe2FKRz38yj8NR5IRlgS4gCnuicWx76nV7paOXDl5j3mWc82hrgg5VhOFdwX5dJSb8MbRHY7t1nx2lI3n8AEKzSXUefb+E8nbApFq4Fl0hdOPyBhU5aup2maZHJANenmrUnt3aXSUKdRYcDfnSDLZq954hXJazubhlk0DvR/FWR0ng3dedvMdV7yWhBm3LR2xmHVzEDYA7V7PM7YHAdptVKxP/1hGx8Ykpmr8dQL+xr/kyF4R/nfaF/ptEdrwhv5g/dmxOd0V3DKmEUi4zshbjccPHuBPTz1fzmbOQqK3JkqEqy+HwzDTDLKBkcPNrHCPEQlKjwsEx0QWKntJkB+yae5EUI37IobMW5eqpKkW2SupcH5xGJsHlNzdKBxJow6tb9tkWNRLdKAMDLw0taYUse1YPZHdfvdH4rg1uCptzu3uQFttvNnK+prGk24j85RLv2mNyq/JiU7821/abfnlOiLyIGZuDwtDL3b8OnWvoMBmjFHtgwDXfLLmELPOoQ/ZmGxtc9LiNCKUB78QPgO2jNRyLdGSy6LnRyUZRaZqIudUevf0WVw3Kc2yaHwYjug3cwblK5HvdYEIgXQZSQaLFLA4rRLdXgl0I+3rchNf+Rt5POoZsaGrOYy9UoSFpTjhIc1d8xqLVNc9nmaSRWw0eNlOlTxerytsU/rtxSNpUH2crBcWqWEutUKCY0ykXM03oTxKBLzy+oRj5+VCqNP8YwC8v6/UIMsBKfYumA34wZkpiAqnLSUueL0OAcRr8cAMbsXuipxfivNvHBAZmcGr6aITMjRyRJsVYB4O0pKa28SmE0QCBW4DY1zBfmWoYth6uBd2Q4nLoxf5x8ltW8uqW2waPOZZnuCL1JyaMDKnUaNlX/lvv0TO9iaaAuxucmsJL5uE8bIzftE1ca5RewLvRfWsZnuPQ0VPEtQp9DI4sEf69Rz6mdYPz2NZZK8Zs4AG+GF3XSWRlYS4AAYnGTDjuaRAQ5bbLmvcCBdbGoHxPBnazpd9G7afibcjT9pCXMw/5Z57qZYsubE5Wdn6EE/DCBHz4cGwKr+P1vvGXHzCQTXxsVJzAotso8JzMhV0UBkXI1Wxle3ISlr7pc/pkHsJtAPX8EcYVgHFJMmZIAf6IkY2so4oGcs85xDFQpcF7nah49tQDoS/Grv10J4umPEBwjBlRjRSGamaLeiK0GpnUItwFbBkNYH7dbre90BAwZCm3k7gghy7wf1tXeoaIbkBdtxrgAAgW4V48m6GHCC55Qo6lDTi2BQWsvfo7CKoVDl1mVlE9ebGYGZ+ovjNtp4e7z0VIB5cfmv7V26gvkJ5hin+Wp1lgupcEBlb4cdQGWSz0xafMGwN7qFeV3YO2ohYUFAUHXUiPj6KHD/aCqwDedwzPXuhRlQ01H7wUKr07+UCzqdOjwAAA";
const FO_NEIGE = { mp4: "https://v1.pinimg.com/videos/iht/expMp4/1d/f2/a9/1df2a99b57c4b29bbba4dd1b8413a89a_720w.mp4", poster: "https://i.pinimg.com/originals/45/58/cc/4558ccca27194557acd3ad7b29e2c6a1.jpg" };
const SCENES = [["Cheminée", FIRES], ["Chambre", null, { img: FO_CHAMBRE }], ["Forêt enneigée", null, FO_NEIGE], ["Pluie", ["g2dWy9TTFN4","kBNaBktShA4","-7MUx7iMeVI"]], ["Océan", ["_BMi3usEwi8","ItjcFGbp_tM","quXkhxjsU1c"]], ["Neige", ["M29up1tNcL0","orGNLuCHNtQ","rZ7JjeOADnk"]], ["Forêt", ["8kEzFZvtLzM","EU_-InlIg_I","qHXFLsnKDq0"]]];
const RADIOS = [["Claude FM", ["AUQKjgKQF7w"]], ["Piano jazz", ["Dx5qFachd3A","Hqps7kyZQ20"]], ["Jazz du matin", ["TlUDYyjBdwQ","Dx5qFachd3A"]], ["Jazz d’époque", ["jeZbRuPPlqc","Pr6wm391iF0"]], ["Café jazz", ["fEvM-OUbaKs","4RjIhkB0ldE"]], ["Lofi", ["jfKfPfyJRdk"]]];
const sceneOf = () => SCENES[(S.ui.foScene || 0) % SCENES.length];
const stationOf = () => RADIOS[Math.min(RADIOS.length - 1, Math.max(0, S.ui.foSt || 0))];
let YT_READY = null;
function ytApi(){ return YT_READY || (YT_READY = new Promise(ok => { if (window.YT && window.YT.Player) return ok(window.YT); const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch(e){} ok(window.YT); }; const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(sc); })); }
function ytCmd(fr, func, args){ try { fr.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: args || [] }), "*"); } catch(e){} }
/* Lecteur qui saute au direct suivant en cas d’erreur, de fin ou de blocage */
function livePlayer(host, list, opts){
  const P = { list: list.slice(), i: 0, player: null, bad: 0, ready: false };
  P.load = (lst) => { if (lst){ P.list = lst.slice(); P.i = 0; } P.bad = 0; if (P.ready) P.player.loadVideoById(P.list[P.i]); };
  P.next = () => { P.i = (P.i + 1) % P.list.length; P.bad = 0; if (P.ready) P.player.loadVideoById(P.list[P.i]); };
  ytApi().then(YT => {
    P.player = new YT.Player(host, { host: "https://www.youtube-nocookie.com", videoId: P.list[0],
      playerVars: { autoplay: 1, mute: opts.mute ? 1 : 0, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0 },
      events: { onReady: e => { P.ready = true; if (opts.onReady) opts.onReady(e.target); e.target.playVideo(); },
        onError: () => P.next(), onStateChange: e => { if (e.data === 0) P.next(); } } });
  });
  /* Surveillance : un direct terminé passe au suivant, un direct bloqué en chargement plus de 30 s aussi */
  P.timer = setInterval(() => { if (!P.ready || P.paused) return; let st = -1; try { st = P.player.getPlayerState(); } catch(e){} if (st === 1) { P.bad = 0; return; } if (st === 0) return P.next(); if (st === 3) { if (++P.bad >= 4) P.next(); return; } try { P.player.playVideo(); } catch(e){} }, 8000);
  return P;
}
function fireVideo(){
  if (FOCUS.vid) return FOCUS.vid;
  const w = el("div","fo-vid"); const inner = el("div"); const media = el("div","fo-media"); w.append(inner, media); FOCUS.vid = w;
  FOCUS.vp = livePlayer(inner, sceneOf()[1] || FIRES, { mute: true, onReady: p => { if (sceneOf()[2]){ FOCUS.vp.paused = true; p.pauseVideo(); } if (FOCUS.sound){ p.unMute(); p.setVolume(Math.round(FOCUS.vol * 100)); } else p.mute(); } });
  sceneMedia();
  return w;
}
/* Affiche le paysage en image ou en vidéo en boucle, et met YouTube en pause pendant ce temps */
function sceneMedia(){
  const w = FOCUS.vid; if (!w) return; const m = sceneOf()[2], box = w.querySelector(".fo-media");
  w.classList.toggle("is-media", !!m); if ((box.dataset.k || "") === (m ? (m.img || m.mp4) : "")) return;
  box.textContent = ""; box.dataset.k = m ? (m.img || m.mp4) : "";
  if (m && m.img){ const i = document.createElement("img"); i.src = m.img; i.alt = ""; box.appendChild(i); }
  else if (m && m.mp4){ const v = document.createElement("video"); v.src = m.mp4; if (m.poster) v.poster = m.poster; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute("playsinline",""); box.appendChild(v); v.play().catch(() => {}); }
}
function setScene(k){ S.ui.foScene = k; remember(); const sc = sceneOf(), vp = FOCUS.vp;
  if (vp){ if (sc[2]){ vp.paused = true; try { vp.player.pauseVideo(); } catch(e){} } else { vp.paused = false; vp.load(sc[1]); } }
  sceneMedia(); render(); }
function fireSound(on){ FOCUS.sound = !!on; const p = FOCUS.vp && FOCUS.vp.ready && FOCUS.vp.player; if (!p) return; if (on){ p.unMute(); p.setVolume(Math.round(FOCUS.vol * 100)); } else p.mute(); }
/* La radio : un lecteur caché, seule la musique compte */
function radioSync(){
  const want = FOCUS.on && S.ui.foRadioOn !== false;
  if (!FOCUS.radio){ const box = el("div","fo-radio-bg"); box.setAttribute("aria-hidden","true"); const inner = el("div"); box.appendChild(inner); document.body.appendChild(box); FOCUS.radio = box;
    FOCUS.rp = livePlayer(inner, stationOf()[1], { mute: false, onReady: p => { p.setVolume(80); if (!(FOCUS.on && S.ui.foRadioOn !== false)){ FOCUS.rp.paused = true; p.pauseVideo(); } } }); FOCUS.rp.st = S.ui.foSt || 0; }
  const rp = FOCUS.rp; if (!rp.ready) return;
  if (want){ if (rp.st !== (S.ui.foSt || 0)){ rp.st = S.ui.foSt || 0; rp.load(stationOf()[1]); } rp.paused = false; try { rp.player.playVideo(); } catch(e){} }
  else { rp.paused = true; try { rp.player.pauseVideo(); } catch(e){} }
}
function focusPeople(){
  const box = document.getElementById("fo-people"); if (!box) return; box.textContent = "";
  const me = S.me || "Gabriel", list = FOCUS.people.slice().sort((a, b) => a.since - b.since);
  if (!list.length){ box.appendChild(el("p","fo-empty","Personne en focus")); return; }
  list.forEach(p => { const c = el("div","fo-p" + (p.pause ? " pause" : "") + (p.name === me ? " me" : ""));
    const av = avatarEl(p.name, 30); av.classList.add("av-click"); av.onclick = () => profileCard(p.name);
    const tx = el("div","fo-ptx"); tx.append(el("b",null,p.name + (p.name === me ? " (toi)" : "")), el("span",null, p.pause ? "En pause" : "Concentré"), el("small",null, (Date.now() - p.since < 60000 ? "Vient d’arriver" : "En focus depuis " + focusDur(Date.now() - p.since))));
    c.append(av, tx); box.appendChild(c); });
}
function focusTimerLabel(){ if (!FOCUS.end) return ""; const s = Math.max(0, Math.round((FOCUS.end - Date.now()) / 1000)); return Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0"); }
function focusTimer(min, mode){
  clearInterval(FOCUS.timer); FOCUS.mode = mode; FOCUS.end = min ? Date.now() + min * 60000 : 0;
  if (!min){ render(); return; }
  FOCUS.timer = setInterval(() => { const t = document.getElementById("fo-time"); if (t) t.textContent = focusTimerLabel();
    if (Date.now() >= FOCUS.end){ clearInterval(FOCUS.timer); const was = FOCUS.mode; FOCUS.end = 0; FOCUS.mode = "";
      toast(was === "work" ? "Bravo, session terminée. Une pause de 10 minutes ?" : "Fin de la pause, on reprend.");
      if (FOCUS.on) focusApi({ task: FOCUS.task, tool: FOCUS.tool, pause: false }); render(); } }, 1000);
  if (FOCUS.on) focusApi({ task: FOCUS.task, tool: FOCUS.tool, pause: mode === "pause" });
  render();
}
function vFocus(root){
  if (!FOCUS.loaded) focusApi();
  const wrap = el("section","fo"); wrap.id = "fo";
  wrap.append(fireVideo(), el("div","fo-shade"));
  const ov = el("div","fo-ov"); ov.id = "fo-ov"; wrap.appendChild(ov);
  /* Plein cadre : les personnes en petit en haut à gauche, les commandes en bas qui apparaissent au mouvement de la souris */
  const side = el("aside","fo-side");
  const pp = el("div","fo-people"); pp.id = "fo-people"; side.appendChild(pp);
  const rs = el("div","fo-rslot"); rs.id = "fo-rslot";
  const bar = el("div","fo-bar"); const ba = el("div","fo-bar-a"); ba.id = "fo-bar-a"; const sc = el("div","fo-bar-r"); sc.id = "fo-sctl"; bar.append(ba, sc);
  const x = el("button","fo-x"); x.type = "button"; x.setAttribute("aria-label","Fermer le salon"); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'; x.onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); go("accueil"); };
  wrap.append(side, rs, bar, x); root.appendChild(wrap);
  let idleT = 0; const wake = () => { wrap.classList.remove("idle"); clearTimeout(idleT); idleT = setTimeout(() => { if (!bar.matches(":hover") && !bar.contains(document.activeElement)) wrap.classList.add("idle"); }, 2600); };
  ["mousemove","pointerdown","touchstart","keydown"].forEach(ev => wrap.addEventListener(ev, wake, { passive: true })); wake();
  /* Le navigateur bloque parfois le son sans geste : au premier clic on relance la musique */
  wrap.addEventListener("pointerdown", () => { const rp = FOCUS.rp; if (rp && rp.ready && !rp.paused) try { if (rp.player.getPlayerState() !== 1) rp.player.playVideo(); } catch(e){} }, { passive: true });
  focusFill();
}
/* Met à jour le salon sans recharger la vidéo du feu ni la radio */
function focusFill(){
  const ov = document.getElementById("fo-ov"), sc = document.getElementById("fo-sctl"), rs = document.getElementById("fo-rslot"); if (!ov) return;
  const fo = document.getElementById("fo"), nv = fireVideo(), cur = fo.querySelector(".fo-vid"); if (cur && cur !== nv) fo.replaceChild(nv, cur);
  if (document.activeElement && sc.contains(document.activeElement)){ focusPeople(); return; }
  const ba = document.getElementById("fo-bar-a"); ov.textContent = ""; sc.textContent = ""; if (ba) ba.textContent = "";
  const h = el("h1","fo-h"); h.append(document.createTextNode("Salon "), el("span",null,"focus")); ov.appendChild(h);
  ov.appendChild(el("p","fo-sub", FOCUS.on ? "Tu es en focus. Les autres voient que tu travailles." : "Un coin calme pour travailler ensemble. Chacun voit qui est concentré, sans se déranger."));
  if (FOCUS.end){ const t = el("p","fo-time", focusTimerLabel()); t.id = "fo-time"; ov.appendChild(t); }
  const ctl = el("div","fo-ctl");
  if (!FOCUS.on) ctl.appendChild(btn("Je me mets en focus","lemon", () => { FOCUS.on = true; const f = document.getElementById("fo"); if (f && f.requestFullscreen && !document.fullscreenElement) f.requestFullscreen().catch(() => {}); focusApi({ task: "", tool: FOCUS.tool }); render(); }));
  else ctl.append(btn("Quitter le salon","", () => { FOCUS.on = false; clearInterval(FOCUS.timer); FOCUS.end = 0; FOCUS.mode = ""; focusApi({ on: false }); render(); }));
  (ba || ov).appendChild(ctl);
  /* Choix du paysage, puis une barre discrète : son, volume, vocal, plein écran */
  const scn = el("div","fo-scenes"); scn.setAttribute("role","group"); scn.setAttribute("aria-label","Paysage");
  SCENES.forEach(([n], k) => { const cur = ((S.ui.foScene || 0) % SCENES.length) === k; const b = el("button","fo-scene",n); b.type = "button"; b.setAttribute("aria-pressed", String(cur));
    b.onclick = () => { b.blur(); if (cur){ if (FOCUS.vp && !sceneOf()[2]) FOCUS.vp.next(); } else setScene(k); }; scn.appendChild(b); });
  (ba || ov).appendChild(scn);
  const tools = el("div","fo-tools");
  const snd = btn(FOCUS.sound ? "Couper le son" : "Son de l’ambiance","sm", () => { fireSound(!FOCUS.sound); render(); });
  const vol = el("input","fo-vol"); vol.type = "range"; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = FOCUS.vol; vol.title = "Volume de l’ambiance"; vol.setAttribute("aria-label", vol.title);
  vol.oninput = () => { FOCUS.vol = Number(vol.value); const p = FOCUS.vp && FOCUS.vp.ready && FOCUS.vp.player; if (p && FOCUS.sound) p.setVolume(Math.round(FOCUS.vol * 100)); };
  const voc = VC.room === "focus" ? btn("Quitter le vocal","sm", () => vcLeave()) : btn("Vocal","sm", () => vcJoin("focus","Salon focus"));
  const full = btn(document.fullscreenElement ? "Réduire" : "Plein écran","sm", () => { const f = document.getElementById("fo"); if (document.fullscreenElement) document.exitFullscreen(); else if (f && f.requestFullscreen) f.requestFullscreen().catch(() => {}); });
  tools.append(snd, vol, voc, full); (ba || ov).appendChild(tools);
  radioSync(); if (FOCUS.rp && !FOCUS.rp.ready) ytApi().then(() => setTimeout(radioSync, 1500));
  const rr = el("div","fo-stations");
  RADIOS.forEach(([n], k) => { const on = (S.ui.foSt || 0) === k && S.ui.foRadioOn !== false; const b = el("button","fo-st" + (on ? " on" : ""), n); b.type = "button"; b.setAttribute("aria-pressed", String(on));
    b.onclick = () => { b.blur(); if (on) S.ui.foRadioOn = false; else { S.ui.foSt = k; S.ui.foRadioOn = true; } remember(); render(); }; rr.appendChild(b); });
  sc.appendChild(rr);
  sc.appendChild(el("p","muted fo-note", FOCUS.on ? (S.ui.foRadioOn === false ? "Radio coupée. Choisis une station." : "Appuie sur la station en cours pour la couper.") : "La radio démarre quand tu te mets en focus."));
  focusPeople();
}

/* ---------- Idées : celles des clients (déposées depuis leur espace) et les nôtres, notées en interne, rangées par client ---------- */
const ideaInternal = i => !!i.internal;
// Idée « vue » : cochée par la personne, ou fiche créée par l'appli (reprise, rush, tâche, Dépôt) : jamais comptée comme nouvelle
const ideaVue = (i, me) => (i.seen || []).includes(me) || !!i.reprise || i.kind === "Fiche";
const ideaFrom = i => ideaInternal(i) ? (i.by || "L’équipe") : "Client";
/* ---------- Une seule fiche par contenu (Matis, 01/12/2026) : l'idée est la fiche du contenu, de l'idée à la publication ----------
   Idée → À tourner → Rush disponible → Datée → En montage → À valider → Validée → Chez le client → Programmée → Publiée, et À corriger
   (Gabriel, 20/12/2026 : « En validation » devient « Chez le client »). Les passages se font tout seuls
   (feuille de tournage, tâche de montage, « À poster le », Dépôt, Metricool) ; le statut reste modifiable à la main. */
const FI_ST = ["Idée","À tourner","Rush disponible","Datée","En montage","À valider","Validée","Chez le client","Programmée","Publiée","À corriger"];
// Avancement (comparaisons, tris) : À corriger revient à l'étape du visuel, juste avant À valider ; l'ordre d'affichage reste FI_ST
const FI_AV = ["Idée","À tourner","Rush disponible","Datée","En montage","À corriger","À valider","Validée","Chez le client","Programmée","Publiée"];
const fiRank = st => Math.max(0, FI_AV.indexOf(st === "En validation" ? "Chez le client" : (st || "Idée")));
const fiStatut = i => i.statut || (i.shoot && !i.koShoot ? "À tourner" : "Idée");
const FI_FORMATS = ["Réel","Réel sans paroles","Carrousel","Photo","Story","Autre"];
// Originaux repris dans les fiches (événements Éditorial, « post-* », com de l'agence) et fiches fusionnées : gardés en base, masqués à l'écran
const PAR_CLIENT = ["rushes","shoots","idees","tasks","events","posts","cevents","keydates","edtodo","msheets","strategies","publications","cnotes"];
function sansArchives(list){ const a = new Set((S.d.clients || []).filter(x => x.archived).map(x => x.name)); return a.size ? list.filter(d => !a.has(d.client)) : list; }
const MASQUE = { events: d => !d.ficheId, posts: d => !d.ficheId, idees: d => !d.fusionneDans };
// Vue « À tourner et idées » : les idées encore à faire ; les lignes reprises des calendriers (agenda, com de l'agence) et les dates passées restent dans « Toutes les fiches » et le calendrier
const fiEnAttente = i => fiRank(fiStatut(i)) <= fiRank("À tourner") && !["agenda","com agence"].includes(i.reprise) && !(isISO(i.date) && i.date < today());
const FI_CLS = { "Idée":"s0", "À tourner":"s1", "Rush disponible":"s2", "Datée":"s3", "En montage":"s4", "À valider":"s5", "Validée":"s6", "Chez le client":"s6", "En validation":"s6", "Programmée":"s6", "Publiée":"s7", "À corriger":"s8" };
const fiCls = st => "fi-st " + (FI_CLS[st || "Idée"] || "s0");
function editIdee(i){ if (!writable()) return;
  const st0 = fiStatut(i);
  openForm({ key:"idi", title: i.id ? (i.text || i.title ? "Fiche du contenu" : "Modifier l’idée") : "Nouvelle idée interne", intro: i.id ? (i.rushId ? "Rush lié : " + (((S.d.rushes || []).find(r => r.id === i.rushId) || {}).content || "oui") + "." : "") : "Visible par l’équipe seulement, jamais par le client.",
    values: Object.assign({ client: esC() || S.ui.idClient || "", statut: st0, format: "", date: "" }, i, { statut: st0 }),
    fields: [{k:"client",label:"Client",list:clientNames(),req:"Indique le client."},{k:"title",label:"Titre (facultatif)",ph:"Ex. La carte cadeau"},{k:"text",label:"L’idée",type:"textarea",rows:5},
      {k:"format",label:"Format",list:FI_FORMATS,half:true},{k:"date",label: fiRank(st0) >= fiRank("Datée") ? "Date de publication" : "Date envisagée (facultative)",type:"date",half:true},
      {k:"statut",label:"Statut",type:"select",options:FI_ST,more:!i.id}],
    onDelete: i.id ? () => remove("idees", i.id) : null,
    onSave: out => { const me = S.me || "Gabriel";
      const b = Object.assign(i.id ? strip(i) : { internal: true, by: me, kind: "Idée interne", at: new Date().toISOString(), seen: [me], files: [] },
        { client: String(out.client || "").trim(), title: String(out.title || "").trim(), text: String(out.text || "").trim(), format: String(out.format || "").trim(), date: isISO(out.date) ? out.date : "", statut: FI_ST.includes(out.statut) ? out.statut : "Idée" });
      // Date fixe à partir de « Datée » ; avant, c'est une date envisagée
      if (!b.title && !b.text && !i.link && !(i.files || []).length){ toast("Écris l’idée."); throw new Error("vide"); }
      b.dateFixe = !!b.date && fiRank(b.statut) >= fiRank("Datée"); if (b.statut === "Datée" && !b.date){ toast("Une fiche Datée a besoin de sa date de publication."); throw new Error("date"); }
      return save("idees", i.id || null, b).then(() => toast(i.id ? "Fiche enregistrée." : "Idée ajoutée pour " + b.client + ".")); } });
}
/* Vidéo d'exemple d'un client (une tendance, un format) : un lien, affiché seulement en lecteur vidéo (Matis, 26/11/2026) */
function editIdeeVideo(i){ if (!writable()) return;
  openForm({ key:"idv", title: i.id ? "Modifier la vidéo" : "Nouvelle vidéo d’exemple", intro: i.id ? "" : "Colle le lien Instagram, TikTok ou YouTube : la vidéo s’affiche directement, et reste visible pendant le tournage.",
    values: Object.assign({ client: esC() || S.ui.idClient || "" }, i),
    fields: [{k:"client",label:"Client",list:clientNames(),req:"Indique le client."},{k:"link",label:"Lien de la vidéo",ph:"https://",req:"Colle le lien."},{k:"title",label:"Titre (facultatif)",ph:"Ex. Tendance assiette qui tombe"}],
    onDelete: i.id ? () => remove("idees", i.id) : null,
    onSave: out => { const me = S.me || "Gabriel", link = String(out.link || "").trim();
      if (!tgEmbed(tgHref(link) || link)) { toast("Ce lien ne s’affiche pas en vidéo : Instagram, TikTok, YouTube, Vimeo ou Google Drive."); throw new Error("lien"); }
      const b = Object.assign(i.id ? strip(i) : { internal: true, by: me, kind: "Vidéo", at: new Date().toISOString(), seen: [me], files: [] }, { client: String(out.client || "").trim(), link, title: String(out.title || "").trim(), text: "" });
      return save("idees", i.id || null, b).then(() => toast(i.id ? "Vidéo modifiée." : "Vidéo ajoutée pour " + b.client + ".")); } });
}
/* Doublons à vérifier : même client, contenu proche, dates à 7 jours au plus. Rien n'est fusionné tout seul : Matis choisit et clique « Fusionner » */
const FI_VIDES = ["les","des","une","pour","avec","dans","sur","par","qui","que","reel","reels","edit","publication","publier","video","post","carousel","carrousel","story","stroy","photo","photos"];
const fiMots = t => new Set(norm(t).replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w.length > 2 && !FI_VIDES.includes(w)));
const fiFam = f => /r[ée]el|vid/i.test(f || "") ? "reel" : /carr?ou?sel/i.test(f || "") ? "car" : /stor|stroy/i.test(f || "") ? "story" : norm(f || "");
// Contenu proche : au moins deux mots du titre en commun (un seul si un titre n'en a qu'un), et la moitié des mots du plus court
function fiProche(a, b){ const A = fiMots(ideaLabel(a)), B = fiMots(ideaLabel(b)); if (!A.size || !B.size) return false;
  let n = 0; A.forEach(w => { if (B.has(w)) n++; }); const m = Math.min(A.size, B.size); return n >= Math.min(2, m) && n / m >= 0.5; }
function fiDoublons(){
  const L = (S.d.idees || []).filter(i => isISO(i.date) && i.client), out = [];
  for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++){ const a = L[x], b = L[y];
    if (norm(a.client) !== norm(b.client) || Math.abs(parseISO(a.date) - parseISO(b.date)) > 7 * 864e5) continue;
    if ((a.pasDoublon || []).includes(b.id) || (b.pasDoublon || []).includes(a.id)) continue;
    if (a.rushId && b.rushId && a.rushId !== b.rushId) continue;
    if (a.format && b.format && fiFam(a.format) !== fiFam(b.format)) continue;   // une story et un réel sont deux contenus
    if (a.reprise && a.reprise === b.reprise && a.reprise !== "rush") continue;    // deux lignes du même calendrier d'origine : voulues comme telles
    if (fiProche(a, b)) out.push([a, b]); }
  return out.sort((p, q) => p[0].date.localeCompare(q[0].date)); }
function fiDoublonsBox(){
  openModal(m => { const t = el("h3", null, "Doublons à vérifier"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted","Même client, contenu proche, dates à 7 jours au plus. Choisis la fiche à garder : l’autre y est fondue (rush, tâches, date, texte), elle n’est pas supprimée."));
    const box = el("div","fi-dbl"); m.appendChild(box);
    const draw = () => { box.textContent = ""; const L = fiDoublons(); if (!L.length){ box.appendChild(el("p","empty","Plus aucun doublon à vérifier.")); return; }
      L.forEach(([a, b]) => { const row = el("div","fi-pair");
        const side = (x, y) => { const c = el("div","fi-side"); c.append(clientTag(x.client), el("b", null, ideaLabel(x)), el("span", fiCls(fiStatut(x)), fiStatut(x)));
          c.appendChild(el("p","note", [fmtD(x.date) + (x.dateFixe ? " (confirmée)" : " (envisagée)"), x.rushId ? "avec rush" : "sans rush", x.reprise ? "repris de : " + x.reprise : ""].filter(Boolean).join(", ")));
          if (x.text && x.text !== x.title) c.appendChild(el("p","note fi-tx", x.text.slice(0, 160)));
          const go = btn("Garder celle-ci et fusionner","sm lemon", async () => { go.disabled = true; try { await GC.api("POST","/api/g-fiches/fusion", { garder: x.id, fondre: y.id }); toast("Fiches fusionnées."); setTimeout(draw, 600); } catch(e){ toast(e.message); go.disabled = false; } });
          c.appendChild(go); return c; };
        const no = btn("Pas un doublon","sm", async () => { no.disabled = true; try { await patch("idees", a.id, { pasDoublon: [...new Set((a.pasDoublon || []).concat(b.id))] }); draw(); } catch(e){ no.disabled = false; } });
        row.append(side(a, b), side(b, a), no); box.appendChild(row); }); };
    draw(); const act = el("div","actions"); act.appendChild(btn("Fermer","", closeModal)); m.appendChild(act); }); }
/* Reprise des données en fiches (une fois, par Matis, après la sauvegarde) : aperçu puis lancement */
async function fiReprise(){
  let r; try { r = await GC.api("GET","/api/g-fiches/reprise"); } catch(e){ return toast(e.message); }
  const z = r.resume;
  openModal(m => { const t = el("h3", null, "Reprise des fiches"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted","Rien n’est supprimé ni fusionné. Une copie complète de la base est faite juste avant. Les originaux repris (événements Éditorial, publications « post- », com de l’agence) restent en base, masqués."));
    const ul = el("ul","fi-rep"); [[z.fichesCreees, "fiches créées"], [z.ideesMisesAJour, "idées existantes mises à jour"], [z.rushsRelies, "rushs reliés à leur fiche"], [z.tachesReliees, "tâches reliées"], [z.evenementsMasques, "événements de l’agenda masqués"], [z.postsMasques, "publications de la com de l’agence masquées"]]
      .forEach(([n, l]) => ul.appendChild(el("li", null, n + " " + l))); m.appendChild(ul);
    m.appendChild(el("p","note", "Par statut : " + Object.entries(z.parStatut).map(([k, v]) => k + " " + v).join(", ") + "."));
    (z.alertes || []).forEach(a => m.appendChild(el("p","note fi-al", a)));
    const act = el("div","actions"); act.appendChild(btn("Annuler","", closeModal));
    const go = btn("Lancer la reprise","lemon", async () => { if (!confirm("La sauvegarde du jour est faite ? La reprise démarre.")) return; go.disabled = true; go.textContent = "Reprise en cours…";
      try { const x = await GC.api("POST","/api/g-fiches/reprise", { confirme: "oui" }); closeModal(); toast("Reprise faite : " + x.resume.fichesCreees + " fiches créées. Copie de sécurité : " + x.copie + "."); } catch(e){ toast(e.message); go.disabled = false; go.textContent = "Lancer la reprise"; } });
    act.appendChild(go); m.appendChild(act); }); }
const ID_SEL = new Set();
/* Retours clients (Matis, 06/12/2026) : refus et demandes de modification envoyés par les clients depuis leur espace,
   avec l’état du report dans Metricool. « Traité » quand la correction est faite et renvoyée au client. */
const retourAReporter = r => /^à /.test(String(r.metricool || ""));
const retoursATraiter = () => (S.d.retours || []).filter(r => !r.traite && (r.statut !== "ok" || retourAReporter(r)));
/* Retours clients (Matis, 06/12/2026) : Claude corrige tout seul ce qu'il sait faire (légende, Canva, Premiere), avec un chargement,
   puis l'équipe valide comme dans le Dépôt. Sinon : « Manuel », l'équipe s'en charge. Carte réduite à l'essentiel. */
const RT_RUN = { attente: [15, "Lecture de la demande"], analyse: [30, "Lecture de la demande"], "canva-attente": [55, "Correction du visuel"], canva: [75, "Correction du visuel"], "premiere-attente": [55, "Correction du réel"], premiere: [75, "Correction du réel"] };
async function rtCall(r, act, body){ try { const o = await GC.api("POST", "/api/g-retours/" + r.id + "/" + act, body || {}); if (act === "approuver") toast(o.verification ? "Renvoyée. À repasser en vérification dans Metricool." : "Corrigée et renvoyée au client."); } catch(e){ toast(e.message); } }
const rtAutoActif = r => r.statut !== "ok" && r.auto && !["manuel","renvoyée"].includes(r.auto.etat);
function rtAuto(r){
  const a = r.auto || {}, box = el("div","rt-auto"), run = RT_RUN[a.etat], b = el("div","id-acts"), w = !writable();
  const add = (label, cls, fn) => { const x = btn(label, cls, fn); x.disabled = w; b.appendChild(x); };
  if (run){ const bar = el("div","rt-bar"), f = el("span"); f.style.width = run[0] + "%"; bar.appendChild(f); box.append(el("p","rt-et run", run[1] + "…"), bar); add("Manuel","sm", () => rtCall(r, "manuel")); }
  else if (a.etat === "proposée"){
    let ta = null;
    if (a.texte){ ta = el("textarea","rt-new"); ta.value = a.texte; ta.rows = Math.min(12, String(a.texte).split("\n").length + 1); box.appendChild(ta); }
    if ((a.medias || []).length){ const m = el("div","rt-med"); a.medias.forEach(u => { if (/\.(mp4|mov)$/i.test(u)){ const v = el("video"); v.src = u; v.controls = true; v.playsInline = true; m.appendChild(v); } else { const i = el("img"); i.src = u; i.loading = "lazy"; m.appendChild(i); } }); box.appendChild(m); }
    add("Valider et renvoyer","sm lemon", () => rtCall(r, "approuver", ta ? { texte: ta.value } : {}));
    add("Manuel","sm", () => rtCall(r, "manuel"));
  }
  else if (a.etat === "erreur"){ box.appendChild(el("p","rt-et ko", "Correction automatique impossible")); add("Réessayer","sm", () => rtCall(r, "relancer")); add("Manuel","sm", () => rtCall(r, "manuel")); }
  else if (a.etat === "manuel" && (a.plan || []).length){ const ol = el("ol","rt-plan"); a.plan.forEach(x => ol.appendChild(el("li", null, x))); box.appendChild(ol); }
  else if (a.etat === "renvoyée") box.appendChild(el("p","note", "Corrigée et renvoyée au client."));
  if (b.childNodes.length) box.appendChild(b);
  return box;
}
function vRetours(root){
  const all = (S.d.retours || []).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  const mode = S.ui.rtMode === "tout" ? "tout" : "afaire";
  root.appendChild(head("Retours clients", "Les demandes de modification des clients. Claude corrige ce qu’il peut, tu valides."));
  const fl = el("div","filters"); fl.appendChild(segm([["afaire","À traiter (" + retoursATraiter().length + ")"],["tout","Tout l’historique"]], mode, v => { S.ui.rtMode = v; remember(); render(); })); root.appendChild(fl);
  const list = mode === "tout" ? all : retoursATraiter().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  if (!list.length){ root.appendChild(el("p","empty", mode === "tout" ? "Aucune décision de client pour l’instant." : "Rien à traiter. Les demandes de modification des clients arrivent ici.")); return; }
  const g = el("div","id-grid");
  list.forEach(r => {
    const c = el("article","id-card" + (r.traite ? "" : " new") + "");
    const h = el("header","id-h"); h.append(avatarEl(r.client || "", 34, { src: "", color: colorOf(r.client || ""), soft: true }));
    const t = el("div","id-ht"); t.append(el("b", null, r.client || "Client"), el("small", null, waTime(r.at)));
    const lab = r.statut === "ok" ? "Validée" : r.statut === "no" ? "Refusée" : "Modification demandée";
    h.append(t); if (r.statut !== "mod") h.appendChild(el("span","pill" + (r.statut === "ok" ? " l1" : ""), lab)); c.appendChild(h);
    if (r.titre) c.appendChild(el("p","id-tx fi-t", r.titre + (isISO(String(r.date || "").slice(0, 10)) ? " · " + fmtD(String(r.date).slice(0, 10)) : "")));
    if (r.note) c.appendChild(el("p","id-tx", "« " + r.note + " »"));
    if (retourAReporter(r) && !rtAutoActif(r)) c.appendChild(el("p","note rt-warn", "À reporter dans Metricool : " + String(r.metricool).replace(/^à reporter : |^à programmer : /, "")));

    if (r.statut !== "ok" && r.auto) c.appendChild(rtAuto(r));
    if (r.traite && !(r.auto && r.auto.etat === "renvoyée")) c.appendChild(el("p","note", "Traité" + (r.traitePar ? " par " + r.traitePar : "")));
    if (rtAutoActif(r)){ g.appendChild(c); return; }
    const a = el("div","id-acts");
    const b = r.traite ? btn("Rouvrir","sm", () => patch("retours", r.id, { traite: false, traitePar: "", traiteAt: "" })) : btn("Traité","sm lemon", () => patch("retours", r.id, { traite: true, traitePar: S.me || "", traiteAt: new Date().toISOString() }));
    b.disabled = !writable(); a.appendChild(b); c.appendChild(a); g.appendChild(c);
  });
  root.appendChild(g);
}

function vIdees(root){
  const me = S.me || "Gabriel", all = (S.d.idees || []).slice().sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  const names = [...new Set(all.map(i => i.client).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const f = esC() || (S.ui.idClient && names.includes(S.ui.idClient) ? S.ui.idClient : "");
  const src = ["equipe","client"].includes(S.ui.idSrc) ? S.ui.idSrc : "";
  const sel = el("select","pick"); [["","Tous les clients"]].concat(names.map(n => [n, n])).forEach(([v, l]) => { const o = el("option", null, l); o.value = v; if (v === f) o.selected = true; sel.appendChild(o); });
  sel.onchange = () => { S.ui.idClient = sel.value; remember(); render(); };
  const unseen = all.filter(i => !ideaVue(i, me));
  const markAll = unseen.length ? btn("Tout marquer comme vu","sm", () => unseen.forEach(i => patch("idees", i.id, { seen: [...new Set((i.seen || []).concat(me))] }))) : null;
  const dbl = S.isOwner ? fiDoublons() : [], rep0 = S.me === "Matis" && S.isOwner && !(S.d.meta || []).some(x => x.id === "reprise-fiches");
  root.appendChild(head("Idées", "Une fiche par contenu, de l’idée à la publication, rangée par client. Coche des idées pour en faire une feuille de tournage.", [addBtn("Ajouter une idée", () => editIdee({})), btn("Ajouter une vidéo","", () => editIdeeVideo({})), esC() ? null : sel, markAll,
    dbl.length ? btn("Doublons à vérifier (" + dbl.length + ")","sm", () => fiDoublonsBox()) : null, rep0 ? btn("Reprise des fiches","sm", fiReprise) : null]));
  [...ID_SEL].forEach(id => { if (!all.some(i => i.id === id)) ID_SEL.delete(id); });
  if (ID_SEL.size){ const pk = all.filter(i => ID_SEL.has(i.id)), cls = [...new Set(pk.map(i => i.client))];
    const bar = el("div","id-selbar"); bar.appendChild(el("b", null, plural(pk.length, "idée cochée", "idées cochées") + (cls.length === 1 ? " · " + cls[0] : "")));
    const mk = btn("Créer la feuille de tournage","sm lemon", () => { if (cls.length !== 1) return toast("Coche des idées d’un seul client."); const it = pk.map(ideaToItem); ID_SEL.clear(); tgEdit({ client: cls[0], videos: it.filter(x => x.kind !== "photo"), photos: it.filter(x => x.kind === "photo") }); });
    mk.disabled = cls.length !== 1 || !writable(); if (cls.length !== 1) mk.title = "Coche des idées d’un seul client.";
    bar.append(mk, btn("Tout décocher","sm", () => { ID_SEL.clear(); render(); })); root.appendChild(bar); }
  const stf = S.ui.idSt === "toutes" ? "toutes" : "attente";
  const fl = el("div","filters"); fl.appendChild(segm([["attente","À tourner et idées"],["toutes","Toutes les fiches"]], stf, v => { S.ui.idSt = v; remember(); render(); }));
  fl.appendChild(segm([["","Toutes"],["equipe","Envoyées par l’équipe"],["client","Envoyées par le client"]], src, v => { S.ui.idSrc = v; remember(); render(); })); root.appendChild(fl);
  const list = all.filter(i => (!f || i.client === f) && (!src || (src === "equipe") === ideaInternal(i)) && (stf === "toutes" || fiEnAttente(i)));
  if (!list.length){ root.appendChild(el("p","empty", src === "equipe" ? "Aucune idée interne pour l’instant. Ajoute-en une avec le bouton en haut." : "Rien pour l’instant. Les envois des clients arrivent ici.")); return; }
  const byClient = {}; list.forEach(i => (byClient[i.client || "Sans client"] = byClient[i.client || "Sans client"] || []).push(i));
  Object.keys(byClient).sort((a, b) => a.localeCompare(b, "fr")).forEach(cn => {
    if (!esC()) root.appendChild(el("h2","fin-h id-cl", cn + " (" + byClient[cn].length + ")"));
    const g = el("div","id-grid");
    byClient[cn].forEach(i => {
      const intl = ideaInternal(i);
      const c = el("article","id-card" + (intl ? " intl" : "") + (ideaVue(i, me) ? "" : " new"));
      const h = el("header","id-h"); h.append(avatarEl(intl ? (i.by || "") : i.client, 34, { src: "", color: colorOf(intl ? (i.by || "") : i.client), soft: true }));
      const t = el("div","id-ht"); t.append(el("b",null,ideaFrom(i)), el("small",null,(intl ? "" : (i.who ? i.who + ", " : "")) + waTime(i.at))); h.append(t, el("span","pill" + (intl ? " l1" : ""), intl ? (i.link ? "Vidéo" : i.kind === "Pas tourné" ? "Pas tourné" : "Interne") : (i.kind || "Idée")));
      { const cb = el("input","id-cb"); cb.type = "checkbox"; cb.checked = ID_SEL.has(i.id); cb.title = "Cocher pour la feuille de tournage"; cb.setAttribute("aria-label", cb.title); cb.disabled = !writable(); cb.onchange = () => { cb.checked ? ID_SEL.add(i.id) : ID_SEL.delete(i.id); render(); }; h.appendChild(cb); }
      c.appendChild(h);
      { const st = fiStatut(i), r = el("p","fi-row"); r.appendChild(el("span", fiCls(st), st)); if (i.format) r.appendChild(el("span","note", i.format));
        if (isISO(i.date)) r.appendChild(el("span","note", (i.dateFixe ? "Publication le " : "Envisagée le ") + fmtD(i.date))); c.appendChild(r);
        if (i.title && !i.link) c.appendChild(el("p","id-tx fi-t", i.title)); }
      if (i.shoot && fiRank(fiStatut(i)) <= fiRank("À tourner")){ const sh = (S.d.shoots || []).find(x => x.id === i.shoot); c.appendChild(el("p","note id-st", "Prévue dans la feuille " + (i.shootNum || (sh && sh.num) || "de tournage"))); }
      else if (i.koShoot) c.appendChild(el("p","note id-st", "Pas faite au tournage " + i.koShoot));
      if (i.link){ const src = tgEmbed(tgHref(i.link) || i.link); if (src){ const fr = document.createElement("iframe"); fr.src = src; fr.className = "id-vid"; fr.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; fr.allowFullscreen = true; fr.loading = "lazy"; c.appendChild(fr); } if (i.title) c.appendChild(el("p","id-tx", i.title)); }
      else if (i.text){ const tt = String(i.title || "").trim(), tx = tt && i.text.trim().startsWith(tt) ? i.text.trim().slice(tt.length).trim() : i.text; if (tx) c.appendChild(el("p","id-tx", tx)); }
      if ((i.files || []).length){ const m = el("div","id-media"); i.files.forEach(x => m.appendChild(attachEl(x))); c.appendChild(m); }
      const a = el("div","id-acts");
      if (!ideaVue(i, me)) a.appendChild(btn("Marquer comme vu","sm", () => patch("idees", i.id, { seen: [...new Set((i.seen || []).concat(me))] })));
      if (intl){ const e = btn("Modifier","sm", () => i.link ? editIdeeVideo(i) : editIdee(i)); e.disabled = !writable(); a.appendChild(e); }
      else { const e = btn("Fiche","sm", () => editIdee(i)); e.disabled = !writable(); a.appendChild(e); const g2 = (S.cgroups || []).find(x => x.name === i.client);
        if (g2) a.appendChild(btn("Répondre dans le groupe","sm lemon", () => { S.ui.msgMode = "main"; S.ui.msgCh = g2.ch; S.ui.waConv = true; remember(); go("messagerie"); })); }
      { let armed = false; const db = btn("Supprimer","sm danger", async () => { if (!armed){ armed = true; db.textContent = "Confirmer la suppression"; db.classList.add("armed"); setTimeout(() => { armed = false; db.textContent = "Supprimer"; db.classList.remove("armed"); }, 4000); return; } db.disabled = true; try { await remove("idees", i.id); toast("Idée supprimée (récupérable 30 jours dans la corbeille)."); } catch(e){ db.disabled = false; } }); db.disabled = !writable(); db.style.marginLeft = "auto"; a.appendChild(db); }
      c.appendChild(a); g.appendChild(c);
    });
    root.appendChild(g);
  });
}

/* ---------- Formation ---------- */
function embedUrl(u){
  u = String(u||"").trim(); let m;
  if ((m = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/))) return "https://www.youtube-nocookie.com/embed/" + m[1];
  if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return "https://player.vimeo.com/video/" + m[1];
  if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/))) return "https://drive.google.com/file/d/" + m[1] + "/preview";
  return "";
}
/* Onglets de la Formation, et à qui s'adresse chaque vidéo (vide = tout le monde) */
const FO_CATS = ["Commercial","Stratégie","Visuel","Vidéo","App","Publicité","Web"];
function foCat(f){ if (FO_CATS.includes(f.cat)) return f.cat; const t = norm((f.topic || "") + " " + (f.title || ""));
  return /commerc|vente|prospect|devis/.test(t) ? "Commercial" : /strateg|editorial|calendrier/.test(t) ? "Stratégie" : /graph|visuel|canva|print|charte|photo/.test(t) ? "Visuel"
    : /montage|tournage|video|premiere|rush|derush|son\b|colo/.test(t) ? "Vidéo" : /meta|pub|campagne|ads/.test(t) ? "Publicité" : /site|web|seo|referenc|google/.test(t) ? "Web" : "App"; }
const foFor = (f, p) => !(f.who || []).length || (f.who || []).includes(p);
function editFormation(f){
  openForm({ key:"fo", title: f.id ? f.title : "Nouvelle vidéo", intro: f.id ? "" : "Colle le lien d’une vidéo YouTube, Vimeo ou Google Drive.", values: Object.assign({aud: S.ui.foAud || "Équipe", cat: S.ui.foCat || "App"}, f, { cat: f.id ? foCat(f) : (S.ui.foCat || "App") }),
    fields:[{k:"title",label:"Titre",req:"Donne un titre."},{k:"cat",label:"Onglet",type:"select",options:FO_CATS,half:true},{k:"aud",label:"Pour",type:"select",options:["Équipe","Clients"],half:true},
{k:"topic",label:"Thème dans l’onglet",half:true,ph:"Ex. Montage, Metricool"},{k:"duration",label:"Durée",half:true,ph:"Ex. 4 min"},
      {k:"url",label:"Lien de la vidéo",ph:"https://",req:"Colle le lien de la vidéo."},{k:"order",label:"Ordre",type:"number",half:true},{k:"desc",label:"Ce qu’on y apprend",type:"textarea"}],
    onDelete: f.id ? () => remove("formations", f.id) : null,
    onSave: out => save("formations", f.id || null, Object.assign(f.id ? strip(f) : {}, out)) });
}
function openFormation(f){
  const me = S.me || "Gabriel";
  openModal(m => {
    const t = el("h3",null,f.title); t.id = "mtitle"; m.appendChild(t);
    if (f.topic || f.duration) m.appendChild(el("p","muted",[f.topic, f.duration].filter(Boolean).join(", ")));
    const src = embedUrl(f.url);
    if (src){ const v = el("div","fo-player"); const i = document.createElement("iframe"); i.src = src; i.allow = "autoplay; fullscreen; picture-in-picture"; i.allowFullscreen = true; v.appendChild(i); m.appendChild(v); }
    else if (f.url){ const a = el("a","btn","Ouvrir la vidéo"); a.href = f.url; a.target = "_blank"; a.rel = "noopener"; m.appendChild(a); }
    if (f.desc) m.appendChild(el("p","fo-desc",f.desc));
    const acts = el("div","actions");
    const seen = (f.seenBy||[]).includes(me);
    const sb = btn(seen ? "Vue" : "Marquer comme vue", seen ? "" : "lemon", () => { const s = new Set(f.seenBy||[]); seen ? s.delete(me) : s.add(me); patch("formations", f.id, {seenBy:[...s]}); closeModal(); });
    const eb = btn("Modifier","", () => { closeModal(); editFormation(f); });
    acts.append(eb, sb); m.appendChild(acts);
  });
}
function vFormation(root){
  const me = S.me || "Gabriel"; const aud = S.ui.foAud || "Équipe", cat = FO_CATS.includes(S.ui.foCat) ? S.ui.foCat : FO_CATS[0];
  const who = "Tous";
  root.appendChild(head("Formation", aud === "Équipe" ? "Pour bien démarrer à l’agence." : "Les tutos à partager aux clients.",
    [segm([["Équipe","Équipe"],["Clients","Clients"]], aud, v => { S.ui.foAud = v; remember(); render(); }), addBtn("Ajouter une vidéo", () => editFormation({aud, cat}))]));
  const base = S.d.formations.filter(f => (f.aud||"Équipe") === aud && (who === "Tous" || foFor(f, who)));
  const fl = el("div","filters");
  fl.appendChild(chipBar(FO_CATS.map(c => [c, c]), cat, v => { S.ui.foCat = v; remember(); render(); }, Object.fromEntries(FO_CATS.map(c => [c, base.filter(f => foCat(f) === c).length]))));
  root.appendChild(fl);
  const rows = base.filter(f => foCat(f) === cat).sort((a,b) => (Number(a.order)||999) - (Number(b.order)||999) || (a.title||"").localeCompare(b.title||""));
  if (!rows.length){ root.appendChild(el("p","empty", "Aucune vidéo dans « " + cat + " » pour l’instant.")); return; }
  const viewer = me, seenN = rows.filter(f => (f.seenBy||[]).includes(viewer)).length;
  if (aud === "Équipe") root.appendChild(el("p","status", seenN + " sur " + rows.length + " vues par " + (viewer === me ? "toi" : viewer) + "."));
  const topics = []; rows.forEach(f => { const t = f.topic || ""; if (!topics.includes(t)) topics.push(t); });
  topics.forEach(tp => {
    if (topics.length > 1 || tp) root.appendChild(el("h2","sec", tp || "Général"));
    const g = el("div","fo-grid");
    rows.filter(f => (f.topic || "") === tp).forEach(f => { const sn = (f.seenBy||[]).includes(viewer);
      const c = el("button","fo-card"+(sn ? " seen" : ""));
      const th = el("span","fo-th"); th.appendChild(el("span","fo-play")); c.appendChild(th);
      c.appendChild(el("b",null,f.title)); c.appendChild(el("span",null,[f.duration, sn ? "Vue" : ""].filter(Boolean).join(", ")));
      c.onclick = () => openFormation(f); g.appendChild(c);
    });
    root.appendChild(g);
  });
}

/* ---------- Navigation ---------- */
/* ---------- Feuilles de tournage ---------- */
/* Une feuille = un tournage chez un client : infos, réels parlés, réels sans paroles (édits), photos.
   Exportable en PDF (une page A4, charte agence) et jouable sur place en slides : une slide par vidéo,
   « Fait » ou « Pas possible ». Une vidéo faite arrive dans Rushs disponibles (À monter). */
const TG_KINDS = { parle: "Réel parlé", muet: "Réel sans paroles", photo: "Photo" };
const tgId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const tgItems = s => (s.videos || []).concat(s.photos || []);
const tgVideos = s => s.videos || [];
function tgNum(client, date, selfId){
  if (!isISO(date)) return "";
  const mk = date.slice(0, 7);
  const n = (S.d.shoots || []).filter(x => x.id !== selfId && norm(x.client) === norm(client) && (x.date || "").slice(0, 7) === mk).length + 1;
  return mk + "_Tournage" + (n > 1 ? n : "");
}
function tgCount(s){ const v = tgItems(s); return { all: v.length, done: v.filter(x => x.status === "fait").length, ko: v.filter(x => x.status === "impossible").length }; }
const tgLinks = t => String(t || "").split(/\s*\n\s*/).map(x => x.trim()).filter(Boolean);
const tgHref = u => /^https?:\/\//i.test(u) ? u : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? "https://" + u : "";

function vTournage(root){
  const all = (S.d.shoots || []).filter(s => !esC() || s.client === esC()).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  tgSyncAgenda();
  const live = all.filter(s => !s.doneAt), arch = all.filter(s => s.doneAt).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || ""));
  const up = live.filter(s => !s.date || s.date >= today()).reverse(), past = live.filter(s => s.date && s.date < today());
  root.appendChild(head("Feuilles de tournage", "Prépare le tournage et envoie le PDF au client. Sur place, coche chaque vidéo : elle arrive dans Rushs. Tournage fait : il part dans Archives.",
    [addBtn("Nouvelle feuille", () => tgEdit(esC() ? { client: esC() } : {}))]));
  if (!all.length){ root.appendChild(el("p","empty","Aucune feuille de tournage. Crée la première avec le bouton en haut.")); return; }
  const view = S.ui.tgView === "arch" ? "arch" : "cours";
  root.appendChild(segm([["cours","En cours (" + live.length + ")"],["arch","Archives (" + arch.length + ")"]], view, v => { S.ui.tgView = v; remember(); render(); }));
  if (view === "arch" && !arch.length){ root.appendChild(el("p","empty","Aucun tournage archivé. Clique sur « Tournage fait » sur une feuille pour l’archiver.")); return; }
  if (view === "cours" && !live.length){ root.appendChild(el("p","empty","Aucun tournage en cours. Les tournages faits sont dans Archives.")); return; }
  const block = (title, list) => {
    if (!list.length) return;
    root.appendChild(el("h2","fin-h", title));
    const g = el("div","tg-grid");
    list.forEach(s => {
      const c = tgCount(s), card = el("article","tg-card");
      const top = el("div","tg-top"); top.append(clientTag(s.client), el("span","tg-num", s.num || ""));
      const h = el("h3", null, s.date ? fmtDL(s.date) + " " + s.date.slice(0, 4) : "Date à fixer");
      const meta = el("p","tg-meta", [s.time ? fmtTime(s.time) : "", s.duration, s.place, (s.team || []).join(", ")].filter(Boolean).join(" · "));
      const nv = tgVideos(s), np = nv.filter(v => v.kind !== "muet").length, nm = nv.length - np;
      const nref = tgItems(s).filter(v => (v.files || []).length || tgLinks(v.links).length).length;
      const cnt = el("p","tg-meta", [np ? plural(np, "réel parlé", "réels parlés") : "", nm ? plural(nm, "réel sans paroles", "réels sans paroles") : "", (s.photos || []).length ? plural(s.photos.length, "photo") : ""].filter(Boolean).join(", ") + (tgItems(s).length ? " · exemples : " + nref + " sur " + tgItems(s).length : "") || "Aucune vidéo");
      const bar = el("div","tg-bar"); const fill = el("span"); fill.style.width = (c.all ? Math.round(100 * (c.done + c.ko) / c.all) : 0) + "%"; bar.appendChild(fill);
      const prog = el("p","tg-meta", c.done || c.ko ? c.done + " fait" + (c.done > 1 ? "s" : "") + (c.ko ? ", " + c.ko + " pas possible" + (c.ko > 1 ? "s" : "") : "") + " sur " + c.all : "Pas encore tourné");
      const act = el("div","tg-act");
      act.append(btn("Lancer le tournage", "sm lemon", () => tgLive(s)), btn("Aperçu", "sm", () => tgPdf(s, true)), btn("PDF", "sm", () => tgPdf(s)), btn("Modifier", "sm", () => tgEdit(s)));
      { let armed = false; const db = btn("Supprimer", "sm danger", async () => { if (!armed){ armed = true; db.textContent = "Confirmer la suppression"; setTimeout(() => { armed = false; db.textContent = "Supprimer"; }, 4000); return; } db.disabled = true; try { await remove("shoots", s.id); toast("Feuille supprimée (récupérable 30 jours dans la corbeille)."); } catch(e){ db.disabled = false; } }); db.disabled = !writable(); act.appendChild(db); }
      const sb = btn(s.sentAt ? "Renvoyer au client" : "Envoyer au client", "sm", () => tgSend(s)); sb.disabled = !writable(); act.appendChild(sb);
      const fb = btn(s.doneAt ? "Remettre en cours" : "Tournage fait", "sm" + (s.doneAt ? "" : " solid"), () => tgDone(s, fb)); fb.disabled = !writable(); act.prepend(fb);
      card.append(top, h, meta, cnt, bar, prog);
      if (s.doneAt){ const ds = el("div","tg-cs ok"); ds.appendChild(el("span","pill ok", "Tournage fait")); ds.appendChild(el("span","note", [s.doneBy, fmtFR(s.doneAt.slice(0, 10))].filter(Boolean).join(", "))); card.appendChild(ds); card.classList.add("done"); }
      if (s.sentAt){ const st = s.clientStatus || "wait", cs = el("div","tg-cs " + st);
        cs.appendChild(el("span","pill" + (st === "ok" ? " ok" : st === "wait" ? " l2" : " no"), { wait: "Envoyée au client, en attente", ok: "Validée par le client", mod: "Retours du client", no: "Refusée par le client" }[st]));
        if (s.clientBy && st !== "wait") cs.appendChild(el("span","note", s.clientBy + ", " + fmtFR((s.clientAt || "").slice(0, 10))));
        if (s.clientNote && st !== "ok") cs.appendChild(el("p","tg-cn", s.clientNote));
        card.appendChild(cs); }
      card.appendChild(act); g.appendChild(card);
    });
    root.appendChild(g);
  };
  if (view === "arch") block("Tournages faits", arch); else { block("À venir", up); block("Passés", past); }
}

/* Éditeur : fenêtre large, la liste des vidéos se construit sur place */
function tgEdit(s0){
  if (!writable()) return;
  const s = JSON.parse(JSON.stringify(s0 || {}));
  s.videos = s.videos || []; s.photos = s.photos || []; s.team = s.team || ["Matis"];
  if (!s.date) s.date = addDays(today(), 7);
  openModal(m => {
    m.classList.add("tg-modal");
    const t = el("h3", null, s.id ? "Feuille de tournage" : "Nouvelle feuille de tournage"); t.id = "mtitle"; m.appendChild(t);
    const f = el("form","form"); f.noValidate = true; f.onsubmit = e => e.preventDefault(); m.appendChild(f);
    const field = (label, inp, half) => { const l = el("label", null, label); l.appendChild(inp); return l; };
    const input = (v, type, ph) => { const i = el("input"); i.type = type || "text"; i.value = v || ""; if (ph) i.placeholder = ph; return i; };
    const row = (...ls) => { const r = el("div","row2"); ls.forEach(l => r.appendChild(l)); f.appendChild(r); };
    const iClient = input(s.client, "text", "Client"); const dl = el("datalist"); dl.id = "tg-cl"; clientNames().forEach(n => { const o = el("option"); o.value = n; dl.appendChild(o); }); iClient.setAttribute("list", "tg-cl"); f.appendChild(dl);
    const iDate = input(s.date, "date"); const iNum = input(s.num, "text", "Ex. 2026-11_Tournage");
    let numTouched = !!s.num; iNum.oninput = () => numTouched = true;
    const autoNum = () => { if (!numTouched) iNum.value = tgNum(iClient.value, iDate.value, s.id); };
    iClient.onchange = autoNum; iDate.onchange = autoNum; if (!s.num) autoNum();
    const iTime = input(s.time, "time"); const iDur = input(s.duration, "text", "Ex. 2 h, matinée");
    const iPlace = input(s.place, "text", "Adresse ou lieu"); const iImg = input(s.onCamera, "text", "Ex. le gérant, l’équipe en cuisine");
    row(field("Client", iClient), field("Date", iDate)); row(field("Numéro de tournage", iNum), field("Heure", iTime));
    row(field("Durée", iDur), field("Lieu", iPlace)); f.appendChild(field("À l’image", iImg));
    // Équipe
    const team = new Set(s.team); const tw = el("div","form-who"); tw.appendChild(el("div","flabel","Équipe"));
    const chips = el("div","chips"); PEOPLE.forEach(p => { const b = el("button","chip", p); b.type = "button"; const upd = () => b.setAttribute("aria-pressed", String(team.has(p))); upd(); b.onclick = () => { team.has(p) ? team.delete(p) : team.add(p); upd(); }; chips.appendChild(b); });
    const iTeamX = input((s.team || []).filter(x => !PEOPLE.includes(x)).join(", "), "text", "Autres (vidéaste, client…), séparés par des virgules");
    tw.append(chips, iTeamX); f.appendChild(tw);

    // Vidéos et photos
    const lists = { videos: el("div","tg-list"), photos: el("div","tg-list") };
    const draw = key => {
      const box = lists[key];
      // Avant de redessiner : on garde les fichiers d'exemple déjà envoyés (sinon ils disparaissaient en ajoutant ou déplaçant un élément)
      ["videos","photos"].forEach(k => s[k].forEach(x => { if (x._ff) x.files = x._ff._get(); }));
      box.textContent = "";
      const arr = s[key];
      if (!arr.length) box.appendChild(el("p","muted", key === "photos" ? "Aucune photo prévue." : "Aucune vidéo pour l’instant."));
      arr.forEach((v, i) => {
        const c = el("div","tg-item" + (v.kind === "muet" ? " muet" : v.kind === "photo" ? " photo" : ""));
        const hd = el("div","tg-ih");
        hd.appendChild(el("span","tg-n", (key === "photos" ? "Photo " : "Vidéo ") + (i + 1)));
        if (key === "videos"){ const sg = segm([["parle","Parlé"],["muet","Sans paroles"]], v.kind, k => { v.kind = k; draw(key); }); hd.appendChild(sg); }
        if (v.status) hd.appendChild(el("span","pill " + (v.status === "fait" ? "ok" : "no"), v.status === "fait" ? "Fait" : "Pas possible"));
        const tools = el("div","tg-tools");
        const mv = (d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; draw(key); };
        const b1 = btn("↑","sm", () => mv(-1)); b1.type = "button"; b1.title = "Monter"; const b2 = btn("↓","sm", () => mv(1)); b2.type = "button"; b2.title = "Descendre";
        const bx = btn("Retirer","sm", () => { arr.splice(i, 1); draw(key); }); bx.type = "button";
        tools.append(b1, b2, bx); hd.appendChild(tools); c.appendChild(hd);
        const it = input(v.title, "text", key === "photos" ? "Ex. Portrait de l’équipe devant la façade" : v.kind === "muet" ? "Ex. ÉDIT chantier" : "Ex. Présentation de l’entreprise");
        it.oninput = () => v.title = it.value; c.appendChild(field("Titre", it));
        // Précision sur plusieurs lignes, qui s'agrandit avec le texte (Matis, 01/12/2026)
        const il = el("textarea","tg-prec"); il.rows = 2; il.value = v.line || ""; il.dataset.enterOwn = "1";   // Entrée = retour à la ligne, pas Enregistrer il.placeholder = "Explications pour le tournage (facultatif), retours à la ligne gardés";
        const grow = () => { il.style.height = "auto"; il.style.height = il.scrollHeight + 2 + "px"; };
        il.oninput = () => { v.line = il.value; grow(); }; requestAnimationFrame(grow); setTimeout(grow, 60); c.appendChild(field("Précision", il));
        {
          const ta = el("textarea"); ta.rows = 2; ta.value = v.links || ""; ta.placeholder = "Liens d’exemple (Instagram, TikTok, YouTube…), un par ligne"; ta.oninput = () => v.links = ta.value; c.appendChild(field("Liens d’exemple", ta));
          const ff = filesField(v.files || [], "tg-f-" + v.id); v._ff = ff; const fl = el("div","form-who"); fl.append(el("div","flabel", key === "photos" ? "Photos d’exemple" : "Vidéos ou images d’exemple"), ff); c.appendChild(fl);
        }
        box.appendChild(c);
      });
    };
    const sec = (title, key, adds) => {
      const h = el("div","tg-sh"); h.appendChild(el("h4", null, title)); const a = el("div","tg-adds");
      adds.forEach(([lab, kind]) => { const b = btn(lab, "sm", () => { s[key].push({ id: tgId(), kind, title: "", line: "", links: "", files: [], status: "" }); draw(key); const last = lists[key].lastElementChild; if (last){ const i = last.querySelector("input[type=text]"); if (i) i.focus(); } }); b.type = "button"; a.appendChild(b); });
      h.appendChild(a); f.append(h, lists[key]); draw(key);
    };
    sec("Vidéos", "videos", [["+ Réel parlé","parle"],["+ Réel sans paroles","muet"]]);
    { // Reprendre des idées (et vidéos d'exemple) du client dans la feuille
      const adds = f.querySelector(".tg-adds"), pick = el("div","tg-ipick"); pick.hidden = true; lists.videos.before(pick);
      const ib = btn("+ Depuis les idées","sm", () => {
        if (!pick.hidden){ pick.hidden = true; return; }
        const cl = iClient.value.trim(); if (!cl){ toast("Indique d’abord le client."); iClient.focus(); return; }
        // Idées d'un autre client du même secteur (Matis, 01/12/2026) : une idée refusée chez l'un peut servir chez l'autre ; elle est copiée à l'enregistrement
        const used = new Set(tgItems(s).map(v => v.fromIdea).filter(Boolean)), sc = ["client","secteur","tous"].includes(S.ui.tgIdScope) ? S.ui.tgIdScope : "client", met = tgMetier(cl);
        const free = (S.d.idees || []).filter(i => !used.has(i.id) && (!i.shoot || i.shoot === s.id) && !i.rushId && fiRank(fiStatut(i)) <= fiRank("À tourner")
          && (norm(i.client) === norm(cl) || (sc !== "client" && i.client && (sc === "tous" || tgMemeSecteur(met, tgMetier(i.client))))))
          .sort((a, b) => (norm(a.client) === norm(cl) ? 0 : 1) - (norm(b.client) === norm(cl) ? 0 : 1) || (b.at || "").localeCompare(a.at || ""));
        pick.textContent = "";
        pick.appendChild(segm([["client","Ce client"],["secteur","Même secteur"],["tous","Tous les clients"]], sc, v => { S.ui.tgIdScope = v; remember(); pick.hidden = true; ib.click(); }));
        if (sc === "secteur" && !met) pick.appendChild(el("p","note","Le métier de " + cl + " n’est pas renseigné dans sa fiche client : impossible de trouver son secteur."));
        if (!free.length) pick.appendChild(el("p","muted", sc === "client" ? "Aucune idée libre pour " + cl + "." : "Aucune idée libre trouvée."));
        else { free.forEach(i => { const autre = norm(i.client) !== norm(cl), l = el("label","tg-ip"), cb = el("input"); cb.type = "checkbox"; cb.value = i.id; l.append(cb, el("span", null, ideaLabel(i)), el("small", null, (autre ? i.client + " · " : "") + (i.link ? "Vidéo" : i.kind || "Idée"))); pick.appendChild(l); });
          const ok = btn("Ajouter à la feuille","sm lemon", () => { [...pick.querySelectorAll("input:checked")].forEach(cb => { const src = free.find(x => x.id === cb.value), it = ideaToItem(src);
            if (norm(src.client) !== norm(cl)) it._copie = { id: src.id, client: src.client };   // copiée pour ce client à l'enregistrement, l'idée d'origine ne bouge pas
            s[it.kind === "photo" ? "photos" : "videos"].push(it); }); pick.hidden = true; draw("videos"); draw("photos"); }); ok.type = "button"; pick.appendChild(ok); }
        pick.hidden = false; });
      ib.type = "button"; adds.appendChild(ib); }
    sec("Photos", "photos", [["+ Photo","photo"]]);
    const iRoll = el("textarea"); iRoll.rows = 2; iRoll.value = s.broll != null ? s.broll : "B-roll : un maximum"; f.appendChild(field("À ramener", iRoll));
    const iRules = el("textarea"); iRules.rows = 3; iRules.value = s.rules || ""; iRules.placeholder = "3 règles du client au plus, une par ligne"; f.appendChild(field("À respecter", iRules));

    const err = el("p","err"); m.appendChild(err);
    const act = el("div","actions");
    if (s.id){ const del = el("button","btn left","Supprimer"); del.type = "button"; let armed = false;
      del.onclick = async () => { if (!armed){ armed = true; del.textContent = "Confirmer la suppression"; del.classList.add("armed"); return; } await remove("shoots", s.id); try { await S.db.collection("events").doc("tg-" + s.id).update({ status: "Annulé" }); } catch(e){} closeModal(); };
      act.appendChild(del); }
    const cancel = el("button","btn","Annuler"); cancel.type = "button"; cancel.onclick = closeModal;
    const ok = el("button","btn solid","Enregistrer"); ok.type = "button";
    ok.onclick = async () => {
      const client = iClient.value.trim(); if (!client){ err.textContent = "Indique le client."; iClient.focus(); return; }
      if ([...f.querySelectorAll(".files")].some(x => x.dataset.busy)){ err.textContent = "Un fichier est encore en cours d’envoi."; return; }
      const clean = v => { const o = { id: v.id, kind: v.kind, title: (v.title || "").trim(), line: (v.line || "").trim(), status: v.status || "" };
        if (v.doneAt) o.doneAt = v.doneAt; if (v.fromIdea) o.fromIdea = v.fromIdea; o.links = (v.links || "").trim(); o.files = v._ff ? v._ff._get() : (v.files || []); return o; };
      const body = Object.assign({}, s0 && s0.id ? strip(s0) : {}, {
        client, date: iDate.value, num: iNum.value.trim(), time: iTime.value, duration: iDur.value.trim(), place: iPlace.value.trim(), onCamera: iImg.value.trim(),
        team: [...team].concat(iTeamX.value.split(",").map(x => x.trim()).filter(Boolean)),
        videos: s.videos.map(clean), photos: s.photos.map(clean), broll: iRoll.value.trim(), rules: iRules.value.trim() });
      const id = s.id || tgId(); ok.disabled = true;
      try { await tgCopieIdees(s, body, client);
        await save("shoots", id, body); await tgSyncEvent(id, body); await tgMarkIdeas(id, body, s0); closeModal(); toast("Feuille enregistrée, tournage ajouté à l’agenda."); }
      catch(x){ ok.disabled = false; }
    };
    act.append(cancel, ok); m.appendChild(act);
  });
}
/* Envoi au client : la feuille apparaît dans son espace (onglet Tournages), il valide, fait des retours ou refuse */
function tgSend(s){
  if (!writable()) return;
  const g = (S.cgroups || []).find(x => norm(x.name) === norm(s.client));
  if (!g) return toast("Pas d’espace client au nom « " + (s.client || "") + " ». Le nom du client de la feuille doit être celui de son espace.");
  const again = !!s.sentAt;
  openModal(m => { const t = el("h3", null, again ? "Renvoyer la feuille au client" : "Envoyer la feuille au client"); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted", (again ? "La feuille repasse « À valider » chez " : "La feuille apparaît dans l’onglet Tournages de l’espace de ") + g.name + (g.people.length ? " (" + g.people.join(", ") + ")" : "") + ". Le client peut la valider, faire des retours ou la refuser ; sa réponse arrive ici et dans votre groupe avec lui."));
    const a = el("div","actions"); const c = el("button","btn","Annuler"); c.type = "button"; c.onclick = closeModal;
    const ok = el("button","btn solid", again ? "Renvoyer" : "Envoyer"); ok.type = "button";
    ok.onclick = async () => { ok.disabled = true; try { await patch("shoots", s.id, { sentAt: new Date().toISOString(), sentBy: S.me || "", clientStatus: "wait", clientNote: "", clientBy: "", clientAt: "" }); closeModal(); toast("Feuille envoyée à " + g.name + "."); } catch(e){ ok.disabled = false; } };
    a.append(c, ok); m.appendChild(a); });
}
/* Bouton « Tournage fait » : feuille marquée faite, agenda en Fait, message à l'équipe dans Général */
async function tgDone(s, b){
  if (!writable()) return; b.disabled = true;
  const undo = !!s.doneAt, at = new Date().toISOString(), me = S.me || "";
  try {
    await patch("shoots", s.id, undo ? { doneAt: "", doneBy: "" } : { doneAt: at, doneBy: me });
    const ev = tgEvent(s); if (ev) await patch("events", ev.id, { status: undo ? "Prévu" : "Fait" });
    if (!undo){ const c = tgCount(s);
      await save("messages", null, { ch: "general", who: me, text: "Tournage fait : " + (s.client || "") + (s.num ? " (" + s.num + ")" : "") + (c.all ? ", " + c.done + " fait" + (c.done > 1 ? "s" : "") + " sur " + c.all + (c.ko ? ", " + c.ko + " pas possible" + (c.ko > 1 ? "s" : "") : "") : "") + ".", at });
      toast("Tournage fait : rangé dans Archives, l’équipe est prévenue dans Général."); }
    else toast("Tournage remis dans En cours.");
  } catch(e){ b.disabled = false; toast("Échec : réessaie."); }
}

/* L'agenda fait foi pour la date et l'heure (Matis, 25/11/2026). Une feuille suit son événement Tournage :
   celui retenu (eventId), sinon un Tournage du même client posé à la main dans l'agenda (15 jours au plus d'écart), sinon « tg-<id> ». */
function tgEvent(s){
  const ev = S.d.events || [], ok = e => e && e.status !== "Annulé";
  const own = ev.find(e => e.id === s.eventId); if (ok(own)) return own;
  const d0 = isISO(s.date) ? Date.parse(s.date) : NaN, gap = e => Math.abs(Date.parse(e.date) - d0);
  const manual = ev.filter(e => ok(e) && e.type === "Tournage" && !String(e.id).startsWith("tg-") && norm(e.client) === norm(s.client) && isISO(e.date) && gap(e) <= 15 * 864e5
    && !(S.d.shoots || []).some(x => x.id !== s.id && x.eventId === e.id)).sort((a, b) => gap(a) - gap(b))[0];
  return manual || ev.find(e => e.id === "tg-" + s.id && ok(e)) || null;
}
/* Ouverture de l'onglet : chaque feuille en cours reprend la date de l'agenda ; le doublon « tg-… » créé par la feuille part à la corbeille */
async function tgSyncAgenda(){
  if (S._tgSync || !writable()) return; S._tgSync = true;
  try { for (const s of (S.d.shoots || []).filter(x => !x.doneAt)){
    const e = tgEvent(s); if (!e) continue;
    const b = {}; if (s.eventId !== e.id) b.eventId = e.id; if (e.date !== s.date) b.date = e.date; if (e.time && e.time !== s.time) b.time = e.time;
    if (Object.keys(b).length) await patch("shoots", s.id, b);
    if (e.id !== "tg-" + s.id && (S.d.events || []).some(x => x.id === "tg-" + s.id && x.status !== "Fait")) await S.db.collection("events").doc("tg-" + s.id).delete();
  } } catch(e){} finally { S._tgSync = false; }
}
/* Date changée dans l'agenda : la feuille liée suit tout de suite */
function tgFromEvent(eid, out){
  if (!eid || !out || out.type !== "Tournage") return;
  (S.d.shoots || []).filter(x => x.eventId === eid || "tg-" + x.id === eid).forEach(x => { if (x.date !== out.date || (out.time && x.time !== out.time)) patch("shoots", x.id, { date: out.date, time: out.time || x.time || "" }).catch(() => {}); });
}

/* Le tournage apparaît dans l'agenda : la feuille met à jour son événement (celui posé à la main s'il existe), sinon crée « tg-<id> » */
async function tgSyncEvent(id, s){
  if (!isISO(s.date)) return;
  const linked = tgEvent(Object.assign({}, s, { id }));
  if (linked && linked.id !== "tg-" + id){
    try { await patch("events", linked.id, { date: s.date, time: s.time || linked.time || "" }); if (s.eventId !== linked.id) await patch("shoots", id, { eventId: linked.id }); } catch(e){}
    return; }
  const ev = (S.d.events || []).find(e => e.id === "tg-" + id) || {};
  const people = (s.team || []).filter(x => PEOPLE.includes(x));
  const body = Object.assign(strip(ev), { client: s.client, type: "Tournage", title: "Tournage " + (s.num || s.client), date: s.date, time: s.time || "", who: people,
    status: ev.status && ev.status !== "Annulé" ? ev.status : "Prévu", place: s.place || "", note: ev.note || "Feuille de tournage dans l’onglet Tournage.", files: ev.files || [], fromShoot: id });
  try { await save("events", "tg-" + id, body); } catch(e){}
}

/* Vidéo faite → Rushs disponibles ; défaite → retirée si personne n'y a touché */
async function tgSyncRush(s, v){
  if (v.kind === "photo") return;
  const rid = "sh-" + s.id + "-" + v.id, cur = (S.d.rushes || []).find(r => r.id === rid);
  if (v.status === "fait"){
    if (cur) return;
    // Même nomenclature que les rushs saisis à la main : date du tournage, AAAA-MM_Tournage(n), titre de la vidéo, « Edit … » pour un réel sans paroles
    const d = isISO(s.date) ? s.date : (v.doneAt || today()), t = (v.title || "").trim() || TG_KINDS[v.kind];
    // Fiche du contenu : l'idée de la feuille passe « Rush disponible » (le serveur la met à jour) ; plan bonus sans idée = nouvelle fiche créée par le serveur
    await save("rushes", rid, Object.assign({ client: s.client, shotAt: d, shoot: s.num || tgNum(s.client, d, s.id), content: v.kind === "muet" && !/^[ée]dit\b/i.test(t) ? "Edit " + t : t,
      editor: (s.team || []).includes("Matis") ? "Matis" : "", link: "", status: "À monter", kind: "", fromShoot: s.id, silent: v.kind === "muet", note: (v.line || "").trim() }, v.fromIdea ? { ideeId: v.fromIdea } : {}));
  } else if (cur && cur.status === "À monter" && cur.fromShoot === s.id){
    try { await S.db.collection("rushes").doc(rid).delete(); } catch(e){}
    // « Fait » annulé : l'idée revient « À tourner » ; la fiche créée pour un plan bonus part à la corbeille (30 jours)
    const fid = cur.ideeId || v.fromIdea || "f-r-" + rid, f = (S.d.idees || []).find(x => x.id === fid);
    if (f && fid === "f-r-" + rid){ try { await S.db.collection("idees").doc(fid).delete(); } catch(e){} }
    else if (f && f.rushId === rid) await patch("idees", fid, { statut: "À tourner", rushId: "" }).catch(() => {});
  }
}
/* Plan fait sans idée (plan bonus) : on propose les idées en attente du client, ou une nouvelle fiche. null = choix annulé */
function tgChoisirIdee(ov, s){
  const used = new Set(tgItems(s).map(v => v.fromIdea).filter(Boolean));
  const free = (S.d.idees || []).filter(i => norm(i.client) === norm(s.client) && !used.has(i.id) && !i.rushId && fiRank(fiStatut(i)) <= fiRank("À tourner")).sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  if (!free.length) return Promise.resolve("");
  return new Promise(ok => { const w = el("div","tg-pick"), c = el("div","tg-pick-c"); w.appendChild(c);
    const end = v => { w.remove(); ok(v); };
    c.append(el("h3", null, "Ce plan correspond à une idée ?"), el("p","muted","Il n’était pas prévu dans la feuille. Choisis l’idée en attente de " + s.client + ", ou crée une nouvelle fiche."));
    const l = el("div","tg-pick-l"); free.slice(0, 12).forEach(i => { const b = el("button","tg-pick-i"); b.type = "button"; b.append(el("b", null, ideaLabel(i)), el("small", null, fiStatut(i) + (isISO(i.date) ? ", " + fmtD(i.date) : ""))); b.onclick = () => end(i.id); l.appendChild(b); }); c.appendChild(l);
    const a = el("div","actions"); a.append(btn("Annuler","", () => end(null)), btn("Nouvelle idée","lemon", () => end(""))); c.appendChild(a); ov.appendChild(w); }); }

/* « Pas possible » au tournage → l'élément repart dans les Idées du client (Matis, 26/11/2026) ; annulé → retiré des Idées */
async function tgSyncIdea(s, v){
  const iid = "tg-" + s.id + "-" + v.id, ids = S.d.idees || [], cur = ids.find(i => i.id === iid), src = v.fromIdea && ids.find(i => i.id === v.fromIdea);
  if (v.status === "impossible"){
    if (src){ await patch("idees", src.id, { shoot: "", shootNum: "", koShoot: s.num || fmtFR(s.date), statut: "Idée" }); return; }
    if (cur) return;
    const me = S.me || "";
    await save("idees", iid, { internal: true, by: me, kind: "Pas tourné", client: s.client, at: new Date().toISOString(), seen: [me], fromShoot: s.id,
      text: [v.title || TG_KINDS[v.kind], v.line].filter(Boolean).join("\n"), title: v.title || "", line: v.line || "", links: v.links || "", files: v.files || [], tgKind: v.kind, koShoot: s.num || fmtFR(s.date), statut: "Idée" });
  } else {
    // « Pas possible » annulé : l'idée revient dans la feuille (À tourner) ; après « Fait », c'est le serveur qui la passe « Rush disponible »
    if (src && !src.shoot) await patch("idees", src.id, Object.assign({ shoot: s.id, shootNum: s.num || "", koShoot: "" }, v.status ? {} : { statut: "À tourner" }));
    if (cur && cur.fromShoot === s.id){ try { await S.db.collection("idees").doc(iid).delete(); } catch(e){} }
  }
}
/* Même secteur : même métier dans la fiche client, ou un mot de 5 lettres ou plus en commun (« garage automobile » / « garage poids lourds ») */
function tgMetier(name){ const c = (S.d.clients || []).find(x => norm(x.name) === norm(name)); return String((c && c.metier) || "").trim(); }
function tgMemeSecteur(a, b){ if (!a || !b) return false; const k = x => norm(x).replace(/[^a-z0-9]+/g, " ").trim(); if (k(a) === k(b)) return true;
  const A = new Set(k(a).split(" ").filter(w => w.length >= 5)); return k(b).split(" ").some(w => w.length >= 5 && A.has(w)); }
/* Enregistrement d'une feuille : chaque idée prise chez un autre client devient une fiche de ce client (repriseDe), « À tourner » ; le plan pointe sur la copie */
async function tgCopieIdees(s, body, client){ const me = S.me || "";
  for (const key of ["videos","photos"]) for (let k = 0; k < (s[key] || []).length; k++){ const v = s[key][k]; if (!v._copie) continue;
    const src = (S.d.idees || []).find(x => x.id === v._copie.id) || {}, nid = "cp-" + tgId();
    await save("idees", nid, { internal: true, by: me, kind: src.kind === "Vidéo" ? "Vidéo" : "Idée interne", client, at: new Date().toISOString(), seen: me ? [me] : [],
      title: src.title || "", text: src.text || "", line: src.line || "", link: src.link || "", links: src.links || "", files: src.files || [], tgKind: src.tgKind || v.kind, format: src.format || "",
      statut: "À tourner", repriseDe: v._copie.id, repriseDeClient: v._copie.client });
    v.fromIdea = nid; delete v._copie; if (body[key] && body[key][k] && body[key][k].id === v.id) body[key][k].fromIdea = nid; } }
/* Idée → élément de feuille de tournage (titre, précision, liens et fichiers d'exemple repris) */
function ideaToItem(i){
  const t = String(i.text || "").trim(), lines = t.split("\n").map(x => x.trim()).filter(x => x && !/^https?:\/\//i.test(x));
  const first = i.title || lines[0] || (i.link ? "Vidéo d’exemple" : "Idée");
  const links = [i.link, i.links].concat(t.match(/https?:\/\/\S+/g) || []).filter(Boolean).join("\n").split("\n").filter((x, k, a) => x && a.indexOf(x) === k).join("\n");
  return { id: tgId(), kind: ["parle","muet","photo"].includes(i.tgKind) ? i.tgKind : "parle", title: first.length > 90 ? first.slice(0, 87) + "…" : first,
    line: ideaPrec(i), links, files: i.files || [], status: "", fromIdea: i.id };
}
/* Texte sous le titre d'un sujet repris d'une idée : sa précision, sinon son texte sans la ligne du titre ni les liens (Matis, 04/12/2026) */
function ideaPrec(i){
  if (String(i.line || "").trim()) return i.line;
  const l = String(i.text || "").split("\n").map(x => x.trim()).filter(x => x && !/^https?:\/\//i.test(x)), t = String(i.title || "").trim();
  if (l.length && (!t || l[0] === t)) l.shift();
  return l.join("\n").slice(0, 2000);
}
const ideaLabel = i => (i.title || String(i.text || "").split("\n")[0] || (i.link ? "Vidéo d’exemple" : "Idée")).slice(0, 110);
/* Feuilles : chaque idée reprise est marquée « prévue » ; une idée retirée de la feuille redevient libre */
async function tgMarkIdeas(id, body, s0){
  // Un élément « Pas possible » laisse son idée libre : elle reste dans les Idées du client
  const now = new Set(tgItems(body).filter(v => v.status !== "impossible").map(v => v.fromIdea).filter(Boolean)), before = tgItems(s0 || {}).concat(tgItems(body)).map(v => v.fromIdea).filter(Boolean);
  // Fiche du contenu : idée rattachée à une feuille = « À tourner » ; retirée de la feuille = « Idée »
  for (const iid of now){ const i = (S.d.idees || []).find(x => x.id === iid); if (i && (i.shoot !== id || i.shootNum !== (body.num || "") || fiRank(fiStatut(i)) < fiRank("À tourner"))) await patch("idees", iid, Object.assign({ shoot: id, shootNum: body.num || "" }, fiRank(i.statut) < fiRank("À tourner") ? { statut: "À tourner" } : {})).catch(() => {}); }
  for (const iid of before) if (!now.has(iid)){ const i = (S.d.idees || []).find(x => x.id === iid); if (i && i.shoot === id) await patch("idees", iid, Object.assign({ shoot: "", shootNum: "" }, fiStatut(i) === "À tourner" ? { statut: "Idée" } : {})).catch(() => {}); }
}

/* Mode tournage : une slide par vidéo puis par photo, swipe, Fait / Pas possible, retour en arrière */
/* Lien de référence lisible dans la diapositive : Instagram, TikTok, YouTube, Vimeo, Google Drive */
function tgEmbed(u){ u = String(u || ""); let m;
  if ((m = u.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/))) return "https://www.instagram.com/p/" + m[1] + "/embed";
  if ((m = u.match(/tiktok\.com\/@[\w.-]+\/video\/(\d+)/)) || (m = u.match(/tiktok\.com\/(?:embed\/v2\/|v\/)(\d+)/))) return "https://www.tiktok.com/embed/v2/" + m[1];
  return embedUrl(u) || ""; }
function tgLive(s0){
  const s = JSON.parse(JSON.stringify(s0)); const items = tgItems(s);
  if (!items.length) return toast("Ajoute d’abord des vidéos ou des photos à la feuille.");
  let i = Math.max(0, items.findIndex(v => !v.status)); if (items.every(v => v.status)) i = items.length; let busy = false;
  const ov = el("div","tg-live"); ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-label","Tournage " + (s.client || ""));
  document.body.appendChild(ov); document.documentElement.classList.add("tg-lock");
  const close = () => { ov.remove(); document.documentElement.classList.remove("tg-lock"); document.removeEventListener("keydown", key); };
  const persist = async v => {
    if (v.status === "fait" && v.kind !== "photo" && !v.fromIdea && !(S.d.rushes || []).some(r => r.id === "sh-" + s.id + "-" + v.id)){
      const iid = await tgChoisirIdee(ov, s); if (iid === null) throw new Error("annulé");
      if (iid){ v.fromIdea = iid; await patch("idees", iid, { shoot: s.id, shootNum: s.num || "", koShoot: "" }).catch(() => {}); } }
    const body = { videos: s.videos || [], photos: s.photos || [] };
    try { await patch("shoots", s.id, body); await tgSyncRush(s, v); await tgSyncIdea(s, v); } catch(e){ toast("Pas enregistré : vérifie la connexion, puis refais le choix."); throw e; }
  };
  const mark = async (st) => {
    if (busy || i >= items.length) return; const v = items[i]; busy = true;
    const prev = v.status; v.status = v.status === st ? "" : st; v.doneAt = v.status ? today() : "";
    draw(st === "fait" && v.status ? "ok" : v.status ? "ko" : "");
    try { await persist(v); if (v.status) setTimeout(() => { busy = false; go(1); }, 380); else busy = false; }
    catch(e){ v.status = prev; busy = false; draw(); }
  };
  const go = d => { const j = Math.min(items.length, Math.max(0, i + d)); if (j === i) return; i = j; draw("", d > 0 ? "next" : "prev"); };
  function draw(flash, dir){
    ov.textContent = "";
    const top = el("div","tg-ltop"); const ttl = el("div","tg-lt"); ttl.append(clientTag(s.client), el("span","tg-num", s.num || ""));
    const x = el("button","tg-x","×"); x.type = "button"; x.setAttribute("aria-label","Quitter le tournage"); x.onclick = close;
    top.append(ttl, el("span","tg-ctr", i < items.length ? (i + 1) + " / " + items.length : "Bilan"), x); ov.appendChild(top);
    const dots = el("div","tg-dots"); items.forEach((v, k) => { const d = el("button","tg-dot" + (v.status ? " " + v.status : "") + (k === i ? " cur" : "")); d.type = "button"; d.setAttribute("aria-label", (k + 1) + ". " + (v.title || TG_KINDS[v.kind])); d.onclick = () => { if (k !== i){ const dd = k > i ? 1 : -1; i = k; draw("", dd > 0 ? "next" : "prev"); } }; dots.appendChild(d); }); ov.appendChild(dots);
    const stage = el("div","tg-stage"); const card = el("div","tg-slide" + (dir ? " in-" + dir : "") + (flash ? " fl-" + flash : ""));
    if (i >= items.length){
      const c = tgCount(s), vids = tgVideos(s).filter(v => v.status === "fait").length;
      card.classList.add("end"); card.append(el("div","tg-kind","Bilan du tournage"), el("h2", null, c.done + " fait" + (c.done > 1 ? "s" : "") + " sur " + c.all));
      if (c.ko) card.appendChild(el("p","tg-line", plural(c.ko, "pas possible", "pas possibles") + " : " + tgItems(s).filter(v => v.status === "impossible").map(v => v.title || TG_KINDS[v.kind]).join(", ")));
      const left = tgItems(s).filter(v => !v.status); if (left.length) card.appendChild(el("p","tg-line", plural(left.length, "élément sans réponse", "éléments sans réponse") + " : " + left.map(v => v.title || TG_KINDS[v.kind]).join(", ")));
      card.appendChild(el("p","tg-line", vids ? plural(vids, "vidéo envoyée", "vidéos envoyées") + " dans Rushs disponibles, à monter." : "Aucune vidéo faite pour l’instant."));
      const b = btn("Terminer","lemon", close); card.appendChild(b);
    } else {
      const v = items[i];
      card.appendChild(el("div","tg-kind k-" + v.kind, TG_KINDS[v.kind] + (v.kind === "photo" ? "" : " · vidéo " + (tgVideos(s).indexOf(v) + 1))));
      card.appendChild(el("h2", null, v.title || "Sans titre"));
      if (v.line) card.appendChild(el("p","tg-line", v.line));
      const links = tgLinks(v.links); const embeds = links.map(u => tgEmbed(tgHref(u) || u)).filter(Boolean);
      if (embeds.length || (v.files || []).length){ const rw = el("div","tg-refs"); embeds.forEach(src => { const f = document.createElement("iframe"); f.src = src; f.className = "tg-emb"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.loading = "lazy"; rw.appendChild(f); });
        (v.files || []).forEach(fl => { const u = fileUrl(fl), ty = fl.type || "", nm = (fl.name || "").toLowerCase();
          if (/^image\//.test(ty) || /\.(jpe?g|png|webp|gif|heic)$/.test(nm)){ const im = el("img","tg-emb"); im.src = u; im.alt = fl.name || ""; rw.appendChild(im); }
          else if (/^video\//.test(ty) || /\.(mp4|mov|m4v|webm)$/.test(nm)){ const vd = el("video","tg-emb"); vd.src = u; vd.controls = true; vd.playsInline = true; vd.loop = true; vd.muted = true; vd.autoplay = true; vd.preload = "auto";
            // Vidéo d'iPhone (HEVC) que Chrome ne lit pas : carte « Ouvrir la vidéo » à la place d'un cadre noir
            vd.onerror = () => { const a3 = el("a","tg-emb tg-nov"); a3.href = u; a3.target = "_blank"; a3.rel = "noopener"; a3.append(el("b", null, "▶︎"), el("span", null, (fl.name || "Vidéo") + " : ouvrir la vidéo")); vd.replaceWith(a3); }; rw.appendChild(vd); }
          else { const a2 = el("a","tg-file", fl.name || "Fichier"); a2.href = u; a2.target = "_blank"; a2.rel = "noopener"; rw.appendChild(a2); } });
        card.appendChild(rw); }
      else { const nr = el("div","tg-noref"); nr.appendChild(el("span", null, "Aucun exemple ajouté pour cette " + (v.kind === "photo" ? "photo" : "vidéo") + ".")); nr.appendChild(btn("Ajouter un exemple","sm", () => { close(); tgEdit(s0); })); card.appendChild(nr); }
      const plain = links.filter(u => !tgEmbed(tgHref(u) || u)); if (plain.length){ const ul = el("div","tg-links"); plain.forEach(u => { const h = tgHref(u); const a = el(h ? "a" : "span", null, u.replace(/^https?:\/\/(www\.)?/, "")); if (h){ a.href = h; a.target = "_blank"; a.rel = "noopener"; } ul.appendChild(a); }); card.appendChild(ul); }
      /* fichiers de référence : affichés plus haut avec les liens */
      if (v.status) card.appendChild(el("div","tg-state " + v.status, v.status === "fait" ? "Fait" : "Pas possible"));
    }
    stage.appendChild(card); ov.appendChild(stage);
    const bot = el("div","tg-lbot");
    const bp = el("button","tg-nav","‹"); bp.type = "button"; bp.setAttribute("aria-label","Précédent"); bp.disabled = i === 0; bp.onclick = () => go(-1);
    const bn = el("button","tg-nav","›"); bn.type = "button"; bn.setAttribute("aria-label","Suivant"); bn.disabled = i >= items.length; bn.onclick = () => go(1);
    if (i < items.length){
      const v = items[i];
      const ko = el("button","tg-btn ko" + (v.status === "impossible" ? " on" : ""), v.status === "impossible" ? "Annuler « pas possible »" : "Pas possible"); ko.type = "button"; ko.onclick = () => mark("impossible");
      const okb = el("button","tg-btn ok" + (v.status === "fait" ? " on" : ""), v.status === "fait" ? "Remettre en cours" : "Fait"); okb.type = "button"; okb.onclick = () => mark("fait");
      if (!writable()){ ko.disabled = okb.disabled = true; }
      bot.append(bp, ko, okb, bn);
    } else bot.append(bp, el("span","tg-sp"), bn);
    ov.appendChild(bot);
    // Swipe
    let x0 = null, y0 = 0;
    stage.addEventListener("touchstart", e => { if (e.target.closest("video,a")) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener("touchend", e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1); }, { passive: true });
  }
  function key(e){ if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === "f" || e.key === "F") mark("fait"); else if (e.key === "p" || e.key === "P") mark("impossible"); }
  document.addEventListener("keydown", key);
  draw();
}

/* Export PDF : une page A4 à la charte, imprimée depuis un cadre caché (Enregistrer en PDF) */
function tgPdf(s, preview){
  const E = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const O = location.origin;
  const vids = tgVideos(s), parle = vids.filter(v => v.kind !== "muet"), muet = vids.filter(v => v.kind === "muet");
  let n = 0;
  const ligne = v => { if (String(v.line || "").trim() || !v.fromIdea) return v.line || ""; const i = (S.d.idees || []).find(x => x.id === v.fromIdea); return i ? ideaPrec(i) : ""; };
  const li = v => { n++; const links = tgLinks(v.links), ln = ligne(v); return `<div class="it"><span class="no">${String(n).padStart(2, "0")}</span><div><div class="ti">${E(v.title || "Sans titre")}</div>${ln ? `<div class="ln">${E(ln)}</div>` : ""}${links.length ? `<div class="lk">${links.map(E).join(" · ")}</div>` : ""}</div></div>`; };
  const sect = (title, arr) => arr.length ? `<h2>${title}</h2>${arr.map(li).join("")}` : "";
  const info = [["Date", s.date ? fmtDL(s.date) + " " + s.date.slice(0, 4) : ""], ["Heure", s.time ? fmtTime(s.time) : ""], ["Durée", s.duration], ["Lieu", s.place], ["À l’image", s.onCamera], ["Équipe", (s.team || []).join(", ")]].filter(x => x[1]);
  const rules = tgLinks(s.rules);
  const photos = (s.photos || []);
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${E(s.client)} · Feuille de tournage ${E(s.num || "")}</title><style>
@font-face{font-family:"Bebas Neue";src:url("${O}/fonts/bebas-neue.woff2") format("woff2")}
@font-face{font-family:"Inter";src:url("${O}/fonts/inter.woff2") format("woff2");font-weight:100 900}
@page{size:A4;margin:14mm 0 16mm;@bottom-left{content:"${String(s.client || "").replace(/[\\"<]/g, "")} · Feuille de tournage";font:8pt Inter,system-ui,sans-serif;color:#8A8A85;padding-left:16mm}@bottom-right{content:"Agence Gacolet";font:8pt Inter,system-ui,sans-serif;color:#8A8A85;padding-right:16mm}}
@page:first{margin-top:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:400 11pt/1.4 Inter,system-ui,sans-serif;color:#1D1D1B;background:#fff}
.pg{width:210mm;min-height:297mm;padding:0 0 14mm}
.hd{background:#1D1D1B;color:#F4F4F2;padding:12mm 16mm 9mm}
.ag{font-weight:700;font-size:8.5pt;letter-spacing:3px;color:#C6FF33}
.hd h1{font:400 44pt/0.95 "Bebas Neue";margin:5mm 0 2mm;letter-spacing:.5px}.hd h1 span{color:#C6FF33}
.sub{font-size:11pt;color:#DADAD8}
.info{display:flex;flex-wrap:wrap;gap:2mm 8mm;padding:5mm 16mm;background:#F2F2EE;font-size:9.5pt}
.info b{display:block;font-size:7.5pt;letter-spacing:1.2px;text-transform:uppercase;color:#6B6B66;font-weight:600}
.bd{padding:2mm 16mm}
h2{font:400 19pt/1 "Bebas Neue";margin:6mm 0 2mm;padding-bottom:1.5mm;border-bottom:2px solid #C6FF33;letter-spacing:.4px}
.it{display:flex;gap:4mm;padding:2mm 0;border-bottom:1px solid #E6E6E1;break-inside:avoid}
.no{font:400 20pt/1 "Bebas Neue";min-width:10mm;color:#1D1D1B}
.ti{font-weight:650;font-size:11.5pt}.ln{color:#4A4A46;font-size:10pt;white-space:pre-wrap}.lk{color:#6B6B66;font-size:8.5pt;word-break:break-all;margin-top:.5mm}
.box{margin-top:6mm;background:#1D1D1B;color:#F4F4F2;border-radius:3mm;padding:4mm 6mm;break-inside:avoid}.box b{color:#C6FF33;font:400 14pt/1 "Bebas Neue";letter-spacing:.4px;display:block;margin-bottom:1.5mm}
.box div{font-size:10pt;padding:.6mm 0}
h2{break-after:avoid}.hd,.info{break-inside:avoid}
.ft{display:flex;justify-content:space-between;font-size:8pt;color:#8A8A85;padding:0 16mm}
@media print{.pg{width:auto;min-height:0;padding:0}.ft{display:none}}
</style></head><body><div class="pg">
<div class="hd"><div class="ag">AGENCE GACOLET</div><h1>${E(s.client)}<br><span>Feuille de tournage</span></h1><div class="sub">${E(s.num || "")}</div></div>
<div class="info">${info.map(([k, v]) => `<div><b>${k}</b>${E(v)}</div>`).join("")}</div>
<div class="bd">${sect("Réels parlés", parle)}${muet.length ? `<h2>Réels sans paroles</h2>${muet.map(v => li(Object.assign({}, v, { title: v.title || "ÉDIT" }))).join("")}` : ""}
${photos.length ? `<h2>Photos</h2>${photos.map(p => `<div class="it"><span class="no">·</span><div><div class="ti">${E(p.title || "Photo")}</div>${p.line ? `<div class="ln">${E(p.line)}</div>` : ""}</div></div>`).join("")}` : ""}
${s.broll ? `<h2>À ramener</h2><div class="it"><div class="ti">${E(s.broll).replace(/\n/g, "<br>")}</div></div>` : ""}
${rules.length ? `<div class="box"><b>À respecter</b>${rules.slice(0, 3).map(r => `<div>${E(r)}</div>`).join("")}</div>` : ""}</div>
<div class="ft"><span>${E(s.client)} · Feuille de tournage</span><span>Agence Gacolet</span></div></div></body></html>`;
  if (preview){
    /* Aperçu à l'écran : la page A4 telle qu'elle sortira, sans passer par l'impression */
    const ov = el("div"); ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.82);display:flex;flex-direction:column;align-items:center;padding:14px 12px;gap:10px";
    const tb = el("div"); tb.style.cssText = "display:flex;gap:8px;align-items:center;width:min(1000px,100%);justify-content:space-between;flex:none";
    const tt = el("span", null, (s.client || "") + " · aperçu de la feuille de tournage"); tt.style.cssText = "color:#F4F4F2;font-size:14px";
    const bx = el("div"); bx.style.cssText = "display:flex;gap:8px";
    const close = () => { ov.remove(); document.removeEventListener("keydown", esc); window.removeEventListener("resize", fit); };
    const esc = e => { if (e.key === "Escape") close(); };
    bx.append(btn("Télécharger en PDF", "sm lemon", () => { close(); tgPdf(s); }), btn("Fermer", "sm", close));
    tb.append(tt, bx);
    /* La feuille A4 entière, à l'échelle de l'écran, comme une page posée sur la table */
    const wrap = el("div"); wrap.style.cssText = "flex:1;min-height:0;width:100%;overflow:auto;display:flex;justify-content:center;align-items:flex-start";
    const W = 794, H = 1123, hold = el("div"); hold.style.cssText = "position:relative;flex:none;box-shadow:0 10px 40px rgba(0,0,0,.55)";
    const pf = el("iframe"); pf.style.cssText = "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;border:0;background:#fff;transform-origin:0 0"; pf.srcdoc = html;
    let ph = H;
    const fit = () => { const k = Math.min((wrap.clientWidth - 8) / W, (wrap.clientHeight - 8) / H, 1.4); pf.style.height = ph + "px"; pf.style.transform = "scale(" + k + ")"; hold.style.width = W * k + "px"; hold.style.height = ph * k + "px"; };
    pf.onload = () => { try { const d = pf.contentWindow.document; d.documentElement.style.overflow = "hidden"; ph = Math.max(H, Math.ceil(d.documentElement.scrollHeight / H) * H); } catch(e){} fit(); };
    hold.appendChild(pf); wrap.appendChild(hold); ov.append(tb, wrap);
    window.addEventListener("resize", fit);
    ov.addEventListener("click", e => { if (e.target === ov || e.target === wrap) close(); });
    document.addEventListener("keydown", esc); document.body.appendChild(ov);
    return;
  }
  const fr = el("iframe"); fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; fr.setAttribute("aria-hidden", "true"); document.body.appendChild(fr);
  const d = fr.contentWindow.document; d.open(); d.write(html); d.close();
  const pr = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch(e){ toast("Impression impossible ici."); } setTimeout(() => fr.remove(), 60000); };
  (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(() => setTimeout(pr, 150));
  toast("Choisis « Enregistrer au format PDF » dans la fenêtre d’impression.");
}

function hubTabs(root, opts, cur, key){
  const bar = el("div","hub"); bar.setAttribute("role","tablist");
  opts.forEach(([v, l]) => { const b = el("button",null,l); b.type = "button"; b.setAttribute("role","tab"); b.setAttribute("aria-selected", String(v === cur)); b.onclick = () => { S.ui[key] = v; remember(); render(); }; bar.appendChild(b); });
  root.insertBefore(bar, root.firstChild);
}
function vAgendaHub(root){
  const opts = [["agenda","Agenda"]].concat(canSee("clients") ? [["clients","Calendrier clients"]] : []);
  const cur = opts.some(o => o[0] === S.ui.agHub) ? S.ui.agHub : "agenda";
  (cur === "clients" ? vClients : vAgenda)(root); if (opts.length > 1) hubTabs(root, opts, cur, "agHub");
}
function vTachesHub(root){
  vTaches(root);
}
/* ---------- Espaces clients (Matis, 26/11/2026) : une page par client, dans ses couleurs, avec tout ce qui le concerne ----------
   On y retrouve, déjà filtrées sur lui, les vues de l’appli (agenda, tournages, rushs, idées, stratégie, réels finis, dépôt),
   son calendrier éditorial (Metricool, temps forts, dates clés), ses bios réseau par réseau et les notes de l’équipe.
   Chaque onglet suit les droits de la page d’origine. Notes et bios : collection « cnotes » (kind note, bio, biotmp). */
const ES_NETS = [["instagram","Instagram",150],["tiktok","TikTok",80],["facebook","Facebook",101],["linkedin","LinkedIn",120]];
// Chartes relevées dans les fiches clients (00_COMMUN > clients, 26/11/2026). Police web la plus proche quand la police du client n’est pas libre.
const ES_CHARTE = { "bonobo":["#00335A","#FF3131","Jost"], "delta sud":["#D77011","#DBA905",""], "flora design":["#183020","#B05830","Poppins"],
  "france etancheite":["#273F63","#B3D7ED","Barlow Condensed"], "gaufrement bon":["#473A2F","#DFB160","Fraunces"], "kr thermolaquage":["#206491","#3DAAD1","League Gothic"],
  "la vie la construction":["#323232","#FAB500","League Spartan"], "le petit mas":["#491B2D","#87977B","EB Garamond"], "locamex":["#2A505B","#3FAECC","Barlow"],
  "meyer":["#791F11","#E9B8A8",""], "only clean":["#111111","#1E40F0",""], "paillotte":["#4D6823","#FE9800","Paytone One"], "sos pare":["#0D1660","#FFD000","Outfit"],
  "sta group":["#4A4A4A","#5FA9B8","Lato"], "sport defense":["#141414","#DFB059","Barlow"] };
const ES_FONTS = ["Poppins","Montserrat","Jost","Barlow","Barlow Condensed","League Spartan","League Gothic","Lato","Outfit","Fraunces","EB Garamond","Paytone One","Bebas Neue","Oswald","Playfair Display","Inter"];
const ES_W = ["Poppins","Montserrat","Jost","Barlow","Barlow Condensed","League Spartan","Lato","Outfit","Fraunces","EB Garamond","Oswald","Playfair Display","Inter"];
const ES_LOADED = {};
const esLink = (u, l) => { const n = linkNode(u, l); const w = el("p","es-lnk"); if (n instanceof Node) w.appendChild(n); else w.textContent = n; return w; };
const esKey = n => norm(n || "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
const esSame = (a, b) => { const x = esKey(a), y = esKey(b); return !!x && !!y && (x === y || x.startsWith(y) || y.startsWith(x)); };
function esDa(c){ const d = c.da || {}, k = esKey(c.name), hit = Object.keys(ES_CHARTE).find(x => k.startsWith(x) || k.includes(x)), ch = hit ? ES_CHARTE[hit] : null;
  return { c1: d.c1 || (ch && ch[0]) || colorOf(c.name), c2: d.c2 || (ch && ch[1]) || colorOf(c.name), font: d.font != null ? d.font : (ch && ch[2]) || "", logo: d.logo || c.logo || "" }; }
function esFont(f){ if (!f || ES_LOADED[f] || f === "Bebas Neue" || f === "Inter") return; ES_LOADED[f] = 1; const l = document.createElement("link"); l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=" + f.replace(/ /g, "+") + (ES_W.includes(f) ? ":wght@400;700" : "") + "&display=swap"; document.head.appendChild(l); }
function esLum(hex){ const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return .5; const n = parseInt(m[1], 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * ch[0] + .7152 * ch[1] + .0722 * ch[2]; }
// Couleur trop claire pour un fond sous du texte blanc : assombrie jusqu’à un contraste lisible
function esDark(hex){ let h = hex; for (let i = 0; i < 12 && esLum(h) > .16; i++){ const n = parseInt(h.slice(1), 16); h = "#" + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * .85).toString(16).padStart(2, "0")).join(""); } return h; }
function esVars(node, da){ node.style.setProperty("--es1", /^#[0-9a-f]{6}$/i.test(da.c1) ? esDark(da.c1) : da.c1); node.style.setProperty("--es2", da.c2); node.style.setProperty("--es-on2", esLum(da.c2) > .45 ? "#121211" : "#fff");
  node.style.setProperty("--es-font", da.font ? "\"" + da.font + "\", var(--text)" : "var(--display)"); if (da.font) esFont(da.font); }
const esNotes = (cn, kind) => (S.d.cnotes || []).filter(n => n.client === cn && (n.kind || "note") === kind);
// Onglets de l’espace, chacun ouvert seulement si la page d’origine est ouverte à la personne
const ES_TABS = [["apercu","Aperçu",() => true],["agenda","Agenda",() => canSee("agenda")],["editorial","Éditorial",() => canSee("publications") || canSee("clients") || canSee("agenda")],
  ["tournage","Tournages",() => canSee("tournage")],["rushs","Rushs",() => canSee("montage")],["idees","Idées",() => canSee("idees")],["strategie","Stratégie",() => canSee("strategie")],
  ["depot","Dépôt",() => canSee("depot") || canSee("reels")],["bios","Bios",() => true],["notes","Notes",() => true]];

function vEspaces(root){
  const list = S.d.clients.filter(c => c.name !== AGENCE && !c.archived).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  let c = list.find(x => x.name === S.ui.esClient) || (S.ui.esClient ? list.find(x => esSame(x.name, S.ui.esClient)) : null);
  if (!c) return esHome(root, list);
  if (c.name !== S.ui.esClient) S.ui.esClient = c.name;
  const da = esDa(c), wrap = el("div","es"); esVars(wrap, da); root.appendChild(wrap);
  wrap.appendChild(esHero(c, da, list));
  const tabs = ES_TABS.filter(t => t[2]()), cur = tabs.some(t => t[0] === S.ui.esTab) ? S.ui.esTab : "apercu";
  const nNotes = esNotes(c.name, "note").length, nIdeas = (S.d.idees || []).filter(i => i.client === c.name && !ideaVue(i, S.me || "Gabriel")).length;
  const bar = el("nav","es-tabs"); bar.setAttribute("role","tablist");
  tabs.forEach(([k, l]) => { const b = el("button", null, l); b.type = "button"; b.setAttribute("role","tab"); b.setAttribute("aria-selected", String(k === cur));
    const n = k === "notes" ? nNotes : k === "idees" ? nIdeas : 0; if (n) b.appendChild(el("span","es-n", String(n)));
    b.onclick = () => { S.ui.esTab = k; remember(); render(); }; bar.appendChild(b); });
  wrap.appendChild(bar);
  requestAnimationFrame(() => { const on = bar.querySelector("[aria-selected=true]"); if (on && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; });
  const body = el("div","es-body es-t-" + cur); wrap.appendChild(body);
  ({ apercu: esApercu, agenda: vAgenda, editorial: esEditorial, tournage: vTournage, rushs: vMontage, idees: vIdees, strategie: vStrategie, depot: esDepot, bios: esBios, notes: esNotesView })[cur](body, c, da);
}

/* Accueil des espaces : une tuile par client, dans ses couleurs */
function esHome(root, list){
  root.appendChild(head("Espaces clients", "Une page par client : son agenda, ses tournages, ses idées, sa stratégie, ses bios et les notes de l’équipe. Clique sur un client."));
  if (!list.length){ root.appendChild(el("p","empty","Aucun client pour l’instant.")); return; }
  const g = el("div","es-home"), t0 = today();
  list.forEach(c => { const da = esDa(c), b = el("button","es-tile"); b.type = "button"; esVars(b, da);
    const lg = el("span","es-tl"); if (da.logo){ const i = document.createElement("img"); i.src = da.logo; i.alt = ""; i.loading = "lazy"; lg.appendChild(i); } else lg.textContent = initials(c.name);
    const nx = S.d.events.filter(e => e.client === c.name && isISO(e.date) && e.date >= t0 && e.status !== "Annulé").sort((a, x) => (a.date + (a.time || "")).localeCompare(x.date + (x.time || "")))[0];
    const sub = nx ? (nx.type || "Rendez-vous") + " le " + fmtD(nx.date) : (c.metier || noPrice(c.formula) || "");
    b.append(lg, el("b","es-tn", c.name), el("span","es-ts", sub === "—" ? "" : sub));
    b.onclick = () => openEspace(c.name); g.appendChild(b); });
  root.appendChild(g);
}

/* Bandeau du client : logo, nom dans sa police, métier, services, réseaux, et les réglages de l’espace */
function esHero(c, da, list){
  const h = el("header","es-hero");
  const lg = el("div","es-logo"); if (da.logo){ const i = document.createElement("img"); i.src = da.logo; i.alt = ""; lg.appendChild(i); } else lg.textContent = initials(c.name);
  const tx = el("div","es-ht"); tx.appendChild(el("h1","es-name", c.name));
  const since = c.since ? "client depuis le " + fmtFR(c.since) : "", fz = noPrice(c.formula);
  const line = [c.metier ? c.metier.replace(/^./, x => x.toUpperCase()) : "", fz && fz !== "—" ? fz : "", since].filter(Boolean).join(" · "); if (line) tx.appendChild(el("p","es-line", line));
  const so = svOf(c), ks = SV_KEYS.filter(k => k in so); if (ks.length){ const sv = el("div","es-sv"); ks.forEach(k => { const s = SERVICES.find(x => x[0] === k); sv.appendChild(el("span","es-chip", s[2])); }); tx.appendChild(sv); }
  const nl = netLinks(c, true); if (nl.childNodes.length) tx.appendChild(nl);
  const side = el("div","es-hs");
  const sel = el("select","pick es-pick"); sel.setAttribute("aria-label","Changer de client"); list.forEach(x => { const o = el("option", null, x.name); o.value = x.name; sel.appendChild(o); }); sel.value = c.name; sel.onchange = () => openEspace(sel.value, S.ui.esTab);
  const acts = el("div","es-acts");
  acts.appendChild(btn("‹ Tous","sm es-b", () => { S.ui.esClient = ""; remember(); go("espaces"); }));
  const g = (S.cgroups || []).find(x => x.name === c.name); if (g && canSee("messagerie")) acts.appendChild(btn("Groupe","sm es-b", () => { S.ui.msgMode = "main"; S.ui.msgCh = g.ch; S.ui.waConv = true; remember(); go("messagerie"); }));
  if (S.role === "owner" || canSee("fiches")) acts.appendChild(btn("Fiche","sm es-b", () => editClient(c)));
  const db = btn("Couleurs et logo","sm es-b", () => esDaForm(c)); db.disabled = !writable() || !c.id; acts.appendChild(db);
  side.append(sel, acts);
  h.append(lg, tx, side); return h;
}
function esDaForm(c){ const da = esDa(c);
  openForm({ key:"esda", title: "Espace " + c.name, intro: "Couleurs, police et logo de la page du client. Repris de sa charte quand elle est dans sa fiche.",
    values: { c1: da.c1, c2: da.c2, font: da.font, logo: (c.da || {}).logoFile || [] },
    fields: [{k:"c1",label:"Couleur principale",type:"color",half:true},{k:"c2",label:"Couleur d’accent",type:"color",half:true},{k:"font",label:"Police des titres",list:ES_FONTS,ph:"Ex. Poppins (Google Fonts)"},{k:"logo",label:"Logo (une image)",type:"files"}],
    onSave: out => { const f = (out.logo || []).filter(isImg).slice(-1);
      return patch("clients", c.id, { da: { c1: out.c1, c2: out.c2, font: String(out.font || "").trim(), logo: f.length ? fileUrl(f[0]) : "", logoFile: f } }); } });
}
/* Carte de l’aperçu, avec un lien vers l’onglet complet */
function esCard(title, tab, cls){ const s = el("section","es-card" + (cls ? " " + cls : "")); const h = el("div","es-ch"); h.appendChild(el("h3", null, title));
  if (tab && ES_TABS.some(t => t[0] === tab && t[2]())){ const a = el("button","es-more","Tout voir ›"); a.type = "button"; a.onclick = () => { S.ui.esTab = tab; remember(); render(); window.scrollTo(0, 0); }; h.appendChild(a); }
  s.appendChild(h); return s; }
function esAll(fn){ const kL = S.ui.agLayers, kT = S.ui.agTypes; S.ui.agLayers = LAYERS.map(x => x[0]); S.ui.agTypes = EV_TYPES.slice(); try { return fn(); } finally { S.ui.agLayers = kL; S.ui.agTypes = kT; } }

function esApercu(root, c, da){
  const g = el("div","es-grid"), t0 = today(), me = S.me || "Gabriel"; root.appendChild(g);
  // À venir : agenda du client sur 6 semaines
  if (canSee("agenda")){ const s = esCard("À venir", "agenda"), its = esAll(agendaItems).filter(i => i.date >= t0 && i.date <= addDays(t0, 42) && i.k !== "relances").slice(0, 7);
    if (!its.length) s.appendChild(el("p","empty","Rien de prévu dans les six semaines."));
    its.forEach(i => { const r = lrow(i); r.querySelector(".lm").textContent = fmtD(i.date) + (i.time ? " " + fmtTime(i.time) : ""); s.appendChild(r); });
    const a = addBtn("Ajouter à l’agenda", () => newOnDay(t0)); a.classList.add("es-add"); s.appendChild(a); g.appendChild(s); }
  // Notes de l’équipe
  { const s = esCard("Notes de l’équipe", "notes"); s.appendChild(esComposer(c));
    const ns = esNotes(c.name, "note").sort(esNoteSort).slice(0, 3); ns.forEach(n => s.appendChild(esNoteEl(n, true)));
    if (!ns.length) s.appendChild(el("p","note","Ce qu’il faut savoir sur le client, ce qu’il a dit, ce qu’on a décidé.")); g.appendChild(s); }
  // Prochain tournage
  if (canSee("tournage")){ const s = esCard("Prochain tournage", "tournage"), sh = (S.d.shoots || []).filter(x => x.client === c.name && !x.doneAt).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    const nx = sh.find(x => !x.date || x.date >= t0) || sh[sh.length - 1];
    if (!nx){ s.appendChild(el("p","empty","Aucune feuille de tournage en cours.")); s.appendChild(addBtn("Nouvelle feuille", () => tgEdit({ client: c.name }))); }
    else { const k = tgCount(nx); s.appendChild(el("p","es-big", nx.date ? fmtDL(nx.date) : "Date à fixer"));
      s.appendChild(el("p","note", [nx.num, nx.time ? fmtTime(nx.time) : "", nx.place, (nx.team || []).join(", ")].filter(Boolean).join(" · ")));
      s.appendChild(el("p","note", k.all ? k.all + " élément" + (k.all > 1 ? "s" : "") + " à tourner" + (k.done ? ", " + k.done + " fait" + (k.done > 1 ? "s" : "") : "") : "Feuille vide"));
      const a = el("div","es-row"); a.append(btn("Lancer le tournage","sm lemon", () => tgLive(nx)), btn("Modifier","sm", () => tgEdit(nx))); s.appendChild(a); }
    g.appendChild(s); }
  // Production : rushs, réels finis, dépôt
  if (canSee("montage") || canSee("reels") || canSee("depot")){ const s = esCard("Production", canSee("depot") || canSee("reels") ? "depot" : "rushs"), st = el("div","es-stats");
    const ru = canSee("montage") ? RUSHES().filter(r => r.client === c.name) : [];
    const tiles = [];
    if (canSee("montage")) tiles.push([ru.filter(r => !rushReady(r) && !rushDone(r)).length, "rushs à monter", "rushs"], [ru.filter(r => rushReady(r) && !rushDone(r)).length, "prêts à poster", "rushs"]);
    if (canSee("reels") || canSee("depot")) tiles.push([(PD.fin[c.name] || []).length, "réels finis", "depot"], [(PD.all[c.name] || []).length, "au Dépôt", "depot"]);
    tiles.forEach(([n, l, tab]) => { const b = el("button","es-stat"); b.type = "button"; b.append(el("b", null, String(n)), el("span", null, l)); b.onclick = () => { S.ui.esTab = tab; remember(); render(); }; st.appendChild(b); });
    s.appendChild(st); g.appendChild(s); }
  // Idées
  if (canSee("idees")){ const s = esCard("Idées", "idees"), ids = (S.d.idees || []).filter(i => i.client === c.name).sort((a, b) => (b.at || "").localeCompare(a.at || ""));
    const free = ids.filter(i => !i.shoot);
    s.appendChild(el("p","note", ids.length ? plural(free.length, "idée libre", "idées libres") + (ids.length - free.length ? ", " + (ids.length - free.length) + " déjà dans une feuille" : "") : "Aucune idée pour l’instant."));
    const ul = el("ul","es-list"); free.slice(0, 4).forEach(i => { const li = el("li"); li.append(el("span","pill" + (ideaInternal(i) ? " l1" : ""), ideaInternal(i) ? (i.link ? "Vidéo" : "Équipe") : "Client"), el("span", null, (i.title || i.text || i.kind || "Idée").slice(0, 110))); ul.appendChild(li); }); s.appendChild(ul);
    const a = el("div","es-row"); const b1 = addBtn("Ajouter une idée", () => editIdee({ client: c.name })); const b2 = btn("Ajouter une vidéo","sm", () => editIdeeVideo({ client: c.name })); b2.disabled = !writable(); a.append(b1, b2); s.appendChild(a); g.appendChild(s); }
  // Stratégie
  if (canSee("strategie")){ const st = STRATS().find(x => x.client === c.name) || STRATS().find(x => esSame(x.client, c.name)), s = esCard("Stratégie", "strategie");
    if (!st) s.appendChild(el("p","empty","Pas encore de fiche stratégie."));
    else { const p = sxParse(st.raw); s.appendChild(el("p","note", ["Plan " + (p.plan || "?"), p.end ? "cycle jusqu’au " + fmtFR(p.end) : ""].filter(Boolean).join(" · ")));
      const ul = el("ul","sx-goals"); p.goals.slice(0, 4).forEach(gl => { const x = sxState(st, gl), li = el("li"); li.append(el("span", null, gl.ind), el("span","pill " + x.cls, x.label + (x.last ? " (" + sxFmt(x.last.val) + ")" : ""))); ul.appendChild(li); }); s.appendChild(ul); }
    g.appendChild(s); }
  // Bio du moment
  { const s = esCard("Bio Instagram", "bios"), tmp = esTmpNow(c.name, "instagram"), bio = esNotes(c.name, "bio").find(b => b.net === "instagram");
    if (tmp){ s.appendChild(el("span","pill l2","Bio du moment jusqu’au " + fmtD(tmp.to))); s.appendChild(el("p","es-bio", tmp.text)); }
    else if (bio && bio.text) s.appendChild(el("p","es-bio", bio.text));
    else s.appendChild(el("p","empty","Bio pas encore écrite dans l’appli."));
    g.appendChild(s); }
  // À retenir (fiche)
  if (c.remember || c.ask || c.contact || c.tel){ const s = esCard("À retenir"); const dl = el("dl","es-dl");
    [["Contact", [c.contact, c.tel].filter(Boolean).join(", ")],["À retenir", c.remember],["À demander", c.ask],["Tournage", c.shoot],["Publications / mois", c.perMonth]].forEach(([k, v]) => { if (!v) return; dl.append(el("dt", null, k), el("dd", null, v)); });
    s.appendChild(dl); g.appendChild(s); }
}

/* Éditorial : publications du mois lues sur Metricool, événements éditoriaux, temps forts et dates clés du client */
function esEditorial(root, c){
  const mk = S.ui.esM || monthKey(), t0 = today();
  const nav = [btn("‹","icon", () => { S.ui.esM = addMonths(mk + "-01", -1).slice(0, 7); render(); }), btn("Ce mois","", () => { S.ui.esM = ""; render(); }), btn("›","icon", () => { S.ui.esM = addMonths(mk + "-01", 1).slice(0, 7); render(); })];
  root.appendChild(head(["Calendrier éditorial", monthLabel(mk)], "Ce qui est posté et programmé sur Metricool, les événements éditoriaux et les temps forts du client.", nav));
  const map = {}, put = (d, x) => { (map[d] = map[d] || []).push(x); };
  let R = null, row = null;
  if (canSee("publications")){ loadPubs(mk); R = (S.pubs || {})[mk]; row = R && (R.rows || R.plan || []).find(r => r.client === c.name) || (R && (R.rows || R.plan || []).find(r => esSame(r.client, c.name)));
    (row && row.items || []).forEach(x => { if (x.d) put(x.d.slice(0, 10), { k: "pub", x }); }); }
  if (canSee("agenda")) S.d.events.filter(e => e.client === c.name && e.type === "Éditorial" && isISO(e.date) && e.date.slice(0, 7) === mk).forEach(e => put(e.date, { k: "ev", e }));
  // Fiches de contenu datées (une seule fiche par contenu) ; celles déjà vues sur Metricool ne sont pas répétées
  if (canSee("idees")) (S.d.idees || []).filter(f => esSame(f.client, c.name) && isISO(f.date) && f.date.slice(0, 7) === mk && !(row && fiRank(fiStatut(f)) >= fiRank("Programmée") && f.mcId)).forEach(f => put(f.date, { k: "fi", f }));
  if (canSee("clients")) S.d.cevents.filter(e => e.client === c.name && isISO(e.date) && e.date.slice(0, 7) === mk).forEach(e => put(e.date, { k: "ce", e }));
  // Bilan du mois
  if (canSee("publications")){ const st = el("div","es-stats");
    if (!R) st.appendChild(el("p","note","Lecture de Metricool…"));
    else if (!row) st.appendChild(el("p","note","Ce client n’est pas dans le plan de publication de Metricool."));
    else { const plan = (Number(row.stat) || 0) + (Number(row.video) || 0), done = (row.statDone || 0) + (row.vidDone || 0), sched = (row.statSched || 0) + (row.vidSched || 0);
      [[R.ok ? done + " / " + plan : "— / " + plan, "publiées"], [R.ok ? sched : "—", "programmées"], [R.ok ? Math.max(0, plan - done - sched) : "—", "à programmer"]].forEach(([n, l]) => { const s = el("div","es-stat"); s.append(el("b", null, String(n)), el("span", null, l)); st.appendChild(s); });
      const b = btn("Récap du mois","sm", () => pubRecap(row, mk, R.ok)); b.style.alignSelf = "center"; st.appendChild(b); }
    root.appendChild(st); }
  // Grille du mois
  { const d0 = parseISO(mk + "-01"), off = (d0.getDay() + 6) % 7, nd = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
    const dw = el("div","dow"); ["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].forEach(d => dw.appendChild(el("span", null, d)));
    const g = el("div","cal es-cal");
    for (let i = 0; i < Math.ceil((off + nd) / 7) * 7; i++){ const d = new Date(d0); d.setDate(1 - off + i); const k = iso(d), cell = el("div","day");
      if (d.getMonth() !== d0.getMonth()) cell.classList.add("out"); if (k === t0) cell.classList.add("today"); cell.appendChild(el("span","num", String(d.getDate())));
      (map[k] || []).forEach(o => { let n;
        if (o.k === "pub"){ const x = o.x; n = el(x.url ? "a" : "span","es-pub " + (x.st === "done" ? "ok" : x.st === "err" ? "err" : "sched")); if (x.url){ n.href = x.url; n.target = "_blank"; n.rel = "noopener"; }
          if (x.img){ const im = el("img"); im.src = x.img; im.alt = ""; im.loading = "lazy"; n.appendChild(im); } else n.appendChild(el("i", null, x.vid ? "▶" : "■"));
          n.appendChild(el("span", null, (x.sub === "bio" ? "Lire la bio · " : "") + (x.text || (x.vid ? "Réel" : "Post")).slice(0, 60))); n.title = (x.st === "done" ? "Postée" : x.st === "err" ? "Erreur" : "Programmée") + " · " + (x.text || ""); }
        else if (o.k === "ev"){ n = el("button","es-ev", (o.e.time ? fmtTime(o.e.time) + " " : "") + (o.e.title || "Éditorial")); n.type = "button"; n.onclick = () => openEvent(o.e); }
        else if (o.k === "fi"){ const st = fiStatut(o.f); n = el("button","es-ev fi" + (fiRank(st) < fiRank("Rush disponible") ? " sans" : ""), ideaLabel(o.f)); n.type = "button"; n.title = st + (o.f.dateFixe ? ", date confirmée" : ", date envisagée"); n.onclick = () => editIdee(o.f); }
        else { n = el("button","es-ev ce", o.e.subject || "Temps fort"); n.type = "button"; n.onclick = () => openCevent(o.e); }
        cell.appendChild(n); });
      g.appendChild(cell); }
    root.append(dw, g); }
  // Temps forts du client
  if (canSee("clients")){ const h = el("h2","fin-h","Temps forts"); root.appendChild(h);
    const tl = el("div","filters"); tl.appendChild(addBtn("Ajouter un temps fort", () => editCevent({ client: c.name }))); tl.appendChild(el("span","muted","Préparer " + (c.leadWeeks || 3) + " semaines avant la date.")); root.appendChild(tl);
    const rows = S.d.cevents.filter(e => e.client === c.name && (e.date || "") >= addDays(t0, -31)).sort((a, b) => a.date.localeCompare(b.date));
    const {w, tb} = table(["Date","Quoi","À faire","Préparer avant le","Fait"]);
    rows.forEach(e => { const pb = prepBy(e), late = !e.done && pb && pb < t0 && e.date >= t0; const tr = el("tr","row" + (e.done || e.date < t0 ? " done" : "") + (late ? " r3" : "")); tr.onclick = () => openCevent(e);
      td(tr, fmtD(e.date),"nw"); const q = td(tr, el("span","ttl", e.subject),"w"); if (e.piste){ q.appendChild(document.createTextNode(" ")); q.appendChild(el("span","pill","Piste")); }
      td(tr, el("div","note", e.todo)); td(tr, fmtD(pb),"nw"); td(tr, checkbox(e.done, v => patch("cevents", e.id, { done: v }))); tb.appendChild(tr); });
    root.appendChild(rows.length ? w : el("p","empty","Aucun temps fort à venir pour ce client.")); }
  // Dates clés qui le concernent
  if (canSee("agenda") || canSee("clients")){ const ks = S.d.keydates.filter(k => (k.clients || []).some(x => x === c.name || x === "Tous") && (k.end || k.date) >= t0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
    if (ks.length){ root.appendChild(el("h2","fin-h","Dates clés")); const {w, tb} = table(["Date","Événement","Préparer avant le"]);
      ks.forEach(k => { const tr = el("tr","row"); tr.onclick = () => openKeydate(k); td(tr, fmtD(k.date) + (k.end ? " → " + fmtD(k.end) : ""),"nw"); td(tr, k.label,"ttl w"); td(tr, fmtD(addDays(k.date, -21)),"nw"); tb.appendChild(tr); });
      root.appendChild(w); } }
}

/* Dépôt : réels finis puis dépôts en cours, filtrés sur le client */
function esDepot(root){ if (canSee("reels")) vReels(root); if (canSee("depot")){ const box = el("div","es-sub"); root.appendChild(box); vDepot(box); } }

/* Bios : la bio habituelle de chaque réseau (aperçu comme sur le téléphone) et les bios du moment (offre, réel « lire la bio ») */
function esTmpNow(cn, net){ const t = today(); return esNotes(cn, "biotmp").filter(b => (!net || b.net === net) && b.from <= t && (!b.to || b.to >= t)).sort((a, b) => (b.from || "").localeCompare(a.from || ""))[0] || null; }
function esBios(root, c, da){
  root.appendChild(head("Bios", "La bio de chaque réseau, prête à copier, et les bios du moment pour une offre ou un réel « lire la bio ».", [addBtn("Bio du moment", () => esTmpForm(c, {}))]));
  const t0 = today(), tmps = esNotes(c.name, "biotmp").sort((a, b) => (a.from || "").localeCompare(b.from || "")), live = tmps.filter(b => !b.to || b.to >= t0);
  // Bios du moment
  if (live.length){ root.appendChild(el("h2","fin-h","Bios du moment")); const ul = el("div","es-tmps");
    live.forEach(b => { const on = b.from <= t0, card = el("article","es-tmp" + (on ? " on" : "")); const h = el("div","es-ch");
      h.append(el("b", null, b.title || "Bio du moment"), el("span","pill " + (on ? "l2" : "l1"), on ? "En ligne jusqu’au " + fmtD(b.to) : "Du " + fmtD(b.from) + " au " + fmtD(b.to))); card.appendChild(h);
      card.appendChild(el("p","note", (ES_NETS.find(n => n[0] === b.net) || [0, b.net])[1] + " · mettre en ligne le " + fmtD(b.from) + ", remettre la bio habituelle le " + fmtD(addDays(b.to, 1))));
      card.appendChild(el("p","es-bio", b.text)); if (b.link) card.appendChild(esLink(b.link, b.link));
      const a = el("div","es-row"); a.append(btn("Copier","sm", () => esCopy(b.text)), btn("Rappels en tâches","sm", () => esTmpTasks(c, b)), btn("Modifier","sm", () => esTmpForm(c, b))); card.appendChild(a); ul.appendChild(card); });
    root.appendChild(ul); }
  // Réels « lire la bio » du mois (Metricool)
  if (canSee("publications")){ const mk = monthKey(); loadPubs(mk); const R = (S.pubs || {})[mk], row = R && (R.rows || R.plan || []).find(r => esSame(r.client, c.name));
    const lb = (row && row.items || []).filter(x => x.sub === "bio" && x.d && x.d.slice(0, 10) >= t0);
    if (lb.length){ const p = el("p","status", "Réels « lire la bio » à venir : " + lb.map(x => fmtD(x.d.slice(0, 10))).join(", ") + ". Prévois la bio du moment pour ces dates."); root.appendChild(p); } }
  // Bios habituelles
  root.appendChild(el("h2","fin-h","Bios habituelles"));
  const docs = esNotes(c.name, "bio"), nets = ES_NETS.filter(([k]) => c[k] || docs.some(d => d.net === k));
  const g = el("div","es-bios");
  (nets.length ? nets : ES_NETS.slice(0, 2)).forEach(([k, l, max]) => { const d = docs.find(x => x.net === k) || null, tmp = esTmpNow(c.name, k);
    const card = el("article","es-phone"); esVars(card, da);
    const top = el("div","es-ph-top"); top.append(el("b", null, l), el("span","note", c[k] ? "@" + String(c[k]).replace(/^https?:\/\/(www\.)?[^/]+\//, "").replace(/^@/, "").replace(/\/$/, "") : ""));
    card.appendChild(top);
    const pr = el("div","es-ph"); const av = el("div","es-logo sm"); if (da.logo){ const i = document.createElement("img"); i.src = da.logo; i.alt = ""; av.appendChild(i); } else av.textContent = initials(c.name);
    const id = el("div"); id.append(el("b", null, (d && d.name) || c.name)); if (d && d.cat) id.appendChild(el("div","note", d.cat)); pr.append(av, id); card.appendChild(pr);
    if (d && d.text){ card.appendChild(el("p","es-bio", d.text)); const n = [...d.text].length; card.appendChild(el("p","note" + (n > max ? " es-over" : ""), n + " / " + max + " caractères")); }
    else card.appendChild(el("p","empty","Bio à écrire."));
    if (d && d.link) card.appendChild(esLink(d.link, d.link.replace(/^https?:\/\//, "")));
    if (d && d.cta) card.appendChild(el("span","es-cta", d.cta));
    if (d && d.highlights){ const hl = el("div","es-hl"); d.highlights.split("\n").map(x => x.trim()).filter(Boolean).forEach(x => { const s = el("span"); s.append(el("i"), el("small", null, x)); hl.appendChild(s); }); card.appendChild(hl); }
    if (d && d.note) card.appendChild(el("p","note es-reg", "Réglages : " + d.note));
    if (tmp) card.appendChild(el("p","status", "En ce moment, bio du moment « " + (tmp.title || "") + " » jusqu’au " + fmtD(tmp.to) + "."));
    const a = el("div","es-row"); if (d && d.text) a.appendChild(btn("Copier la bio","sm", () => esCopy(d.text))); const e = btn(d ? "Modifier" : "Écrire la bio","sm" + (d ? "" : " lemon"), () => esBioForm(c, k, d)); e.disabled = !writable(); a.appendChild(e); card.appendChild(a);
    g.appendChild(card); });
  root.appendChild(g);
  const rest = ES_NETS.filter(([k]) => !nets.some(n => n[0] === k) && (nets.length || !ES_NETS.slice(0, 2).some(n => n[0] === k)));
  if (rest.length){ const r = el("div","filters"); r.appendChild(el("span","muted","Ajouter un réseau :")); rest.forEach(([k, l]) => { const b = btn(l,"sm", () => esBioForm(c, k, null)); b.disabled = !writable(); r.appendChild(b); }); root.appendChild(r); }
  const old = tmps.filter(b => b.to && b.to < t0).reverse(); if (old.length){ const det = el("details","box"); det.appendChild(el("summary", null, "Bios du moment passées (" + old.length + ")"));
    old.forEach(b => { const it = el("p","note"); it.textContent = fmtD(b.from) + " → " + fmtD(b.to) + " · " + (b.title || "") + " : " + (b.text || ""); it.style.cursor = "pointer"; it.onclick = () => esTmpForm(c, b); det.appendChild(it); }); root.appendChild(det); }
}
function esCopy(t){ (navigator.clipboard ? navigator.clipboard.writeText(t || "") : Promise.reject()).then(() => toast("Copié.")).catch(() => toast("Copie impossible ici.")); }
function esCounter(id, max){ setTimeout(() => { const ta = document.getElementById(id); if (!ta) return; const s = el("small","es-count"); ta.after(s); const up = () => { const n = [...ta.value].length; s.textContent = n + " / " + max + " caractères"; s.classList.toggle("es-over", n > max); }; ta.addEventListener("input", up); up(); }, 0); }
function esBioForm(c, net, d){ if (!writable()) return; const [, l, max] = ES_NETS.find(n => n[0] === net);
  openForm({ key:"esb", title: "Bio " + l + ", " + c.name, values: Object.assign({ name: c.name }, d || {}),
    fields: [{k:"name",label:"Nom affiché",half:true},{k:"cat",label:"Catégorie affichée",half:true,ph:"Ex. Paysagiste"},{k:"text",label:"Bio (" + max + " caractères au plus)",type:"textarea",rows:5},{k:"link",label:"Lien",ph:"https://"},{k:"cta",label:"Bouton d’action",half:true,ph:"Ex. Appeler, Devis, Itinéraire"},{k:"highlights",label:"Stories à la une (une par ligne)",type:"textarea",rows:3,half:true},{k:"note",label:"Réglages et remarques",type:"textarea",rows:2,ph:"Ex. compte professionnel, catégorie masquée, lien vers le formulaire de devis"}],
    onDelete: d ? () => remove("cnotes", d.id) : null,
    onSave: out => save("cnotes", d ? d.id : null, Object.assign(d ? strip(d) : { kind: "bio", client: c.name, net }, out, { by: S.me || "", at: new Date().toISOString() })) });
  esCounter("f-esb-text", max); }
function esTmpForm(c, b){ if (!writable()) return; const t = today();
  openForm({ key:"est", title: b.id ? "Bio du moment" : "Nouvelle bio du moment", intro: b.id ? "" : "Pour une offre, un événement ou un réel « lire la bio ». La bio habituelle revient à la date de fin.",
    values: Object.assign({ net: "instagram", from: t, to: addDays(t, 7) }, b),
    fields: [{k:"title",label:"Pour quoi",ph:"Ex. Offre de Noël, réel lire la bio du 04/12",req:"Indique pour quoi."},{k:"net",label:"Réseau",type:"select",options:ES_NETS.map(n => [n[0], n[1]])},{k:"from",label:"Du",type:"date",half:true,req:"Indique la date de début."},{k:"to",label:"Au",type:"date",half:true,req:"Indique la date de fin."},{k:"text",label:"Bio du moment",type:"textarea",rows:5,req:"Écris la bio."},{k:"link",label:"Lien",ph:"https://"},{k:"note",label:"Note",type:"textarea",rows:2}],
    onDelete: b.id ? () => remove("cnotes", b.id) : null,
    onSave: out => { if (out.to < out.from){ toast("La date de fin est avant le début."); return Promise.reject(new Error("dates")); }
      return save("cnotes", b.id || null, Object.assign(b.id ? strip(b) : { kind: "biotmp", client: c.name, by: S.me || "", at: new Date().toISOString() }, out)); } });
  esCounter("f-est-text", (ES_NETS.find(n => n[0] === (b.net || "instagram")) || [0, 0, 150])[2]); }
function esTmpTasks(c, b){ if (!writable()) return;
  openForm({ key:"estt", title: "Rappels pour la bio du moment", intro: "Deux tâches : mettre la bio en ligne le " + fmtD(b.from) + ", remettre la bio habituelle le " + fmtD(addDays(b.to, 1)) + ".", values: { who: "Clara" },
    fields: [{k:"who",label:"Qui",type:"select",options:OWNERS}],
    onSave: async out => { const net = (ES_NETS.find(n => n[0] === b.net) || [0, b.net])[1];
      await save("tasks", null, { who: out.who, pole: "99", client: c.name, date: b.from, title: "Bio " + net + " : mettre « " + (b.title || "bio du moment") + " »", note: b.text + (b.link ? " Lien : " + b.link : ""), done: false });
      await save("tasks", null, { who: out.who, pole: "99", client: c.name, date: addDays(b.to, 1), title: "Bio " + net + " : remettre la bio habituelle", note: "Fin de « " + (b.title || "bio du moment") + " ».", done: false }); },
    done: "Deux tâches créées." }); }

/* Notes de l’équipe sur le client : épinglées en haut, puis les plus récentes */
const esNoteSort = (a, b) => (!!b.pin - !!a.pin) || (b.at || "").localeCompare(a.at || "");
function esComposer(c){ const f = el("form","es-comp"); const ta = el("textarea"); ta.rows = 2; ta.placeholder = "Écrire une note sur " + c.name + "…"; ta.id = "es-note-" + c.id; ta.disabled = !writable();
  const b = el("button","btn sm lemon","Ajouter"); b.type = "submit"; b.disabled = !writable();
  f.onsubmit = async e => { e.preventDefault(); const t = ta.value.trim(); if (!t) return; b.disabled = true; try { await save("cnotes", null, { kind: "note", client: c.name, text: t, by: S.me || "", at: new Date().toISOString(), pin: false, files: [] }); ta.value = ""; toast("Note ajoutée."); } finally { b.disabled = false; } };
  ta.onkeydown = e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) f.requestSubmit(); };
  f.append(ta, b); return f; }
function esNoteEl(n, compact){ const a = el("article","es-note" + (n.pin ? " pin" : ""));
  const h = el("div","es-nh"); h.append(avatarEl(n.by || "?", 26), el("b", null, n.by || ""), el("small", null, waTime(n.at) + (n.editedAt ? " (modifiée)" : ""))); if (n.pin) h.appendChild(el("span","pill l2","Épinglée")); a.appendChild(h);
  const p = el("p","es-nt"); linkify(p, n.text || ""); a.appendChild(p);
  if ((n.files || []).length){ const m = el("div","id-media"); n.files.forEach(x => m.appendChild(attachEl(x))); a.appendChild(m); }
  if (!compact){ const r = el("div","es-row"); const pb = btn(n.pin ? "Désépingler" : "Épingler","sm", () => patch("cnotes", n.id, { pin: !n.pin })); pb.disabled = !writable(); const eb = btn("Modifier","sm", () => esNoteForm(n)); eb.disabled = !writable(); r.append(pb, eb); a.appendChild(r); }
  else { a.style.cursor = "pointer"; a.onclick = () => esNoteForm(n); }
  return a; }
function esNoteForm(n){ if (!writable()) return;
  openForm({ key:"esn", title: "Note sur " + n.client, values: n, fields: [{k:"text",label:"Note",type:"textarea",rows:7,req:"Écris la note."},{k:"pin",label:"Épinglée en haut",type:"check"},{k:"files",label:"Fichiers (images, PDF)",type:"files"}],
    onDelete: () => remove("cnotes", n.id),
    onSave: out => save("cnotes", n.id, Object.assign(strip(n), out, { editedAt: new Date().toISOString(), editedBy: S.me || "" })) }); }
function esNotesView(root, c){
  root.appendChild(head("Notes de l’équipe", "Ce qu’on sait du client, ce qu’il a dit, ce qu’on a décidé. Visible par l’équipe seulement."));
  root.appendChild(esComposer(c));
  const ns = esNotes(c.name, "note").sort(esNoteSort);
  if (!ns.length){ root.appendChild(el("p","empty","Aucune note pour l’instant.")); return; }
  const g = el("div","es-notes"); ns.forEach(n => g.appendChild(esNoteEl(n, false))); root.appendChild(g);
}

const RENDER = {espaces:vEspaces, strategie:vStrategie, fiches:vFiches, parametres:vParametres, accueil:vAccueil, agenda:vAgendaHub, taches:vTachesHub, commercial:vCommercial, campagnes:vMeta, montage:vMontage, tournage:vTournage, publications:vPublications, depot:vDepot, reels:vReels, atelier:vAtelier, clients:vClients, messagerie:vMessagerie, vocal:vVocal, formation:vFormation, idees:vIdees, retours:vRetours};
/* Chargement progressif : des blocs gris qui respirent à la place de « Chargement… » */
function skeleton(n){ const w = el("div","sk-wrap"); w.setAttribute("aria-busy","true"); w.setAttribute("aria-label","Chargement");
  if (!n){ const t = el("div","sk sk-bar"); w.appendChild(t); n = 7; }
  for (let i = 0; i < n; i++){ const r = el("div","sk-row"); r.append(el("span","sk sk-dot"), el("span","sk sk-line"), el("span","sk sk-short")); r.style.animationDelay = (i * 60) + "ms"; w.appendChild(r); }
  return w; }
/* ---------- Recherche partout (Cmd+K ou Ctrl+K) : clients, tâches, messages, prospects, idées, tournages, onglets ---------- */
let SRCH = null;
function srchItems(){
  const me = S.me || "Gabriel", out = [], add = (kind, label, sub, words, act) => out.push({ kind, label: label || "", sub: sub || "", key: norm([label, sub, words].join(" ")), act });
  Object.keys(RENDER).filter(canSee).forEach(v => add("Onglet", SHORT[v] || v, "Aller à l’onglet", "", () => go(v)));
  (S.d.clients || []).filter(c => c.name !== AGENCE).forEach(c => add("Client", c.name, [c.formula, c.contact].filter(Boolean).join(" · "), [c.remember, c.ask].join(" "), () => { if (canSee("espaces")) return openEspace(c.name); go("fiches"); if (S.role === "owner") setTimeout(() => editClient(c), 60); }));
  (S.d.tasks || []).forEach(t => add("Tâche", t.title, [quiTxt(t), t.client, t.done ? "terminée" : t.date ? fmtD(t.date) : ""].filter(Boolean).join(" · "), t.note, () => { go("taches"); setTimeout(() => openTask(t), 60); }));
  (S.d.commercial || []).forEach(c => add("Commercial", c.company, [c.kind, c.stage, coOwner(c)].filter(Boolean).join(" · "), [c.notes, c.contact, c.nextAction].join(" "), () => { go("commercial"); setTimeout(() => openCommercial(c), 60); }));
  (S.d.idees || []).forEach(i => add("Idée", (i.text || i.kind || "Idée").slice(0, 90), [i.client, ideaFrom(i)].join(" · "), "", () => { S.ui.idClient = i.client || ""; remember(); go("idees"); }));
  (S.d.shoots || []).forEach(s => add("Tournage", "Tournage " + (s.client || ""), [s.date ? fmtD(s.date) : "date à fixer", s.place].filter(Boolean).join(" · "), tgItems(s).map(v => v.title).join(" "), () => { go("tournage"); setTimeout(() => tgEdit(s), 60); }));
  (S.d.messages || []).filter(m => m.text && !String(m.ch || "").startsWith("tg:") || (m.text && String(m.ch || "").startsWith("tg:"))).slice(-3000).reverse().forEach(m => add("Message", m.text.slice(0, 110), (m.who || "") + " · " + chName(m.ch) + " · " + waTime(m.at), "", () => { const shoot = String(m.ch).startsWith("tg:"); S.ui.msgMode = shoot ? "shoot" : "main"; if (shoot) S.ui.msgShoot = m.ch; else S.ui.msgCh = m.ch; S.ui.waConv = true; remember(); go("messagerie"); }));
  return out;
}
function openSearch(){
  if (SRCH) return; const items = srchItems(); let sel = 0, shown = [];
  const ov = el("div","srch-ov"); ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-label","Rechercher");
  const box = el("div","srch-box"); const top = el("div","srch-top"); const ic = el("span","srch-ic"); ic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  const inp = el("input"); inp.type = "search"; inp.placeholder = "Un client, une tâche, un message…"; inp.setAttribute("aria-label","Rechercher"); top.append(ic, inp, el("kbd", null, "Échap")); box.appendChild(top);
  const list = el("div","srch-list"); list.setAttribute("role","listbox"); box.appendChild(list); ov.appendChild(box);
  let LID = 0; const close = () => { ov.remove(); SRCH = null; document.removeEventListener("keydown", key, true); layerClose(LID); };
  const pick = it => { close(); it.act(); };
  const draw = () => { list.textContent = ""; const q = norm(inp.value.trim());
    if (!q){ shown = items.filter(i => i.kind === "Onglet").slice(0, 8); }
    else { const ws = q.split(/\s+/); shown = items.filter(i => ws.every(w => i.key.includes(w))).map(i => [i, (norm(i.label).startsWith(ws[0]) ? 0 : 1) + (i.kind === "Message" ? 2 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]).slice(0, 40); }
    if (sel >= shown.length) sel = 0;
    if (!shown.length){ list.appendChild(el("p","srch-empty","Rien ne correspond à « " + inp.value.trim() + " ».")); return; }
    let last = ""; shown.forEach((it, i) => { if (it.kind !== last){ list.appendChild(el("div","srch-grp", it.kind === "Onglet" ? "Onglets" : it.kind === "Commercial" ? "Commercial" : it.kind + "s")); last = it.kind; }
      const b = el("button","srch-it" + (i === sel ? " on" : "")); b.type = "button"; b.setAttribute("role","option"); b.setAttribute("aria-selected", String(i === sel));
      const t = el("span","srch-t"); t.append(el("b", null, it.label), el("small", null, it.sub)); b.append(t, el("span","srch-k", it.kind));
      b.onmouseenter = () => { sel = i; list.querySelectorAll(".srch-it").forEach((x, j) => x.classList.toggle("on", j === sel)); };
      b.onclick = () => pick(it); list.appendChild(b); });
    const on = list.querySelector(".srch-it.on"); if (on) on.scrollIntoView({ block: "nearest" }); };
  const key = e => { if (e.key === "Escape"){ e.preventDefault(); close(); } else if (e.key === "ArrowDown"){ e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); draw(); } else if (e.key === "ArrowUp"){ e.preventDefault(); sel = Math.max(0, sel - 1); draw(); } else if (e.key === "Enter" && shown[sel]){ e.preventDefault(); pick(shown[sel]); } };
  inp.oninput = () => { sel = 0; draw(); }; ov.onclick = e => { if (e.target === ov) close(); };
  document.addEventListener("keydown", key, true); document.body.appendChild(ov); SRCH = ov; LID = layerOpen(close); draw(); inp.focus();
}
document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K") && S.ready !== undefined && S.d){ e.preventDefault(); SRCH ? null : openSearch(); } });
{ const a = document.getElementById("srch"), b = document.getElementById("msrch"); if (a) a.onclick = openSearch; if (b) b.onclick = openSearch; }
function go(v){ if (BK_PENDING){ BK_PENDING.then(() => go(v)); return; } if (MERGED[v]){ S.ui[MERGED[v][1]] = v; remember(); v = MERGED[v][0]; } if (location.hash !== "#"+v) location.hash = v; else { S.view = v; render(); } }
function fromHash(){ let h = (location.hash||"").replace("#",""); if (h === "espaces") S.ui.esClient = ""; else if (h.startsWith("espaces/")){ try { S.ui.esClient = decodeURIComponent(h.slice(8)); } catch(e){} h = "espaces"; } if (h === "editorial"){ S.ui.agClient = AGENCE; if (!S.ui.agLayers.includes("posts")) S.ui.agLayers = S.ui.agLayers.concat("posts"); h = "agenda"; } if (MERGED[h] && canSee(h)){ S.ui[MERGED[h][1]] = h; h = MERGED[h][0]; } S.view = RENDER[h] && canSee(h) ? h : "accueil"; }
window.addEventListener("hashchange", () => { LAST_HASH = location.hash; const go = () => { fromHash(); render(); window.scrollTo(0,0); }; if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches && !matchMedia("(max-width:640px)").matches) document.startViewTransition(go); else go(); });
const ICONS = {
  retours:'<path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4.5 3.5v-3.5a2 2 0 0 1-1-1.7z"/><path d="M12 7.8v4M12 14.6v.01"/>',
  finance:'<rect x="3.5" y="6" width="17" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9v.01M17.5 15v.01"/>',
  chalet:'<path d="M3 19.5h18M5 19.5V11l7-6.5 7 6.5v8.5"/><path d="M10 19.5v-5h4v5M2.5 12.5 12 4l9.5 8.5"/>',
  espaces:'<rect x="3.5" y="4" width="17" height="16" rx="3"/><circle cx="12" cy="10" r="2.8"/><path d="M7.2 17c.8-2 2.6-3.1 4.8-3.1s4 1.1 4.8 3.1"/>',
  fiches:'<rect x="4" y="4.5" width="16" height="15" rx="1.5"/><path d="M4 9.5h16M9.5 9.5v10"/>',
  parametres:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
  accueil:'<path d="M4 11.2 12 4.8l8 6.4V20h-5.6v-5.2H9.6V20H4z"/>',
  agenda:'<rect x="4" y="5.5" width="16" height="14.5" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  taches:'<path d="M4.5 7l1.5 1.5L8.5 6M4.5 13l1.5 1.5L8.5 12M11 7.3h8.5M11 13.3h8.5M11 18.8h8.5M5 18.8h2.5"/>',
  commercial:'<path d="M4 19.5h16M7 16.5v-4.5M12 16.5V8.5M17 16.5V5"/>',
  campagnes:'<path d="M4 10v4l3 .4L15 19V5L7 9.6z"/><path d="M18.2 9.4a3.6 3.6 0 0 1 0 5.2"/>',
  tournage:'<rect x="3" y="7" width="13" height="11" rx="2"/><path d="M16 11l5-3v9l-5-3"/><circle cx="9.5" cy="12.5" r="2.3"/>',
  montage:'<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M8 6v12M16 6v12M3.5 10h4.5M3.5 14h4.5M16 10h4.5M16 14h4.5"/>',
  reels:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="m10.5 9.5 4 2.5-4 2.5z"/>',
  atelier:'<path d="M4 20h16M6 20V9l6-4 6 4v11"/><path d="M9.5 20v-5h5v5M9 11h6"/>',
  depot:'<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  publications:'<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="3.6"/><path d="M16.7 7.3h.01"/>',
  clients:'<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M15.5 6.2a3 3 0 0 1 0 5.6M17 14.3c1.9.6 3.1 2.2 3.5 4.7"/>',
  messagerie:'<path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4.5 3.5v-3.5h0a2 2 0 0 1-1-1.7z"/>',
  vocal:'<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="13.5" width="4" height="6.5" rx="1.5"/><rect x="16.5" y="13.5" width="4" height="6.5" rx="1.5"/>',
  formation:'<rect x="3.5" y="5.5" width="17" height="12" rx="2"/><path d="M10.5 9v5l4-2.5z"/><path d="M8 20.5h8"/>',
  plus:'<path d="M5 7h14M5 12h14M5 17h14"/>',
  strategie:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  idees:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  focus:'<path d="M12 21c-3.6 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.2 3.6-8.3.9 1.4 1.4 2.7 1.4 4 1.3-1.1 2.3-3.2 2.1-6 3 2.4 5.9 6 5.9 10.3 0 3.6-2.9 6.2-6.5 6.2z"/><path d="M12 21c-1.6 0-2.8-1.2-2.8-2.8 0-1.7 1.6-2.6 2.8-4.2 1.2 1.6 2.8 2.5 2.8 4.2 0 1.6-1.2 2.8-2.8 2.8z"/>'
};
const SHORT = {retours:"Retours clients", espaces:"Espaces clients", finance:"Finance", strategie:"Stratégie", chalet:"Chalet", fiches:"Tableau clients", parametres:"Paramètres", accueil:"Accueil", agenda:"Agenda", taches:"Tâches", commercial:"Commercial", campagnes:"Campagnes", depot:"Dépôt", reels:"Réels finis", atelier:"Atelier", montage:"Rushs", tournage:"Tournage", publications:"Publications", clients:"Calendrier clients", messagerie:"Messagerie", vocal:"Vocal", formation:"Formation", idees:"Idées", focus:"Focus"};
const MOBILE_MAIN = ["accueil","agenda","taches","messagerie"];
const ico = k => { const s = document.createElementNS("http://www.w3.org/2000/svg","svg"); s.setAttribute("viewBox","0 0 24 24"); s.setAttribute("aria-hidden","true"); s.classList.add("ico"); s.innerHTML = ICONS[k] || ""; return s; };
function renderTabs(){
  const me = S.me || "Gabriel";
  const badge = { messagerie: unreadRole(), taches: openTasks().filter(t => quiT(t).includes(me)).length, commercial: SALES.includes(me) ? S.d.commercial.filter(c => coOwner(c) === me && isISO(c.nextDate) && c.nextDate <= today()).length : 0, idees: (S.d.idees || []).filter(i => !ideaVue(i, me)).length, retours: retoursATraiter().length, focus: FOCUS.people.filter(p => p.name !== me && !p.pause).length, vocal: S.ready ? new Set(VOICE.flatMap(([k]) => voiceHere(k)).filter(n => n !== me)).size : 0 };
  try { const n = badge.messagerie || 0; if (navigator.setAppBadge) { n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch(e){}
  const link = k => { const a = el("a"); a.href = "#"+k; a.appendChild(ico(k)); a.appendChild(el("span","lb", SHORT[k])); if (k === S.view) a.setAttribute("aria-current","page"); if (badge[k]) a.appendChild(el("span","n",String(badge[k]))); return a; };
  const n = $("#tabs"); n.textContent = "";
  NAV_GROUPS.forEach(([lab, ks]) => { ks = ks.filter(canSee); if (!ks.length) return; if (lab) n.appendChild(el("span","navlab",lab)); ks.forEach(k => n.appendChild(link(k))); });
  const m = $("#mtabs"); m.textContent = "";
  const mm = S.role && S.role !== "owner" ? ["accueil","agenda","taches","messagerie"] : MOBILE_MAIN;
  mm.filter(canSee).forEach(k => m.appendChild(link(k)));
  const more = el("button","morebtn"); more.type = "button"; more.appendChild(ico("plus")); more.appendChild(el("span","lb","Plus"));
  if (!mm.includes(S.view)) more.setAttribute("aria-current","page");
  if (badge.messagerie) more.appendChild(el("span","n",String(badge.messagerie)));
  more.onclick = openMore; m.insertBefore(more, m.firstChild); // à gauche, du côté où le menu s’ouvre
  $("#mbar-title").textContent = SHORT[S.view] || "";
  /* Appli iPhone : barre d'onglets native flottante (façon WhatsApp) ; celle de la page reste en place mais invisible pour garder les mêmes marges (01/12/2026) */
  { const C = window.Capacitor; if (C && C.isNativePlatform && C.isNativePlatform() && C.nativePromise){
      const tabs = [{ k: "plus", label: "Plus", badge: badge.messagerie && !mm.includes("messagerie") ? badge.messagerie : 0, current: !mm.includes(S.view) }]
        .concat(mm.filter(canSee).map(k => ({ k, label: SHORT[k] || k, badge: badge[k] || 0, current: k === S.view })));
      const sig = JSON.stringify(tabs); if (sig !== NATIVE_TABS){ NATIVE_TABS = sig; try { C.nativePromise("GacoletChat", "tabs", { tabs }).then(() => document.documentElement.classList.add("native-tabs")).catch(() => { NATIVE_TABS = "x"; document.documentElement.classList.remove("native-tabs"); }); } catch(e){} } } }
  $("#me-name").textContent = me;
}
/* Menu « Plus » du téléphone : tiroir qui glisse depuis la gauche (profil en haut, grandes rubriques, puis réglages), comme les applis iPhone */
function openMore(){
  if (document.querySelector(".dr-wrap")) return;
  const me = S.me || "Gabriel", t = (S.team || []).find(x => x.name === me) || {};
  const wrap = el("div","dr-wrap"), pan = el("aside","dr"); pan.setAttribute("role","dialog"); pan.setAttribute("aria-label","Menu"); wrap.appendChild(pan);
  const sy = window.scrollY, B = document.body; B.style.position = "fixed"; B.style.top = (-sy) + "px"; B.style.left = "0"; B.style.right = "0"; B.classList.add("dr-lock"); // la page derrière ne défile plus
  const unlock = () => { B.style.position = B.style.top = B.style.left = B.style.right = ""; B.classList.remove("dr-lock"); window.scrollTo(0, sy); };
  let LID = 0, shut = false; const close = () => { if (shut) return; shut = true; wrap.classList.remove("open"); wrap.classList.add("closing"); if (window.GCX_layers) GCX_layers(); setTimeout(() => wrap.remove(), 260); unlock(); document.removeEventListener("keydown", esc); layerClose(LID); };
  const esc = e => { if (e.key === "Escape") close(); }; document.addEventListener("keydown", esc); LID = layerOpen(close);
  wrap.onclick = e => { if (e.target === wrap) close(); };
  const top = el("div","dr-top"); const av = avatarEl(me, 64); top.appendChild(av);
  const pb = el("button","dr-prof"); pb.type = "button"; pb.setAttribute("aria-label","Mon compte"); pb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4.9a7.6 7.6 0 0 0-2.6-1.5L14 2.4h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.4l-2.4-.9-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-.9a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4.9 2-3.4z"/></svg>';
  pb.onclick = () => { close(); go("parametres"); }; top.appendChild(pb); pan.appendChild(top);
  pan.appendChild(el("b","dr-name", me)); pan.appendChild(el("span","dr-sub", t.poste || (S.role === "owner" ? "Accès complet" : "Équipe")));
  const mine = openTasks().filter(x => quiT(x).includes(me)).length, unread = unreadRole() || 0;
  const st = el("div","dr-stats"); st.innerHTML = ""; [[mine, mine > 1 ? "tâches" : "tâche"], [unread, unread > 1 ? "messages non lus" : "message non lu"]].forEach(([n, l]) => { const x = el("span"); x.append(el("b", null, String(n)), document.createTextNode(" " + l)); st.appendChild(x); }); pan.appendChild(st);
  const main = S.role && S.role !== "owner" ? ["accueil","agenda","taches","messagerie"] : MOBILE_MAIN;
  const nav = el("nav","dr-list"); NAV_GROUPS.forEach(([lab, ks]) => { ks = ks.filter(k => canSee(k) && !main.includes(k) && k !== "parametres"); if (!ks.length) return; if (lab) nav.appendChild(el("span","dr-lab",lab));
    ks.forEach(k => { const a = el("a"); a.href = "#" + k; a.appendChild(ico(k)); a.appendChild(el("span", null, SHORT[k])); if (k === S.view) a.setAttribute("aria-current","page"); a.onclick = () => close(); nav.appendChild(a); }); });
  pan.appendChild(nav);
  if (S.secours || !S.user){ const w = el("div","whobox"); w.appendChild(el("span","flabel","Je suis")); w.appendChild(segm(PEOPLE.map(p => [p,p]), S.me, p => { setMe(p); close(); })); pan.appendChild(w); }
  const sec = el("nav","dr-sec");
  const a1 = el("a"); a1.href = "#parametres"; a1.innerHTML = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4.9a7.6 7.6 0 0 0-2.6-1.5L14 2.4h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.4l-2.4-.9-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-.9a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4.9 2-3.4z"/></svg>'; a1.appendChild(el("span", null, "Paramètres")); a1.onclick = () => close();
  const a2 = el("button"); a2.type = "button"; a2.innerHTML = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14M10 12h10M16.5 8.5 20 12l-3.5 3.5"/></svg>'; a2.appendChild(el("span", null, "Se déconnecter")); a2.onclick = () => window.GC && GC.logout();
  sec.append(a1, a2); pan.appendChild(sec);
  // Glisser vers la gauche pour fermer
  // (seulement un vrai geste horizontal : un défilement vertical ne fait plus bouger le menu)
  let x0 = null, y0 = 0, hz = null; pan.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; hz = null; }, { passive: true });
  pan.addEventListener("touchmove", e => { if (x0 == null) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    if (hz == null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) hz = Math.abs(dx) > Math.abs(dy) * 1.5 && dx < 0;
    if (hz) pan.style.transform = "translateX(" + Math.min(0, dx) + "px)"; }, { passive: true });
  pan.addEventListener("touchend", e => { if (x0 == null) return; const dx = (e.changedTouches[0].clientX - x0); pan.style.transform = ""; x0 = null; if (hz && dx < -70) close(); hz = null; });
  wrap.addEventListener("touchmove", e => { if (e.target === wrap) e.preventDefault(); }, { passive: false });
  document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add("open"));
}
let rq = 0;
let NATIVE_LIST = false, NATIVE_TABS = "";
function renderSoon(){ if (rq) return; rq = requestAnimationFrame(() => { rq = 0; render(); }); }
/* Sur téléphone, chaque ligne de tableau devient une carte : on recopie l’intitulé de colonne sur chaque case. */
function cardLabels(root){
  root.querySelectorAll("table.t").forEach(t => { if (t.classList.contains("ms-t")) return;
    const hs = [...t.querySelectorAll("thead th")].map(th => th.textContent.trim());
    t.querySelectorAll("tbody tr").forEach(tr => { [...tr.children].forEach((td, i) => { if (td.tagName === "TD" && hs[i] && !td.hasAttribute("colspan")) td.dataset.label = hs[i]; }); });
  });
}
function render(){
  syncBadge();
  if (APPEL && S.ready && !APPEL.lance){ APPEL.lance = true; if (S.view !== "vocal") S.view = "vocal"; setTimeout(() => vcJoin(APPEL.room, APPEL.nom), 0); }
  if (vcIsFull()){ vcStage(); vcRender(); return; }
  if (S.view === "focus" && document.getElementById("fo") && $("#app").contains(document.getElementById("fo"))){ renderTabs(); focusFill(); vcRender(); return; }
  if (S.view !== "campagnes") document.documentElement.classList.remove("gs-lock");
  renderTabs();
  const root = $("#app");
  const focusId = document.activeElement && document.activeElement.id; const caret = focusId && document.activeElement.selectionStart;
  // Position du fil et du curseur relevées AVANT d'effacer la page (sinon le fil retombe en bas à chaque rafraîchissement)
  { const ol = document.getElementById("chat-list"), oi = document.getElementById("chat-input");
    CHAT_PREV = ol ? { ch: ol.dataset.ch, top: ol.scrollTop, bottom: ol.scrollHeight - ol.scrollTop - ol.clientHeight < 80, inp: oi && document.activeElement === oi ? { a: oi.selectionStart, b: oi.selectionEnd } : null } : null; }
  /* Bandes qui défilent de côté (filtres de l'agenda, onglets…) : position gardée d'un affichage à l'autre (30/11/2026) */
  const hx = {}; root.querySelectorAll(".ag-side,.chips,.tabs,.segm").forEach((x, i) => { if (x.scrollLeft > 0) hx[x.className + "|" + i] = x.scrollLeft; });
  root.textContent = "";
  { const chat = S.view === "messagerie" && !S.failed && !!S.ready; if (chat && !document.body.classList.contains("chat-full")) window.scrollTo(0, 0); /* sinon l’iPhone garde le décalage et la barre du bas remonte */
    document.body.classList.toggle("chat-full", chat); }
  document.body.classList.toggle("focus-full", S.view === "focus");
  if (S.failed){ root.appendChild(head("Gestionnaire", "")); root.appendChild(el("p","empty",S.failed)); return; }
  if (!S.ready){ root.appendChild(head(VIEWS.find(v => v[0] === S.view)[1], "")); root.appendChild(skeleton()); return; }
  /* Appli iPhone : la messagerie entière (liste façon WhatsApp et conversations) est un écran natif posé sur la page ; la barre d'onglets du bas reste celle de la page (01/12/2026) */
  { const C = window.Capacitor, native = C && C.isNativePlatform && C.isNativePlatform() && C.nativePromise && matchMedia("(max-width:900px)").matches;
    if (native && S.ready && S.view === "messagerie"){
      const me = S.me || "Gabriel", av = {}; (S.team || []).forEach(x => { if (x.avatar) av[x.name] = x.avatar; });
      const openCh = S.ui.waConv ? ((S.ui.msgMode || "main") === "shoot" ? S.ui.msgShoot : S.ui.msgCh) : ""; if (S.ui.waConv){ S.ui.waConv = false; remember(); }
      if (!NATIVE_LIST || openCh){
        let key = ""; try { key = localStorage.getItem("gacolet-gestion-cle") || ""; } catch(e){}
        const convs = [], seen = {}, chs = new Set();
        ["main","shoot"].forEach(mode => msgChannels(mode).forEach(k => { if (chs.has(k)) return; chs.add(k);
          const dm = String(k).startsWith("dm:"), cdm = String(k).startsWith("cdm:"), nm = chName(k) + (cdm ? " (privé)" : "");
          convs.push({ ch: k, mode, title: nm, group: !dm && !cdm, avatar: dm ? personAvatar(dmOther(k)) : (clientLogo(cdm ? cdmClient(k) : chName(k)) || (String(k).replace(/^tg:/, "").includes(":") ? "" : "/icon-192.png")) });
          const a = S.ui[seenKey(k)] || "", b = ((window.GC_LIVE || {}).mine || {})[k] || ""; seen[k] = a > b ? a : b; }));
        const per = {}; const messages = (S.d.messages || []).filter(m => chs.has(m.ch)).sort((x, y) => (y.at || "").localeCompare(x.at || "")).filter(m => (per[m.ch] = (per[m.ch] || 0) + 1) <= 300);
        const tb = document.getElementById("mtabs");
        NATIVE_LIST = true;
        try { C.nativePromise("GacoletChat", "showList", { me, token: key, meHeader: encodeURIComponent(me), base: location.origin, avatars: av, team: (S.team || []).filter(x => !x.disabled && x.role && x.name !== me).map(x => x.name), convs, seen, messages, openCh, tabH: tb ? tb.offsetHeight : 80 }).catch(() => {}); } catch(e){} } }
    else if (native && NATIVE_LIST){ NATIVE_LIST = false; try { C.nativePromise("GacoletChat", "hideList", {}).catch(() => {}); } catch(e){} } }
  try { RENDER[S.view](root); cardLabels(root); if (Object.keys(hx).length) root.querySelectorAll(".ag-side,.chips,.tabs,.segm").forEach((x, i) => { const k = x.className + "|" + i; if (hx[k]) x.scrollLeft = hx[k]; }); } catch(x){ root.appendChild(el("p","err","Affichage impossible : "+(x && x.message))); console.error(x); }
  if (S.preview){ const b = el("div","pv-bar"); b.append(el("span",null,"Aperçu : tu vois l’application comme "+S.me+". Lecture seule.")); b.appendChild(btn("Quitter l’aperçu","sm", () => { GC.setAs(""); location.hash = "#parametres"; location.reload(); })); root.insertBefore(b, root.firstChild); }
  else if (S.canWrite === false) root.insertBefore(el("p","status","Consultation seule."), root.firstChild);
  if (focusId){ const f = document.getElementById(focusId); if (f){ f.focus(); try { if (caret != null) f.setSelectionRange(caret, caret); } catch(e){} } }
  { const n = S.ready ? unreadRole() : 0; document.title = (n ? "(" + n + ") " : "") + "Gacolet"; }
  if (S.ready && !RTC_T) rtcTick();
  vcRender();
  { const conv = S.ready && S.view === "messagerie" && !!S.ui.waConv && matchMedia("(max-width:900px)").matches;
    if (conv && !CONV_L) CONV_L = layerOpen(() => { CONV_L = 0; S.ui.waConv = false; remember(); render(); });
    else if (!conv && CONV_L){ const id = CONV_L; CONV_L = 0; layerClose(id); } }
}

/* ---------- Compte connecté ---------- */
function applyMe(r){
  if (!r || !r.user) return;
  const u = r.user;
  S.user = u; S.role = u.role; S.views = Array.isArray(u.views) ? u.views : null; S.secours = !!u.secours; S.preview = !!u.preview;
  S.isOwner = u.role === "owner"; S.canWrite = !u.preview;
  S.team = r.team || [];
  const names = S.team.map(t => t.name);
  if (names.length) PEOPLE = names;
  if (!S.secours) S.me = u.name;
  OWNERS = S.role === "owner" ? PEOPLE.concat(["À attribuer"]) : [S.me];
  const lab = document.querySelector(".me"); if (lab) lab.hidden = !S.secours;
  if (S.secours){ meSel.textContent = ""; PEOPLE.forEach(p => { const o = el("option",null,p); o.value = p; meSel.appendChild(o); }); if (S.me) meSel.value = S.me; }
  const ac = $("#acct");
  if (ac && !S.secours){ ac.hidden = false; const ov = ac.querySelector(".av"); if (ov) ov.remove(); ac.prepend(avatarEl(u.name, 34, { src: (u.info || {}).avatar || "" })); $("#acct-name").textContent = u.name; $("#acct-role").textContent = ((u.info || {}).poste || "") + (S.preview ? ", aperçu" : ""); }
  const toAcct = () => { S.ui.pmTab = "compte"; remember(); go("parametres"); };
  if (ac){ ac.onclick = toAcct; ac.title = "Mon compte"; ac.setAttribute("role","button"); ac.tabIndex = 0; ac.onkeydown = e => { if (e.key === "Enter") toAcct(); }; }
  const mn = $("#me-name"); if (mn && !S.secours) mn.onclick = toAcct;
  fromHash(); render();
}

/* ---------- Notifications (messages) ---------- */
const notifKey = () => "gacolet-notif-" + (S.user && S.user.id ? S.user.id : (S.me || ""));
const notifOn = () => store.get(notifKey()) === true && "Notification" in window && Notification.permission === "granted";
let NOTIF_SEEN = null;
function notifyInit(){}
function notifyNew(){
  if (!NOTIF_SEEN){ NOTIF_SEEN = new Set(S.d.messages.map(m => m.id)); return; }
  const fresh = S.d.messages.filter(m => !NOTIF_SEEN.has(m.id)); fresh.forEach(m => NOTIF_SEEN.add(m.id));
  if (!notifOn() || S.preview || pushOn()) return;
  if (!document.hidden && S.view === "messagerie") return;
  fresh.filter(m => m.who !== S.me && Date.now() - Date.parse(m.at || 0) < 120000).slice(-3).forEach(m => {
    try {
      const n = new Notification(m.who + ", " + chName(m.ch), { body: msgPreview(m).slice(0, 140), icon: "/icon-v4-512.png", tag: m.id });
      n.onclick = () => { window.focus(); const shoot = String(m.ch).startsWith("tg:"); S.ui.msgMode = shoot ? "shoot" : "main"; if (shoot) S.ui.msgShoot = m.ch; else S.ui.msgCh = m.ch; remember(); go("messagerie"); n.close(); };
    } catch(e){}
  });
}

/* ---------- Paramètres ---------- */
async function squareJpeg(file, size){ size = size || 320;
  try { const img = await createImageBitmap(file); const c = document.createElement("canvas"); c.width = c.height = size; const m = Math.min(img.width, img.height);
    c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg", .86)); return b ? new File([b], "photo.jpg", { type: "image/jpeg" }) : file; }
  catch(e){ return file; } }
function pmCard(title, sub){ const c = el("section","pm-card"); c.appendChild(el("h2",null,title)); if (sub) c.appendChild(el("p","muted",sub)); return c; }
function pmField(label, type, value, ac){ const l = el("label","pm-f"); l.appendChild(el("span",null,label)); const i = el("input"); i.type = type || "text"; i.value = value || ""; if (ac) i.autocomplete = ac; l.appendChild(i); return [l, i]; }
async function reloadUsers(){ try { const r = await GC.api("GET","/api/g-users"); S.users = r.users; } catch(e){ toast(e.message); if (!S.users) S.users = []; } render(); }

function vParametres(root){
  const tabs = [["compte","Mon compte"],["notif","Notifications"]].concat(S.role === "owner" ? [["equipe","Équipe et accès"],["codes","Codes clients"],["espace","Espace client"],["corbeille","Corbeille"],["liaisons","Liaisons"]] : []).concat([["cgu","Conditions"]]);
  const tab = tabs.some(t => t[0] === S.ui.pmTab) ? S.ui.pmTab : (S.secours ? "equipe" : "compte");
  root.appendChild(head("Paramètres", "Ton compte, tes notifications, l’équipe et les règles de l’application.", [segm(tabs, tab, v => { S.ui.pmTab = v; remember(); render(); })]));
  const w = el("div","pm"); root.appendChild(w);
  ({compte:pmCompte, notif:pmNotif, equipe:pmEquipe, codes:pmCodes, espace:pmEspace, cgu:pmCgu, liaisons:pmLiaisons, corbeille:pmCorbeille})[tab](w);
}
/* Corbeille : tout ce qui a été supprimé depuis 30 jours (tâches, prospects, fiches, tournages, idées...), restaurable en un clic */
const COL_LABEL = { tasks:"Tâche", commercial:"Commercial", clients:"Fiche client", events:"Agenda", shoots:"Tournage", idees:"Idée", rushes:"Rush", publications:"Publication", campaigns:"Campagne", cevents:"Temps fort", keydates:"Date clé", posts:"Com de l’agence", edtodo:"Tâche éditoriale", formations:"Formation", strategies:"Stratégie", vrooms:"Salon vocal", msheets:"Meta", meta:"Meta", pilotage:"Pilotage" };
function pmCorbeille(w){
  const c = pmCard("Corbeille", "Ce qui a été supprimé ces 30 derniers jours. « Restaurer » le remet exactement comme avant, pour tout le monde. Les messages supprimés ne sont pas gardés.");
  w.appendChild(c);
  if (!S.trash){ c.appendChild(skeleton(3)); GC.api("GET","/api/g-corbeille").then(r => { S.trash = r.items || []; render(); }).catch(e => { S.trash = []; toast(e.message); }); return; }
  if (!S.trash.length){ c.appendChild(el("p","empty","La corbeille est vide.")); return; }
  const {w: tw, tb} = table(["Supprimé le","Type","Élément","~Client",""]);
  S.trash.forEach(it => { const tr = el("tr","row"); td(tr, fmtFR(it.at.slice(0, 10)) + " " + it.at.slice(11, 16).replace(":", " h "), "nw"); td(tr, COL_LABEL[it.col] || it.col, "nw"); td(tr, it.title, "ttl w"); td(tr, it.client ? clientTag(it.client) : "", "nw hm");
    const b = btn("Restaurer","sm lemon", async () => { b.disabled = true; try { await GC.api("POST","/api/g-corbeille/" + it.col + "/" + it.id); S.trash = S.trash.filter(x => x !== it); toast((COL_LABEL[it.col] || "Élément") + " restauré : « " + it.title + " »."); render(); } catch(e){ b.disabled = false; toast(e.message); } });
    b.disabled = !writable(); td(tr, b); tb.appendChild(tr); });
  c.appendChild(tw);
  c.appendChild(el("p","status","En cas de problème plus grave (données abîmées), une copie complète de l’appli est faite chaque jour sur le Mac de Matis, et Infomaniak garde 7 jours de sauvegardes."));
}
/* Google Sheets : les tableaux de suivi Meta lus directement par le serveur (compte de service), toutes les 10 minutes */
function gsScript(){
  return `// Agence Gacolet : envoie les tableaux de suivi Meta à l'appli, toutes les 10 minutes.
// Première fois : en haut, choisir « installer » puis cliquer sur Exécuter, et accepter l'autorisation Google.
const APPLI = "${location.origin}/api/hook/gsheet";
// Clé : donnée par l'appli au premier envoi (bouton « Jumeler » dans Paramètres > Liaisons), puis gardée dans le script
const DOSSIER = "1tbY552gBJ2KXeitKQ7our4hVLp0Sda5X"; // dossier des tableaux de suivi Meta
const IGNORE = /^(mode d|communes?$|listes?$|param)/i;
function installer() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("envoyer").timeBased().everyMinutes(10).create();
  envoyer();
}

function fichiers(dossier, liste) {
  var it = dossier.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (it.hasNext()) liste.push(it.next());
  var sous = dossier.getFolders();
  while (sous.hasNext()) fichiers(sous.next(), liste);
  return liste;
}

function cle() {
  var props = PropertiesService.getScriptProperties(), k = props.getProperty("cle");
  if (k) return k;
  var r = UrlFetchApp.fetch(APPLI, { method: "post", contentType: "application/json", payload: "{}", muteHttpExceptions: true });
  var j = JSON.parse(r.getContentText() || "{}");
  if (!j.pairKey) throw new Error("Jumelage refusé : clique d'abord sur « Jumeler » dans Paramètres > Liaisons de l'appli.");
  props.setProperty("cle", j.pairKey); return j.pairKey;
}

function poster(files) {
  var r = UrlFetchApp.fetch(APPLI, { method: "post", contentType: "application/json", headers: { "X-Gacolet-Key": cle() }, payload: JSON.stringify({ files: files }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("Appli : " + r.getResponseCode() + " " + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}

function envoyer() {
  var props = PropertiesService.getScriptProperties();
  var vus = JSON.parse(props.getProperty("vus") || "{}");
  var meta = fichiers(DriveApp.getFolderById(DOSSIER), []).map(function (f) {
    return { id: f.getId(), name: f.getName(), url: f.getUrl(), modified: f.getLastUpdated().toISOString(), tabs: null };
  });
  var rep = poster(meta); // liste seule : l'appli dit quels fichiers attendre ou renvoyer
  (rep.again || []).forEach(function (id) { delete vus[id]; });
  var attente = rep.waiting || [];
  meta.forEach(function (m) {
    if (attente.indexOf(m.id) >= 0 || vus[m.id] === m.modified) return;
    m.tabs = SpreadsheetApp.openById(m.id).getSheets()
      .filter(function (s) { return !IGNORE.test(s.getName()); })
      .map(function (s) { return { tab: s.getName(), values: s.getDataRange().getDisplayValues() }; });
    var r = poster([m]);
    if ((r.stored || []).indexOf(m.id) >= 0) vus[m.id] = m.modified;
  });
  props.setProperty("vus", JSON.stringify(vus));
}
`;
}
/* Clé Claude (API Anthropic) : descriptions proposées dans le dépôt de productions */
function pmClaude(w){
  const c = pmCard("Claude (descriptions des publications)", "Les descriptions du Dépôt sont écrites par le Mac mini de l’agence : il transcrit la vidéo puis Claude écrit, avec l’abonnement (1 à 2 minutes). La clé Claude payante ci-dessous est facultative.");
  w.appendChild(c);
  if (S.cla == null){ S.cla = ""; GC.api("GET","/api/g-prod/status").then(r => { S.cla = r.claude ? "on" : "off"; S.claW = r; render(); }).catch(() => {}); }
  { const W = S.claW || {}, seen = W.workerSeen ? Date.now() - Date.parse(W.workerSeen) : Infinity;
    c.appendChild(el("p","note", !W.worker ? "Mac mini : pas encore relié. Colle ci-dessous la clé copiée sur le Mac mini." : seen < 120000 ? "Mac mini relié et allumé : descriptions en 1 à 2 minutes." : "Mac mini relié mais pas vu depuis un moment : vérifie qu’il est allumé (sinon, l’autre Mac prend le relais toutes les 10 minutes)."));
    const f2 = el("div","form"), l2 = el("label", null, W.worker ? "Remplacer la clé du Mac mini" : "Clé du Mac mini"), i2 = el("input"); i2.type = "password"; i2.autocomplete = "off"; l2.appendChild(i2); f2.appendChild(l2); c.appendChild(f2);
    const a2 = el("div","pm-actions"), b2 = btn("Relier le Mac mini", W.worker ? "" : "lemon", async () => { if (!i2.value.trim()) return toast("Colle d’abord la clé."); b2.disabled = true; try { await GC.api("PUT","/api/g-keys/desc", { key: i2.value.trim() }); i2.value = ""; S.cla = null; toast("Mac mini relié."); render(); } catch(e){ toast(e.message); b2.disabled = false; } });
    a2.appendChild(b2); c.appendChild(a2); }
  c.appendChild(el("p","note", S.cla === "on" ? "Clé Claude payante : reliée." : "Clé Claude payante : aucune (pas nécessaire)."));
  const f = el("div","form"), l = el("label", null, S.cla === "on" ? "Remplacer la clé" : "Clé Claude"), i = el("input"); i.type = "password"; i.autocomplete = "off"; i.placeholder = "sk-ant-…"; l.appendChild(i); f.appendChild(l); c.appendChild(f);
  const a = el("div","pm-actions"), b = btn("Enregistrer la clé", S.cla === "on" ? "" : "lemon", async () => { if (!i.value.trim()) return toast("Colle d’abord la clé."); b.disabled = true; try { await GC.api("PUT","/api/g-keys/anthropic", { key: i.value.trim() }); i.value = ""; S.cla = "on"; toast("Claude relié."); render(); } catch(e){ toast(e.message); b.disabled = false; } });
  a.appendChild(b); c.appendChild(a);
}
/* Clé Google Maps (Places API) pour les listes d'appels */
/* Meta : jeton d'un utilisateur système du Business Manager (droit ads_read) ; l'appli lit alors l'état des campagnes toutes les heures */
function pmMetaAds(w){
  const c = pmCard("Meta (publicités)", "Sert à mettre à jour tout seul l’état des campagnes (en cours, arrêtée), la dépense et les contacts du mois. Jeton d’un utilisateur système du Business Manager de l’agence, avec le droit « ads_read » sur les comptes publicitaires des clients.");
  w.appendChild(c); const st = el("p","note","Vérification…"); c.appendChild(st);
  GC.api("GET","/api/g-metaads").then(r => { st.textContent = !r.configured ? "Pas encore relié." : r.error ? "Relié, mais Meta répond : " + r.error : "Relié : " + plural(r.accounts.length, "compte publicitaire") + (r.at ? ", dernière lecture le " + new Date(r.at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "") + (r.unmatched.length ? ". Sans campagne dans l’appli : " + r.unmatched.join(", ") + "." : "."); if (r.configured && !r.error) st.style.color = "var(--ok, #9BD85C)"; }).catch(() => { st.textContent = ""; });
  const f = el("div","form"), l = el("label", null, "Jeton Meta"), i = el("input"); i.type = "password"; i.autocomplete = "off"; i.placeholder = "EAA…"; l.appendChild(i); f.appendChild(l); c.appendChild(f);
  const a = el("div","pm-actions"), b = btn("Enregistrer le jeton","lemon", async () => { if (!i.value.trim()) return toast("Colle d’abord le jeton."); b.disabled = true;
    try { const r = await GC.api("PUT","/api/g-keys/meta", { token: i.value.trim() }); i.value = ""; toast("Meta relié : " + plural(r.accounts, "compte publicitaire") + "."); render(); } catch(x){ toast(x.message); } b.disabled = false; });
  a.appendChild(b); c.appendChild(a);
}
function pmPlaces(w){
  const c = pmCard("Google Maps (listes d’appels)", "Sert à générer les listes d’appels avec le téléphone, le site et les avis Google. Clé à créer dans Google Cloud (API « Places API (New) »). Environ 1 000 recherches gratuites par mois, puis quelques centimes par recherche.");
  w.appendChild(c);
  if (S.gpl == null){ S.gpl = ""; GC.api("GET","/api/g-places").then(r => { S.gpl = r.ok ? "on" : "off"; render(); }).catch(() => {}); }
  c.appendChild(el("p","note", S.gpl === "on" ? "Relié : la recherche Google Maps est disponible dans Commercial > Listes d’appels." : "Pas encore relié."));
  const f = el("div","form"), l = el("label", null, S.gpl === "on" ? "Remplacer la clé" : "Clé Google Maps"), i = el("input"); i.type = "password"; i.autocomplete = "off"; i.placeholder = "AIza…"; l.appendChild(i); f.appendChild(l); c.appendChild(f);
  const a = el("div","pm-actions"), b = btn("Enregistrer la clé", S.gpl === "on" ? "" : "lemon", async () => { if (!i.value.trim()) return toast("Colle d’abord la clé."); b.disabled = true; try { await GC.api("PUT","/api/g-keys/places", { key: i.value.trim() }); i.value = ""; S.gpl = "on"; toast("Google Maps relié."); render(); } catch(e){ toast(e.message); b.disabled = false; } });
  a.appendChild(b); c.appendChild(a);
}
/* Notifications de l'appli Apple (Matis, 23/12/2026) : fichier .p8 créé sur developer.apple.com > Keys */
function pmApns(w){
  const c = pmCard("Notifications iPhone et Mac", "Clé Apple qui permet d’envoyer les notifications de l’appli (messages, publications à valider). Fichier .p8 créé une seule fois dans le compte développeur Apple, rubrique Keys.");
  w.appendChild(c);
  if (S.keys == null){ S.keys = {}; GC.api("GET","/api/g-keys").then(r => { S.keys = r; render(); }).catch(() => {}); }
  c.appendChild(el("p","note", S.keys.apns ? "Relié : les notifications partent vers les iPhone et les Mac." : "Pas encore relié : aucune notification ne part vers l’appli."));
  const f = el("div","form"), l1 = el("label", null, "Fichier .p8"), i1 = el("input"); i1.type = "file"; i1.accept = ".p8"; l1.appendChild(i1);
  const l2 = el("label", null, "Identifiant de la clé (Key ID)"), i2 = el("input"); i2.autocomplete = "off"; i2.placeholder = "10 caractères";
  i1.onchange = () => { const m = (i1.files[0] && i1.files[0].name.match(/AuthKey_([A-Z0-9]{10})\.p8/)); if (m && !i2.value) i2.value = m[1]; };
  l2.appendChild(i2); f.append(l1, l2); c.appendChild(f);
  const a = el("div","pm-actions"), b = btn("Enregistrer la clé", S.keys.apns ? "" : "lemon", async () => {
    if (!i1.files[0]) return toast("Choisis d’abord le fichier .p8."); b.disabled = true;
    try { const key = await i1.files[0].text(); const r = await GC.api("PUT","/api/g-keys/apns", { key, keyId: i2.value.trim() }); S.keys.apns = true; toast(r.pret ? "Notifications reliées." : "Clé enregistrée."); render(); } catch(e){ toast(e.message); b.disabled = false; } });
  a.appendChild(b); c.appendChild(a);
}
/* Boîte d'envoi des courriels (mot de passe oublié) */
function pmSmtp(w){
  const c = pmCard("Envoi des courriels", "Boîte qui envoie le code « Mot de passe oublié ». Avec une adresse Google de l’agence : serveur smtp.gmail.com, port 465, et un mot de passe d’application créé dans le compte Google (Sécurité > Mots de passe des applications).");
  w.appendChild(c);
  if (S.keys == null){ S.keys = {}; GC.api("GET","/api/g-keys").then(r => { S.keys = r; render(); }).catch(() => {}); }
  c.appendChild(el("p","note", S.keys.smtp ? "Relié : les courriels partent de " + S.keys.smtp + "." : "Pas encore relié : le code « Mot de passe oublié » ne part pas."));
  const f = el("div","form"), champ = (t, v, type, ph) => { const l = el("label", null, t), i = el("input"); i.type = type || "text"; i.value = v || ""; i.autocomplete = "off"; if (ph) i.placeholder = ph; l.appendChild(i); f.appendChild(l); return i; };
  const h = champ("Serveur d’envoi", "smtp.gmail.com"), p = champ("Port", "465"), u = champ("Adresse de la boîte", "", "email", "ne-pas-repondre@agencegacolet.fr"), m = champ("Mot de passe", "", "password"), fr = champ("Nom affiché (facultatif)", "Agence Gacolet <ne-pas-repondre@agencegacolet.fr>");
  c.appendChild(f);
  const a = el("div","pm-actions"), b = btn("Vérifier et enregistrer", S.keys.smtp ? "" : "lemon", async () => {
    if (!u.value.trim() || !m.value) return toast("Indique l’adresse et le mot de passe."); b.disabled = true;
    try { await GC.api("PUT","/api/g-keys/smtp", { host: h.value.trim(), port: Number(p.value), user: u.value.trim(), pass: m.value, from: fr.value.trim() }); m.value = ""; S.keys.smtp = fr.value.trim() || u.value.trim(); toast("Envoi des courriels relié."); render(); } catch(e){ toast(e.message); b.disabled = false; } });
  a.appendChild(b); c.appendChild(a);
}
/* Tableaux de suivi Meta : un script Google du compte de l'agence les envoie à l'appli toutes les 10 minutes */
function pmGsheets(w){
  const c = pmCard("Tableaux de suivi Meta (Google Sheets)", "Un petit script Google, installé une fois sur le compte de l’agence, envoie toutes les 10 minutes les tableaux de suivi à l’appli (contacts, statuts, récap dans Campagnes). Rien n’est modifié dans les tableaux.");
  w.appendChild(c);
  if (!S.gs){ c.appendChild(skeleton(2)); GC.api("GET","/api/g-gsheets").then(r => { S.gs = r; render(); }).catch(e => { S.gs = { error: e.message }; render(); }); return; }
  const G = S.gs; if (G.error){ c.appendChild(el("p","note", G.error)); return; }
  const cfg = G.cfg || { files: {} }, hhmm = iso => fmtFR(iso.slice(0, 10)) + " à " + new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (G.configured){
    c.appendChild(el("p","note", cfg.lastPush ? "Relié par le script Google. Dernier envoi : " + hhmm(cfg.lastPush) + "." : "Relié par le compte de service " + G.email + "."));
    if (cfg.lastError) c.appendChild(el("p","note","Problème au dernier passage : " + cfg.lastError));
  } else {
    const ol = el("ol","steps");
    const li1 = el("li"); li1.append(document.createTextNode("Sur le compte agencegacolet@gmail.com, ouvre ")); const a1 = el("a", null, "script.google.com/create"); a1.href = "https://script.google.com/create"; a1.target = "_blank"; a1.rel = "noopener"; li1.appendChild(a1); li1.append(document.createTextNode(" (nouveau projet)."));
    ol.append(li1, el("li", null, "Efface tout le texte, colle le script (bouton ci-dessous), puis enregistre (Cmd+S)."), el("li", null, "Clique sur « Jumeler » ci-dessous, puis dans le script choisis « installer », clique sur Exécuter et accepte l’autorisation Google (Paramètres avancés > Accéder au projet)."), el("li", null, "Reviens ici : les tableaux apparaissent sous une minute."));
    c.appendChild(ol);
  }
  const files = Object.entries(cfg.files || {}).sort((a, b) => a[1].name.localeCompare(b[1].name, "fr"));
  if (files.length){
    const names = [...new Set(S.d.campaigns.map(x => x.client).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    const {w: tw, tb} = table(["Tableau","Client dans l’appli","Recopié le",""]);
    files.forEach(([id, f]) => { const tr = el("tr"); td(tr, f.name, "ttl w");
      const sel = el("select","inl"); [["","À choisir"]].concat(names.map(n => [n, n])).forEach(([v, l]) => { const o = el("option", null, l); o.value = v; sel.appendChild(o); }); if (f.client && !names.includes(f.client)){ const o = el("option", null, f.client); o.value = f.client; sel.appendChild(o); } sel.value = f.client || "";
      sel.onchange = async () => { try { await GC.api("PUT","/api/g-gsheets/file/" + id, { client: sel.value }); S.gs = null; toast(sel.value ? "Relié à " + sel.value + " : recopié au prochain passage (10 min max)." : "Tableau détaché."); render(); } catch(e){ toast(e.message); } };
      td(tr, sel); td(tr, f.error ? el("span","pill l2","Erreur") : f.off ? "Ignoré" : f.syncedAt ? hhmm(f.syncedAt) : "—", "nw");
      td(tr, btn(f.off ? "Reprendre" : "Ignorer", "sm", async () => { try { await GC.api("PUT","/api/g-gsheets/file/" + id, { off: !f.off }); S.gs = null; render(); } catch(e){ toast(e.message); } })); tb.appendChild(tr); });
    c.appendChild(tw);
  } else if (G.configured) c.appendChild(el("p","empty","Aucun tableau reçu pour l’instant."));
  const a = el("div","pm-actions");
  const cp = btn(G.configured ? "Copier le script" : "Copier le script", G.configured ? "" : "lemon", async () => { try { await navigator.clipboard.writeText(gsScript()); toast("Script copié : colle-le dans script.google.com."); } catch(e){ toast("Copie impossible : " + e.message); } });
  a.appendChild(cp);
  const pr = btn("Jumeler (15 min)","", async () => { try { await GC.api("POST","/api/g-gsheets/pair"); toast("Jumelage ouvert 15 minutes : lance « installer » dans le script maintenant."); } catch(e){ toast(e.message); } }); a.appendChild(pr);
  if (G.configured){ const b = btn("Tout renvoyer","", async () => { b.disabled = true; try { const r = await GC.api("POST","/api/g-gsheets/run"); toast(r.queued ? "Tout sera renvoyé au prochain passage du script (10 min max)." : r.files + " tableau(x) relu(s)."); S.gs = null; render(); } catch(e){ toast(e.message); b.disabled = false; } }); a.appendChild(b); }
  c.appendChild(a);
}
/* Mise à jour de l'appli depuis GitHub (Matis) : même chose que le bouton Build d'Infomaniak */
function pmMaj(w){
  if ((S.me || "") !== "Matis" || S.role !== "owner") return;
  const c = pmCard("Version de l’appli", "Récupère la dernière version enregistrée sur GitHub et la met en ligne. Les écrans sont à jour tout de suite ; si le serveur a changé, il redémarre tout seul en quelques secondes.");
  const st = el("p","note","Vérification…"); c.appendChild(st);
  GC.api("GET","/api/g-deploy").then(r => { const t = String((r && r.started) || ""); st.textContent = !r || !r.version ? "Le serveur redémarre, la version s’affichera dans un instant." : "Version en ligne : " + r.version + (t ? ", démarrée le " + fmtFR(t.slice(0, 10)) + " à " + t.slice(11, 16).replace(":", " h ") + " (heure UTC)" : "") + "."; }).catch(e => { st.textContent = e.message; });
  const out = el("pre","pm-log"); out.hidden = true;
  const a = el("div","pm-actions"); const b = btn("Mettre à jour depuis GitHub","lemon", async () => { b.disabled = true; out.hidden = false; out.textContent = "Mise à jour…";
    try { const r = await GC.api("POST","/api/g-deploy"); out.textContent = (r.changed.length ? "Version " + r.from + " → " + r.to + "\n" + r.changed.join("\n") : "Déjà à jour.") + (r.auto ? "\n\nLe serveur a changé : il redémarre tout seul, c’est fait en quelques secondes." : r.restart ? "\n\nLe serveur a changé : clique sur « Redémarrer » dans le Manager Infomaniak pour finir." : ""); toast(r.changed.length ? "Appli mise à jour." : "Déjà à jour."); }
    catch(e){ out.textContent = e.message; } b.disabled = false; });
  a.appendChild(b); c.append(a, out);
  /* Clé du Mac de Matis : une fois posée, Claude met le serveur à jour tout seul, sans ce bouton */
  const m = el("p","note","Mise en ligne automatique depuis le Mac : vérification…"); c.appendChild(m);
  const f = el("div","form"), l = el("label", null, "Clé de mise en ligne du Mac"), i = el("input"); i.type = "password"; i.autocomplete = "off"; l.appendChild(i); f.appendChild(l);
  const a2 = el("div","pm-actions"), b2 = btn("Relier ce Mac","", async () => { if (!i.value.trim()) return toast("Colle d’abord la clé."); b2.disabled = true; try { await GC.api("PUT","/api/g-keys/deploy", { key: i.value.trim() }); i.value = ""; m.textContent = "Mise en ligne automatique depuis le Mac : reliée. Plus besoin de ce bouton."; toast("Mac relié."); } catch(e){ toast(e.message); } b2.disabled = false; });
  a2.appendChild(b2); c.append(f, a2);
  GC.api("GET","/api/g-deploy").then(r => { m.textContent = r && r.mac ? "Mise en ligne automatique depuis le Mac : reliée. Tu peux remplacer la clé ci-dessous." : "Mise en ligne automatique depuis le Mac : pas encore reliée. Colle la clé ici une fois, ensuite Claude met le serveur à jour sans toi."; }).catch(() => {});
  w.appendChild(c);
}
/* Liaisons : la clé Metricool se colle ici, le serveur la garde et ne la renvoie jamais */
function pmLiaisons(w){
  const c = pmCard("Metricool", "Sert à remplir Publications et « La com de Gab » en direct. Dans Metricool (compte agencegacolet@gmail.com) : Paramètres du compte, puis API, copie le jeton et colle-le ici.");
  const st = el("p","note", "Vérification…"); c.appendChild(st);
  GC.api("GET","/api/g-keys").then(r => { st.textContent = r.metricool ? "Relié : une clé est enregistrée sur le serveur. Tu peux la remplacer ci-dessous." : "Pas encore relié."; st.style.color = r.metricool ? "var(--ok, #9BD85C)" : ""; }).catch(() => { st.textContent = ""; });
  const f = el("div","form"); const lab = el("label",null,"Clé API Metricool"); const inp = el("input"); inp.type = "password"; inp.autocomplete = "off"; inp.placeholder = "Colle la clé ici"; lab.appendChild(inp); f.appendChild(lab); c.appendChild(f);
  const a = el("div","pm-actions"); const b = btn("Enregistrer la clé","lemon", async () => { const v = inp.value.trim(); if (!v) return toast("Colle d’abord la clé.");
    b.disabled = true; try { await GC.api("PUT","/api/g-keys/metricool",{ token: v }); inp.value = ""; toast("Metricool relié."); S.pubs = {}; pubAt = {}; render(); } catch(x){ toast(x.message || "Enregistrement impossible."); b.disabled = false; } });
  a.appendChild(b); c.appendChild(a); w.appendChild(c);
  pmMetaAds(w); pmGsheets(w); pmPlaces(w); pmClaude(w); pmApns(w); pmSmtp(w);
  pmMaj(w);
}

/* Premiers pas : les réglages à faire une fois par compte, cochés tout seuls quand ils sont faits ; la carte disparaît quand tout est fait */
function pmPremiersPas(w, info){
  if (standalone()) store.set("gc-installe", true);
  const mcp = location.origin + "/mcp";
  const steps = [
    ["Ajouter ta photo de profil", !!info.avatar, "Juste en dessous, « Ajouter une photo »."],
    ["Renseigner ton téléphone et ton courriel", !!(info.tel && info.email), "Plus bas sur cette page, dans tes coordonnées."],
    ["Relier Claude à ton compte", !!info.claude, "Dans Claude (site, appli ou Cowork) : Paramètres, puis Connecteurs, « Gacolet », Se connecter, et tes identifiants de l’appli. Claude peut ensuite créer et modifier tes tâches et tes rendez-vous à ta place, avec tes accès. Si « Gacolet » n’apparaît pas, demande à Matis.", mcp],
    ["Installer l’appli sur ton téléphone", store.get("gc-installe") === true, isIOS() ? "Dans Safari : Partager, puis « Sur l’écran d’accueil », et ouvre l’appli depuis son icône." : "Sur ton téléphone, ouvre l’appli dans le navigateur puis « Ajouter à l’écran d’accueil »."],
    ["Activer les notifications", pushOn(), "Plus bas sur cette page, « Notifications sur ton téléphone et ton ordinateur », sur chaque appareil."]
  ];
  const left = steps.filter(x => !x[1]).length; if (!left) return;
  const c = pmCard("Premiers pas", left === 1 ? "Il reste une étape pour que ton compte soit prêt." : "Il reste " + left + " étapes pour que ton compte soit prêt. Elles se cochent toutes seules.");
  const ol = el("ol","pp-list");
  steps.forEach(([t, done, how, copie]) => {
    const li = el("li", done ? "pp-done" : null); li.appendChild(el("span","pp-mark", done ? "✓" : String(steps.findIndex(x => x[0] === t) + 1)));
    const box = el("div"); box.appendChild(el("strong",null,t)); if (!done){ box.appendChild(el("p","muted",how));
      if (copie){ const a = el("div","pm-actions"); a.appendChild(btn("Copier l’adresse du connecteur","", async () => { try { await navigator.clipboard.writeText(copie); toast("Adresse copiée : " + copie); } catch(e){ toast(copie); } })); box.appendChild(a); } }
    li.appendChild(box); ol.appendChild(li); });
  c.appendChild(ol); w.appendChild(c);
}
function pmClaude(w){
  const c = pmCard("Descriptions par Claude", "Pour proposer les descriptions du Dépôt, l’appli envoie à Claude (Anthropic, États-Unis) la transcription de la vidéo ou le visuel, et la fiche du client. Rien ne part sans ton accord.");
  const l = el("label","inline"), cb = el("input"); cb.type = "checkbox"; cb.checked = claudeEtat() === true;
  cb.onchange = () => { claudeFixer(cb.checked); toast(cb.checked ? "Claude écrira les propositions de descriptions." : "Plus rien n’est envoyé à Claude : tu écris les descriptions toi-même."); };
  l.append(cb, document.createTextNode(" J’accepte l’envoi à Claude")); c.appendChild(l); w.appendChild(c); }
function pmCompte(w){ pmClaude(w);
  if (S.secours){
    const c = pmCard("Accès de secours", "Tu es connecté avec le mot de passe commun de l’agence. Il sert seulement à créer les comptes ou à dépanner. Définis ton mot de passe dans Équipe et accès, puis reconnecte-toi avec ton identifiant.");
    const a = el("div","pm-actions"); a.append(btn("Aller à Équipe et accès","lemon", () => { S.ui.pmTab = "equipe"; render(); }), btn("Se déconnecter","", () => GC.logout())); c.appendChild(a); w.appendChild(c); return;
  }
  if (S.preview){ w.appendChild(pmCard("Aperçu", "Les réglages du compte ne sont pas disponibles pendant un aperçu.")); return; }
  const u = S.user || {}, info = u.info || {};
  pmPremiersPas(w, info);
  const cp = pmCard("Photo de profil", "Elle apparaît dans la messagerie et dans le menu.");
  const pr = el("div","pm-av"); pr.appendChild(avatarEl(u.name, 76, { src: info.avatar || "" }));
  const pfi = el("input"); pfi.type = "file"; pfi.accept = "image/*"; pfi.hidden = true;
  const setAv = async url => { const r = await GC.api("PATCH","/api/g-me",{ avatar: url }); S.user.info = r.info; const t = (S.team || []).find(x => x.name === u.name); if (t) t.avatar = url; applyMe({ user: S.user, team: S.team }); };
  pfi.onchange = async () => { const f = pfi.files[0]; pfi.value = ""; if (!f) return; if (!S.assets){ toast("Envoi indisponible."); return; }
    toast("Envoi de la photo…"); try { const up = await S.assets.upload(await squareJpeg(f)); await setAv(up.url); toast("Photo enregistrée."); } catch(x){ toast(x.message || "La photo n’a pas pu être envoyée."); } };
  const pa = el("div","pm-actions"); pa.append(pfi, btn(info.avatar ? "Changer la photo" : "Ajouter une photo","lemon", () => pfi.click()));
  if (info.avatar) pa.appendChild(btn("Retirer la photo","", async () => { try { await setAv(""); toast("Photo retirée."); } catch(x){ toast(x.message); } }));
  pr.appendChild(pa); cp.appendChild(pr); w.appendChild(cp);
  const c1 = pmCard("Mon profil"); const dl = el("dl","pm-dl");
  [["Prénom", u.name], ["Poste", info.poste || "À renseigner"], ["Identifiant", u.username], ["Accès", u.role === "owner" ? "Complet" : "Pages ouvertes à ton prénom"]].forEach(([k, v]) => dl.append(el("dt",null,k), el("dd",null,v || ""))); c1.appendChild(dl); w.appendChild(c1);

  const c2 = pmCard("Poste et coordonnées", "Ton métier à l’agence, et comment l’équipe peut te joindre.");
  const f2 = el("form"); const g2 = el("div","pm-grid");
  const [l1, iMail] = pmField("Courriel","email",info.email,"email"), [l2, iTel] = pmField("Téléphone","tel",info.tel,"tel");
  const l0 = el("label","pm-f"); l0.appendChild(el("span",null,"Poste")); const [iPoste, dlP] = posteInput("pm-poste", info.poste); l0.append(iPoste, dlP);
  g2.append(l0, l1, l2); f2.appendChild(g2);
  const s2 = el("button","btn lemon","Enregistrer"); s2.type = "submit"; f2.appendChild(s2);
  f2.onsubmit = async e => { e.preventDefault(); s2.disabled = true; try { const r = await GC.api("PATCH","/api/g-me",{ poste: iPoste.value.trim(), email: iMail.value.trim(), tel: iTel.value.trim() }); S.user.info = r.info; const t = (S.team || []).find(x => x.name === S.user.name); if (t) t.poste = r.info.poste || ""; applyMe({ user: S.user, team: S.team }); toast("Profil enregistré."); } catch(x){ toast(x.message); } s2.disabled = false; };
  c2.appendChild(f2); w.appendChild(c2);

  const c3 = pmCard("Mot de passe", "8 caractères au moins. Le changer déconnecte tes autres appareils.");
  const f3 = el("form"); const g3 = el("div","pm-grid");
  const hid = el("input"); hid.type = "text"; hid.autocomplete = "username"; hid.value = u.username || ""; hid.hidden = true; f3.appendChild(hid);
  const [a1, pCur] = pmField("Mot de passe actuel","password","","current-password"), [a2, pNew] = pmField("Nouveau mot de passe","password","","new-password"), [a3, pNew2] = pmField("Confirmer le nouveau","password","","new-password");
  g3.append(a1, el("span"), a2, a3); f3.appendChild(g3);
  const s3 = el("button","btn lemon","Changer le mot de passe"); s3.type = "submit"; f3.appendChild(s3);
  f3.onsubmit = async e => { e.preventDefault();
    if (pNew.value.length < 8){ toast("Le nouveau mot de passe doit faire au moins 8 caractères."); return; }
    if (pNew.value !== pNew2.value){ toast("Les deux nouveaux mots de passe ne sont pas identiques."); return; }
    s3.disabled = true;
    try { const r = await GC.api("POST","/api/g-me/password",{ current: pCur.value, next: pNew.value }); GC.setKey(r.key); pCur.value = pNew.value = pNew2.value = ""; toast("Mot de passe changé."); } catch(x){ toast(x.message); }
    s3.disabled = false; };
  c3.appendChild(f3); w.appendChild(c3);

  const c4 = pmCard("Session"); c4.appendChild(btn("Se déconnecter","", () => GC.logout())); w.appendChild(c4);
}

/* Notifications push : le message arrive en entier sur l’écran verrouillé, même application fermée, et la pastille de l’icône compte les non lus */
const pushKey = () => "gacolet-push-" + (S.user && S.user.id ? S.user.id : (S.me || ""));
const pushOn = () => store.get(pushKey()) === true && "Notification" in window && Notification.permission === "granted";
const pushOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let BADGE_N = -1;
function syncBadge(){
  if (!S.d || !S.d.messages) return; let n = 0; try { n = unreadRole(); } catch(e){ return; }
  BADGE_N = n;
  try { if (navigator.setAppBadge){ n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch(e){}
  try { navigator.serviceWorker && navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage({ type: "badge", n }); } catch(e){}
}
async function pushEnable(){
  if (!pushOk()){ toast(isIOS() && !standalone() ? "Sur iPhone : installe d’abord l’application sur l’écran d’accueil, puis ouvre-la depuis l’icône." : "Cet appareil ne gère pas les notifications."); return false; }
  const p = await Notification.requestPermission();
  if (p !== "granted"){ toast("Notifications refusées : autorise-les dans les réglages de l’appareil."); return false; }
  try {
    const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
    const { key } = await GC.api("GET","/api/g-push/key");
    const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((key.length + 3) % 4)), k = new Uint8Array([...raw].map(c => c.charCodeAt(0)));
    let sub = await reg.pushManager.getSubscription(); if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
    await GC.api("POST","/api/g-push", { sub: sub.toJSON() });
    store.set(pushKey(), true); BADGE_N = -1; syncBadge(); toast("Notifications activées sur cet appareil."); return true;
  } catch(e){ toast("Activation impossible : " + e.message); return false; }
}
async function pushDisable(){
  try { const reg = await navigator.serviceWorker.getRegistration("/"); const sub = reg && await reg.pushManager.getSubscription(); if (sub){ await GC.api("POST","/api/g-push/off", { endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch(e){}
  store.set(pushKey(), false); toast("Notifications coupées sur cet appareil.");
}
if ("serviceWorker" in navigator){
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  navigator.serviceWorker.addEventListener("message", e => { const d = e.data || {}; if (d.type !== "open-chat") return;
    const shoot = String(d.ch).startsWith("tg:"); S.ui.msgMode = shoot ? "shoot" : "main"; if (d.ch){ if (shoot) S.ui.msgShoot = d.ch; else S.ui.msgCh = d.ch; } remember(); go("messagerie"); });
}
document.addEventListener("visibilitychange", () => { if (!document.hidden){ BADGE_N = -1; syncBadge(); } });
function pmNotif(w){
  const pc = pmCard("Notifications sur ton téléphone et ton ordinateur", "Chaque message arrive en entier sur l’écran, comme sur WhatsApp, même quand l’application est fermée. La pastille sur l’icône compte les messages non lus.");
  const on = pushOn();
  const row = el("div","pm-actions");
  if (on){ row.append(btn("Envoyer une notification de test","", async () => { try { const r = await GC.api("POST","/api/g-push/test"); toast(r.sent ? "Envoyée, elle arrive dans quelques secondes." : "Aucun appareil abonné : désactive puis réactive."); } catch(e){ toast(e.message); } }), btn("Couper sur cet appareil","", async () => { await pushDisable(); render(); })); }
  else row.appendChild(btn("Activer les notifications","lemon", async () => { if (await pushEnable()) render(); }));
  pc.appendChild(row);
  pc.appendChild(el("p","pm-note", on ? "Activées sur cet appareil. À faire sur chaque appareil (téléphone, ordinateur)." : isIOS() && !standalone() ? "Sur iPhone : ouvre l’application depuis son icône sur l’écran d’accueil (Partager, puis Sur l’écran d’accueil), puis reviens ici." : "À activer sur chaque appareil : téléphone et ordinateur."));
  w.appendChild(pc);
  if (on) return;
  const c = pmCard("Nouveaux messages", "Une notification quand quelqu’un t’écrit, tant que l’application est ouverte sur cet appareil, même en arrière-plan.");
  const lab = el("label","pm-tg"); const cb = el("input"); cb.type = "checkbox"; cb.checked = notifOn(); lab.append(cb, el("span",null,"Recevoir les notifications sur cet appareil"));
  cb.onchange = () => {
    if (!cb.checked){ store.set(notifKey(), false); toast("Notifications coupées."); render(); return; }
    if (!("Notification" in window)){ cb.checked = false; toast("Cet appareil ne gère pas les notifications."); return; }
    Notification.requestPermission().then(p => {
      if (p === "granted"){ store.set(notifKey(), true); toast("Notifications activées."); }
      else { store.set(notifKey(), false); toast("Notifications refusées : autorise-les dans les réglages du navigateur."); }
      render();
    });
  };
  c.appendChild(lab);
  const st = !("Notification" in window) ? "Cet appareil ne gère pas les notifications." : Notification.permission === "denied" ? "Le navigateur bloque les notifications pour l’application : il faut les autoriser dans ses réglages." : notifOn() ? "Activées sur cet appareil." : "Désactivées sur cet appareil.";
  c.appendChild(el("p","pm-note", st));
  c.appendChild(el("p","pm-note","Sur iPhone, il faut que l’application soit installée sur l’écran d’accueil (iOS 16.4 ou plus récent). Les pastilles du menu, elles, restent toujours affichées."));
  w.appendChild(c);
}

/* Espace client : ce que chaque client voit selon son pack. Même principe que l’accès par prénom de l’équipe :
   un tableau pages × packs, puis des exceptions client par client. Le serveur applique les mêmes règles aux données. */
const ESP_PAGES = { valider:"À valider", tournages:"Tournages", stats:"Statistiques", bilans:"Bilans", meta:"Publicité Meta", messagerie:"Messagerie", visio:"Visio", idees:"Mes idées", prel:"Prélèvements" };
const ESP_WHAT = { valider:"les publications à valider avant leur sortie", tournages:"les feuilles de tournage à valider", stats:"vues et abonnés, mois après mois", bilans:"les bilans mensuels envoyés par l’agence", meta:"le nombre de contacts reçus dans le mois", messagerie:"le groupe avec l’agence", visio:"la salle de visio avec l’agence", idees:"ses idées de contenus et ses médias", prel:"ses prélèvements et factures" };
const ESP_PACKS = { gestion:"Gestion", perf:"Performance", perfplus:"Performance +", meta:"Pack Meta", sur:"Sur mesure" };
const ESP_ST = { on:"Ouvert", discover:"À découvrir", off:"Caché" };
const ESP_HELLO = { valider:"À valider : chaque contenu passe par vous avant sa sortie.", tournages:"Tournages : vous validez la feuille de chaque tournage avant le jour J.", stats:"Statistiques : vos vues et vos abonnés, mois après mois.", bilans:"Bilans : le point de chaque mois préparé par l’agence.", meta:"Publicité Meta : le nombre de contacts reçus chaque mois grâce à vos publicités.", messagerie:"Messagerie : vos échanges avec l’agence.", visio:"Visio : notre salle de réunion en ligne.", idees:"Mes idées : vos idées de contenus, photos et vidéos à nous envoyer.", prel:"Prélèvements : vos factures et prélèvements." };
async function loadEsp(){ try { S.esp = await GC.api("GET","/api/g-espace"); } catch(e){ toast(e.message); if (!S.esp) S.esp = { pages: [], packs: [], discover: [], table: {}, clients: [] }; } render(); return S.esp; }
const espOpts = k => S.esp.discover.includes(k) ? ["on","discover","off"] : ["on","off"];
function espChip(v, onClick, title){ const b = el("button","esp-st esp-" + v, ESP_ST[v]); b.type = "button"; if (title) b.title = title; if (onClick){ b.onclick = onClick; b.disabled = !writable(); } else b.disabled = true; return b; }
const espList = (pages, st) => Object.keys(ESP_PAGES).filter(k => pages[k] === st).map(k => ESP_PAGES[k]).join(", ");
const espPackLabel = x => x.packs.map(p => ESP_PACKS[p]).join(" + ") + (x.from === "ancien" ? " (ancien réglage)" : "");
async function espPreview(packs, clientId){
  const win = window.open("about:blank","_blank");
  try { const r = await GC.api("POST","/api/g-espace/apercu",{ clientId, packs }); win.location = r.url; } catch(e){ win.close(); toast(e.message); }
}
function pmEspace(w){
  if (S.role !== "owner"){ w.appendChild(pmCard("Espace client", "Réservé à " + fullNames() + ".")); return; }
  if (!S.esp){ w.appendChild(skeleton(4)); loadEsp(); return; }
  const E = S.esp;
  const how = pmCard("Comment ça marche", "Ce que le client voit dans son application dépend de trois choses, dans cet ordre.");
  const ol = el("ol","esp-how");
  [["Son pack.", "Il vient de sa fiche dans le Tableau clients (services cochés). Pour changer de pack, on coche le nouveau pack dans la fiche : c’est tout."],
   ["Le tableau « Pages par pack » ci-dessous.", "Pour chaque pack, une page est Ouverte, À découvrir (aperçu flouté avec des chiffres d’exemple, sans prix, et le bouton « J’en parle à Gabriel ») ou Cachée. Un client qui a deux packs a le meilleur des deux."],
   ["Ses exceptions.", "Dans la liste des clients plus bas, on peut ouvrir ou fermer une page pour un seul client. L’exception passe avant le pack."]
  ].forEach(([b, t]) => { const li = el("li"); li.append(el("b",null,b + " "), document.createTextNode(t)); ol.appendChild(li); });
  how.appendChild(ol);
  how.appendChild(el("p","pm-note","Accueil est toujours visible. Le serveur n’envoie que les données des pages ouvertes : une page cachée ou « À découvrir » ne montre jamais les vrais chiffres du client. Le client voit le changement à sa prochaine ouverture de l’application. Prestations ponctuelles, print et site seuls : pas d’application."));
  w.appendChild(how);

  // Pages par pack
  const pk = pmCard("Pages par pack", "Clique sur une case pour passer de Ouvert à À découvrir puis Caché. « À découvrir » existe seulement pour À valider, Statistiques et Publicité Meta.");
  const withCode = E.clients.filter(c => c.active);
  if (!S.ui.espPv || !withCode.some(c => c.id === S.ui.espPv)) S.ui.espPv = (withCode[0] || {}).id;
  const top = el("div","pm-actions esp-pv"); const lab = el("label"); lab.appendChild(el("span","muted","Données des aperçus : "));
  const sel = el("select"); withCode.forEach(c => { const o = el("option",null,c.name); o.value = c.id; sel.appendChild(o); }); sel.value = S.ui.espPv || ""; sel.onchange = () => { S.ui.espPv = Number(sel.value); remember(); };
  lab.appendChild(sel); top.appendChild(lab); if (withCode.length) pk.appendChild(top);
  const { w: tw, tb } = table(["Page"].concat(E.packs.map(p => ESP_PACKS[p]))); tw.classList.add("ax-tw","esp-tw");
  E.pages.forEach(k => { const tr = el("tr","row"); const c0 = td(tr, null, "nw"); c0.append(el("b",null,ESP_PAGES[k]), el("small","esp-what", ESP_WHAT[k]));
    E.packs.forEach(p => { const v = E.table[p][k];
      td(tr, espChip(v, async () => { const o = espOpts(k), nx = o[(o.indexOf(v) + 1) % o.length]; E.table[p][k] = nx; render();
        try { const r = await GC.api("PUT","/api/g-espace/packs",{ table: E.table }); E.table = r.table; toast(ESP_PAGES[k] + " : " + ESP_ST[nx].toLowerCase() + " pour le pack " + ESP_PACKS[p] + "."); loadEsp(); } catch(e){ toast(e.message); loadEsp(); } }, ESP_PAGES[k] + ", " + ESP_PACKS[p]), "nw"); });
    tb.appendChild(tr); });
  const trp = el("tr","esp-pvrow"); td(trp, el("span","muted","Voir comme le client"), "nw");
  E.packs.forEach(p => td(trp, btn("Aperçu","sm", () => { if (!S.ui.espPv){ toast("Il faut au moins un client avec un code actif pour les données de l’aperçu."); return; } espPreview([p], S.ui.espPv); }), "nw"));
  tb.appendChild(trp);
  pk.appendChild(tw);
  pk.appendChild(el("p","pm-note","L’aperçu ouvre l’espace tel qu’un client de ce pack le voit, avec les données du client choisi au-dessus, en lecture seule. Rien n’est envoyé au client."));
  w.appendChild(pk);

  // Client par client
  const cc = pmCard("Clients", "Ce que voit chaque client qui a un code. Clique sur un client pour ajouter une exception ou voir son espace.");
  if (!E.clients.length) cc.appendChild(el("p","empty","Aucun client n’a encore de code (Codes clients)."));
  else {
    const { w: t2, tb: b2 } = table(["Client","Pack","Ouvert","~À découvrir","Exceptions",""]);
    E.clients.forEach(x => { const tr = el("tr","row" + (x.active ? "" : " done")); tr.onclick = () => espClient(x);
      td(tr, x.name, "ttl"); td(tr, espPackLabel(x), "nw"); td(tr, espList(x.pages, "on") || "Accueil seul", "w"); td(tr, espList(x.pages, "discover"), "hm");
      const n = Object.keys(x.overrides || {}).length; td(tr, n ? n + " exception" + (n > 1 ? "s" : "") : el("span","muted","Aucune"), "nw");
      td(tr, x.active ? btn("Aperçu","sm", e => { e.stopPropagation(); espPreview([], x.id); }) : el("span","muted","Désactivé"), "nw");
      b2.appendChild(tr); });
    cc.appendChild(t2);
  }
  w.appendChild(cc);
}
/* Exceptions d’un client : chaque page suit son pack, sauf si on choisit autre chose ici */
function espClient(x){
  openModal(m => {
    const h = el("h3",null,"Espace de " + x.name); h.id = "mtitle"; m.appendChild(h);
    m.appendChild(el("p","muted", "Pack : " + espPackLabel(x) + "." + (x.from === "ancien" ? " Aucun pack n’est coché dans sa fiche du Tableau clients : son espace suit l’ancien réglage de son code. Coche son pack dans la fiche." : " Chaque page suit le pack, sauf si tu choisis autre chose.")));
    const ov = Object.assign({}, x.overrides || {}), list = el("div","ax-list");
    Object.keys(ESP_PAGES).forEach(k => { const row = el("div","ax-row"), tx = el("div");
      tx.append(el("b",null,ESP_PAGES[k]), el("small",null,"Selon le pack : " + ESP_ST[x.fromPack[k] === "discover" && !S.esp.discover.includes(k) ? "on" : x.fromPack[k]].toLowerCase()));
      const s = el("select"); [["","Selon le pack"]].concat(espOpts(k).map(v => [v, ESP_ST[v]])).forEach(([v, l]) => { const o = el("option",null,l); o.value = v; s.appendChild(o); });
      s.value = ov[k] || ""; s.disabled = !writable(); s.onchange = () => { if (s.value) ov[k] = s.value; else delete ov[k]; };
      row.append(tx, s); list.appendChild(row); });
    m.appendChild(list);
    const a = el("div","actions");
    a.append(btn("Fermer","", closeModal));
    if (x.active) a.append(btn("Aperçu","", () => espPreview([], x.id)));
    a.append(btn("Enregistrer","lemon", async () => {
      try { const r = await GC.api("PUT","/api/g-espace/client/" + x.id, { overrides: ov }); closeModal(); toast("Espace de " + x.name + " enregistré."); const before = x.pages; await loadEsp(); espWelcome(x, before, r.pages); } catch(e){ toast(e.message); } }));
    m.appendChild(a);
  });
}
/* Message de bienvenue quand une page s’ouvre pour un client : texte proposé, relu et modifiable, envoyé dans son groupe avec l’agence */
function espWelcome(x, before, after){
  const opened = Object.keys(ESP_PAGES).filter(k => after && after[k] === "on" && (!before || before[k] !== "on"));
  if (!opened.length || !x.active) return;
  const text = "Bonjour, " + (opened.length > 1 ? "de nouvelles pages sont ouvertes" : "une nouvelle page est ouverte") + " dans votre application.\n\n" + opened.map(k => ESP_HELLO[k]).join("\n") + "\n\nUne question ? Répondez ici.";
  openModal(m => {
    const h = el("h3",null,"Prévenir " + x.name + " ?"); h.id = "mtitle"; m.appendChild(h);
    m.appendChild(el("p","muted", "Message proposé pour son groupe avec l’agence, envoyé à ton nom (" + (S.me || "") + "). Relis-le et modifie-le si besoin."));
    const f = el("form","form"); const l = el("label","full"); const ta = el("textarea"); ta.rows = 7; ta.value = text; l.append(el("span",null,"Message"), ta); f.appendChild(l); m.appendChild(f);
    const a = el("div","actions");
    a.append(btn("Ne pas envoyer","", closeModal), btn("Envoyer","send", async () => { const t = ta.value.trim(); if (!t){ ta.focus(); return; }
      try { await save("messages", null, { ch: "cg:" + x.id, text: t, who: S.me || "Gabriel", at: new Date().toISOString() }); closeModal(); toast("Message envoyé à " + x.name + "."); } catch(e){ if (e.message !== "ro") toast(e.message); } }));
    m.appendChild(a);
  });
}
/* Après un changement de pack (fiche du Tableau clients ou Codes clients) : on compare l’espace avant / après pour proposer le message */
async function espSnap(name){ if (S.role !== "owner") return null; try { S.esp = await GC.api("GET","/api/g-espace"); return S.esp.clients.find(c => norm(c.name) === norm(name)) || null; } catch(e){ return null; } }
async function espAfter(name, pre){ if (!pre) return; const post = await espSnap(name); if (post) espWelcome(post, pre.pages, post.pages); }

/* Codes clients : un code par client, partagé par toutes les personnes de ce client */
const MOD_LABEL = { "com":"Réseaux sociaux", "meta":"Publicité Meta", "com,meta":"Réseaux et Meta" };
/* Espace client d'après les offres : Pack Performance = réseaux + Meta (pub au résultat comprise) ; Pack Meta = Meta ; packs réseaux et sur mesure = réseaux ; print, site, ponctuel seuls = réseaux (accueil, messagerie, tournages) */
const modsFromSv = ks => { const meta = ks.includes("perf") || ks.includes("meta"), com = ks.some(k => ["perf","perfplus","gestion","sur","print","site","ponctuel"].includes(k)); return [com || !meta ? "com" : "", meta ? "meta" : ""].filter(Boolean).join(","); };
const ficheOf = name => (S.d && S.d.clients || []).find(c => norm(c.name) === norm(name));
const svShort = x => { const f = ficheOf(x.name), ks = f ? Object.keys(svOf(f)) : []; return ks.length ? SERVICES.filter(([k]) => ks.includes(k)).map(y => y[2]).join(", ") : (MOD_LABEL[x.modules] || x.modules || ""); };
async function reloadCodes(){ try { const r = await GC.api("GET","/api/g-codes"); S.codes = r.clients; S.brands = r.brands || []; } catch(e){ toast(e.message); if (!S.codes) S.codes = []; } render(); }
function copyCode(code){ (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => toast("Code " + code + " copié."), () => toast(code)); }
function pmCodes(w){
  if (S.role !== "owner"){ w.appendChild(pmCard("Codes clients", "Réservé à " + fullNames() + ".")); return; }
  if (!S.codes){ w.appendChild(skeleton(4)); reloadCodes(); return; }
  const c = pmCard("Codes clients", "Un code par client. Toute personne qui s’inscrit avec ce code est rattachée à ce client et ne voit que ses informations : pour un associé, donne-lui le même code. Renouveler un code bloque les nouvelles inscriptions avec l’ancien, sans déconnecter les personnes déjà inscrites.");
  const top = el("div","pm-actions"); const q = el("input","search"); q.type = "search"; q.id = "cd-q"; q.placeholder = "Chercher un client"; q.value = S.ui.cdQ || ""; q.oninput = () => { S.ui.cdQ = q.value; renderSoon(); };
  top.append(q); c.appendChild(top);
  const t = norm(S.ui.cdQ), rows = S.codes.filter(x => !t || norm(x.name + " " + x.code).includes(t)).sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name, "fr"));
  const {w: tw, tb} = table(["Client","Accès client","~Services","Personnes","Discussions",""]);
  const openCh = k => { S.ui.msgMode = "main"; S.ui.msgCh = k; remember(); go("messagerie"); };
  const links = (name, id) => { const d = el("div","cd-act");
    d.appendChild(btn("Interne","sm", e => { e.stopPropagation(); openCh("c:" + name); }));
    if (id) d.appendChild(btn("Client","sm", e => { e.stopPropagation(); openCh("cg:" + id); })); return d; };
  const withAcc = new Set(S.codes.map(x => norm(x.name)));
  clientNames().filter(n => n !== AGENCE && !withAcc.has(norm(n)) && (!t || norm(n).includes(t))).sort((a, b) => a.localeCompare(b, "fr")).forEach(n => {
    const tr = el("tr","row"); tr.onclick = () => editCode({ name: n });
    td(tr, n,"ttl"); td(tr, el("span","muted","Pas d’accès"),"nw"); td(tr, svShort({ name: n }),"nw hm"); td(tr, "","nw"); td(tr, links(n),"nw");
    td(tr, btn("Créer l’accès","sm lemon", e => { e.stopPropagation(); editCode({ name: n }); }),"nw"); tb.appendChild(tr); });
  rows.forEach(x => { const tr = el("tr","row" + (x.active ? "" : " done")); tr.onclick = () => editCode(x);
    td(tr, x.name,"ttl"); td(tr, el("code","cd-code", x.code),"nw"); td(tr, svShort(x),"nw hm");
    td(tr, x.people.length ? x.people.length + (x.people.length > 1 ? " personnes" : " personne") : el("span","muted","Personne"),"nw");
    td(tr, links(x.name, x.id),"nw");
    const a = el("div","cd-act");
    const ap = btn("Aperçu","sm", async e => { e.stopPropagation(); const win = window.open("about:blank","_blank"); try { const r = await GC.api("POST","/api/g-preview-client",{ clientId: x.id }); win.location = r.url; } catch(err){ win.close(); toast(err.message); } }); a.appendChild(ap);
    const cp = btn("Copier","sm", e => { e.stopPropagation(); copyCode(x.code); });
    const rn = btn("Renouveler","sm", async e => { e.stopPropagation(); if (!rn.classList.contains("armed")){ rn.classList.add("armed"); rn.textContent = "Confirmer"; setTimeout(() => { rn.classList.remove("armed"); rn.textContent = "Renouveler"; }, 3000); return; }
      try { const r = await GC.api("PATCH","/api/g-codes/" + x.id, { renew: true }); toast("Nouveau code pour " + x.name + " : " + r.code); } catch(err){ toast(err.message); } reloadCodes(); });
    const fb = btn("Facturation","sm", e => { e.stopPropagation(); billingForm(x); });
    a.append(fb, cp, rn); if (!x.active) a.appendChild(el("span","pill l2","Désactivé")); td(tr, a,"nw"); tb.appendChild(tr); });
  c.appendChild(tb.children.length ? tw : el("p","empty", t ? "Aucun client ne correspond." : "Aucun client pour l’instant."));
  w.appendChild(c);
}
/* Facturation d’un client : échéancier, contrats et factures, visibles dans son espace (page Prélèvements) */
async function billingForm(x){
  let B; try { B = await GC.api("GET","/api/g-billing/" + x.id); } catch(e){ toast(e.message); return; }
  B = { plan: B.plan || null, docs: (B.docs || []).slice() };
  const p = Object.assign({ amount: "", tax: "TTC", day: 5, label: x.formula || "", method: "Prélèvement SEPA", start: "", end: "", next: "" }, B.plan || {});
  openModal(m => {
    m.classList.add("wide");
    const h = el("h3",null,"Facturation de " + x.name); h.id = "mtitle"; m.appendChild(h);
    m.appendChild(el("p","muted","Le client voit tout ceci dans sa page Prélèvements. Le prochain prélèvement est calculé tout seul à partir du jour du mois."));
    const f = el("form","form cd-form"); f.noValidate = true;
    const fld = (label, inp, half) => { const l = el("label", half ? null : "full"); l.appendChild(el("span",null,label)); l.appendChild(inp); f.appendChild(l); return inp; };
    const inp = (v, o) => Object.assign(el("input"), Object.assign({ value: v == null ? "" : v }, o || {}));
    const sel = (opts, v) => { const s = el("select"); opts.forEach(([k, l]) => { const o = el("option",null,l); o.value = k; s.appendChild(o); }); s.value = v; return s; };
    f.appendChild(el("h4","cd-h full","Abonnement"));
    const iA = fld("Montant mensuel (€)", inp(p.amount, { type: "text", inputMode: "decimal", placeholder: "Ex. 450" }), true);
    const iT = fld("HT ou TTC", sel([["TTC","TTC"],["HT","HT"]], p.tax), true);
    const iD = fld("Jour du prélèvement", inp(p.day, { type: "number", min: 1, max: 28 }), true);
    const iMth = fld("Mode de paiement", sel([["Prélèvement SEPA","Prélèvement SEPA"],["Virement","Virement"],["Carte bancaire","Carte bancaire"]], p.method), true);
    const iL = fld("Formule affichée", inp(p.label, { placeholder: "Ex. Formule Standard" }));
    const iS = fld("Début du contrat", inp(p.start, { type: "date" }), true);
    const iE = fld("Fin d’engagement", inp(p.end, { type: "date" }), true);
    const iN = fld("Forcer la date du prochain prélèvement (facultatif)", inp(p.next, { type: "date" }), true);
    m.appendChild(f);
    m.appendChild(el("h4","cd-h","Contrats et factures"));
    const list = el("div","bl-admin"); m.appendChild(list);
    const draw = () => { list.textContent = "";
      if (!B.docs.length) list.appendChild(el("p","muted","Aucun document pour l’instant."));
      B.docs.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).forEach(d => { const r = el("div","bl-arow");
        const tx = el("div"); tx.append(el("b",null,(d.kind === "contrat" ? "Contrat : " : "Facture : ") + (d.title || d.num || "sans titre")), el("small",null,[d.num ? "N° " + d.num : "", d.date ? fmtFR(d.date) : "", d.amount ? d.amount.toLocaleString("fr-FR") + " €" : "", d.url ? "fichier joint" : "sans fichier"].filter(Boolean).join(", ")));
        r.appendChild(tx);
        if (d.kind === "facture"){ const s = sel([["payee","Payée"],["attente","À régler"],["retard","En retard"]], d.status); s.className = "pick sm"; s.onchange = () => { d.status = s.value; }; r.appendChild(s); }
        r.appendChild(btn("Retirer","sm", () => { B.docs = B.docs.filter(y => y !== d); draw(); }));
        list.appendChild(r); }); };
    draw();
    const add = el("form","form cd-form bl-add"); add.noValidate = true;
    const fa = (label, i, half) => { const l = el("label", half ? null : "full"); l.appendChild(el("span",null,label)); l.appendChild(i); add.appendChild(l); return i; };
    const aK = fa("Type", sel([["facture","Facture"],["contrat","Contrat"]], "facture"), true);
    const aS = fa("Statut", sel([["payee","Payée"],["attente","À régler"],["retard","En retard"]], "payee"), true);
    const aTi = fa("Titre", inp("", { placeholder: "Ex. Facture novembre 2026" }));
    const aNu = fa("Numéro", inp("", { placeholder: "Ex. F-2026-031" }), true);
    const aDa = fa("Date", inp(today(), { type: "date" }), true);
    const aAm = fa("Montant (€)", inp("", { inputMode: "decimal" }), true);
    const aFi = fa("Fichier PDF", Object.assign(el("input"), { type: "file", accept: "application/pdf,image/*" }), true);
    const aUr = fa("Ou lien (Qonto, Drive…)", inp("", { type: "url", placeholder: "https://" }));
    aK.onchange = () => { aS.disabled = aK.value === "contrat"; };
    const addBtn = btn("Ajouter ce document","", async () => {
      let url = aUr.value.trim(), name = "";
      if (aFi.files[0]){ addBtn.disabled = true; addBtn.textContent = "Envoi…"; try { const r = await S.assets.upload(aFi.files[0]); url = r.url; name = aFi.files[0].name; } catch(e){ toast(e.message); addBtn.disabled = false; addBtn.textContent = "Ajouter ce document"; return; } }
      if (url && !/^https:\/\//.test(url) && !url.startsWith("/f/")){ toast("Le lien doit commencer par https://"); return; }
      if (!aTi.value.trim() && !url){ toast("Donne au moins un titre ou un fichier."); addBtn.disabled = false; addBtn.textContent = "Ajouter ce document"; return; }
      B.docs.push({ kind: aK.value, title: aTi.value.trim(), num: aNu.value.trim(), date: aDa.value, amount: aAm.value, status: aK.value === "contrat" ? "payee" : aS.value, url, name });
      aTi.value = ""; aNu.value = ""; aAm.value = ""; aFi.value = ""; aUr.value = ""; addBtn.disabled = false; addBtn.textContent = "Ajouter ce document"; draw(); toast("Ajouté. Pense à enregistrer.");
    });
    addBtn.type = "button"; add.onsubmit = e => e.preventDefault(); f.onsubmit = e => e.preventDefault();
    add.appendChild(Object.assign(el("div","full"), {}).appendChild(addBtn).parentNode);
    m.appendChild(add);
    const a = el("div","actions");
    a.append(btn("Annuler","", closeModal), btn("Enregistrer","lemon", async () => {
      const plan = { amount: iA.value, tax: iT.value, day: iD.value, label: iL.value, method: iMth.value, start: iS.value, end: iE.value, next: iN.value };
      try { await GC.api("PUT","/api/g-billing/" + x.id, { plan, docs: B.docs }); toast("Facturation de " + x.name + " enregistrée."); closeModal(); } catch(e){ toast(e.message); }
    }));
    m.appendChild(a);
  });
}
function editCode(x){
  const isNew = !x.id;
  openModal(m => {
    const h = el("h3",null, isNew ? "Créer l’accès de " + x.name : x.name); h.id = "mtitle"; m.appendChild(h);
    if (!isNew){ const r = el("div","cd-big"); r.append(el("code","cd-code", x.code), btn("Copier","sm", () => copyCode(x.code))); m.appendChild(r); }
    const f = el("form","form cd-form"); f.noValidate = true;
    const fld = (label, inp, half) => { const l = el("label", half ? null : "full"); l.appendChild(el("span",null,label)); l.appendChild(inp); f.appendChild(l); return inp; };
    const iN = fld("Nom du client", Object.assign(el("input"), { value: x.name || "", required: true, readOnly: isNew }));
    if (isNew) m.appendChild(el("p","muted","Le code, le groupe de discussion avec le client et la discussion interne seront rattachés à ce client. Avant d’envoyer le code, clique sur Aperçu pour voir son espace."));
    // Services = les offres de l'agence (comme dans la fiche du Tableau clients), cochées d'après la fiche ; l'espace client (réseaux, Meta) et la formule en découlent
    const fc = ficheOf(x.name), sv0 = fc ? svOf(fc) : {}, had = Object.keys(sv0);
    if (!had.length && x.modules){ if (x.modules.includes("meta") && !x.modules.includes("com")) had.push("meta"); }
    const svBox = el("div","cd-sv"), svIn = {};
    SERVICES.forEach(([k, l]) => { const lab = el("label","inline"), c = el("input"); c.type = "checkbox"; c.checked = had.includes(k); svIn[k] = c; lab.append(c, document.createTextNode(l)); svBox.appendChild(lab); });
    { const l = el("label","full"); l.appendChild(el("span",null,"Services du client")); l.appendChild(svBox); f.appendChild(l); }
    const svNote = el("p","muted cd-svn"); f.appendChild(svNote);
    const iF = fld("Formule", Object.assign(el("input"), { value: x.formula || (packFill(had) || {}).formula || "", placeholder: "Ex. Pack Performance" }), true);
    const picked = () => SV_KEYS.filter(k => svIn[k].checked);
    const showMods = () => { const m = modsFromSv(picked()); svNote.textContent = "Les pages de son espace suivent ces packs, d’après le réglage de Paramètres > Espace client."; iG.closest("label").style.display = iQ.closest("label").style.display = m.includes("meta") ? "" : "none"; };
    let autoF = iF.value === ((packFill(had) || {}).formula || "") ;
    iF.oninput = () => { autoF = false; };
    Object.values(svIn).forEach(c => c.onchange = () => { const nx = packFill(picked()); if (autoF || !iF.value.trim()){ iF.value = nx ? nx.formula : ""; autoF = true; } showMods(); });
    // Marque Metricool : sans elle, « À valider » et « Statistiques » restent vides dans l’espace du client
    const known = (S.brands || []).find(y => norm(y.name) === norm(x.name));
    const iB = fld("Marque Metricool (numéro)", Object.assign(el("input"), { value: x.metricool_blog_id || (known ? known.blog : ""), inputMode: "numeric", placeholder: "Ex. 6875110" }), true);
    { const dl = el("datalist"); dl.id = "cd-brands"; (S.brands || []).forEach(y => { const o = el("option"); o.value = y.blog; o.label = y.name; dl.appendChild(o); }); f.appendChild(dl); iB.setAttribute("list","cd-brands"); }
    if (x.blog_alerte) f.appendChild(el("p","err", x.blog_alerte));
    // Tableau de suivi Meta (Google Sheets) du client : choisi ici, à côté de sa marque Metricool
    const iS = el("select"); { const o0 = el("option", null, S.gs ? "Aucun" : "Lecture des tableaux…"); o0.value = ""; iS.appendChild(o0); }
    const fillSheets = () => { const files = Object.entries(((S.gs || {}).cfg || {}).files || {}).filter(([, v]) => !v.off).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), "fr"));
      [...iS.options].slice(1).forEach(o => o.remove()); iS.options[0].textContent = "Aucun";
      files.forEach(([id, v]) => { const o = el("option", null, v.name + (v.client && norm(v.client) !== norm(x.name || "") ? " (relié à " + v.client + ")" : "")); o.value = id; iS.appendChild(o); });
      const mine = files.find(([, v]) => v.client && norm(v.client) === norm(x.name || "")); iS.value = mine ? mine[0] : ""; iS.dataset.was = iS.value; };
    if (S.gs) fillSheets(); else GC.api("GET","/api/g-gsheets").then(r => { S.gs = r; fillSheets(); }).catch(() => {});
    fld("Tableau de suivi Meta (Google Sheets)", iS, true);
    const iG = fld("Objectif de contacts par mois (Meta)", Object.assign(el("input"), { type: "number", min: 0, value: x.contacts_goal || "" }), true);
    const iA = el("select"); [["1","Actif"],["0","Désactivé"]].forEach(([v,l]) => { const o = el("option",null,l); o.value = v; iA.appendChild(o); }); iA.value = x.active === 0 ? "0" : "1"; if (!isNew) fld("Accès", iA, true);
    const iQ = fld("Définition écrite du contact qualifié (Meta)", Object.assign(el("textarea"), { rows: 3, value: x.qualified_definition || "" }));
    showMods();
    m.appendChild(f);
    if (!isNew){
      m.appendChild(el("h4","cd-h", "Personnes inscrites"));
      if (!x.people.length) m.appendChild(el("p","muted","Personne ne s’est encore inscrit avec ce code."));
      x.people.forEach(u => { const r = el("div","cd-p"); r.append(el("span",null, (u.prenom + " " + u.nom).trim() + (u.email ? ", " + u.email : "")));
        const b = btn("Retirer l’accès","sm rm", async () => { if (!b.classList.contains("armed")){ b.classList.add("armed"); b.textContent = "Confirmer"; setTimeout(() => { b.classList.remove("armed"); b.textContent = "Retirer l’accès"; }, 3000); return; }
          try { await GC.api("DELETE","/api/g-codes/user/" + u.id); x.people = x.people.filter(y => y !== u); r.remove(); toast("Accès retiré."); reloadCodes(); } catch(e){ toast(e.message); } });
        r.appendChild(b); m.appendChild(r); });
    }
    const act = el("div","actions");
    act.append(btn("Annuler","", () => closeModal()), btn(isNew ? "Créer et générer le code" : "Enregistrer","lemon", async () => {
      if (!iN.value.trim()){ iN.focus(); toast("Indique le nom du client."); return; }
      const pk = picked(); if (!pk.length){ toast("Coche au moins un service."); return; }
      const pre = isNew ? null : await espSnap(x.name);
      const body = { name: iN.value.trim(), modules: modsFromSv(pk).split(","), formula: iF.value.trim(), goal: Number(iG.value) || 0, qualifiedDef: iQ.value.trim(), blog: iB.value.replace(/\D/g, "") };
      if (!body.blog && !confirm("Aucune marque Metricool : « À valider » et « Statistiques » resteront vides pour ce client. Continuer ?")) return;
      // Les services cochés sont repris dans la fiche du client (Tableau clients), dates « Depuis le » gardées
      if (fc && pk.join() !== Object.keys(sv0).filter(k => SV_KEYS.includes(k)).sort((a, b) => SV_KEYS.indexOf(a) - SV_KEYS.indexOf(b)).join()){
        const services = {}; pk.forEach(k => { services[k] = sv0[k] || ""; }); try { await save("clients", fc.id, { services }, { merge: true }); } catch(e){ if (e.message !== "ro") toast(e.message); } }
      try { if (isNew){ const r = await GC.api("POST","/api/g-codes", body); toast("Code créé : " + r.code); copyCode(r.code); } else { body.active = iA.value === "1"; await GC.api("PATCH","/api/g-codes/" + x.id, body); toast("Client enregistré."); }
        // Tableau de suivi : l'ancien est détaché, le nouveau relié à ce client (recopié au prochain envoi du script)
        if (iS.value !== (iS.dataset.was || "")){ try { if (iS.dataset.was) await GC.api("PUT","/api/g-gsheets/file/" + iS.dataset.was, { client: "" }); if (iS.value) await GC.api("PUT","/api/g-gsheets/file/" + iS.value, { client: body.name }); S.gs = null; } catch(e){ toast("Tableau de suivi : " + e.message); } } closeModal(); reloadCodes(); loadCgroups(); S.meta = null; if (pre) setTimeout(() => espAfter(body.name, pre), 400); else S.esp = null; } catch(e){ toast(e.message); } }));
    m.appendChild(act);
  });
}
function pmEquipe(w){
  if (S.role !== "owner"){ w.appendChild(pmCard("Équipe et accès", "Réservé à " + fullNames() + ".")); return; }
  if (!S.users){ w.appendChild(skeleton(4)); reloadUsers(); return; }
  if (S.secours) w.appendChild(el("p","pv-note","Accès de secours : définis le mot de passe de chaque personne, puis reconnectez-vous chacun avec votre identifiant."));
  const us = S.users, act = us.filter(u => !u.disabled);
  const c = pmCard("Équipe", act.length + " compte" + (act.length > 1 ? "s" : "") + " actif" + (act.length > 1 ? "s" : "") + " : " + act.map(u => u.name).join(", ") + ". Les pages de chacun se règlent dans le tableau « Accès par prénom » plus bas.");
  const top = el("div","pm-actions"); top.appendChild(addBtn("Ajouter une personne", () => seatForm())); c.appendChild(top);
  const { w: tw, tb } = table(["Prénom","Poste","Identifiant","Accès complet","Mot de passe","Statut",""]);
  us.forEach(u => {
    const tr = el("tr","row" + (u.disabled ? " done" : ""));
    td(tr, u.name + (S.user && u.id === S.user.id ? " (toi)" : ""), "nw");
    { const [pi, pdl] = posteInput("po-" + u.id, u.poste); pi.className = "inl po-in"; pi.disabled = !writable(); let last = u.poste || "";
      const saveP = async () => { const v = pi.value.trim(); if (v === last) return; last = v; try { await GC.api("PATCH","/api/g-users/"+u.id,{ poste: v }); u.poste = v; const t = (S.team || []).find(x => x.name === u.name); if (t) t.poste = v; toast("Poste de " + u.name + " enregistré."); } catch(x){ toast(x.message); } };
      pi.onchange = saveP; pi.onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); pi.blur(); } }; const c = el("div"); c.append(pi, pdl); td(tr, c); }
    td(tr, u.username, "nw");
    td(tr, swEl(u.role === "owner", async on => { try { await GC.api("PATCH","/api/g-users/"+u.id,{ role: on ? "owner" : "member" }); toast(u.name + (on ? " a maintenant l’accès complet." : " passe en accès page par page.")); } catch(x){ toast(x.message); } reloadUsers(); loadAccess(); }, "Accès complet, " + u.name));
    td(tr, u.hasPassword ? "Défini" : el("span","pm-tag","À définir"), "nw");
    td(tr, u.disabled ? "Suspendu" : "Actif", "nw");
    const a = el("div","pm-row-a");
    a.appendChild(btn(u.hasPassword ? "Nouveau mot de passe" : "Définir le mot de passe","sm", () => pwForm(u)));
    a.appendChild(btn(u.disabled ? "Réactiver" : "Suspendre","sm", async () => { try { await GC.api("PATCH","/api/g-users/"+u.id,{ disabled: !u.disabled }); } catch(x){ toast(x.message); } reloadUsers(); }));
    if (!(S.user && u.id === S.user.id)){ const rm = el("button","btn sm rmb","Retirer"); rm.type = "button"; let armed = false;
      rm.onclick = async () => { if (!armed){ armed = true; rm.textContent = "Confirmer"; setTimeout(() => { armed = false; rm.textContent = "Retirer"; }, 3000); return; } try { await GC.api("DELETE","/api/g-users/"+u.id); toast(u.name + " retiré."); } catch(x){ toast(x.message); } reloadUsers(); };
      a.appendChild(rm); }
    if (u.role !== "owner") a.insertBefore(btn("Pages","sm", () => pagesForm(u)), a.firstChild);
    td(tr, a);
    tb.appendChild(tr);
  });
  c.appendChild(tw); w.appendChild(c);

  w.appendChild(peopleCard());

  const p = pmCard("Aperçu", "Pour vérifier les réglages : l’application s’ouvre exactement comme la voit la personne choisie, en lecture seule.");
  const g = el("div","pm-grid");
  const others = us.filter(u => !(S.user && u.id === S.user.id) && !u.disabled);
  const s1 = el("select","pick"); others.forEach(u => { const o = el("option",null,u.name); o.value = u.id; s1.appendChild(o); });
  const b1 = btn("Voir comme cette personne","lemon", () => { if (!s1.value) return; GC.setAs(s1.value); location.hash = "#accueil"; location.reload(); });
  const box1 = el("div","pm-f"); box1.append(el("span",null,"Prénom"), s1, b1);
  const s2 = el("select","pick"); (S.pvClients || []).forEach(x => { const o = el("option",null,x.name); o.value = x.id; s2.appendChild(o); });
  if (!S.pvClients && !S.pvLoading){ S.pvLoading = true; GC.api("GET","/api/g-preview-clients").then(r => { S.pvClients = r.clients; render(); }).catch(() => { S.pvClients = []; }); }
  const b2 = btn("Voir l’espace de ce client","lemon", async () => { if (!s2.value) return; const win = window.open("about:blank","_blank"); try { const r = await GC.api("POST","/api/g-preview-client",{ clientId: Number(s2.value) }); if (win) win.location = r.url; else location.href = r.url; } catch(x){ if (win) win.close(); toast(x.message); } });
  const box2 = el("div","pm-f"); box2.append(el("span",null,"Client"), s2, b2);
  g.append(box1, box2); p.appendChild(g);
  if (!others.length) p.appendChild(el("p","pm-note","Ajoute d’abord une personne pour pouvoir l’ouvrir en aperçu."));
  w.appendChild(p);
}
/* Pages par rôle : un interrupteur par page et par rôle. Le serveur applique les mêmes règles aux données. */
const PAGE_LIST = [["agenda","Agenda"],["taches","Tâches"],["messagerie","Messagerie"],["vocal","Vocal"],["focus","Focus"],["clients","Calendrier clients"],["montage","Rushs"],["tournage","Feuilles de tournage"],
  ["fiches","Tableau clients"],["espaces","Espaces clients"],["retours","Retours clients"],["strategie","Stratégie"],["commercial","Commercial"],["publications","Publications"],["idees","Idées"],["campagnes","Campagnes Meta"],["formation","Formation"]];
function swEl(on, fn, label, locked){ const l = el("label","sw" + (locked ? " locked" : "")); const i = el("input"); i.type = "checkbox"; i.checked = !!on; i.disabled = !!locked || !writable(); i.setAttribute("aria-label", label); i.onchange = () => fn(i.checked); l.append(i, el("span")); return l; }
async function loadAccess(){ try { S.access = await GC.api("GET","/api/g-access"); } catch(e){ S.access = { roles: {}, people: {} }; } render(); }
async function saveAccess(msg){ try { await GC.api("PUT","/api/g-access", { roles: S.access.roles, people: S.access.people }); if (msg) toast(msg); } catch(e){ toast(e.message); loadAccess(); } }
/* Accès par prénom : une colonne par personne, un interrupteur par page. Le serveur applique les mêmes règles aux données. */
function basePages(u){ const mine = (S.access.people || {})[u.name] || {}; return mine["*"] ? [] : (S.access.roles[u.role] || S.access.roles.member || []); }
function hasPage(u, k){ const mine = (S.access.people || {})[u.name] || {}, until = mine[k]; return basePages(u).includes(k) || (until !== undefined && (!until || until > Date.now())); }
function setPage(u, k, on, until){
  const mine = Object.assign({}, (S.access.people || {})[u.name] || {});
  if (!mine["*"]){ basePages(u).forEach(p => { if (mine[p] === undefined) mine[p] = 0; }); mine["*"] = 1; }
  if (on) mine[k] = until || 0; else delete mine[k];
  S.access.people = Object.assign({}, S.access.people, { [u.name]: mine });
}
function peopleCard(){
  const r = pmCard("Accès par prénom", "Coche ce que chaque personne voit. Le changement s’applique à sa prochaine ouverture de l’application.");
  if (!S.access){ r.appendChild(skeleton(3)); loadAccess(); return r; }
  const ppl = (S.users || []).filter(u => !u.disabled);
  const { w: tw, tb } = table(["Page"].concat(ppl.map(u => u.name))); tw.classList.add("ax-tw");
  PAGE_LIST.filter(([k]) => !HIDDEN.includes(k)).forEach(([k, l]) => { const tr = el("tr","row"); td(tr, l, "nw");
    ppl.forEach(u => { const full = u.role === "owner";
      td(tr, swEl(full || hasPage(u, k), on => { setPage(u, k, on); saveAccess(l + (on ? " ouvert à " : " retiré à ") + u.name + "."); }, l + ", " + u.name, full)); });
    tb.appendChild(tr); });
  r.appendChild(tw);
  r.appendChild(el("p","pm-note","Accueil et Paramètres restent toujours visibles. Avec l’accès complet (tableau Équipe), la personne voit tout et gère les comptes et les codes clients. Pour ouvrir une page pour un temps seulement, utilise le bouton Pages de la personne."));
  return r;
}
function pagesForm(u){
  if (!S.access){ loadAccess().then(() => pagesForm(u)); return; }
  openModal(m => {
    const t = el("h3",null,"Pages de " + u.name); t.id = "mtitle"; m.appendChild(t);
    m.appendChild(el("p","muted","Active une page pour l’ouvrir à " + u.name + ", désactive pour la retirer."));
    const list = el("div","ax-list"), now = Date.now(), mine = (S.access.people || {})[u.name] || {};
    PAGE_LIST.filter(([k]) => !HIDDEN.includes(k)).forEach(([k, l]) => { const on = hasPage(u, k), until = mine[k];
      const row = el("div","ax-row"); const tx = el("div"); tx.appendChild(el("b",null,l));
      tx.appendChild(el("small",null, !on ? "Pas d’accès" : until && until > now ? "Jusqu’au " + new Date(until).toLocaleDateString("fr-FR") : "Accès ouvert"));
      row.append(tx, swEl(on, v => { setPage(u, k, v); saveAccess(l + (v ? " ouvert à " : " retiré à ") + u.name + "."); closeModal(); pagesForm(u); }, l));
      list.appendChild(row); });
    m.appendChild(list);
    const a = el("div","actions"); a.appendChild(btn("Fermer","", closeModal)); m.appendChild(a);
  });
}
function seatForm(){
  openForm({ key:"seat", title:"Nouvelle personne", intro:"Choisis un mot de passe provisoire à transmettre à la personne (elle pourra le changer dans Paramètres), puis règle ses pages dans « Accès par prénom ».", okLabel:"Créer le compte", done:"Compte créé.",
    fields:[{k:"name",label:"Prénom",req:"Indique le prénom.",half:true},{k:"username",label:"Identifiant",req:"Choisis un identifiant.",half:true,ph:"ex. lea"},
      {k:"poste",label:"Poste",list:POSTES,ph:"Ex. Vidéaste",half:true},{k:"role",label:"Accès complet",type:"select",half:true,options:[["member","Non, page par page"],["owner","Oui, tout voir et gérer"]]},
      {k:"password",label:"Mot de passe provisoire",type:"password",ph:"8 caractères au moins",req:"Indique un mot de passe provisoire."}],
    onSave: async out => { try { await GC.api("POST","/api/g-users",out); } catch(x){ toast(x.message); throw x; } reloadUsers(); } });
}
function pwForm(u){
  openForm({ key:"pw", title:"Mot de passe de " + u.name, intro: u.hasPassword ? "Le nouveau mot de passe remplace l’ancien et déconnecte ses appareils." : "Définis le mot de passe de ce compte, puis transmets-le à la personne.", okLabel:"Enregistrer", done:"Mot de passe enregistré.",
    fields:[{k:"password",label:"Nouveau mot de passe",type:"password",ph:"8 caractères au moins",req:"Indique un mot de passe."}],
    onSave: async out => { try { await GC.api("PATCH","/api/g-users/"+u.id,{ password: out.password }); } catch(x){ toast(x.message); throw x; } reloadUsers(); } });
}

const CGU = [
  ["Objet", "L’application Gacolet est l’outil de travail de l’Agence Gacolet : organisation, messagerie, suivi des clients et, pour sa partie client, espace où chaque client suit ses contenus et ses résultats. Ces conditions s’appliquent à toute personne à qui l’agence ouvre un accès. Utiliser l’application vaut acceptation de ces conditions."],
  ["Éditeur et hébergement", "Éditeur : Agence Gacolet, Nîmes (Gard) [forme juridique, adresse et numéro SIRET à compléter]. Contact : [adresse de contact à compléter]. Hébergement : Infomaniak Network SA, Genève, Suisse."],
  ["Accès et comptes", "L’accès se fait uniquement sur invitation de l’agence. Chaque compte est personnel : l’identifiant et le mot de passe ne se partagent pas. La personne est responsable de ce qui est fait depuis son compte et prévient l’agence sans attendre en cas de perte ou de doute. L’agence peut suspendre ou retirer un accès à tout moment, notamment à la fin d’une collaboration."],
  ["Accès", "Chaque compte a ses propres accès, réglés prénom par prénom par l’agence, qui déterminent les parties visibles. Toute tentative d’accéder à une partie non autorisée, de contourner une limite ou d’utiliser le compte d’une autre personne est interdite."],
  ["Règles d’utilisation", "L’application sert à un usage professionnel. Sont interdits : les contenus illicites, injurieux, discriminatoires ou portant atteinte à la vie privée ; la diffusion hors de l’agence d’informations sur les clients, les prix, les devis ou la stratégie ; l’enregistrement ou la diffusion de la voix d’une personne sans son accord ; l’envoi de fichiers malveillants ; toute action qui perturbe le fonctionnement de l’application."],
  ["Confidentialité", "Les informations consultées dans l’application (clients, contrats, tarifs, contenus en préparation, échanges internes) sont confidentielles. Cette obligation s’applique pendant la collaboration et après sa fin."],
  ["Propriété intellectuelle", "L’application, son code, son nom, son logo et sa présentation appartiennent à l’Agence Gacolet. Ils ne peuvent être copiés, reproduits ou réutilisés sans accord écrit. Les droits sur les contenus réalisés pour les clients suivent les contrats signés avec eux."],
  ["Données personnelles", "Responsable du traitement : Agence Gacolet. Données traitées : prénom, identifiant, coordonnées facultatives (courriel, téléphone), mot de passe (stocké sous forme chiffrée, jamais lisible), messages écrits et vocaux, fichiers envoyés, tâches et éléments d’organisation ; pour les clients, l’identité, l’entreprise, les coordonnées, les réponses au questionnaire et les validations de contenus. Finalités : faire fonctionner l’application, organiser le travail de l’agence et échanger avec les clients. Bases légales : l’exécution du contrat (de travail, de collaboration ou de prestation) et l’intérêt légitime de l’agence à organiser son activité. Destinataires : les personnes de l’agence selon les accès ouverts à leur prénom, et l’hébergeur. Les données ne sont ni vendues ni utilisées à des fins publicitaires. Durée de conservation : le temps de l’accès, puis suppression dans les [3 mois, à valider] suivant la fin de la collaboration, sauf obligation légale de conservation."],
  ["Sécurité", "Connexion chiffrée, mots de passe chiffrés, accès limités par rôle, sauvegardes assurées par l’hébergeur. Aucune mesure n’offre une sécurité absolue : chacun contribue en gardant son mot de passe secret et en se déconnectant sur un appareil partagé."],
  ["Vos droits", "Chaque personne peut demander l’accès à ses données, leur rectification, leur effacement, la limitation ou l’opposition au traitement et leur portabilité, en écrivant à l’agence [adresse de contact à compléter]. En cas de désaccord, une réclamation peut être déposée auprès de la CNIL (cnil.fr)."],
  ["Stockage sur l’appareil", "L’application garde sur l’appareil la session de connexion et quelques préférences (filtres, messages lus, notifications). Elle n’utilise ni cookie publicitaire ni outil de mesure d’audience."],
  ["Disponibilité", "L’agence fait le nécessaire pour que l’application fonctionne, sans garantir une disponibilité continue. Des interruptions peuvent avoir lieu pour maintenance ou en cas d’incident chez l’hébergeur."],
  ["Évolution des conditions", "L’agence peut faire évoluer ces conditions. La version en vigueur est toujours consultable dans Paramètres."],
  ["Droit applicable", "Ces conditions sont soumises au droit français. En cas de litige, une solution amiable est recherchée en priorité ; à défaut, les tribunaux compétents sont ceux du ressort de Nîmes [à valider]."]
];
function pmCgu(w){
  const c = pmCard("Conditions générales d’utilisation et protection des données", "Version 1, octobre 2026.");
  if (S.role === "owner") c.appendChild(el("p","pv-note","Visible de " + fullNames() + " seulement : les mentions entre crochets sont à compléter, et le texte est à faire relire par un professionnel du droit avant de le présenter aux clients."));
  const box = el("div","pm-legal");
  CGU.forEach(([t, x], i) => { box.appendChild(el("h3",null,(i + 1) + ". " + t)); box.appendChild(el("p",null,x)); });
  c.appendChild(box); w.appendChild(c);
}

/* ---------- Démarrage ---------- */
const meSel = $("#me");
function askWho(){
  openModal(m => { const t = el("h3",null,"Qui es-tu ?"); t.id = "mtitle"; m.appendChild(t); m.appendChild(el("p","muted","Le gestionnaire s’ouvre sur tes tâches et tes dates. Tu peux changer en haut à droite."));
    const c = el("div","actions"); c.style.justifyContent = "flex-start"; PEOPLE.forEach(p => c.appendChild(btn(p,"solid", () => { setMe(p); closeModal(); }))); m.appendChild(c); });
}
function setMe(p){ S.me = p; store.set("gacolet-moi", p); meSel.value = p; S.ui.tWho = ""; render(); }
meSel.onchange = () => setMe(meSel.value);
fromHash();
if (S.me) meSel.value = S.me;
render();
(async function connect(){
  if (!window.claude || !window.claude.use){ S.failed = "Connexion au serveur impossible. Recharge la page."; render(); return; }
  let db = null, user = null;
  try { [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]); } catch(e){}
  if (!db){ S.failed = "Connexion au serveur impossible. Recharge la page."; render(); return; }
  S.db = db;
  window.claude.use("assets").then(a => { S.assets = a || null; }).catch(() => {});
  try { applyMe(await GC.api("GET","/api/g-me")); } catch(e){}
  loadCgroups(); setInterval(loadCgroups, 5 * 60000);
  if (!S.me){ if (S.isOwner){ S.me = "Gabriel"; meSel.value = "Gabriel"; } else askWho(); }
  if (S.d.messages) notifyInit();
  COLLS.forEach(c => {
    db.collection(c).onSnapshot(snap => {
      S.brut[c] = snap.docs.filter(d => d.exists).map(d => Object.assign({id: d.id}, d.data()));
      if (MASQUE[c]) S.brut[c] = S.brut[c].filter(MASQUE[c]);
      /* Client archivé : ses rushs, feuilles, fiches, tâches, rendez-vous… partent avec lui ; tout revient s'il est réactivé (Matis, 05/12/2026) */
      if (c === "clients") PAR_CLIENT.forEach(k => { if (S.brut[k]) S.d[k] = sansArchives(S.brut[k]); });
      S.d[c] = PAR_CLIENT.includes(c) ? sansArchives(S.brut[c]) : S.brut[c];
      if (c === "messages") notifyNew();
      S.got[c] = true; if (!S.ready && COLLS.every(x => S.got[x])) S.ready = true;
      renderSoon();
    }, err => { /* coupure passagère : le bandeau « Hors connexion » s'affiche et la synchro reprend seule */ });
  });
  setTimeout(() => { if (!S.ready){ S.ready = true; renderSoon(); } }, 8000);

})();
/* Agenda : raccourcis clavier comme Google Agenda (J jour, S ou W semaine, M mois, L liste, T aujourd'hui, flèches ou N/P et J/K pour avancer et reculer, C créer) */
/* Retour de l'écran natif de conversation (appli iPhone) : la liste se met à jour (lus, derniers messages) */
/* Appli iPhone : la barre d'onglets native s'efface quand un menu ou une fenêtre de la page est ouvert (menu Plus, fiches, formulaires) */
{ let lastL = null; const chk = () => { const C = window.Capacitor; if (!(C && C.isNativePlatform && C.isNativePlatform() && C.nativePromise)) return;
    const n = BK_STACK.length > 0 || !!document.querySelector(".dr-wrap:not(.closing)"); if (n !== lastL){ lastL = n; try { C.nativePromise("GacoletChat", "tabsHidden", { hidden: n }).catch(() => {}); } catch(e){} } };
  window.GCX_layers = () => Promise.resolve().then(chk); setInterval(chk, 400); }
window.GCX_tab = k => { try { if (k === "plus") openMore(); else go(k); } catch(e){} };
window.GCX_native = (what, ch) => { try { if (ch) S.ui[seenKey(ch)] = lastSeenAt(ch); remember(); GC.sync && GC.sync(); render(); } catch(e){} };
/* Accès pour les rubriques chargées à part (refs.js, 29/11/2026) */
window.GCX = { VIEWS, NAV_GROUPS, ICONS, SHORT, RENDER, el, head, btn, segm, fmtD, toast, writable, skeleton, renderSoon, render, fromHash, get S(){ return S; } };
const AG_KEYS = {};
document.addEventListener("keydown", e => {
  if (S.view !== "agenda" || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("#overlay.open")) return;
  const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
  const k = e.key.toLowerCase(), view = x => { S.ui.agView = x; remember(); render(); };
  if (k === "d") view("day"); else if (k === "w" || k === "s") view("week"); else if (k === "m") view("month"); else if (k === "l" || k === "a") view("list");
  else if (k === "t") AG_KEYS.today && AG_KEYS.today();
  else if (k === "n" || k === "j" || e.key === "ArrowRight") AG_KEYS.step && AG_KEYS.step(1);
  else if (k === "p" || k === "k" || e.key === "ArrowLeft") AG_KEYS.step && AG_KEYS.step(-1);
  else if (k === "c") newOnDay(S.ui.agSel);
  else return; e.preventDefault();
});
/* Abonnement à l'agenda de l'appli dans Google Agenda (ou Calendrier d'Apple) : adresse personnelle et secrète */
async function agIcsBox(){
  let url = ""; try { url = (await GC.api("GET","/api/g-ics-url")).url; } catch(e){ toast(e.message); return; }
  openModal(m => { const h = el("h3", null, "Voir l’agenda dans Google Agenda"); h.id = "mtitle"; m.appendChild(h);
    m.appendChild(el("p","muted","Les événements de l’appli apparaissent dans ton Google Agenda (ordinateur et téléphone), avec ses rappels. Google relit l’adresse plusieurs fois par jour : un changement peut mettre quelques heures à y arriver. On modifie toujours dans l’appli."));
    const i = el("input"); i.type = "text"; i.readOnly = true; i.value = url; i.style.width = "100%"; i.onclick = () => i.select(); m.appendChild(i);
    const ol = el("ol","muted"); ["Copie l’adresse ci-dessus.", "Google Agenda sur ordinateur : à gauche, « Autres agendas » > « + » > « À partir de l’URL ».", "Colle l’adresse, puis « Ajouter l’agenda »."].forEach(x => ol.appendChild(el("li", null, x))); m.appendChild(ol);
    m.appendChild(el("p","note","Adresse personnelle : ne la partage pas (elle donne à lire l’agenda de l’agence)."));
    const a = el("div","actions"); a.append(btn("Fermer","", closeModal), btn("Copier l’adresse","lemon", async () => { try { await navigator.clipboard.writeText(url); toast("Adresse copiée."); } catch(x){ i.select(); document.execCommand("copy"); toast("Adresse copiée."); } })); m.appendChild(a); });
}
})();
// Téléphone : clavier ouvert dans la messagerie, la conversation se cale sur la zone visible au-dessus du clavier (en-tête gardé, pas de vide)
(function(){ const vv = window.visualViewport; if (!vv) return; let raf = 0;
  const fit = () => { raf = 0; const b = document.body, mob = matchMedia("(max-width:900px)").matches;
    const kb = mob && b.classList.contains("chat-full") && window.innerHeight - vv.height > 120 && document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName);
    if (kb){ b.style.setProperty("--kbh", vv.height + "px"); b.style.setProperty("--kbt", vv.offsetTop + "px"); }
    if (kb !== b.classList.contains("kb")){ b.classList.toggle("kb", kb); if (!kb) window.scrollTo(0, 0); const ms = document.querySelector(".wa-msgs"); if (ms) ms.scrollTop = ms.scrollHeight; } };
  const ask = () => { if (!raf) raf = requestAnimationFrame(fit); };
  vv.addEventListener("resize", ask); vv.addEventListener("scroll", ask); document.addEventListener("focusin", () => setTimeout(ask, 50)); document.addEventListener("focusout", () => { setTimeout(ask, 50); setTimeout(ask, 400); });
})();

