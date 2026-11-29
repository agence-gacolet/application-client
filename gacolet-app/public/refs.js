/* Réfs décortiquées (29/11/2026, Matis) : envoyer une vidéo de référence ou un lien, recevoir la fiche pour la refaire.
   Fichier à part de gestion.js (chargé juste après) : il ajoute la rubrique « Réfs » dans Production.
   Le Mac de montage fait l'analyse (outils-mac/refs/worker.js) : téléchargement, plans, transcription, fiche rédigée par Claude Code. */
(function(){
  const G = window.GCX; if (!G) return;
  const { VIEWS, NAV_GROUPS, ICONS, SHORT, RENDER, el, head, btn, segm, fmtD, toast, writable, skeleton, renderSoon, render, fromHash } = G;
  if (!VIEWS.some(v => v[0] === "refs")) VIEWS.push(["refs","Réfs décortiquées"]);
  const prod = NAV_GROUPS.find(g => g[0] === "Production"); if (prod && !prod[1].includes("refs")) prod[1].splice(Math.max(0, prod[1].indexOf("tournage")), 0, "refs");
  ICONS.refs = '<rect x="3" y="5" width="13" height="14" rx="1.5"/><path d="M3 9h13M3 15h13M7 5v4M12 5v4M7 15v4M12 15v4"/><circle cx="17.5" cy="15.5" r="3.2"/><path d="m20 18 2 2"/>';
  SHORT.refs = "Réfs";
  RENDER.refs = vRefs;

  const R = { items: [], loaded: false, loading: false, mac: "", open: "", full: {}, mode: "video", t: 0, sending: false };
  const esc = s => String(s == null ? "" : s);
  const okSrc = u => /^\/f\/[a-f0-9]{32}\.jpg$/.test(String(u || ""));
  const okLink = u => /^https:\/\//.test(String(u || ""));
  const num = (n, d) => (n == null || isNaN(n)) ? "?" : Number(n).toFixed(d == null ? 1 : d).replace(".", ",");

  function load(){
    if (R.loading) return; R.loading = true;
    GC.api("GET","/api/g-refs").then(r => { R.items = r.items || []; R.mac = r.mac || ""; R.loaded = true; })
      .catch(() => { R.loaded = true; }).then(() => { R.loading = false; if (G.S.view === "refs") renderSoon(); poll(); });
  }
  // Tant qu'une réf est en cours, on relit la liste toutes les 15 s
  function poll(){ clearTimeout(R.t); if (G.S.view === "refs" && R.items.some(x => x.status === "wait" || x.status === "run")) R.t = setTimeout(load, 15000); }
  function loadFull(id){
    if (R.full[id] && R.full[id].status === "done") return;
    GC.api("GET","/api/g-refs/" + encodeURIComponent(id)).then(r => { R.full[id] = r; renderSoon(); }).catch(e => { R.full[id] = { error: e.message || "Lecture impossible." }; renderSoon(); });
  }

  // Vignette découpée dans une planche (6 colonnes, 4 lignes, 4 px entre les images)
  function sprite(doc, k, h){
    const c = doc.cell, box = el("div","dq-sp");
    if (!c || k == null){ box.style.height = h + "px"; box.style.width = Math.round(h * 9 / 16) + "px"; return box; }
    const per = c.cols * c.rows_max, page = Math.floor(k / per), idx = k % per, s = h / c.h;
    box.style.width = Math.round(c.w * s) + "px"; box.style.height = h + "px";
    const url = (doc.planches || [])[page];
    if (okSrc(url)){ const im = el("img"); im.src = url; im.alt = ""; im.loading = "lazy";
      im.style.width = (c.cols * c.w + (c.cols - 1) * c.pad) * s + "px";
      im.style.left = -(idx % c.cols) * (c.w + c.pad) * s + "px"; im.style.top = -Math.floor(idx / c.cols) * (c.h + c.pad) * s + "px"; box.appendChild(im); }
    return box;
  }
  const midCell = p => p && p.cells && p.cells.length ? p.cells[Math.floor(p.cells.length / 2)] : null;

  function vRefs(root){
    if (!R.loaded) load(); else poll();
    if (R.open) return vFiche(root, R.open);
    root.appendChild(head("Réfs décortiquées", "Envoie une vidéo de référence ou son lien : la fiche explique comment la refaire, du matériel à l’export."));
    root.appendChild(sendBox());
    const enCours = R.items.filter(x => x.status !== "done");
    if (enCours.length){
      root.appendChild(el("h3","dq-h","En cours"));
      const q = el("div","dq-queue");
      enCours.forEach(x => { const row = el("div","dq-q");
        const st = { wait: ["En attente du Mac","l1"], run: ["Analyse en cours","lemon"], error: ["Erreur","l3"] }[x.status] || [x.status,""];
        row.appendChild(el("span","pill " + st[1], st[0]));
        row.appendChild(el("span","dq-src", x.lien || x.file || "vidéo"));
        row.appendChild(el("span","note", (x.by ? x.by + ", " : "") + fmtD(String(x.at || "").slice(0, 10))));
        const acts = el("span","dq-qa");
        if (x.status === "error") acts.appendChild(btn("Relancer","sm", () => GC.api("POST","/api/g-refs/" + x.id + "/relance").then(load).catch(e => toast(e.message))));
        acts.appendChild(btn("Retirer","sm", () => GC.api("DELETE","/api/g-refs/" + x.id).then(load).catch(e => toast(e.message))));
        row.appendChild(acts); q.appendChild(row);
        if (x.status === "error" && x.error) q.appendChild(el("p","dq-err", x.error));
      });
      root.appendChild(q);
      const age = R.mac ? (Date.now() - Date.parse(R.mac)) / 60000 : Infinity;
      if (age > 3) root.appendChild(el("p","note dq-mac", "Le Mac de montage n’a pas relevé la file depuis " + (isFinite(age) ? Math.round(age) + " min" : "longtemps") + " : la fiche partira dès qu’il est allumé."));
    }
    const done = R.items.filter(x => x.status === "done");
    root.appendChild(el("h3","dq-h","Bibliothèque" + (done.length ? " · " + done.length : "")));
    if (!done.length){ root.appendChild(el("p","empty", R.loaded ? "Aucune réf pour l’instant." : "Lecture en cours…")); return; }
    const g = el("div","dq-lib");
    done.forEach(x => { const a = el("button","dq-card"); a.type = "button"; a.onclick = () => { R.open = x.id; loadFull(x.id); window.scrollTo(0, 0); render(); };
      const th = el("div","dq-th"); th.appendChild(sprite(x, x.vignette, 190)); a.appendChild(th);
      const b = el("div","dq-cb"); b.appendChild(el("b", null, x.titre || "Sans titre"));
      b.appendChild(el("span","note", [x.genre, fmtD(String(x.at || "").slice(0, 10))].filter(Boolean).join(" · "))); a.appendChild(b); g.appendChild(a); });
    root.appendChild(g);
  }

  function sendBox(){
    const box = el("div","dq-send");
    box.appendChild(segm([["video","Vidéo"],["lien","Lien Instagram, TikTok, YouTube…"]], R.mode, v => { R.mode = v; render(); }));
    const note = el("textarea","dq-note"); note.id = "dq-note"; note.rows = 2; note.placeholder = "Facultatif : ce qui t’intéresse dans cette réf (le rythme, la lumière, les textes…)";
    const status = el("p","note");
    const send = body => { if (!writable()) return toast("Consultation seule."); R.sending = true;
      return GC.api("POST","/api/g-refs", Object.assign({ note: note.value.trim() }, body)).then(() => { toast("Réf envoyée au Mac de montage."); note.value = ""; load(); })
        .catch(e => { status.textContent = e.message || "Envoi refusé."; }).then(() => { R.sending = false; }); };
    if (R.mode === "lien"){
      const i = el("input","dq-in"); i.id = "dq-lien"; i.type = "url"; i.inputMode = "url"; i.placeholder = "https://www.instagram.com/reel/…";
      const go = btn("Décortiquer","lemon", () => { const v = i.value.trim(); if (!/^https:\/\/\S+\.\S+/.test(v)){ status.textContent = "Colle un lien complet qui commence par https://"; i.focus(); return; } go.disabled = true; send({ lien: v }).then(() => { i.value = ""; go.disabled = false; }); });
      i.onkeydown = e => { if (e.key === "Enter") go.click(); };
      box.append(i, note, el("div","dq-row"), status); box.querySelector(".dq-row").append(go, el("span","note","Le Mac télécharge la vidéo, transcrit la voix et rédige la fiche."));
    } else {
      const fi = el("input"); fi.type = "file"; fi.accept = "video/*"; fi.hidden = true;
      const dz = el("div","pd-drop dq-drop"); dz.innerHTML = "<b>Choisir ou glisser la vidéo de référence</b><span>depuis la pellicule ou l’ordinateur · MP4, MOV</span>";
      const up = file => { if (!file) return; if (!G.S.assets) return toast("Envoi de fichiers indisponible ici."); if (!writable()) return toast("Consultation seule.");
        dz.classList.add("busy"); dz.querySelector("b").textContent = "Envoi… 0 %";
        G.S.assets.upload(file, f => { dz.querySelector("b").textContent = "Envoi… " + Math.floor(f * 100) + " %"; })
          .then(r => send({ url: r.url, file: file.name }))
          .catch(e => { status.textContent = (e && e.message) || "Envoi interrompu, recommence."; })
          .then(() => { dz.classList.remove("busy"); dz.querySelector("b").textContent = "Choisir ou glisser la vidéo de référence"; }); };
      dz.onclick = () => fi.click(); fi.onchange = () => { up(fi.files[0]); fi.value = ""; };
      dz.ondragover = e => { e.preventDefault(); dz.classList.add("on"); }; dz.ondragleave = () => dz.classList.remove("on");
      dz.ondrop = e => { e.preventDefault(); dz.classList.remove("on"); up(e.dataTransfer.files[0]); };
      box.append(fi, dz, note, status);
    }
    return box;
  }

  function list(items, cls){ const u = el("ul", cls || null); (items || []).forEach(t => u.appendChild(el("li", null, t))); return u; }

  function vFiche(root, id){
    const back = btn("← Toutes les réfs","sm", () => { R.open = ""; render(); });
    const r = R.full[id];
    if (!r){ loadFull(id); root.appendChild(head("Réf", "", [back])); root.appendChild(skeleton()); return; }
    if (r.error && !r.fiche){ root.appendChild(head("Réf", "", [back])); root.appendChild(el("p","empty", r.error)); return; }
    const f = r.fiche || {}, m = r.mesures || {};
    const del = btn("Supprimer","sm", () => { if (del.dataset.sure){ GC.api("DELETE","/api/g-refs/" + id).then(() => { R.open = ""; delete R.full[id]; load(); }).catch(e => toast(e.message)); return; } del.dataset.sure = "1"; del.textContent = "Confirmer la suppression"; del.classList.add("danger"); });
    root.appendChild(head(f.titre || "Réf", f.resume || "", [back, del]));
    const top = el("div","dq-top");
    const chips = el("div","chips"); [f.genre, f.difficulte && "Difficulté : " + f.difficulte, f.budget_materiel && "Matériel : " + f.budget_materiel, f.temps && f.temps.tournage && "Tournage : " + f.temps.tournage, f.temps && f.temps.montage && "Montage : " + f.temps.montage].filter(Boolean).forEach(t => chips.appendChild(el("span","chip", t)));
    top.appendChild(chips);
    const src = el("p","note"); src.append("Source : ");
    if (okLink(r.lien)){ const a = el("a", null, r.auteur || r.lien); a.href = r.lien; a.target = "_blank"; a.rel = "noopener"; src.appendChild(a); }
    else if (r.url){ const a = el("a", null, r.file || "vidéo envoyée"); a.href = r.url; a.target = "_blank"; src.appendChild(a); }
    else src.append(r.file || "vidéo envoyée");
    if (r.by) src.append(" · envoyée par " + r.by);
    top.appendChild(src); root.appendChild(top);

    const s = m.son || {}, nums = [[num(m.duree_s, 0) + " s","durée"],[m.format || "?", (m.largeur || "?") + "×" + (m.hauteur || "?") + (m.ips ? " · " + num(m.ips, 2) + " i/s" : "")],[m.nb_plans,"plans"],[num(m.duree_moy_plan_s, 2) + " s","par plan en moyenne"],[num(m.coupes_par_minute),"coupes par minute"]];
    if (s.lufs_integre != null) nums.push([num(s.lufs_integre) + " LUFS","volume intégré"]);
    if (m.parole && m.parole.mots_par_seconde) nums.push([num(m.parole.mots_par_seconde) + " mots/s","débit de parole"]);
    const nb = el("div","dq-nums"); nums.forEach(([b, l]) => { const d = el("div","dq-num"); d.append(el("b", null, String(b)), el("span", null, l)); nb.appendChild(d); }); root.appendChild(nb);

    if ((r.plans || []).length){ root.appendChild(el("h3","dq-h","Tous les plans, dans l’ordre"));
      const st = el("div","dq-strip"); r.plans.forEach(p => st.appendChild(sprite(r, midCell(p), 92))); root.appendChild(st); }

    const grid = el("div","dq-grid");
    (f.sections || []).forEach(sec => { const c = el("section","dq-box"); c.appendChild(el("h4", null, sec.titre)); c.appendChild(list(sec.points)); grid.appendChild(c); });
    root.appendChild(grid);

    if ((f.plans || []).length){
      root.appendChild(el("h3","dq-h","Plan par plan"));
      const byN = new Map((r.plans || []).map(p => [p.n, p]));
      const vert = r.cell && r.cell.h > r.cell.w;
      f.plans.forEach(p => { const ns = String(p.n).split("-").map(Number), a = ns[0], b = ns[1] || ns[0];
        const row = el("div","dq-plan"), ims = el("div","dq-ims");
        for (let k = a, c = 0; k <= b && c < 3; k++) if (byN.has(k)){ ims.appendChild(sprite(r, midCell(byN.get(k)), vert ? 150 : 84)); c++; }
        const tx = el("div"); const pa = byN.get(a), pb = byN.get(b);
        tx.appendChild(el("div","dq-tc", "P" + p.n + (pa && pb ? " · " + num(pa.debut) + " à " + num(pb.fin) + " s" : "")));
        const dl = el("dl"); [["quoi","Plan"],["cadre","Cadre"],["mouvement","Mouvement"],["reglages","Réglages"],["montage","Au montage"]].forEach(([k, l]) => { if (p[k]){ dl.append(el("dt", null, l), el("dd", null, p[k])); } });
        tx.appendChild(dl); row.append(ims, tx); root.appendChild(row); });
    }
    const bot = el("div","dq-grid");
    if ((f.liste_tournage || []).length){ const c = el("section","dq-box"); c.appendChild(el("h4", null, "Liste de tournage"));
      const u = el("ul","dq-check"); f.liste_tournage.forEach((t, i) => { const li = el("li"), cb = el("input"); cb.type = "checkbox"; cb.id = "dq-c" + i; const lb = el("label", null, t); lb.htmlFor = cb.id; li.append(cb, lb); u.appendChild(li); }); c.appendChild(u); bot.appendChild(c); }
    if ((f.version_agence || []).length){ const c = el("section","dq-box"); c.appendChild(el("h4", null, "Version Gacolet, pour nos clients")); c.appendChild(list(f.version_agence)); bot.appendChild(c); }
    if ((f.pieges || []).length){ const c = el("section","dq-box"); c.appendChild(el("h4", null, "Pièges à éviter")); c.appendChild(list(f.pieges)); bot.appendChild(c); }
    root.appendChild(bot);
    if (r.transcription){ const d = el("details","dq-det"); d.appendChild(el("summary", null, "Texte parlé (transcription)")); d.appendChild(el("p", null, r.transcription)); root.appendChild(d); }
    if (r.note){ root.appendChild(el("p","note", "Note à l’envoi : " + r.note)); }
  }

  // La rubrique vient d'être ajoutée : on redessine le menu (et la page si on est déjà sur #refs)
  try { if (location.hash === "#refs") fromHash(); renderSoon(); } catch (e) {}
})();
