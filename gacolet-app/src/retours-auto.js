// Corrections automatiques des retours clients (Matis, 06/12/2026).
// Un client demande une modification dans son espace → le retour part dans une file. Claude Code, sur le Mac de l'agence
// (outils-mac/descriptions/worker.js), le lit avec la publication Metricool, la fiche et la stratégie du client, puis :
//  - légende à changer : il réécrit la description ;
//  - visuel à changer : il passe par Canva (connecteur Canva de Claude) et renvoie la nouvelle image ;
//  - vidéo à changer : il prépare la liste des corrections ; « Appliquer dans Premiere » (bouton de l'équipe) lance la correction
//    dans Premiere et l'export sur le Mac, jamais tout seul (on ne touche pas à Premiere pendant que Matis monte).
// Rien ne repart chez le client sans l'accord de l'équipe : « Approuver et renvoyer » met à jour la publication dans Metricool
// (nouvelle légende, nouveau média) et la remet dans « À valider » de l'espace client.
const crypto = require("crypto");
const fs = require("fs"), path = require("path");

const ETATS_FILE = ["attente", "premiere-attente", "canva-attente"];
const EN_COURS = { attente: "analyse", "premiere-attente": "premiere", "canva-attente": "canva" };
const RETOUR_FILE = { analyse: "attente", premiere: "premiere-attente", canva: "canva-attente" };

module.exports = function retoursAuto({ app, auth, wrap, db, current, put, upDir, effViews, macAuth }) {
  const ctx = () => app.locals.prodCtx || {};
  const idOk = id => /^d\d{1,12}$/.test(String(id));
  const peut = async u => !!u && (u.role === "owner" || (await effViews(u)).includes("retours"));
  const base = req => (req.get("x-forwarded-proto") || req.protocol) + "://" + req.get("host");
  const iso = () => new Date().toISOString();
  const day = d => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

  async function blogDe(clientId) { const c = await db.one("SELECT metricool_blog_id FROM clients WHERE id = ?", [clientId]); return c && c.metricool_blog_id ? String(c.metricool_blog_id) : ""; }

  // Publication Metricool brute (tous les champs, pour la renvoyer telle quelle avec la correction) autour de sa date
  async function postBrut(blog, mcId, jour) {
    const id = String(mcId).replace(/^mc/, ""), d0 = new Date((/^\d{4}-\d{2}-\d{2}/.test(jour || "") ? jour.slice(0, 10) : day(new Date())) + "T12:00:00"), d1 = new Date(d0);
    d0.setDate(d0.getDate() - 3); d1.setDate(d1.getDate() + 3);
    const j = await ctx().mc("GET", "/v2/scheduler/posts", { blogId: blog, start: day(d0) + "T00:00:00", end: day(d1) + "T23:59:59", timezone: "Europe/Paris" });
    const arr = Array.isArray(j) ? j : Array.isArray(j && j.data) ? j.data : [];
    return { post: arr.find(x => String(x.id) === id) || null, tous: arr };
  }
  const typeDe = p => { const ig = p.instagramData || {}, fb = p.facebookData || {}; return ig.type === "STORY" || fb.type === "STORY" ? "story" : ig.type === "REEL" || fb.type === "REEL" || ig.type === "TRIAL_REEL" ? "reel" : (p.media || []).length > 1 ? "carrousel" : "post"; };

  async function maj(id, champs) { const cur = await current("retours", id); if (!cur) return null; const d = Object.assign(cur, champs); await put("retours", id, d); return d; }
  async function majAuto(id, champs) { const cur = await current("retours", id); if (!cur) return null; cur.auto = Object.assign({}, cur.auto || {}, champs); await put("retours", id, cur); return cur; }

  // ---------- File du Mac ----------
  app.get("/api/g-retours/queue", macAuth, wrap(async (req, res) => {
    const rows = await db.all("SELECT id, data FROM docs WHERE col = 'retours' AND deleted = 0");
    const list = [];
    for (const r of rows) { let d; try { d = JSON.parse(r.data || "{}"); } catch (e) { continue; } const a = d.auto || {};
      // Prise par un Mac mais restée sans réponse (20 min, 3 h pour Premiere) : de nouveau dans la file
      const bloque = Object.values(EN_COURS).includes(a.etat) && Date.now() - Date.parse(a.runAt || 0) > (a.etat === "premiere" ? 3 * 3600000 : 1200000);
      if (ETATS_FILE.includes(a.etat) || bloque) list.push(Object.assign({ id: r.id }, d, { etape: bloque ? RETOUR_FILE[a.etat] : a.etat })); }
    list.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const out = [];
    for (const d of list.slice(0, 5)) {
      const blog = await blogDe(d.clientId); let post = null;
      if (blog) { try { post = (await postBrut(blog, d.postId, d.date)).post; } catch (e) { post = null; } }
      const { fiche, strat } = await ctx().clientContext(d.client);
      out.push({ id: d.id, etape: d.etape, client: d.client, titre: d.titre || "", date: d.date || "", note: d.note || "", qui: d.qui || "", plan: (d.auto && d.auto.plan) || [], type: (d.auto && d.auto.type) || "",
        consigne: (d.auto && d.auto.consigne) || "",
        post: post ? { texte: String(post.text || ""), medias: (post.media || []).map(u => /^\/f\//.test(u) ? base(req) + u : u), type: typeDe(post), reseaux: (post.providers || []).map(x => x.network) } : null,
        fiche: { formula: fiche.formula || "", networks: fiche.networks || "", remember: fiche.remember || "", tel: fiche.tel || "", address: fiche.address || "", email: fiche.email || "", site: fiche.site || "" },
        strategie: strat || "" });
    }
    res.json({ rules: ctx().RULES || "", items: out });
  }));
  app.post("/api/g-retours/:id/claim", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id); if (!idOk(id)) return res.status(400).json({ error: "Retour inconnu." });
    const d = await current("retours", id); if (!d) return res.status(404).json({ error: "Retour introuvable." });
    const a = d.auto || {}, etape = String((req.body || {}).etape || "");
    const libre = a.etat === etape || (a.etat === EN_COURS[etape] && Date.now() - Date.parse(a.runAt || 0) > (etape === "premiere-attente" ? 3 * 3600000 : 1200000));
    if (!ETATS_FILE.includes(etape) || !libre) return res.status(409).json({ error: "Déjà prise." });
    await majAuto(id, { etat: EN_COURS[etape], runAt: iso(), erreur: "" }); res.json({ ok: true });
  }));
  // Média corrigé (image Canva, vidéo exportée de Premiere) envoyé par le Mac : rangé sur le serveur, adresse /f/… impossible à deviner
  app.put("/api/g-retours/media/:ext", macAuth, (req, res) => {
    const ext = String(req.params.ext || "").toLowerCase(); if (!upDir || !/^(png|jpg|jpeg|mp4|mov|pdf)$/.test(ext)) return res.status(400).json({ error: "Type refusé." });
    const fn = crypto.randomBytes(16).toString("hex") + "." + ext, dest = path.join(upDir, fn), tmp = dest + ".part", w = fs.createWriteStream(tmp);
    req.pipe(w); w.on("finish", () => { fs.renameSync(tmp, dest); if (global.gcFaststart) global.gcFaststart(fn); res.json({ ok: true, url: "/f/" + fn, size: fs.statSync(dest).size }); });
    w.on("error", e => res.status(500).json({ error: e.message }));
  });
  app.post("/api/g-retours/:id/resultat", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id); if (!idOk(id)) return res.status(400).json({ error: "Retour inconnu." });
    const b = req.body || {}, d = await current("retours", id); if (!d) return res.status(404).json({ error: "Retour introuvable." });
    if (b.erreur) { await majAuto(id, { etat: "erreur", erreur: String(b.erreur).slice(0, 400), finAt: iso() }); return res.json({ ok: true }); }
    const medias = (Array.isArray(b.medias) ? b.medias : []).map(String).filter(u => /^\/f\/[a-f0-9]{32}\.[a-z0-9]{1,7}$/.test(u)).slice(0, 20);
    const ch = { type: ["texte", "visuel", "video", "autre"].includes(b.type) ? b.type : (d.auto || {}).type || "autre", resume: String(b.resume || "").slice(0, 1000),
      plan: (Array.isArray(b.plan) ? b.plan : []).map(x => String(x).slice(0, 500)).slice(0, 30), finAt: iso(), erreur: "" };
    if (typeof b.texte === "string" && b.texte.trim()) ch.texte = b.texte.trim().slice(0, 2200);
    if (typeof b.avant === "string") ch.avant = b.avant.slice(0, 2200);
    if (medias.length) ch.medias = medias;
    if (Array.isArray(b.mediasAvant)) ch.mediasAvant = b.mediasAvant.map(String).slice(0, 20);
    // Proposition prête si une légende ou un média corrigé est là ; sinon : plan à appliquer (Premiere, Canva) ou à faire à la main
    // Le Mac peut garder une légende corrigée en attendant l'étape Canva ou Premiere : l'état qu'il donne prime
    const cur = d.auto || {}; if (!ch.texte && cur.texte && b.garderTexte) ch.texte = cur.texte;
    ch.etat = ["canva-attente", "premiere-attente", "manuel"].includes(b.etat) ? b.etat : ch.texte || ch.medias ? "proposée" : "manuel";
    await majAuto(id, ch); res.json({ ok: true, etat: ch.etat });
  }));

  // ---------- Boutons de l'équipe ----------
  const garde = fn => wrap(async (req, res) => {
    if (!(await peut(req.user))) return res.status(403).json({ error: "Page Retours clients non ouverte à ton compte." });
    const id = String(req.params.id); if (!idOk(id)) return res.status(400).json({ error: "Retour inconnu." });
    const d = await current("retours", id); if (!d) return res.status(404).json({ error: "Retour introuvable." });
    // Erreur Metricool ou autre : message lisible sur le bouton, pas « erreur du serveur »
    try { return await fn(req, res, id, d); } catch (e) { console.error("retours", id, e.message); return res.status(e.status && e.status < 600 ? (e.status === 502 ? 502 : 400) : 500).json({ error: e.message || "Erreur." }); }
  });
  // Relancer l'analyse (nouveau retour, erreur, proposition refusée) avec une consigne facultative de l'équipe
  app.post("/api/g-retours/:id/relancer", auth, garde(async (req, res, id) => {
    await majAuto(id, { etat: "attente", erreur: "", consigne: String((req.body || {}).consigne || "").slice(0, 1000), demandePar: req.user.name, texte: "", medias: [] }); res.json({ ok: true });
  }));
  app.post("/api/g-retours/:id/premiere", auth, garde(async (req, res, id, d) => {
    if (!((d.auto || {}).plan || []).length) return res.status(400).json({ error: "Pas encore de liste de corrections." });
    await majAuto(id, { etat: "premiere-attente", demandePar: req.user.name, erreur: "" }); res.json({ ok: true });
  }));
  app.post("/api/g-retours/:id/canva", auth, garde(async (req, res, id) => { await majAuto(id, { etat: "canva-attente", demandePar: req.user.name, erreur: "" }); res.json({ ok: true }); }));
  // « Manuel » (Matis, 06/12/2026) : l'équipe corrige elle-même ; la file s'arrête pour ce retour
  app.post("/api/g-retours/:id/manuel", auth, garde(async (req, res, id) => { await majAuto(id, { etat: "manuel", manuelPar: req.user.name, manuelAt: iso() }); res.json({ ok: true }); }));
  app.post("/api/g-retours/:id/rejeter", auth, garde(async (req, res, id) => {
    await majAuto(id, { etat: "manuel", rejetePar: req.user.name, rejeteAt: iso(), motif: String((req.body || {}).motif || "").slice(0, 500) }); res.json({ ok: true });
  }));
  // Approuver : la correction part dans Metricool (même publication, nouvelle légende et/ou nouveau média), puis retourne chez le client dans « À valider »
  const approuverRoute = garde(async (req, res, id, d) => {
    const a = d.auto || {}; if (a.etat !== "proposée") return res.status(400).json({ error: "Aucune proposition à approuver." });
    const texte = typeof (req.body || {}).texte === "string" && req.body.texte.trim() ? req.body.texte.trim().slice(0, 2200) : a.texte || "";
    const blog = await blogDe(d.clientId); if (!blog) return res.status(400).json({ error: "Pas de marque Metricool pour ce client." });
    const { post: p } = await postBrut(blog, d.postId, d.date);
    if (!p) return res.status(404).json({ error: "Publication introuvable dans Metricool (déplacée, supprimée ou déjà modifiée à la main)." });
    const corps = Object.assign({}, p);
    if (texte) corps.text = texte;
    // Renvoi en vérification Metricool tout seul (Matis, 07/12/2026) : mêmes relecteurs qu'avant, sinon le courriel de la fiche client
    const relecteurs = await relecteursDe(p, d.client);
    if (relecteurs.length) { corps.draft = false; corps.postApprovalData = verifData(relecteurs); }
    if ((a.medias || []).length) { corps.media = a.medias.map(u => base(req) + u); corps.mediaAltText = (p.mediaAltText || []).slice(0, corps.media.length); }
    const q = { blogId: blog };
    await ctx().mc("PUT", "/v2/scheduler/posts/" + String(p.id), q, corps);
    // Metricool change l'identifiant à chaque modification (l'uuid reste) : on retrouve le nouveau pour suivre la validation du client
    let nouvel = String(p.id); try { const { tous } = await postBrut(blog, d.postId, d.date); const n = tous.find(x => x.uuid && x.uuid === p.uuid); if (n) nouvel = String(n.id); } catch (e) {}
    try { require("./metricool").forget(blog); } catch (e) {}
    if (nouvel !== String(p.id)) { const rv = await current("_prodrev", "mc" + p.id); if (rv) { await put("_prodrev", "mc" + nouvel, rv); await db.run("UPDATE docs SET deleted = 1 WHERE col = '_prodrev' AND id = ?", ["mc" + p.id]); } }
    const enVerif = relecteurs.length > 0;
    await maj(id, { traite: true, traitePar: req.user.name, traiteAt: iso(), metricool: enVerif ? "corrigée et renvoyée en vérification à " + relecteurs.map(r => r.startsWith("id:") ? "l'agence" : r).join(", ") : "corrigée et renvoyée au client",
      auto: Object.assign({}, a, { etat: "renvoyée", texte, approuvePar: req.user.name, approuveAt: iso(), nouveauPost: "mc" + nouvel }) });
    if (app.locals.pushClient) app.locals.pushClient(d.clientId, { title: "Agence Gacolet", body: "La publication corrigée « " + String(d.titre || "").slice(0, 60) + " » attend votre accord.", url: "/#valider", tag: "val-" + nouvel, type: "valider" }).catch(() => {});
    res.json({ ok: true, post: "mc" + nouvel, verification: enVerif });
  });
  app.post("/api/g-retours/:id/approuver", auth, approuverRoute);

  // Validations du client restées « à reporter » (relecteur par courriel, refusé par l'API Metricool) : reprise par l'équipe.
  // { essai: true } liste seulement ce qui serait fait. Sinon la publication est programmée telle que validée (Matis, 07/12/2026).
  app.post("/api/g-retours-reporter", auth, wrap(async (req, res) => {
    if (!(await peut(req.user))) return res.status(403).json({ error: "Accès refusé" });
    const M = require("./metricool"), essai = !!(req.body || {}).essai, out = [];
    const rows = await db.all("SELECT id, data FROM docs WHERE col = 'retours' AND deleted = 0");
    for (const r of rows) { let d; try { d = JSON.parse(r.data || "{}"); } catch (e) { continue; }
      if (d.statut !== "ok" || !/^à /.test(String(d.metricool || "")) || d.traite) continue;
      const blog = await blogDe(d.clientId), l = { id: r.id, client: d.client, titre: d.titre || "", date: d.date || "" };
      if (!blog) { l.etat = "client sans marque Metricool"; out.push(l); continue; }
      let p = null; try { p = (await postBrut(blog, d.postId, d.date)).post; } catch (e) { l.etat = "Metricool injoignable"; out.push(l); continue; }
      if (!p) { l.etat = "introuvable (déjà publiée ou modifiée)"; out.push(l); continue; }
      const enAttente = p.postApprovalData && p.postApprovalData.approvalStatus === "pending";
      l.metricool = enAttente ? "en attente d'approbation" : p.draft ? "brouillon" : "programmée";
      if (essai) { out.push(l); continue; }
      const ok = enAttente || p.draft ? await M.approveDirect(blog, d.postId, d.date) : true;
      l.etat = ok ? "programmée" : "échec"; if (ok) await maj(r.id, { metricool: "reporté" }); out.push(l); }
    res.json({ ok: true, essai, liste: out });
  }));

  // Aperçu du post de chaque retour (image ou vidéo, texte), comme dans Metricool (Matis, 07/12/2026). Gardé 10 min.
  const apercuCache = new Map();
  app.get("/api/g-retours-apercus", auth, wrap(async (req, res) => {
    if (!(await peut(req.user))) return res.status(403).json({ error: "Accès refusé" });
    const rows = await db.all("SELECT id, data FROM docs WHERE col = 'retours' AND deleted = 0");
    const docs = rows.map(r => { try { return Object.assign({ id: r.id }, JSON.parse(r.data || "{}")); } catch (e) { return null; } }).filter(d => d && d.postId)
      .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 80);
    const out = {}, frais = Date.now() - 600000;
    for (const d of docs) {
      const c = apercuCache.get(d.id); if (c && c.t > frais) { if (c.v) out[d.id] = c.v; continue; }
      let v = null;
      try { const blog = await blogDe(d.clientId); if (blog) { const { post: p } = await postBrut(blog, (d.auto && d.auto.nouveauPost) || d.postId, d.date);   // après correction, Metricool a donné un nouveau numéro au post
        if (p) v = { media: (p.media || []).map(u => /^\/f\//.test(u) ? base(req) + u : u)[0] || "", texte: String(p.text || "").slice(0, 600), type: typeDe(p), reseaux: (p.providers || []).map(x => x.network) }; } } catch (e) { v = null; }
      apercuCache.set(d.id, { t: Date.now(), v }); if (v) out[d.id] = v;
    }
    res.json(out);
  }));

  // ---------- Vérification Metricool (Matis, 07/12/2026 : les clients valident par le courriel de Metricool) ----------
  const mailOk = m => /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(String(m || "").trim());
  const verifData = mails => ({ approvalCriteria: "any", saveData: true, sendMailToReviewers: true, approvalEvents: mails.map(m => /^id:\d+$/.test(m) ? { reviewerId: Number(m.slice(3)), reviewerMail: null, status: "pending" } : { reviewerId: null, reviewerMail: m, status: "pending" }), anonymousReviewerLanguage: "fr" });
  async function relecteursDe(p, client) {
    const ev = ((p && p.postApprovalData && p.postApprovalData.approvalEvents) || []).filter(e => !e.deleted).map(e => mailOk(String(e.reviewerMail || "")) ? String(e.reviewerMail).toLowerCase() : e.reviewerId != null ? "id:" + e.reviewerId : "").filter(Boolean);
    if (ev.length) return [...new Set(ev)];
    const docs = ctx().docsOf ? await ctx().docsOf("clients") : [], n = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    const f = docs.find(c => n(c.name) === n(client)); return f && mailOk(f.email) ? [String(f.email).trim().toLowerCase()] : [];
  }
  // Note laissée par le client avec son refus
  async function noteRefus(blog, p) {
    try { const j = await ctx().mc("GET", "/v2/scheduler/posts/" + String(p.id) + "/notes", { blogId: blog }); const arr = Array.isArray(j) ? j : (j && j.data) || [];
      const s = arr.map(x => html(String(x.content || x.text || x.noteContent || "")).trim()).filter(Boolean); return s[s.length - 1] || ""; } catch (e) { return ""; }
  }
  // Metricool rend les notes avec des codes HTML (&#39; pour l'apostrophe, &amp;, &quot;) : texte du client remis en clair (Matis, 17/12/2026)
  function html(t) {
    return t.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  }
  // Un refus dans Metricool devient un retour, comme une demande faite dans l'espace client : file des corrections, puis approbation de l'équipe
  async function refusMetricool(blog, client, p, opts = {}) {
    const a = p.postApprovalData || {}; if (a.approvalStatus !== "rejected") return null;
    const ev = (a.approvalEvents || []).filter(e => e.status === "rejected" && !e.deleted).sort((x, y) => String(y.updatedDate || "").localeCompare(String(x.updatedDate || "")))[0] || {};
    const cle = (String(p.uuid || p.id) + "_" + String(ev.updatedDate || ev.id || "")).replace(/[^\w-]/g, "_").slice(0, 120);
    if (await current("_mcrefus", cle)) return null;
    await put("_mcrefus", cle, { at: iso(), post: String(p.id) });
    if (opts.amorce) return null;   // premier passage : les refus déjà là avant cette version ne deviennent pas des retours
    const note = (await noteRefus(blog, p)) || String(ev.note || ev.noteContent || "") || "Modification demandée dans Metricool, sans précision.";
    const date = String((p.publicationDate && p.publicationDate.dateTime) || "").slice(0, 16);
    const titre = String(p.text || "").split("\n").find(l => l.trim()) || "Publication";
    const ins = await db.run("INSERT INTO decisions (client_id, post_id, post_title, post_date, status, note, user_id, created_at) VALUES (?,?,?,?,?,?,?,?)", [client.id, "mc" + p.id, titre.slice(0, 200), date, "mod", note.slice(0, 2000), 0, iso()]);
    const d = { decisionId: ins.id, client: client.name, clientId: client.id, postId: "mc" + p.id, titre: titre.slice(0, 200), date, statut: "mod", note: note.slice(0, 2000),
      qui: String(ev.reviewerMail || "client") + " (Metricool)", at: iso(), metricool: "refusée dans Metricool", traite: false, source: "metricool", auto: { etat: "attente", at: iso() } };
    if (app.locals.retourClient && !opts.silencieux) await app.locals.retourClient(d); else await put("retours", "d" + ins.id, d);
    return "d" + ins.id;
  }
  async function guetteRefus(seul, silencieux) {
    const amorce = !seul && !(await current("_mcrefus", "_amorce"));
    const cs = await db.all("SELECT id, name, metricool_blog_id FROM clients WHERE active = 1 AND metricool_blog_id <> ''"), crees = [];
    for (const c of cs) { if (seul && String(c.metricool_blog_id) !== String(seul)) continue;
      const a = new Date(Date.now() - 7 * 86400000), b = new Date(Date.now() + 90 * 86400000);
      let arr = []; try { const j = await ctx().mc("GET", "/v2/scheduler/posts", { blogId: String(c.metricool_blog_id), start: day(a) + "T00:00:00", end: day(b) + "T23:59:59", timezone: "Europe/Paris" }); arr = Array.isArray(j) ? j : (j && j.data) || []; } catch (e) { continue; }
      for (const p of arr) { try { const r = await refusMetricool(String(c.metricool_blog_id), c, p, { amorce, silencieux }); if (r) crees.push(r); } catch (e) { console.error("refus Metricool", e.message); } } }
    if (amorce) await put("_mcrefus", "_amorce", { at: iso() });
    return crees;
  }
  // En continu : toutes les 3 minutes
  setInterval(() => { if (process.env.METRICOOL_USER_TOKEN) guetteRefus().catch(e => console.error("guette refus", e.message)); }, 180000).unref();

  // Banc d'essai complet sur la marque d'essai : envoi en vérification, refus avec note, retour créé, correction, renvoi en vérification, ménage
  // Banc d'essai des retours, en deux temps (Matis, 07/12/2026 : « tu n'as pas le droit à l'erreur ») :
  //  mode « creer » : publication d'essai envoyée en vérification à agencegacolet@gmail.com (seul le relecteur peut refuser, par le lien du courriel) ;
  //  mode « suite » (id) : refus lu, retour créé dans l'appli, correction approuvée, renvoi en vérification avec le nouveau texte, puis ménage ;
  //  mode « menage » : retire publications, retours et décisions d'essai.
  app.post("/api/g-essai-retours", auth, wrap(async (req, res) => {
    if (!process.env.METRICOOL_USER_TOKEN) return res.status(400).json({ error: "La clé Metricool n'est pas sur le serveur." });
    const BLOG = "6875110", MAIL = "agencegacolet@gmail.com", JOUR = "2026-12-21", out = { etapes: [] }, pas = (n, ok, info) => out.etapes.push({ etape: n, ok: !!ok, info: info || "" });
    const mode = String((req.body && req.body.mode) || "");
    const cl = await db.one("SELECT id, name FROM clients WHERE metricool_blog_id = ?", [BLOG]);
    if (!cl) return res.status(400).json({ error: "Aucun client relié à la marque d'essai." });
    const essais = async () => (await postBrut(BLOG, "0", JOUR)).tous.filter(x => /ESSAI AUTOMATIQUE AGENCE GACOLET/.test(x.text || ""));
    const menage = async () => {
      let n = 0; for (const x of await essais()) { try { await ctx().mc("DELETE", "/v2/scheduler/posts/" + x.id, { blogId: BLOG }); n++; } catch (e) {} }
      let r = 0; for (const row of await db.all("SELECT id, data FROM docs WHERE col = 'retours' AND deleted = 0")) { let d; try { d = JSON.parse(row.data || "{}"); } catch (e) { continue; }
        if (String(d.clientId) === String(cl.id) && /ESSAI/i.test(String(d.titre || "") + String(d.note || ""))) { await db.run("UPDATE docs SET deleted = 1 WHERE col = 'retours' AND id = ?", [row.id]); await db.run("DELETE FROM decisions WHERE id = ?", [Number(String(row.id).slice(1))]).catch(() => {}); r++; } }
      const restes = (await essais()).length; return { supprimees: n, retours_retires: r, restes };
    };
    if (mode === "menage") return res.json(await menage());
    if (mode === "creer") {
      const info = { publicationDate: { dateTime: JOUR + "T21:00:00", timezone: "Europe/Paris" }, text: "ESSAI AUTOMATIQUE AGENCE GACOLET - NE PAS PUBLIER R", providers: [{ network: "instagram" }],
        media: [base(req) + "/icon-512.png"], autoPublish: true, draft: false, shortener: false, descendants: [], firstCommentText: "", hasNotReadNotes: false, mediaAltText: [], smartLinkData: { ids: [] },
        instagramData: { type: "POST", showReelOnFeed: true }, postApprovalData: verifData([MAIL]) };
      try { const r = await ctx().mc("POST", "/v2/scheduler/posts", { blogId: BLOG }, info); out.id = String((r && (r.id || (r.data && r.data.id))) || "");
        const p0 = (await postBrut(BLOG, out.id, JOUR)).post, a = (p0 && p0.postApprovalData) || {};
        pas("1. envoi en vérification", a.approvalStatus === "pending" && !p0.draft, (a.approvalStatus || "introuvable") + ", relecteurs " + (a.approvalEvents || []).map(e => e.reviewerMail).join(", ") + ", brouillon " + !!(p0 && p0.draft));
      } catch (e) { pas("1. envoi en vérification", false, String(e.message || e).slice(0, 300)); }
      out.ok = out.etapes.every(e => e.ok); return res.json(out);
    }
    if (mode !== "suite") return res.status(400).json({ error: "mode : creer, suite ou menage" });
    let retourId = "";
    try {
      const p1 = (await essais())[0], a = (p1 && p1.postApprovalData) || {};
      pas("2. refus du client avec note (par le lien du courriel)", a.approvalStatus === "rejected", p1 ? (a.approvalStatus || "aucune vérification") : "publication d'essai introuvable");
      if (a.approvalStatus === "rejected") {
        const crees = await guetteRefus(BLOG, true); retourId = crees[0] || "";
        if (!retourId) { const row = (await db.all("SELECT id, data FROM docs WHERE col = 'retours' AND deleted = 0")).find(r => { try { return JSON.parse(r.data || "{}").postId === "mc" + p1.id; } catch (e) { return false; } }); retourId = row ? row.id : ""; }
        const rt = retourId ? await current("retours", retourId) : null;
        pas("3. retour créé dans l'appli avec la note", !!(rt && rt.note), rt ? "note : « " + rt.note + " », état " + (rt.auto || {}).etat + (crees.length ? "" : " (déjà créé par la veille des 3 min)") : "aucun");
        if (rt) {
          await majAuto(retourId, { etat: "proposée", texte: "ESSAI AUTOMATIQUE AGENCE GACOLET - NE PAS PUBLIER R corrigée 04 00 00 00 00" });
          const fauxReq = { user: req.user, body: {}, params: { id: retourId }, get: req.get.bind(req), protocol: req.protocol };
          const rep = await new Promise(resolve => { const fauxRes = { status(c) { this.c = c; return this; }, json(j) { resolve(Object.assign({ code: this.c || 200 }, j)); } }; approuverRoute(fauxReq, fauxRes); });
          pas("4. correction approuvée", rep.ok, rep.error || "");
          const p2 = (await essais()).find(x => x.uuid === p1.uuid) || (await essais())[0], a2 = (p2 && p2.postApprovalData) || {};
          pas("5. renvoyée en vérification avec le nouveau texte", p2 && /corrigée/.test(p2.text || "") && a2.approvalStatus === "pending" && !p2.draft,
            p2 ? "texte corrigé " + /corrigée/.test(p2.text || "") + ", vérification " + (a2.approvalStatus || "aucune") + ", relecteurs " + (a2.approvalEvents || []).filter(e => !e.deleted).map(e => e.reviewerMail + " " + e.status).join(", ") + ", brouillon " + !!p2.draft : "introuvable");
          const rt2 = await current("retours", retourId); pas("6. retour marqué traité", !!(rt2 && rt2.traite), rt2 ? String(rt2.metricool || "") : "");
        }
      }
    } catch (e) { pas("erreur", false, String(e.message || e).slice(0, 300)); }
    if (!(req.body && req.body.garder)) { const m = await menage(); pas("7. ménage", m.restes === 0, JSON.stringify(m)); }
    out.ok = out.etapes.every(e => e.ok); res.json(out);
  }));
};
