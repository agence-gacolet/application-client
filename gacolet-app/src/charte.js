// Charte graphique lue dans un PDF (Matis, 28/12/2026) : l'équipe dépose le PDF de la charte dans l'onglet Identité d'un espace client,
// le Mac de l'agence (outils-mac/descriptions/worker.js) le lit avec Claude Code : couleurs, polices, règles en bref, logos découpés en PNG.
// L'appli montre le résultat, l'équipe l'applique à la fiche (da du client). Rien n'est écrit dans la fiche sans ce clic.
module.exports = function charte({ app, auth, wrap, db, current, put, macAuth }) {
  const docsOf = async col => (await db.all("SELECT id, data FROM docs WHERE col = ? AND deleted = 0", [col])).map(r => { try { return Object.assign({ id: r.id }, JSON.parse(r.data || "{}")); } catch (e) { return { id: r.id }; } });
  const iso = () => new Date().toISOString();
  const nouvelId = () => "ch" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let macVu = 0;

  // Équipe : demande de lecture
  app.post("/api/g-charte", auth, wrap(async (req, res) => {
    const b = req.body || {}, url = String(b.url || ""), client = String(b.client || "").slice(0, 120);
    if (!/^\/f\/[A-Za-z0-9._-]+\.pdf$/i.test(url) || !client) return res.status(400).json({ error: "Envoie un PDF." });
    const id = nouvelId();
    await put("_charte", id, { client, url, nom: String(b.nom || "charte.pdf").slice(0, 120), status: "wait", at: iso(), by: (req.user && req.user.name) || "" });
    res.json({ id, mac: Date.now() - macVu < 120000 });
  }));
  app.get("/api/g-charte/:id", auth, wrap(async (req, res) => {
    const q = await current("_charte", String(req.params.id)); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    res.json({ status: q.status, resultat: q.resultat || null, error: q.error || "", mac: Date.now() - macVu < 120000 });
  }));

  // Mac de l'agence : la file, la prise, le résultat
  app.get("/api/g-charte-file", macAuth, wrap(async (req, res) => {
    macVu = Date.now();
    const rows = await docsOf("_charte");
    const list = rows.filter(q => q.status === "wait" || (q.status === "run" && Date.now() - Date.parse(q.runAt || 0) > 900000))
      .filter(q => Date.now() - Date.parse(q.at || 0) < 24 * 3600000).sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(0, 3);
    res.json({ items: list.map(q => ({ id: q.id, client: q.client, url: q.url, nom: q.nom })) });
  }));
  app.post("/api/g-charte-file/:id/claim", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id), q = await current("_charte", id); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    if (q.status === "done" || (q.status === "run" && Date.now() - Date.parse(q.runAt || 0) < 900000)) return res.status(409).json({ error: "Déjà prise." });
    await put("_charte", id, Object.assign(q, { status: "run", runAt: iso() })); res.json({ ok: true });
  }));
  app.post("/api/g-charte-file/:id", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id), q = await current("_charte", id); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    const b = req.body || {};
    if (b.error) { await put("_charte", id, Object.assign(q, { status: "error", error: String(b.error).slice(0, 300) })); return res.json({ ok: true }); }
    const s = (v, n) => String(v || "").trim().slice(0, n), hex = v => /^#[0-9A-F]{6}$/i.test(String(v || "").trim()) ? String(v).trim().toUpperCase() : "";
    const r = b.resultat || {};
    const resultat = {
      couleurs: (Array.isArray(r.couleurs) ? r.couleurs : []).map(c => ({ hex: hex(c.hex), nom: s(c.nom, 60), role: s(c.role, 60) })).filter(c => c.hex).slice(0, 12),
      polices: (Array.isArray(r.polices) ? r.polices : []).map(p => ({ nom: s(p.nom, 60), usage: s(p.usage, 80) })).filter(p => p.nom).slice(0, 6),
      regles: (Array.isArray(r.regles) ? r.regles : []).map(x => s(x, 300)).filter(Boolean).slice(0, 15),
      logos: (Array.isArray(r.logos) ? r.logos : []).map(l => ({ url: s(l.url, 200), nom: s(l.nom, 60) })).filter(l => /^\/f\/[a-f0-9]{32}\.png$/.test(l.url)).slice(0, 8),
      principale: hex(r.principale), accent: hex(r.accent), titres: s(r.titres, 60),
      pdf: q.url,
    };
    await put("_charte", id, Object.assign(q, { status: "done", resultat, doneAt: iso() })); res.json({ ok: true });
  }));
};
