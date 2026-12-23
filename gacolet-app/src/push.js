// Notifications push (Web Push, norme RFC 8030 / 8291 / 8292), sans dépendance externe.
// Les clés VAPID sont créées au premier démarrage et gardées en base : aucune clé à saisir.
const crypto = require("crypto");
const http2 = require("http2");

// ---------- Appli Apple (iPhone, iPad) : notifications par le service d'Apple (APNs) ----------
// Clé .p8 créée dans le compte développeur (Certificates, Identifiers & Profiles > Keys, case « Apple Push Notifications service »).
// Variables du serveur : APNS_KEY (contenu du .p8, retours à la ligne gardés ou remplacés par \n), APNS_KEY_ID, APNS_TEAM_ID,
// APNS_TOPIC (identifiant de l'appli, fr.agencegacolet.appli par défaut). Sans ces variables, rien ne part vers Apple et rien ne casse.
const APNS = { jwt: "", at: 0, conns: {} };
function apnsJwt() {
  const key = String(process.env.APNS_KEY || "").replace(/\\n/g, "\n"), kid = process.env.APNS_KEY_ID, iss = process.env.APNS_TEAM_ID;
  if (!key || !kid || !iss) return "";
  if (APNS.jwt && Date.now() - APNS.at < 40 * 60000) return APNS.jwt;
  const enc = o => b64u(JSON.stringify(o)), unsigned = enc({ alg: "ES256", kid }) + "." + enc({ iss, iat: Math.floor(Date.now() / 1000) });
  const sig = crypto.sign("sha256", Buffer.from(unsigned), { key: crypto.createPrivateKey(key), dsaEncoding: "ieee-p1363" });
  APNS.jwt = unsigned + "." + b64u(sig); APNS.at = Date.now(); return APNS.jwt;
}
function apnsConn(env) {
  const host = env === "dev" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  let c = APNS.conns[host];
  if (!c || c.closed || c.destroyed) { c = http2.connect(host); c.on("error", () => {}); c.on("goaway", () => c.close()); c.unref(); APNS.conns[host] = c; }
  return c;
}
// Renvoie le code HTTP d'Apple (200 = parti, 410 = appareil à oublier), ou 0 si la clé n'est pas réglée.
function apnsSend(sub, data) {
  const jwt = apnsJwt(); if (!jwt) return Promise.resolve(0);
  const payload = JSON.stringify({ aps: { alert: { title: String(data.title || "Agence Gacolet"), body: String(data.body || "") }, sound: "default", "thread-id": String(data.tag || "") },
    ch: data.ch || "", url: data.url || "", type: data.type || "" });
  return new Promise(ok => {
    try {
      const r = apnsConn(sub.env).request({ ":method": "POST", ":path": "/3/device/" + sub.apns, authorization: "bearer " + jwt, "apns-topic": process.env.APNS_TOPIC || "fr.agencegacolet.appli",
        "apns-push-type": "alert", "apns-priority": "10", ...(data.tag ? { "apns-collapse-id": String(data.tag).slice(0, 64) } : {}) });
      let code = 0, txt = ""; r.on("response", h => { code = h[":status"]; }); r.on("data", d => { txt += d; });
      r.on("end", () => { if (code !== 200) console.error("APNs", code, txt.slice(0, 200)); ok(/BadDeviceToken|Unregistered/.test(txt) ? 410 : code); });
      r.on("error", e => { console.error("APNs", e.message); ok(0); }); r.setTimeout(10000, () => { r.close(); ok(0); });
      r.end(payload);
    } catch (e) { console.error("APNs", e.message); ok(0); }
  });
}

const b64u = b => Buffer.from(b).toString("base64url");
const unb64u = s => Buffer.from(String(s || ""), "base64url");
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync("sha256", ikm, salt, info, len));

function encrypt(sub, payload) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const me = crypto.createECDH("prime256v1"); me.generateKeys();
  const mePub = me.getPublicKey(), shared = me.computeSecret(ua);
  const ikm = hkdf(auth, shared, Buffer.concat([Buffer.from("WebPush: info\0"), ua, mePub]), 32);
  const salt = crypto.randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head.writeUInt8(65, 20);
  return Buffer.concat([head, mePub, ct]);
}

function vapidHeader(endpoint, keys) {
  const enc = o => b64u(JSON.stringify(o));
  const unsigned = enc({ typ: "JWT", alg: "ES256" }) + "." + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:agencegacolet@gmail.com" });
  const pub = unb64u(keys.pub);
  const key = crypto.createPrivateKey({ key: { kty: "EC", crv: "P-256", x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)), d: keys.priv }, format: "jwk" });
  const sig = crypto.sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" });
  return "vapid t=" + unsigned + "." + b64u(sig) + ", k=" + keys.pub;
}

module.exports = function (db) {
  let ready = null, KEYS = null;
  const init = () => ready || (ready = (async () => {
    await db.run("CREATE TABLE IF NOT EXISTS push_cfg (k VARCHAR(40) NOT NULL PRIMARY KEY, v TEXT NOT NULL)");
    await db.run("CREATE TABLE IF NOT EXISTS push_subs (id VARCHAR(64) NOT NULL PRIMARY KEY, kind VARCHAR(4) NOT NULL, owner VARCHAR(160) NOT NULL, sub TEXT NOT NULL, created_at VARCHAR(30) NOT NULL)");
    const r = await db.one("SELECT v FROM push_cfg WHERE k = 'vapid'");
    if (r) KEYS = JSON.parse(r.v);
    else {
      const e = crypto.createECDH("prime256v1"); e.generateKeys();
      KEYS = { pub: b64u(e.getPublicKey()), priv: b64u(e.getPrivateKey()) };
      await db.run("INSERT INTO push_cfg (k, v) VALUES ('vapid', ?)", [JSON.stringify(KEYS)]);
    }
  })().catch(e => { ready = null; throw e; }));

  const idOf = endpoint => crypto.createHash("sha256").update(String(endpoint)).digest("hex");
  // Appareil Apple : { apns: jeton hexadécimal, env: "dev" | "prod", off: types coupés dans Paramètres de l'appli }
  const TYPES = ["msg", "tache", "rappel", "invit", "valider", "tournage", "bilan"];   // client : msg, valider, tournage, bilan (Matis, 04/12/2026)
  const okApns = s => s && /^[0-9a-f]{64,200}$/i.test(String(s.apns || ""));
  const okSub = s => okApns(s) || s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 && s.keys && s.keys.p256dh && s.keys.auth;

  async function save(kind, owner, sub) {
    await init(); if (!okSub(sub)) throw Object.assign(new Error("Abonnement invalide."), { status: 400 });
    const ios = okApns(sub), id = ios ? idOf("apns:" + String(sub.apns).toLowerCase()) : idOf(sub.endpoint);
    const clean = JSON.stringify(ios ? { apns: String(sub.apns).toLowerCase(), env: sub.env === "dev" ? "dev" : "prod", off: (Array.isArray(sub.off) ? sub.off : []).filter(t => TYPES.includes(t)) }
      : { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } });
    await db.run("DELETE FROM push_subs WHERE id = ?", [id]);
    await db.run("INSERT INTO push_subs (id, kind, owner, sub, created_at) VALUES (?,?,?,?,?)", [id, kind, String(owner).slice(0, 160), clean, new Date().toISOString()]);
  }
  async function remove(endpoint) { await init(); await db.run("DELETE FROM push_subs WHERE id = ?", [idOf(endpoint)]); }
  async function removeApns(token) { await init(); await db.run("DELETE FROM push_subs WHERE id = ?", [idOf("apns:" + String(token || "").toLowerCase())]); }

  // Envoie à toutes les personnes (owners) d’un type donné ; les abonnements expirés sont retirés.
  async function send(kind, owners, data) {
    try {
      await init(); if (!owners.length) return 0;
      const rows = (await db.all("SELECT id, owner, sub FROM push_subs WHERE kind = ?", [kind])).filter(r => owners.includes(r.owner));
      let n = 0;
      await Promise.all(rows.map(async r => {
        try {
          const sub = JSON.parse(r.sub);
          if (sub.apns) {
            if (data.type && (sub.off || []).includes(data.type)) return;
            const code = await apnsSend(sub, data);
            if (code === 410) await db.run("DELETE FROM push_subs WHERE id = ?", [r.id]); else if (code === 200) n++;
            return;
          }
          const body = encrypt(sub, JSON.stringify(data));
          const res = await fetch(sub.endpoint, { method: "POST", headers: { Authorization: vapidHeader(sub.endpoint, KEYS), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" }, body });
          if (res.status === 404 || res.status === 410) await db.run("DELETE FROM push_subs WHERE id = ?", [r.id]);
          else if (res.ok) n++;
          else console.error("Push", res.status, (await res.text()).slice(0, 200));
        } catch (e) { console.error("Push", e.message); }
      }));
      return n;
    } catch (e) { console.error("Push", e.message); return 0; }
  }
  return { init, save, remove, removeApns, send, apnsPret: () => !!apnsJwt(), apnsOubli: () => { APNS.jwt = ""; APNS.at = 0; }, key: async () => { await init(); return KEYS.pub; }, _encrypt: encrypt, _vapid: vapidHeader };
};
