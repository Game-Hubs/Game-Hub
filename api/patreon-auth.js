// Patreon OAuth — links a logged-in Roblox user to their Patreon account and
// auto-grants supporter status (bronze/silver/gold) based on their pledge amount.
//
// Flow:
//   /auth/patreon          → starts OAuth (requires Roblox login)
//   /auth/patreon/callback → exchanges code, reads pledge, writes supporter record
const crypto = require('crypto');
const { getUserFromCookies, parseCookies, rateLimit, ADMIN_IDS } = require('./_helpers');
const { createClient } = require('redis');

const SUPPORTERS_KEY = 'gamehub_patreon_supporters';
const CLIENT_ID = process.env.PATREON_CLIENT_ID || '';
const CLIENT_SECRET = process.env.PATREON_CLIENT_SECRET || '';

const IS_PROD = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
const COOKIE_SECURE = IS_PROD ? '; Secure' : '';

let redisClient = null;
async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}
async function getJSON(key, fallback) {
    const r = await getRedis();
    if (!r) return fallback;
    const data = await r.get(key);
    return data ? JSON.parse(data) : fallback;
}
async function setJSON(key, val) {
    const r = await getRedis();
    if (r) await r.set(key, JSON.stringify(val));
}

function getBaseUrl(req) {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const proto = req.headers['x-forwarded-proto'] || 'https';
    return `${proto}://${host}`;
}

// Patreon amount → our tier
function amountToTier(cents) {
    if (cents >= 1000) return 'gold';    // $10+
    if (cents >= 500)  return 'silver';  // $5+
    if (cents >= 100)  return 'bronze';  // $1+
    return null;                          // not an active paying patron
}

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = url.pathname.replace('/auth/patreon', '');
    const baseUrl = getBaseUrl(req);
    const REDIRECT_URI = `${baseUrl}/auth/patreon/callback`;

    if (!CLIENT_ID || !CLIENT_SECRET) {
        res.statusCode = 503;
        res.setHeader('Content-Type', 'text/plain');
        return res.end('Patreon OAuth is not configured. Admin must set PATREON_CLIENT_ID and PATREON_CLIENT_SECRET env vars.');
    }

    // --- /auth/patreon  (start) ---
    if (path === '' || path === '/') {
        const user = getUserFromCookies(req);
        if (!user) {
            // Need to be logged in via Roblox first so we know who to link
            res.writeHead(302, { Location: '/auth/login?next=/auth/patreon' });
            return res.end();
        }
        const state = crypto.randomBytes(16).toString('hex');
        res.setHeader('Set-Cookie', `patreon_state=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=300${COOKIE_SECURE}`);
        const params = new URLSearchParams({
            response_type: 'code',
            client_id: CLIENT_ID,
            redirect_uri: REDIRECT_URI,
            scope: 'identity identity.memberships',
            state
        });
        res.writeHead(302, { Location: `https://www.patreon.com/oauth2/authorize?${params}` });
        return res.end();
    }

    // --- /auth/patreon/callback ---
    if (path === '/callback') {
        const user = getUserFromCookies(req);
        if (!user) {
            res.writeHead(302, { Location: '/supporters?patreon_error=not_signed_in' });
            return res.end();
        }
        const { code, state, error } = Object.fromEntries(url.searchParams);
        if (error) {
            res.writeHead(302, { Location: `/supporters?patreon_error=${encodeURIComponent(String(error).slice(0, 60))}` });
            return res.end();
        }
        const cookies = parseCookies(req.headers.cookie || '');
        if (!state || state !== cookies.patreon_state) {
            res.writeHead(302, { Location: '/supporters?patreon_error=state_mismatch' });
            return res.end();
        }
        // Clear the state cookie
        res.setHeader('Set-Cookie', `patreon_state=; Path=/; HttpOnly; Max-Age=0${COOKIE_SECURE}`);

        try {
            // 1. Exchange code for access token
            const tokenRes = await fetch('https://www.patreon.com/api/oauth2/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    code,
                    grant_type: 'authorization_code',
                    client_id: CLIENT_ID,
                    client_secret: CLIENT_SECRET,
                    redirect_uri: REDIRECT_URI
                })
            });
            if (!tokenRes.ok) {
                res.writeHead(302, { Location: '/supporters?patreon_error=token_failed' });
                return res.end();
            }
            const tokens = await tokenRes.json();

            // 2. Fetch identity + memberships (only memberships to our campaign appear)
            const idParams = new URLSearchParams({
                'include': 'memberships',
                'fields[member]': 'patron_status,currently_entitled_amount_cents,last_charge_status'
            });
            const idRes = await fetch(`https://www.patreon.com/api/oauth2/v2/identity?${idParams}`, {
                headers: { Authorization: `Bearer ${tokens.access_token}` }
            });
            if (!idRes.ok) {
                res.writeHead(302, { Location: '/supporters?patreon_error=identity_failed' });
                return res.end();
            }
            const idData = await idRes.json();

            // 3. Find an active membership
            const memberships = (idData.included || []).filter(x => x.type === 'member');
            let bestCents = 0;
            for (const m of memberships) {
                const attrs = m.attributes || {};
                if (attrs.patron_status !== 'active_patron') continue;
                if (attrs.last_charge_status && attrs.last_charge_status !== 'Paid') continue;
                const c = Number(attrs.currently_entitled_amount_cents || 0);
                if (c > bestCents) bestCents = c;
            }
            const tier = amountToTier(bestCents);
            if (!tier) {
                res.writeHead(302, { Location: '/supporters?patreon_error=not_active_patron' });
                return res.end();
            }

            // 4. Grant supporter status on our side, keyed by Roblox user id
            const supporters = await getJSON(SUPPORTERS_KEY, {});
            supporters[String(user.id)] = {
                tier,
                grantedAt: Date.now(),
                via: 'patreon',
                lastVerifiedCents: bestCents
            };
            await setJSON(SUPPORTERS_KEY, supporters);

            res.writeHead(302, { Location: `/supporters?patreon_linked=${tier}` });
            return res.end();
        } catch (e) {
            console.error('Patreon callback error:', e.message);
            res.writeHead(302, { Location: '/supporters?patreon_error=server_error' });
            return res.end();
        }
    }

    res.statusCode = 404;
    res.end('Not found');
};
