// Miniatures légères des visuels et images d'aperçu des vidéos (Matis, 17/11/2026).
// GET /api/thumb?u=<adresse Metricool>&w=480 : image WebP réduite, gardée sur le disque et en cache dans le téléphone.
// Images : sharp. Vidéos : une image prise à 1 s par ffmpeg (@ffmpeg-installer). Si l'un des deux manque sur le serveur,
// on redirige vers le fichier d'origine : l'appli marche comme avant, juste moins vite.
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");

module.exports = function (app, { root }) {
  const DIR = path.join(root, "cache", "thumbs");
  fs.mkdirSync(DIR, { recursive: true });
  let sharp = null, ffmpeg = null;
  try { sharp = require("sharp"); } catch (e) { console.log("Miniatures : sharp absent, fichiers d'origine servis."); }
  /* @ffmpeg-installer : le programme arrive tout fait selon le système, sans script d'installation (npm bloque ces scripts sur le serveur) */
  for (const get of [() => require("@ffmpeg-installer/ffmpeg").path, () => require("ffmpeg-static")]) { try { const f = get(); if (f && fs.existsSync(f)) { ffmpeg = f; break; } } catch (e) {} }
  if (!ffmpeg) console.log("Miniatures : ffmpeg absent, pas d'image d'aperçu pour les vidéos.");

  // Fichiers de Metricool, ou fichiers déposés sur ce serveur (/f/…), lus alors sur le disque
  const LOCAL = /^\/f\/([a-f0-9]{32}(?:\.[a-z0-9]{1,7})?)$/, UPL = path.join(root, "uploads", "gestion");
  const OK_URL = u => /^https:\/\/static\.metricool\.com\/[^\s"<>]+$/.test(u) || LOCAL.test(u);
  // Fichier du serveur : déposé (uploads/gestion) ou copie légère d'une vidéo (cache/videos, même forme d'adresse /f/…)
  const VDIR = path.join(root, "cache", "videos");
  const localFile = u => { const m = String(u).match(LOCAL); if (!m) return ""; const a = path.join(UPL, m[1]); if (fs.existsSync(a)) return a; const b = path.join(VDIR, m[1]); return fs.existsSync(b) ? b : a; };
  const isVideo = u => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(u);
  const WIDTHS = [240, 480, 720, 1080, 1440];
  const fileOf = (u, w) => path.join(DIR, crypto.createHash("sha1").update(u).digest("hex") + "-" + w + ".webp");

  // File d'attente : 2 préparations à la fois au maximum, et une seule par fichier
  const pending = new Map(); let running = 0; const queue = [];
  const next = () => { while (running < 2 && queue.length){ const job = queue.shift(); running++; job().finally(() => { running--; next(); }); } };
  const enqueue = fn => new Promise((res, rej) => { queue.push(() => fn().then(res, rej)); next(); });

  /* ffmpeg (version autonome) plante s'il va lui-même sur internet : on télécharge d'abord le début de la vidéo, puis ffmpeg lit le fichier local */
  function runFrame(file, at){
    return new Promise((res, rej) => {
      const p = spawn(ffmpeg, ["-v", "error", "-ss", String(at), "-i", file, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "pipe:1"]);
      const out = [], err = []; p.stdout.on("data", d => out.push(d)); p.stderr.on("data", d => err.push(d));
      const t = setTimeout(() => p.kill("SIGKILL"), 25000);
      p.on("close", (code, sig) => { clearTimeout(t); const b = Buffer.concat(out); b.length ? res(b) : rej(new Error("ffmpeg " + (sig || code) + " " + Buffer.concat(err).toString().slice(0, 120))); });
      p.on("error", e => { clearTimeout(t); rej(e); });
    });
  }
  async function download(u, file, range){
    const r = await fetch(u, range ? { headers: { Range: "bytes=0-" + range } } : {}); if (!r.ok) throw new Error("téléchargement " + r.status);
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  async function frameOf(u){
    const tmp = path.join(DIR, crypto.randomBytes(6).toString("hex") + path.extname(u.split("?")[0]).slice(0, 6));
    try {
      try { await download(u, tmp, 8 * 1024 * 1024 - 1); return await runFrame(tmp, 1); } // le début suffit le plus souvent
      catch (e) { await download(u, tmp); try { return await runFrame(tmp, 1); } catch (e2) { return await runFrame(tmp, 0); } } // sinon le fichier entier
    } finally { try { fs.unlinkSync(tmp); } catch (e) {} }
  }
  async function build(u, w){
    const f = fileOf(u, w); if (fs.existsSync(f)) return f;
    const key = f; if (pending.has(key)) return pending.get(key);
    const job = enqueue(async () => {
      let src;
      const lf = localFile(u);
      if (lf){ if (!fs.existsSync(lf)) throw new Error("fichier absent"); if (isVideo(u)){ if (!ffmpeg) throw new Error("ffmpeg absent"); src = await runFrame(lf, 1).catch(() => runFrame(lf, 0)); } else src = fs.readFileSync(lf); }
      else if (isVideo(u)){ if (!ffmpeg) throw new Error("ffmpeg absent"); src = await frameOf(u); }
      else { const r = await fetch(u); if (!r.ok) throw new Error("téléchargement " + r.status); src = Buffer.from(await r.arrayBuffer()); }
      const out = await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
      const tmp = f + ".tmp"; fs.writeFileSync(tmp, out); fs.renameSync(tmp, f); return f;
    }).finally(() => pending.delete(key));
    pending.set(key, job); return job;
  }

  app.get("/api/thumb", async (req, res) => {
    const u = String(req.query.u || ""), w = WIDTHS.find(x => x >= (Number(req.query.w) || 480)) || 1440;
    if (!OK_URL(u)) return res.status(400).end();
    const fallback = () => isVideo(u) ? res.status(404).end() : res.redirect(302, u);
    if (!sharp) return fallback();
    try { const f = await build(u, w); res.setHeader("Cache-Control", "public, max-age=31536000, immutable"); res.type("image/webp"); fs.createReadStream(f).pipe(res); }
    catch (e) { console.error("Miniature :", e.message); res.setHeader("X-Thumb-Error", String(e.message || e).replace(/[^\x20-\x7e]/g, "?").slice(0, 200)); fallback(); }
  });
  // État des outils (diagnostic, sans donnée sensible)
  app.get("/api/thumb-etat", (req, res) => {
    let info = { sharp: !!sharp, ffmpeg: ffmpeg || null, existe: !!(ffmpeg && fs.existsSync(ffmpeg)) };
    if (!ffmpeg){ try { info.installer = require.resolve("@ffmpeg-installer/ffmpeg"); } catch (e) { info.installer = "absent : " + e.message.slice(0, 120); }
      try { const dir = path.dirname(require.resolve("@ffmpeg-installer/ffmpeg/package.json")); info.paquets = fs.readdirSync(path.dirname(dir)); } catch (e) {} info.plateforme = process.platform + "-" + process.arch; return res.json(info); }
    const p = spawn(ffmpeg, ["-version"]); let out = ""; p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("close", code => res.json(Object.assign(info, { code, sortie: out.slice(0, 160) }))); p.on("error", e => res.json(Object.assign(info, { erreur: e.message })));
  });

  // ---------- Vidéos légères pour la lecture (Matis, 28/12/2026 : « il faut que toutes les vidéos se lancent instantanément ») ----------
  // Certaines vidéos arrivent à 20 Mbit/s : en 4G le téléphone n'arrive pas à suivre (écran noir). Le serveur en prépare une copie
  // allégée (1080 de large au plus, 4 Mbit/s au plus, index au début), une à la fois, en arrière-plan.
  // GET /api/video?u=<adresse> : la copie légère si elle est prête, sinon redirection vers l'original (et la copie se prépare).
  fs.mkdirSync(VDIR, { recursive: true });
  // Nom en 32 caractères : la copie se sert aussi à l'adresse /f/<nom>.mp4, comme un fichier déposé (appli 1.0 comprise)
  const vfile = u => path.join(VDIR, crypto.createHash("sha1").update(u).digest("hex").slice(0, 32) + ".mp4");
  const estCopie = f => path.dirname(f) === VDIR;
  const vpending = new Map(), vqueue = []; let vrun = false;
  function ffm(args, ms){ return new Promise((res, rej) => {
    const p = spawn(ffmpeg, ["-v", "error", "-y", ...args]); const err = []; p.stderr.on("data", d => err.push(d));
    const t = setTimeout(() => p.kill("SIGKILL"), ms);
    p.on("close", (code, sig) => { clearTimeout(t); code === 0 ? res() : rej(new Error("ffmpeg " + (sig || code) + " " + Buffer.concat(err).toString().slice(0, 160))); });
    p.on("error", e => { clearTimeout(t); rej(e); }); }); }
  async function legere(u){
    const f = vfile(u); if (fs.existsSync(f)) return f;
    let src = localFile(u), tmpSrc = "";
    if (src && estCopie(src)) return src;
    if (src && !fs.existsSync(src)) throw new Error("fichier absent");
    if (!src){ tmpSrc = path.join(VDIR, crypto.randomBytes(6).toString("hex") + ".src"); await download(u, tmpSrc); src = tmpSrc; }
    const tmp = f + ".tmp.mp4", tmp2 = f + ".copie.mp4";
    try {
      const taille = fs.statSync(src).size; if (taille > 400 * 1024 * 1024) throw new Error("trop lourde");
      await ffm(["-i", src, "-map", "0:v:0", "-map", "0:a:0?", "-vf", "scale='min(1080,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-maxrate", "4M", "-bufsize", "8M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-threads", "2", "-movflags", "+faststart", tmp], 20 * 60000);
      // Déjà légère : la copie réencodée n'apporte rien, on garde l'original avec l'index au début
      if (fs.statSync(tmp).size > taille * 0.85){ await ffm(["-i", src, "-map", "0", "-c", "copy", "-movflags", "+faststart", tmp2], 5 * 60000).then(() => fs.renameSync(tmp2, tmp)).catch(() => {}); }
      fs.renameSync(tmp, f); return f;
    } finally { for (const x of [tmp, tmp2, tmpSrc]) if (x) try { fs.unlinkSync(x); } catch (e) {} }
  }
  function vnext(){ if (vrun || !vqueue.length) return; const j = vqueue.shift(); vrun = true;
    legere(j.u).then(j.res, j.rej).finally(() => { vrun = false; vnext(); }); }
  function prepVideo(u){
    if (!ffmpeg || !OK_URL(u)) return Promise.reject(new Error("non")); const f = vfile(u); if (fs.existsSync(f)) return Promise.resolve(f);
    if (vpending.has(u)) return vpending.get(u);
    const p = new Promise((res, rej) => { vqueue.push({ u, res, rej }); vnext(); }).finally(() => vpending.delete(u));
    p.catch(e => console.error("Vidéo légère :", e.message)); vpending.set(u, p); return p;
  }
  app.locals.prepVideo = u => { prepVideo(u).catch(() => {}); };
  /** Copie légère prête : son chemin ; sinon null (et elle se prépare). */
  app.locals.copieLegere = u => { if (!ffmpeg || !OK_URL(u) || !isVideo(u)) return null; const lf = localFile(u); if (lf && estCopie(lf)) return lf;
    const f = vfile(u); if (fs.existsSync(f)) return f; prepVideo(u).catch(() => {}); return null; };
  /** Adresse /f/… de la copie légère si elle est prête, sinon l'adresse d'origine. */
  app.locals.adresseLegere = u => { const f = app.locals.copieLegere(u); return f ? "/f/" + path.basename(f) : u; };
  app.get("/api/video", (req, res) => {
    const u = String(req.query.u || ""); if (!OK_URL(u) || !isVideo(u)) return res.status(400).end();
    const lf = localFile(u); const f = lf && estCopie(lf) ? lf : vfile(u);
    if (fs.existsSync(f)){ const now = new Date(); try { fs.utimesSync(f, now, now); } catch (e) {}
      return res.sendFile(f, { headers: { "Cache-Control": "public, max-age=31536000, immutable" } }); }
    prepVideo(u).catch(() => {});
    res.setHeader("Cache-Control", "no-store"); res.redirect(302, u);
  });
  // Copies plus servies depuis 45 jours : effacées
  setInterval(() => { try { const lim = Date.now() - 45 * 86400000; fs.readdirSync(VDIR).forEach(n => { const p = path.join(VDIR, n); if (fs.statSync(p).mtimeMs < lim) fs.unlinkSync(p); }); } catch (e) {} }, 12 * 3600000).unref();

  // Préparation en arrière-plan dès que les publications sont lues (le client trouve les miniatures prêtes)
  app.locals.warmThumbs = posts => { if (!sharp) return;
    (posts || []).forEach(p => (p.media || []).forEach((m, i) => { if (!OK_URL(m.url)) return; if (m.video && !ffmpeg) return;
      build(m.url, 480).catch(() => {}); if (m.video) { build(m.url, 1080).catch(() => {}); prepVideo(m.url).catch(() => {}); } else if (i === 0) build(m.url, 1440).catch(() => {}); })); };
};
