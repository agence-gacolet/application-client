// Descriptions du Dépôt, écrites sur le Mac mini de l'agence, en continu.
// Toutes les 15 secondes : lit la file du serveur, prend une demande (les autres Mac ne la voient plus),
// transcrit la vidéo sur place (mlx-whisper), fait écrire trois descriptions par Claude Code (abonnement, rien de plus à payer),
// puis renvoie le tout au serveur. Lancé par launchd (fr.gacolet.descriptions), relancé tout seul s'il s'arrête.
// Clé : trousseau macOS, service « gacolet-desc » (la même que dans l'appli, Paramètres > Liaisons > Clé du Mac mini).
const { execFile } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");

const BASE = process.env.GACOLET_URL || "https://14rw5njp1ep.preview.hosting-ik.com";
const HERE = __dirname, EVERY = 15000;
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace("T", " "), ...a);
const run = (cmd, args, opt = {}) => new Promise((ok, ko) => execFile(cmd, args, Object.assign({ maxBuffer: 64 * 1024 * 1024 }, opt), (e, out, err) => e ? ko(Object.assign(e, { out, err })) : ok(out)));

let KEY = "";
async function key() { if (!KEY) KEY = (await run("security", ["find-generic-password", "-s", "gacolet-desc", "-w"])).trim(); return KEY; }
async function api(method, p, body) {
  // Délai maximum : sans lui, une requête sans réponse figeait toute la boucle (19/12/2026, 30 h de descriptions en attente)
  const r = await fetch(BASE + p, { method, headers: { "x-desc-key": await key(), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok) throw new Error(method + " " + p + " : " + r.status + " " + (j.error || t.slice(0, 120)));
  return j;
}

async function download(url, dest) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15 * 60000) }); if (!r.ok) throw new Error("Fichier introuvable (" + r.status + ").");
  const w = fs.createWriteStream(dest); const rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (!w.write(Buffer.from(value))) await new Promise(ok => w.once("drain", ok)); }
  await new Promise(ok => w.end(ok));
}

async function transcribe(video, dir) {
  const wav = path.join(dir, "son.wav");
  await run("ffmpeg", ["-loglevel", "error", "-y", "-i", video, "-vn", "-ar", "16000", "-ac", "1", wav], { timeout: 180000 });
  return (await run("python3", [path.join(HERE, "transcrire.py"), wav], { timeout: 600000 })).trim();
}

const coord = f => "Coordonnées du client (Tableau clients de l'agence, seules à utiliser pour un numéro, un courriel, une adresse ou un site) : " + ([f.tel, f.email, f.address, f.site].filter(Boolean).join(" · ") || "aucune renseignée, n'en écris pas");
function prompt(it, rules, transcript, image) {
  return [
    "Tu écris les descriptions des publications Instagram et Facebook de l'Agence Gacolet pour ses clients (entreprises locales du Gard).",
    rules,
    "",
    "Client : " + it.client,
    "Formule : " + (it.fiche.formula || ""), "Réseaux : " + (it.fiche.networks || ""), "À retenir : " + (it.fiche.remember || ""), it.fiche.consignes || "", coord(it.fiche),
    "", "Stratégie (extrait) :", it.strategie || "pas de fiche stratégie", "",
    "Production à publier : " + it.kind + ".",
    it.subject ? "De quoi elle parle, d'après l'équipe : " + it.subject : "",
    transcript ? "Ce qui est dit dans la vidéo (transcription automatique, peut contenir des erreurs de noms) :\n" + transcript : "La vidéo n'a pas de paroles (ou ce n'est pas une vidéo).",
    image ? "Regarde aussi l'image " + image + " (lis-la avec l'outil Read) pour voir ce qui est montré." : "",
    "",
    "Réponds uniquement par un objet JSON, sans texte autour : {\"propositions\": [\"…\", \"…\", \"…\"]} avec trois descriptions complètes aux angles différents.",
  ].filter(x => x !== "").join("\n");
}

async function claude(text, dir) {
  const out = await run("claude", ["-p", text, "--output-format", "json", "--allowedTools", "Read"], { cwd: dir, timeout: 300000, env: await envClaude() });
  const res = String((JSON.parse(out) || {}).result || "");
  const m = res.match(/\{[\s\S]*"propositions"[\s\S]*\}/); if (!m) throw new Error("Réponse de Claude illisible.");
  const props = (JSON.parse(m[0]).propositions || []).map(x => String(x).trim()).filter(Boolean).slice(0, 3);
  if (!props.length) throw new Error("Claude n'a rien proposé.");
  return props;
}

async function handle(it, rules) {
  const t0 = Date.now(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "gacolet-desc-"));
  try {
    await api("POST", "/api/g-prod/queue/" + it.id + "/claim");
    log("prise", it.id, it.client, it.file);
    let transcript = "", image = "";
    if (it.media) {
      const ext = (it.media.match(/\.[a-z0-9]{1,7}$/i) || [".bin"])[0].toLowerCase(), f = path.join(dir, "media" + ext);
      await download(it.media, f);
      if (/vid/.test(it.kind)) {
        transcript = await transcribe(f, dir).catch(e => { log("transcription impossible", e.message); return ""; });
        image = "image.jpg"; await run("ffmpeg", ["-loglevel", "error", "-y", "-ss", "1", "-i", f, "-frames:v", "1", "-vf", "scale=720:-2", path.join(dir, image)], { timeout: 60000 }).catch(() => { image = ""; });
      } else { image = "image.jpg"; await run("ffmpeg", ["-loglevel", "error", "-y", "-i", f, "-vf", "scale='min(1280,iw)':-2", path.join(dir, image)], { timeout: 60000 }).catch(() => { image = path.basename(f); }); }
    }
    const props = await claude(prompt(it, rules, transcript, image), dir);
    await api("POST", "/api/g-prod/queue/" + it.id, { propositions: props, transcript });
    log("faite", it.id, Math.round((Date.now() - t0) / 1000) + " s");
  } catch (e) {
    if (/Déjà prise|409/.test(e.message)) return;
    log("échec", it.id, e.message, e.err ? String(e.err).slice(0, 300) : "");
    await api("POST", "/api/g-prod/queue/" + it.id, { error: "Le Mac n'a pas pu écrire les descriptions : " + e.message.slice(0, 200) }).catch(() => {});
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

let vu = Date.now();
async function tick() {
  vu = Date.now();
  try { const q = await api("GET", "/api/g-prod/queue"); for (const it of q.items || []) await handle(it, q.rules || ""); }
  catch (e) { log("file illisible :", e.message); }
  setTimeout(tick, EVERY);
}
// ---------- Médias reçus des clients : rangés dans le Drive, dossier du client > 20_PRODUCTION > Reçus du client ----------
const DRIVE = process.env.GACOLET_DRIVE_CLIENTS || path.join(os.homedir(), "Library/CloudStorage/GoogleDrive-agencegacolet@gmail.com/Mon Drive/GACOLET/02_CLIENTS");
const clean = s => String(s || "").normalize("NFC").replace(/[\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
async function mediaTick() {
  try {
    if (!fs.existsSync(DRIVE)) { log("Drive introuvable :", DRIVE); return; }
    const q = await api("GET", "/api/g-media/inbox");
    for (const it of q.items || []) {
      try {
        const dir = path.join(DRIVE, clean(it.client) || "Client inconnu", "20_PRODUCTION", "Reçus du client"); fs.mkdirSync(dir, { recursive: true });
        const day = String(it.at || new Date().toISOString()).slice(0, 10), base = day + "_" + clean(String(it.who || "").split(" ")[0] || "client") + "_" + clean(it.name || "fichier");
        let dest = path.join(dir, base), n = 2; const ext = path.extname(base), stem = base.slice(0, base.length - ext.length);
        while (fs.existsSync(dest)) dest = path.join(dir, stem + " (" + n++ + ")" + ext);
        const tmp = path.join(os.tmpdir(), "gacolet-media-" + Date.now() + ext); await download(BASE + it.url, tmp);
        fs.copyFileSync(tmp, dest); fs.rmSync(tmp, { force: true });
        await api("POST", "/api/g-media/inbox/" + encodeURIComponent(it.key), { path: path.relative(DRIVE, dest) });
        log("média rangé :", path.relative(DRIVE, dest));
      } catch (e) { log("média non rangé", it.key, e.message); }
    }
  } catch (e) { log("médias illisibles :", e.message); }
  finally { setTimeout(mediaTick, 60000); }
}
// ---------- Retours clients : corrections automatiques (Matis, 06/12/2026) ----------
// Analyse de la demande du client, légende réécrite, visuel corrigé dans Canva, réel corrigé dans Premiere (seulement sur clic
// « Appliquer dans Premiere » de l'équipe). Rien ne repart chez le client sans « Approuver et renvoyer » dans l'appli.
const PROD = process.env.GACOLET_PRODUCTION || path.join(os.homedir(), "Library/CloudStorage/GoogleDrive-agencegacolet@gmail.com/Mon Drive/GACOLET/04_CLAUDE - NE PAS TOUCHER/20_PRODUCTION");
const json = (res, cle) => { const m = String(res).match(new RegExp("\\{[\\s\\S]*\"" + cle + "\"[\\s\\S]*\\}")); if (!m) throw new Error("Réponse de Claude illisible."); return JSON.parse(m[0]); };
// Clé longue durée de Claude Code (« claude setup-token »), rangée par Matis dans le trousseau, service « gacolet-claude » :
// le travailleur ne dépend plus de la connexion du Mac, qui expire. Sans clé : connexion habituelle.
let CLE_CLAUDE = null;
async function envClaude() {
  if (CLE_CLAUDE === null) CLE_CLAUDE = (await run("security", ["find-generic-password", "-s", "gacolet-claude", "-w"]).catch(() => "")).trim();
  return CLE_CLAUDE ? Object.assign({}, process.env, { CLAUDE_CODE_OAUTH_TOKEN: CLE_CLAUDE }) : process.env;
}
async function claudeLibre(text, dir, outils, minutes, cwd) {
  const out = await run("claude", ["-p", text, "--output-format", "json", "--allowedTools", outils, "--add-dir", dir], { cwd: cwd || dir, timeout: minutes * 60000, env: await envClaude() });
  const j = JSON.parse(out) || {}; if (j.is_error) throw new Error(String(j.result || "Claude a échoué.").slice(0, 200)); return String(j.result || "");
}
async function envoie(fichier) {
  const ext = path.extname(fichier).slice(1).toLowerCase().replace("jpeg", "jpg"), data = fs.readFileSync(fichier);
  const r = await fetch(BASE + "/api/g-retours/media/" + ext, { method: "PUT", headers: { "x-desc-key": await key(), "Content-Type": "application/octet-stream" }, body: data, signal: AbortSignal.timeout(5 * 60000) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error("Envoi du fichier refusé : " + (j.error || r.status)); return j.url;
}
function contexte(it, rules) {
  const p = it.post || {};
  return ["Client : " + it.client, "Formule : " + it.fiche.formula, "Réseaux : " + it.fiche.networks, "À retenir : " + it.fiche.remember, coord(it.fiche || {}),
    "", "Stratégie (extrait) :", (it.strategie || "pas de fiche stratégie").slice(0, 5000), "",
    "Publication : " + (it.titre || "") + " · prévue le " + (it.date || "?") + " · type " + (p.type || "?") + " · réseaux " + (p.reseaux || []).join(", "),
    "Légende actuelle :\n" + (p.texte || "(vide)"), "",
    "Demande du client (" + (it.qui || "client") + ") : « " + it.note + " »",
    it.consigne ? "Consigne de l'équipe : " + it.consigne : "",
    "", "Règles d'écriture des légendes de l'agence : " + rules].filter(x => x !== "").join("\n");
}
async function analyse(it, rules, dir) {
  const p = it.post; if (!p) throw new Error("Publication introuvable dans Metricool (déplacée ou supprimée).");
  const images = [];
  for (const [i, u] of (p.medias || []).slice(0, 10).entries()) {
    const ext = (u.split("?")[0].match(/\.[a-z0-9]{1,5}$/i) || [".jpg"])[0].toLowerCase(), f = path.join(dir, "media" + i + ext);
    try { await download(u, f); } catch (e) { continue; }
    if (/\.(mp4|mov|webm)$/.test(ext)) {
      for (const t of [1, 4, 8]) { const im = path.join(dir, "media" + i + "_" + t + "s.jpg"); await run("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(t), "-i", f, "-frames:v", "1", "-vf", "scale=720:-2", im], { timeout: 60000 }).then(() => images.push(path.basename(im))).catch(() => {}); }
      const tr = await transcribe(f, dir).catch(() => ""); if (tr) fs.writeFileSync(path.join(dir, "transcription.txt"), tr);
    } else images.push(path.basename(f));
  }
  const q = [
    "Tu es le premier correcteur de l'Agence Gacolet. Un client a demandé une modification sur une publication qu'on lui a soumise. Tu dois comprendre ce qu'il veut changer et préparer la correction.",
    contexte(it, rules), "",
    images.length ? "Visuels de la publication (lis-les avec l'outil Read) : " + images.join(", ") : "Pas de visuel lisible.",
    fs.existsSync(path.join(dir, "transcription.txt")) ? "Transcription de la vidéo : transcription.txt" : "",
    "",
    "Classe la demande : « texte » (seule la légende change), « visuel » (image ou carrousel à reprendre dans Canva, avec ou sans légende), « video » (montage du réel à reprendre dans Premiere, avec ou sans légende), « autre » (date, réseau, demande floue, sujet à voir avec le client).",
    "Si la légende doit changer, écris la légende complète corrigée : fais exactement ce que le client demande, y compris écrire toi-même dans la légende un numéro, une adresse, un lien ou une phrase qu'il donne (rien n'est ajouté après toi). Ne change rien d'autre : garde la disposition, les coordonnées déjà présentes et les mots-dièse. Un numéro, un courriel ou une adresse que tu ajoutes sans que le client le donne vient uniquement des coordonnées du Tableau clients ci-dessus.",
    "Pour un visuel ou une vidéo, écris la liste des corrections (une par élément, sans numéro), précise et applicable : quel élément, quel moment de la vidéo, quoi mettre à la place. Pas de valeur de réglage (niveaux, durées de fondu) : les fiches de règles de l'agence les donnent au moment de corriger.",
    "Réponds uniquement par un objet JSON : {\"type\": \"texte|visuel|video|autre\", \"resume\": \"une phrase\", \"texte\": \"légende corrigée ou chaîne vide\", \"plan\": [\"…\"]}",
  ].filter(Boolean).join("\n");
  const r = json(await claudeLibre(q, dir, "Read", 8), "type");
  const type = ["texte", "visuel", "video", "autre"].includes(r.type) ? r.type : "autre", texte = String(r.texte || "").trim();
  // Tout ce que Claude sait corriger part tout seul (Matis, 06/12/2026) : visuel → Canva, réel → Premiere ; le reste → Manuel
  const etat = type === "visuel" ? "canva-attente" : type === "video" ? "premiere-attente" : type === "texte" && texte ? "" : "manuel";
  return { type, resume: r.resume || "", plan: (Array.isArray(r.plan) ? r.plan : []).map(x => String(x).replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean), texte, avant: p.texte || "", mediasAvant: p.medias || [], etat };
}
async function canva(it, rules, dir) {
  const q = [
    "Tu corriges un visuel de l'Agence Gacolet dans Canva avec le connecteur Canva. " + contexte(it, rules), "",
    "Corrections à faire :", ...(it.plan || []).map((x, i) => (i + 1) + ". " + x), "",
    "1. Retrouve le design Canva de cette publication (recherche par nom du client, titre, mois). S'il y a un doute entre plusieurs designs, prends celui dont le contenu correspond à la légende.",
    "2. Fais les corrections dans ce design, sans rien changer d'autre (charte, polices, mise en page).",
    "3. Exporte toutes les pages en PNG et télécharge chaque fichier dans le dossier courant avec curl, nommés page01.png, page02.png… dans l'ordre.",
    "Si tu ne trouves pas le design ou si le connecteur Canva est refusé, n'invente rien.",
    "Réponds uniquement par un objet JSON : {\"fichiers\": [\"page01.png\"], \"design\": \"lien du design\", \"erreur\": \"\"}",
  ].join("\n");
  const r = json(await claudeLibre(q, dir, "Read,Bash(curl:*),Bash(ls:*),mcp__claude_ai_Canva", 20), "fichiers");
  if (r.erreur) throw new Error("Canva : " + r.erreur);
  const fichiers = (r.fichiers || []).map(f => path.join(dir, path.basename(f))).filter(f => fs.existsSync(f));
  if (!fichiers.length) throw new Error("Canva : aucun fichier exporté.");
  const medias = []; for (const f of fichiers) medias.push(await envoie(f));
  return { type: "visuel", medias, resume: "Visuel corrigé dans Canva" + (r.design ? " (" + r.design + ")" : ""), plan: it.plan, garderTexte: true };
}
async function premiere(it, rules, dir) {
  const q = [
    "Correction d'un réel de l'Agence Gacolet demandée par le client, faite automatiquement sur le Mac de l'agence puis validée par l'équipe dans l'appli avant de repartir chez le client.",
    contexte(it, rules), "",
    "Corrections à appliquer, dans l'ordre :", ...(it.plan || []).map((x, i) => (i + 1) + ". " + x), "",
    "Suis les règles de ce dossier (CLAUDE.md, fiches de regles/ : premiere-ecran.md d'abord, puis la fiche de chaque domaine touché, export.md pour l'export).",
    "1. Si Premiere a un projet ouvert avec des modifications non enregistrées, ou si quelqu'un monte en ce moment, ne touche à rien et réponds par l'erreur « Premiere occupé » (la correction sera reprise plus tard). Sinon, ouvre la séquence de ce réel (client, titre, date).",
    "2. Applique uniquement les corrections ci-dessus, puis contrôle le résultat.",
    "3. Exporte le réel selon export.md et copie le fichier final dans " + dir + "/reel.mp4 (garde aussi l'export à sa place habituelle).",
    "4. Écris une ligne dans le journal du lot.",
    "Réponds uniquement par un objet JSON : {\"fichier\": \"" + dir + "/reel.mp4\", \"resume\": \"ce qui a été changé\", \"erreur\": \"\"}",
  ].join("\n");
  const r = json(await claudeLibre(q, dir, "Read,Write,Edit,Glob,Grep,Bash", 150, PROD), "fichier");
  if (r.erreur) throw new Error("Premiere : " + r.erreur);
  const f = path.join(dir, "reel.mp4"); if (!fs.existsSync(f)) throw new Error("Premiere : pas de fichier exporté.");
  return { type: "video", medias: [await envoie(f)], resume: r.resume || "Réel corrigé dans Premiere", plan: it.plan, garderTexte: true };
}
async function retour(it, rules) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gacolet-retour-")), t0 = Date.now();
  try {
    await api("POST", "/api/g-retours/" + it.id + "/claim", { etape: it.etape });
    log("retour pris", it.id, it.client, it.etape);
    const res = it.etape === "premiere-attente" ? await premiere(it, rules, dir) : it.etape === "canva-attente" ? await canva(it, rules, dir) : await analyse(it, rules, dir);
    await api("POST", "/api/g-retours/" + it.id + "/resultat", res);
    log("retour traité", it.id, res.type, Math.round((Date.now() - t0) / 1000) + " s");
  } catch (e) {
    if (/Déjà prise|409/.test(e.message)) return;
    if (/Premiere occupé/i.test(e.message)) { log("Premiere occupé, reprise plus tard", it.id); return; }   // reste « premiere » : repris tout seul au bout de 3 h
    log("retour en échec", it.id, e.message, e.err ? String(e.err).slice(0, 300) : "");
    await api("POST", "/api/g-retours/" + it.id + "/resultat", { erreur: e.message.slice(0, 300) }).catch(() => {});
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
let retoursAbsents = false;
async function retoursTick() {
  try { const q = await api("GET", "/api/g-retours/queue"); retoursAbsents = false; for (const it of q.items || []) await retour(it, q.rules || ""); }
  catch (e) { if (/ 404 /.test(e.message)) { if (!retoursAbsents) log("retours : pas encore sur le serveur"); retoursAbsents = true; } else log("retours illisibles :", e.message); }
  finally { setTimeout(retoursTick, 30000); }
}
// Réponses proposées de la messagerie (Matis, 07/12/2026) : deux réponses par conversation, avec l'abonnement Claude.
// Toutes les 10 s ; le serveur prépare tout le texte de la demande.
async function reponse(it) {
  const t0 = Date.now(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "gacolet-rep-"));
  try {
    await api("POST", "/api/g-inbox/file/" + it.id + "/claim");
    const consigne = it.texte + "\n\nRéponds uniquement par un objet JSON, sans texte autour : {\"propositions\": [\"…\", \"…\"]} avec deux réponses complètes et différentes.";
    const out = await run("claude", ["-p", consigne, "--output-format", "json"], { cwd: dir, timeout: 180000, env: await envClaude() });
    const j = JSON.parse(out) || {}; if (j.is_error) throw new Error(String(j.result || "Claude a échoué.").slice(0, 200));
    const props = (json(j.result, "propositions").propositions || []).map(x => String(x).trim()).filter(Boolean).slice(0, 2);
    if (!props.length) throw new Error("Claude n'a rien proposé.");
    await api("POST", "/api/g-inbox/file/" + it.id, { propositions: props });
    log("réponses faites", it.id, it.client, Math.round((Date.now() - t0) / 1000) + " s");
  } catch (e) {
    if (/Déjà prise|409/.test(e.message)) return;
    log("réponses en échec", it.id, e.message);
    await api("POST", "/api/g-inbox/file/" + it.id, { error: "Le Mac n'a pas pu écrire les réponses : " + e.message.slice(0, 200) }).catch(() => {});
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
async function reponsesTick() {
  try { const q = await api("GET", "/api/g-inbox/file"); await Promise.all((q.items || []).slice(0, 3).map(reponse)); }
  catch (e) { if (!/404/.test(e.message)) log("file des réponses illisible :", e.message); }
  finally { setTimeout(reponsesTick, 10000); }
}

// ---------- Charte graphique en PDF (Matis, 28/12/2026) ----------
// Pages rendues sur place (pdf-outil.swift, PDFKit), lues par Claude Code : couleurs, polices, règles en bref, place des logos ;
// chaque logo est ensuite découpé en PNG haute définition (fond transparent quand le PDF n'en a pas) et envoyé au serveur.
let OUTIL = "";
async function outilPdf() {
  const src = path.join(HERE, "pdf-outil.swift"), bin = path.join(os.homedir(), ".gacolet", "pdf-outil");
  const vieux = !fs.existsSync(bin) || fs.statSync(bin).mtimeMs < fs.statSync(src).mtimeMs;
  if (vieux) { fs.mkdirSync(path.dirname(bin), { recursive: true }); await run("swiftc", ["-O", src, "-o", bin], { timeout: 300000 }); }
  return OUTIL = bin;
}
async function lireCharte(it) {
  const t0 = Date.now(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "gacolet-charte-"));
  try {
    await api("POST", "/api/g-charte-file/" + it.id + "/claim");
    log("charte prise", it.id, it.client, it.nom);
    const pdf = path.join(dir, "charte.pdf"); await download(BASE + it.url, pdf);
    const outil = await outilPdf();
    const [faites, total] = String(await run(outil, ["pages", pdf, dir, "30", "1400"], { timeout: 180000 })).trim().split(/\s+/).map(Number);
    if (!faites) throw new Error("PDF illisible.");
    const pages = fs.readdirSync(dir).filter(f => /^page\d+\.png$/.test(f)).sort();
    const q = [
      "Tu lis la charte graphique de « " + it.client + " » pour l'Agence Gacolet. Ses pages sont rendues en images dans le dossier courant : " + pages.join(", ") + (total > faites ? " (les " + faites + " premières pages sur " + total + ")" : "") + ". Lis-les toutes avec l'outil Read.",
      "Relève uniquement ce qui est écrit ou montré dans la charte, n'invente rien :",
      "- couleurs : chaque couleur de la charte, code hexadécimal exact s'il est écrit (sinon relevé sur l'image), son nom dans la charte et son rôle (principale, secondaire, accent, fond, texte…) ;",
      "- principale et accent : les deux couleurs qui représentent le mieux la marque ;",
      "- polices : nom exact et usage (titres, textes…) ; titres : la police des titres ;",
      "- règles : l'essentiel de la charte en phrases courtes en français, utiles pour créer un visuel (zone de protection, tailles minimales, interdits, usages sur fond clair ou sombre, ton). Au plus 10, sans superlatifs ni tirets longs ;",
      "- logos : chaque version différente du logo (principal, horizontal, vertical, monochrome, blanc, icône seule…), une fois chacune, là où elle est la plus nette et seule (pas sur une maquette, pas avec des cotes ou des flèches). Donne la page et le cadre serré autour du logo en fractions de la page (x, y depuis le coin haut gauche, l et h), entre 0 et 1.",
      "Réponds uniquement par un objet JSON, sans texte autour : {\"principale\": \"#RRGGBB\", \"accent\": \"#RRGGBB\", \"titres\": \"…\", \"couleurs\": [{\"hex\": \"#RRGGBB\", \"nom\": \"…\", \"role\": \"…\"}], \"polices\": [{\"nom\": \"…\", \"usage\": \"…\"}], \"regles\": [\"…\"], \"logos\": [{\"nom\": \"Logo principal\", \"page\": 1, \"x\": 0.1, \"y\": 0.2, \"l\": 0.3, \"h\": 0.1}]}",
    ].join("\n");
    const r = json(await claudeLibre(q, dir, "Read", 12), "couleurs");
    const logos = [];
    for (const [i, l] of (Array.isArray(r.logos) ? r.logos : []).slice(0, 8).entries()) {
      const n = Number(l.page), v = [l.x, l.y, l.l, l.h].map(Number);
      if (!(n >= 1 && n <= faites) || v.some(x => !(x >= 0 && x <= 1)) || v[2] < 0.01 || v[3] < 0.01) continue;
      const f = path.join(dir, "logo" + (i + 1) + ".png");
      try { await run(outil, ["logo", pdf, String(n), ...v.map(String), f], { timeout: 120000 }); logos.push({ nom: String(l.nom || "Logo"), url: await envoie(f) }); }
      catch (e) { log("logo non découpé", it.id, i + 1, e.message); }
    }
    await api("POST", "/api/g-charte-file/" + it.id, { resultat: Object.assign({}, r, { logos }) });
    log("charte lue", it.id, it.client, logos.length + " logo(s)", Math.round((Date.now() - t0) / 1000) + " s");
  } catch (e) {
    if (/Déjà prise|409/.test(e.message)) return;
    log("charte en échec", it.id, e.message, e.err ? String(e.err).slice(0, 300) : "");
    await api("POST", "/api/g-charte-file/" + it.id, { error: "Le Mac n'a pas pu lire la charte : " + e.message.slice(0, 200) }).catch(() => {});
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
async function charteTick() {
  try { const q = await api("GET", "/api/g-charte-file"); for (const it of q.items || []) await lireCharte(it); }
  catch (e) { if (!/ 404 /.test(e.message)) log("file des chartes illisible :", e.message); }
  finally { setTimeout(charteTick, 15000); }
}

// Garde-fou : si la boucle des descriptions n'a pas tourné depuis 45 min, le programme s'arrête et launchd le relance (KeepAlive).
setInterval(() => { if (Date.now() - vu > 45 * 60000) { log("boucle figée depuis 45 min : redémarrage"); process.exit(1); } }, 60000);
log("démarrage, serveur", BASE); tick(); setTimeout(mediaTick, 5000); setTimeout(retoursTick, 10000); setTimeout(reponsesTick, 3000); setTimeout(charteTick, 7000);
