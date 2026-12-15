import { FOODS, FOOD_KEYS } from '../../foods.js';
/* Serveur du site Hybride Coaching (Cloudflare Pages Functions + base D1)
   Toutes les routes commencent par /api/ . La base de donnees est liee sous le nom DB. */

const CATALOG = {
  "Formation PDF - Création de site": 15,
  "Performance en salle de musculation": 20,
  "Performance à la maison ou en extérieur": 20,
  "Nutrition seul": 10,
  "Nutrition avec accompagnement": 5,
  "Détente en salle de musculation": 15,
  "Détente à la maison ou en extérieur": 15,
  "Bench": 15,
  "Deadlift": 15,
  "Squat": 15,
  "Sbd Powerlifting": 20,
  "3 Fois Full": 15,
  "Gym Bro": 15,
  "Le Double Double": 15,
  "Jambe De Fer": 15,
  "Popeye": 15,
  "Home Body": 15,
  "Détente en salle de musculation + suivi": 20,
  "Détente à la maison ou en extérieur + suivi": 20,
  "Performance en salle de musculation + suivi": 25,
  "Performance à la maison ou en extérieur + suivi": 25,
  "Bench + suivi": 20,
  "Deadlift + suivi": 20,
  "Squat + suivi": 20,
  "Sbd Powerlifting + suivi": 25,
  "3 Fois Full + suivi": 20,
  "Gym Bro + suivi": 20,
  "Le Double Double + suivi": 20,
  "Jambe De Fer + suivi": 20,
  "Popeye + suivi": 20,
  "Home Body + suivi": 20,
  "Coaching sur mesure, 1 mois": 30,
  "All Inclusive, 1 mois": 70,
  "All Inclusive, 6 mois": 336,
  "All Inclusive, 12 mois": 588,
  "Coaching course à pied, 2 mois": 30,
  "Coaching course à pied, 6 mois": 75,
  "Coaching course à pied, saison complète": 120
};

const enc = new TextEncoder();
const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100000;
const COOKIE = 'hc_session';

/* ---------- utilitaires ---------- */
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });
}
const b64 = (buf) => { let s = ''; new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b))); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function sha256hex(str) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(str))); }
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function hashPassword(password, saltBytes) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: PBKDF2_ITERATIONS }, key, 256);
  return b64(bits);
}
function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  for (const part of c.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}
function cookieHeader(value, maxAge) {
  return `${COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
const clean = (v, max) => String(v ?? '').trim().slice(0, max);
const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,200}\.[^\s@]{2,}$/.test(e) && e.length <= 150;

async function readBody(request) {
  const ct = request.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new HttpError(415, 'Format de requete invalide.');
  try { return await request.json(); } catch (e) { throw new HttpError(400, 'Requete illisible.'); }
}
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

/* ---------- sessions ---------- */
async function createSession(env, userId) {
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256hex(raw);
  await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_DAYS} days'))`)
    .bind(tokenHash, userId).run();
  return raw;
}
async function currentUser(request, env) {
  const raw = getCookie(request, COOKIE);
  if (!raw || !/^[0-9a-f]{64}$/.test(raw)) return null;
  const tokenHash = await sha256hex(raw);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.prenom, u.nom, u.tel FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > datetime('now')`).bind(tokenHash).first();
  return row || null;
}
const publicUser = (u) => ({ prenom: u.prenom, nom: u.nom, email: u.email, tel: u.tel || '' });

/* ---------- limitation des essais ---------- */
async function tooManyFails(env, key, max) {
  const since = Date.now() - 15 * 60 * 1000;
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_fails WHERE email = ? AND ts > ?').bind(key, since).first();
  return (r?.n || 0) >= max;
}
async function addFail(env, key) {
  await env.DB.prepare('INSERT INTO login_fails (email, ts) VALUES (?, ?)').bind(key, Date.now()).run();
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM login_fails WHERE ts < ?').bind(Date.now() - 24 * 3600 * 1000).run();
}

/* ---------- administration ---------- */
/* connexion administrateur : mot de passe (variable ADMIN_PASSWORD) + code a 3 chiffres envoye par e-mail (ADMIN_EMAIL, via Resend).
   Sans la double verification configuree, le mot de passe seul suffit. */
const twoFaOn = (env) => !!(env.ADMIN_EMAIL && env.RESEND_API_KEY && env.MAIL_FROM);
/* le mot de passe vient soit de la variable ADMIN_PASSWORD (Cloudflare), soit de la base (cree puis modifie depuis /admin) */
async function storedPw(env) {
  const r = await env.DB.prepare("SELECT value FROM settings WHERE key = 'admin_pw'").first();
  try { return r ? JSON.parse(r.value) : null; } catch (e) { return null; }
}
async function pwConfigured(env) {
  if (env.ADMIN_PASSWORD) return true;
  if (await storedPw(env)) return true;
  return !!(await env.DB.prepare("SELECT 1 AS x FROM settings WHERE key = 'admin_key_hash'").first());
}
async function passwordOk(env, pw) {
  if (typeof pw !== 'string' || !pw || pw.length > 200) return false;
  if (env.ADMIN_PASSWORD) return safeEqual(await sha256hex(env.ADMIN_PASSWORD), await sha256hex(pw));
  const st = await storedPw(env);
  if (st) return safeEqual(st.h, await hashPassword(pw, unb64(st.s)));
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'admin_key_hash'").first();
  return !!(row && safeEqual(row.value, await sha256hex(pw)));
}
async function savePw(env, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('admin_pw', JSON.stringify({ s: b64(salt), h: await hashPassword(pw, salt) })).run();
}
const pwValid = (pw) => typeof pw === 'string' && pw.length >= 10 && pw.length <= 200;
async function newAdminSession(env) {
  const token = 'S.' + hex(crypto.getRandomValues(new Uint8Array(24)));
  const exp = Date.now() + 8 * 3600 * 1000;
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').bind('adm_s_' + await sha256hex(token), String(exp)).run();
  if (Math.random() < 0.1) await env.DB.prepare("DELETE FROM settings WHERE key LIKE 'adm_s_%' AND CAST(value AS INTEGER) < ?").bind(Date.now()).run();
  return token;
}
async function checkAdmin(env, key) {
  if (await tooManyFails(env, '__admin__', 10)) throw new HttpError(429, 'Trop d’essais. Reessaie dans 15 minutes.');
  let ok = false;
  if (typeof key === 'string' && key.startsWith('S.')) {
    const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind('adm_s_' + await sha256hex(key)).first();
    ok = !!(row && parseInt(row.value, 10) > Date.now());
  } else if (!twoFaOn(env)) ok = await passwordOk(env, key);
  if (!ok) { await addFail(env, '__admin__'); throw new HttpError(401, 'Acces refuse.'); }
}
async function adminLogin(request, env) {
  const b = await readBody(request);
  if (await tooManyFails(env, '__admin__', 10)) throw new HttpError(429, 'Trop d’essais. Reessaie dans 15 minutes.');
  if (!(await pwConfigured(env))) return json({ ok: true, step: 'setup' });
  if (!(await passwordOk(env, b.password))) { await addFail(env, '__admin__'); throw new HttpError(401, 'Mot de passe incorrect.'); }
  if (!twoFaOn(env)) return json({ ok: true, step: 'ok', token: await newAdminSession(env) });
  const code = String(crypto.getRandomValues(new Uint16Array(1))[0] % 1000).padStart(3, '0');
  await env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind('admin_2fa', JSON.stringify({ h: await sha256hex('c' + code), exp: Date.now() + 5 * 60 * 1000, tries: 0 })).run();
  const r = await sendMail(env, env.ADMIN_EMAIL, 'Code de connexion · Hybride Coaching', 'Ton code de connexion : ' + code + '\nIl est valable 5 minutes et ne fonctionne qu’une fois.');
  if (!r.sent) throw new HttpError(502, 'Envoi du code impossible' + (r.error ? ' (' + r.error + ')' : '') + '.');
  return json({ ok: true, step: 'code' });
}

/* premiere utilisation : creation du mot de passe depuis /admin (possible seulement tant qu'aucun mot de passe n'existe) */
async function adminSetup(request, env) {
  const b = await readBody(request);
  if (await pwConfigured(env)) throw new HttpError(403, 'Un mot de passe existe déjà.');
  if (!pwValid(b.password)) throw new HttpError(400, 'Choisis un mot de passe d’au moins 10 caractères.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind('admin_pw', JSON.stringify({ s: b64(salt), h: await hashPassword(b.password, salt) })).run();
  if (!ins.meta || ins.meta.changes !== 1) throw new HttpError(403, 'Un mot de passe existe déjà.');
  return json({ ok: true, token: await newAdminSession(env) });
}
async function adminPassword(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  if (env.ADMIN_PASSWORD) throw new HttpError(400, 'Ton mot de passe est défini dans Cloudflare (ADMIN_PASSWORD) : change-le là-bas.');
  if (!(await passwordOk(env, b.current))) { await addFail(env, '__admin__'); throw new HttpError(401, 'Mot de passe actuel incorrect.'); }
  if (!pwValid(b.next)) throw new HttpError(400, 'Choisis un mot de passe d’au moins 10 caractères.');
  await savePw(env, b.next);
  await env.DB.prepare("DELETE FROM settings WHERE key LIKE 'adm_s_%' AND key != ?").bind('adm_s_' + await sha256hex(b.key)).run();
  return json({ ok: true });
}

async function adminVerify(request, env) {
  const b = await readBody(request);
  if (await tooManyFails(env, '__admin__', 10)) throw new HttpError(429, 'Trop d’essais. Reessaie dans 15 minutes.');
  if (!(await passwordOk(env, b.password))) { await addFail(env, '__admin__'); throw new HttpError(401, 'Mot de passe incorrect.'); }
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'admin_2fa'").first();
  let st = null; try { st = row ? JSON.parse(row.value) : null; } catch (e) { st = null; }
  if (!st || st.exp < Date.now() || st.tries >= 3) { await env.DB.prepare("DELETE FROM settings WHERE key = 'admin_2fa'").run(); throw new HttpError(401, 'Code expiré. Recommence la connexion.'); }
  const good = safeEqual(st.h, await sha256hex('c' + String(b.code || '').trim()));
  if (!good) {
    st.tries++;
    await env.DB.prepare('UPDATE settings SET value = ? WHERE key = ?').bind(JSON.stringify(st), 'admin_2fa').run();
    await addFail(env, '__admin__');
    throw new HttpError(401, 'Code incorrect.');
  }
  await env.DB.prepare("DELETE FROM settings WHERE key = 'admin_2fa'").run();
  return json({ ok: true, token: await newAdminSession(env) });
}

/* ---------- routes ---------- */
async function register(request, env) {
  const b = await readBody(request);
  const prenom = clean(b.prenom, 60), nom = clean(b.nom, 60), tel = clean(b.tel, 30);
  const email = clean(b.email, 150).toLowerCase(), password = String(b.password ?? '');
  if (!prenom || !nom) throw new HttpError(400, 'Renseigne ton prenom et ton nom.');
  if (!validEmail(email)) throw new HttpError(400, 'Renseigne une adresse email valide.');
  if (password.length < 8 || password.length > 100) throw new HttpError(400, 'Le mot de passe doit contenir entre 8 et 100 caracteres.');
  const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (exists) throw new HttpError(409, 'Un compte existe deja avec cet email. Connecte-toi.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt);
  const res = await env.DB.prepare('INSERT INTO users (email, prenom, nom, tel, pass_hash, salt) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(email, prenom, nom, tel, hash, b64(salt)).run();
  const userId = res.meta.last_row_id;
  const token = await createSession(env, userId);
  return json({ ok: true, user: { prenom, nom, email, tel } }, 200, { 'set-cookie': cookieHeader(token, SESSION_DAYS * 86400) });
}

async function login(request, env) {
  const b = await readBody(request);
  const email = clean(b.email, 150).toLowerCase(), password = String(b.password ?? '');
  if (!validEmail(email) || !password) throw new HttpError(400, 'Renseigne ton email et ton mot de passe.');
  if (await tooManyFails(env, email, 8)) throw new HttpError(429, 'Trop d’essais. Reessaie dans 15 minutes.');
  const u = await env.DB.prepare('SELECT id, email, prenom, nom, tel, pass_hash, salt FROM users WHERE email = ?').bind(email).first();
  const salt = u ? unb64(u.salt) : crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt);
  if (!u || !safeEqual(hash, u.pass_hash)) {
    await addFail(env, email);
    throw new HttpError(401, 'Email ou mot de passe incorrect.');
  }
  await env.DB.prepare('DELETE FROM login_fails WHERE email = ?').bind(email).run();
  const token = await createSession(env, u.id);
  return json({ ok: true, user: publicUser(u) }, 200, { 'set-cookie': cookieHeader(token, SESSION_DAYS * 86400) });
}

async function logout(request, env) {
  const raw = getCookie(request, COOKIE);
  if (raw && /^[0-9a-f]{64}$/.test(raw)) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256hex(raw)).run();
  }
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
}

async function me(request, env) {
  const u = await currentUser(request, env);
  if (!u) return json({ user: null, orders: [] });
  const { results } = await env.DB.prepare(
    'SELECT ref, produit, prix_eur, methode, status, created_at, paid_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 200').bind(u.id).all();
  const { results: fl } = await env.DB.prepare(
    `SELECT f.id, f.name, f.size, o.ref FROM order_files f JOIN orders o ON o.id = f.order_id WHERE o.user_id = ? AND o.status = 'payee' ORDER BY f.id`).bind(u.id).all();
  for (const o of results) o.files = fl.filter((f) => f.ref === o.ref).map((f) => ({ id: f.id, name: f.name, size: f.size }));
  return json({ user: publicUser(u), orders: results });
}

/* ---------- PDF par commande (stockage prive R2) ---------- */
const MAX_PDF = 30 * 1024 * 1024;
function needFiles(env) { if (!env.FILES) throw new HttpError(503, 'Le stockage des PDF n’est pas encore relie au site.'); }
async function adminFileUpload(request, env) {
  needFiles(env);
  await checkAdmin(env, request.headers.get('x-admin-key') || '');
  const url = new URL(request.url);
  const orderId = parseInt(url.searchParams.get('order'), 10);
  const order = Number.isInteger(orderId) ? await env.DB.prepare('SELECT id FROM orders WHERE id = ?').bind(orderId).first() : null;
  if (!order) throw new HttpError(404, 'Commande introuvable.');
  let name = clean(url.searchParams.get('name') || 'programme.pdf', 90).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
  if (!/\.pdf$/i.test(name)) name += '.pdf';
  const len = parseInt(request.headers.get('content-length') || '0', 10);
  if (len > MAX_PDF) throw new HttpError(413, 'Fichier trop lourd (30 Mo maximum).');
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 100 || buf.byteLength > MAX_PDF) throw new HttpError(400, 'Fichier invalide ou trop lourd (30 Mo maximum).');
  if (new TextDecoder().decode(new Uint8Array(buf.slice(0, 5))) !== '%PDF-') throw new HttpError(400, 'Ce fichier n’est pas un PDF.');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM order_files WHERE order_id = ?').bind(orderId).first();
  if ((n?.n || 0) >= 20) throw new HttpError(400, 'Maximum 20 fichiers par commande.');
  const key = 'orders/' + orderId + '/' + hex(crypto.getRandomValues(new Uint8Array(8))) + '.pdf';
  await env.FILES.put(key, buf, { httpMetadata: { contentType: 'application/pdf' } });
  const r = await env.DB.prepare('INSERT INTO order_files (order_id, name, r2_key, size) VALUES (?, ?, ?, ?)').bind(orderId, name, key, buf.byteLength).run();
  return json({ ok: true, id: r.meta.last_row_id, name, size: buf.byteLength });
}
async function adminFileDel(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const f = await env.DB.prepare('SELECT id, r2_key FROM order_files WHERE id = ?').bind(parseInt(b.id, 10) || 0).first();
  if (!f) throw new HttpError(404, 'Fichier introuvable.');
  if (env.FILES) await env.FILES.delete(f.r2_key);
  await env.DB.prepare('DELETE FROM order_files WHERE id = ?').bind(f.id).run();
  return json({ ok: true });
}
async function downloadFile(request, env, id) {
  needFiles(env);
  const u = await currentUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi pour telecharger ton programme.');
  const f = await env.DB.prepare(
    `SELECT f.name, f.r2_key FROM order_files f JOIN orders o ON o.id = f.order_id WHERE f.id = ? AND o.user_id = ? AND o.status = 'payee'`).bind(id, u.id).first();
  if (!f) throw new HttpError(404, 'Fichier introuvable.');
  const obj = await env.FILES.get(f.r2_key);
  if (!obj) throw new HttpError(404, 'Fichier introuvable.');
  const safe = f.name.replace(/[^\w.\- ]+/g, '_');
  return new Response(obj.body, { headers: {
    'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-length': String(obj.size) } });
}

async function deleteAccount(request, env) {
  const u = await currentUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi.');
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run();
  await env.DB.prepare('UPDATE orders SET user_id = NULL, client_prenom = ?, client_nom = ?, client_tel = ?, client_email = ? WHERE user_id = ?')
    .bind(u.prenom, u.nom, u.tel || '', u.email, u.id).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id).run();
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
}


/* ---------- codes promo ---------- */
const PROMO_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function promoClean(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30); }
function round2(n) { return Math.round(n * 100) / 100; }
async function promoLookup(env, rawCode, produit) {
  const code = promoClean(rawCode);
  if (!code) throw new HttpError(400, 'Saisis un code promo.');
  const p = await env.DB.prepare('SELECT * FROM promo_codes WHERE code = ?').bind(code).first();
  if (!p || !p.active) throw new HttpError(404, "Ce code promo n'existe pas ou n'est plus actif.");
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  if (p.starts_at && p.starts_at > now) throw new HttpError(400, "Ce code promo n'est pas encore valable.");
  if (p.expires_at && p.expires_at < now) throw new HttpError(400, 'Ce code promo a expiré.');
  if (p.max_uses) {
    const u = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE promo_code = ? AND status != 'annulee'").bind(code).first();
    if ((u?.n || 0) >= p.max_uses) throw new HttpError(400, "Ce code promo a atteint son nombre maximum d'utilisations.");
  }
  const base = CATALOG[produit];
  if (base == null) throw new HttpError(400, 'Programme inconnu.');
  const percent = Math.min(100, Math.max(0, Number(p.percent) || 0));
  const discount = round2(base * percent / 100);
  return { code, percent, base, discount, final: round2(base - discount), expires_at: p.expires_at || null, referrer: p.referrer_user || null };
}
async function promoCheck(request, env) {
  const b = await readBody(request);
  const produit = clean(b.produit, 120);
  if (!Object.prototype.hasOwnProperty.call(CATALOG, produit)) throw new HttpError(400, 'Programme inconnu.');
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM promo_tries WHERE ip = ? AND at > datetime('now','-10 minutes')").bind(ip).first().catch(() => null);
  if (r && r.n >= 30) throw new HttpError(429, 'Trop de tentatives. Réessaie dans quelques minutes.');
  await env.DB.prepare('INSERT INTO promo_tries (ip) VALUES (?)').bind(ip).run().catch(() => {});
  const q = await promoLookup(env, b.code, produit);
  return json({ ok: true, code: q.code, percent: q.percent, base: q.base, discount: q.discount, final: q.final });
}
function promoRow(p, uses, revenue) {
  return { id: p.id, code: p.code, percent: p.percent, starts_at: p.starts_at, expires_at: p.expires_at, max_uses: p.max_uses, active: !!p.active, note: p.note, created_at: p.created_at, uses: uses || 0, revenue: round2(revenue || 0) };
}
async function adminPromos(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare('SELECT * FROM promo_codes ORDER BY id DESC LIMIT 500').all();
  const { results: us } = await env.DB.prepare("SELECT promo_code, COUNT(*) AS n, SUM(CASE WHEN status='payee' THEN prix_eur ELSE 0 END) AS rev, SUM(discount_eur) AS disc FROM orders WHERE promo_code IS NOT NULL AND status != 'annulee' GROUP BY promo_code").all();
  const m = {}; for (const u of us) m[u.promo_code] = u;
  return json({ promos: results.map((p) => ({ ...promoRow(p, m[p.code]?.n, m[p.code]?.rev), discount_total: round2(m[p.code]?.disc || 0) })) });
}
async function adminPromoNew(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const percent = Number(String(b.percent).replace(',', '.'));
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new HttpError(400, 'Le pourcentage doit être entre 0 et 100.');
  let code = promoClean(b.code);
  if (!code) { for (let i = 0; i < 5 && !code; i++) { const a = crypto.getRandomValues(new Uint8Array(8)); const c = Array.from(a, (x) => PROMO_ALPHA[x % PROMO_ALPHA.length]).join(''); const e = await env.DB.prepare('SELECT 1 FROM promo_codes WHERE code = ?').bind(c).first(); if (!e) code = c; } }
  if (!code) throw new HttpError(500, 'Impossible de générer un code.');
  const ex = await env.DB.prepare('SELECT 1 FROM promo_codes WHERE code = ?').bind(code).first();
  if (ex) throw new HttpError(409, 'Ce code existe déjà.');
  const fmt = (d) => d.toISOString().replace('T', ' ').slice(0, 19);
  const now = new Date();
  let starts = null, expires = null;
  if (b.starts && isDay(String(b.starts))) starts = String(b.starts) + ' 00:00:00';
  const days = parseInt(b.days, 10);
  if (b.expires && isDay(String(b.expires))) expires = String(b.expires) + ' 23:59:59';
  else if (Number.isInteger(days) && days > 0) {
    const base = starts ? new Date(starts.replace(' ', 'T') + 'Z') : now;
    expires = fmt(new Date(Math.max(base.getTime(), now.getTime()) + days * 86400000));
  }
  const mu = parseInt(b.max_uses, 10);
  const maxUses = Number.isInteger(mu) && mu > 0 ? mu : null;
  await env.DB.prepare('INSERT INTO promo_codes (code, percent, starts_at, expires_at, max_uses, note) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(code, Math.round(percent * 100) / 100, starts, expires, maxUses, clean(b.note, 100)).run();
  return json({ ok: true, code });
}
async function adminPromoSet(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.id, 10);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Code invalide.');
  if (b.delete) { await env.DB.prepare('DELETE FROM promo_codes WHERE id = ?').bind(id).run(); return json({ ok: true }); }
  if (b.active !== undefined) await env.DB.prepare('UPDATE promo_codes SET active = ? WHERE id = ?').bind(b.active ? 1 : 0, id).run();
  if (b.expires !== undefined) {
    const e = b.expires ? (isDay(String(b.expires)) ? String(b.expires) + ' 23:59:59' : null) : null;
    if (b.expires && !e) throw new HttpError(400, 'Date invalide.');
    await env.DB.prepare('UPDATE promo_codes SET expires_at = ? WHERE id = ?').bind(e, id).run();
  }
  if (b.max_uses !== undefined) {
    const mu = parseInt(b.max_uses, 10);
    await env.DB.prepare('UPDATE promo_codes SET max_uses = ? WHERE id = ?').bind(Number.isInteger(mu) && mu > 0 ? mu : null, id).run();
  }
  return json({ ok: true });
}

async function createOrder(request, env, opts) {
  const b = opts ? opts.body : await readBody(request);
  const produit = clean(b.produit, 120);
  if (!Object.prototype.hasOwnProperty.call(CATALOG, produit)) throw new HttpError(400, 'Programme inconnu.');
  let prix = CATALOG[produit];
  const prixBase = prix;
  let promo = null;
  if (b.promo) { promo = await promoLookup(env, b.promo, produit); prix = promo.final; }
  const methode = ['paypal', 'revolut', 'virement'].includes(b.methode) ? b.methode : null;
  const u = opts ? null : await currentUser(request, env);
  let c;
  if (opts) {
    c = opts.contact;
  } else if (u) {
    c = { prenom: u.prenom, nom: u.nom, tel: u.tel || '', email: u.email };
  } else {
    const g = b.client || {};
    c = { prenom: clean(g.prenom, 60), nom: clean(g.nom, 60), tel: clean(g.tel, 30), email: clean(g.email, 150).toLowerCase() };
    if (!c.prenom || !c.nom || !validEmail(c.email)) throw new HttpError(400, 'Renseigne ton prenom, ton nom et un email valide.');
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE client_email = ? AND created_at > datetime('now','-1 hour')").bind(c.email).first();
    if ((r?.n || 0) >= 10) throw new HttpError(429, 'Trop de commandes en peu de temps.');
  }
  if (promo && promo.referrer) await referralGuard(env, promo.referrer, c.email, opts && opts.appUser);
  const tmp = 'T' + hex(crypto.getRandomValues(new Uint8Array(6)));
  const ins = await env.DB.prepare(
    'INSERT INTO orders (ref, user_id, produit, prix_eur, methode, client_prenom, client_nom, client_tel, client_email, promo_code, discount_eur, prix_base) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(tmp, u ? u.id : null, produit, prix, methode, c.prenom, c.nom, c.tel, c.email, promo ? promo.code : null, promo ? promo.discount : 0, prixBase).run();
  const id = ins.meta.last_row_id;
  const ref = 'HC-' + String(id).padStart(5, '0');
  await env.DB.prepare('UPDATE orders SET ref = ? WHERE id = ?').bind(ref, id).run();
  const niveau = masterLift(produit) && levelOk(masterLift(produit), b.niveau) ? b.niveau : null;
  if (niveau) await env.DB.prepare('UPDATE orders SET niveau = ? WHERE id = ?').bind(niveau, id).run();
  if (['fr', 'en', 'es'].includes(b.lang)) await env.DB.prepare('UPDATE orders SET lang = ? WHERE id = ?').bind(b.lang, id).run();
  if (opts && opts.appUser) await env.DB.prepare('UPDATE orders SET app_user_id = ? WHERE id = ?').bind(opts.appUser, id).run();
  const notes = /^Détente /.test(produit) ? clean(b.notes, 300) : '';
  if (notes) await env.DB.prepare('UPDATE orders SET notes = ? WHERE id = ?').bind(notes, id).run();
  let free = false;
  if (promo && prix === 0) {
    try { await settlePaid(env, id, 'en_attente'); free = true; } catch (e) { console.error('free order', e && e.message); }
  }
  return json({ ok: true, ref, produit, prix_eur: prix, prix_base: prixBase, promo: promo ? promo.code : null, free });
}

async function adminOrders(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT o.id, o.ref, o.produit, o.niveau, o.notes, o.prix_eur, o.prix_base, o.promo_code, o.discount_eur, o.methode, o.status, o.created_at, o.paid_at, o.client_prenom, o.client_nom, o.client_tel, o.client_email, o.user_id,
            rc.code AS code, rc.used_at AS code_used, od.start_date, od.end_date, od.reminded_at
     FROM orders o LEFT JOIN review_codes rc ON rc.order_id = o.id LEFT JOIN order_dates od ON od.order_id = o.id ORDER BY o.id DESC LIMIT 500`).all();
  for (const r of results) {
    if (r.status === 'payee' && r.paid_at && !r.start_date) {
      const mo = monthsFor(r.produit), st = String(r.paid_at).slice(0, 10);
      if (mo) { r.start_date = st; r.end_date = addMonths(st, mo); }
    }
  }
  const { results: fl } = await env.DB.prepare('SELECT id, order_id, name, size FROM order_files ORDER BY id').all();
  for (const r of results) r.files = fl.filter((f) => f.order_id === r.id).map((f) => ({ id: f.id, name: f.name, size: f.size }));
  return json({ orders: results });
}

async function adminDates(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.id, 10);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Commande invalide.');
  const st = b.start ? String(b.start) : null, en = b.end ? String(b.end) : null;
  if ((st && !isDay(st)) || (en && !isDay(en))) throw new HttpError(400, 'Date invalide.');
  await env.DB.prepare('INSERT INTO order_dates (order_id, start_date, end_date) VALUES (?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET start_date = excluded.start_date, end_date = excluded.end_date').bind(id, st, en).run();
  return json({ ok: true });
}

/* relance d'avis a la fin du programme : envoi par e-mail si configure, sinon on marque seulement comme relance */
async function adminRemind(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const ids = (Array.isArray(b.ids) ? b.ids : []).map((x) => parseInt(x, 10)).filter(Number.isInteger).slice(0, 100);
  let sent = 0, marked = 0, error = null;
  for (const id of ids) {
    const o = await env.DB.prepare(`SELECT o.ref, o.produit, o.client_prenom, o.client_email, rc.code, rc.used_at FROM orders o JOIN review_codes rc ON rc.order_id = o.id WHERE o.id = ? AND o.status = 'payee'`).bind(id).first();
    if (!o || o.used_at) continue;
    if (b.send) {
      const r = await sendMail(env, o.client_email, 'Ton avis sur ton programme · Hybride Coaching',
        'Bonjour ' + (o.client_prenom || '') + ',\n\nTon programme (' + o.produit + ') est terminé. J’espère qu’il t’a plu !\nSi tu as 2 minutes, ton avis m’aide beaucoup.\n\nTon code (usage unique) : ' + o.code + '\nTu peux le saisir ici : ' + SITE + '/avis.html\n\nMerci, et à bientôt.\nVictor Castillo · Hybride Coaching');
      if (!r.sent) { error = r.error || 'Envoi non configuré'; continue; }
      sent++;
    }
    await env.DB.prepare('INSERT INTO order_dates (order_id, reminded_at) VALUES (?, datetime(\'now\')) ON CONFLICT(order_id) DO UPDATE SET reminded_at = datetime(\'now\')').bind(id).run();
    marked++;
  }
  return json({ ok: true, sent, marked, error });
}

/* revenus hors commandes du site (ventes par WhatsApp, devis, etc.) */
async function adminLedger(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  if (b.action === 'add') {
    const amount = parseInt(b.amount, 10), label = clean(b.label, 100), day = String(b.day || '');
    if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 100000) throw new HttpError(400, 'Montant invalide.');
    if (!label) throw new HttpError(400, 'Ajoute une description.');
    if (!isDay(day)) throw new HttpError(400, 'Date invalide.');
    await env.DB.prepare('INSERT INTO ledger (label, amount_eur, day) VALUES (?, ?, ?)').bind(label, amount, day).run();
  } else if (b.action === 'delete') {
    const id = parseInt(b.id, 10); if (!Number.isInteger(id)) throw new HttpError(400, 'Ligne invalide.');
    await env.DB.prepare('DELETE FROM ledger WHERE id = ?').bind(id).run();
  }
  const { results } = await env.DB.prepare('SELECT id, label, amount_eur, day FROM ledger ORDER BY day DESC, id DESC LIMIT 500').all();
  return json({ ok: true, entries: results });
}

/* ---------- codes d'avis (usage unique) ---------- */
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function genCode() {
  const a = crypto.getRandomValues(new Uint8Array(8));
  let t = '';
  for (const x of a) t += CODE_ALPHA[x % 32];
  return 'AV-' + t.slice(0, 4) + '-' + t.slice(4);
}
async function insertCode(env, orderId, note) {
  for (let i = 0; i < 6; i++) {
    const c = genCode();
    try { await env.DB.prepare('INSERT INTO review_codes (code, order_id, note) VALUES (?, ?, ?)').bind(c, orderId, note || null).run(); return c; }
    catch (e) { /* collision improbable : on retente */ }
  }
  throw new Error('code non genere');
}
async function codeForOrder(env, orderId) {
  const ex = await env.DB.prepare('SELECT code FROM review_codes WHERE order_id = ?').bind(orderId).first();
  return ex ? ex.code : await insertCode(env, orderId, null);
}
function normCode(v) {
  const r = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return (r.length === 10 && r.startsWith('AV')) ? 'AV-' + r.slice(2, 6) + '-' + r.slice(6) : '';
}


/* ---------- envoi automatique du recapitulatif (actif seulement si les cles sont configurees) ---------- */
const PAYLBL = { paypal: 'PayPal', revolut: 'Revolut', virement: 'Virement bancaire' };
function parisDate(sqlUtc) {
  if (!sqlUtc) return '';
  const d = new Date(String(sqlUtc).replace(' ', 'T') + 'Z');
  if (isNaN(d)) return String(sqlUtc);
  return d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' à');
}
function recapText(o, code, site, appCode) {
  return ['Bonjour ' + (o.client_prenom || '') + ',', '', 'Merci pour ta commande chez Hybride Coaching !', '',
    'RÉCAPITULATIF DE COMMANDE', 'Référence : ' + o.ref, 'Produit : ' + o.produit, 'Prix payé : ' + o.prix_eur + ' €' + (o.promo_code ? ' (code promo ' + o.promo_code + ', -' + (o.discount_eur || 0) + ' €)' : ''),
    'Mode de paiement : ' + (PAYLBL[o.methode] || o.methode || '-'),
    'Commande passée le : ' + parisDate(o.created_at), 'Paiement confirmé le : ' + parisDate(o.paid_at), '',
    ...(appCode ? ['TON PROGRAMME EST DANS L’APPLICATION', 'Touche ce lien pour l’ouvrir : ' + site + '/app/?code=' + appCode, 'Tu es connecté directement : pas de compte à créer, pas de mot de passe. Garde ce lien et cet e-mail pour te reconnecter sur un autre téléphone.', '(Si besoin, ton code personnel : ' + appCode + ')', 'La semaine 1 démarre quand tu appuies sur « Démarrer mon programme », puis une nouvelle semaine s’ouvre automatiquement tous les 7 jours.', ''] : (o.hasFile ? ['Ton programme est en pièce jointe de cet e-mail (PDF).', ''] : [])),
    'Ton code pour laisser un avis (usage unique) : ' + code, 'Tu peux le saisir ici : ' + site + '/avis.html', '',
    'Victor Castillo · Hybride Coaching'].join('\n');
}
/* tous les recapitulatifs partent par e-mail (service Resend, actif seulement si les cles sont configurees) */
async function sendMail(env, to, subject, text, attachments) {
  if (!to || !env.RESEND_API_KEY || !env.MAIL_FROM) return { sent: null };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ from: env.MAIL_FROM, to: [to], subject, text }, attachments && attachments.length ? { attachments } : {})) });
    return r.ok ? { sent: 'email' } : { sent: null, error: 'E-mail refusé (' + r.status + ')' };
  } catch (e) { return { sent: null, error: 'Envoi impossible' }; }
}
const SITE = 'https://sportifhybride.com';
function pdfB64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
/* programme sans suivi : le PDF du niveau choisi part en piece jointe (avec suivi : tout est dans l'appli) */
async function orderAttachments(env, orderId) {
  const out = [];
  try {
    const { results } = await env.DB.prepare('SELECT name, r2_key, size FROM order_files WHERE order_id = ? ORDER BY id LIMIT 3').bind(orderId).all();
    let total = 0;
    for (const f of results) {
      if (total + (f.size || 0) > 15 * 1024 * 1024) break;
      const obj = await env.FILES.get(f.r2_key); if (!obj) continue;
      const buf = await new Response(obj.body).arrayBuffer(); total += buf.byteLength;
      out.push({ filename: f.name.replace(/[^\w .()\-éèêàçôûîïÉ]/g, '_'), content: pdfB64(buf) });
    }
  } catch (e) { console.error('attachments', e && e.message); }
  return out;
}
async function sendRecap(env, o, code, appCode, orderId) {
  const att = !appCode && orderId && env.FILES && !isSuivi(o.produit) ? await orderAttachments(env, orderId) : [];
  return sendMail(env, o.client_email, 'Ta commande ' + o.ref + ' · Hybride Coaching', recapText(Object.assign({}, o, { hasFile: att.length > 0 }), code, SITE, appCode), att);
}
function monthsFor(produit) {
  if (/^Coaching course à pied, 2 mois/.test(produit)) return 2;
  if (/^Coaching course à pied, 6 mois/.test(produit)) return 6;
  if (/^Coaching course à pied, saison/.test(produit)) return 12;
  if (/^Coaching sur mesure/.test(produit)) return 1;
  if (/^All Inclusive, 1 mois/.test(produit)) return 1;
  if (/^All Inclusive, 6 mois/.test(produit)) return 6;
  if (/^All Inclusive, 12 mois/.test(produit)) return 12;
  if (/^(Formation PDF|Nutrition)/.test(produit)) return null;
  return 2; /* programmes PDF : 2 mois minimum */
}
function addMonths(day, n) {
  const d = new Date(day + 'T00:00:00Z'); if (isNaN(d)) return null;
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, dd = d.getUTCDate();
  const e = new Date(Date.UTC(y, m, 1)); const last = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth() + 1, 0)).getUTCDate();
  e.setUTCDate(Math.min(dd, last)); return e.toISOString().slice(0, 10);
}
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(new Date(v + 'T00:00:00Z'));

/* PDF "maitres" des programmes de force : site/_m/<lift>-<niveau>.pdf (jamais servis au public, voir worker.js).
   Quand tu marques une commande "payee", le PDF du niveau choisi par le client est ajoute automatiquement. */
const MASTER_NAMES = { bench: 'Bench', squat: 'Squat', deadlift: 'Deadlift', sbd: 'SBD', 'detente-salle': 'Détente salle', 'detente-maison': 'Détente maison ou extérieur',
  'performance-salle': 'Performance athlétique salle', 'performance-maison': 'Performance athlétique maison ou extérieur', full: '3 Fois Full', gymbro: 'Gym Bro',
  double: 'Le Double Double', jambe: 'Jambe de Fer', popeye: 'Popeye', homebody: 'Home Body' };
const LEVEL_NAMES = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' };
const PROG_RX = [[/^Bench( \+ suivi)?$/, 'bench'], [/^Squat( \+ suivi)?$/, 'squat'], [/^Deadlift( \+ suivi)?$/, 'deadlift'], [/^Sbd Powerlifting( \+ suivi)?$/, 'sbd'],
  [/^Détente en salle de musculation( \+ suivi)?$/, 'detente-salle'], [/^Détente à la maison ou en extérieur( \+ suivi)?$/, 'detente-maison'],
  [/^Performance en salle de musculation( \+ suivi)?$/, 'performance-salle'], [/^Performance à la maison ou en extérieur( \+ suivi)?$/, 'performance-maison'],
  [/^3 Fois Full( \+ suivi)?$/, 'full'], [/^Gym Bro( \+ suivi)?$/, 'gymbro'], [/^Le Double Double( \+ suivi)?$/, 'double'],
  [/^Jambe De Fer( \+ suivi)?$/, 'jambe'], [/^Popeye( \+ suivi)?$/, 'popeye'], [/^Home Body( \+ suivi)?$/, 'homebody']];
function masterLift(produit) {
  for (const [rx, slug] of PROG_RX) if (rx.test(produit)) return slug;
  return null;
}
const LOC = {
  fr: { prog: 'Programme', lv: LEVEL_NAMES },
  en: { prog: 'Program', lv: { debutant: 'Beginner', intermediaire: 'Intermediate', avance: 'Advanced' }, names: { 'detente-salle': 'Jump training gym', 'detente-maison': 'Jump training home or outdoors', 'performance-salle': 'Athletic performance gym', 'performance-maison': 'Athletic performance home or outdoors', full: '3x Full Body', double: 'The Double Double', jambe: 'Iron Leg' } },
  es: { prog: 'Programa', lv: { debutant: 'Principiante', intermediaire: 'Intermedio', avance: 'Avanzado' }, names: { 'detente-salle': 'Salto gimnasio', 'detente-maison': 'Salto casa o exterior', 'performance-salle': 'Rendimiento atlético gimnasio', 'performance-maison': 'Rendimiento atlético casa o exterior', full: '3 veces Full Body', double: 'El Doble Doble', jambe: 'Pierna de Hierro' } }
};
const isSuivi = (produit) => / \+ suivi$/.test(produit);
const levelOk = (slug, niv) => ['debutant', 'intermediaire', 'avance'].includes(niv) && !(slug === 'gymbro' && niv === 'debutant');
async function autoAttach(env, orderId) {
  try {
    if (!env.FILES || !env.ASSETS) return false;
    const o = await env.DB.prepare('SELECT o.produit, o.niveau, o.lang, u.lang AS ulang FROM orders o LEFT JOIN app_users u ON u.id = o.app_user_id WHERE o.id = ?').bind(orderId).first();
    const lift = o && masterLift(o.produit);
    if (!lift || !LEVEL_NAMES[o.niveau] || !levelOk(lift, o.niveau)) return false;
    const lg = ['en', 'es'].includes(o.lang) ? o.lang : (!o.lang && ['en', 'es'].includes(o.ulang) ? o.ulang : 'fr');
    const L = LOC[lg];
    const name = L.prog + ' ' + (lg === 'fr' ? MASTER_NAMES[lift] : (L.names[lift] || MASTER_NAMES[lift])) + ' - ' + L.lv[o.niveau] + '.pdf';
    const dup = await env.DB.prepare('SELECT id FROM order_files WHERE order_id = ? AND name = ?').bind(orderId, name).first();
    if (dup) return true;
    let res = lg === 'fr' ? null : await env.ASSETS.fetch(new Request('https://sportifhybride.com/_m/' + lift + '-' + o.niveau + '-' + lg + '.pdf'));
    if (!res || !res.ok) res = await env.ASSETS.fetch(new Request('https://sportifhybride.com/_m/' + lift + '-' + o.niveau + '.pdf'));
    if (!res.ok) return false;
    const buf = await res.arrayBuffer();
    if (new TextDecoder().decode(new Uint8Array(buf.slice(0, 5))) !== '%PDF-') return false;
    const key = 'orders/' + orderId + '/' + hex(crypto.getRandomValues(new Uint8Array(8))) + '.pdf';
    await env.FILES.put(key, buf, { httpMetadata: { contentType: 'application/pdf' } });
    await env.DB.prepare('INSERT INTO order_files (order_id, name, r2_key, size) VALUES (?, ?, ?, ?)').bind(orderId, name, key, buf.byteLength).run();
    return true;
  } catch (e) { return false; }
}

/* marque une commande payee (paid_at deja pose ou pose ici) puis livre : code d'avis, dates, fichiers, code app, e-mail */
async function settlePaid(env, id, beforeStatus, already) {
  if (!already) await env.DB.prepare(`UPDATE orders SET status = 'payee', paid_at = COALESCE(paid_at, datetime('now')), methode = COALESCE(methode, 'code') WHERE id = ?`).bind(id).run();
  const code = await codeForOrder(env, id);
  let sent = null, sendError = null, appCodeOut = null;
  if (beforeStatus !== 'payee') {
    const o0 = await env.DB.prepare('SELECT produit, paid_at FROM orders WHERE id = ?').bind(id).first();
    const mo = monthsFor(o0.produit), st = String(o0.paid_at).slice(0, 10);
    if (mo) await env.DB.prepare('INSERT OR REPLACE INTO order_dates (order_id, start_date, end_date) VALUES (?, ?, ?)').bind(id, st, addMonths(st, mo)).run();
    await autoAttach(env, id);
    const o = await env.DB.prepare('SELECT ref, produit, prix_eur, promo_code, discount_eur, methode, created_at, paid_at, client_prenom, client_tel, client_email FROM orders WHERE id = ?').bind(id).first();
    let appCode = null;
    try { appCode = await ensurePlanCode(env, id, o); } catch (e) { console.error('plan code', e && e.message); }
    const r = await sendRecap(env, o, code, appCode, id);
    sent = r.sent; sendError = r.error || null; if (appCode) appCodeOut = appCode;
  }
  return { code, sent, sendError, appCode: appCodeOut };
}

async function adminMark(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const status = String(b.status);
  if (!['en_attente', 'payee', 'annulee'].includes(status)) throw new HttpError(400, 'Statut invalide.');
  const id = parseInt(b.id, 10);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Commande invalide.');
  const before = await env.DB.prepare('SELECT status FROM orders WHERE id = ?').bind(id).first();
  if (!before) throw new HttpError(404, 'Commande introuvable.');
  await env.DB.prepare(`UPDATE orders SET status = ?, paid_at = CASE WHEN ? = 'payee' THEN COALESCE(paid_at, datetime('now')) ELSE NULL END WHERE id = ?`)
    .bind(status, status, id).run();
  let code = null, sent = null, sendError = null, appCodeOut = null;
  if (status === 'payee') {
    const r = await settlePaid(env, id, before.status, true);
    ({ code, sent, sendError, appCode: appCodeOut } = r);
  } else await env.DB.prepare('DELETE FROM review_codes WHERE order_id = ? AND used_at IS NULL').bind(id).run();
  return json({ ok: true, code, sent, sendError, appCode: appCodeOut });
}

async function adminCodeNew(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const code = await insertCode(env, null, clean(b.note, 100));
  return json({ ok: true, code });
}
async function adminCodes(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT rc.code, rc.note, rc.created_at, rc.used_at, o.ref FROM review_codes rc LEFT JOIN orders o ON o.id = rc.order_id ORDER BY rc.id DESC LIMIT 500`).all();
  return json({ codes: results });
}
async function adminReviews(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT id, prenom, age, sport, programme, rating, comment, status, created_at FROM reviews ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 500`).all();
  return json({ reviews: results });
}
async function adminReviewSet(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.id, 10);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Avis invalide.');
  const act = String(b.action);
  if (act === 'delete') await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(id).run();
  else if (act === 'publish') await env.DB.prepare("UPDATE reviews SET status = 'published' WHERE id = ?").bind(id).run();
  else if (act === 'reject') await env.DB.prepare("UPDATE reviews SET status = 'rejected' WHERE id = ?").bind(id).run();
  else throw new HttpError(400, 'Action invalide.');
  return json({ ok: true });
}

/* ---------- avis publics ---------- */
async function publicReviews(env) {
  const { results } = await env.DB.prepare(
    `SELECT prenom, age, sport, programme, rating, comment, created_at FROM reviews WHERE status = 'published' ORDER BY id DESC LIMIT 100`).all();
  return json({ reviews: results.map((r) => ({ prenom: r.prenom, age: r.age, sport: r.sport || '', programme: r.programme, rating: r.rating, comment: r.comment, date: String(r.created_at || '').slice(0, 10) })) });
}
async function postReview(request, env) {
  const b = await readBody(request);
  if (b.website) return json({ ok: true });
  const ip = request.headers.get('cf-connecting-ip') || 'ip';
  const key = 'rv:' + ip;
  if (await tooManyFails(env, key, 8)) throw new HttpError(429, 'Trop d’essais. Reessaie dans 15 minutes.');
  const prenom = clean(b.prenom, 40), sport = clean(b.sport, 60), programme = clean(b.programme, 80);
  const age = parseInt(b.age, 10), rating = parseInt(b.rating, 10);
  const comment = clean(b.comment, 1200);
  const code = normCode(b.code);
  if (!prenom) throw new HttpError(400, 'Renseigne ton prénom.');
  if (!sport) throw new HttpError(400, 'Indique le sport que tu pratiques.');
  if (!Number.isInteger(age) || age < 10 || age > 99) throw new HttpError(400, 'Renseigne ton âge.');
  if (!programme) throw new HttpError(400, 'Choisis le programme concerné.');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Choisis une note de 1 à 5 étoiles.');
  if (comment.length < 10) throw new HttpError(400, 'Écris un commentaire (au moins 10 caractères).');
  if (!code) { await addFail(env, key); throw new HttpError(400, 'Code invalide ou déjà utilisé.'); }
  const row = await env.DB.prepare('SELECT id FROM review_codes WHERE code = ?').bind(code).first();
  const claim = row ? await env.DB.prepare("UPDATE review_codes SET used_at = datetime('now') WHERE id = ? AND used_at IS NULL").bind(row.id).run() : null;
  if (!claim || claim.meta.changes !== 1) { await addFail(env, key); throw new HttpError(400, 'Code invalide ou déjà utilisé.'); }
  try {
    await env.DB.prepare('INSERT INTO reviews (code_id, prenom, nom, age, programme, rating, comment, sport) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(row.id, prenom, '', age, programme, rating, comment, sport).run();
  } catch (e) {
    await env.DB.prepare('UPDATE review_codes SET used_at = NULL WHERE id = ?').bind(row.id).run();
    throw e;
  }
  return json({ ok: true });
}

/* ---------- base : creation automatique des tables manquantes (sans effet si elles existent deja) ---------- */
/* ALTER : executes un par un (un doublon ne doit pas annuler le reste du schema) */
const ALTERS = ["ALTER TABLE app_social ADD COLUMN acct TEXT", "ALTER TABLE app_social ADD COLUMN hidef INTEGER NOT NULL DEFAULT 0", "ALTER TABLE app_codes ADD COLUMN months INTEGER", "ALTER TABLE app_codes ADD COLUMN expires_at TEXT", "ALTER TABLE app_codes ADD COLUMN email TEXT", "ALTER TABLE app_codes ADD COLUMN warn7 INTEGER NOT NULL DEFAULT 0", "ALTER TABLE app_codes ADD COLUMN warn1 INTEGER NOT NULL DEFAULT 0", "ALTER TABLE app_reminders ADD COLUMN motiv TEXT", "ALTER TABLE app_reminders ADD COLUMN motiv_sent TEXT", "ALTER TABLE app_reminders ADD COLUMN pending TEXT", "ALTER TABLE app_reminders ADD COLUMN water TEXT", "ALTER TABLE app_reminders ADD COLUMN water_sent TEXT", "ALTER TABLE app_reminders ADD COLUMN sleep TEXT", "ALTER TABLE app_reminders ADD COLUMN sleep_sent TEXT", "ALTER TABLE app_reminders ADD COLUMN weekly INTEGER NOT NULL DEFAULT 0", "ALTER TABLE app_reminders ADD COLUMN weekly_sent TEXT", "ALTER TABLE orders ADD COLUMN niveau TEXT", "ALTER TABLE app_codes ADD COLUMN order_id INTEGER", "ALTER TABLE orders ADD COLUMN notes TEXT", "ALTER TABLE orders ADD COLUMN promo_code TEXT", "ALTER TABLE orders ADD COLUMN discount_eur REAL NOT NULL DEFAULT 0", "ALTER TABLE orders ADD COLUMN prix_base REAL", "ALTER TABLE app_plan ADD COLUMN idle_sent TEXT", "ALTER TABLE orders ADD COLUMN app_user_id INTEGER", "ALTER TABLE promo_codes ADD COLUMN referrer_user INTEGER", "ALTER TABLE orders ADD COLUMN lang TEXT", "ALTER TABLE app_workouts ADD COLUMN vis TEXT"];
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS app_social (user_id INTEGER PRIMARY KEY, vis TEXT, pseudo TEXT, updated_at TEXT)",
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_social_pseudo ON app_social(pseudo COLLATE NOCASE)",
  "CREATE TABLE IF NOT EXISTS app_friends (user_id INTEGER NOT NULL, friend_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, friend_id))",
  "CREATE TABLE IF NOT EXISTS app_profile (user_id INTEGER PRIMARY KEY, bio TEXT, city TEXT, sports TEXT, show TEXT, updated_at TEXT)",
  "CREATE TABLE IF NOT EXISTS app_photos (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, workout_id INTEGER, kind TEXT NOT NULL, r2_key TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_photos_w ON app_photos (workout_id)",
  "CREATE INDEX IF NOT EXISTS idx_photos_u ON app_photos (user_id, kind)",
  "CREATE TABLE IF NOT EXISTS app_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id INTEGER NOT NULL, kind TEXT NOT NULL, target_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), done INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS app_kudos (workout_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (workout_id, user_id))",
  "CREATE TABLE IF NOT EXISTS promo_tries (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS promo_codes (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, percent REAL NOT NULL, starts_at TEXT, expires_at TEXT, max_uses INTEGER, active INTEGER NOT NULL DEFAULT 1, note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS order_files (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, name TEXT NOT NULL, r2_key TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_order_files_order ON order_files(order_id)",
  "CREATE TABLE IF NOT EXISTS app_nutrition (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, day TEXT NOT NULL, label TEXT, kcal REAL, p REAL, c REAL, f REAL, value REAL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_app_nutrition_user ON app_nutrition(user_id, day)",
  "CREATE TABLE IF NOT EXISTS app_reminders (user_id INTEGER PRIMARY KEY, tz TEXT, times TEXT NOT NULL DEFAULT '[]', sub TEXT, enabled INTEGER NOT NULL DEFAULT 1, last_sent TEXT)",
  "CREATE TABLE IF NOT EXISTS app_cycle (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, start_day TEXT NOT NULL, end_day TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_app_cycle_user ON app_cycle(user_id, start_day)",
  "CREATE TABLE IF NOT EXISTS app_programs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, data TEXT NOT NULL, src TEXT NOT NULL DEFAULT 'scan', created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_app_programs_user ON app_programs(user_id)",
  "CREATE TABLE IF NOT EXISTS app_strava (user_id INTEGER PRIMARY KEY, athlete_id INTEGER, access_enc TEXT NOT NULL, refresh_enc TEXT NOT NULL, expires_at INTEGER NOT NULL DEFAULT 0, last_sync INTEGER)",
  "CREATE TABLE IF NOT EXISTS app_workouts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, day TEXT NOT NULL, title TEXT, duration_min INTEGER, srpe REAL, data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_app_workouts_user ON app_workouts(user_id, day)",
  "CREATE TABLE IF NOT EXISTS app_records (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL, v1 REAL NOT NULL, v2 REAL NOT NULL, day TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_app_records_user ON app_records(user_id)",
  "CREATE TABLE IF NOT EXISTS app_users (id INTEGER PRIMARY KEY AUTOINCREMENT, prenom TEXT, age INTEGER, sexe TEXT, poids REAL, taille REAL, objectif TEXT, niveau TEXT, lang TEXT, parent_ok INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT)",
  "CREATE TABLE IF NOT EXISTS leads (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, prenom TEXT, source TEXT, consent INTEGER NOT NULL DEFAULT 0, lang TEXT, app_code TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS app_codes (code TEXT PRIMARY KEY, note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), used_at TEXT, revoked INTEGER NOT NULL DEFAULT 0, user_id INTEGER)",
  "CREATE TABLE IF NOT EXISTS app_opens (user_id INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (user_id, day))",
  "CREATE TABLE IF NOT EXISTS app_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, prenom TEXT NOT NULL, nom TEXT NOT NULL, tel TEXT, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)",
  "CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT NOT NULL UNIQUE, user_id INTEGER, produit TEXT NOT NULL, prix_eur INTEGER NOT NULL, methode TEXT, status TEXT NOT NULL DEFAULT 'en_attente', client_prenom TEXT, client_nom TEXT, client_tel TEXT, client_email TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), paid_at TEXT, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL)",
  "CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)",
  "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS login_fails (email TEXT NOT NULL, ts INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_fails ON login_fails(email, ts)",
  "CREATE TABLE IF NOT EXISTS review_codes (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, order_id INTEGER, note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), used_at TEXT)",
  "CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, code_id INTEGER, prenom TEXT NOT NULL, nom TEXT NOT NULL, age INTEGER, programme TEXT NOT NULL, rating INTEGER NOT NULL, comment TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status)",
  "CREATE TABLE IF NOT EXISTS order_dates (order_id INTEGER PRIMARY KEY, start_date TEXT, end_date TEXT, reminded_at TEXT)",
  "CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, amount_eur INTEGER NOT NULL, day TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS app_plan (order_id INTEGER PRIMARY KEY, user_id INTEGER, started_at TEXT, notified_week INTEGER NOT NULL DEFAULT 1, seen_week INTEGER NOT NULL DEFAULT 0, unlock_to INTEGER, end_sent INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS app_plan_tests (order_id INTEGER NOT NULL, week INTEGER NOT NULL, jump TEXT NOT NULL, cm REAL NOT NULL, trials TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (order_id, week, jump))",
  "CREATE TABLE IF NOT EXISTS app_advice (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, strengths TEXT, weak TEXT, advice TEXT, focus TEXT, seen INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS app_plan_logs (order_id INTEGER NOT NULL, week INTEGER NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (order_id, week, k))",
  "CREATE TABLE IF NOT EXISTS app_videos (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, r2_key TEXT NOT NULL, size INTEGER NOT NULL, mime TEXT, name TEXT, duration REAL, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE IF NOT EXISTS app_events (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, order_id INTEGER, text TEXT, seen INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
];
let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  try {
    await env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q)));
    for (const q of ALTERS) { try { await env.DB.prepare(q).run(); } catch (e) { /* colonne deja presente */ } }
    try { await env.DB.prepare('ALTER TABLE reviews ADD COLUMN sport TEXT').run(); } catch (e) { /* colonne deja presente */ }
    try { await env.DB.prepare('ALTER TABLE app_nutrition ADD COLUMN extra TEXT').run(); } catch (e) { /* colonne deja presente */ }
    try { await env.DB.prepare('ALTER TABLE app_users ADD COLUMN prefs TEXT').run(); } catch (e) { /* colonne deja presente */ }
    try { await env.DB.prepare('ALTER TABLE app_users ADD COLUMN share INTEGER NOT NULL DEFAULT 1').run(); } catch (e) { /* colonne deja presente */ }
    const seed = await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('seed_ledger_v68', '1')").run();
    if (seed.meta && seed.meta.changes === 1) await env.DB.prepare('INSERT INTO ledger (label, amount_eur, day) VALUES (?, ?, ?)').bind('Site Pro + vendu avant la mise en ligne de l’administration', 140, '2026-11-21').run();
    schemaReady = true;
  }
  catch (e) { console.error('ensureSchema', e && e.message); }
}

const path_for_log = (r) => { try { return new URL(r.url).pathname; } catch (e) { return ''; } };

/* ---------- point d'entree ---------- */
/* ---------- application (acces par code) ---------- */
const APP_COOKIE = 'hc_app';
const appCookie = (value, maxAge) => `${APP_COOKIE}=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
function genAppCode() {
  const a = crypto.getRandomValues(new Uint8Array(8));
  let t = '';
  for (const x of a) t += CODE_ALPHA[x % 32];
  return 'APP-' + t.slice(0, 4) + '-' + t.slice(4);
}
function normAppCode(v) {
  const r = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return (r.length === 11 && r.startsWith('APP')) ? 'APP-' + r.slice(3, 7) + '-' + r.slice(7) : '';
}
async function appUser(request, env) {
  const raw = getCookie(request, APP_COOKIE);
  if (!raw || !/^[0-9a-f]{64}$/.test(raw)) return null;
  return await env.DB.prepare(
    `SELECT u.id, u.prenom, u.age, u.sexe, u.poids, u.taille, u.objectif, u.niveau, u.lang, u.parent_ok, u.share, u.prefs FROM app_sessions s JOIN app_users u ON u.id = s.user_id
     JOIN app_codes c ON c.user_id = u.id AND c.revoked = 0 AND (c.expires_at IS NULL OR c.expires_at > datetime('now'))
     WHERE s.token_hash = ? AND s.expires_at > datetime('now')`).bind(await sha256hex(raw)).first();
}
const publicApp = (u) => ({ prenom: u.prenom || '', age: u.age || null, sexe: u.sexe || '', poids: u.poids || null, taille: u.taille || null, objectif: u.objectif || '', niveau: u.niveau || '', lang: u.lang || '', parent_ok: !!u.parent_ok, share: u.share !== 0, prefs: parsePrefs(u.prefs), complete: !!(u.prenom && u.age && u.poids && u.taille) });
async function appLogin(request, env) {
  const b = await readBody(request);
  const ip = request.headers.get('cf-connecting-ip') || 'ip';
  const key = 'ap:' + ip;
  if (await tooManyFails(env, key, 10)) throw new HttpError(429, 'Trop d’essais. Reessaie dans 15 minutes.');
  const code = normAppCode(b.code);
  const row = code ? await env.DB.prepare('SELECT code, revoked, user_id, months, expires_at FROM app_codes WHERE code = ?').bind(code).first() : null;
  if (!row || row.revoked) { await addFail(env, key); throw new HttpError(401, 'Code invalide ou desactive.'); }
  if (row.expires_at && row.expires_at <= new Date().toISOString().replace('T', ' ').slice(0, 19)) throw new HttpError(401, 'Ton acces a expire. Contacte Victor pour le prolonger.');
  let userId = row.user_id;
  if (!userId) {
    const r = await env.DB.prepare('INSERT INTO app_users (lang) VALUES (?)').bind(['fr', 'en', 'es'].includes(b.lang) ? b.lang : 'fr').run();
    userId = r.meta.last_row_id;
    await env.DB.prepare("UPDATE app_codes SET user_id = ?, used_at = datetime('now') WHERE code = ? AND user_id IS NULL").bind(userId, code).run();
    if (row.months) await env.DB.prepare("UPDATE app_codes SET expires_at = datetime('now', '+' || ? || ' months') WHERE code = ? AND expires_at IS NULL").bind(row.months, code).run();
    const chk = await env.DB.prepare('SELECT user_id FROM app_codes WHERE code = ?').bind(code).first();
    if (chk.user_id !== userId) { await env.DB.prepare('DELETE FROM app_users WHERE id = ?').bind(userId).run(); userId = chk.user_id; }
  }
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare(`INSERT INTO app_sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+90 days'))`).bind(await sha256hex(raw), userId).run();
  const u = await env.DB.prepare('SELECT id, prenom, age, sexe, poids, taille, objectif, niveau, lang, parent_ok, share, prefs FROM app_users WHERE id = ?').bind(userId).first();
  return json({ ok: true, user: publicApp(u) }, 200, { 'set-cookie': appCookie(raw, 90 * 86400) });
}

/* ---------- parrainage et achat dans l'appli ---------- */
const REF_PERCENT = 15;
const APP_PROD = { sbd: 'Sbd Powerlifting', squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift', detente_salle: 'Détente en salle de musculation', detente_ext: 'Détente à la maison ou en extérieur',
  perf_salle: 'Performance en salle de musculation', perf_ext: 'Performance à la maison ou en extérieur', full: '3 Fois Full', double: 'Le Double Double', gymbro: 'Gym Bro', jambe: 'Jambe De Fer', popeye: 'Popeye', homebody: 'Home Body' };
async function appContact(env, u) {
  const r = await env.DB.prepare('SELECT o.client_prenom, o.client_nom, o.client_tel, o.client_email FROM app_codes c JOIN orders o ON o.id = c.order_id WHERE c.user_id = ? ORDER BY c.rowid DESC LIMIT 1').bind(u.id).first();
  if (r && validEmail(r.client_email)) return { prenom: r.client_prenom || u.prenom || '', nom: r.client_nom || '', tel: r.client_tel || '', email: String(r.client_email).toLowerCase() };
  const e = await env.DB.prepare('SELECT email FROM app_codes WHERE user_id = ? AND email IS NOT NULL ORDER BY rowid DESC LIMIT 1').bind(u.id).first();
  if (e && validEmail(e.email)) return { prenom: u.prenom || '', nom: '', tel: '', email: String(e.email).toLowerCase() };
  return null;
}
async function userEmails(env, userId) {
  const set = new Set();
  const { results: a } = await env.DB.prepare('SELECT c.email AS e1, o.client_email AS e2 FROM app_codes c LEFT JOIN orders o ON o.id = c.order_id WHERE c.user_id = ?').bind(userId).all();
  for (const r of a) { if (r.e1) set.add(String(r.e1).toLowerCase()); if (r.e2) set.add(String(r.e2).toLowerCase()); }
  return set;
}
async function referralGuard(env, referrer, email, buyerUser) {
  if (buyerUser && buyerUser === referrer) throw new HttpError(400, 'Tu ne peux pas utiliser ton propre code de parrainage.');
  const mail = String(email || '').toLowerCase();
  if ((await userEmails(env, referrer)).has(mail)) throw new HttpError(400, 'Tu ne peux pas utiliser ton propre code de parrainage.');
  const ex = await env.DB.prepare("SELECT 1 FROM orders WHERE lower(client_email) = ? AND status = 'payee' AND COALESCE(prix_eur, 0) > 0 LIMIT 1").bind(mail).first();
  if (ex) throw new HttpError(400, 'Le code de parrainage est réservé aux nouveaux clients.');
}
async function appReferral(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi.');
  let p = await env.DB.prepare('SELECT code FROM promo_codes WHERE referrer_user = ?').bind(u.id).first();
  if (!p) {
    for (let i = 0; i < 6 && !p; i++) {
      const a = crypto.getRandomValues(new Uint8Array(5));
      const code = 'AMI' + Array.from(a, (x) => PROMO_ALPHA[x % PROMO_ALPHA.length]).join('');
      try { await env.DB.prepare('INSERT INTO promo_codes (code, percent, note, referrer_user) VALUES (?, ?, ?, ?)').bind(code, REF_PERCENT, ('Parrainage ' + (u.prenom || 'client')).slice(0, 100), u.id).run(); p = { code }; } catch (e) { /* collision */ }
    }
    if (!p) throw new HttpError(500, 'Réessaie dans un instant.');
  }
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE promo_code = ? AND status = 'payee'").bind(p.code).first();
  return json({ ok: true, code: p.code, percent: REF_PERCENT, uses: n ? n.n : 0, link: SITE + '/?promo=' + p.code });
}
async function appBuyInfo(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi.');
  const cat = {};
  for (const [id, name] of Object.entries(APP_PROD)) cat[id] = { name, base: CATALOG[name], suivi: CATALOG[name + ' + suivi'] };
  const c = await appContact(env, u);
  return json({ ok: true, known: !!c, prenom: (c && c.prenom) || u.prenom || '', catalog: cat });
}
async function appOrder(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi.');
  const b = await readBody(request);
  const name = APP_PROD[b.prog];
  if (!name) throw new HttpError(400, 'Programme inconnu.');
  const produit = b.suivi ? name + ' + suivi' : name;
  let c = await appContact(env, u);
  if (!c) {
    const g = b.client || {};
    c = { prenom: clean(g.prenom, 60) || u.prenom || '', nom: clean(g.nom, 60), tel: clean(g.tel, 30), email: clean(g.email, 150).toLowerCase() };
    if (!c.prenom || !c.nom || !validEmail(c.email)) throw new HttpError(400, 'Renseigne ton prénom, ton nom et un e-mail valide.');
  }
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE app_user_id = ? AND created_at > datetime('now','-1 hour')").bind(u.id).first();
  if ((r?.n || 0) >= 8) throw new HttpError(429, 'Trop de commandes en peu de temps.');
  const res = await createOrder(request, env, { body: { produit, niveau: b.niveau, promo: b.promo, methode: b.methode, notes: b.notes, lang: b.lang }, contact: c, appUser: u.id });
  const d = await res.json();
  const prix = Number(d.prix_eur) || 0;
  const wa = 'https://wa.me/33767927163?text=' + encodeURIComponent('Bonjour Victor, je souhaite payer par virement bancaire.\n\nPrénom : ' + c.prenom + '\nNom : ' + c.nom + '\nProgramme : ' + produit + '\nPrix : ' + prix + ' €\nRéférence : ' + d.ref + '\n\nPeux-tu m\'envoyer ton IBAN ?');
  return json({ ok: true, ref: d.ref, produit, prix_eur: prix, prix_base: d.prix_base, promo: d.promo, free: d.free,
    pay: { paypal: 'https://www.paypal.me/victormoney77/' + prix + 'EUR', revolut: 'https://revolut.me/sportifhybride', virement: wa } });
}
async function appMe(request, env) {
  const u = await appUser(request, env);
  if (!u) return json({ user: null });
  const st = await env.DB.prepare('SELECT last_sync FROM app_strava WHERE user_id = ?').bind(u.id).first();
  const ac = await env.DB.prepare("SELECT expires_at, CAST(julianday(expires_at) - julianday('now') AS INTEGER) AS days_left FROM app_codes WHERE user_id = ? AND revoked = 0 AND expires_at IS NOT NULL ORDER BY expires_at DESC LIMIT 1").bind(u.id).first();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  let streakDays = 1, bestStreak = 1;
  try {
    await env.DB.prepare('INSERT OR IGNORE INTO app_opens (user_id, day) VALUES (?, ?)').bind(u.id, today).run();
    const { results: od } = await env.DB.prepare('SELECT day FROM app_opens WHERE user_id = ? ORDER BY day DESC LIMIT 400').bind(u.id).all();
    const dn = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / 86400000);
    const days = od.map((x) => dn(x.day));
    streakDays = 0; bestStreak = 0;
    let run = 0, prev = null;
    for (const d of days) { run = prev !== null && prev - d === 1 ? run + 1 : 1; if (run > bestStreak) bestStreak = run; prev = d; }
    let expect = dn(today);
    for (const d of days) { if (d === expect) { streakDays++; expect--; } else if (d < expect) break; }
  } catch (e) { /* non bloquant */ }
  return json({ streak_days: streakDays, best_streak: bestStreak, access: ac ? { expires_at: ac.expires_at, days_left: ac.days_left } : null, user: publicApp(u), strava: { ready: stravaReady(env), connected: !!st, last_sync: st ? st.last_sync : null } });
}
/* ---------- nutrition : repas et poids ---------- */
async function appNutri(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const { results } = await env.DB.prepare("SELECT id, kind, day, label, kcal, p, c, f, value, extra FROM app_nutrition WHERE user_id = ? AND day >= date('now', '-200 days') ORDER BY day DESC, id DESC LIMIT 900").bind(u.id).all();
  return json({ entries: results });
}
async function appNutriAdd(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const kind = ['meal', 'weight', 'water', 'sleep', 'bodyfat'].includes(b.kind) ? b.kind : '';
  if (!kind) throw new HttpError(400, 'Type invalide.');
  const today = new Date().toISOString().slice(0, 10);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day)) ? b.day : today;
  if (day > new Date(Date.now() + 86400000).toISOString().slice(0, 10)) throw new HttpError(400, 'Date invalide.');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_nutrition WHERE user_id = ?').bind(u.id).first();
  if ((n?.n || 0) >= 5000) throw new HttpError(400, 'Limite atteinte.');
  const num = (v, max) => Math.max(0, Math.min(max, Math.round((Number(String(v).replace(',', '.')) || 0) * 10) / 10));
  if (kind === 'weight') {
    const v = Math.round(Number(String(b.value).replace(',', '.')) * 10) / 10;
    if (!(v >= 25 && v <= 300)) throw new HttpError(400, 'Poids invalide (25 a 300 kg).');
    const r = await env.DB.prepare('INSERT INTO app_nutrition (user_id, kind, day, value) VALUES (?, ?, ?, ?)').bind(u.id, 'weight', day, v).run();
    const last = await env.DB.prepare("SELECT MAX(day) AS d FROM app_nutrition WHERE user_id = ? AND kind = 'weight'").bind(u.id).first();
    if (last && last.d === day) await env.DB.prepare('UPDATE app_users SET poids = ? WHERE id = ?').bind(v, u.id).run();
    return json({ ok: true, id: r.meta.last_row_id, poids: v });
  }
  if (kind === 'water') {
    const ml = Math.round(Number(String(b.value).replace(',', '.')));
    if (!(ml >= 50 && ml <= 5000)) throw new HttpError(400, 'Quantite invalide.');
    const r = await env.DB.prepare('INSERT INTO app_nutrition (user_id, kind, day, value) VALUES (?, ?, ?, ?)').bind(u.id, 'water', day, ml).run();
    return json({ ok: true, id: r.meta.last_row_id });
  }
  if (kind === 'bodyfat') {
    const v = Math.round(Number(String(b.value).replace(',', '.')) * 10) / 10;
    if (!(v >= 3 && v <= 60)) throw new HttpError(400, 'Masse grasse invalide (3 a 60 %).');
    await env.DB.prepare("DELETE FROM app_nutrition WHERE user_id = ? AND kind = 'bodyfat' AND day = ?").bind(u.id, day).run();
    const r = await env.DB.prepare('INSERT INTO app_nutrition (user_id, kind, day, value) VALUES (?, ?, ?, ?)').bind(u.id, 'bodyfat', day, v).run();
    return json({ ok: true, id: r.meta.last_row_id });
  }
  if (kind === 'sleep') {
    const h = Math.round(Number(String(b.value).replace(',', '.')) * 10) / 10;
    if (!(h > 0 && h <= 16)) throw new HttpError(400, 'Duree invalide.');
    await env.DB.prepare("DELETE FROM app_nutrition WHERE user_id = ? AND kind = 'sleep' AND day = ?").bind(u.id, day).run();
    const r = await env.DB.prepare('INSERT INTO app_nutrition (user_id, kind, day, value) VALUES (?, ?, ?, ?)').bind(u.id, 'sleep', day, h).run();
    return json({ ok: true, id: r.meta.last_row_id });
  }
  const kcal = num(b.kcal, 5000), p = num(b.p, 500), c = num(b.c, 800), f = num(b.f, 500);
  if (!(kcal > 0 || p > 0 || c > 0 || f > 0)) throw new HttpError(400, 'Indique les calories ou les macros.');
  const ex = {};
  if (b.extra && typeof b.extra === 'object') for (const [k, mx] of Object.entries(MICROS)) { const v = num(b.extra[k], mx); if (v > 0) ex[k] = v; }
  const r = await env.DB.prepare('INSERT INTO app_nutrition (user_id, kind, day, label, kcal, p, c, f, extra) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(u.id, 'meal', day, clean(b.label, 40) || 'Repas', kcal || Math.round(p * 4 + c * 4 + f * 9), p, c, f, Object.keys(ex).length ? JSON.stringify(ex) : null).run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function appNutriDel(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  await env.DB.prepare('DELETE FROM app_nutrition WHERE id = ? AND user_id = ?').bind(parseInt(b.id, 10) || 0, u.id).run();
  return json({ ok: true });
}


/* ---------- suivi des clients par l'administrateur (donnees de suivi uniquement) ---------- */
async function appShare(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  await env.DB.prepare('UPDATE app_users SET share = ? WHERE id = ?').bind(b.share === false ? 0 : 1, u.id).run();
  return json({ ok: true, share: b.share !== false });
}
async function adminAnalytics(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const q = async (sql) => (await env.DB.prepare(sql).all()).results || [];
  const one = async (sql) => ((await q(sql))[0]) || {};
  const users = await q("SELECT id, created_at, objectif, niveau, lang, age FROM app_users WHERE prenom IS NOT NULL AND prenom != '' LIMIT 5000");
  const opens = await q("SELECT user_id, day FROM app_opens WHERE day >= date('now','-120 days') LIMIT 30000");
  const wk = await q("SELECT day, kind, COUNT(*) n, SUM(COALESCE(duration_min,0)) mins FROM app_workouts WHERE day >= date('now','-60 days') GROUP BY day, kind");
  const wtimes = await q("SELECT created_at t FROM app_workouts WHERE created_at >= datetime('now','-90 days') ORDER BY id DESC LIMIT 4000");
  const soc = await q("SELECT vis, COUNT(*) n FROM app_social GROUP BY vis");
  const fr = await one("SELECT COUNT(*) n FROM app_friends WHERE status='accepted'");
  const kd = await one("SELECT COUNT(*) n FROM app_kudos");
  const sv = await one("SELECT COUNT(*) n FROM app_strava");
  const sh = await one("SELECT COUNT(*) n FROM app_workouts WHERE day >= date('now','-30 days') AND (vis IN ('friends','public') OR (vis IS NULL AND user_id IN (SELECT user_id FROM app_social WHERE vis IN ('friends','public'))))");
  const leads = await q("SELECT created_at, source, consent FROM leads ORDER BY id DESC LIMIT 5000");
  const nut = await one("SELECT COUNT(DISTINCT user_id) n FROM app_nutrition WHERE day >= date('now','-30 days')");
  const age = { '<16': 0, '16-17': 0, '18-24': 0, '25-34': 0, '35+': 0, '?': 0 };
  users.forEach((u) => { const a = u.age; const k = !a ? '?' : a < 16 ? '<16' : a < 18 ? '16-17' : a < 25 ? '18-24' : a < 35 ? '25-34' : '35+'; age[k]++; });
  const cnt = (key) => { const m = {}; users.forEach((u) => { const v = (u[key] || '?') + ''; m[v] = (m[v] || 0) + 1; }); return m; };
  return json({
    users: users.map((u) => ({ id: u.id, c: u.created_at })),
    opens, wk, wtimes: wtimes.map((r) => r.t),
    obj: cnt('objectif'), niv: cnt('niveau'), lang: cnt('lang'), age,
    social: soc, friends: fr.n || 0, kudos: kd.n || 0, strava: sv.n || 0, shared30: sh.n || 0, nutri30: nut.n || 0,
    leads: leads.map((l) => ({ c: l.created_at, s: l.source || '', k: l.consent ? 1 : 0 })),
  });
}
async function adminAppUsers(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT u.id, u.prenom, u.age, u.objectif, u.niveau, u.share,
      (SELECT MAX(d) FROM (SELECT MAX(day) AS d FROM app_workouts WHERE user_id = u.id UNION ALL SELECT MAX(day) FROM app_nutrition WHERE user_id = u.id)) AS last_day,
      (SELECT COUNT(*) FROM app_workouts WHERE user_id = u.id AND day >= date('now', '-30 days')) AS n_workouts,
      (SELECT COUNT(*) FROM app_nutrition WHERE user_id = u.id AND kind = 'meal' AND day >= date('now', '-7 days')) AS n_meals
     FROM app_users u WHERE u.prenom IS NOT NULL AND u.prenom != '' ORDER BY last_day IS NULL, last_day DESC, u.id DESC LIMIT 500`).all();
  return json({ users: results.map((r) => r.share === 0 ? { id: r.id, prenom: r.prenom, share: false } : r) });
}
async function adminAppUser(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.id, 10) || 0;
  const u = await env.DB.prepare('SELECT id, prenom, age, sexe, poids, taille, objectif, niveau, share, created_at FROM app_users WHERE id = ?').bind(id).first();
  if (!u) throw new HttpError(404, 'Introuvable.');
  if (u.share === 0) return json({ private: true, user: { id: u.id, prenom: u.prenom } });
  const w = await env.DB.prepare('SELECT id, kind, day, title, duration_min, srpe, data FROM app_workouts WHERE user_id = ? ORDER BY day DESC, id DESC LIMIT 120').bind(id).all();
  const rec = await env.DB.prepare('SELECT kind, label, v1, v2, day FROM app_records WHERE user_id = ? ORDER BY day DESC LIMIT 60').bind(id).all();
  const nu = await env.DB.prepare("SELECT kind, day, label, kcal, p, c, f, value, extra FROM app_nutrition WHERE user_id = ? AND day >= date('now', '-60 days') ORDER BY day DESC, id DESC LIMIT 900").bind(id).all();
  const workouts = w.results.map((r) => { let d = {}; try { d = JSON.parse(r.data); } catch (e) { /* ignore */ } return { kind: r.kind, day: r.day, title: r.title, duration_min: r.duration_min, srpe: r.srpe, data: d }; });
  return json({ private: false, user: u, workouts, records: rec.results, nutrition: nu.results });
}
/* ---------- nutrition v2 : scan IA, rappels ---------- */
const MICROS = { fiber: 200, sugar: 800, sodium: 20000, potassium: 10000, calcium: 5000, iron: 200, vitc: 3000 };
function jsonFromText(t) {
  const m = String(t || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch (e) { return null; }
}
function aiText(r) {
  if (!r) return '';
  if (typeof r === 'string') return r;
  if (typeof r.response === 'string') return r.response;
  if (r.response && typeof r.response === 'object') return JSON.stringify(r.response);
  if (r.result && typeof r.result.response === 'string') return r.result.response;
  const c = r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content;
  return typeof c === 'string' ? c : '';
}
const SCAN_FAIL = "L'analyse n'a pas abouti. Prends la photo plus pres, dicte ou decris le repas.";
function scanPrompt(subject) {
  return 'You are an expert sports nutritionist who knows food products and brands worldwide (supermarkets, fast food, drinks, snacks, protein products, home cooking). Estimate the nutrition of ' + subject + ', for the WHOLE portion or package. Rules: if it is a branded or packaged product (chocolate bar, candy, soda or energy drink can, protein bar, yogurt, ready meal), identify brand and product and use that product\'s real nutrition label values for the standard package size (for example a can is 330 ml or 250 ml, a chocolate bar 40 to 100 g). If a nutrition label is readable, use it. If several foods or drinks are present, add them up. If quantities are unknown, assume a normal single portion. Always give your best estimate, never refuse and never ask questions. Reply with ONLY one JSON object, no other text: {"name":"short name in French","kcal":0,"p":0,"c":0,"f":0,"fiber":0,"sugar":0,"sodium":0,"potassium":0,"calcium":0,"iron":0,"vitc":0,"items":[{"n":"food or product in French","g":0}]} . Units: kcal; p, c, f, fiber, sugar in grams; sodium, potassium, calcium in mg; iron and vitc in mg. Only if there is absolutely nothing edible, reply {"error":"no_food"}.';
}
async function aiJson(env, tries) {
  let last = '';
  for (const [model, input] of tries) {
    try {
      const out = aiText(await env.AI.run(model, input));
      if (out) last = out;
      const j = jsonFromText(out);
      if (j) return j;
    } catch (e) { console.error('scan', model, e && e.message); }
  }
  if (last.length > 20) {
    try {
      const out = aiText(await env.AI.run('@cf/meta/llama-3.1-8b-instruct', { messages: [{ role: 'user', content: 'Convert this meal description into ONLY one JSON object {"name":"short name in French","kcal":0,"p":0,"c":0,"f":0,"fiber":0,"sugar":0,"sodium":0,"potassium":0,"calcium":0,"iron":0,"vitc":0,"items":[{"n":"food in French","g":0}]} (grams for p,c,f,fiber,sugar; mg for the rest), estimating missing numbers:\n' + last.slice(0, 1500) }], max_tokens: 600 }));
      const j = jsonFromText(out);
      if (j) return j;
    } catch (e) { console.error('scan-conv', e && e.message); }
  }
  return null;
}
const offNum = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
async function offProduct(code) {
  let r;
  try {
    r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=product_name,brands,quantity,serving_quantity,nutriments', { headers: { 'user-agent': 'HybrideCoaching/1.0 (sportifhybride.com)' } });
  } catch (e) { return null; }
  if (!r.ok) return null;
  let d; try { d = await r.json(); } catch (e) { return null; }
  const pr = d && d.status === 1 && d.product;
  if (!pr || !pr.nutriments) return null;
  const nu = pr.nutriments;
  let kcal100 = offNum(nu['energy-kcal_100g']) || Math.round(offNum(nu['energy_100g']) / 4.184);
  if (!(kcal100 > 0)) return null;
  const qm = String(pr.quantity || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(g|ml|cl|kg|l)\b/i);
  let grams = 0;
  if (qm) { const u = qm[2].toLowerCase(); grams = Number(qm[1]) * (u === 'kg' || u === 'l' ? 1000 : u === 'cl' ? 10 : 1); }
  if (!(grams > 0 && grams <= 350)) grams = offNum(pr.serving_quantity) || 100;
  const per = (k, mult) => offNum(nu[k + '_100g']) * (mult || 1);
  const base = { kcal: kcal100, p: per('proteins'), c: per('carbohydrates'), f: per('fat'), fiber: per('fiber'), sugar: per('sugars'), sodium: per('sodium', 1000) || per('salt', 400), potassium: per('potassium', 1000), calcium: per('calcium', 1000), iron: per('iron', 1000), vitc: per('vitamin-c', 1000) };
  return { name: clean([pr.brands && String(pr.brands).split(',')[0], pr.product_name].filter(Boolean).join(' '), 40) || 'Produit', grams, base };
}
function scaleOff(o, g) {
  const k = g / 100, n = (v, mx) => Math.max(0, Math.min(mx, Math.round(v * k * 10) / 10));
  const extra = {};
  for (const [key, mx] of Object.entries(MICROS)) { const v = n(o.base[key], mx); if (v > 0) extra[key] = v; }
  return { kcal: Math.round(o.base.kcal * k), p: n(o.base.p, 500), c: n(o.base.c, 800), f: n(o.base.f, 500), extra };
}
const MICRO_IDX = { fiber: 5, sugar: 6, sodium: 7, potassium: 8, calcium: 9, iron: 10, vitc: 11 };
function detailPrompt(subject, hint) {
  return 'You are a world-class sports dietitian and food analyst. Analyse ' + subject + '. Work like this: (1) List EVERY distinct food and drink, one item each: separate the pasta/rice/potatoes, the sauce, the meat/fish/eggs, each vegetable, cheese on top, bread, spreads, dressing, and the cooking fat (oil or butter) when the dish looks cooked, fried, glossy or creamy. Also list drinks. For branded or packaged products identify brand and product. (2) Estimate the weight in grams of each item AS SERVED (cooked weight), using visual cues: a standard dinner plate is about 26 cm wide, a deep plate 22 cm, a fork 19 cm, a soup spoon 15 ml, a can 330 ml, a fist is about 250 ml. Typical portions: cooked pasta or rice 150-350 g, chicken breast 120-200 g, a steak 150-250 g, 1 egg 55 g, 1 slice of bread 30 g, a tablespoon of oil 13 g. Do not under-estimate sauces, oils, cheese and dressings. (3) For each item give "key" = the closest key from this list, or "" if none fits: ' + FOOD_KEYS.join(', ') + '. When key is "" you MUST give kcal100, p100, c100, f100 (per 100 g, real values). ' + (hint ? 'The person says: "' + hint + '". Trust the quantities and ingredients they give over your own visual guess. ' : '') + 'Reply with ONLY one JSON object, no other text: {"dish":"short dish name in French","confidence":0.0,"items":[{"n":"food name in French","key":"","g":0,"kcal100":0,"p100":0,"c100":0,"f100":0}]} . confidence is between 0 and 1. Only if nothing edible is visible, reply {"error":"no_food"}.';
}
const num = (v, mx) => Math.max(0, Math.min(mx, Number(String(v).replace(',', '.')) || 0));
/* transforme la reponse detaillee (aliments + grammes) en valeurs precises via la base d'aliments */
function buildFromItems(j) {
  if (!j || !Array.isArray(j.items)) return null;
  const items = [];
  for (const it of j.items.slice(0, 14)) {
    const g = Math.round(num(it && it.g, 1500));
    const name = clean(it && it.n, 40);
    if (!(g >= 1) || !name) continue;
    const key = String((it && it.key) || '').trim();
    const db = FOODS[key];
    let k, p, c, f, x = {};
    if (db) {
      [k, p, c, f] = [db[1], db[2], db[3], db[4]];
      for (const [mk, ix] of Object.entries(MICRO_IDX)) if (db[ix] > 0) x[mk] = db[ix];
    } else {
      p = num(it.p100, 100); c = num(it.c100, 100); f = num(it.f100, 100);
      const e = 4 * p + 4 * c + 9 * f;
      k = num(it.kcal100, 900);
      if (!(k > 0) || (e > 20 && Math.abs(k - e) / e > 0.3 && !(e < 30))) k = Math.round(e);
      if (!(k > 0)) continue;
    }
    items.push({ n: name, g, k: Math.round(k * 10) / 10, p, c, f, x });
  }
  if (!items.length) return null;
  const conf = Math.max(0, Math.min(1, Number(j.confidence) || 0.6));
  return { name: clean(j.dish, 40) || 'Repas', items, conf };
}
function totalsOf(items) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 }, x = {};
  for (const it of items) {
    const m = it.g / 100;
    t.kcal += it.k * m; t.p += it.p * m; t.c += it.c * m; t.f += it.f * m;
    for (const [mk, v] of Object.entries(it.x || {})) x[mk] = (x[mk] || 0) + v * m;
  }
  const r1 = (v) => Math.round(v * 10) / 10, extra = {};
  for (const [mk, mx] of Object.entries(MICROS)) { const v = Math.min(mx, r1(x[mk] || 0)); if (v > 0) extra[mk] = v; }
  return { kcal: Math.round(t.kcal), p: r1(t.p), c: r1(t.c), f: r1(t.f), extra };
}
/* deux modeles en parallele : on moyenne les grammes des aliments reconnus par les deux */
async function detailedAnalysis(env, ask, image) {
  const user = (c) => [{ role: 'user', content: c }];
  const content = image ? [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: image } }] : ask;
  const models = image ? ['@cf/google/gemma-3-12b-it', '@cf/meta/llama-4-scout-17b-16e-instruct'] : ['@cf/google/gemma-3-12b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
  const run = async (model) => {
    try { return buildFromItems(jsonFromText(aiText(await env.AI.run(model, { messages: user(content), max_tokens: 1400 })))); }
    catch (e) { console.error('detail', model, e && e.message); return null; }
  };
  const [a, b] = await Promise.all(models.map(run));
  if (a && b) {
    const byName = (it) => String(it.n).toLowerCase();
    for (const it of a.items) {
      const m = b.items.find((x) => byName(x) === byName(it) || (x.k === it.k && x.p === it.p && x.f === it.f));
      if (m && m.g > 0 && it.g > 0 && Math.max(m.g, it.g) / Math.min(m.g, it.g) < 2.5) it.g = Math.round((it.g + m.g) / 2);
    }
    a.conf = (a.conf + b.conf) / 2;
    return a;
  }
  return a || b;
}
async function appMealScan(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const ct = request.headers.get('content-type') || '';
  let image = '', text = '';
  const hint = clean(new URL(request.url).searchParams.get('hint') || '', 300);
  if (ct.includes('application/json')) {
    const b = await readBody(request);
    const bc = String(b.barcode || '').replace(/\D/g, '');
    if (bc) {
      if (bc.length < 8 || bc.length > 14) throw new HttpError(400, 'Code-barres invalide.');
      const o = await offProduct(bc);
      if (!o) throw new HttpError(404, 'Produit introuvable dans la base. Essaie avec la photo ou decris-le.');
      const sc = scaleOff(o, o.grams);
      return json({ ok: true, name: o.name, kcal: sc.kcal, p: sc.p, c: sc.c, f: sc.f, extra: sc.extra, items: [{ n: o.name, g: o.grams }], source: 'barcode', grams: o.grams, per100: { kcal: o.base.kcal, p: o.base.p, c: o.base.c, f: o.base.f, extra: scaleOff(o, 100).extra } });
    }
    text = clean(b.text, 600);
    if (text.length < 3) throw new HttpError(400, 'Decris ton repas.');
  } else if (/^image\/(jpeg|png|webp)$/.test(ct)) {
    const buf = new Uint8Array(await request.arrayBuffer());
    if (buf.length < 500 || buf.length > 4_000_000) throw new HttpError(400, 'Photo trop lourde ou invalide.');
    let bin = ''; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    image = 'data:' + ct + ';base64,' + btoa(bin);
  } else throw new HttpError(415, 'Format invalide.');
  if (!env.AI) throw new HttpError(503, "Le scan par intelligence artificielle n'est pas encore active.");
  const day = new Date().toISOString().slice(0, 10), qk = 'scan:' + u.id + ':' + day;
  const q = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(qk).first();
  if ((parseInt(q && q.value, 10) || 0) >= 40) throw new HttpError(429, 'Limite de 40 analyses par jour atteinte.');
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1').bind(qk, '1').run();
  const ask = scanPrompt(image ? 'the food, drink or product in the photo' : 'this meal described by the person (it may be dictated, so ignore small speech mistakes): "' + text + '"');
  const vis = (content) => [{ role: 'user', content }];
  const imgMsg = [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: image } }];
  const tries = image
    ? [['@cf/google/gemma-3-12b-it', { messages: vis(imgMsg), max_tokens: 800 }],
       ['@cf/meta/llama-4-scout-17b-16e-instruct', { messages: vis(imgMsg), max_tokens: 800 }],
       ['@cf/mistralai/mistral-small-3.1-24b-instruct', { messages: vis(imgMsg), max_tokens: 800 }],
       ['@cf/meta/llama-3.2-11b-vision-instruct', { messages: vis(ask), image, max_tokens: 800 }]]
    : [['@cf/google/gemma-3-12b-it', { messages: vis(ask), max_tokens: 800 }],
       ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', { messages: vis(ask), max_tokens: 800 }],
       ['@cf/meta/llama-3.1-8b-instruct', { messages: vis(ask), max_tokens: 800 }]];
  const det = await detailedAnalysis(env, detailPrompt(image ? 'the meal, food, drink or product in the photo' : 'the meal described by the person (it may be dictated, so ignore small speech mistakes): "' + text + '"', image ? hint : ''), image);
  if (det) {
    const tt = totalsOf(det.items);
    if (tt.kcal > 0) return json({ ok: true, name: det.name, kcal: tt.kcal, p: tt.p, c: tt.c, f: tt.f, extra: tt.extra, items: det.items, conf: det.conf });
  }
  const j = await aiJson(env, tries);
  if (!j) throw new HttpError(502, SCAN_FAIL);
  if (j.error) throw new HttpError(422, image ? 'Aucun aliment reconnu. Rapproche-toi, ou dicte / decris ce que tu manges.' : 'Aucun aliment reconnu dans ta description.');
  const n = (v, mx) => Math.max(0, Math.min(mx, Math.round((Number(String(v).replace(',', '.')) || 0) * 10) / 10));
  const extra = {}; for (const [k, mx] of Object.entries(MICROS)) { const v = n(j[k], mx); if (v > 0) extra[k] = v; }
  const items = Array.isArray(j.items) ? j.items.slice(0, 12).map((i) => ({ n: clean(i && i.n, 40), g: n(i && i.g, 3000) })).filter((i) => i.n) : [];
  const p = n(j.p, 500), c = n(j.c, 800), f = n(j.f, 500);
  const kcal = n(j.kcal, 5000) || Math.round(p * 4 + c * 4 + f * 9);
  if (!(kcal > 0)) throw new HttpError(502, SCAN_FAIL);
  return json({ ok: true, name: clean(j.name, 40) || 'Repas', kcal, p, c, f, extra, items });
}

/* rappels : notifications push (sans contenu) envoyees par la tache planifiee */
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function vapid(env) {
  let pub = await env.DB.prepare("SELECT value FROM settings WHERE key = 'vapid_pub'").first();
  let enc = await env.DB.prepare("SELECT value FROM settings WHERE key = 'vapid_priv'").first();
  if (!pub || !enc) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const rawPub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    const sealed = await sealTok(env, JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey)));
    await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid_pub', ?)").bind(rawPub).run();
    await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid_priv', ?)").bind(sealed).run();
    pub = await env.DB.prepare("SELECT value FROM settings WHERE key = 'vapid_pub'").first();
    enc = await env.DB.prepare("SELECT value FROM settings WHERE key = 'vapid_priv'").first();
  }
  return { pub: pub.value, jwk: JSON.parse(await openTok(env, enc.value)) };
}
async function sendPush(env, v, sub) {
  const aud = new URL(sub.endpoint).origin;
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://sportifhybride.com' });
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head)));
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { TTL: '7200', Urgency: 'normal', Authorization: 'vapid t=' + head + '.' + sig + ', k=' + v.pub } });
  return r.status;
}
const okTz = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; } };
const okEndpoint = (e) => { try { const h = new URL(e); return h.protocol === 'https:' && h.hostname.length > 3; } catch (x) { return false; } };
async function appRemindersGet(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const r = await env.DB.prepare('SELECT tz, times, sub, enabled, motiv, water, sleep, weekly FROM app_reminders WHERE user_id = ?').bind(u.id).first();
  const v = await vapid(env);
  let times = []; try { times = JSON.parse((r && r.times) || '[]'); } catch (e) { /* vide */ }
  return json({ times, tz: (r && r.tz) || '', enabled: r ? !!r.enabled : true, push: !!(r && r.sub), motiv: (r && r.motiv) || '', water: !!(r && r.water), sleep: (r && r.sleep) || '', weekly: !!(r && r.weekly), key: v.pub });
}
async function appRemindersSet(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const times = [...new Set((Array.isArray(b.times) ? b.times : []).map(String).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort().slice(0, 5);
  const tz = okTz(String(b.tz || '')) ? String(b.tz) : 'Europe/Paris';
  let sub = undefined;
  if (b.sub === null) sub = null;
  else if (b.sub && okEndpoint(b.sub.endpoint)) sub = JSON.stringify({ endpoint: b.sub.endpoint });
  const mv = b.motiv === undefined ? undefined : (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.motiv)) ? String(b.motiv) : '');
  const cur = await env.DB.prepare('SELECT sub, motiv FROM app_reminders WHERE user_id = ?').bind(u.id).first();
  const subv = sub === undefined ? (cur ? cur.sub : null) : sub;
  await env.DB.prepare('INSERT INTO app_reminders (user_id, tz, times, sub, enabled, motiv) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET tz = excluded.tz, times = excluded.times, sub = excluded.sub, enabled = excluded.enabled, motiv = excluded.motiv')
    .bind(u.id, tz, JSON.stringify(times), subv, b.enabled === false ? 0 : 1, mv === undefined ? ((cur && cur.motiv) || '') : mv).run();
  if (b.water !== undefined) await env.DB.prepare('UPDATE app_reminders SET water = ? WHERE user_id = ?').bind(b.water ? '1' : '', u.id).run();
  if (b.sleep !== undefined) await env.DB.prepare('UPDATE app_reminders SET sleep = ? WHERE user_id = ?').bind(/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.sleep)) ? String(b.sleep) : '', u.id).run();
  if (b.weekly !== undefined) await env.DB.prepare('UPDATE app_reminders SET weekly = ? WHERE user_id = ?').bind(b.weekly ? 1 : 0, u.id).run();
  return json({ ok: true, times, push: !!subv, motiv: mv === undefined ? ((cur && cur.motiv) || '') : mv });
}
const QUOTES = {"fr": ["La discipline, c'est faire ce qu'il faut même quand l'envie n'est pas là.", "Un petit pas chaque jour vaut mieux qu'un grand pas de temps en temps.", "Tu n'as pas besoin d'être parfait, tu as besoin d'être régulier.", "Les jours difficiles font aussi partie du progrès.", "Ce n'est pas la motivation qui te fait avancer, c'est l'habitude. Construis-la.", "Même une mauvaise séance vaut mieux que celle que tu n'as pas faite.", "Le progrès est lent, mais il ne s'arrête que si tu t'arrêtes.", "Chaque répétition te rapproche de la personne que tu veux devenir.", "Tu ne reviens pas à zéro après un jour difficile : tu continues.", "La régularité bat l'intensité sur la durée.", "Ce que tu fais aujourd'hui, ton futur toi te dira merci.", "Persévérer, c'est se relever une fois de plus que l'on est tombé.", "Les résultats arrivent à ceux qui restent quand c'est dur.", "Fais-le même fatigué : c'est là que tu deviens plus fort.", "Le succès, c'est la somme de petits efforts répétés jour après jour.", "Ne compare pas ton début au milieu des autres.", "Un jour sans envie reste un jour où tu peux avancer un peu.", "La discipline te donne la liberté que la motivation ne te donne qu'un instant.", "Tu progresses même les jours où tu ne le sens pas.", "Commence petit, mais commence aujourd'hui.", "Le plateau fait partie du chemin. Continue.", "Les grandes réussites sont faites de journées ordinaires bien exécutées.", "Sois fier de ta constance, pas seulement de tes résultats.", "Chaque jour où tu te présentes compte.", "La force se construit dans l'effort, pas dans le confort.", "Tu es plus capable que ce que tu crois : prouve-le aujourd'hui.", "Les moments durs te forgent. Ils ne te définissent pas.", "Un objectif, un plan, de la patience : le reste vient avec le temps.", "Ne t'arrête pas parce que c'est lent. Arrête-toi quand c'est fini.", "Aujourd'hui, choisis la version de toi qui persévère."], "en": ["Discipline is doing what needs to be done even when you don't feel like it.", "A small step every day beats a big step once in a while.", "You don't need to be perfect, you need to be consistent.", "Hard days are part of progress too.", "Motivation doesn't move you forward, habit does. Build it.", "Even a bad workout beats the one you skipped.", "Progress is slow, but it only stops if you stop.", "Every rep brings you closer to the person you want to become.", "One hard day doesn't send you back to zero: you keep going.", "Consistency beats intensity in the long run.", "Your future self will thank you for what you do today.", "Perseverance means getting up one more time than you fell.", "Results come to those who stay when it gets hard.", "Do it even when tired: that's where you get stronger.", "Success is the sum of small efforts repeated day after day.", "Don't compare your beginning to someone else's middle.", "A day without motivation is still a day you can move forward a little.", "Discipline gives you the freedom that motivation only gives you for a moment.", "You are progressing even on the days you don't feel it.", "Start small, but start today.", "A plateau is part of the path. Keep going.", "Great achievements are made of ordinary days done well.", "Be proud of your consistency, not only your results.", "Every day you show up counts.", "Strength is built in effort, not in comfort.", "You are more capable than you think: prove it today.", "Hard moments forge you. They don't define you.", "One goal, one plan, some patience: the rest comes with time.", "Don't stop because it's slow. Stop when it's done.", "Today, choose the version of you that keeps going."], "es": ["La disciplina es hacer lo que hay que hacer aunque no tengas ganas.", "Un pequeño paso cada día vale más que un gran paso de vez en cuando.", "No necesitas ser perfecto, necesitas ser constante.", "Los días difíciles también forman parte del progreso.", "No es la motivación la que te hace avanzar, es el hábito. Constrúyelo.", "Incluso un mal entrenamiento vale más que el que no hiciste.", "El progreso es lento, pero solo se detiene si tú te detienes.", "Cada repetición te acerca a la persona que quieres ser.", "Un día difícil no te devuelve a cero: sigues adelante.", "La constancia gana a la intensidad a largo plazo.", "Tu yo del futuro te dará las gracias por lo que hagas hoy.", "Perseverar es levantarse una vez más de las que te caíste.", "Los resultados llegan a quienes se quedan cuando se pone difícil.", "Hazlo aunque estés cansado: ahí es donde te vuelves más fuerte.", "El éxito es la suma de pequeños esfuerzos repetidos día tras día.", "No compares tu principio con la mitad de otros.", "Un día sin ganas sigue siendo un día para avanzar un poco.", "La disciplina te da la libertad que la motivación solo te da un momento.", "Progresas incluso los días en que no lo notas.", "Empieza poco a poco, pero empieza hoy.", "El estancamiento forma parte del camino. Sigue.", "Los grandes logros se hacen de días normales bien hechos.", "Siéntete orgulloso de tu constancia, no solo de tus resultados.", "Cada día que apareces cuenta.", "La fuerza se construye en el esfuerzo, no en la comodidad.", "Eres más capaz de lo que crees: demuéstralo hoy.", "Los momentos duros te forjan. No te definen.", "Un objetivo, un plan y paciencia: lo demás llega con el tiempo.", "No pares porque vaya lento. Para cuando hayas terminado.", "Hoy elige la versión de ti que persevera."]};
/* bilan de la semaine (lundi a dimanche, fuseau de l'utilisateur) */
async function weeklySummary(env, u, l) {
  const rr = await env.DB.prepare('SELECT tz FROM app_reminders WHERE user_id = ?').bind(u.id).first();
  const tz = (rr && rr.tz) || 'Europe/Paris';
  const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
  const now = new Date(), today = ymd(now);
  const wd = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const mon = ymd(new Date(Date.parse(today + 'T00:00:00Z') - wd * 86400000));
  const { results } = await env.DB.prepare('SELECT kind, duration_min, data FROM app_workouts WHERE user_id = ? AND day >= ? AND day <= ?').bind(u.id, mon, today).all();
  let km = 0, vol = 0, min = 0, elev = 0;
  for (const w of results) {
    min += Number(w.duration_min) || 0;
    let d = {}; try { d = JSON.parse(w.data || '{}'); } catch (e) { /* vide */ }
    if (d.dist_m) km += d.dist_m / 1000; else if (d.km) km += Number(d.km) || 0;
    if (d.elev) elev += Number(d.elev) || 0;
    if (w.kind === 'strength' && Array.isArray(d.exercises)) for (const e of d.exercises) for (const s of e.sets || []) { const kg = parseFloat(s.kg), rp = parseFloat(s.reps); if (kg > 0 && rp > 0 && s.done !== false) vol += kg * rp; }
  }
  const n = results.length, r1 = (x) => String(Math.round(x * 10) / 10).replace('.', l === 'en' ? '.' : ',');
  const parts = { fr: [n + (n > 1 ? ' séances' : ' séance')], en: [n + (n === 1 ? ' session' : ' sessions')], es: [n + (n === 1 ? ' sesión' : ' sesiones')] }[l];
  if (min) parts.push(Math.round(min / 60 * 10) / 10 + ' h');
  if (km >= 0.1) parts.push(r1(km) + ' km');
  if (elev >= 10) parts.push('D+ ' + Math.round(elev) + ' m');
  if (vol >= 100) parts.push(r1(vol / 1000) + ' t');
  const head = { fr: 'Ta semaine : ', en: 'Your week: ', es: 'Tu semana: ' }[l];
  const tail = n === 0 ? { fr: ' Une nouvelle semaine commence demain, un petit pas suffit.', en: ' A new week starts tomorrow, one small step is enough.', es: ' Mañana empieza una nueva semana, un pequeño paso basta.' }[l] : { fr: ' Bravo pour ta régularité !', en: ' Well done for staying consistent!', es: '¡Bien por tu regularidad!' }[l];
  return head + parts.join(' · ') + '.' + tail;
}
/* notification d'evenement (semaine ouverte, inactivite) vers un utilisateur qui a active les notifications */
async function pushUser(env, userId, kind) {
  if (!userId) return false;
  const r = await env.DB.prepare('SELECT sub, enabled FROM app_reminders WHERE user_id = ?').bind(userId).first();
  if (!r || !r.sub || !r.enabled) return false;
  await env.DB.prepare('UPDATE app_reminders SET pending = ? WHERE user_id = ?').bind(kind, userId).run();
  const st = await sendPush(env, await vapid(env), JSON.parse(r.sub));
  if (st === 404 || st === 410) { await env.DB.prepare('UPDATE app_reminders SET sub = NULL WHERE user_id = ?').bind(userId).run(); return false; }
  return st < 300;
}
async function appPushNext(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const r = await env.DB.prepare('SELECT pending FROM app_reminders WHERE user_id = ?').bind(u.id).first();
  if (!r || !r.pending) return json({ kind: '' });
  await env.DB.prepare('UPDATE app_reminders SET pending = NULL WHERE user_id = ?').bind(u.id).run();
  const l = ['fr', 'en', 'es'].includes(u.lang) ? u.lang : 'fr';
  if (/^week:\d+$/.test(r.pending)) { const n = r.pending.slice(5); return json({ kind: 'week', body: ({ fr: 'Ta semaine ' + n + ' est ouverte. C’est parti, ouvre ta séance.', en: 'Your week ' + n + ' is open. Let’s go, open your session.', es: 'Tu semana ' + n + ' está abierta. Vamos, abre tu sesión.' })[l] }); }
  if (r.pending === 'idle') return json({ kind: 'idle', body: ({ fr: 'Ça fait quelques jours sans séance. Ta prochaine t’attend dans l’appli, une petite suffit pour repartir.', en: 'A few days without a session. Your next one is waiting in the app, a short one is enough to restart.', es: 'Llevas unos días sin sesión. La siguiente te espera en la app, una corta basta para retomar.' })[l] });
  if (r.pending === 'water') return json({ kind: 'water', body: ({ fr: 'Pense à boire un verre d’eau. Ton corps te remerciera.', en: 'Time for a glass of water. Your body will thank you.', es: 'Es hora de beber un vaso de agua. Tu cuerpo te lo agradecerá.' })[l] });
  if (r.pending === 'sleep') return json({ kind: 'sleep', body: ({ fr: 'Il est bientôt l’heure de dormir. Un bon sommeil, c’est la moitié de la progression.', en: 'Almost bedtime. Good sleep is half of your progress.', es: 'Casi es hora de dormir. Dormir bien es la mitad del progreso.' })[l] });
  if (r.pending === 'weekly') return json({ kind: 'weekly', body: await weeklySummary(env, u, l) });
  if (r.pending !== 'motiv') return json({ kind: 'rem' });
  const list = QUOTES[l];
  const day = Math.floor(Date.now() / 86400000);
  return json({ kind: 'motiv', body: list[(day * 7 + u.id) % list.length] });
}
/* e-mails de relance avant l'expiration d'un code (7 jours puis 1 jour), si une adresse est renseignee et l'envoi d'e-mails configure */
async function expiryMails(env) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return 0;
  const { results } = await env.DB.prepare(
    `SELECT code, email, expires_at, warn7, warn1, CAST(julianday(expires_at) - julianday('now') AS REAL) AS d FROM app_codes
     WHERE revoked = 0 AND email IS NOT NULL AND email != '' AND expires_at IS NOT NULL AND julianday(expires_at) > julianday('now') AND julianday(expires_at) - julianday('now') <= 7 AND (warn7 = 0 OR warn1 = 0) LIMIT 50`).all();
  let n = 0;
  for (const c of results) {
    const last = c.d <= 1;
    if ((last && c.warn1) || (!last && c.warn7)) continue;
    const when = last ? 'demain' : 'dans ' + Math.max(2, Math.round(c.d)) + ' jours';
    const r = await sendMail(env, c.email, 'Ton accès à l’appli Hybride Coaching expire ' + when,
      'Salut,\n\nTon accès à l’application Hybride Coaching expire ' + when + ' (' + String(c.expires_at).slice(0, 10) + ').\n\nPour continuer sans perdre tes séances, ton suivi nutrition et ton historique, tu peux prolonger ton accès ici : ' + SITE + '/application\nOu m’écrire directement en message privé (@sportifhybride) ou sur WhatsApp.\n\nVictor · Hybride Coaching');
    if (r.sent) {
      await env.DB.prepare(last ? 'UPDATE app_codes SET warn1 = 1, warn7 = 1 WHERE code = ?' : 'UPDATE app_codes SET warn7 = 1 WHERE code = ?').bind(c.code).run();
      n++;
    }
  }
  return n;
}
export async function runReminders(env, now = new Date()) {
  if (!env.DB) return { sent: 0 };
  await ensureSchema(env);
  try { await expiryMails(env); } catch (e) { console.error('expiry mails', e && e.message); }
  try { await stravaSyncAll(env); } catch (e) { console.error('strava cron', e && e.message); }
  try { await planCron(env); } catch (e) { console.error('plan cron', e && e.message); }
  const { results } = await env.DB.prepare('SELECT user_id, tz, times, sub, last_sent, motiv, motiv_sent, water, water_sent, sleep, sleep_sent, weekly, weekly_sent FROM app_reminders WHERE enabled = 1 AND sub IS NOT NULL').all();
  if (!results.length) return { sent: 0 };
  const v = await vapid(env);
  let sent = 0;
  for (const r of results) {
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: r.tz || 'Europe/Paris', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map((x) => [x.type, x.value]));
      const nowMin = (parseInt(parts.hour, 10) % 24) * 60 + parseInt(parts.minute, 10), date = parts.year + '-' + parts.month + '-' + parts.day;
      let times = []; try { times = JSON.parse(r.times || '[]'); } catch (e) { /* vide */ }
      const hit = (t) => { const tm = parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10); return nowMin - tm >= 0 && nowMin - tm < 10; };
      const push = async (kind) => {
        await env.DB.prepare('UPDATE app_reminders SET pending = ? WHERE user_id = ?').bind(kind, r.user_id).run();
        const st = await sendPush(env, v, JSON.parse(r.sub));
        if (st === 404 || st === 410) { await env.DB.prepare('UPDATE app_reminders SET sub = NULL WHERE user_id = ?').bind(r.user_id).run(); return false; }
        return true;
      };
      let did = false;
      if (r.motiv && hit(r.motiv) && r.motiv_sent !== date) {
        if (await push('motiv')) { await env.DB.prepare('UPDATE app_reminders SET motiv_sent = ? WHERE user_id = ?').bind(date, r.user_id).run(); sent++; did = true; }
      }
      const dow = new Intl.DateTimeFormat('en-GB', { timeZone: r.tz || 'Europe/Paris', weekday: 'short' }).format(now);
      if (!did && r.weekly && dow === 'Sun' && hit('18:00') && r.weekly_sent !== date) {
        if (await push('weekly')) { await env.DB.prepare('UPDATE app_reminders SET weekly_sent = ? WHERE user_id = ?').bind(date, r.user_id).run(); sent++; }
        did = true;
      }
      if (!did && r.sleep && hit(r.sleep) && r.sleep_sent !== date) {
        if (await push('sleep')) { await env.DB.prepare('UPDATE app_reminders SET sleep_sent = ? WHERE user_id = ?').bind(date, r.user_id).run(); sent++; }
        did = true;
      }
      if (!did && r.water) {
        for (const hr of ['10:00', '12:30', '15:00', '17:30']) {
          const wk = date + ' ' + hr;
          if (hit(hr) && r.water_sent !== wk) {
            if (await push('water')) { await env.DB.prepare('UPDATE app_reminders SET water_sent = ? WHERE user_id = ?').bind(wk, r.user_id).run(); sent++; }
            did = true; break;
          }
        }
      }
      if (!did) {
        for (const t of times) {
          const key = date + ' ' + t;
          if (hit(t) && r.last_sent !== key) {
            if (await push('rem')) { await env.DB.prepare('UPDATE app_reminders SET last_sent = ? WHERE user_id = ?').bind(key, r.user_id).run(); sent++; }
            break;
          }
        }
      }
    } catch (e) { console.error('reminder', r.user_id, e && e.message); }
  }
  return { sent };
}

/* ---------- preferences, cycle, programmes, records automatiques ---------- */
const HOME_BLOCKS = ['today', 'stats', 'recent', 'nutrition', 'tools', 'records', 'cycle', 'program'];
function parsePrefs(raw) { try { const o = JSON.parse(raw || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
async function appPrefs(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request), cur = parsePrefs(u.prefs), inp = b.prefs && typeof b.prefs === 'object' ? b.prefs : {};
  if (Array.isArray(inp.home)) cur.home = inp.home.filter((x) => HOME_BLOCKS.includes(x)).filter((x, i, a) => a.indexOf(x) === i);
  if (Array.isArray(inp.recDist)) cur.recDist = inp.recDist.map(Number).filter((x) => x >= 50 && x <= 50000).slice(0, 20);
  if (typeof inp.recGroup === 'string') cur.recGroup = ['sprint', 'demi', 'fond', 'custom'].includes(inp.recGroup) ? inp.recGroup : 'custom';
  if (inp.guide !== undefined) cur.guide = inp.guide ? 1 : 0;
  if (inp.tw !== undefined) { const v = Number(inp.tw); if (inp.tw === null || inp.tw === '') delete cur.tw; else if (v >= 30 && v <= 300) cur.tw = Math.round(v * 10) / 10; }
  if (inp.cycle !== undefined) cur.cycle = inp.cycle ? 1 : 0;
  const out = JSON.stringify(cur);
  if (out.length > 2000) throw new HttpError(400, 'Preferences trop longues.');
  await env.DB.prepare('UPDATE app_users SET prefs = ? WHERE id = ?').bind(out, u.id).run();
  return json({ ok: true, prefs: cur });
}
/* suivi du cycle : donnees privees, jamais lues par l'administration */
async function appCycleGet(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const { results } = await env.DB.prepare('SELECT id, start_day, end_day FROM app_cycle WHERE user_id = ? ORDER BY start_day DESC LIMIT 60').bind(u.id).all();
  return json({ cycles: results });
}
async function appCycleAdd(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request), ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d));
  if (!ok(b.start)) throw new HttpError(400, 'Date invalide.');
  const lim = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  if (b.start > lim) throw new HttpError(400, 'Date invalide.');
  const end = b.end && ok(b.end) && b.end >= b.start && b.end <= lim ? b.end : null;
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_cycle WHERE user_id = ?').bind(u.id).first();
  if ((n?.n || 0) >= 120) throw new HttpError(400, 'Limite atteinte.');
  const ex = parseInt(b.id, 10) || 0;
  if (ex) { await env.DB.prepare('UPDATE app_cycle SET start_day = ?, end_day = ? WHERE id = ? AND user_id = ?').bind(b.start, end, ex, u.id).run(); return json({ ok: true, id: ex }); }
  const r = await env.DB.prepare('INSERT INTO app_cycle (user_id, start_day, end_day) VALUES (?, ?, ?)').bind(u.id, b.start, end).run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function appCycleDel(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  if (b.all === true) await env.DB.prepare('DELETE FROM app_cycle WHERE user_id = ?').bind(u.id).run();
  else await env.DB.prepare('DELETE FROM app_cycle WHERE id = ? AND user_id = ?').bind(parseInt(b.id, 10) || 0, u.id).run();
  return json({ ok: true });
}
/* programmes personnels (scan d'un programme existant) */
function cleanProgram(j) {
  const name = clean(j && j.name, 60) || 'Mon programme';
  const days = (Array.isArray(j && j.days) ? j.days : []).slice(0, 8).map((d, i) => ({
    name: clean(d && d.name, 50) || 'Seance ' + (i + 1),
    exercises: (Array.isArray(d && d.exercises) ? d.exercises : []).slice(0, 20).map((e) => ({
      name: clean(e && e.name, 60), sets: Math.max(1, Math.min(20, parseInt(e && e.sets, 10) || 3)), reps: clean(e && e.reps, 20) || '10', rest: clean(e && e.rest, 20), note: clean(e && e.note, 120),
    })).filter((e) => e.name),
  })).filter((d) => d.exercises.length);
  return { name, days };
}
async function appPrograms(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const { results } = await env.DB.prepare('SELECT id, name, data, src FROM app_programs WHERE user_id = ? ORDER BY id DESC LIMIT 20').bind(u.id).all();
  return json({ programs: results.map((r) => ({ id: r.id, name: r.name, src: r.src, days: (parsePrefs(r.data).days) || [] })) });
}
async function appProgramSave(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request), pr = cleanProgram(b);
  if (!pr.days.length) throw new HttpError(400, 'Programme vide.');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_programs WHERE user_id = ?').bind(u.id).first();
  if ((n?.n || 0) >= 20) throw new HttpError(400, 'Limite de 20 programmes atteinte.');
  const r = await env.DB.prepare('INSERT INTO app_programs (user_id, name, data, src) VALUES (?, ?, ?, ?)').bind(u.id, pr.name, JSON.stringify({ days: pr.days }), 'scan').run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function appProgramDel(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  await env.DB.prepare('DELETE FROM app_programs WHERE id = ? AND user_id = ?').bind(parseInt(b.id, 10) || 0, u.id).run();
  return json({ ok: true });
}
async function appProgramScan(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  if (!env.AI) throw new HttpError(503, "Le scan par intelligence artificielle n'est pas encore active.");
  const ct = request.headers.get('content-type') || '';
  if (!/^image\/(jpeg|png|webp)$/.test(ct)) throw new HttpError(415, 'Envoie une photo ou une capture d’ecran du programme.');
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length < 500 || buf.length > 2_500_000) throw new HttpError(400, 'Image trop lourde ou invalide.');
  let bin = ''; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
  const image = 'data:' + ct + ';base64,' + btoa(bin);
  const day = new Date().toISOString().slice(0, 10), qk = 'pscan:' + u.id + ':' + day;
  const q = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(qk).first();
  if ((parseInt(q && q.value, 10) || 0) >= 10) throw new HttpError(429, 'Limite de 10 analyses par jour atteinte.');
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1').bind(qk, '1').run();
  const ask = 'This image is a workout program (training plan). Extract it. Reply with ONLY one JSON object, no other text: {"name":"program name or Mon programme","days":[{"name":"session name, e.g. Jour 1 - Haut du corps","exercises":[{"name":"exercise name","sets":3,"reps":"8-10","rest":"90 s","note":""}]}]} . Keep the exercise names as written. If the image is not a workout program, reply {"error":"no_program"}.';
  let out = '';
  for (const [model, input] of [
    ['@cf/google/gemma-3-12b-it', { messages: [{ role: 'user', content: [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: image } }] }], max_tokens: 1800 }],
    ['@cf/meta/llama-3.2-11b-vision-instruct', { messages: [{ role: 'user', content: ask }], image, max_tokens: 1800 }]]) {
    try { out = aiText(await env.AI.run(model, input)); if (jsonFromText(out)) break; } catch (e) { console.error('pscan', model, e && e.message); }
  }
  const j = jsonFromText(out);
  if (!j) throw new HttpError(502, "L'analyse n'a pas abouti. Reessaie avec une photo plus nette.");
  if (j.error) throw new HttpError(422, 'Aucun programme detecte sur cette image.');
  const pr = cleanProgram(j);
  if (!pr.days.length) throw new HttpError(422, 'Aucun programme detecte sur cette image.');
  return json({ ok: true, program: pr });
}
/* records automatiques depuis les meilleurs efforts Strava */
const BEST_EFFORT_M = { '400m': 400, '5k': 5000, '10k': 10000, 'Half-Marathon': 21097.5, 'Marathon': 42195 };
async function stravaBestEfforts(env, userId, tok, actId, day) {
  try {
    const r = await fetch('https://www.strava.com/api/v3/activities/' + actId, { headers: { authorization: 'Bearer ' + tok } });
    if (!r.ok) return;
    const d = await r.json();
    for (const e of (Array.isArray(d.best_efforts) ? d.best_efforts : [])) {
      const dist = BEST_EFFORT_M[e.name], t = Math.round(Number(e.elapsed_time));
      if (!dist || !(t >= 10 && t <= 864000)) continue;
      const cur = await env.DB.prepare("SELECT id, v2 FROM app_records WHERE user_id = ? AND kind = 'run' AND label = 'strava' AND v1 = ?").bind(userId, dist).first();
      if (!cur) await env.DB.prepare("INSERT INTO app_records (user_id, kind, label, v1, v2, day) VALUES (?, 'run', 'strava', ?, ?, ?)").bind(userId, dist, t, day).run();
      else if (t < cur.v2) await env.DB.prepare('UPDATE app_records SET v2 = ?, day = ? WHERE id = ?').bind(t, day, cur.id).run();
    }
  } catch (e) { console.error('best_efforts', e && e.message); }
}
/* ---------- Strava (connexion optionnelle) ---------- */
const STRAVA_ID = '302276';
const stravaReady = (env) => !!env.STRAVA_CLIENT_SECRET;
async function stravaKey(env) {
  const raw = new TextEncoder().encode('hc-strava-v1|' + env.STRAVA_CLIENT_SECRET);
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function sealTok(env, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await stravaKey(env), new TextEncoder().encode(text));
  return hex(iv) + '.' + hex(ct);
}
async function openTok(env, sealed) {
  const [i, c] = String(sealed).split('.');
  const un = (h) => new Uint8Array(h.match(/../g).map((b) => parseInt(b, 16)));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(i) }, await stravaKey(env), un(c));
  return new TextDecoder().decode(pt);
}
async function hmacHex(env, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('hc-state|' + env.STRAVA_CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
}
async function stravaConnect(request, env) {
  const u = await appUser(request, env);
  if (!u) return Response.redirect(new URL('/app/', request.url).href, 302);
  if (!stravaReady(env)) return Response.redirect(new URL('/app/?strava=off', request.url).href, 302);
  const origin = new URL(request.url).origin;
  const exp = Date.now() + 10 * 60 * 1000, nonce = hex(crypto.getRandomValues(new Uint8Array(8)));
  const body = u.id + '.' + exp + '.' + nonce;
  const state = body + '.' + await hmacHex(env, body);
  const q = new URLSearchParams({ client_id: STRAVA_ID, response_type: 'code', redirect_uri: origin + '/api/app/strava/callback', approval_prompt: 'auto', scope: 'read,activity:read', state });
  return Response.redirect('https://www.strava.com/oauth/authorize?' + q.toString(), 302);
}
async function stravaCallback(request, env) {
  const u = await appUser(request, env);
  const url = new URL(request.url), back = (s) => Response.redirect(new URL('/app/?strava=' + s, request.url).href, 302);
  if (!u || !stravaReady(env)) return back('err');
  if (url.searchParams.get('error')) return back('denied');
  const parts = String(url.searchParams.get('state') || '').split('.');
  if (parts.length !== 4 || Number(parts[0]) !== u.id || Number(parts[1]) < Date.now() || (await hmacHex(env, parts.slice(0, 3).join('.'))) !== parts[3]) return back('err');
  const scope = String(url.searchParams.get('scope') || '');
  if (!scope.includes('activity:read')) return back('scope');
  const code = url.searchParams.get('code');
  if (!code) return back('err');
  const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: STRAVA_ID, client_secret: env.STRAVA_CLIENT_SECRET, code, grant_type: 'authorization_code' }).toString() });
  if (!r.ok) return back('err');
  const t = await r.json();
  if (!t.access_token || !t.refresh_token) return back('err');
  await env.DB.prepare('INSERT OR REPLACE INTO app_strava (user_id, athlete_id, access_enc, refresh_enc, expires_at, last_sync) VALUES (?, ?, ?, ?, ?, NULL)')
    .bind(u.id, t.athlete && t.athlete.id ? Number(t.athlete.id) : null, await sealTok(env, t.access_token), await sealTok(env, t.refresh_token), Number(t.expires_at) || 0).run();
  return back('ok');
}
async function stravaToken(env, row) {
  if (row.expires_at > Math.floor(Date.now() / 1000) + 120) return await openTok(env, row.access_enc);
  const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: STRAVA_ID, client_secret: env.STRAVA_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: await openTok(env, row.refresh_enc) }).toString() });
  if (!r.ok) throw new HttpError(401, 'Connexion Strava expiree. Reconnecte Strava.');
  const t = await r.json();
  await env.DB.prepare('UPDATE app_strava SET access_enc = ?, refresh_enc = ?, expires_at = ? WHERE user_id = ?')
    .bind(await sealTok(env, t.access_token), await sealTok(env, t.refresh_token || await openTok(env, row.refresh_enc)), Number(t.expires_at) || 0, row.user_id).run();
  return t.access_token;
}

/* ---------- communauté ---------- */
const VIS = ['private', 'friends', 'public'];
const visCap = (u, v) => (u && u.age && u.age < 16 && v === 'public' ? 'friends' : v);
const PSEUDO_RE = /^[A-Za-z0-9_.-]{3,20}$/;
async function socialRow(env, uid) { return await env.DB.prepare('SELECT vis, pseudo, acct, hidef FROM app_social WHERE user_id = ?').bind(uid).first(); }
const isMinor = (age) => !!(age && age < 18);
const acctOf = (sr, age) => (isMinor(age) ? 'private' : (sr && sr.acct === 'private' ? 'private' : 'public'));
/* visibilité effective d'une séance (alias w = app_workouts, s = app_social) : un compte privé n'a jamais de séance « tout le monde » */
const EFF = "(CASE WHEN COALESCE(s.acct, 'public') = 'private' AND COALESCE(w.vis, s.vis) = 'public' THEN 'friends' ELSE COALESCE(w.vis, s.vis) END)";
const FOLLOWS = "EXISTS (SELECT 1 FROM app_friends f WHERE f.status = 'accepted' AND f.user_id = ?1 AND f.friend_id = w.user_id)";
async function followState(env, a, b) {
  if (a === b) return 'self';
  const r = await env.DB.prepare('SELECT status FROM app_friends WHERE user_id = ? AND friend_id = ?').bind(a, b).first();
  return r ? (r.status === 'accepted' ? 'following' : 'requested') : 'none';
}
async function communityMe(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const me = await socialRow(env, u.id);
  const { results } = await env.DB.prepare(
    `SELECT f.user_id AS a, f.friend_id AS b, f.status, sa.pseudo AS pa, sb.pseudo AS pb
     FROM app_friends f LEFT JOIN app_social sa ON sa.user_id = f.user_id LEFT JOIN app_social sb ON sb.user_id = f.friend_id
     WHERE f.user_id = ? OR f.friend_id = ? LIMIT 600`).bind(u.id, u.id).all();
  const followers = [], following = [], incoming = [], outgoing = [];
  for (const r of results) {
    const out = r.a === u.id, p = out ? r.pb : r.pa;
    if (!p) continue;
    if (r.status === 'accepted') (out ? following : followers).push(p); else (out ? outgoing : incoming).push(p);
  }
  return json({ answered: !!(me && me.vis), vis: me ? me.vis : null, pseudo: me ? me.pseudo : null, acct: acctOf(me, u.age), hidef: !!(me && me.hidef), minor: isMinor(u.age), maxPublic: !(u.age && u.age < 16), followers, following, incoming, outgoing, suggest: (u.prenom || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 14) });
}
async function communitySettings(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const cur = await socialRow(env, u.id);
  let vis = VIS.includes(b.vis) ? b.vis : (cur && cur.vis);
  if (!vis) throw new HttpError(400, 'Choix invalide.');
  vis = visCap(u, vis);
  let pseudo = cur ? cur.pseudo : null;
  if (b.pseudo !== undefined && b.pseudo !== null && String(b.pseudo).trim() !== '') {
    const p = String(b.pseudo).trim();
    if (!PSEUDO_RE.test(p)) throw new HttpError(400, 'Pseudo : 3 à 20 caractères (lettres, chiffres, . _ -).');
    const ex = await env.DB.prepare('SELECT user_id FROM app_social WHERE pseudo = ? COLLATE NOCASE AND user_id != ?').bind(p, u.id).first();
    if (ex) throw new HttpError(409, 'Ce pseudo est déjà pris.');
    pseudo = p;
  }
  if (vis !== 'private' && !pseudo) throw new HttpError(400, 'Choisis un pseudo pour partager.');
  const acct = isMinor(u.age) ? 'private' : (b.acct === 'private' ? 'private' : b.acct === 'public' ? 'public' : acctOf(cur, u.age));
  const hidef = b.hidef === undefined ? (cur && cur.hidef ? 1 : 0) : (b.hidef ? 1 : 0);
  await env.DB.prepare("INSERT INTO app_social (user_id, vis, pseudo, acct, hidef, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now')) ON CONFLICT(user_id) DO UPDATE SET vis = excluded.vis, pseudo = excluded.pseudo, acct = excluded.acct, hidef = excluded.hidef, updated_at = excluded.updated_at").bind(u.id, vis, pseudo, acct, hidef).run();
  if (acct === 'public') { /* rien à faire : les demandes en attente restent à accepter ou refuser */ }
  return json({ ok: true, vis, pseudo, acct, hidef: !!hidef });
}
function actSummary(kind, d) {
  const o = {};
  if (kind === 'run') { o.dist_m = d.dist_m; o.time_s = d.time_s; if (d.elev) o.elev = d.elev; if (d.hr) o.hr = d.hr; if (d.src === 'strava') o.src = 'strava'; }
  else if (kind === 'strength') {
    let sets = 0, vol = 0; const ex = Array.isArray(d.exercises) ? d.exercises : [];
    for (const e of ex) for (const st of (e.sets || [])) { sets++; vol += (Number(st.kg) || 0) * (Number(st.reps) || 0); }
    o.exercises = ex.length; o.sets = sets; o.vol = Math.round(vol);
  } else { o.sport = clean(d.sport, 30); if (d.km) o.km = d.km; if (d.kcal) o.kcal = d.kcal; }
  return o;
}
async function communityFeed(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const me = await socialRow(env, u.id);
  if (!me || !me.vis) return json({ need_setup: true, items: [] });
  const url = new URL(request.url), scope = ['friends', 'following'].includes(url.searchParams.get('scope')) ? 'following' : 'all';
  const before = parseInt(url.searchParams.get('before') || '0', 10) || 0;
  const vis = scope === 'following'
    ? `(w.user_id = ?1 OR (${EFF} IN ('friends','public') AND ${FOLLOWS}))`
    : `(w.user_id = ?1 OR ${EFF} = 'public' OR (${EFF} = 'friends' AND ${FOLLOWS}))`;
  const { results } = await env.DB.prepare(
    `SELECT w.id, w.user_id, w.kind, w.day, w.title, w.duration_min, w.srpe, w.data, COALESCE(w.vis, s.vis) AS evis, s.pseudo, uu.prenom, (SELECT id FROM app_photos WHERE user_id = w.user_id AND kind = 'avatar' ORDER BY id DESC LIMIT 1) AS av,
       (SELECT COUNT(*) FROM app_kudos k WHERE k.workout_id = w.id) AS kudos,
       (SELECT COUNT(*) FROM app_kudos k WHERE k.workout_id = w.id AND k.user_id = ?1) AS mine_k
     FROM app_workouts w JOIN app_social s ON s.user_id = w.user_id AND s.vis IS NOT NULL JOIN app_users uu ON uu.id = w.user_id
     WHERE w.day >= date('now', '-90 days') AND (?2 = 0 OR w.id < ?2) AND ${vis}
     ORDER BY w.day DESC, w.id DESC LIMIT 31`).bind(u.id, before).all();
  const more = results.length > 30;
  const page = results.slice(0, 30);
  let phs = [];
  if (page.length) phs = (await env.DB.prepare(`SELECT id, workout_id FROM app_photos WHERE kind = 'act' AND workout_id IN (${page.map(() => '?').join(',')}) ORDER BY id`).bind(...page.map((r) => r.id)).all()).results;
  const items = page.map((r) => {
    let d = {}; try { d = JSON.parse(r.data); } catch (e) { /* ignore */ }
    return { av: r.av || null, photos: phs.filter((p) => p.workout_id === r.id).map((p) => p.id), id: r.id, who: r.pseudo || r.prenom || '?', mine: r.user_id === u.id, vis: r.evis, kind: r.kind, day: r.day, title: r.title || '', min: r.duration_min, effort: r.srpe, d: actSummary(r.kind, d), kudos: r.kudos, liked: !!r.mine_k };
  });
  return json({ items, more, last: items.length ? items[items.length - 1].id : 0 });
}

/* ===== Profil communauté + photos ===== */
const SHOW_KEYS = ['prenom', 'city', 'sports', 'sexe', 'age', 'poids', 'taille', 'bio'];
const SHOW_DEFAULT = { prenom: false, city: false, sports: true, sexe: false, age: false, poids: false, taille: false, bio: true };
const PHOTO_MAX = 2.6 * 1024 * 1024;
const PHOTO_PER_ACT = 4;
function parseJ(t, d) { try { const v = JSON.parse(t); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } }
function imgKind(buf) {
  const b = new Uint8Array(buf.slice(0, 12));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}
async function profileData(env, uid) {
  const p = await env.DB.prepare('SELECT bio, city, sports, show FROM app_profile WHERE user_id = ?').bind(uid).first();
  const sh = Object.assign({}, SHOW_DEFAULT, p ? parseJ(p.show, {}) : {});
  const av = await env.DB.prepare("SELECT id FROM app_photos WHERE user_id = ? AND kind = 'avatar' ORDER BY id DESC LIMIT 1").bind(uid).first();
  return { bio: p ? p.bio || '' : '', city: p ? p.city || '' : '', sports: p ? parseJ(p.sports, []) : [], show: sh, avatar: av ? av.id : null };
}
async function pseudoList(env, sql, id) {
  return (await env.DB.prepare(sql).bind(id).all()).results.map((r) => r.p).filter(Boolean);
}
const FOLLOWERS_SQL = "SELECT s.pseudo AS p FROM app_friends f JOIN app_social s ON s.user_id = f.user_id WHERE f.friend_id = ? AND f.status = 'accepted' AND s.vis IS NOT NULL ORDER BY f.created_at DESC LIMIT 200";
const FOLLOWING_SQL = "SELECT s.pseudo AS p FROM app_friends f JOIN app_social s ON s.user_id = f.friend_id WHERE f.user_id = ? AND f.status = 'accepted' AND s.vis IS NOT NULL ORDER BY f.created_at DESC LIMIT 200";
async function counts(env, tid) {
  const a = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_friends WHERE friend_id = ? AND status = 'accepted'").bind(tid).first();
  const b = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_friends WHERE user_id = ? AND status = 'accepted'").bind(tid).first();
  return { followers: a ? a.n : 0, following: b ? b.n : 0 };
}
const visFor = (lvl) => lvl === 'self' ? "1=1" : lvl === 'follower' ? `${EFF} IN ('friends','public')` : `${EFF} = 'public'`;
async function profileStats(env, tid, lvl) {
  const r = await env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN w.kind = 'run' THEN json_extract(w.data, '$.dist_m') ELSE 0 END), 0) AS m FROM app_workouts w LEFT JOIN app_social s ON s.user_id = w.user_id WHERE w.user_id = ? AND w.day >= date('now', '-30 days') AND ${visFor(lvl)}`).bind(tid).first();
  return { n30: r ? r.n : 0, km30: Math.round((r ? r.m : 0) / 100) / 10 };
}
async function profileFeed(env, tid, lvl) {
  const { results } = await env.DB.prepare(`SELECT w.id, w.kind, w.day, w.title, w.duration_min, w.srpe, w.data, COALESCE(w.vis, s.vis) AS evis FROM app_workouts w LEFT JOIN app_social s ON s.user_id = w.user_id WHERE w.user_id = ? AND w.day >= date('now', '-90 days') AND ${visFor(lvl)} ORDER BY w.day DESC, w.id DESC LIMIT 12`).bind(tid).all();
  const ids = results.map((r) => r.id);
  let ph = [];
  if (ids.length) ph = (await env.DB.prepare(`SELECT id, workout_id FROM app_photos WHERE kind = 'act' AND workout_id IN (${ids.map(() => '?').join(',')}) ORDER BY id`).bind(...ids).all()).results;
  const gal = (await env.DB.prepare(`SELECT p.id FROM app_photos p JOIN app_workouts w ON w.id = p.workout_id LEFT JOIN app_social s ON s.user_id = w.user_id WHERE p.kind = 'act' AND p.user_id = ? AND ${visFor(lvl)} ORDER BY p.id DESC LIMIT 24`).bind(tid).all()).results.map((r) => r.id);
  const acts = results.map((r) => ({ id: r.id, kind: r.kind, day: r.day, title: r.title || '', min: r.duration_min, vis: r.evis, d: actSummary(r.kind, parseJ(r.data, {})), photos: ph.filter((p) => p.workout_id === r.id).map((p) => p.id) }));
  return { acts, gallery: gal };
}
async function communityProfile(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const me = await socialRow(env, u.id);
  const want = (new URL(request.url).searchParams.get('pseudo') || '').trim();
  let tid = u.id;
  if (want) {
    if (!me || !me.vis) throw new HttpError(403, 'Choisis d’abord ta confidentialité dans Communauté.');
    if (!PSEUDO_RE.test(want)) throw new HttpError(404, 'Profil introuvable.');
    const o = await env.DB.prepare('SELECT user_id FROM app_social WHERE pseudo = ? COLLATE NOCASE AND vis IS NOT NULL AND vis != \'private\'').bind(want).first();
    if (!o) throw new HttpError(404, 'Profil introuvable.');
    tid = o.user_id;
  }
  const state = await followState(env, u.id, tid), self = state === 'self';
  const ts = self ? me : await socialRow(env, tid);
  const tu = self ? u : await env.DB.prepare('SELECT id, prenom, age, sexe, poids, taille FROM app_users WHERE id = ?').bind(tid).first();
  if (!tu) throw new HttpError(404, 'Profil introuvable.');
  const pd = await profileData(env, tid), cn = await counts(env, tid);
  const acct = acctOf(ts, tu.age), minor = isMinor(tu.age);
  const base = { pseudo: ts ? ts.pseudo : null, state, acct, vis: ts ? ts.vis : null, uid: self ? undefined : tid };
  if (self) {
    return json(Object.assign(base, { self: true, minor, hidef: !!(ts && ts.hidef), counts: cn, edit: { prenom: tu.prenom || '', sexe: tu.sexe || '', age: tu.age || null, poids: tu.poids || null, taille: tu.taille || null, bio: pd.bio, city: pd.city, sports: pd.sports, show: pd.show, avatar: pd.avatar }, stats: await profileStats(env, tid, 'self') }, await profileFeed(env, tid, 'self')));
  }
  const follower = state === 'following';
  const sh = pd.show, o = Object.assign(base, { fields: {}, counts: { followers: cn.followers } });
  if (sh.bio && pd.bio) o.fields.bio = pd.bio;
  if (pd.avatar && (follower || !minor)) o.avatar = pd.avatar;
  if (acct === 'private' && !follower) { o.locked = true; return json(o); }
  if (sh.sports && pd.sports.length) o.fields.sports = pd.sports;
  if (sh.sexe && tu.sexe) o.fields.sexe = tu.sexe;
  if (sh.prenom && tu.prenom) o.fields.prenom = tu.prenom;
  if (follower || !minor) {
    if (sh.city && pd.city) o.fields.city = pd.city;
    if (sh.age && tu.age) o.fields.age = tu.age;
    if (sh.poids && tu.poids) o.fields.poids = tu.poids;
    if (sh.taille && tu.taille) o.fields.taille = tu.taille;
  }
  o.locked = false;
  o.followers = await pseudoList(env, FOLLOWERS_SQL, tid);
  if (!(ts && ts.hidef)) { o.counts.following = cn.following; o.following = await pseudoList(env, FOLLOWING_SQL, tid); } else o.followingHidden = true;
  o.stats = await profileStats(env, tid, follower ? 'follower' : 'public');
  return json(Object.assign(o, await profileFeed(env, tid, follower ? 'follower' : 'public')));
}
async function communitySearch(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const q = (new URL(request.url).searchParams.get('q') || '').trim().replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 20);
  if (q.length < 2) return json({ users: [] });
  const { results } = await env.DB.prepare("SELECT s.pseudo, s.acct FROM app_social s JOIN app_users uu ON uu.id = s.user_id WHERE s.pseudo LIKE ? ESCAPE '\\' COLLATE NOCASE AND s.vis IS NOT NULL AND s.vis != 'private' AND s.user_id != ? AND (uu.age IS NULL OR uu.age >= 18) ORDER BY s.pseudo LIMIT 10").bind(q.replace(/[%_\\]/g, '\\$&') + '%', u.id).all();
  return json({ users: results.map((r) => ({ pseudo: r.pseudo, priv: r.acct === 'private' })) });
}
async function communityProfileSave(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const minor = isMinor(u.age);
  const bio = String(b.bio == null ? '' : b.bio).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 160);
  const city = minor ? '' : clean(b.city, 40);
  const sports = [];
  for (const x of (Array.isArray(b.sports) ? b.sports : [])) { const k = String(x).toLowerCase(); if (/^[a-z0-9-]{2,24}$/.test(k) && !sports.includes(k) && sports.length < 3) sports.push(k); }
  const show = {};
  for (const k of SHOW_KEYS) show[k] = !!(b.show && b.show[k]);
  if (minor) show.city = false;
  const sexe = ['h', 'f', 'x'].includes(b.sexe) ? b.sexe : (u.sexe || null);
  const num = (v, lo, hi, old) => { if (v === null || v === '' || v === undefined) return old; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n * 10) / 10 : old; };
  const age = num(b.age, 10, 99, u.age), poids = num(b.poids, 20, 300, u.poids), taille = num(b.taille, 100, 250, u.taille);
  const prenom = clean(b.prenom, 30) || u.prenom;
  await env.DB.prepare("UPDATE app_users SET prenom = ?, sexe = ?, age = ?, poids = ?, taille = ?, updated_at = datetime('now') WHERE id = ?").bind(prenom, sexe, age, poids, taille, u.id).run();
  await env.DB.prepare("INSERT INTO app_profile (user_id, bio, city, sports, show, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now')) ON CONFLICT(user_id) DO UPDATE SET bio = excluded.bio, city = excluded.city, sports = excluded.sports, show = excluded.show, updated_at = excluded.updated_at").bind(u.id, bio, city, JSON.stringify(sports), JSON.stringify(show)).run();
  return json({ ok: true });
}
async function canSeePhoto(env, viewer, ph) {
  if (viewer.id === ph.user_id) return true;
  const me = await socialRow(env, viewer.id);
  if (!me || !me.vis) return false;
  const ts = await socialRow(env, ph.user_id);
  if (!ts || !ts.vis || ts.vis === 'private') return false;
  const follower = (await followState(env, viewer.id, ph.user_id)) === 'following';
  if (ph.kind === 'avatar') {
    const o = await env.DB.prepare('SELECT age FROM app_users WHERE id = ?').bind(ph.user_id).first();
    return follower || !isMinor(o && o.age);
  }
  const w = await env.DB.prepare('SELECT vis FROM app_workouts WHERE id = ?').bind(ph.workout_id).first();
  if (!w) return false;
  const o = await env.DB.prepare('SELECT age FROM app_users WHERE id = ?').bind(ph.user_id).first();
  let ev = w.vis || ts.vis;
  if (acctOf(ts, o && o.age) === 'private' && ev === 'public') ev = 'friends';
  if (ev === 'private') return false;
  return ev === 'public' ? true : follower;
}
async function appPhotoGet(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  if (!env.FILES) throw new HttpError(503, 'Stockage indisponible.');
  const id = parseInt(new URL(request.url).searchParams.get('id') || '0', 10) || 0;
  const ph = await env.DB.prepare('SELECT id, user_id, workout_id, kind, r2_key, mime FROM app_photos WHERE id = ?').bind(id).first();
  if (!ph || !(await canSeePhoto(env, u, ph))) throw new HttpError(404, 'Photo introuvable.');
  const obj = await env.FILES.get(ph.r2_key);
  if (!obj) throw new HttpError(404, 'Photo introuvable.');
  return new Response(obj.body, { headers: { 'content-type': ph.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
}
async function appPhotoUpload(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  if (!env.FILES) throw new HttpError(503, 'Stockage indisponible.');
  const url = new URL(request.url), wid = parseInt(url.searchParams.get('workout') || '0', 10) || 0, avatar = url.searchParams.get('avatar') === '1';
  const len = parseInt(request.headers.get('content-length') || '0', 10);
  if (!len || len > PHOTO_MAX) throw new HttpError(413, 'Photo trop lourde.');
  const buf = await request.arrayBuffer();
  if (buf.byteLength > PHOTO_MAX) throw new HttpError(413, 'Photo trop lourde.');
  const mime = imgKind(buf);
  if (!mime) throw new HttpError(400, 'Format non pris en charge (JPEG, PNG ou WebP).');
  const tot = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_photos WHERE user_id = ?').bind(u.id).first();
  if ((tot?.n || 0) >= 300) throw new HttpError(400, 'Limite de photos atteinte.');
  if (!avatar) {
    const w = await env.DB.prepare('SELECT id FROM app_workouts WHERE id = ? AND user_id = ?').bind(wid, u.id).first();
    if (!w) throw new HttpError(404, 'Séance introuvable.');
    const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_photos WHERE workout_id = ? AND kind = 'act'").bind(wid).first();
    if ((c?.n || 0) >= PHOTO_PER_ACT) throw new HttpError(400, 'Maximum ' + PHOTO_PER_ACT + ' photos par séance.');
  }
  const key = 'photos/' + u.id + '/' + hex(crypto.getRandomValues(new Uint8Array(12)));
  await env.FILES.put(key, buf, { httpMetadata: { contentType: mime } });
  if (avatar) {
    const old = (await env.DB.prepare("SELECT id, r2_key FROM app_photos WHERE user_id = ? AND kind = 'avatar'").bind(u.id).all()).results;
    for (const o of old) { try { await env.FILES.delete(o.r2_key); } catch (e) { /* ignore */ } }
    await env.DB.prepare("DELETE FROM app_photos WHERE user_id = ? AND kind = 'avatar'").bind(u.id).run();
  }
  const r = await env.DB.prepare('INSERT INTO app_photos (user_id, workout_id, kind, r2_key, mime, size) VALUES (?, ?, ?, ?, ?, ?)').bind(u.id, avatar ? null : wid, avatar ? 'avatar' : 'act', key, mime, buf.byteLength).run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function appPhotoDel(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const ph = await env.DB.prepare('SELECT id, r2_key FROM app_photos WHERE id = ? AND user_id = ?').bind(parseInt(b.id, 10) || 0, u.id).first();
  if (ph) { try { await env.FILES.delete(ph.r2_key); } catch (e) { /* ignore */ } await env.DB.prepare('DELETE FROM app_photos WHERE id = ?').bind(ph.id).run(); }
  return json({ ok: true });
}
async function communityReport(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request), kind = ['photo', 'profile', 'activity'].includes(b.kind) ? b.kind : null, id = parseInt(b.id, 10) || 0;
  if (!kind || !id) throw new HttpError(400, 'Signalement invalide.');
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_reports WHERE reporter_id = ? AND created_at >= datetime('now','-1 day')").bind(u.id).first();
  if ((n?.n || 0) >= 20) throw new HttpError(429, 'Trop de signalements aujourd’hui.');
  await env.DB.prepare('INSERT INTO app_reports (reporter_id, kind, target_id) VALUES (?, ?, ?)').bind(u.id, kind, id).run();
  return json({ ok: true });
}
async function adminReports(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  if (b.action === 'done') { await env.DB.prepare('UPDATE app_reports SET done = 1 WHERE id = ?').bind(parseInt(b.id, 10) || 0).run(); return json({ ok: true }); }
  if (b.action === 'del-photo') {
    const ph = await env.DB.prepare('SELECT id, r2_key FROM app_photos WHERE id = ?').bind(parseInt(b.photo, 10) || 0).first();
    if (ph) { try { await env.FILES.delete(ph.r2_key); } catch (e) { /* ignore */ } await env.DB.prepare('DELETE FROM app_photos WHERE id = ?').bind(ph.id).run(); }
    if (b.id) await env.DB.prepare('UPDATE app_reports SET done = 1 WHERE id = ?').bind(parseInt(b.id, 10) || 0).run();
    return json({ ok: true });
  }
  if (b.action === 'photo') {
    const ph = await env.DB.prepare('SELECT r2_key, mime FROM app_photos WHERE id = ?').bind(parseInt(b.photo, 10) || 0).first();
    const obj = ph ? await env.FILES.get(ph.r2_key) : null;
    if (!obj) throw new HttpError(404, 'Photo introuvable.');
    return new Response(obj.body, { headers: { 'content-type': ph.mime, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  }
  const { results } = await env.DB.prepare(`SELECT r.id, r.kind, r.target_id, r.created_at, rs.pseudo AS reporter,
      (SELECT pseudo FROM app_social WHERE user_id = CASE r.kind WHEN 'photo' THEN (SELECT user_id FROM app_photos WHERE id = r.target_id) WHEN 'activity' THEN (SELECT user_id FROM app_workouts WHERE id = r.target_id) ELSE r.target_id END) AS target
     FROM app_reports r LEFT JOIN app_social rs ON rs.user_id = r.reporter_id WHERE r.done = 0 ORDER BY r.id DESC LIMIT 100`).all();
  return json({ reports: results });
}
async function communityFriend(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const me = await socialRow(env, u.id);
  if (!me || !me.pseudo) throw new HttpError(400, 'Choisis d’abord ton pseudo.');
  const b = await readBody(request), action = String(b.action || ''), p = String(b.pseudo || '').trim();
  if (!PSEUDO_RE.test(p)) throw new HttpError(400, 'Pseudo invalide.');
  const other = await env.DB.prepare('SELECT s.user_id, s.vis, s.acct, uu.age FROM app_social s JOIN app_users uu ON uu.id = s.user_id WHERE s.pseudo = ? COLLATE NOCASE').bind(p).first();
  if (!other || other.user_id === u.id || (!other.vis)) throw new HttpError(404, 'Pseudo introuvable.');
  const o = other.user_id;
  if (action === 'follow' || action === 'add') {
    if (other.vis === 'private') throw new HttpError(404, 'Pseudo introuvable.');
    const rel = await env.DB.prepare('SELECT status FROM app_friends WHERE user_id = ? AND friend_id = ?').bind(u.id, o).first();
    if (rel) return json({ ok: true, state: rel.status === 'accepted' ? 'following' : 'requested' });
    const cnt = await env.DB.prepare("SELECT SUM(status = 'pending') AS pe, COUNT(*) AS n FROM app_friends WHERE user_id = ?").bind(u.id).first();
    if ((cnt?.pe || 0) >= 30) throw new HttpError(429, 'Trop de demandes en attente.');
    if ((cnt?.n || 0) >= 500) throw new HttpError(429, 'Tu suis déjà beaucoup de monde.');
    const st = acctOf(other, other.age) === 'private' ? 'pending' : 'accepted';
    await env.DB.prepare('INSERT INTO app_friends (user_id, friend_id, status) VALUES (?, ?, ?)').bind(u.id, o, st).run();
    return json({ ok: true, state: st === 'accepted' ? 'following' : 'requested' });
  }
  if (action === 'unfollow' || action === 'cancel') await env.DB.prepare('DELETE FROM app_friends WHERE user_id = ? AND friend_id = ?').bind(u.id, o).run();
  else if (action === 'accept') {
    const r = await env.DB.prepare("UPDATE app_friends SET status = 'accepted' WHERE user_id = ? AND friend_id = ? AND status = 'pending'").bind(o, u.id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Demande introuvable.');
  } else if (action === 'decline') await env.DB.prepare("DELETE FROM app_friends WHERE user_id = ? AND friend_id = ? AND status = 'pending'").bind(o, u.id).run();
  else if (action === 'remove') await env.DB.prepare('DELETE FROM app_friends WHERE user_id = ? AND friend_id = ?').bind(o, u.id).run();
  else throw new HttpError(400, 'Action invalide.');
  return json({ ok: true });
}
async function communityKudos(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request), id = parseInt(b.id, 10) || 0;
  const w = await env.DB.prepare(`SELECT w.user_id, ${EFF} AS evis FROM app_workouts w JOIN app_social s ON s.user_id = w.user_id WHERE w.id = ?`).bind(id).first();
  if (!w || w.user_id === u.id) throw new HttpError(404, 'Séance introuvable.');
  let ok = w.evis === 'public';
  if (!ok && w.evis === 'friends') ok = !!(await env.DB.prepare("SELECT 1 AS x FROM app_friends WHERE status = 'accepted' AND user_id = ? AND friend_id = ?").bind(u.id, w.user_id).first());
  if (!ok) throw new HttpError(404, 'Séance introuvable.');
  const ex = await env.DB.prepare('SELECT 1 AS x FROM app_kudos WHERE workout_id = ? AND user_id = ?').bind(id, u.id).first();
  if (ex) await env.DB.prepare('DELETE FROM app_kudos WHERE workout_id = ? AND user_id = ?').bind(id, u.id).run();
  else await env.DB.prepare('INSERT INTO app_kudos (workout_id, user_id) VALUES (?, ?)').bind(id, u.id).run();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_kudos WHERE workout_id = ?').bind(id).first();
  return json({ ok: true, liked: !ex, kudos: c.n });
}
async function communityVis(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request), id = parseInt(b.id, 10) || 0;
  const v = b.vis === 'default' ? null : (VIS.includes(b.vis) ? visCap(u, b.vis) : undefined);
  if (v === undefined) throw new HttpError(400, 'Choix invalide.');
  await env.DB.prepare('UPDATE app_workouts SET vis = ? WHERE id = ? AND user_id = ?').bind(v, id, u.id).run();
  return json({ ok: true });
}

async function stravaSync(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  if (!stravaReady(env)) throw new HttpError(503, 'Strava n’est pas encore active.');
  const row = await env.DB.prepare('SELECT * FROM app_strava WHERE user_id = ?').bind(u.id).first();
  if (!row) throw new HttpError(400, 'Strava n’est pas connecte.');
  const b = await readBody(request).catch(() => ({}));
  if (b && b.auto && row.last_sync && Date.now() / 1000 - Number(row.last_sync) < 600) return json({ ok: true, added: 0, skipped: true });
  return json(await stravaSyncUser(env, u, row));
}
async function stravaSyncUser(env, u, row) {
  const tok = await stravaToken(env, row);
  const since = row.last_sync ? Number(row.last_sync) - 86400 : Math.floor(Date.now() / 1000) - 90 * 86400;
  const r = await fetch('https://www.strava.com/api/v3/athlete/activities?per_page=60&after=' + since, { headers: { authorization: 'Bearer ' + tok } });
  if (r.status === 401) throw new HttpError(401, 'Connexion Strava expiree. Reconnecte Strava.');
  if (r.status === 429) throw new HttpError(429, 'Strava limite les demandes. Reessaie dans quelques minutes.');
  if (!r.ok) throw new HttpError(502, 'Strava ne repond pas. Reessaie plus tard.');
  const acts = await r.json();
  let added = 0, details = 0;
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_workouts WHERE user_id = ?').bind(u.id).first();
  let count = n?.n || 0;
  for (const a of (Array.isArray(acts) ? acts : [])) {
    const sport = a.sport_type || a.type;
    if (!['Run', 'TrailRun', 'VirtualRun'].includes(sport)) continue;
    const dist = Number(a.distance), time = Number(a.moving_time);
    if (!(dist >= 100 && dist <= 250000 && time >= 30 && time <= 864000)) continue;
    const ext = 'strava:' + Number(a.id);
    const dup = await env.DB.prepare('SELECT id, data FROM app_workouts WHERE user_id = ? AND data LIKE ?').bind(u.id, '%"ext":"' + ext + '"%').first();
    const gain = Number(a.total_elevation_gain);
    if (dup) {
      if (gain >= 0 && gain <= 10000 && !String(dup.data).includes('"elev"')) {
        try { const dd = JSON.parse(dup.data); dd.elev = Math.round(gain); await env.DB.prepare('UPDATE app_workouts SET data = ? WHERE id = ?').bind(JSON.stringify(dd), dup.id).run(); } catch (e) {}
      }
      continue;
    }
    if (count >= 2000) continue;
    const day = /^\d{4}-\d{2}-\d{2}/.test(String(a.start_date_local)) ? String(a.start_date_local).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const data = { dist_m: Math.round(dist), time_s: Math.round(time), type: a.workout_type === 1 ? 'race' : 'easy', hr: a.average_heartrate ? Math.max(40, Math.min(230, Math.round(Number(a.average_heartrate)))) : null, src: 'strava', ext, est: true };
    if (gain >= 0 && gain <= 10000) data.elev = Math.round(gain);
    await env.DB.prepare('INSERT INTO app_workouts (user_id, kind, day, title, duration_min, srpe, data) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(u.id, 'run', day, clean(a.name, 60) || null, Math.max(1, Math.round(time / 60)), 5, JSON.stringify(data)).run();
    added++; count++;
    if (details < 12) { details++; await stravaBestEfforts(env, u.id, tok, Number(a.id), day); }
  }
  await env.DB.prepare('UPDATE app_strava SET last_sync = ? WHERE user_id = ?').bind(Math.floor(Date.now() / 1000), u.id).run();
  return { ok: true, added };
}
async function stravaSyncAll(env) {
  if (!stravaReady(env)) return;
  const { results } = await env.DB.prepare("SELECT s.* FROM app_strava s WHERE s.last_sync IS NULL OR s.last_sync < ? ORDER BY s.last_sync LIMIT 25").bind(Math.floor(Date.now() / 1000) - 1800).all();
  for (const row of results) { try { await stravaSyncUser(env, { id: row.user_id }, row); } catch (e) { await env.DB.prepare('UPDATE app_strava SET last_sync = ? WHERE user_id = ?').bind(Math.floor(Date.now() / 1000), row.user_id).run().catch(() => {}); } }
}
async function stravaDisconnect(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const row = await env.DB.prepare('SELECT * FROM app_strava WHERE user_id = ?').bind(u.id).first();
  if (row && stravaReady(env)) {
    try { await fetch('https://www.strava.com/oauth/deauthorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ access_token: await stravaToken(env, row) }).toString() }); } catch (e) { /* on supprime quand meme */ }
  }
  await env.DB.prepare('DELETE FROM app_strava WHERE user_id = ?').bind(u.id).run();
  return json({ ok: true });
}

async function appLogout(request, env) {
  const raw = getCookie(request, APP_COOKIE);
  if (raw && /^[0-9a-f]{64}$/.test(raw)) await env.DB.prepare('DELETE FROM app_sessions WHERE token_hash = ?').bind(await sha256hex(raw)).run();
  return json({ ok: true }, 200, { 'set-cookie': appCookie('', 0) });
}
async function appProfile(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const prenom = clean(b.prenom, 40);
  const age = parseInt(b.age, 10), poids = parseFloat(String(b.poids).replace(',', '.')), taille = parseFloat(String(b.taille).replace(',', '.'));
  if (!prenom) throw new HttpError(400, 'Indique ton prenom.');
  if (!(age >= 14 && age <= 100)) throw new HttpError(400, 'L’application est reservee aux personnes de 14 ans et plus.');
  if (age < 18 && !b.parent_ok) throw new HttpError(400, 'Avant 18 ans, l’accord d’un parent est necessaire.');
  if (!(poids >= 30 && poids <= 300)) throw new HttpError(400, 'Poids invalide.');
  if (!(taille >= 120 && taille <= 230)) throw new HttpError(400, 'Taille invalide.');
  const pick = (v, list) => (list.includes(v) ? v : '');
  await env.DB.prepare(`UPDATE app_users SET prenom = ?, age = ?, sexe = ?, poids = ?, taille = ?, objectif = ?, niveau = ?, lang = ?, parent_ok = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(prenom, age, pick(b.sexe, ['h', 'f', 'x']), poids, taille, [...new Set(String(b.objectif || '').split(',').map((x) => x.trim()).filter((x) => ['force', 'muscle', 'perte', 'course', 'forme'].includes(x)))].slice(0, 3).join(','), pick(b.niveau, ['debutant', 'intermediaire', 'avance']), pick(b.lang, ['fr', 'en', 'es']) || 'fr', age < 18 ? 1 : 0, u.id).run();
  const n = await env.DB.prepare('SELECT id, prenom, age, sexe, poids, taille, objectif, niveau, lang, parent_ok, share, prefs FROM app_users WHERE id = ?').bind(u.id).first();
  return json({ ok: true, user: publicApp(n) });
}
async function appRecords(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const { results } = await env.DB.prepare('SELECT id, kind, label, v1, v2, day FROM app_records WHERE user_id = ? ORDER BY day DESC, id DESC LIMIT 300').bind(u.id).all();
  return json({ records: results });
}
async function appRecordAdd(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const kind = b.kind === 'run' ? 'run' : (b.kind === 'lift' ? 'lift' : '');
  const label = clean(b.label, 40), v1 = Number(b.v1), v2 = Number(b.v2);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day)) ? b.day : new Date().toISOString().slice(0, 10);
  if (!kind || !label) throw new HttpError(400, 'Donnees invalides.');
  if (kind === 'lift' && !(v1 > 0 && v1 <= 1000 && v2 >= 1 && v2 <= 30 && Number.isInteger(v2))) throw new HttpError(400, 'Charge ou repetitions invalides.');
  if (kind === 'run' && !(v1 >= 50 && v1 <= 250000 && v2 >= 3 && v2 <= 864000)) throw new HttpError(400, 'Distance ou temps invalides.');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_records WHERE user_id = ?').bind(u.id).first();
  if ((n?.n || 0) >= 300) throw new HttpError(400, 'Limite de 300 records atteinte.');
  const r = await env.DB.prepare('INSERT INTO app_records (user_id, kind, label, v1, v2, day) VALUES (?, ?, ?, ?, ?, ?)').bind(u.id, kind, label, v1, v2, day).run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function appRecordDel(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  await env.DB.prepare('DELETE FROM app_records WHERE id = ? AND user_id = ?').bind(parseInt(b.id, 10) || 0, u.id).run();
  return json({ ok: true });
}
async function appWorkouts(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const { results } = await env.DB.prepare('SELECT id, kind, day, title, duration_min, srpe, data FROM app_workouts WHERE user_id = ? ORDER BY day DESC, id DESC LIMIT 400').bind(u.id).all();
  const ph = (await env.DB.prepare("SELECT id, workout_id FROM app_photos WHERE user_id = ? AND kind = 'act' ORDER BY id").bind(u.id).all()).results;
  const out = results.map((r) => { let d = {}; try { d = JSON.parse(r.data); } catch (e) { /* ignore */ } return { id: r.id, kind: r.kind, day: r.day, title: r.title, duration_min: r.duration_min, srpe: r.srpe, data: d, photos: ph.filter((p) => p.workout_id === r.id).map((p) => p.id) }; });
  return json({ workouts: out });
}
async function appWorkoutAdd(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const kind = ['strength', 'run', 'other'].includes(b.kind) ? b.kind : '';
  if (!kind) throw new HttpError(400, 'Type de seance invalide.');
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day)) ? b.day : new Date().toISOString().slice(0, 10);
  const dur = Math.round(Number(b.duration_min)); const srpe = Number(b.srpe);
  if (!(dur >= 1 && dur <= 600)) throw new HttpError(400, 'Duree invalide.');
  if (!(srpe >= 1 && srpe <= 10)) throw new HttpError(400, 'Effort invalide.');
  let d = b.data && typeof b.data === 'object' ? b.data : {};
  if (kind === 'strength') {
    const ex = Array.isArray(d.exercises) ? d.exercises.slice(0, 20) : [];
    if (!ex.length) throw new HttpError(400, 'Ajoute au moins un exercice.');
    d.exercises = ex.map((e) => ({ name: clean(e.name, 40), sets: (Array.isArray(e.sets) ? e.sets : []).slice(0, 20).map((x) => ({ kg: Math.max(0, Math.min(1000, Number(x.kg) || 0)), reps: Math.max(0, Math.min(100, parseInt(x.reps, 10) || 0)), rpe: x.rpe ? Math.max(1, Math.min(10, Number(x.rpe))) : null })).filter((x) => x.reps > 0) })).filter((e) => e.name && e.sets.length);
    if (!d.exercises.length) throw new HttpError(400, 'Ajoute au moins une serie.');
  } else if (kind === 'run') {
    const dist = Number(d.dist_m), time = Number(d.time_s);
    if (!(dist >= 100 && dist <= 250000 && time >= 30 && time <= 864000)) throw new HttpError(400, 'Distance ou temps invalides.');
    d.dist_m = dist; d.time_s = time; d.type = ['easy', 'long', 'tempo', 'interval', 'race'].includes(d.type) ? d.type : 'easy';
    d.hr = d.hr ? Math.max(40, Math.min(230, Math.round(Number(d.hr)))) : null;
    const el = Number(d.elev);
    if (d.elev !== null && d.elev !== undefined && d.elev !== '' && el >= 0 && el <= 10000) d.elev = Math.round(el); else delete d.elev;
  } else if (kind === 'other') {
    const km = Number(d.km), el = Number(d.elev), o = { sport: clean(d.sport, 30), kcal: Math.max(0, Math.min(10000, Math.round(Number(d.kcal) || 0))), met: Math.max(0, Math.min(25, Number(d.met) || 0)) };
    if (d.km !== null && d.km !== undefined && d.km !== '' && km > 0 && km <= 1000) o.km = Math.round(km * 100) / 100;
    if (d.elev !== null && d.elev !== undefined && d.elev !== '' && el > 0 && el <= 10000) o.elev = Math.round(el);
    d = o;
  }
  const payload = JSON.stringify(d);
  if (payload.length > 20000) throw new HttpError(400, 'Seance trop volumineuse.');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_workouts WHERE user_id = ?').bind(u.id).first();
  if ((n?.n || 0) >= 2000) throw new HttpError(400, 'Limite atteinte.');
  const r = await env.DB.prepare('INSERT INTO app_workouts (user_id, kind, day, title, duration_min, srpe, data) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(u.id, kind, day, clean(b.title, 60) || null, dur, srpe, payload).run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function appWorkoutDel(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi avec ton code.');
  const b = await readBody(request);
  const wid = parseInt(b.id, 10) || 0;
  const wph = (await env.DB.prepare('SELECT p.id, p.r2_key FROM app_photos p JOIN app_workouts w ON w.id = p.workout_id WHERE p.workout_id = ? AND w.user_id = ?').bind(wid, u.id).all()).results;
  for (const p of wph) { try { await env.FILES.delete(p.r2_key); } catch (e) { /* ignore */ } }
  if (wph.length) await env.DB.prepare('DELETE FROM app_photos WHERE workout_id = ? AND user_id = ?').bind(wid, u.id).run();
  await env.DB.prepare('DELETE FROM app_workouts WHERE id = ? AND user_id = ?').bind(wid, u.id).run();
  return json({ ok: true });
}
async function adminAppCodes(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT c.code, c.note, c.created_at, c.used_at, c.revoked, c.months, c.expires_at, c.email, c.order_id, u.prenom, u.age FROM app_codes c LEFT JOIN app_users u ON u.id = c.user_id ORDER BY c.rowid DESC LIMIT 500`).all();
  return json({ codes: results });
}
async function adminAppCodeNew(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  for (let i = 0; i < 6; i++) {
    const c = genAppCode();
    const months = [1, 6, 12].includes(Number(b.months)) ? Number(b.months) : null;
    const until = /^\d{4}-\d{2}-\d{2}$/.test(String(b.until || '')) ? b.until + ' 23:59:59' : null;
    const mail = clean(b.email, 150).toLowerCase();
    if (mail && !validEmail(mail)) throw new HttpError(400, 'Adresse e-mail invalide.');
    const oid = parseInt(b.order_id, 10) || null;
    try { await env.DB.prepare('INSERT INTO app_codes (code, note, months, expires_at, email, order_id) VALUES (?, ?, ?, ?, ?, ?)').bind(c, clean(b.note, 100) || null, until ? null : months, until, mail || null, oid).run(); return json({ ok: true, code: c }); }
    catch (e) { /* collision improbable */ }
  }
  throw new Error('code non genere');
}
async function adminAppCodeRevoke(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const code = normAppCode(b.code);
  if (!code) throw new HttpError(400, 'Code invalide.');
  await env.DB.prepare('UPDATE app_codes SET revoked = ? WHERE code = ?').bind(b.revoked ? 1 : 0, code).run();
  if (b.revoked) await env.DB.prepare('DELETE FROM app_sessions WHERE user_id IN (SELECT user_id FROM app_codes WHERE code = ?)').bind(code).run();
  return json({ ok: true });
}

/* ---------- programmes dans l'application (suivi) ---------- */
const PLAN_WEEKS = 9, PLAN_DAYS = 63;
/* ---------- essai gratuit de l'application : 3 jours contre prenom + e-mail ---------- */
const TRIAL_DAYS = 3;
const TRIAL_MAIL = {
  fr: (p, link, code) => ['Ton essai gratuit de 3 jours : application Hybride Coaching', 'Salut ' + p + ',\n\nMerci ! Ton accès gratuit de 3 jours à l’application Hybride Coaching est prêt.\n\nOuvre-la ici : ' + link + '\nTon code : ' + code + '\n\nTu peux suivre tes séances, ta nutrition (photo de ton repas, calories, macros), ton poids et tes outils. Sur iPhone, ouvre le lien dans Safari puis « Sur l’écran d’accueil » ; sur Android, « Installer l’application ».\n\nL’essai ne comprend pas les programmes d’entraînement. Si tu veux continuer après les 3 jours, je te préviens avant la fin.\n\nVictor\nHybride Coaching'],
  en: (p, link, code) => ['Your free 3-day trial: Hybride Coaching app', 'Hi ' + p + ',\n\nThanks! Your free 3-day access to the Hybride Coaching app is ready.\n\nOpen it here: ' + link + '\nYour code: ' + code + '\n\nYou can track your workouts, your nutrition (meal photo, calories, macros), your weight and your tools. On iPhone, open the link in Safari then “Add to Home Screen”; on Android, “Install app”.\n\nThe trial does not include the training programs. If you want to keep going after the 3 days, I will let you know before it ends.\n\nVictor\nHybride Coaching'],
  es: (p, link, code) => ['Tu prueba gratuita de 3 días: app Hybride Coaching', 'Hola ' + p + ',\n\n¡Gracias! Tu acceso gratuito de 3 días a la app Hybride Coaching está listo.\n\nÁbrela aquí: ' + link + '\nTu código: ' + code + '\n\nPuedes seguir tus sesiones, tu nutrición (foto de tu comida, calorías, macros), tu peso y tus herramientas. En iPhone, abre el enlace en Safari y «Añadir a pantalla de inicio»; en Android, «Instalar aplicación».\n\nLa prueba no incluye los programas de entrenamiento. Si quieres seguir después de los 3 días, te aviso antes de que termine.\n\nVictor\nHybride Coaching'],
};
async function appTrial(request, env) {
  const b = await readBody(request);
  if (clean(b.website, 50)) return json({ ok: true });
  const ip = request.headers.get('cf-connecting-ip') || 'ip';
  if (await tooManyFails(env, 'trial:' + ip, 6)) throw new HttpError(429, 'Trop d’essais. Réessaie dans 15 minutes.');
  await addFail(env, 'trial:' + ip);
  const prenom = clean(b.prenom, 40), mail = clean(b.email, 150).toLowerCase();
  if (prenom.length < 2) throw new HttpError(400, 'Indique ton prénom.');
  if (!validEmail(mail)) throw new HttpError(400, 'Adresse e-mail invalide.');
  if (!b.consent) throw new HttpError(400, 'Coche la case pour recevoir ton essai.');
  const lang = ['fr', 'en', 'es'].includes(b.lang) ? b.lang : 'fr';
  const dup = await env.DB.prepare('SELECT id FROM leads WHERE email = ?').bind(mail).first();
  const dup2 = await env.DB.prepare('SELECT code FROM app_codes WHERE lower(email) = ? LIMIT 1').bind(mail).first();
  if (dup || dup2) throw new HttpError(409, 'Cet e-mail a déjà reçu un accès à l’application.');
  let code = null;
  for (let i = 0; i < 6 && !code; i++) {
    const c = genAppCode();
    try { await env.DB.prepare(`INSERT INTO app_codes (code, note, expires_at, email, warn7) VALUES (?, ?, datetime('now', '+${TRIAL_DAYS} days'), ?, 1)`).bind(c, ('Essai 3 jours · ' + prenom).slice(0, 100), mail).run(); code = c; }
    catch (e) { /* collision improbable */ }
  }
  if (!code) throw new Error('code non genere');
  await env.DB.prepare('INSERT INTO leads (email, prenom, source, consent, lang, app_code) VALUES (?, ?, ?, 1, ?, ?)').bind(mail, prenom, clean(b.source, 40) || 'site', lang, code).run();
  const link = SITE + '/app/?code=' + code;
  const m = TRIAL_MAIL[lang](prenom, link, code);
  const r = await sendMail(env, mail, m[0], m[1]);
  return json({ ok: true, code, link, mailed: !!r.sent });
}
async function adminLeads(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT l.id, l.email, l.prenom, l.source, l.lang, l.created_at, l.app_code, c.used_at, c.expires_at,
      (SELECT COUNT(*) FROM orders o WHERE lower(o.client_email) = l.email AND o.status = 'payee') AS n_paid
     FROM leads l LEFT JOIN app_codes c ON c.code = l.app_code ORDER BY l.id DESC LIMIT 1000`).all();
  return json({ leads: results });
}
async function adminLeadDel(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.id, 10) || 0;
  const l = await env.DB.prepare('SELECT app_code FROM leads WHERE id = ?').bind(id).first();
  if (l && l.app_code) await env.DB.prepare('UPDATE app_codes SET revoked = 1 WHERE code = ? AND user_id IS NULL').bind(l.app_code).run();
  await env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(id).run();
  return json({ ok: true });
}
async function ensurePlanCode(env, orderId, o) {
  if (!o || !isSuivi(o.produit) || !masterLift(o.produit)) return null;
  const ex = await env.DB.prepare('SELECT code FROM app_codes WHERE order_id = ? AND revoked = 0 LIMIT 1').bind(orderId).first();
  if (ex) return ex.code;
  const mail = (o.client_email || '').toLowerCase();
  const own = await env.DB.prepare('SELECT app_user_id FROM orders WHERE id = ?').bind(orderId).first().catch(() => null);
  for (let i = 0; i < 6; i++) {
    const c = genAppCode();
    try {
      if (own && own.app_user_id) await env.DB.prepare("INSERT INTO app_codes (code, note, months, expires_at, email, order_id, user_id, used_at) VALUES (?, ?, NULL, datetime('now', '+3 months'), ?, ?, ?, datetime('now'))").bind(c, ('Programme ' + o.ref + ' ' + (o.client_prenom || '')).slice(0, 100), mail && validEmail(mail) ? mail : null, orderId, own.app_user_id).run();
      else await env.DB.prepare('INSERT INTO app_codes (code, note, months, email, order_id) VALUES (?, ?, 3, ?, ?)').bind(c, ('Programme ' + o.ref + ' ' + (o.client_prenom || '')).slice(0, 100), mail && validEmail(mail) ? mail : null, orderId).run();
      return c;
    } catch (e) { /* collision improbable */ }
  }
  return null;
}
async function planInfo(env, u) {
  const c = await env.DB.prepare('SELECT c.order_id, o.produit, o.niveau, o.ref, o.client_prenom FROM app_codes c JOIN orders o ON o.id = c.order_id WHERE c.user_id = ? AND c.revoked = 0 AND c.order_id IS NOT NULL AND o.status = \'payee\' ORDER BY c.rowid DESC LIMIT 1').bind(u.id).first();
  if (!c) return null;
  const slug = masterLift(c.produit);
  if (!slug || !LEVEL_NAMES[c.niveau] || !levelOk(slug, c.niveau)) return null;
  return { orderId: c.order_id, slug, niveau: c.niveau, ref: c.ref, prenom: c.client_prenom, produit: c.produit };
}
async function planJson(env, slug, niveau, lang) {
  let res = ['en', 'es'].includes(lang) ? await env.ASSETS.fetch(new Request('https://sportifhybride.com/_m/' + slug + '-' + niveau + '-' + lang + '.json')) : null;
  if (!res || !res.ok) res = await env.ASSETS.fetch(new Request('https://sportifhybride.com/_m/' + slug + '-' + niveau + '.json'));
  if (!res.ok) throw new HttpError(404, 'Programme introuvable.');
  return await res.json();
}
function planState(row, now = Date.now()) {
  if (!row || !row.started_at) return { started: false, unlocked: 0, day: 0, ended: false };
  const t = Date.parse(String(row.started_at).replace(' ', 'T') + 'Z');
  const day = Math.max(0, Math.floor((now - t) / 86400000));
  const auto = Math.min(PLAN_WEEKS, 1 + Math.floor(day / 7));
  const unlocked = Math.min(PLAN_WEEKS, Math.max(auto, row.unlock_to || 0));
  return { started: true, unlocked, day, ended: day >= PLAN_DAYS + 7 };
}
const planRow = async (env, orderId) => await env.DB.prepare('SELECT order_id, started_at, notified_week, seen_week, unlock_to, end_sent FROM app_plan WHERE order_id = ?').bind(orderId).first();
async function planNeeds(request, env) {
  const u = await appUser(request, env);
  if (!u) throw new HttpError(401, 'Connecte-toi.');
  const pi = await planInfo(env, u);
  if (!pi) throw new HttpError(404, 'Aucun programme avec suivi sur ce compte.');
  return { u, pi };
}
async function planEvent(env, kind, orderId, text) {
  try { await env.DB.prepare('INSERT INTO app_events (kind, order_id, text) VALUES (?, ?, ?)').bind(kind, orderId, text.slice(0, 300)).run(); } catch (e) { /* ignore */ }
}
async function appPlan(request, env) {
  const u = await appUser(request, env);
  if (!u) return json({ plan: null });
  const pi = await planInfo(env, u);
  if (!pi) return json({ plan: null });
  const ql = new URL(request.url).searchParams.get('lang');
  const plan = await planJson(env, pi.slug, pi.niveau, ['fr', 'en', 'es'].includes(ql) ? ql : u.lang);
  const row = await planRow(env, pi.orderId);
  const st = planState(row);
  const { results: tests } = await env.DB.prepare('SELECT week, jump, cm, trials FROM app_plan_tests WHERE order_id = ?').bind(pi.orderId).all();
  const { results: logs } = await env.DB.prepare('SELECT week, k, v FROM app_plan_logs WHERE order_id = ?').bind(pi.orderId).all();
  const { results: advice } = await env.DB.prepare('SELECT id, strengths, weak, advice, focus, seen, created_at FROM app_advice WHERE order_id = ? ORDER BY id DESC LIMIT 30').bind(pi.orderId).all();
  const { results: vids } = await env.DB.prepare('SELECT id, name, size, duration, created_at FROM app_videos WHERE order_id = ? ORDER BY id').bind(pi.orderId).all();
  const weeks = plan.weeks.map((w) => (st.started && !st.ended && w.w <= st.unlocked) ? w : { w: w.w, kind: w.kind, label: w.label, locked: true });
  const out = {
    slug: pi.slug, name: plan.name, niveau: pi.niveau, rhythm: plan.rhythm || '', jumps: !!plan.jumps, total: PLAN_WEEKS,
    started: st.started, unlocked: st.unlocked, ended: st.ended, day: st.day, newWeek: st.started && !st.ended && st.unlocked > (row.seen_week || 0),
    weeks: st.ended ? [] : weeks, tests, logs, advice, unseenAdvice: advice.filter((a) => !a.seen).length,
    videos: vids, videoOk: !!plan.jumps, videoMax: 3
  };
  return json({ plan: out });
}
async function appPlanStart(request, env) {
  const { pi } = await planNeeds(request, env);
  const row = await planRow(env, pi.orderId);
  if (row && row.started_at) return json({ ok: true, already: true });
  const u = await appUser(request, env);
  await env.DB.prepare("INSERT OR REPLACE INTO app_plan (order_id, user_id, started_at, notified_week, seen_week) VALUES (?, ?, datetime('now'), 1, 0)").bind(pi.orderId, u.id).run();
  await planEvent(env, 'start', pi.orderId, (pi.prenom || u.prenom || 'Un client') + ' a démarré son programme (' + pi.produit + ', ' + LEVEL_NAMES[pi.niveau] + ', commande ' + pi.ref + ').');
  if (env.ADMIN_EMAIL) { try { await sendMail(env, env.ADMIN_EMAIL, 'Programme démarré · ' + (pi.prenom || ''), (pi.prenom || 'Un client') + ' vient de démarrer son programme : ' + pi.produit + ' (' + LEVEL_NAMES[pi.niveau] + '), commande ' + pi.ref + '.\nSemaine 1 ouverte. Les semaines suivantes s’ouvrent automatiquement tous les 7 jours.'); } catch (e) { /* ignore */ } }
  return json({ ok: true });
}
async function appPlanSeenWeek(request, env) {
  const { pi } = await planNeeds(request, env);
  const row = await planRow(env, pi.orderId); const st = planState(row);
  if (row) await env.DB.prepare('UPDATE app_plan SET seen_week = ? WHERE order_id = ?').bind(st.unlocked, pi.orderId).run();
  return json({ ok: true });
}
async function appPlanTests(request, env) {
  const { pi } = await planNeeds(request, env);
  const b = await readBody(request);
  const row = await planRow(env, pi.orderId); const st = planState(row);
  const week = parseInt(b.week, 10), cm = Number(b.cm), jump = clean(b.jump, 40);
  if (![1, 9].includes(week) || !jump || !(cm >= 3 && cm <= 160)) throw new HttpError(400, 'Résultat invalide.');
  if (!st.started || st.ended || week > st.unlocked) throw new HttpError(403, 'Cette semaine n’est pas encore ouverte.');
  const trials = JSON.stringify((Array.isArray(b.trials) ? b.trials : []).slice(0, 2).map((x) => Math.round(Number(x) * 10) / 10).filter((x) => x > 0 && x < 200));
  await env.DB.prepare('INSERT OR REPLACE INTO app_plan_tests (order_id, week, jump, cm, trials) VALUES (?, ?, ?, ?, ?)').bind(pi.orderId, week, jump, Math.round(cm * 10) / 10, trials).run();
  return json({ ok: true });
}
async function appPlanLog(request, env) {
  const { pi } = await planNeeds(request, env);
  const b = await readBody(request);
  const row = await planRow(env, pi.orderId); const st = planState(row);
  const week = parseInt(b.week, 10), k = String(b.k || ''), v = clean(b.v, 60);
  if (!(week >= 1 && week <= PLAN_WEEKS) || !/^s\d{1,2}r\d{1,2}(\.\d{1,2})?$/.test(k)) throw new HttpError(400, 'Saisie invalide.');
  if (!st.started || st.ended || week > st.unlocked) throw new HttpError(403, 'Cette semaine n’est pas encore ouverte.');
  if (!v) await env.DB.prepare('DELETE FROM app_plan_logs WHERE order_id = ? AND week = ? AND k = ?').bind(pi.orderId, week, k).run();
  else await env.DB.prepare('INSERT OR REPLACE INTO app_plan_logs (order_id, week, k, v) VALUES (?, ?, ?, ?)').bind(pi.orderId, week, k, v).run();
  return json({ ok: true });
}
const VIDEO_MAX_BYTES = 90 * 1024 * 1024;
async function appPlanVideo(request, env) {
  const { pi } = await planNeeds(request, env);
  if (!/^detente-/.test(pi.slug)) throw new HttpError(400, 'Les vidéos concernent les programmes Détente avec suivi.');
  if (!env.FILES) throw new HttpError(503, 'Stockage indisponible.');
  const mime = String(request.headers.get('content-type') || '').split(';')[0];
  if (!/^video\/(mp4|quicktime|webm|x-m4v|3gpp)$/.test(mime)) throw new HttpError(400, 'Format de vidéo non pris en charge.');
  const len = parseInt(request.headers.get('content-length') || '0', 10);
  if (!len || len > VIDEO_MAX_BYTES) throw new HttpError(413, 'Vidéo trop lourde (90 Mo maximum). Filme 30 secondes maximum.');
  const dur = Number(request.headers.get('x-duration') || 0);
  if (dur > 31) throw new HttpError(400, 'Vidéo trop longue : 30 secondes maximum.');
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM app_videos WHERE order_id = ?').bind(pi.orderId).first();
  if (cnt.n >= 3) throw new HttpError(400, 'Tu as déjà envoyé 3 vidéos. Supprime-en une pour en ajouter une autre.');
  const key = 'videos/' + pi.orderId + '/' + hex(crypto.getRandomValues(new Uint8Array(8)));
  await env.FILES.put(key, request.body, { httpMetadata: { contentType: mime } });
  const head = await env.FILES.head(key);
  const name = clean(decodeURIComponent(request.headers.get('x-name') || 'video'), 80);
  await env.DB.prepare('INSERT INTO app_videos (order_id, r2_key, size, mime, name, duration) VALUES (?, ?, ?, ?, ?, ?)').bind(pi.orderId, key, head ? head.size : len, mime, name, dur || null).run();
  await planEvent(env, 'video', pi.orderId, (pi.prenom || 'Un client') + ' a envoyé une vidéo de saut (' + pi.ref + ').');
  return json({ ok: true });
}
async function appPlanVideoDel(request, env) {
  const { pi } = await planNeeds(request, env);
  const b = await readBody(request);
  const v = await env.DB.prepare('SELECT id, r2_key FROM app_videos WHERE id = ? AND order_id = ?').bind(parseInt(b.id, 10), pi.orderId).first();
  if (!v) throw new HttpError(404, 'Vidéo introuvable.');
  try { await env.FILES.delete(v.r2_key); } catch (e) { /* ignore */ }
  await env.DB.prepare('DELETE FROM app_videos WHERE id = ?').bind(v.id).run();
  return json({ ok: true });
}
async function appAdviceSeen(request, env) {
  const { pi } = await planNeeds(request, env);
  await env.DB.prepare('UPDATE app_advice SET seen = 1 WHERE order_id = ?').bind(pi.orderId).run();
  return json({ ok: true });
}
/* admin */
async function adminPlans(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const { results } = await env.DB.prepare(
    `SELECT p.order_id, p.started_at, p.unlock_to, o.ref, o.produit, o.niveau, o.notes, o.client_prenom, o.client_email, o.client_tel,
      (SELECT COUNT(*) FROM app_videos v WHERE v.order_id = p.order_id) AS videos,
      (SELECT COUNT(*) FROM app_advice a WHERE a.order_id = p.order_id) AS advices
     FROM app_plan p JOIN orders o ON o.id = p.order_id ORDER BY p.started_at DESC LIMIT 300`).all();
  const { results: waiting } = await env.DB.prepare(
    `SELECT c.order_id, c.code, c.used_at, o.ref, o.produit, o.niveau, o.client_prenom FROM app_codes c JOIN orders o ON o.id = c.order_id
     WHERE c.order_id IS NOT NULL AND c.revoked = 0 AND c.order_id NOT IN (SELECT order_id FROM app_plan) ORDER BY c.rowid DESC LIMIT 100`).all();
  const { results: events } = await env.DB.prepare('SELECT id, kind, order_id, text, seen, created_at FROM app_events ORDER BY id DESC LIMIT 60').all();
  const now = Date.now();
  const plans = results.map((r) => { const st = planState(r, now); return { ...r, week: st.unlocked, ended: st.ended, day: st.day }; });
  return json({ plans, waiting, events });
}
async function adminPlanDetail(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.order_id, 10);
  const { results: tests } = await env.DB.prepare('SELECT week, jump, cm, trials FROM app_plan_tests WHERE order_id = ? ORDER BY week, jump').bind(id).all();
  const { results: vids } = await env.DB.prepare('SELECT id, name, size, duration, mime, created_at FROM app_videos WHERE order_id = ? ORDER BY id').bind(id).all();
  const { results: advice } = await env.DB.prepare('SELECT id, strengths, weak, advice, focus, seen, created_at FROM app_advice WHERE order_id = ? ORDER BY id DESC').bind(id).all();
  const { results: logs } = await env.DB.prepare('SELECT week, k, v FROM app_plan_logs WHERE order_id = ? ORDER BY week, k').bind(id).all();
  return json({ tests, videos: vids, advice, logs });
}
async function adminPlanAdvice(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.order_id, 10);
  const o = await env.DB.prepare('SELECT o.produit, o.client_prenom, c.email FROM orders o LEFT JOIN app_codes c ON c.order_id = o.id WHERE o.id = ? LIMIT 1').bind(id).first();
  if (!o) throw new HttpError(404, 'Commande introuvable.');
  const f = (x) => clean(x, 1500);
  const strengths = f(b.strengths), weak = f(b.weak), advice = f(b.advice), focus = f(b.focus);
  if (!strengths && !weak && !advice && !focus) throw new HttpError(400, 'Écris au moins un champ.');
  await env.DB.prepare('INSERT INTO app_advice (order_id, strengths, weak, advice, focus) VALUES (?, ?, ?, ?, ?)').bind(id, strengths, weak, advice, focus).run();
  let mailed = false;
  if (o.email) { const r = await sendMail(env, o.email, 'Victor t’a laissé des conseils dans l’application', 'Salut ' + (o.client_prenom || '') + ',\n\nJ’ai analysé ton suivi et je t’ai laissé des conseils personnalisés dans la section « Mes conseils » de l’application : ' + SITE + '/app/\n\nVictor · Hybride Coaching'); mailed = !!r.sent; }
  return json({ ok: true, mailed });
}
async function adminPlanUnlock(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const id = parseInt(b.order_id, 10), to = parseInt(b.to, 10);
  if (!(to >= 1 && to <= PLAN_WEEKS)) throw new HttpError(400, 'Semaine invalide.');
  await env.DB.prepare('UPDATE app_plan SET unlock_to = ? WHERE order_id = ?').bind(to, id).run();
  return json({ ok: true });
}
async function adminPlanVideo(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  const v = await env.DB.prepare('SELECT r2_key, mime, name FROM app_videos WHERE id = ?').bind(parseInt(b.id, 10)).first();
  if (!v) throw new HttpError(404, 'Vidéo introuvable.');
  const obj = await env.FILES.get(v.r2_key);
  if (!obj) throw new HttpError(404, 'Fichier introuvable.');
  return new Response(obj.body, { headers: { 'content-type': v.mime || 'video/mp4', 'cache-control': 'private, no-store' } });
}
async function adminEventsSeen(request, env) {
  const b = await readBody(request);
  await checkAdmin(env, b.key);
  await env.DB.prepare('UPDATE app_events SET seen = 1 WHERE seen = 0').run();
  return json({ ok: true });
}
/* cron : ouverture hebdomadaire (e-mail) et fin de programme */
async function planCron(env) {
  const { results } = await env.DB.prepare(
    `SELECT p.order_id, p.user_id, p.idle_sent, p.started_at, p.notified_week, p.unlock_to, p.end_sent, o.ref, o.client_prenom, o.produit, o.niveau, (SELECT email FROM app_codes c WHERE c.order_id = p.order_id AND c.revoked = 0 LIMIT 1) AS email
     FROM app_plan p JOIN orders o ON o.id = p.order_id WHERE p.end_sent = 0 LIMIT 200`).all();
  for (const r of results) {
    const st = planState(r);
    const mailOk = env.RESEND_API_KEY && env.MAIL_FROM && r.email;
    if (st.started && st.unlocked > r.notified_week && st.unlocked <= PLAN_WEEKS && !st.ended) {
      if (mailOk) await sendMail(env, r.email, 'Semaine ' + st.unlocked + ' ouverte · ' + 'Hybride Coaching', 'Salut ' + (r.client_prenom || '') + ',\n\nLa semaine ' + st.unlocked + ' de ton programme vient de s’ouvrir dans l’application : ' + SITE + '/app/\n\nVictor · Hybride Coaching');
      await env.DB.prepare('UPDATE app_plan SET notified_week = ? WHERE order_id = ?').bind(st.unlocked, r.order_id).run();
      try { await pushUser(env, r.user_id, 'week:' + st.unlocked); } catch (e) { console.error('push week', e && e.message); }
    } else if (st.started && !st.ended && r.user_id) {
      try {
        const today = new Date().toISOString().slice(0, 10), h = new Date().getUTCHours() + 1;
        const la = await env.DB.prepare('SELECT MAX(day) AS d FROM app_workouts WHERE user_id = ?').bind(r.user_id).first();
        const since = Math.max(Date.parse((la && la.d) || '1970-01-01'), Date.parse(String(r.started_at || '').slice(0, 10) || '1970-01-01'), Date.parse(r.idle_sent || '1970-01-01'));
        if (h >= 9 && h <= 20 && Date.now() - since > 4 * 86400000 && await pushUser(env, r.user_id, 'idle')) await env.DB.prepare('UPDATE app_plan SET idle_sent = ? WHERE order_id = ?').bind(today, r.order_id).run();
      } catch (e) { console.error('push idle', e && e.message); }
    }
    if (st.ended) {
      if (mailOk) await sendMail(env, r.email, 'Ton programme est terminé · bravo', 'Salut ' + (r.client_prenom || '') + ',\n\nTes 9 semaines sont terminées, bravo. Ton programme n’est plus accessible (confidentialité), mais ton historique et tes résultats restent dans l’application : ' + SITE + '/app/\nTu y trouveras ta progression de la semaine 1 à la semaine 9 et la suite possible.\n\nVictor · Hybride Coaching');
      await env.DB.prepare('UPDATE app_plan SET end_sent = 1 WHERE order_id = ?').bind(r.order_id).run();
      await planEvent(env, 'end', r.order_id, (r.client_prenom || 'Un client') + ' a terminé son programme (' + r.ref + ').');
    }
  }
}

export async function onRequest(context) {
  const { request, env, params } = context;
  try {
    if (!env.DB) throw new HttpError(500, 'Base de donnees non liee au site.');
    await ensureSchema(env);
    const path = '/' + (Array.isArray(params.path) ? params.path.join('/') : params.path || '');
    const method = request.method;

    if (method === 'POST') {
      const origin = request.headers.get('origin');
      if (origin && new URL(origin).host !== new URL(request.url).host) throw new HttpError(403, 'Origine refusee.');
    }
    if (method === 'GET' && path === '/me') return await me(request, env);
    { const fm = method === 'GET' && path.match(/^\/file\/(\d+)$/); if (fm) return await downloadFile(request, env, parseInt(fm[1], 10)); }
    if (method === 'GET' && path === '/app/me') return await appMe(request, env);
    if (method === 'GET' && path === '/app/community/me') return await communityMe(request, env);
    if (method === 'GET' && path === '/app/community/feed') return await communityFeed(request, env);
    if (method === 'GET' && path === '/app/community/profile') return await communityProfile(request, env);
    if (method === 'GET' && path === '/app/community/search') return await communitySearch(request, env);
    if (method === 'GET' && path === '/app/photo') return await appPhotoGet(request, env);
    if (method === 'GET' && path === '/app/buy-info') return await appBuyInfo(request, env);
    if (method === 'GET' && path === '/app/nutrition') return await appNutri(request, env);
    if (method === 'GET' && path === '/app/cycle') return await appCycleGet(request, env);
    if (method === 'GET' && path === '/app/programs') return await appPrograms(request, env);
    if (method === 'GET' && path === '/app/plan') return await appPlan(request, env);
    if (method === 'POST' && path === '/app/plan-video') return await appPlanVideo(request, env);
    if (method === 'GET' && path === '/app/push-next') return await appPushNext(request, env);
    if (method === 'GET' && path === '/app/reminders') return await appRemindersGet(request, env);
    if (method === 'GET' && path === '/app/strava/connect') return await stravaConnect(request, env);
    if (method === 'GET' && path === '/app/strava/callback') return await stravaCallback(request, env);
    if (method === 'GET' && path === '/app/records') return await appRecords(request, env);
    if (method === 'GET' && path === '/app/workouts') return await appWorkouts(request, env);
    if (method === 'GET' && path === '/reviews') return await publicReviews(env);
    if (method === 'POST' && path === '/admin/file-upload') return await adminFileUpload(request, env);
    if (method === 'POST') {
      if (path === '/admin/file-del') return await adminFileDel(request, env);
      if (path === '/app/login') return await appLogin(request, env);
      if (path === '/app/prefs') return await appPrefs(request, env);
      if (path === '/app/cycle-add') return await appCycleAdd(request, env);
      if (path === '/app/cycle-del') return await appCycleDel(request, env);
      if (path === '/app/program-scan') return await appProgramScan(request, env);
      if (path === '/app/program-save') return await appProgramSave(request, env);
      if (path === '/app/program-del') return await appProgramDel(request, env);
      if (path === '/app/share') return await appShare(request, env);
      if (path === '/admin/app-users') return await adminAppUsers(request, env);
      if (path === '/admin/analytics') return await adminAnalytics(request, env);
      if (path === '/admin/reports') return await adminReports(request, env);
      if (path === '/admin/leads') return await adminLeads(request, env);
      if (path === '/admin/lead-del') return await adminLeadDel(request, env);
      if (path === '/admin/app-user') return await adminAppUser(request, env);
      if (path === '/app/meal-scan') return await appMealScan(request, env);
      if (path === '/app/reminders') return await appRemindersSet(request, env);
      if (path === '/app/nutri-add') return await appNutriAdd(request, env);
      if (path === '/app/nutri-del') return await appNutriDel(request, env);
      if (path === '/app/community/settings') return await communitySettings(request, env);
      if (path === '/app/community/friend') return await communityFriend(request, env);
      if (path === '/app/community/kudos') return await communityKudos(request, env);
      if (path === '/app/community/vis') return await communityVis(request, env);
      if (path === '/app/community/profile') return await communityProfileSave(request, env);
      if (path === '/app/community/report') return await communityReport(request, env);
      if (path === '/app/photo-upload') return await appPhotoUpload(request, env);
      if (path === '/app/photo-del') return await appPhotoDel(request, env);
      if (path === '/app/strava/sync') return await stravaSync(request, env);
      if (path === '/app/strava/disconnect') return await stravaDisconnect(request, env);
      if (path === '/app/logout') return await appLogout(request, env);
      if (path === '/app/referral') return await appReferral(request, env);
      if (path === '/app/order') return await appOrder(request, env);
      if (path === '/app/profile') return await appProfile(request, env);
      if (path === '/app/workout') return await appWorkoutAdd(request, env);
      if (path === '/app/workout-del') return await appWorkoutDel(request, env);
      if (path === '/app/record') return await appRecordAdd(request, env);
      if (path === '/app/record-del') return await appRecordDel(request, env);
      if (path === '/app/plan-start') return await appPlanStart(request, env);
      if (path === '/app/plan-seen') return await appPlanSeenWeek(request, env);
      if (path === '/app/plan-tests') return await appPlanTests(request, env);
      if (path === '/app/plan-log') return await appPlanLog(request, env);
      if (path === '/app/plan-video-del') return await appPlanVideoDel(request, env);
      if (path === '/app/advice-seen') return await appAdviceSeen(request, env);
      if (path === '/admin/plans') return await adminPlans(request, env);
      if (path === '/admin/plan-detail') return await adminPlanDetail(request, env);
      if (path === '/admin/plan-advice') return await adminPlanAdvice(request, env);
      if (path === '/admin/plan-unlock') return await adminPlanUnlock(request, env);
      if (path === '/admin/plan-video') return await adminPlanVideo(request, env);
      if (path === '/admin/events-seen') return await adminEventsSeen(request, env);
      if (path === '/admin/appcodes') return await adminAppCodes(request, env);
      if (path === '/admin/appcode-new') return await adminAppCodeNew(request, env);
      if (path === '/admin/appcode-revoke') return await adminAppCodeRevoke(request, env);
      if (path === '/register') return await register(request, env);
      if (path === '/login') return await login(request, env);
      if (path === '/logout') return await logout(request, env);
      if (path === '/orders') return await createOrder(request, env);
      if (path === '/promo/check') return await promoCheck(request, env);
      if (path === '/trial') return await appTrial(request, env);
      if (path === '/admin/promos') return await adminPromos(request, env);
      if (path === '/admin/promo-new') return await adminPromoNew(request, env);
      if (path === '/admin/promo-set') return await adminPromoSet(request, env);
      if (path === '/account/delete') return await deleteAccount(request, env);
      if (path === '/admin/login') return await adminLogin(request, env);
      if (path === '/admin/verify') return await adminVerify(request, env);
      if (path === '/admin/setup') return await adminSetup(request, env);
      if (path === '/admin/password') return await adminPassword(request, env);
      if (path === '/admin/orders') return await adminOrders(request, env);
      if (path === '/admin/mark') return await adminMark(request, env);
      if (path === '/review') return await postReview(request, env);
      if (path === '/admin/code') return await adminCodeNew(request, env);
      if (path === '/admin/dates') return await adminDates(request, env);
      if (path === '/admin/remind') return await adminRemind(request, env);
      if (path === '/admin/ledger') return await adminLedger(request, env);
      if (path === '/admin/codes') return await adminCodes(request, env);
      if (path === '/admin/reviews') return await adminReviews(request, env);
      if (path === '/admin/review-set') return await adminReviewSet(request, env);
    }
    throw new HttpError(404, 'Introuvable.');
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error('API error', path_for_log(request), e && e.message);
    return json({ error: 'Erreur du serveur. Reessaie dans un instant.' }, 500);
  }
}
