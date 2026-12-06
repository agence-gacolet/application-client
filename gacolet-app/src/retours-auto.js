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
        fiche: { formula: fiche.formula || "", networks: fiche.networks || "", remember: fiche.remember || "", tel: fiche.tel || "", address: fiche.address || "", email: fiche.email || "" },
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
    req.pipe(w); w.on("finish", () => { fs.renameSync(tmp, dest); res.json({ ok: true, url: "/f/" + fn, size: fs.statSync(dest).size }); });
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
  app.post("/api/g-retours/:id/approuver", auth, garde(async (req, res, id, d) => {
    const a = d.auto || {}; if (a.etat !== "proposée") return res.status(400).json({ error: "Aucune proposition à approuver." });
    const texte = typeof (req.body || {}).texte === "string" && req.body.texte.trim() ? req.body.texte.trim().slice(0, 2200) : a.texte || "";
    const blog = await blogDe(d.clientId); if (!blog) return res.status(400).json({ error: "Pas de marque Metricool pour ce client." });
    const { post: p } = await postBrut(blog, d.postId, d.date);
    if (!p) return res.status(404).json({ error: "Publication introuvable dans Metricool (déplacée, supprimée ou déjà modifiée à la main)." });
    const corps = Object.assign({}, p);
    if (texte) corps.text = texte;
    if ((a.medias || []).length) { corps.media = a.medias.map(u => base(req) + u); corps.mediaAltText = (p.mediaAltText || []).slice(0, corps.media.length); }
    const q = { blogId: blog };
    await ctx().mc("PUT", "/v2/scheduler/posts/" + String(p.id), q, corps);
    // Metricool change l'identifiant à chaque modification (l'uuid reste) : on retrouve le nouveau pour suivre la validation du client
    let nouvel = String(p.id); try { const { tous } = await postBrut(blog, d.postId, d.date); const n = tous.find(x => x.uuid && x.uuid === p.uuid); if (n) nouvel = String(n.id); } catch (e) {}
    try { require("./metricool").forget(blog); } catch (e) {}
    if (nouvel !== String(p.id)) { const rv = await current("_prodrev", "mc" + p.id); if (rv) { await put("_prodrev", "mc" + nouvel, rv); await db.run("UPDATE docs SET deleted = 1 WHERE col = '_prodrev' AND id = ?", ["mc" + p.id]); } }
    const enVerif = !!(p.postApprovalData && p.postApprovalData.approvalStatus);
    await maj(id, { traite: true, traitePar: req.user.name, traiteAt: iso(), metricool: enVerif ? "à reporter : corrigée, à renvoyer en vérification dans Metricool" : "corrigée et renvoyée au client",
      auto: Object.assign({}, a, { etat: "renvoyée", texte, approuvePar: req.user.name, approuveAt: iso(), nouveauPost: "mc" + nouvel }) });
    if (app.locals.pushClient) app.locals.pushClient(d.clientId, { title: "Agence Gacolet", body: "La publication corrigée « " + String(d.titre || "").slice(0, 60) + " » attend votre accord.", url: "/#valider", tag: "val-" + nouvel, type: "valider" }).catch(() => {});
    res.json({ ok: true, post: "mc" + nouvel, verification: enVerif });
  }));
};
