const crypto = require('crypto');
const { CLIENT_ID, CLIENT_SECRET, getBaseUrl, signToken, getUserFromCookies, parseCookies, rateLimit } = require('./_helpers');

const IS_PROD = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
const COOKIE_SECURE = IS_PROD ? '; Secure' : '';

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = url.pathname.replace('/auth', '');
    const baseUrl = getBaseUrl(req);
    const REDIRECT_URI = `${baseUrl}/auth/callback`;

    // --- /auth/login ---
    if (path === '/login') {
        const state = crypto.randomBytes(16).toString('hex');
        const codeVerifier = crypto.randomBytes(32).toString('base64url');
        const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

        // Store state + verifier in a short-lived cookie
        const oauthData = Buffer.from(JSON.stringify({ state, codeVerifier })).toString('base64url');
        res.setHeader('Set-Cookie', `oauth_data=${oauthData}; Path=/; HttpOnly; SameSite=Lax; Max-Age=300${COOKIE_SECURE}`);

        const params = new URLSearchParams({
            client_id: CLIENT_ID,
            redirect_uri: REDIRECT_URI,
            response_type: 'code',
            scope: 'openid profile',
            state,
            code_challenge: codeChallenge,
            code_challenge_method: 'S256'
        });

        res.writeHead(302, { Location: `https://apis.roblox.com/oauth/v1/authorize?${params}` });
        return res.end();
    }

    // --- /auth/callback ---
    if (path === '/callback') {
        const { code, state, error } = Object.fromEntries(url.searchParams);

        if (error) {
            res.writeHead(302, { Location: `/?auth_error=${encodeURIComponent(String(error).slice(0, 100))}` });
            return res.end();
        }

        // Retrieve oauth data from cookie
        const cookies = parseCookies(req.headers.cookie || '');
        let oauthData;
        try {
            oauthData = JSON.parse(Buffer.from(cookies.oauth_data || '', 'base64url').toString());
        } catch {
            res.writeHead(302, { Location: '/?auth_error=missing_oauth_data' });
            return res.end();
        }

        if (state !== oauthData.state) {
            res.writeHead(302, { Location: '/?auth_error=state_mismatch' });
            return res.end();
        }

        try {
            const tokenRes = await fetch('https://apis.roblox.com/oauth/v1/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'authorization_code',
                    code,
                    redirect_uri: REDIRECT_URI,
                    client_id: CLIENT_ID,
                    client_secret: CLIENT_SECRET,
                    code_verifier: oauthData.codeVerifier
                })
            });

            if (!tokenRes.ok) {
                res.writeHead(302, { Location: '/?auth_error=token_failed' });
                return res.end();
            }

            const tokens = await tokenRes.json();

            const userRes = await fetch('https://apis.roblox.com/oauth/v1/userinfo', {
                headers: { Authorization: `Bearer ${tokens.access_token}` }
            });

            if (!userRes.ok) {
                res.writeHead(302, { Location: '/?auth_error=userinfo_failed' });
                return res.end();
            }

            const userInfo = await userRes.json();

            const authToken = signToken({
                id: userInfo.sub,
                name: userInfo.preferred_username || userInfo.name,
                displayName: userInfo.nickname || userInfo.name,
                picture: userInfo.picture || null
            });

            res.setHeader('Set-Cookie', [
                `auth_token=${authToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${COOKIE_SECURE}`,
                `oauth_data=; Path=/; HttpOnly; Max-Age=0${COOKIE_SECURE}`
            ]);
            res.writeHead(302, { Location: '/' });
            return res.end();
        } catch (err) {
            console.error('Auth callback error:', err);
            res.writeHead(302, { Location: '/?auth_error=server_error' });
            return res.end();
        }
    }

    // --- /auth/me ---
    if (path === '/me') {
        const user = getUserFromCookies(req);
        if (!user) {
            res.statusCode = 401;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Not logged in' }));
        }
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(user));
    }

    // --- /auth/logout ---
    if (path === '/logout') {
        res.setHeader('Set-Cookie', `auth_token=; Path=/; HttpOnly; Max-Age=0${COOKIE_SECURE}`);
        res.writeHead(302, { Location: '/' });
        return res.end();
    }

    res.statusCode = 404;
    res.end('Not found');
};
