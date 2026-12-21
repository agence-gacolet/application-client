// Dépôt de productions : vidéos et visuels déposés dans Publications, descriptions proposées par Claude
// d'après la fiche et la stratégie du client, dates choisies selon son rythme, puis programmation dans Metricool.
// Clé Claude : ANTHROPIC_API_KEY (Paramètres > Liaisons). Clé Metricool : METRICOOL_USER_TOKEN (déjà en place).
const Anthropic = require("@anthropic-ai/sdk");

module.exports = function production({ app, auth, wrap, db, current, put, fiches, pubPlan, persistKey, macAuth, upDir }) {
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const relecteurDe = f => { const m = String((f && f.email) || "").trim().toLowerCase(); return /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/.test(m) ? m : ""; };
  // Bloc de vérification, comme le bouton « Envoyer en vérification » du site Metricool (lu dans son code le 07/12/2026)
  const verifMetricool = mail => ({ approvalCriteria: "any", saveData: true, sendMailToReviewers: true, approvalEvents: [{ reviewerId: null, reviewerMail: mail, status: "pending" }], anonymousReviewerLanguage: "fr" });
  const docsOf = async col => (await db.all("SELECT id, data FROM docs WHERE col = ? AND deleted = 0", [col])).map(r => { try { return Object.assign({ id: r.id }, JSON.parse(r.data || "{}")); } catch (e) { return null; } }).filter(Boolean);
  // Marques hors Publications (pas d'objectif mensuel) : l'agence et Gabriel
  const EXTRA = [["Agence Gacolet", "6874994", 0, 0], ["Gabriel", "6875110", 0, 0]];
  const blogOf = name => { const x = EXTRA.find(([n]) => norm(n) === norm(name)); if (x) return x[1]; const p = pubPlan.find(([n]) => norm(n) === norm(name)) || pubPlan.find(([n]) => norm(name).includes(norm(n)) || norm(n).includes(norm(name))); return p && p[1] ? p[1] : ""; };
  // Sinon : la marque enregistrée sur le code client (Paramètres > Codes clients), même nom que la fiche
  // Toutes les marques du compte Metricool (gardées 10 min) : le Dépôt propose chaque client qui en a une, pas seulement ceux du plan de publication
  let BRANDS = { at: 0, list: [] };
  // Réseaux que le Dépôt sait programmer, et le champ de la marque Metricool qui dit s'il est relié
  const NETS = [["instagram","instagram"],["facebook","facebook"],["tiktok","tiktok"],["linkedin","linkedinCompany"],["youtube","youtube"]];
  const netsOf = async blog => { const b = (await brands()).find(x => x.blog === String(blog)); return b && b.nets.length ? b.nets : ["instagram","facebook"]; };
  async function brands(){ if (Date.now() - BRANDS.at < 600000 || !process.env.METRICOOL_USER_TOKEN) return BRANDS.list;
    try { const j = await mc("GET", "/admin/simpleProfiles", {}); BRANDS = { at: Date.now(), list: (Array.isArray(j) ? j : (j && j.data) || []).filter(b => b && b.id && !b.deleted).map(b => ({ name: String(b.label || b.title || "").trim(), blog: String(b.id), nets: NETS.filter(([k, f]) => b[f]).map(([k]) => k) })).filter(b => b.name) }; } catch (e) { console.error("Marques Metricool :", e.message); }
    return BRANDS.list; }
  const blogFor = async name => { const b = blogOf(name); if (b) return b; const c = (await db.all("SELECT name, metricool_blog_id FROM clients WHERE metricool_blog_id <> ''")).find(x => norm(x.name) === norm(name)); if (c) return String(c.metricool_blog_id);
    const m = (await brands()).find(x => norm(x.name) === norm(name)); return m ? m.blog : ""; };
  // Clients proposés dans le Dépôt : agence, Gabriel, plan de publication, codes clients reliés, puis toutes les marques Metricool
  app.get("/api/g-prod/clients", auth, wrap(async (req, res) => {
    const out = [], seen = new Set(), add = (name, blog) => { const k = norm(name); if (!name || !blog || seen.has(k)) return; seen.add(k); out.push({ name, blog: String(blog) }); };
    EXTRA.forEach(([n, b]) => add(n, b)); pubPlan.forEach(([n, b]) => add(n, b));
    (await db.all("SELECT name, metricool_blog_id FROM clients WHERE active = 1 AND metricool_blog_id <> ''")).forEach(c => { if (!out.some(x => x.blog === String(c.metricool_blog_id))) add(c.name, c.metricool_blog_id); });
    const known = new Set(out.map(x => x.blog)); (await brands()).filter(b => !known.has(b.blog)).sort((a, b) => a.name.localeCompare(b.name, "fr")).forEach(b => add(b.name, b.blog));
    for (const c of out) c.nets = await netsOf(c.blog);
    res.json({ clients: out, metricool: !!process.env.METRICOOL_USER_TOKEN });
  }));
  const mc = async (method, path, q, body) => {
    const tok = process.env.METRICOOL_USER_TOKEN; if (!tok) throw Object.assign(new Error("La clé Metricool n’est pas sur le serveur."), { status: 400 });
    const qs = new URLSearchParams(Object.assign({ userId: process.env.METRICOOL_USER_ID || "4634230" }, q));
    const r = await require("./metricool").appel("https://app.metricool.com/api" + path + "?" + qs, { method, headers: { "X-Mc-Auth": tok, Accept: "application/json", "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error("Metricool refuse (" + r.status + ") : " + String((j && (j.message || j.error)) || t).slice(0, 200)), { status: 502 });
    return j;
  };
  async function clientContext(name) {
    const fiche = (await docsOf("clients")).find(c => norm(c.name) === norm(name)) || {};
    const strat = (await docsOf("strategies")).find(s => norm(s.client) === norm(name));
    return { fiche, strat: strat ? String(strat.raw || "").slice(0, 9000) : "" };
  }

  // Heures conseillées par Metricool pour un jour et un réseau (Matis, 04/12/2026) : les 3 meilleures heures, gardées 6 h
  const BEST = new Map();
  app.get("/api/g-prod/besttimes", auth, wrap(async (req, res) => {
    const name = String(req.query.client || ""), date = String(req.query.date || "").slice(0, 10), net = ["instagram","facebook","tiktok","linkedin","youtube"].includes(String(req.query.net)) ? String(req.query.net) : "instagram";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Date attendue : AAAA-MM-JJ." });
    const blog = await blogFor(name); if (!blog || !process.env.METRICOOL_USER_TOKEN) return res.json({ hours: [] });
    const key = [blog, date, net].join("|"), c = BEST.get(key); if (c && Date.now() - c.at < 6 * 3600000) return res.json({ hours: c.hours, net });
    let hours = [];
    try { const j = await mc("GET", "/v2/scheduler/besttimes/" + net, { blogId: blog, start: date + "T00:00:00", end: date + "T23:59:59", timezone: "Europe/Paris" });
      const iso = ((new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7) + 1, days = (j && j.data) || [], d = days.find(x => Number(x.dayOfWeek) === iso) || days[0];
      const list = ((d && d.bestTimesByHour) || []).filter(h => h.value > 0).sort((a, b) => b.value - a.value), max = list.length ? list[0].value : 1;
      hours = list.slice(0, 3).sort((a, b) => a.hourOfDay - b.hourOfDay).map(h => ({ time: String(h.hourOfDay).padStart(2, "0") + ":00", score: Math.round(100 * h.value / max) }));
    } catch (e) { console.error("Heures Metricool :", e.message); }
    BEST.set(key, { at: Date.now(), hours }); res.json({ hours, net });
  }));

  // Heure habituelle du client : lue dans sa fiche (« publiés à 18 h », « lundi à 10 h »), sinon 18 h
  const usualHour = f => { const m = String([f.perMonth, f.remember].join(" ")).match(/(\d{1,2})\s*h\s*(\d{2})?/); return m ? String(m[1]).padStart(2, "0") + ":" + (m[2] || "00") : "18:00"; };
  const perMonth = f => { const m = String(f.perMonth || "").match(/\d+/); return m ? Math.max(1, Math.min(31, Number(m[0]))) : 8; };

  // Créneaux proposés : à la suite des publications déjà programmées, au rythme de la formule (posts par mois), jamais deux le même jour
  app.get("/api/g-prod/slots", auth, wrap(async (req, res) => {
    // Date conseillée : selon ce qui est déjà publié ou programmé ce mois-ci, ce qui manque pour la formule (posts par mois),
    // les jours de publication écrits dans la fiche ou la stratégie (« mardi 12 h », « le lundi »), jamais deux le même jour
    const name = String(req.query.client || ""), n = Math.max(1, Math.min(20, Number(req.query.n) || 1));
    // Gabriel : 10 publications par jour sur une grille d'horaires fixe ; on prend les prochains créneaux libres
    if (norm(name) === "gabriel") {
      const GRID = ["08:30","09:30","10:15","11:00","12:00","13:30","15:00","16:30","18:00","19:30"], used = new Set(), blogG = await blogFor(name);
      const d0 = new Date(), d1 = new Date(); d1.setDate(d1.getDate() + 20); const isoD = x => x.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
      if (process.env.METRICOOL_USER_TOKEN) { try { const j = await mc("GET", "/v2/scheduler/posts", { blogId: blogG, start: isoD(d0) + "T00:00:00", end: isoD(d1) + "T23:59:59", timezone: "Europe/Paris" });
        (Array.isArray(j) ? j : (j && j.data) || []).forEach(p => { const dt = String((p.publicationDate && p.publicationDate.dateTime) || ""); if (dt) used.add(dt.slice(0, 16)); }); } catch (e) {} }
      const nowP = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 16).replace(" ", "T"), out = [];
      for (let k = 0; k < 20 && out.length < n; k++) { const d = new Date(); d.setDate(d.getDate() + k); const day = isoD(d);
        for (const t of GRID) { const key = day + "T" + t; if (key <= nowP || used.has(key)) continue; out.push({ date: day, time: t }); used.add(key); if (out.length >= n) break; } }
      return res.json({ slots: out, blog: true, hour: "", perMonth: 300 });
    }
    const { fiche, strat } = await clientContext(name), blog = await blogFor(name), hour = usualHour(fiche), plan = perMonth(fiche);
    const DAYS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"], rythme = (String(strat).match(/##\s*Rythme[\s\S]*?(?=\n##\s|$)/i) || [""])[0] + " " + (fiche.perMonth || "");
    const pref = DAYS.map((d, k) => new RegExp("\\b" + d + "s?\\b", "i").test(rythme) ? k : -1).filter(k => k >= 0);
    const hm = String(rythme).match(/(\d{1,2})\s*h\s*(\d{2})?/); const H = hm ? String(hm[1]).padStart(2, "0") + ":" + (hm[2] || "00") : hour;
    const taken = new Map(), iso = x => x.toISOString().slice(0, 10), now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1, 12);
    if (blog && process.env.METRICOOL_USER_TOKEN) {
      const to = new Date(); to.setDate(to.getDate() + 75);
      try { const j = await mc("GET", "/v2/scheduler/posts", { blogId: blog, start: iso(m0) + "T00:00:00", end: iso(to) + "T23:59:59", timezone: "Europe/Paris" });
        (Array.isArray(j) ? j : (j && j.data) || []).filter(p => !p.draft && !((p.instagramData || {}).type === "STORY")).forEach(p => { const day = String((p.publicationDate && p.publicationDate.dateTime) || "").slice(0, 10); if (day) taken.set(day, (taken.get(day) || 0) + 1); }); } catch (e) {}
    }
    const out = []; const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1); tomorrow.setHours(12);
    const monthOf = d => iso(d).slice(0, 7), countIn = mk => [...taken.entries()].filter(([d]) => d.startsWith(mk)).reduce((a, [, c]) => a + c, 0);
    let cur = new Date(tomorrow), guard = 0;
    while (out.length < n && guard++ < 400) {
      const mk = monthOf(cur), done = countIn(mk) + out.filter(o => o.date.startsWith(mk)).length;
      if (done >= plan) { cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12); continue; }   // mois déjà complet : on passe au suivant
      const last = new Date(cur.getFullYear(), cur.getMonth() + 1, 0, 12), daysLeft = Math.max(1, Math.round((last - cur) / 864e5) + 1), gap = Math.max(1, Math.floor(daysLeft / (plan - done)));
      // premier jour libre à partir de cur, de préférence un jour prévu par la stratégie
      let pick = null; for (let k = 0; k < Math.min(gap + 6, daysLeft) && !pick; k++){ const d = new Date(cur); d.setDate(cur.getDate() + k); const day = iso(d); if (taken.has(day) || out.some(o => o.date === day)) continue; if (!pref.length || pref.includes(d.getDay())) pick = d; }
      if (!pick) { for (let k = 0; k < daysLeft && !pick; k++){ const d = new Date(cur); d.setDate(cur.getDate() + k); const day = iso(d); if (!taken.has(day) && !out.some(o => o.date === day)) pick = d; } }
      if (!pick) { cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12); continue; }
      out.push({ date: iso(pick), time: H, why: (plan - done) + " publication" + (plan - done > 1 ? "s" : "") + " sur " + plan + " encore à faire en " + ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"][Number(mk.slice(5, 7)) - 1] + (pref.length ? ", jour prévu par la stratégie" : "") });
      cur = new Date(pick); cur.setDate(pick.getDate() + gap);
    }
    res.json({ slots: out, blog: !!blog, hour: H, perMonth: plan, days: pref.map(k => DAYS[k]), thisMonth: countIn(monthOf(now)) });
  }));

  // Sans clé Claude : la demande part dans une file (_descq) ; Claude Code, sur le Mac de l'agence, la relève chaque minute (tâche planifiée « gacolet-descriptions »)
  // avec l'abonnement Claude (rien à payer en plus), puis renvoie les trois propositions.
  const RULES = "Règles : français, au ton du client, deux émojis au plus, pas de tiret long, pas de formule toute faite ni de marque d'écriture automatique, pas de superlatif non sourcé, pas de prénom de l'équipe de l'agence, aucun chiffre sans source. Disposition habituelle de l'agence, à respecter exactement, blocs séparés par une ligne vide : 1) une accroche d'une ligne, sans émoji ; ligne vide ; 2) un paragraphe de 2 à 4 phrases qui reprend ce que dit la vidéo (tutoiement si le client tutoie) ; ligne vide ; 3) une ligne d'invitation à agir signée par le client (ex. « Maître nageur à Lunel, je réponds à tes questions : écris-moi en message privé. »), avec au plus un émoji, à la fin de la ligne ; ligne vide ; 4) une ligne de 4 à 6 mots-dièse écrits avec une majuscule à chaque mot (#StageDeNatation), le premier au nom du client (ex. #HugoMaitreNageur), sans accents. Trois descriptions aux angles différents. N'écris pas le téléphone, l'adresse ni le courriel du client : l'appli les ajoute elle-même avant les mots-dièse. Si tu dois en citer un dans le texte, prends uniquement celui des coordonnées du Tableau clients données plus bas, jamais un numéro ou un courriel entendu dans la vidéo ou lu ailleurs ; s'il manque, n'en écris pas.";
  // Coordonnées du client (fiche du Tableau clients) ajoutées à chaque description du Dépôt, juste avant la ligne de mots-dièse (demande de Matis du 23/11/2026)
  // Réglage par client (fiche > Descriptions, Matis, 21/12/2026) : descNoTel, descNoAddress, descNoEmail retirent ces coordonnées des descriptions
  const contactBlock = f => [f.tel && !f.descNoTel && "Téléphone : " + String(f.tel).trim(), f.address && !f.descNoAddress && "Adresse : " + String(f.address).trim(), f.email && !f.descNoEmail && "Courriel : " + String(f.email).trim()].filter(Boolean).join("\n");
  // Retire d'une description déjà écrite les lignes de coordonnées que le client ne veut plus (effet immédiat, même sur les descriptions prêtes)
  const sansExclus = (t, f) => { f = f || {}; t = String(t || ""); const no = [f.descNoTel && "Téléphone", f.descNoAddress && "Adresse", f.descNoEmail && "Courriel"].filter(Boolean); if (!no.length) return t;
    return t.replace(new RegExp("\\n?(" + no.join("|") + ") : [^\\n]*", "g"), "").replace(/\n{3,}/g, "\n\n").trim(); };
  const consignes = f => [f.descTone ? "Ton et consignes du client pour ses descriptions (à suivre en priorité) : " + String(f.descTone).trim() : "",
    [f.descNoTel && "téléphone", f.descNoAddress && "adresse", f.descNoEmail && "courriel"].filter(Boolean).length ? "N'écris jamais ces coordonnées du client, nulle part dans le texte : " + [f.descNoTel && "téléphone", f.descNoAddress && "adresse", f.descNoEmail && "courriel"].filter(Boolean).join(", ") + "." : ""].filter(Boolean).join("\n");
  // Numéro ou courriel écrit par Claude dans le texte (vidéo, stratégie) : remplacé par celui du Tableau clients (Matis, 07/12/2026)
  const telRe = /(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g, mailRe = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, chiffres = x => String(x || "").replace(/\D/g, "").replace(/^33/, "0");
  const fiabilise = (t, f) => { t = String(t);
    if (f.tel) t = t.replace(telRe, m => chiffres(m) === chiffres(f.tel) ? m : String(f.tel).trim());
    if (f.email) t = t.replace(mailRe, m => m.toLowerCase() === String(f.email).trim().toLowerCase() ? m : String(f.email).trim());
    return t; };
  const withContacts = (props, f) => { f = f || {}; props = props.map(t => sansExclus(fiabilise(t, f), f)); const blk = contactBlock(f); if (!blk) return props;
    return props.map(t => { t = String(t).replace(/\n*(Téléphone|Adresse|Courriel) : [^\n]*/g, "").trim(); const lines = t.split("\n"); const last = lines[lines.length - 1] || "";
      return /^\s*#/.test(last) ? lines.slice(0, -1).join("\n").trim() + "\n\n" + blk + "\n\n" + last.trim() : t + "\n\n" + blk; }); };
  app.get("/api/g-prod/describe/:id", auth, wrap(async (req, res) => { const q = await current("_descq", String(req.params.id)); if (!q) return res.status(404).json({ error: "Demande introuvable." }); res.json({ status: q.status, propositions: q.propositions || [], transcript: q.transcript || "", error: q.error || "" }); }));
  app.get("/api/g-prod/queue", macAuth, wrap(async (req, res) => {
    const base = (req.get("x-forwarded-proto") || req.protocol) + "://" + req.get("host");
    if (req.get("x-desc-key")) workerSeen = Date.now();
    // Demande prise par un Mac mais sans réponse depuis 10 minutes : de nouveau disponible
    const list = (await docsOf("_descq")).filter(q => q.status === "wait" || (q.status === "run" && Date.now() - Date.parse(q.runAt || 0) > 600000)).sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(0, 10);
    const out = []; for (const q of list) { const { fiche, strat } = await clientContext(q.client); out.push({ id: q.id, client: q.client, kind: q.kind, subject: q.subject || "", media: q.url ? base + q.url : "", file: q.file || "", fiche: { formula: fiche.formula || "", networks: fiche.networks || "", remember: fiche.remember || "", tel: fiche.descNoTel ? "" : fiche.tel || "", email: fiche.descNoEmail ? "" : fiche.email || "", address: fiche.descNoAddress ? "" : fiche.address || "", site: fiche.site || "", consignes: consignes(fiche) }, strategie: strat.slice(0, 6000) }); }
    res.json({ rules: RULES, items: out });
  }));
  let workerSeen = 0;
  // Un Mac prend une demande : les autres ne la voient plus (pas de travail en double)
  app.post("/api/g-prod/queue/:id/claim", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id), q = await current("_descq", id); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    if (q.status === "done" || (q.status === "run" && Date.now() - Date.parse(q.runAt || 0) < 600000)) return res.status(409).json({ error: "Déjà prise." });
    await put("_descq", id, Object.assign(q, { status: "run", runAt: new Date().toISOString(), runBy: (req.user && req.user.name) || "" })); res.json({ ok: true });
  }));
  app.post("/api/g-prod/queue/:id", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id), q = await current("_descq", id); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    if ((req.body || {}).error) { await put("_descq", id, Object.assign(q, { status: "error", error: String(req.body.error).slice(0, 300) })); return res.json({ ok: true }); }
    const props = (Array.isArray((req.body || {}).propositions) ? req.body.propositions : []).map(x => String(x).trim().slice(0, 2200)).filter(Boolean).slice(0, 3);
    if (!props.length) return res.status(400).json({ error: "Aucune proposition." });
    const withC = withContacts(props, (await clientContext(q.client)).fiche);
    await put("_descq", id, Object.assign(q, { status: "done", propositions: withC, transcript: String((req.body || {}).transcript || "").trim().slice(0, 12000), doneAt: new Date().toISOString() })); res.json({ ok: true });
  }));
  // Trois propositions de description, au ton du client, d'après sa fiche et sa stratégie
  app.post("/api/g-prod/describe", auth, wrap(async (req, res) => {
    const b = req.body || {}, name = String(b.client || "").slice(0, 120), subject = String(b.subject || "").slice(0, 1500), kind = b.kind === "video" ? "vidéo (réel)" : "visuel";
    const url = /^\/f\/[a-f0-9]{32}(\.[a-z0-9]{1,7})?$/.test(String(b.url || "")) ? String(b.url) : "", file = String(b.file || "").slice(0, 200);
    if (!name || (!subject && !url)) return res.status(400).json({ error: "Indique le client et le fichier." });
    // Sans texte de sujet, Claude Code sur le Mac regarde le fichier lui-même (transcription de la vidéo, ou l'image) : on passe toujours par la file
    if (!process.env.ANTHROPIC_API_KEY || !subject) { const id = "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await put("_descq", id, { client: name, subject, url, file, kind, status: "wait", at: new Date().toISOString(), by: (req.user && req.user.name) || "" }); return res.json({ queued: id }); }
    const { fiche, strat } = await clientContext(name);
    const system = "Tu écris les descriptions des publications Instagram et Facebook de l'Agence Gacolet pour ses clients (entreprises locales du Gard). "
      + "Règles : français, au ton du client, deux émojis au plus, pas de tiret long, pas de formule toute faite ni de marque d'écriture automatique, pas de superlatif non sourcé, pas de prénom de l'équipe de l'agence, "
      + "aucun chiffre sans source. Disposition habituelle de l'agence, à respecter exactement, blocs séparés par une ligne vide : 1) une accroche d'une ligne, sans émoji ; ligne vide ; 2) un paragraphe de 2 à 4 phrases qui reprend ce que dit la vidéo (tutoiement si le client tutoie) ; ligne vide ; 3) une ligne d'invitation à agir signée par le client (ex. « Maître nageur à Lunel, je réponds à tes questions : écris-moi en message privé. »), avec au plus un émoji, à la fin de la ligne ; ligne vide ; 4) une ligne de 4 à 6 mots-dièse écrits avec une majuscule à chaque mot (#StageDeNatation), le premier au nom du client (ex. #HugoMaitreNageur), sans accents.";
    const ctx = "Client : " + name + "\nFormule : " + (fiche.formula || "") + "\nRéseaux : " + (fiche.networks || "") + "\nÀ retenir : " + (fiche.remember || "") + "\n" + consignes(fiche) + "\nCoordonnées (Tableau clients) : " + ([!fiche.descNoTel && fiche.tel, !fiche.descNoEmail && fiche.email, !fiche.descNoAddress && fiche.address, fiche.site].filter(Boolean).join(" · ") || "aucune") + "\n\nStratégie (extrait) :\n" + (strat || "pas de fiche stratégie");
    const client = new Anthropic();
    const r = await client.beta.messages.create({
      model: "claude-opus-5-5", max_tokens: 4000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system, output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object", properties: { propositions: { type: "array", items: { type: "string" } } }, required: ["propositions"], additionalProperties: false } } },
      messages: [{ role: "user", content: ctx + "\n\nProduction à publier : " + kind + ". De quoi elle parle : " + subject + "\n\nÉcris trois descriptions différentes (angles distincts)." }],
    });
    if (r.stop_reason === "refusal") return res.status(422).json({ error: "Claude a refusé cette demande." });
    const txt = (r.content || []).filter(x => x.type === "text").map(x => x.text).join("");
    let props = []; try { props = JSON.parse(txt).propositions || []; } catch (e) { props = [txt]; }
    res.json({ propositions: withContacts(props.slice(0, 3).map(x => String(x).trim()).filter(Boolean), fiche) });
  }));

  // Dépôts en cours, gardés sur le serveur (et plus dans le navigateur) : les mêmes sur tous les appareils, rien ne disparaît en fermant une fenêtre
  const DKEYS = ["client","name","kind","url","date","time","reco","text","props","transcript","wait","asked","err","pct","up","upAt","upDev","type","nets","fini","by","at","fiche"];
  const draftId = id => /^d[a-z0-9]{6,30}$/.test(String(id)) ? String(id) : "";
  app.get("/api/g-prod/drafts", auth, wrap(async (req, res) => {
    const list = await docsOf("_depot"), fiches = new Map((await docsOf("clients")).map(c => [norm(c.name), c]));
    for (const d of list) if (d.wait) { const q = await current("_descq", d.wait); if (!q) continue;
      if (q.status === "done") { Object.assign(d, { props: q.propositions || [], transcript: q.transcript || "", wait: "" }); if (!d.text && d.props[0]) d.text = d.props[0]; const x = Object.assign({}, d); delete x.id; await put("_depot", d.id, x); }
      else if (q.status === "error") { Object.assign(d, { wait: "", err: q.error || "Claude n’a pas pu écrire les descriptions." }); const x = Object.assign({}, d); delete x.id; await put("_depot", d.id, x); } }
    // Coordonnées retirées par le réglage du client : appliqué à l'affichage, y compris aux descriptions déjà prêtes
    for (const d of list) { const f = fiches.get(norm(d.client)); if (!f) continue; if (Array.isArray(d.props)) d.props = d.props.map(t => sansExclus(t, f)); if (d.text) d.text = sansExclus(d.text, f); }
    res.json({ items: list.sort((a, b) => String(a.at).localeCompare(String(b.at))) });
  }));
  app.put("/api/g-prod/drafts/:id", auth, wrap(async (req, res) => {
    const id = draftId(req.params.id); if (!id) return res.status(400).json({ error: "Dépôt inconnu." });
    const b = req.body || {}, cur = (await current("_depot", id)) || { at: new Date().toISOString(), by: (req.user && req.user.name) || "" }, d = Object.assign({}, cur);
    DKEYS.forEach(k => { if (k in b && k !== "at" && k !== "by") d[k] = b[k]; });
    // Les descriptions reçues par le serveur ne sont jamais effacées par un appareil qui ne les a pas encore
    if (cur.props && !(b.props && b.props.length)) { d.props = cur.props; d.transcript = cur.transcript; d.wait = cur.wait || ""; if (!d.text) d.text = cur.text || ""; }
    if (cur.url && !b.url) d.url = cur.url;
    if (!d.client || !d.name) return res.status(400).json({ error: "Dépôt incomplet." });
    await put("_depot", id, d); res.json({ ok: true, item: Object.assign({ id }, d) });
  }));
  app.delete("/api/g-prod/drafts/:id", auth, wrap(async (req, res) => {
    const id = draftId(req.params.id); if (!id) return res.status(400).json({ error: "Dépôt inconnu." });
    await db.run("UPDATE docs SET deleted = 1, updated_at = ? WHERE col = '_depot' AND id = ?", [new Date().toISOString(), id]); res.json({ ok: true });
  }));

  // ---------- Messagerie Metricool dans les espaces clients (Matis, 07/12/2026) ----------
  // Messages privés et commentaires des réseaux du client, lus et répondus depuis l'appli (mêmes appels que le site Metricool).
  // « Nouveau » = statut PENDING de Metricool ; ouvrir une conversation la passe en READ, partout (Metricool compris).
  const INBOX_NETS = ["instagram", "facebook", "linkedin", "tiktok", "youtube"];
  const inboxCache = new Map();   // blog -> { at, items }
  const dateMC = s => { const d = new Date(String(s || "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2")); return isNaN(d) ? "" : d.toISOString(); };
  function normConv(c, net, kind) {
    const self = String(c.self || ""), parts = Array.isArray(c.participants) ? c.participants : [];
    const autres = parts.filter(x => String(x.id) !== self), moi = parts.find(x => String(x.id) === self);
    const base = { id: String(c.id), kind, network: net, status: String(c.status || ""), at: dateMC(c.lastUpdateTime || c.creationDate),
      who: (autres[0] || moi || {}).name || "", avatar: (autres[0] || {}).imageProfileUrl || "", recipient: String((autres[0] || {}).id || "") };
    if (kind === "message") base.messages = (c.messages || []).map(m => ({ id: String(m.id || ""), text: String(m.text || ""), at: dateMC(m.publicationDateTime), self: String(m.from) === self, media: (m.attachments || []).filter(x => typeof x === "string") }));
    else { const r = c.root || {}, e = r.element || {};
      base.post = { id: String(e.id || ""), text: String(e.text || "").slice(0, 600), link: String(e.link || ""), media: (e.mediaUrls || []).slice(0, 1) };
      base.objectId = String(r.id || "");
      const owner = String(e.owner && e.owner.id || self);
      const fil = [r, ...(Array.isArray(r.comments) ? r.comments : [])].filter(x => x && x.id && x.text);
      base.messages = fil.map(m => ({ id: String(m.id), text: String(m.text || ""), at: dateMC(m.creationDate || m.publicationDateTime), self: String(m.owner && m.owner.id || m.owner || m.from || "") === owner, who: String(m.userName || m.username || (m.from && m.from.name) || "") }));
    }
    base.last = (base.messages[base.messages.length - 1] || {}).text || "";
    return base;
  }
  async function inboxOf(blog, frais) {
    const hit = inboxCache.get(blog); if (!frais && hit && Date.now() - hit.at < 90000) return hit.items;
    const nets = (await netsOf(blog)).filter(n => INBOX_NETS.includes(n)), items = [], erreurs = [];
    // Tous les réseaux en même temps (avant : l'un après l'autre, 3 min pour les pastilles de tous les clients)
    const appels = []; for (const net of nets) for (const [ch, kind] of [["/v2/inbox/conversations", "message"], ["/v2/inbox/post-comments", "comment"]]) if (!(net === "youtube" && kind === "message")) appels.push([net, ch, kind]);   // YouTube : pas de messages privés (Metricool répond 500)
    await Promise.all(appels.map(async ([net, ch, kind]) => {
      try { const j = await mc("GET", ch, { blogId: blog, provider: net }); for (const c of ((j && j.data) || [])) items.push(normConv(c, net, kind)); }
      catch (e) { erreurs.push(net + " " + kind + " : " + String(e.message || e).slice(0, 120)); }
    }));
    items.sort((a, b) => b.at.localeCompare(a.at)); items.erreurs = erreurs;
    inboxCache.set(blog, { at: Date.now(), items }); return items;
  }
  const clientBlog = async name => { const b = await blogFor(String(name || "")); if (!b) throw Object.assign(new Error("Pas de marque Metricool pour ce client."), { status: 400 }); return b; };
  app.get("/api/g-inbox", auth, wrap(async (req, res) => {
    const blog = await clientBlog(req.query.client), items = await inboxOf(blog, req.query.frais === "1");
    res.json({ items: items.slice(0, 80), nouveaux: items.filter(x => x.status === "PENDING").length, erreurs: items.erreurs || [] });
  }));
  // Pastilles : nombre de conversations nouvelles par client. Calculées en fond toutes les 3 min (4 marques à la fois),
  // la route répond tout de suite avec le dernier calcul (Matis, 07/12/2026 : « tout actualisé en continu »).
  let pastilles = { at: 0, parClient: {}, enCours: null, ms: 0 };
  function calculePastilles() {
    if (pastilles.enCours || !process.env.METRICOOL_USER_TOKEN) return pastilles.enCours;
    const t0 = Date.now();
    pastilles.enCours = (async () => {
      const parClient = {}, cs = (await docsOf("clients")).filter(c => c.name && !c.archived); let k = 0;
      const un = async () => { while (k < cs.length) { const c = cs[k++]; const b = await blogFor(c.name).catch(() => ""); if (!b) continue;
        try { const n = (await inboxOf(b, true)).filter(x => x.status === "PENDING").length; if (n) parClient[c.name] = n; } catch (e) {} } };
      await Promise.all([un(), un(), un(), un()]);
      pastilles = { at: Date.now(), parClient, enCours: null, ms: Date.now() - t0 };
    })().catch(() => { pastilles.enCours = null; });
    return pastilles.enCours;
  }
  setTimeout(calculePastilles, 20000).unref();
  setInterval(calculePastilles, 180000).unref();
  app.get("/api/g-inbox-pastilles", auth, wrap(async (req, res) => {
    if (Date.now() - pastilles.at > 180000) calculePastilles();
    // Premier calcul après un redémarrage : on attend au plus 20 s, sinon réponse vide et pastilles au prochain passage
    if (!pastilles.at && pastilles.enCours) await Promise.race([pastilles.enCours, new Promise(ok => setTimeout(ok, 20000))]);
    res.json({ parClient: pastilles.parClient, at: pastilles.at ? new Date(pastilles.at).toISOString() : "", calcul_ms: pastilles.ms });
  }));
  const typeConv = k => k === "comment" ? "comment" : "message";
  app.post("/api/g-inbox/statut", auth, wrap(async (req, res) => {
    const b = req.body || {}, blog = await clientBlog(b.client), net = String(b.network || "").toLowerCase(), st = ["READ", "PENDING", "RESOLVED"].includes(b.status) ? b.status : "READ";
    if (!INBOX_NETS.includes(net) || !b.id) return res.status(400).json({ error: "Conversation inconnue." });
    await mc("PUT", "/v2/inbox/status", { blogId: blog }, { provider: net, conversationType: typeConv(b.kind), conversationId: String(b.id), status: st });
    const hit = inboxCache.get(blog); if (hit) { const x = hit.items.find(y => y.id === String(b.id)); if (x) x.status = st; }
    if (pastilles.parClient[b.client] && st !== "PENDING") { pastilles.parClient[b.client] = Math.max(0, pastilles.parClient[b.client] - 1); if (!pastilles.parClient[b.client]) delete pastilles.parClient[b.client]; }
    res.json({ ok: true });
  }));
  app.post("/api/g-inbox/repondre", auth, wrap(async (req, res) => {
    const b = req.body || {}, blog = await clientBlog(b.client), net = String(b.network || "").toLowerCase(), text = String(b.text || "").trim().slice(0, 1000);
    if (!INBOX_NETS.includes(net) || !text) return res.status(400).json({ error: "Réponse vide ou réseau inconnu." });
    if (b.kind === "comment") { if (!b.objectId) return res.status(400).json({ error: "Commentaire inconnu." }); await mc("POST", "/v2/inbox/post-comments", { blogId: blog }, { provider: net, text, objectId: String(b.objectId) }); }
    else { if (!b.id || !b.recipient) return res.status(400).json({ error: "Conversation inconnue." }); await mc("POST", "/v2/inbox/conversations", { blogId: blog }, { provider: net, text, recipient: String(b.recipient), conversationId: String(b.id) }); }
    inboxCache.delete(blog); res.json({ ok: true });
  }));

  // Réponses proposées par Claude (Matis, 07/12/2026 : « proposer des réponses automatiques, qu'on peut valider ou modifier »)
  // Réponses proposées (Matis, 07/12/2026 : « par le Mac mini ») : sans clé Claude payante, la demande part dans une file (_repq)
  // que le Mac mini de l'agence relève toutes les 10 s (outils-mac/descriptions/worker.js) et traite avec l'abonnement Claude.
  // Une demande par conversation et par dernier message : rouvrir la conversation redonne les mêmes propositions sans refaire le travail.
  const REP_SYSTEME = "Tu réponds, au nom d'une entreprise cliente de l'Agence Gacolet, aux messages privés et aux commentaires reçus sur ses réseaux sociaux. "
    + "Tu écris comme l'entreprise elle-même (jamais au nom de l'agence), au ton du client, en français, brièvement (une à trois phrases ; un commentaire public appelle une réponse plus courte qu'un message privé). "
    + "Règles : un émoji au plus, pas de tiret long, pas de formule toute faite, pas de marque d'écriture automatique, aucune promesse de prix, de délai ou de disponibilité, aucun chiffre inventé. "
    + "Si la demande appelle un devis ou des détails, invite à écrire ou appeler avec les coordonnées connues. Si le message est une prospection, une arnaque ou hors sujet, propose une réponse polie et courte ou rien.";
  const nettoieProps = l => (Array.isArray(l) ? l : []).map(x => String(x).trim().slice(0, 1000)).filter(Boolean).slice(0, 2);
  app.post("/api/g-inbox/proposer", auth, wrap(async (req, res) => {
    const b = req.body || {}, name = String(b.client || "").slice(0, 120), msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-8);
    const fil = msgs.map(m => (m.self ? name : (m.who || "La personne")) + " : " + String(m.text || "").slice(0, 600)).join("\n");
    if (!name || !fil) return res.status(400).json({ error: "Rien à quoi répondre." });
    const { fiche, strat } = await clientContext(name);
    const ctx = "Entreprise : " + name + "\nÀ retenir : " + (fiche.remember || "") + "\nCoordonnées : " + [fiche.tel, fiche.email, fiche.address].filter(Boolean).join(" · ") + "\n\nStratégie (extrait) :\n" + String(strat || "").slice(0, 3000);
    const quoi = b.kind === "comment" ? "Commentaire public sous la publication : « " + String((b.post && b.post.text) || "").slice(0, 400) + " »" : "Message privé";
    const demande = ctx + "\n\n" + quoi + " sur " + String(b.network || "") + ".\nÉchange :\n" + fil + "\n\nÉcris deux réponses possibles, différentes, à envoyer telles quelles.";
    if (!process.env.ANTHROPIC_API_KEY) {
      const cle = require("crypto").createHash("sha1").update(name + "|" + String(b.id || "") + "|" + fil).digest("hex").slice(0, 20), id = "r" + cle;
      const deja = await current("_repq", id);
      if (deja && deja.status === "done") return res.json({ propositions: deja.propositions || [] });
      if (!deja || deja.status === "error") await put("_repq", id, { client: name, texte: REP_SYSTEME + "\n\n" + demande, status: "wait", at: new Date().toISOString(), by: (req.user && req.user.name) || "" });
      return res.json({ queued: id, mac: Date.now() - workerSeen < 120000 });
    }
    const client = new Anthropic();
    const r = await client.beta.messages.create({
      model: "claude-opus-5-5", max_tokens: 1500, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system: REP_SYSTEME, output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object", properties: { propositions: { type: "array", items: { type: "string" } } }, required: ["propositions"], additionalProperties: false } } },
      messages: [{ role: "user", content: demande }],
    });
    if (r.stop_reason === "refusal") return res.status(422).json({ error: "Claude a refusé cette demande." });
    const txt = (r.content || []).filter(x => x.type === "text").map(x => x.text).join("");
    let props = []; try { props = JSON.parse(txt).propositions || []; } catch (e) { props = [txt]; }
    res.json({ propositions: nettoieProps(props) });
  }));
  app.get("/api/g-inbox/proposer/:id", auth, wrap(async (req, res) => {
    const q = await current("_repq", String(req.params.id)); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    res.json({ status: q.status, propositions: q.propositions || [], error: q.error || "", mac: Date.now() - workerSeen < 120000 });
  }));
  // Côté Mac mini : la file, la prise (pas de travail en double), le résultat
  app.get("/api/g-inbox/file", macAuth, wrap(async (req, res) => {
    if (req.get("x-desc-key")) workerSeen = Date.now();
    const list = (await docsOf("_repq")).filter(q => q.status === "wait" || (q.status === "run" && Date.now() - Date.parse(q.runAt || 0) > 300000))
      .filter(q => Date.now() - Date.parse(q.at || 0) < 6 * 3600000).sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(0, 10);
    res.json({ items: list.map(q => ({ id: q.id, client: q.client, texte: q.texte })) });
  }));
  app.post("/api/g-inbox/file/:id/claim", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id), q = await current("_repq", id); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    if (q.status === "done" || (q.status === "run" && Date.now() - Date.parse(q.runAt || 0) < 300000)) return res.status(409).json({ error: "Déjà prise." });
    await put("_repq", id, Object.assign(q, { status: "run", runAt: new Date().toISOString() })); res.json({ ok: true });
  }));
  app.post("/api/g-inbox/file/:id", macAuth, wrap(async (req, res) => {
    const id = String(req.params.id), q = await current("_repq", id); if (!q) return res.status(404).json({ error: "Demande introuvable." });
    if ((req.body || {}).error) { await put("_repq", id, Object.assign(q, { status: "error", error: String(req.body.error).slice(0, 300) })); return res.json({ ok: true }); }
    const props = nettoieProps((req.body || {}).propositions); if (!props.length) return res.status(400).json({ error: "Aucune proposition." });
    await put("_repq", id, Object.assign(q, { status: "done", propositions: props, doneAt: new Date().toISOString() })); res.json({ ok: true });
  }));

  // Programmation dans Metricool (Instagram et Facebook) ; le média est servi par l'appli à une adresse publique impossible à deviner
  app.post("/api/g-prod/schedule", auth, wrap(async (req, res) => {
    const b = req.body || {}, name = String(b.client || ""), blog = await blogFor(name);
    if (!blog) return res.status(400).json({ error: "Pas de marque Metricool connue pour " + name + "." });
    const base = (req.get("x-forwarded-proto") || req.protocol) + "://" + req.get("host"), out = [];
    // Mode : « draft » = brouillon Metricool ; « review » = brouillon soumis au client dans son espace (À valider), programmé tout seul quand il valide ; « publish » = programmé
    const mode = ["draft", "review", "publish"].includes(b.mode) ? b.mode : "review";
    let aValider = 0;   // publications soumises au client : une seule notification à la fin du dépôt (Matis, 04/12/2026)
    // « Envoyer en validation » = vérification Metricool (Matis, 07/12/2026 : les clients n'ont pas encore l'appli) :
    // le courriel de la fiche client est relecteur externe, Metricool lui envoie le lien de validation ; une fois validée, elle part toute seule.
    // Fiche sans courriel : brouillon, comme avant, avec un avertissement.
    const relecteur = mode === "review" ? relecteurDe((await docsOf("clients")).find(c => norm(c.name) === norm(name))) : "";
    for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 20)) {
      const url = String(it.url || ""); if (!/^\/f\/[a-f0-9]{32}(\.[a-z0-9]{1,7})?$/.test(url)) { out.push({ ok: false, id: it.id || "", error: "Fichier invalide." }); continue; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date || "") || !/^\d{2}:\d{2}$/.test(it.time || "")) { out.push({ ok: false, id: it.id || "", error: "Date ou heure invalide." }); continue; }
      // Type choisi dans le Dépôt (publication, réel, story) et réseaux cochés parmi ceux reliés à la marque
      const video = it.kind === "video", type = ["post","reel","story"].includes(it.type) ? it.type : video ? "reel" : "post", okNets = await netsOf(blog);
      let nets = (Array.isArray(it.networks) && it.networks.length ? it.networks : ["instagram", "facebook"]).filter(x => okNets.includes(x));
      if (type === "story") nets = nets.filter(x => x === "instagram" || x === "facebook");   // la story n'existe que sur Instagram et Facebook
      if (!video) nets = nets.filter(x => x !== "youtube");                                   // YouTube : vidéo seulement
      if (type === "reel" && !video) { out.push({ ok: false, id: it.id || "", error: "Un réel demande une vidéo." }); continue; }
      if (!nets.length) { out.push({ ok: false, id: it.id || "", error: "Aucun réseau possible pour ce type de publication." }); continue; }
      const T = type === "story" ? "STORY" : type === "reel" ? "REEL" : "POST", text = String(it.text || "").slice(0, 2200);
      const info = { publicationDate: { dateTime: it.date + "T" + it.time + ":00", timezone: "Europe/Paris" }, text: type === "story" ? "" : text, providers: nets.map(network => ({ network })),
        media: [base + url], autoPublish: true, draft: mode === "draft" || (mode === "review" && !relecteur), shortener: false, descendants: [], firstCommentText: "", hasNotReadNotes: false, mediaAltText: [], smartLinkData: { ids: [] } };
      if (mode === "review" && relecteur) info.postApprovalData = verifMetricool(relecteur);
      if (nets.includes("instagram")) info.instagramData = { type: T, showReelOnFeed: true };
      if (nets.includes("facebook")) info.facebookData = { type: T };
      if (nets.includes("tiktok")) info.tiktokData = { privacyOption: "PUBLIC_TO_EVERYONE", disableComment: false, disableDuet: false, disableStitch: false };
      if (nets.includes("linkedin")) info.linkedinData = { type: "post", previewIncluded: true };
      if (nets.includes("youtube")) info.youtubeData = { title: (text.split("\n").find(l => l.trim() && !l.trim().startsWith("#")) || it.name || "Vidéo").replace(/#\S+/g, "").trim().slice(0, 100), type: "short", privacy: "public", madeForKids: false };
      try { const r = await mc("POST", "/v2/scheduler/posts", { blogId: blog }, info); const id = r && (r.id || (r.data && r.data.id));
        // Miniature préparée tout de suite : la carte du client s'affiche sans attendre
        if (id && app.locals.warmThumbs) { try { app.locals.warmThumbs([{ media: [{ url, video }] }]); } catch (e) {} }
        if (mode === "review" && id) { aValider++; await put("_prodrev", "mc" + id, { blog, client: name, at: new Date().toISOString() }); try { require("./metricool").forget(blog); } catch (e) {} }
        if (id) { await put("_purge", url.slice(3).replace(/\W/g, "_"), { file: url.slice(3), blog, post: String(id), date: it.date, at: new Date().toISOString() }); setTimeout(purgeFiles, 30000).unref(); }
        // Fiche du contenu choisie dans le Dépôt : Chez le client (validation client) ou Programmée, date de publication fixée (Matis, 01/12/2026)
        if (id && fiches) { try { const fid = await fiches.deposee(/^[\w.-]{1,120}$/.test(String(it.fiche || "")) ? String(it.fiche) : "", { mode, date: it.date, client: name, name: it.name, mcId: id, by: req.user && req.user.name });
          if (fid) await put("_fsuivi", fid, { fiche: fid, blog, post: String(id), file: url.slice(3), date: it.date, at: new Date().toISOString() }); } catch (e) { console.error("fiche du Dépôt", e); } }
        const did = draftId(it.id); if (did) await db.run("UPDATE docs SET deleted = 1, updated_at = ? WHERE col = '_depot' AND id = ?", [new Date().toISOString(), did]);
        out.push({ ok: true, id: it.id || "", date: it.date, time: it.time, mode, ...(mode === "review" ? (relecteur ? { relecteur } : { avertissement: "Pas de courriel dans la fiche client de " + name + " : publication mise en brouillon dans Metricool, sans envoi au client." }) : {}) }); }
      catch (e) { out.push({ ok: false, id: it.id || "", error: e.message }); }
    }
    if (aValider && app.locals.pushClient) { try { const cs = await db.all("SELECT id, name, metricool_blog_id FROM clients WHERE active = 1"), c = cs.find(x => String(x.metricool_blog_id) === String(blog)) || cs.find(x => norm(x.name) === norm(name));
      if (c) app.locals.pushClient(c.id, { title: "Agence Gacolet", body: aValider > 1 ? aValider + " nouvelles publications attendent votre accord." : "Une nouvelle publication attend votre accord.", url: "/#valider", tag: "valider", type: "valider" }).catch(() => {}); } catch (e) {} }
    res.json({ results: out });
  }));

  // Le serveur n'est qu'un intermédiaire : dès que Metricool a sa propre copie du média (static.metricool.com), on supprime la nôtre
  const fsP = require("fs"), pathP = require("path");
  async function purgeFiles() {
    if (!upDir || !process.env.METRICOOL_USER_TOKEN) return;
    // Bug du 01/12/2026 : une publication retouchée dans Metricool (date, type, envoi en validation) change de numéro.
    // L'ancienne règle « numéro introuvable depuis 3 jours = supprimée » effaçait alors le fichier encore utilisé, et rien ne partait.
    // Désormais on regarde toutes les publications de la marque (30 jours avant, 180 jours après) : tant qu'une publication
    // non publiée pointe vers notre fichier, il reste sur le serveur, quel que soit son numéro.
    const byBlog = new Map(), iso = d => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    const postsOf = async blog => { if (byBlog.has(blog)) return byBlog.get(blog);
      const a = new Date(Date.now() - 30 * 86400000), b = new Date(Date.now() + 180 * 86400000);
      const j = await mc("GET", "/v2/scheduler/posts", { blogId: blog, start: iso(a) + "T00:00:00", end: iso(b) + "T23:59:59", timezone: "Europe/Paris" });
      const arr = Array.isArray(j) ? j : (j && j.data) || []; byBlog.set(blog, arr); return arr; };
    for (const q of (await docsOf("_purge")).filter(q => !q.done)) {
      const fn = pathP.basename(q.file || ""), f = pathP.join(upDir, fn), age = Date.now() - Date.parse(q.at || 0);
      let all; try { all = await postsOf(q.blog); } catch (e) { continue; }
      const post = all.find(x => String(x.id) === q.post) || null;
      const users = all.filter(x => (x.media || []).some(u => String(u).endsWith("/f/" + fn)));
      const live = users.filter(x => !((x.providers || []).length && x.providers.every(p => p.status === "PUBLISHED")));
      if (live.length) continue;   // encore attendu par Metricool : on garde
      const copied = post && (post.media || []).length && post.media.every(u => /^https:\/\/static\.metricool\.com\//.test(u));
      const published = users.length > 0;                           // toutes les publications qui s'en servaient sont parties
      const gone = !post && !users.length && age > 30 * 86400000;   // plus aucune publication ne s'en sert depuis 30 jours
      if (!copied && !published && !gone) continue;
      try { fsP.unlinkSync(f); } catch (e) {}
      await put("_purge", q.id, Object.assign({}, q, { id: undefined, done: true, doneAt: new Date().toISOString(), why: copied ? "copie Metricool" : published ? "publiée" : "publication introuvable" }));
    }
  }
  // Fichiers déposés mais jamais programmés : supprimés du serveur 30 jours après le dépôt (seulement ceux du Dépôt, repérés par leur demande de description)
  async function purgeStale() {
    if (!upDir) return; const lim = Date.now() - 30 * 86400000, done = new Set((await docsOf("_purge")).map(q => q.file));
    for (const q of await docsOf("_descq")) {
      const fn = String(q.url || "").replace(/^\/f\//, ""); if (!fn || q.purged || done.has(fn) || Date.parse(q.at || 0) > lim) continue;
      try { fsP.unlinkSync(pathP.join(upDir, pathP.basename(fn))); } catch (e) {}
      await put("_descq", q.id, Object.assign({}, q, { id: undefined, purged: new Date().toISOString() }));
    }
  }
  // Suivi des fiches envoyées par le Dépôt : validée par le client dans Metricool = Programmée, partie sur tous les réseaux = Publiée
  async function suiviFiches() {
    if (!fiches || !process.env.METRICOOL_USER_TOKEN) return;
    const iso = d => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), byBlog = new Map();
    for (const q of (await docsOf("_fsuivi")).filter(q => !q.done)) {
      if (!byBlog.has(q.blog)) { try { const a = new Date(Date.now() - 30 * 86400000), b = new Date(Date.now() + 180 * 86400000);
        const j = await mc("GET", "/v2/scheduler/posts", { blogId: q.blog, start: iso(a) + "T00:00:00", end: iso(b) + "T23:59:59", timezone: "Europe/Paris" }); byBlog.set(q.blog, Array.isArray(j) ? j : (j && j.data) || []); } catch (e) { continue; } }
      const all = byBlog.get(q.blog), fn = String(q.file || "");
      // Le numéro change quand la publication est retouchée dans Metricool : on la retrouve aussi par son fichier
      const post = all.find(x => String(x.id) === q.post) || all.find(x => fn && (x.media || []).some(u => String(u).endsWith("/f/" + fn)));
      if (!post) { if (Date.now() - Date.parse(q.at || 0) > 60 * 86400000) await put("_fsuivi", q.id, Object.assign({}, q, { id: undefined, done: true, why: "introuvable" })); continue; }
      if (String(post.id) !== q.post) await put("_fsuivi", q.id, Object.assign({}, q, { id: undefined, post: String(post.id) }));
      const pubDate = String((post.publicationDate && post.publicationDate.dateTime) || q.date || "").slice(0, 10);
      if ((post.providers || []).length && post.providers.every(p => p.status === "PUBLISHED")) { await fiches.metricool(q.fiche, "publiee", pubDate); await put("_fsuivi", q.id, Object.assign({}, q, { id: undefined, done: true, why: "publiée" })); }
      else if (post.draft === false) await fiches.metricool(q.fiche, "programmee", pubDate);
    }
  }
  setInterval(() => suiviFiches().catch(e => console.error("suivi des fiches", e.message)), 10 * 60000).unref();
  // Rushs reliés à Metricool (Matis, 05/12/2026 : « que ce soit bien relié constamment à Metricool pour que ce soit à jour »).
  // Toutes les 10 minutes : chaque réel publié dans Metricool qui n'est relié à aucun rush fait passer en « Posté »
  // le plus ancien rush prêt du client (monté, ou tâche de montage cochée), tourné avant la publication.
  // Le rush garde le numéro de la publication (mcPostId) : une publication ne sert qu'une fois ; on peut le remettre à la main.
  const nzc = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  async function suiviRushs() {
    if (!process.env.METRICOOL_USER_TOKEN) return;
    const iso = d => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), debut = iso(new Date(Date.now() - 45 * 86400000)), fin = iso(new Date());
    const clients = (await db.all("SELECT name, metricool_blog_id FROM clients WHERE active = 1 AND metricool_blog_id <> ''")) || [];
    const [rushes, tasks, suivis, idees] = await Promise.all(["rushes", "tasks", "_fsuivi", "idees"].map(docsOf));
    // Publication du Dépôt : réservée seulement si sa fiche est reliée à un rush (la fiche le passera en « Posté »).
    // Sinon elle compte comme les autres (Matis, 07/12/2026 : « Prêt à poster » gardait des réels déjà postés).
    const ficheAvecRush = new Set(idees.filter(f => f.rushId).map(f => String(f.id)));
    const pris = new Set(rushes.map(r => String(r.mcPostId || "")).concat(suivis.filter(q => ficheAvecRush.has(String(q.fiche || ""))).map(q => String(q.post || ""))).filter(Boolean));
    const fait = new Set(tasks.filter(t => t.done && t.rushId).map(t => t.rushId));
    for (const c of clients) {
      let arr; try { const j = await mc("GET", "/v2/scheduler/posts", { blogId: c.metricool_blog_id, start: debut + "T00:00:00", end: fin + "T23:59:59", timezone: "Europe/Paris" }); arr = Array.isArray(j) ? j : (j && j.data) || []; } catch (e) { continue; }
      const nets = p => (p.providers || []).map(x => x.network), main = arr.some(p => nets(p).includes("instagram")) ? "instagram" : "";
      const reels = arr.filter(p => { if (p.draft) return false; const ig = p.instagramData || {}, fb = p.facebookData || {};
        if (ig.type === "STORY" || fb.type === "STORY") return false;
        const prov = (p.providers || []).find(x => !main || x.network === main); if (!prov || prov.status !== "PUBLISHED") return false;
        const t = ig.type || fb.type; return t === "REEL" || t === "TRIAL_REEL" || (!t && (p.media || []).some(u => /\.(mp4|mov|webm)(\?|$)/i.test(u))); })
        .filter(p => !pris.has(String(p.id))).map(p => ({ id: String(p.id), d: String((p.publicationDate && p.publicationDate.dateTime) || "").slice(0, 10) })).filter(p => p.d).sort((a, b) => a.d.localeCompare(b.d));
      if (!reels.length) continue;
      const k = nzc(c.name), prets = rushes.filter(r => nzc(r.client) === k && r.kind !== "reel" && r.status !== "Posté" && (r.status === "Monté" || fait.has(r.id)))
        .sort((a, b) => String(a.shotAt || "").localeCompare(String(b.shotAt || "")));
      for (const p of reels) {
        const i = prets.findIndex(r => !r.shotAt || String(r.shotAt).slice(0, 10) <= p.d); if (i < 0) continue;
        const r = prets.splice(i, 1)[0], before = await current("rushes", r.id); if (!before || before.status === "Posté") continue;
        const after = Object.assign({}, before, { status: "Posté", postedAt: p.d, mcPostId: p.id, updatedAt: new Date().toISOString(), updatedBy: "Metricool" });
        await put("rushes", r.id, after); pris.add(p.id);
        if (fiches && fiches.apres) await fiches.apres("rushes", r.id, before, after, "Metricool");
      }
    }
  }
  // Banc d'essai Metricool (Matis, 06/12/2026 : « comme si 300 personnes l'utilisaient ») : en lecture seulement,
  // pose n fois la question de l'écran « À valider » (publications prévues des 45 prochains jours) sur les marques reliées,
  // par paquets simultanés, et mesure temps de réponse et erreurs. Ne crée, ne modifie et ne publie rien chez Metricool.
  let BANC = null;
  app.post("/api/g-essai-metricool", auth, wrap(async (req, res) => {
    if (!process.env.METRICOOL_USER_TOKEN) return res.status(400).json({ error: "La clé Metricool n'est pas sur le serveur." });
    if (BANC && !BANC.fin) return res.json(BANC);
    const n = Math.min(Math.max(Number(req.body && req.body.n) || 300, 1), 500), par = Math.min(Math.max(Number(req.body && req.body.par) || 10, 1), 30);
    const blogs = [...new Set(pubPlan.map(x => String(x[1] || "")).concat((await db.all("SELECT metricool_blog_id b FROM clients WHERE active = 1 AND metricool_blog_id <> ''")).map(r => String(r.b))).filter(Boolean))];
    if (!blogs.length) return res.status(400).json({ error: "Aucune marque Metricool reliée." });
    const iso = d => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), a = iso(new Date()), b = iso(new Date(Date.now() + 45 * 86400000));
    BANC = { n, par, marques: blogs.length, debut: new Date().toISOString(), fin: "", faits: 0, ok: 0, erreurs: {}, temps: [] };
    res.json(BANC);
    const B = BANC; let k = 0;
    const un = async () => { while (k < n) { const blog = blogs[k++ % blogs.length], t0 = Date.now();
      try { await mc("GET", "/v2/scheduler/posts", { blogId: blog, start: a + "T00:00:00", end: b + "T23:59:59", timezone: "Europe/Paris" }); B.ok++; }
      catch (e) { const m = String(e.message || e).slice(0, 80); B.erreurs[m] = (B.erreurs[m] || 0) + 1; }
      B.temps.push(Date.now() - t0); B.faits++; } };
    Promise.all(Array.from({ length: par }, un)).then(() => { B.fin = new Date().toISOString(); }).catch(() => { B.fin = new Date().toISOString(); });
  }));
  // Banc d'essai des décisions (Matis, 06/12/2026 : « tester aussi le fait qu'ils valident ou demandent des modifs »,
  // « sur la marque Gabriel Nicolet, semaine prochaine pour ne rien poster par erreur, en retirant tout après »,
  // puis « fiable et sans erreur ») :
  // 1. crée des brouillons « à valider » datés du 11 et 12/12 sur la seule marque Gabriel, comme le Dépôt ;
  // 2. rejoue n décisions (validé / modification) par paquets simultanés, avec le même circuit que /api/decision
  //    (enregistrement, lecture du planning, passage du brouillon en programmé), sans message ni notification ;
  // 3. supprime les publications d'essai, retrouvées par leur texte (leur numéro change à chaque modification),
  //    jusqu'à 3 passages, puis vérifie qu'il n'en reste aucune. Ce qui résiste repasse en brouillon (un brouillon ne part jamais).
  // Mode « un » : une seule publication créée, lue puis supprimée, pour vérifier le circuit avant l'essai complet.
  const BLOG_ESSAI = "6875110", TEXTE_ESSAI = "ESSAI AUTOMATIQUE AGENCE GACOLET - NE PAS PUBLIER";
  const pause = ms => new Promise(ok => setTimeout(ok, ms));
  let BANCD = null;
  async function essaisPresents() {
    const j = await mc("GET", "/v2/scheduler/posts", { blogId: BLOG_ESSAI, start: "2026-12-07T00:00:00", end: "2027-01-31T23:59:59", timezone: "Europe/Paris" });
    return (Array.isArray(j) ? j : (j && j.data) || []).filter(x => String(x.text || "").startsWith(TEXTE_ESSAI));
  }
  async function nettoieEssai() {
    const journal = { supprimees: 0, refus: [], brouillon: 0 };
    for (let passe = 0; passe < 3; passe++) {
      const l = await essaisPresents(); if (!l.length) break;
      for (const x of l) {
        try { await mc("DELETE", "/v2/scheduler/posts/" + x.id, { blogId: BLOG_ESSAI }); journal.supprimees++; }
        catch (e) { journal.refus.push(String(e.message || e).slice(0, 120)); }
        await pause(300);
      }
      await pause(1500);
    }
    let restes = await essaisPresents();
    for (const x of restes.filter(x => !x.draft)) {
      try { await mc("PUT", "/v2/scheduler/posts/" + x.id, { blogId: BLOG_ESSAI }, Object.assign({}, x, { draft: true })); journal.brouillon++; } catch (e) { journal.refus.push("brouillon : " + String(e.message || e).slice(0, 100)); }
    }
    if (journal.brouillon) restes = await essaisPresents();
    try { await db.run("DELETE FROM decisions WHERE post_title = ?", ["Essai automatique"]); } catch (e) {}
    try { for (const r of await db.all("SELECT id, data FROM docs WHERE col = '_prodrev' AND deleted = 0")) { if (String(r.data || "").includes('"client":"Essai"')) await db.run("UPDATE docs SET deleted = 1 WHERE col = '_prodrev' AND id = ?", [r.id]); } } catch (e) {}
    require("./metricool").forget(BLOG_ESSAI);
    return Object.assign(journal, { restes: restes.map(x => ({ id: String(x.id), texte: x.text, brouillon: !!x.draft, date: x.publicationDate && x.publicationDate.dateTime })) });
  }
  // Serveur redémarré pendant un essai : ménage au démarrage (une seule lecture si rien ne traîne)
  setTimeout(async () => { try { if (process.env.METRICOOL_USER_TOKEN && (await essaisPresents()).length) await nettoieEssai(); } catch (e) { console.error("ménage des essais", e.message); } }, 90000).unref();

  function infoEssai(base, nets, jour, h, k) {
    const info = { publicationDate: { dateTime: jour + "T" + h + ":00", timezone: "Europe/Paris" }, text: TEXTE_ESSAI + " " + k, providers: nets.map(network => ({ network })),
      media: [base + "/icon-512.png"], autoPublish: true, draft: true, shortener: false, descendants: [], firstCommentText: "", hasNotReadNotes: false, mediaAltText: [], smartLinkData: { ids: [] } };
    if (nets.includes("instagram")) info.instagramData = { type: "POST", showReelOnFeed: true };
    if (nets.includes("facebook")) info.facebookData = { type: "POST" };
    return info;
  }

  app.post("/api/g-essai-nettoyage", auth, wrap(async (req, res) => {
    if (!process.env.METRICOOL_USER_TOKEN) return res.status(400).json({ error: "La clé Metricool n'est pas sur le serveur." });
    res.json(await nettoieEssai());
  }));

  app.post("/api/g-essai-decisions", auth, wrap(async (req, res) => {
    if (!process.env.METRICOOL_USER_TOKEN) return res.status(400).json({ error: "La clé Metricool n'est pas sur le serveur." });
    if (BANCD && !BANCD.fin) return res.json({ deja: true });
    const M = require("./metricool"), base = (req.get("x-forwarded-proto") || req.protocol) + "://" + req.get("host");
    const nets = (await netsOf(BLOG_ESSAI)).filter(x => x === "instagram" || x === "facebook");
    // Mode « verification » : publications d'essai envoyées « en vérification » dans Metricool (créées à part).
    // La 1re est validée, la 2e refusée avec une note, par le même code que la décision du client ; on relit leur état, puis ménage.
    if (req.body && req.body.mode === "verification") {
      const out = { essais: [] };
      M.forget(BLOG_ESSAI);
      const vus = await M.fetchScheduled(BLOG_ESSAI, 14);
      const bruts = (await essaisPresents()).filter(x => x.postApprovalData && x.postApprovalData.approvalStatus === "pending");
      out.trouvees = bruts.length;
      for (let i = 0; i < Math.min(2, bruts.length); i++) {
        const b = bruts[i], pid = "mc" + b.id, v = vus.find(x => x.id === pid), statut = i === 0 ? "ok" : "mod", t0 = Date.now();
        const e = { id: String(b.id), decision: statut, review_lue: !!(v && v.review) };
        try { e.reporte = v && v.review ? await M.reviewDecision(BLOG_ESSAI, pid, v.review, statut, "Essai automatique : changer le texte") : false; } catch (er) { e.erreur = String(er.message || er).slice(0, 150); }
        e.ms = Date.now() - t0; out.essais.push(e);
      }
      await pause(2000);
      const apres = await essaisPresents();
      for (const e of out.essais) { const x = apres.find(y => String(y.uuid) === String((bruts.find(b => String(b.id) === e.id) || {}).uuid)); e.etat_metricool = x && x.postApprovalData ? x.postApprovalData.approvalStatus : x ? "sans vérification" : "introuvable"; e.brouillon = x ? !!x.draft : null; }
      out.menage = await nettoieEssai();
      return res.json(out);
    }
    if ((await essaisPresents()).length) return res.status(409).json({ error: "Des publications d'essai traînent encore : lancer d'abord le nettoyage." });
    // Essai de l'envoi en vérification Metricool : une publication d'essai, relecteur = courriel de l'agence, relue puis supprimée
    if (req.body && req.body.mode === "envoi-verif") {
      const info = infoEssai(base, nets, "2026-12-20", "21:00", "V"); info.draft = false; info.postApprovalData = verifMetricool("agencegacolet@gmail.com");
      const out = {}; try { const r = await mc("POST", "/v2/scheduler/posts", { blogId: BLOG_ESSAI }, info); out.id = String((r && (r.id || (r.data && r.data.id))) || ""); } catch (e) { out.erreur = String(e.message || e).slice(0, 400); return res.json(out); }
      await pause(1500); const vu = (await essaisPresents()).find(x => String(x.id) === out.id);
      out.lu = !!vu; out.brouillon = vu ? !!vu.draft : null; out.verification = vu && vu.postApprovalData ? { statut: vu.postApprovalData.approvalStatus, critere: vu.postApprovalData.approvalCriteria, relecteurs: (vu.postApprovalData.approvalEvents || []).map(e => e.reviewerMail + " " + e.status) } : null;
      if (!(req.body && req.body.garder)) out.menage = await nettoieEssai();
      return res.json(out);
    }
    // Essai d'une seule publication : création, lecture, suppression, contrôle
    if (req.body && req.body.mode === "un") {
      const out = { reseaux: nets }; let t0 = Date.now();
      const r = await mc("POST", "/v2/scheduler/posts", { blogId: BLOG_ESSAI }, infoEssai(base, nets, "2026-12-12", "21:00", "U")), id = r && (r.id || (r.data && r.data.id));
      out.creation_ms = Date.now() - t0; out.id = String(id || "");
      t0 = Date.now(); const vu = (await essaisPresents()).find(x => String(x.id) === String(id)); out.lecture_ms = Date.now() - t0; out.lu = !!vu; out.brouillon = !!(vu && vu.draft);
      t0 = Date.now(); try { await mc("DELETE", "/v2/scheduler/posts/" + id, { blogId: BLOG_ESSAI }); out.suppression = "ok"; } catch (e) { out.suppression = String(e.message || e).slice(0, 200); }
      out.suppression_ms = Date.now() - t0; await pause(1500);
      out.restes = (await essaisPresents()).length;
      if (out.restes) out.menage = await nettoieEssai();
      return res.json(out);
    }
    const n = Math.min(Math.max(Number(req.body && req.body.n) || 300, 1), 500), par = Math.min(Math.max(Number(req.body && req.body.par) || 10, 1), 30), nb = Math.min(Math.max(Number(req.body && req.body.posts) || 20, 1), 40);
    const cl = await db.one("SELECT id FROM clients WHERE metricool_blog_id = ?", [BLOG_ESSAI]).catch(() => null);
    BANCD = { etape: "création", n, par, posts: nb, crees: 0, ids: [], faits: 0, ok: 0, programmes: 0, erreurs: {}, temps: [], creation_ms: [], debut: new Date().toISOString(), fin: "", menage: null };
    res.json({ lance: true, n, par, posts: nb, reseaux: nets });
    const B = BANCD, err = e => { const m = String(e.message || e).slice(0, 90); B.erreurs[m] = (B.erreurs[m] || 0) + 1; };
    try {
      for (let i = 0; i < nb; i++) {
        const jour = i % 2 ? "2026-12-12" : "2026-12-11", h = String(10 + (i % 10)).padStart(2, "0") + ":" + (i % 2 ? "30" : "00"), t0 = Date.now();
        try { const r = await mc("POST", "/v2/scheduler/posts", { blogId: BLOG_ESSAI }, infoEssai(base, nets, jour, h, i + 1)), id = r && (r.id || (r.data && r.data.id));
          if (id) { B.ids.push({ id: String(id), date: jour }); B.crees++; await put("_prodrev", "mc" + id, { blog: BLOG_ESSAI, client: "Essai", at: new Date().toISOString() }); } }
        catch (e) { err(e); }
        B.creation_ms.push(Date.now() - t0); await pause(250);
      }
      M.forget(BLOG_ESSAI);
      B.etape = "décisions";
      let k = 0;
      const un = async () => { while (k < n && B.ids.length) { const i = k++, p = B.ids[i % B.ids.length], statut = i % 3 === 2 ? "mod" : "ok", pid = "mc" + p.id, t0 = Date.now();
        try {
          if (cl) await db.run("INSERT INTO decisions (client_id, post_id, post_title, post_date, status, note, user_id, created_at) VALUES (?,?,?,?,?,?,?,?)", [cl.id, pid, "Essai automatique", p.date, statut, statut === "mod" ? "Essai : changer le texte" : "", 0, new Date().toISOString()]);
          const vu = (await M.fetchScheduled(BLOG_ESSAI)).find(x => x.id === pid);
          if (vu && vu.review) await M.reviewDecision(BLOG_ESSAI, pid, vu.review, statut, "Essai");
          if (statut === "ok") { const rv = await db.one("SELECT data FROM docs WHERE col = '_prodrev' AND id = ? AND deleted = 0", [pid]);
            if (rv) { const ok = await M.publishDraft(BLOG_ESSAI, pid, p.date); if (ok) { B.programmes++; await db.run("UPDATE docs SET deleted = 1 WHERE col = '_prodrev' AND id = ?", [pid]); } else err(new Error("passage en programmé refusé")); } }
          B.ok++;
        } catch (e) { err(e); }
        B.temps.push(Date.now() - t0); B.faits++; } };
      await Promise.all(Array.from({ length: par }, un));
    } catch (e) { err(e); }
    B.etape = "nettoyage"; await pause(2000);
    try { B.menage = await nettoieEssai(); } catch (e) { err(e); }
    B.etape = "fini"; B.fin = new Date().toISOString();
  }));
  app.get("/api/g-essai-decisions", auth, wrap(async (req, res) => {
    if (!BANCD) return res.json({ rien: true });
    const t = [...BANCD.temps].sort((x, y) => x - y), q = p => t.length ? t[Math.min(t.length - 1, Math.floor(p * t.length))] : 0, c = BANCD.creation_ms;
    res.json({ etape: BANCD.etape, publications_creees: BANCD.crees + "/" + BANCD.posts, creation_moyenne_ms: c.length ? Math.round(c.reduce((a, b) => a + b, 0) / c.length) : 0,
      decisions: BANCD.faits + "/" + BANCD.n, reussies: BANCD.ok, passees_en_programme: BANCD.programmes, erreurs: BANCD.erreurs,
      median_ms: q(0.5), p95_ms: q(0.95), pire_ms: t[t.length - 1] || 0, menage: BANCD.menage, duree_s: Math.round(((BANCD.fin ? new Date(BANCD.fin) : new Date()) - new Date(BANCD.debut)) / 1000) });
  }));

  app.get("/api/g-essai-metricool", auth, wrap(async (req, res) => {
    if (!BANC) return res.json({ rien: true });
    const t = [...BANC.temps].sort((x, y) => x - y), q = p => t.length ? t[Math.min(t.length - 1, Math.floor(p * t.length))] : 0;
    const duree = ((BANC.fin ? new Date(BANC.fin) : new Date()) - new Date(BANC.debut)) / 1000;
    res.json({ n: BANC.n, simultanes: BANC.par, marques: BANC.marques, faits: BANC.faits, ok: BANC.ok, erreurs: BANC.erreurs, fini: !!BANC.fin, duree_s: Math.round(duree),
      median_ms: q(0.5), p95_ms: q(0.95), pire_ms: t[t.length - 1] || 0, par_seconde: duree ? Math.round(BANC.faits / duree * 10) / 10 : 0 });
  }));

  setInterval(() => suiviRushs().catch(e => console.error("suivi des rushs", e.message)), 10 * 60000).unref();
  setTimeout(() => suiviRushs().catch(e => console.error("suivi des rushs", e.message)), 60000).unref();
  setInterval(() => purgeStale().catch(() => {}), 6 * 3600000).unref();
  setInterval(() => purgeFiles().catch(() => {}), 120000).unref();
  setTimeout(() => purgeFiles().catch(() => {}), 20000).unref();

  // Clé Claude (propositions de description)
  // Remise en place d'un fichier du Dépôt effacé par erreur, sous son nom d'origine (Metricool pointe encore dessus) : envoi depuis le Mac
  app.put("/api/g-prod/restore/:fn", macAuth, (req, res) => {
    const fn = pathP.basename(String(req.params.fn || ""));
    if (!upDir || !/^[a-f0-9]{32}\.[a-z0-9]{1,7}$/.test(fn)) return res.status(400).json({ error: "Nom refusé." });
    const dest = pathP.join(upDir, fn); if (fsP.existsSync(dest)) return res.status(409).json({ error: "Déjà présent." });
    const tmp = dest + ".part", w = fsP.createWriteStream(tmp);
    req.pipe(w); w.on("finish", async () => { fsP.renameSync(tmp, dest);
      // Suivi de purge rouvert : le fichier sera effacé normalement une fois la publication partie
      try { for (const q of (await db.all("SELECT id, data FROM docs WHERE col = '_purge' AND deleted = 0", [])).map(r => Object.assign({ id: r.id }, JSON.parse(r.data || "{}"))).filter(q => q.file === fn))
        await put("_purge", q.id, Object.assign({}, q, { id: undefined, done: false, why: undefined, restoredAt: new Date().toISOString() })); } catch (e) {}
      res.json({ ok: true, size: fsP.statSync(dest).size }); });
    w.on("error", e => res.status(500).json({ error: e.message }));
  });
  // Bouton « Supprimer » du Dépôt : efface du serveur un fichier déposé et pas encore envoyé à Metricool
  app.post("/api/g-prod/delete", auth, wrap(async (req, res) => {
    const fn = pathP.basename(String((req.body || {}).url || "").replace(/^\/f\//, ""));
    if (!/^[a-f0-9]{32}(\.[a-z0-9]{1,7})?$/.test(fn)) return res.status(400).json({ error: "Fichier inconnu." });
    if ((await docsOf("_purge")).some(q => q.file === fn && !q.done)) return res.status(409).json({ error: "Ce fichier est déjà programmé dans Metricool : supprime la publication là-bas." });
    if (upDir) { try { fsP.unlinkSync(pathP.join(upDir, fn)); } catch (e) {} }
    res.json({ ok: true });
  }));
  app.get("/api/g-prod/status", auth, (req, res) => res.json({ claude: !!process.env.ANTHROPIC_API_KEY, queue: true, metricool: !!process.env.METRICOOL_USER_TOKEN, worker: !!process.env.DESC_KEY, workerSeen: workerSeen ? new Date(workerSeen).toISOString() : "" }));
  app.put("/api/g-keys/anthropic", auth, wrap(async (req, res) => {
    if (req.user.role !== "owner") return res.status(403).json({ error: "Réservé à l’accès complet." });
    const k = String((req.body || {}).key || "").trim(); if (!/^sk-ant-[\w-]{20,}$/.test(k)) return res.status(400).json({ error: "Une clé Claude commence par « sk-ant- »." });
    try { const c = new Anthropic({ apiKey: k }); await c.models.list({ limit: 1 }); } catch (e) { return res.status(400).json({ error: "Anthropic refuse la clé : " + String(e.message || e).slice(0, 150) }); }
    persistKey("ANTHROPIC_API_KEY", k); res.json({ ok: true });
  }));
  // Outils partagés avec les corrections automatiques des retours clients (src/retours-auto.js)
  app.locals.prodCtx = { mc, RULES, clientContext, withContacts, docsOf };
};
