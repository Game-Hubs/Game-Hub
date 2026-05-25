const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const IS_PROD = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
if (IS_PROD && !process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET must be set in production. Refusing to start with insecure default.');
}
const JWT_SECRET = process.env.SESSION_SECRET || 'dev-secret';
const CLIENT_ID = process.env.CLIENT_ID;
const CLIENT_SECRET = process.env.CLIENT_SECRET;
const GROUP_ID = '1101700227';
const ADMIN_IDS = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim());
const API_KEYS = {
    '9725411399': process.env.ROBLOX_API_KEY_DRONE_WARS,
    '9895606675': process.env.ROBLOX_API_KEY_MAZE_RUNNER,
};

function getBaseUrl(req) {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const proto = req.headers['x-forwarded-proto'] || 'https';
    return `${proto}://${host}`;
}

function signToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

function verifyToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return null;
    }
}

function getUserFromCookies(req) {
    const cookies = parseCookies(req.headers.cookie || '');
    const token = cookies.auth_token;
    if (!token) return null;
    return verifyToken(token);
}

function parseCookies(cookieHeader) {
    const cookies = {};
    cookieHeader.split(';').forEach(c => {
        const [key, ...val] = c.trim().split('=');
        if (!key) return;
        const raw = val.join('=');
        try { cookies[key] = decodeURIComponent(raw); }
        catch { cookies[key] = raw; }
    });
    return cookies;
}

// --- Rate Limiting ---
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 60; // 60 requests per minute

function rateLimit(req, res) {
    const ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown';
    const now = Date.now();

    if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, { count: 1, start: now });
        return false;
    }

    const entry = rateLimitMap.get(ip);
    if (now - entry.start > RATE_LIMIT_WINDOW) {
        entry.count = 1;
        entry.start = now;
        return false;
    }

    entry.count++;
    if (entry.count > RATE_LIMIT_MAX) {
        res.statusCode = 429;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Too many requests. Try again later.' }));
        return true;
    }

    return false;
}

// Clean up old rate limit entries every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of rateLimitMap) {
        if (now - entry.start > RATE_LIMIT_WINDOW * 2) {
            rateLimitMap.delete(ip);
        }
    }
}, 5 * 60 * 1000);

// --- Admin Check ---
function isAdmin(req) {
    const user = getUserFromCookies(req);
    return user && ADMIN_IDS.includes(String(user.id));
}

// Safe body parser with size limit (default 100KB)
function parseBody(req, maxBytes = 102400) {
    return new Promise((resolve, reject) => {
        let body = '';
        let size = 0;
        req.on('data', c => {
            size += c.length;
            if (size > maxBytes) {
                req.destroy();
                reject(new Error('Payload too large'));
                return;
            }
            body += c;
        });
        req.on('end', () => {
            if (!body.trim()) return resolve({});
            try { resolve(JSON.parse(body)); }
            catch { reject(new Error('Invalid JSON')); }
        });
        req.on('error', reject);
    });
}

module.exports = {
    JWT_SECRET, CLIENT_ID, CLIENT_SECRET, GROUP_ID, API_KEYS, ADMIN_IDS,
    getBaseUrl, signToken, verifyToken, getUserFromCookies, parseCookies,
    rateLimit, isAdmin, parseBody
};
