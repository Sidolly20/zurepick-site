// social.mjs - copies each Telegram post to X and to a Facebook Page. No packages needed (Node 18+).
// Same file lives in both repos. Every channel is optional: with no keys set it does nothing and never throws.
//
//   X (Twitter):  X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET   (OAuth 1.0a, app needs "Read and write")
//   Facebook:     FB_PAGE_ID, FB_PAGE_TOKEN                                  (a long-lived PAGE access token)
//   SOCIAL=off    switches both off without removing the keys
//   SOCIAL_TAG    optional short text added to the end of every X/Facebook post, e.g. "#football #tips"
import crypto from 'node:crypto';

const env = (k) => (process.env[k] || '').trim();
export const stripHtml = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

function oauth(method, url) {
  const p = { oauth_consumer_key: env('X_API_KEY'), oauth_nonce: crypto.randomBytes(16).toString('hex'), oauth_signature_method: 'HMAC-SHA1', oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: env('X_ACCESS_TOKEN'), oauth_version: '1.0' };
  const base = [method, enc(url), enc(Object.keys(p).sort().map((k) => `${enc(k)}=${enc(p[k])}`).join('&'))].join('&');
  p.oauth_signature = crypto.createHmac('sha1', `${enc(env('X_API_SECRET'))}&${enc(env('X_ACCESS_SECRET'))}`).update(base).digest('base64');
  return 'OAuth ' + Object.keys(p).sort().map((k) => `${enc(k)}="${enc(p[k])}"`).join(', ');
}

const xReady = () => env('X_API_KEY') && env('X_API_SECRET') && env('X_ACCESS_TOKEN') && env('X_ACCESS_SECRET');
const fbReady = () => env('FB_PAGE_ID') && env('FB_PAGE_TOKEN');

async function toX(text, png) {
  let mediaId = null;
  if (png) {
    const url = 'https://upload.twitter.com/1.1/media/upload.json';
    const fd = new FormData(); fd.append('media', new Blob([png], { type: 'image/png' }), 'card.png');
    const r = await fetch(url, { method: 'POST', headers: { authorization: oauth('POST', url) }, body: fd, signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.media_id_string) mediaId = j.media_id_string; else console.log('X media upload failed', r.status, JSON.stringify(j).slice(0, 200));
  }
  const url = 'https://api.twitter.com/2/tweets';
  const body = { text: text.slice(0, 275), ...(mediaId ? { media: { media_ids: [mediaId] } } : {}) };
  const r = await fetch(url, { method: 'POST', headers: { authorization: oauth('POST', url), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`X ${r.status} ${(await r.text()).slice(0, 200)}`);
}

async function toFacebook(text, png) {
  const base = `https://graph.facebook.com/v19.0/${env('FB_PAGE_ID')}`;
  let r;
  if (png) {
    const fd = new FormData(); fd.append('access_token', env('FB_PAGE_TOKEN')); fd.append('caption', text); fd.append('source', new Blob([png], { type: 'image/png' }), 'card.png');
    r = await fetch(`${base}/photos`, { method: 'POST', body: fd, signal: AbortSignal.timeout(30000) });
  } else {
    r = await fetch(`${base}/feed`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ message: text, access_token: env('FB_PAGE_TOKEN') }), signal: AbortSignal.timeout(20000) });
  }
  if (!r.ok) throw new Error(`Facebook ${r.status} ${(await r.text()).slice(0, 200)}`);
}

// broadcast({ png, text }) - text is plain or Telegram HTML; png is an optional Buffer. Never throws.
export async function broadcast({ png = null, text = '' } = {}) {
  if (env('SOCIAL').toLowerCase() === 'off') return { skipped: 'SOCIAL=off' };
  const t = stripHtml(text) + (env('SOCIAL_TAG') ? `\n${env('SOCIAL_TAG')}` : '');
  const out = {};
  if (xReady()) { try { await toX(t, png); out.x = 'ok'; } catch (e) { out.x = e.message; console.log('Social: X failed:', e.message); } }
  if (fbReady()) { try { await toFacebook(t, png); out.facebook = 'ok'; } catch (e) { out.facebook = e.message; console.log('Social: Facebook failed:', e.message); } }
  return out;
}
