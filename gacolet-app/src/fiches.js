// Une seule fiche par contenu (plan validé par Matis le 01/12/2026).
// La fiche = un document de la collection « idees » qui change d'état, de l'idée à la publication :
//   Idée → À tourner → Rush disponible → Datée → En montage → À valider → Validée → Chez le client → Programmée → Publiée, et À corriger
//   (chaîne des contenus validée par Gabriel le 20/12/2026 : À valider, Validée, À corriger ajoutés ; « En validation » devient « Chez le client »)
// Champs ajoutés aux idées : statut, date (envisagée, ou confirmée si dateFixe), format, rushId.
// Un rush garde ses champs et pointe vers sa fiche (ideeId). Une tâche de montage aussi (ideeId, en plus de rushId).
// Les passages d'état se font ici, côté serveur, pour que le site et l'appli Apple suivent les mêmes règles.
// Ordre d'affichage (À corriger à la fin) ; l'avancement (rank) place À corriger juste avant À valider : une fiche à corriger
// revient à l'étape du visuel et de la légende, elle n'est pas plus avancée que « Publiée ».
const STATUTS = ["Idée", "À tourner", "Rush disponible", "Datée", "En montage", "À valider", "Validée", "Chez le client", "Programmée", "Publiée", "À corriger"];
const AVANCEMENT = ["Idée", "À tourner", "Rush disponible", "Datée", "En montage", "À corriger", "À valider", "Validée", "Chez le client", "Programmée", "Publiée"];
const rank = s => Math.max(0, AVANCEMENT.indexOf(s === "En validation" ? "Chez le client" : (s || "Idée")));
const isoDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
// Titre d'une tâche sans le verbe (« Monter le réel X » → « Réel X »)
const sansVerbe = t => { const x = String(t || "").trim().replace(/^(monter|faire|pr[ée]parer|cr[ée]er|r[ée]aliser|tourner|[ée]crire|r[ée]diger|exporter|finir|terminer|finaliser)\s+(le |la |les |l[’']|un |une |des |du )?/i, "").replace(/^[«"]\s*|\s*[»"]$/g, "");
  return x.charAt(0).toUpperCase() + x.slice(1); };

module.exports = function fiches({ app, auth, wrap, db, current, put, stamp, bump, cle }) {
  const docsOf = async (col, withDeleted) => (await db.all("SELECT id, data, deleted FROM docs WHERE col = ?" + (withDeleted ? "" : " AND deleted = 0"), [col]))
    .map(r => { try { return Object.assign(JSON.parse(r.data || "{}"), { id: r.id, _del: !!Number(r.deleted) }); } catch (e) { return null; } }).filter(Boolean);
  const clean = d => { const x = Object.assign({}, d); delete x.id; delete x._del; return x; };
  const save = (col, id, d) => put(col, id, clean(d));

  // Statut d'une fiche d'après l'état de son rush
  function depuisRush(st, f) {
    if (st === "Posté") return "Publiée";
    if (st === "Monté") return f.statut === "Programmée" ? "Programmée" : "Chez le client";
    if (st === "En montage") return "En montage";
    return f.dateFixe && isoDay(f.date) ? "Datée" : "Rush disponible";
  }
  const formatDuRush = r => r.silent ? "Réel sans paroles" : "Réel";
  function nouvelleFiche(base, by) {
    const t = stamp();
    return Object.assign({ internal: true, by: by || "", kind: "Fiche", at: t, seen: by ? [by] : [], files: [], text: "", title: "", statut: "Idée", date: "", dateFixe: false, format: "", rushId: "",
      createdAt: t, createdBy: by || "", updatedAt: t, updatedBy: by || "" }, base);
  }

  // ---------- Rush enregistré : la fiche liée suit (créée si le rush n'en a pas : plan bonus, rush saisi à la main) ----------
  async function apresRush(id, before, r, by) {
    if (!r) return;   // rush supprimé : la fiche reste
    let f = r.ideeId ? await current("idees", r.ideeId) : null, fid = r.ideeId;
    if (!f) {
      fid = "f-r-" + id; f = await current("idees", fid);
      if (!f) { f = nouvelleFiche({ client: r.client || "", title: r.content || "", text: r.note || "", format: formatDuRush(r), rushId: id, statut: "Rush disponible" }, by);
        f.statut = depuisRush(r.status, f); if (r.status === "Posté" && isoDay(r.postedAt)) { f.date = r.postedAt; f.dateFixe = true; }
        await put("idees", fid, f); }
      await put("rushes", id, Object.assign(clean(r), { ideeId: fid }));
      return;
    }
    const b = {};
    if (f.rushId !== id) b.rushId = id;
    if (!before || before.status !== r.status || b.rushId) { const s = depuisRush(r.status, f); if (s !== f.statut) b.statut = s; }
    if (r.status === "Posté" && isoDay(r.postedAt) && !f.dateFixe) { b.date = r.postedAt; b.dateFixe = true; }
    if (Object.keys(b).length) await put("idees", fid, Object.assign(clean(f), b, { updatedAt: stamp(), updatedBy: by || "" }));
  }

  // ---------- Tâche enregistrée : « À poster le » fixe la date sur la fiche (Datée), tâche de montage = En montage ----------
  // Remplace l'ancien événement « post-<tâche> » de l'agenda (syncPost) : plus aucun événement n'est créé.
  async function apresTache(id, before, t, by) {
    const src = t || before; if (!src) return;
    let fid = src.ideeId || "";
    if (!fid && src.rushId) { let r = await current("rushes", src.rushId); if (r && !r.ideeId) { await apresRush(src.rushId, r, r, by); r = await current("rushes", src.rushId); } if (r) fid = r.ideeId || ""; }
    let f = fid ? await current("idees", fid) : null;
    if (!t) {   // tâche supprimée : la date qu'elle avait posée est retirée de la fiche
      if (f && f.dateFrom === "task:" + id) await put("idees", fid, Object.assign(clean(f), { date: "", dateFixe: false, dateFrom: "", statut: f.statut === "Datée" ? (f.rushId ? "Rush disponible" : "Idée") : f.statut, updatedAt: stamp(), updatedBy: by || "" }));
      return;
    }
    if (!f && isoDay(t.postDate) && String(t.client || "").trim()) {
      fid = "f-t-" + id; f = await current("idees", fid);
      if (!f) { f = nouvelleFiche({ client: String(t.client).trim(), title: sansVerbe(t.title) || "Publication à préciser", text: t.note || "", statut: "Datée", date: t.postDate, dateFixe: true, dateFrom: "task:" + id, format: /carr?ou?sel/i.test(t.title) ? "Carrousel" : /r[ée]el|edit/i.test(t.title) ? "Réel" : "" }, by); await put("idees", fid, f); }
    }
    if (!f) return;
    if (t.ideeId !== fid) await put("tasks", id, Object.assign(clean(t), { ideeId: fid }));
    const b = {};
    if (t.rushId && !t.done && (!before || !before.rushId) && rank(f.statut) < rank("En montage")) b.statut = "En montage";
    if (isoDay(t.postDate) && (t.postDate !== f.date || !f.dateFixe)) { b.date = t.postDate; b.dateFixe = true; b.dateFrom = "task:" + id; if (rank(b.statut || f.statut) < rank("Datée")) b.statut = "Datée"; }
    else if (!isoDay(t.postDate) && before && isoDay(before.postDate) && f.dateFrom === "task:" + id) { b.date = ""; b.dateFixe = false; b.dateFrom = ""; if (f.statut === "Datée") b.statut = f.rushId ? "Rush disponible" : "Idée"; }
    if (Object.keys(b).length) await put("idees", fid, Object.assign(clean(f), b, { updatedAt: stamp(), updatedBy: by || "" }));
  }

  // ---------- Fiche déplacée dans le calendrier : les tâches liées reprennent la date « À poster le » ----------
  async function apresFiche(id, before, f, by) {
    if (!f || !before || !f.dateFixe || !isoDay(f.date) || f.date === before.date) return;
    for (const t of await docsOf("tasks")) {
      if (t.done || !isoDay(t.postDate) || t.postDate === f.date) continue;
      if (t.ideeId === id || (f.rushId && t.rushId === f.rushId)) await save("tasks", t.id, Object.assign(t, { postDate: f.date, updatedAt: stamp(), updatedBy: by || "" }));
    }
  }

  async function apres(col, id, before, after, by) {
    try {
      if (col === "rushes") await apresRush(id, before, after, by);
      else if (col === "tasks") await apresTache(id, before, after, by);
      else if (col === "idees") await apresFiche(id, before, after, by);
    } catch (e) { console.error("fiches", col, id, e); }
  }

  // ---------- Dépôt : la fiche choisie passe Chez le client (validation client) ou Programmée ; le rush lié passe Monté ----------
  async function deposee(fid, { mode, date, client, name, mcId, by }) {
    if (mode === "draft") return fid || "";
    let f = fid ? await current("idees", fid) : null;
    if (!f) { fid = "f-d-" + String(mcId || Date.now().toString(36)).replace(/\W/g, "").slice(0, 40);
      f = nouvelleFiche({ client: client || "", title: String(name || "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "Publication", statut: "Idée" }, by); }
    const b = { statut: mode === "publish" ? "Programmée" : "Chez le client", mcId: String(mcId || f.mcId || "") };
    if (rank(f.statut) > rank(b.statut)) delete b.statut;
    if (isoDay(date)) { b.date = date; b.dateFixe = true; b.dateFrom = "depot"; }
    await put("idees", fid, Object.assign(clean(f), b, { updatedAt: stamp(), updatedBy: by || "" }));
    if (f.rushId) { const r = await current("rushes", f.rushId); if (r && ["À monter", "En montage"].includes(r.status)) await put("rushes", f.rushId, Object.assign(clean(r), { status: "Monté", ideeId: fid, updatedAt: stamp(), updatedBy: by || "" })); }
    return fid;
  }
  // Metricool : programmée (validée par le client) puis publiée
  async function metricool(fid, etat, date) {
    const f = fid ? await current("idees", fid) : null; if (!f) return;
    const s = etat === "publiee" ? "Publiée" : "Programmée"; if (rank(f.statut) >= rank(s)) return;
    await put("idees", fid, Object.assign(clean(f), { statut: s }, isoDay(date) ? { date, dateFixe: true } : {}, { updatedAt: stamp(), updatedBy: "Metricool" }));
    if (s === "Publiée" && f.rushId) { const r = await current("rushes", f.rushId); if (r && r.status !== "Posté") await put("rushes", f.rushId, Object.assign(clean(r), { status: "Posté", postedAt: isoDay(date) ? date : stamp().slice(0, 10), updatedAt: stamp(), updatedBy: "Metricool" })); }
  }

  // ---------- Reprise des données existantes (une fois, lancée par Matis) ----------
  // Rien n'est supprimé ni fusionné : chaque rush, idée d'agenda et publication de la com de l'agence devient une fiche ;
  // les originaux (événements Éditorial, « post-* », posts) restent en base, masqués (champ ficheId).
  async function plan() {
    const [rushes, idees, tasks, events, posts, shoots] = await Promise.all(["rushes", "idees", "tasks", "events", "posts", "shoots"].map(c => docsOf(c)));
    const out = { fiches: [], rushes: [], tasks: [], events: [], posts: [], idees: [], alertes: [] };
    const fiche = new Map(idees.map(i => [i.id, i])), neuves = new Map();
    const T = stamp(), by = "Reprise";
    const ajoute = (id, d) => { neuves.set(id, d); out.fiches.push(Object.assign({ id }, d)); };
    // Élément de feuille de tournage repris d'une idée : le rush « sh-<feuille>-<élément> » rejoint cette idée (pas de 2e fiche)
    const deFeuille = new Map(); shoots.forEach(s => (s.videos || []).concat(s.photos || []).forEach(v => { if (v.fromIdea) deFeuille.set("sh-" + s.id + "-" + v.id, v.fromIdea); }));
    // Dates « À poster le » par rush (plusieurs tâches = la plus récente, et une alerte)
    const datesRush = new Map();
    tasks.filter(t => t.rushId && isoDay(t.postDate)).sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt))).forEach(t => { const l = datesRush.get(t.rushId) || []; l.push(t); datesRush.set(t.rushId, l); });
    // 1. Rushs
    for (const r of rushes) {
      if (r.ideeId && fiche.has(r.ideeId)) continue;
      const ts = datesRush.get(r.id) || [], last = ts[ts.length - 1];
      const dts = [...new Set(ts.map(t => t.postDate))]; if (dts.length > 1) out.alertes.push(r.client + " : « " + r.content + " » a " + dts.length + " dates de publication dans ses tâches (" + dts.join(", ") + ") ; la plus récente est gardée.");
      let date = last ? last.postDate : "", dateFixe = !!last;
      if (r.status === "Posté" && isoDay(r.postedAt)) { date = r.postedAt; dateFixe = true; }
      const lie = deFeuille.get(r.id); const src = lie && fiche.get(lie);
      const st = depuisRush(r.status, { dateFixe, date });
      if (src && !neuves.has(src.id)) {
        const d = Object.assign(clean(src), { statut: st, rushId: r.id, format: src.format || formatDuRush(r), date: date || src.date || "", dateFixe, dateFrom: last ? "task:" + last.id : r.status === "Posté" ? "rush" : "", updatedAt: T, updatedBy: by });
        neuves.set(src.id, d); out.idees.push(Object.assign({ id: src.id }, d)); out.rushes.push({ id: r.id, ideeId: src.id }); ts.forEach(t => out.tasks.push({ id: t.id, ideeId: src.id })); continue;
      }
      const fid = "f-r-" + r.id;
      ajoute(fid, nouvelleFiche({ client: r.client || "", title: r.content || "", text: r.note || "", format: formatDuRush(r), rushId: r.id, statut: st, date, dateFixe, dateFrom: last ? "task:" + last.id : r.status === "Posté" ? "rush" : "", reprise: "rush", createdAt: r.createdAt || T, createdBy: r.createdBy || by, at: r.createdAt || T, by: r.createdBy || by, seen: [] }, by));
      out.rushes.push({ id: r.id, ideeId: fid }); ts.forEach(t => out.tasks.push({ id: t.id, ideeId: fid }));
    }
    const fichesDeRush = new Map(out.rushes.map(x => [x.id, x.ideeId]));
    // 2. Tâches de montage déjà liées à un rush : la fiche du rush
    tasks.filter(t => t.rushId && !t.ideeId && fichesDeRush.has(t.rushId) && !out.tasks.some(x => x.id === t.id)).forEach(t => out.tasks.push({ id: t.id, ideeId: fichesDeRush.get(t.rushId) }));
    // 3. Tâches avec « À poster le » sans rush : une fiche Datée (c'était l'événement « post-<tâche> »)
    const ficheDeTache = new Map(out.tasks.map(x => [x.id, x.ideeId]));
    for (const t of tasks) {
      if (t.rushId || t.ideeId || !isoDay(t.postDate) || !String(t.client || "").trim()) continue;
      const fid = "f-t-" + t.id; ficheDeTache.set(t.id, fid);
      ajoute(fid, nouvelleFiche({ client: String(t.client).trim(), title: sansVerbe(t.title) || "Publication à préciser", text: t.note || "", statut: !t.done ? "Datée" : t.postDate <= T.slice(0, 10) ? "Publiée" : "Programmée", date: t.postDate, dateFixe: true, dateFrom: "task:" + t.id,
        format: /carr?ou?sel/i.test(t.title) ? "Carrousel" : /r[ée]el|edit/i.test(t.title) ? "Réel" : "", reprise: "tâche", at: t.createdAt || T, by: t.createdBy || by, seen: [] }, by));
      out.tasks.push({ id: t.id, ideeId: fid });
    }
    // 4. Événements Éditorial : « post-<tâche> » masqués (la date est déjà sur la fiche) ; saisis à la main → une fiche chacun
    for (const e of events) {
      if (e.type !== "Éditorial" || e.ficheId) continue;
      if (String(e.id).startsWith("post-")) { out.events.push({ id: e.id, ficheId: ficheDeTache.get(e.fromTask || String(e.id).slice(5)) || "masqué" }); continue; }
      if (e.status === "Annulé") continue;
      const fid = "f-e-" + e.id, fait = e.status === "Fait";
      ajoute(fid, nouvelleFiche({ client: e.client || "", title: e.title || "Publication", text: e.note || "", statut: fait ? "Publiée" : "Idée", date: isoDay(e.date) ? e.date : "", dateFixe: fait, dateFrom: "agenda",
        format: /carr?ou?sel/i.test(e.title + " " + e.note) ? "Carrousel" : /story/i.test(e.title) ? "Story" : /r[ée]el|vid[ée]o/i.test(e.title + " " + e.note) ? "Réel" : "", eventId: e.id, files: e.files || [],
        reprise: "agenda", at: e.createdAt || T, by: e.createdBy || by, seen: [] }, by));
      out.events.push({ id: e.id, ficheId: fid });
    }
    // 5. Com de l'agence (posts) → fiches du client « Agence Gacolet »
    const FAIT = ["Publié"], PROG = ["Programmé"], VAL = ["Monté", "Relu"];
    for (const p of posts) {
      if (p.ficheId) continue;
      const fid = "f-p-" + p.id, st = FAIT.includes(p.status) ? "Publiée" : PROG.includes(p.status) ? "Programmée" : VAL.includes(p.status) ? "Chez le client" : "Idée";
      ajoute(fid, nouvelleFiche({ client: "Agence Gacolet", title: [p.type || "Publication", p.client].filter(Boolean).join(" : "), text: [p.format, p.carton, p.notes].filter(Boolean).join("\n"), statut: st, date: isoDay(p.date) ? p.date : "",
        dateFixe: st !== "Idée", dateFrom: "com agence", format: p.type || "", postId: p.id, misEnAvant: p.client || "", reprise: "com agence", at: p.updatedAt || T, by: "Clara", seen: [] }, by));
      out.posts.push({ id: p.id, ficheId: fid });
    }
    // 6. Idées existantes sans statut : Idée, ou À tourner si elles sont dans une feuille de tournage
    for (const i of idees) {
      if (i.statut || neuves.has(i.id)) continue;
      const d = Object.assign(clean(i), { statut: i.shoot && !i.koShoot ? "À tourner" : "Idée", date: i.date || "", dateFixe: false, format: i.format || (i.tgKind === "muet" ? "Réel sans paroles" : i.tgKind === "photo" ? "Photo" : ""), rushId: i.rushId || "" });
      out.idees.push(Object.assign({ id: i.id }, d));
    }
    return out;
  }
  const onlyMatis = (req, res, next) => req.user && req.user.role === "owner" && req.user.name === "Matis" ? next() : res.status(403).json({ error: "Réservé à Matis." });
  const resume = p => ({ fichesCreees: p.fiches.length, ideesMisesAJour: p.idees.length, rushsRelies: p.rushes.length, tachesReliees: p.tasks.length, evenementsMasques: p.events.length, postsMasques: p.posts.length,
    parOrigine: p.fiches.reduce((o, f) => (o[f.reprise] = (o[f.reprise] || 0) + 1, o), {}), parStatut: p.fiches.concat(p.idees).reduce((o, f) => (o[f.statut] = (o[f.statut] || 0) + 1, o), {}), alertes: p.alertes });
  // GET : ce que ferait la reprise, sans rien écrire
  app.get("/api/g-fiches/reprise", auth, onlyMatis, wrap(async (req, res) => { const p = await plan(); res.json({ resume: resume(p), plan: req.query.detail ? p : undefined }); }));
  // POST : copie complète de la table docs (docs_avant_fiches_<date>) puis reprise. Relançable : ce qui est déjà repris est sauté.
  app.post("/api/g-fiches/reprise", auth, onlyMatis, wrap(async (req, res) => {
    if ((req.body || {}).confirme !== "oui") return res.status(400).json({ error: "Ajoute { confirme: \"oui\" } pour lancer la reprise." });
    const copie = "docs_avant_fiches_" + stamp().replace(/\D/g, "").slice(0, 12);
    await db.run("CREATE TABLE " + copie + " AS SELECT * FROM docs");
    const n0 = (await db.one("SELECT COUNT(*) AS n FROM docs")).n, n1 = (await db.one("SELECT COUNT(*) AS n FROM " + copie)).n;
    if (Number(n0) !== Number(n1)) return res.status(500).json({ error: "Copie de sécurité incomplète : reprise annulée.", copie });
    const p = await plan(), T = stamp();
    for (const f of p.fiches) await put("idees", f.id, clean(f));
    for (const f of p.idees) await put("idees", f.id, clean(f));
    const lie = async (col, list, champ) => { for (const x of list) { const d = await current(col, x.id); if (d && !d[champ]) await put(col, x.id, Object.assign(d, { [champ]: x[champ], updatedAt: T, updatedBy: "Reprise" })); } };
    await lie("rushes", p.rushes, "ideeId"); await lie("tasks", p.tasks, "ideeId"); await lie("events", p.events, "ficheId"); await lie("posts", p.posts, "ficheId");
    await put("meta", "reprise-fiches", { at: T, copie, resume: resume(p) });
    bump(); res.json({ ok: true, copie, resume: resume(p) });
  }));

  // ---------- Doublons : Matis choisit la fiche gardée et clique « Fusionner » ----------
  // La fiche fondue n'est pas supprimée : elle est masquée (fusionneDans) et tout ce qui pointait vers elle pointe vers la fiche gardée.
  app.post("/api/g-fiches/fusion", auth, wrap(async (req, res) => {
    if (!req.user || req.user.role !== "owner") return res.status(403).json({ error: "Réservé aux personnes qui ont l’accès complet." });
    const { garder, fondre } = req.body || {};
    if (!garder || !fondre || garder === fondre) return res.status(400).json({ error: "Demande invalide." });
    const a = await current("idees", String(garder)), b = await current("idees", String(fondre));
    if (!a || !b) return res.status(404).json({ error: "Fiche introuvable." });
    if (a.fusionneDans || b.fusionneDans) return res.status(409).json({ error: "Une des deux fiches a déjà été fusionnée." });
    if (norm(a.client) !== norm(b.client)) return res.status(400).json({ error: "Les deux fiches ne sont pas du même client." });
    if (a.rushId && b.rushId && a.rushId !== b.rushId) return res.status(409).json({ error: "Les deux fiches ont chacune un rush : ce sont deux contenus différents." });
    const T = stamp(), by = req.user.name, m = Object.assign({}, a);
    ["rushId", "format", "text", "title", "mcId", "eventId", "postId"].forEach(k => { if (!m[k] && b[k]) m[k] = b[k]; });
    if (b.text && a.text && !a.text.includes(b.text)) m.text = a.text + "\n" + b.text;
    if (rank(b.statut) > rank(a.statut)) m.statut = b.statut;
    if ((b.dateFixe && !a.dateFixe) || (!isoDay(a.date) && isoDay(b.date))) { m.date = b.date; m.dateFixe = !!b.dateFixe; m.dateFrom = b.dateFrom || ""; }
    m.files = (a.files || []).concat((b.files || []).filter(x => !(a.files || []).some(y => y.url === x.url)));
    m.fusions = (a.fusions || []).concat(String(fondre)); m.updatedAt = T; m.updatedBy = by;
    await put("idees", String(garder), m);
    await put("idees", String(fondre), Object.assign({}, b, { fusionneDans: String(garder), updatedAt: T, updatedBy: by }));
    for (const [col, champ] of [["rushes", "ideeId"], ["tasks", "ideeId"], ["events", "ficheId"], ["posts", "ficheId"]])
      for (const d of await docsOf(col)) if (d[champ] === fondre) await save(col, d.id, Object.assign(d, { [champ]: String(garder), updatedAt: T, updatedBy: by }));
    bump(); res.json({ ok: true });
  }));

  // ---------- Statuts du 20/12/2026 : « En validation » devient « Chez le client » (demande de Gabriel) ----------
  // GET : nombre de fiches par statut. POST { confirme: "oui" } : copie des fiches (docs_avant_statuts_<date>), puis seul le champ statut change.
  // Accès : Matis connecté, ou la clé de mise en ligne (X-Deploy-Key) du Mac de Matis.
  const matisOuCle = (req, res, next) => (cle && cle(req)) ? next() : auth(req, res, () => onlyMatis(req, res, next));
  const parStatut = async () => { const o = { actives: {}, supprimees: {} };
    for (const r of await db.all("SELECT data, deleted FROM docs WHERE col = 'idees'")) { let d; try { d = JSON.parse(r.data || "{}"); } catch (e) { continue; }
      const k = Number(r.deleted) ? "supprimees" : "actives", st = d.statut || "(sans statut)"; o[k][st] = (o[k][st] || 0) + 1; }
    return o; };
  app.get("/api/g-fiches/statuts", matisOuCle, wrap(async (req, res) => res.json({ ordre: STATUTS, ...(await parStatut()) })));
  app.post("/api/g-fiches/statuts", matisOuCle, wrap(async (req, res) => {
    if ((req.body || {}).confirme !== "oui") return res.status(400).json({ error: "Ajoute { confirme: \"oui\" } pour renommer." });
    const avant = await parStatut(), copie = "docs_avant_statuts_" + stamp().replace(/\D/g, "").slice(0, 14);
    await db.run("CREATE TABLE " + copie + " AS SELECT * FROM docs WHERE col = 'idees'");
    const n0 = (await db.one("SELECT COUNT(*) AS n FROM docs WHERE col = 'idees'")).n, n1 = (await db.one("SELECT COUNT(*) AS n FROM " + copie)).n;
    if (Number(n0) !== Number(n1)) return res.status(500).json({ error: "Copie de sécurité incomplète : rien n'est changé.", copie });
    const T = stamp(); let n = 0;
    for (const r of await db.all("SELECT id, data FROM docs WHERE col = 'idees'")) { let d; try { d = JSON.parse(r.data || "{}"); } catch (e) { continue; }
      if (d.statut !== "En validation") continue;
      d.statut = "Chez le client";   // rien d'autre ne change ; une fiche supprimée le reste
      await db.run("UPDATE docs SET data = ?, updated_at = ? WHERE col = 'idees' AND id = ?", [JSON.stringify(d), T, r.id]); n++; }
    await put("meta", "statuts-fiches-20261220", { at: T, copie, renommees: n });
    bump(); res.json({ ok: true, copie, renommees: n, avant, apres: await parStatut() });
  }));

  return { STATUTS, apres, deposee, metricool, plan };
};
