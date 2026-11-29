// Réfs décortiquées (29/11/2026, Matis) : l'équipe envoie une vidéo de référence (fichier ou lien Instagram, TikTok, YouTube…),
// le Mac de montage la télécharge, la découpe en plans, la transcrit et fait rédiger par Claude Code la fiche pour la refaire
// (matériel, lumière, réglages, tournage plan par plan, son, montage, colo, textes, export, version pour nos clients).
// Collection « _refs » : une demande devient une fiche quand le Mac renvoie le résultat. Même clé Mac que les descriptions (DESC_KEY).
const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const Anthropic = require("@anthropic-ai/sdk");

const MATERIEL = "Sony FX30 (S-Log3, LUT SL3SG3Ctos709), DJI Pocket 3 (D-Log M), iPhone, drone";
const CONSIGNE = "Tu es directeur de la photo et monteur senior dans une agence vidéo française (réels Instagram et pubs pour des entreprises locales du Gard : restaurants, artisans, commerces). "
  + "On t'envoie une vidéo de référence sous forme de planches d'images : chaque vignette porte en jaune le numéro du plan et le temps (« P3 4.6s debut », « P3 5.0s », « P3 5.4s fin ») ; comparer début, milieu et fin d'un plan montre le mouvement de caméra. "
  + "Explique en détail et concrètement comment refaire cette vidéo. Ce qui se voit se dit franchement ; ce qui ne se voit pas se donne comme réglage conseillé, jamais comme un fait sur la réf. "
  + "Matériel de l'agence : " + MATERIEL + " ; dis ce qui manque avec l'option la moins chère. Montage sous Premiere Pro : nomme les outils. "
  + "Repères : saturation moyenne <6 terne, 6-14 naturel, >14 saturé ; noir_moy > 25 = noirs relevés ; plus de 40 coupes par minute = montage calé sur les temps de la musique. La transcription automatique invente « Merci » ou « Thank you » sur de la musique seule : moins d'un mot par seconde sur une vidéo musicale = pas de voix. "
  + "Français simple, sans anglicismes quand un mot français existe, pas de tirets longs, aucun prix. Sections dans cet ordre : Matériel, Lumière, Réglages caméra, Tournage, Son, Montage, Colo, Textes et motion, Export ; 3 à 7 puces précises et chiffrées chacune (focales, images/s, obturation, durées, niveaux). "
  + "plans : un bloc par plan ou groupe de plans identiques, n = « 4 » ou « 3-8 » selon les numéros des vignettes. liste_tournage = plans à ramener, à cocher sur place. version_agence = comment la refaire pour un client local en une demi-journée. pieges = 3 à 5 erreurs qui ratent ce rendu.";
const S = { type: "string" }, L = { type: "array", items: S };
const SCHEMA = { type: "object", additionalProperties: false, required: ["titre","resume","genre","difficulte","budget_materiel","temps","sections","plans","liste_tournage","version_agence","pieges"], properties: {
  titre: S, resume: S, genre: S, difficulte: { type: "string", enum: ["facile","moyen","difficile"] }, budget_materiel: S,
  temps: { type: "object", additionalProperties: false, required: ["tournage","montage"], properties: { tournage: S, montage: S } },
  sections: { type: "array", items: { type: "object", additionalProperties: false, required: ["titre","points"], properties: { titre: S, points: L } } },
  plans: { type: "array", items: { type: "object", additionalProperties: false, required: ["n","quoi","cadre","mouvement","reglages","montage"], properties: { n: S, quoi: S, cadre: S, mouvement: S, reglages: S, montage: S } } },
  liste_tournage: L, version_agence: L, pieges: L } };

module.exports = function refs({ app, auth, wrap, db, current, put, macAuth, upDir }) {
  const COL = "_refs";
  const docsOf = async () => (await db.all("SELECT id, data FROM docs WHERE col = ? AND deleted = 0", [COL]))
    .map(r => { try { return Object.assign({ id: r.id }, JSON.parse(r.data || "{}")); } catch (e) { return null; } }).filter(Boolean);
  const str = (x, n) => String(x == null ? "" : x).slice(0, n);
  const arr = (a, n, m) => (Array.isArray(a) ? a : []).slice(0, n).map(x => str(x, m));
  let macSeen = 0;
  async function rediger(b, planches, note){
    const imgs = planches.slice(0, 12).map(u => { try { return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: fs.readFileSync(path.join(upDir, path.basename(u))).toString("base64") } }; } catch (e) { return null; } }).filter(Boolean);
    if (!imgs.length) throw new Error("planches introuvables");
    const plans = (Array.isArray(b.plans) ? b.plans : []).map(p => [p.n, p.debut, p.duree]);
    const texte = "Mesures faites sur la vidéo (fiables) : " + JSON.stringify(b.mesures || {}).slice(0, 6000) + "\nPlans détectés [numéro, début s, durée s] : " + JSON.stringify(plans).slice(0, 6000)
      + (b.transcription ? "\nTranscription automatique : " + String(b.transcription).slice(0, 5000) : "\nPas de transcription.")
      + (b.titre_source ? "\nTitre d'origine : " + String(b.titre_source).slice(0, 200) : "") + (note ? "\nNote de l'équipe : " + String(note).slice(0, 800) : "")
      + "\n\nRédige la fiche complète pour refaire cette vidéo.";
    const client = new Anthropic();
    const r = await client.beta.messages.create({
      model: "claude-opus-5-5", max_tokens: 16000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system: CONSIGNE, output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: imgs.concat([{ type: "text", text: texte }]) }],
    });
    if (r.stop_reason === "refusal") throw new Error("Claude a refusé cette demande.");
    const txt = (r.content || []).filter(x => x.type === "text").map(x => x.text).join("");
    return JSON.parse(txt);
  }

  // Liste : résumé de chaque réf (sans le détail, plus léger sur téléphone)
  app.get("/api/g-refs", auth, wrap(async (req, res) => {
    const all = (await docsOf()).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    res.json({ mac: macSeen ? new Date(macSeen).toISOString() : "", items: all.map(r => ({ id: r.id, status: r.status, at: r.at, by: r.by, lien: r.lien || "", file: r.file || "", error: r.error || "",
      titre: (r.fiche || {}).titre || "", genre: (r.fiche || {}).genre || "", vignette: r.vignette == null ? null : r.vignette, planches: r.planches || [], cell: r.cell || null })) });
  }));
  app.get("/api/g-refs/:id", auth, wrap(async (req, res) => { const r = await current(COL, str(req.params.id, 40)); if (!r) return res.status(404).json({ error: "Réf introuvable." }); res.json(Object.assign({ id: req.params.id }, r)); }));

  // Nouvelle demande : un lien, ou un fichier déjà envoyé dans l'appli (/f/…)
  app.post("/api/g-refs", auth, wrap(async (req, res) => {
    const b = req.body || {}, lien = str(b.lien, 600).trim(), url = /^\/f\/[a-f0-9]{32}(\.[a-z0-9]{1,7})?$/.test(String(b.url || "")) ? String(b.url) : "";
    if (!url && !/^https:\/\/\S+\.\S+/.test(lien)) return res.status(400).json({ error: "Colle un lien complet (https://…) ou choisis une vidéo." });
    const id = "r" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
    await put(COL, id, { status: "wait", lien: url ? "" : lien, url, file: str(b.file, 200), note: str(b.note, 1000), at: new Date().toISOString(), by: (req.user && req.user.name) || "" });
    res.json({ id });
  }));
  app.delete("/api/g-refs/:id", auth, wrap(async (req, res) => {
    const id = str(req.params.id, 40); await db.run("UPDATE docs SET deleted = 1, updated_at = ? WHERE col = ? AND id = ?", [new Date().toISOString(), COL, id]); res.json({ ok: true });
  }));
  app.post("/api/g-refs/:id/relance", auth, wrap(async (req, res) => {
    const id = str(req.params.id, 40), r = await current(COL, id); if (!r) return res.status(404).json({ error: "Réf introuvable." });
    await put(COL, id, Object.assign(r, { status: "wait", error: "" })); res.json({ ok: true });
  }));

  async function enregistre(id, f, b){
    const r = await current(COL, id); if (!r) return;
    const okUrl = u => /^\/f\/[a-f0-9]{32}\.jpg$/.test(String(u));
    const fiche = {
      titre: str(f.titre, 200), resume: str(f.resume, 1200), genre: str(f.genre, 80), difficulte: str(f.difficulte, 30), budget_materiel: str(f.budget_materiel, 80),
      temps: { tournage: str((f.temps || {}).tournage, 80), montage: str((f.temps || {}).montage, 80) },
      sections: f.sections.slice(0, 14).map(s => ({ titre: str(s.titre, 80), points: arr(s.points, 14, 600) })),
      plans: (Array.isArray(f.plans) ? f.plans : []).slice(0, 80).map(p => ({ n: str(p.n, 12), quoi: str(p.quoi, 300), cadre: str(p.cadre, 200), mouvement: str(p.mouvement, 200), reglages: str(p.reglages, 200), montage: str(p.montage, 300) })),
      liste_tournage: arr(f.liste_tournage, 30, 300), version_agence: arr(f.version_agence, 12, 500), pieges: arr(f.pieges, 10, 400),
    };
    const plans = (Array.isArray(b.plans) ? b.plans : []).slice(0, 400).map(p => ({ n: +p.n || 0, debut: +p.debut || 0, fin: +p.fin || 0, duree: +p.duree || 0, cells: (Array.isArray(p.cells) ? p.cells : []).slice(0, 3).map(Number) }));
    const c = b.cell || {};
    await put(COL, id, Object.assign(r, {
      status: "done", doneAt: new Date().toISOString(), fiche, plans, mesures: b.mesures && typeof b.mesures === "object" ? b.mesures : {},
      transcription: str(b.transcription, 6000), auteur: str(b.auteur, 120), titre_source: str(b.titre_source, 200),
      planches: arr(b.planches, 20, 60).filter(okUrl), cell: { w: +c.w || 216, h: +c.h || 384, cols: +c.cols || 6, pad: +c.pad || 4, rows_max: +c.rows_max || 4 },
      vignette: Number.isFinite(+b.vignette) ? +b.vignette : null, dossier_mac: str(b.dossier_mac, 200),
    }));
  }

  // ---------- Côté Mac ----------
  app.get("/api/g-refs-mac/queue", macAuth, wrap(async (req, res) => {
    macSeen = Date.now();
    const base = (req.get("x-forwarded-proto") || req.protocol) + "://" + req.get("host");
    const list = (await docsOf()).filter(r => r.status === "wait" || (r.status === "run" && Date.now() - Date.parse(r.runAt || 0) > 1800000))
      .sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(0, 5);
    res.json({ claude: !!process.env.ANTHROPIC_API_KEY, items: list.map(r => ({ id: r.id, lien: r.lien || "", media: r.url ? base + r.url : "", file: r.file || "", note: r.note || "" })) });
  }));
  app.post("/api/g-refs-mac/:id/claim", macAuth, wrap(async (req, res) => {
    const id = str(req.params.id, 40), r = await current(COL, id); if (!r) return res.status(404).json({ error: "Réf introuvable." });
    if (r.status === "done" || (r.status === "run" && Date.now() - Date.parse(r.runAt || 0) < 1800000)) return res.status(409).json({ error: "Déjà prise." });
    await put(COL, id, Object.assign(r, { status: "run", runAt: new Date().toISOString(), error: "" })); res.json({ ok: true });
  }));
  // Planches d'images (JPEG brut), rangées avec les autres fichiers de l'appli
  app.post("/api/g-refs-mac/:id/planche", macAuth, express.raw({ type: "image/jpeg", limit: "4mb" }), wrap(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length < 100) return res.status(400).json({ error: "Image vide." });
    const name = crypto.randomBytes(16).toString("hex") + ".jpg"; fs.writeFileSync(path.join(upDir, name), req.body); res.json({ url: "/f/" + name });
  }));
  app.post("/api/g-refs-mac/:id", macAuth, wrap(async (req, res) => {
    const id = str(req.params.id, 40), r = await current(COL, id); if (!r) return res.status(404).json({ error: "Réf introuvable." });
    const b = req.body || {};
    if (b.error) { await put(COL, id, Object.assign(r, { status: "error", error: str(b.error, 400) })); return res.json({ ok: true }); }
    const okUrl = u => /^\/f\/[a-f0-9]{32}\.jpg$/.test(String(u));
    let f = b.fiche || {};
    if (!f.titre && b.rediger){
      if (!process.env.ANTHROPIC_API_KEY) { await put(COL, id, Object.assign(r, { status: "error", error: "Clé Claude absente du serveur (Paramètres > Liaisons)." })); return res.status(400).json({ error: "Clé Claude absente du serveur." }); }
      // Rédaction en arrière-plan (1 à 2 min) : le Mac n'attend pas, la fiche s'enregistre à la fin
      await put(COL, id, Object.assign(r, { status: "run", runAt: new Date().toISOString(), etape: "redaction" }));
      res.json({ ok: true, pending: true });
      rediger(b, (b.planches || []).filter(okUrl), r.note || "")
        .then(fiche => enregistre(id, fiche, b))
        .catch(async e => { const r2 = await current(COL, id); if (r2) await put(COL, id, Object.assign(r2, { status: "error", error: "Rédaction impossible : " + String(e.message || e).slice(0, 200) })); });
      return;
    }
    if (!f.titre || !Array.isArray(f.sections)) return res.status(400).json({ error: "Fiche incomplète." });
    await enregistre(id, f, b);
    res.json({ ok: true });
  }));
};
