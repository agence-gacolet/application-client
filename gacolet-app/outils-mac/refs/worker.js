// Réfs décortiquées, côté Mac de montage (29/11/2026). Toutes les 20 secondes : lit la file « Réfs » de l'appli,
// prend une demande, lance le moteur decortique_ref.py (téléchargement, plans, planches, mesures, transcription MLX),
// envoie les planches, puis fait rédiger la fiche : par Claude Code sur le Mac s'il est connecté (abonnement),
// sinon par le serveur de l'appli (clé Claude de Paramètres > Liaisons). Lancé par launchd (fr.gacolet.refs).
// Clé : trousseau macOS, service « gacolet-deploy » (clé de mise en ligne, déjà connue du serveur).
const { execFile } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");

const BASE = process.env.GACOLET_URL || "https://14rw5njp1ep.preview.hosting-ik.com";
const OUTILS = process.env.REFS_OUTILS || path.join(os.homedir(), "Library/CloudStorage/GoogleDrive-agencegacolet@gmail.com/Mon Drive/GACOLET/04_CLAUDE - NE PAS TOUCHER/20_PRODUCTION/Kit Montage Paul Audio/Outils Claude");
const EVERY = 20000;
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace("T", " "), ...a);
const run = (cmd, args, opt = {}) => new Promise((ok, ko) => execFile(cmd, args, Object.assign({ maxBuffer: 64 * 1024 * 1024 }, opt), (e, out, err) => e ? ko(Object.assign(e, { out, err })) : ok(out)));

let KEY = "";
async function key() { if (!KEY) KEY = (await run("security", ["find-generic-password", "-s", "gacolet-deploy", "-w"])).trim(); return KEY; }
async function api(method, p, body, type) {
  const raw = Buffer.isBuffer(body);
  const r = await fetch(BASE + p, { method, signal: AbortSignal.timeout(300000), headers: { "x-deploy-key": await key(), "Content-Type": raw ? type : "application/json" }, body: body == null ? undefined : raw ? body : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok) throw new Error(method + " " + p + " : " + r.status + " " + (j.error || t.slice(0, 160)));
  return j;
}
async function download(url, dest) {
  const r = await fetch(url, { headers: { "x-deploy-key": await key() } }); if (!r.ok) throw new Error("Vidéo introuvable sur le serveur (" + r.status + ").");
  const w = fs.createWriteStream(dest); const rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (!w.write(Buffer.from(value))) await new Promise(ok => w.once("drain", ok)); }
  await new Promise(ok => w.end(ok));
}
function claudeBin() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const root = path.join(os.homedir(), "Library/Application Support/Claude/claude-code");
  try {
    const c = []; for (const v of fs.readdirSync(root)) for (const h of fs.readdirSync(path.join(root, v))) { const p = path.join(root, v, h, "claude.app/Contents/MacOS/claude"); if (fs.existsSync(p)) c.push([fs.statSync(p).mtimeMs, p]); }
    c.sort((a, b) => b[0] - a[0]); return c.length ? c[0][1] : "";
  } catch (e) { return ""; }
}

// Fiche rédigée par Claude Code sur le Mac (abonnement) ; null si Claude Code n'est pas connecté
async function ficheLocale(dir, note) {
  const bin = claudeBin(); if (!bin) return null;
  const consigne = fs.readFileSync(path.join(__dirname, "consigne.txt"), "utf8");
  const txt = consigne + (note ? "\n\nNote de l'équipe : " + note : "") + "\n\nDossier de la réf : " + dir + " (lis analyse.json, chaque planche_NN.jpg et transcription.json s'il existe).";
  let out;
  try { out = await run(bin, ["-p", txt, "--output-format", "json", "--allowedTools", "Read"], { cwd: dir, timeout: 900000 }); }
  catch (e) { out = e.out || ""; }
  let j = {}; try { j = JSON.parse(out); } catch (e) { return null; }
  if (j.is_error) { if (/login|logged in/i.test(String(j.result))) return null; throw new Error("Claude Code : " + String(j.result).slice(0, 200)); }
  const m = String(j.result || "").match(/\{[\s\S]*\}/); if (!m) throw new Error("Réponse de Claude Code illisible.");
  const f = JSON.parse(m[0]); if (!f.titre || !Array.isArray(f.sections)) throw new Error("Fiche incomplète.");
  return f;
}

async function traite(it, claudeServeur) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ref-"));
  try {
    let src = it.lien;
    if (it.media) { src = path.join(tmp, (it.file || "video.mp4").replace(/[^\w.\-]+/g, "_")); await download(it.media, src); }
    log("Moteur :", it.lien || it.file);
    const out = await run("python3", [path.join(OUTILS, "decortique_ref.py"), src], { timeout: 1200000 });
    const dir = ((out.match(/^DOSSIER (.+)$/m) || [])[1] || "").trim();
    if (!dir || !fs.existsSync(path.join(dir, "analyse.json"))) throw new Error("Analyse impossible : " + out.slice(-200));
    const a = JSON.parse(fs.readFileSync(path.join(dir, "analyse.json"), "utf8"));
    // Planches envoyées dans l'appli
    const planches = [];
    for (const p of a.planches || []) planches.push((await api("POST", "/api/g-refs-mac/" + it.id + "/planche", fs.readFileSync(path.join(dir, p)), "image/jpeg")).url);
    let k = 0; const plans = a.plans.map(p => { const n = (p.images || []).length, cells = []; for (let i = 0; i < n; i++) cells.push(k + i); k += n; return { n: p.n, debut: p.debut, fin: p.fin, duree: p.duree, cells }; });
    const vert = a.technique.hauteur > a.technique.largeur;
    let texte = ""; try { const tr = JSON.parse(fs.readFileSync(path.join(dir, "transcription.json"), "utf8")); if ((a.parole || {}).mots_par_seconde >= 1) texte = (tr.segments || []).map(s => s.texte).join(" "); } catch (e) {}
    const p2 = plans[Math.min(1, plans.length - 1)];
    const corps = { planches, plans, transcription: texte.slice(0, 6000), auteur: (a.infos || {}).uploader || (a.infos || {}).channel || "", titre_source: (a.infos || {}).title || "",
      mesures: Object.assign({ duree_s: a.technique.duree_s, largeur: a.technique.largeur, hauteur: a.technique.hauteur, ips: a.technique.ips, format: a.format }, a.rythme,
        { image: a.image, son: Object.fromEntries(Object.entries(a.son || {}).filter(([x]) => x !== "silences")), parole: a.parole }),
      cell: { w: vert ? 216 : 384, h: vert ? 384 : 216, cols: 6, pad: 4, rows_max: 4 }, vignette: p2 && p2.cells.length ? p2.cells[Math.floor(p2.cells.length / 2)] : 0, dossier_mac: path.basename(dir) };
    log("Rédaction de la fiche…");
    const f = await ficheLocale(dir, it.note);
    if (f) { corps.fiche = f; fs.writeFileSync(path.join(dir, "fiche.json"), JSON.stringify(f, null, 1)); }
    else if (claudeServeur) corps.rediger = true;
    else throw new Error("Ni Claude Code connecté sur le Mac, ni clé Claude sur le serveur.");
    await api("POST", "/api/g-refs-mac/" + it.id, corps);
    log("Fiche envoyée :", path.basename(dir));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    const q = await api("GET", "/api/g-refs-mac/queue");
    for (const it of q.items || []) {
      try { await api("POST", "/api/g-refs-mac/" + it.id + "/claim"); } catch (e) { continue; }
      try { await traite(it, q.claude); }
      catch (e) { log("Erreur", it.id, e.message); try { await api("POST", "/api/g-refs-mac/" + it.id, { error: String(e.message || e).slice(0, 380) }); } catch (x) {} }
    }
  } catch (e) { log("File illisible :", e.message); }
  busy = false;
}
log("Réfs : démarrage, serveur", BASE);
tick(); setInterval(tick, EVERY);
