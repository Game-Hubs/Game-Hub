// Pack hosting — Minecraft Bedrock resource packs (and any downloadable pack file).
//
// GET    /api/packs                         → public: list all packs
// GET    /api/packs?slug=xray               → public: one pack
// GET    /api/packs?action=download&slug=x  → public: 302 to blob URL, counts the download
// POST   /api/packs?action=meta             → admin: create/update pack metadata (JSON body)
// POST   /api/packs?action=upload&slug=x&kind=file|icon
//                                           → admin: raw bytes, stored in Vercel Blob
// DELETE /api/packs?slug=xray               → admin: remove metadata + blob objects
//
// Metadata lives in Redis (same STORAGE_URL/KV_URL/REDIS_URL chain as the other handlers).
// Binaries live in Vercel Blob, because Vercel has no writable filesystem.

// Dispatched from api/system.js as ?route=packs. Underscore-prefixed so Vercel
// does not count it as its own Serverless Function (Hobby plan caps at 12).
// Rate limiting is applied by system.js before this runs.
const { getUserFromCookies, ADMIN_IDS, parseBody } = require('./_helpers');
const { createClient } = require('redis');

const PACKS_KEY = 'gamehub_packs';

// Vercel caps a serverless request body at 4.5MB. Stay under it and fail loudly.
const MAX_PACK_BYTES = 4 * 1024 * 1024;
const MAX_ICON_BYTES = 512 * 1024;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const CONTROL_CHARS = new RegExp('[\\u0000-\\u001f\\u007f]', 'g');
const ALLOWED_PACK_EXT = ['.mcpack', '.mcaddon', '.mcworld', '.zip'];
const EDITIONS = ['bedrock', 'java', 'both'];
// External mirrors shown in the download dropdown, in this order.
const LINK_KEYS = [
    { key: 'modrinth', label: 'Modrinth' },
    { key: 'curseforge', label: 'CurseForge' }
];

// Returns '' for blank, null for invalid. https only — an http or javascript:
// URL must never reach an href on the public page.
function sanitizeUrl(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return '';
    let u;
    try { u = new URL(s); } catch { return null; }
    if (u.protocol !== 'https:') return null;
    if (!u.hostname) return null;
    return u.toString().slice(0, 300);
}

let redisClient = null;

async function getRedis() {
    if (redisClient && redisClient.isOpen) return redisClient;
    const url = process.env.STORAGE_URL || process.env.KV_URL || process.env.REDIS_URL;
    if (!url) return null;
    redisClient = createClient({ url });
    await redisClient.connect();
    return redisClient;
}

async function getPacks() {
    const redis = await getRedis();
    if (!redis) return [];
    const data = await redis.get(PACKS_KEY);
    return data ? JSON.parse(data) : [];
}

async function setPacks(packs) {
    const redis = await getRedis();
    if (!redis) return;
    await redis.set(PACKS_KEY, JSON.stringify(packs));
}

function json(res, status, body) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify(body));
}

function isAdminReq(req) {
    const user = getUserFromCookies(req);
    return !!(user && ADMIN_IDS.includes(String(user.id)));
}

// Vercel may pre-buffer the body onto req.body; fall back to streaming.
function readRawBody(req, maxBytes) {
    if (Buffer.isBuffer(req.body)) {
        if (req.body.length > maxBytes) return Promise.reject(new Error('Payload too large'));
        return Promise.resolve(req.body);
    }
    // If the platform already consumed the stream without handing us a Buffer,
    // listening for 'data' would never fire and the request would hang.
    if (req.readableEnded) return Promise.reject(new Error('Body already consumed'));

    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        req.on('data', c => {
            size += c.length;
            if (size > maxBytes) {
                req.destroy();
                reject(new Error('Payload too large'));
                return;
            }
            chunks.push(c);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}

// .mcpack/.mcaddon/.mcworld are all zip containers — verify rather than trust the extension.
function looksLikeZip(buf) {
    return buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b &&
        (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07);
}

function looksLikeImage(buf) {
    const png = buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const jpg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    return png || jpg;
}

function sanitizeText(v, max) {
    return String(v == null ? '' : v).replace(CONTROL_CHARS, '').trim().slice(0, max);
}

function publicView(p) {
    return {
        slug: p.slug,
        name: p.name,
        description: p.description,
        version: p.version,
        edition: p.edition || 'bedrock',
        minecraft: p.minecraft,
        downloads: p.downloads || 0,
        icon: p.icon ? p.icon.url : null,
        file: p.file ? { filename: p.file.filename, size: p.file.size } : null,
        downloadUrl: p.file ? `/dl/${p.slug}` : null,
        links: LINK_KEYS
            .filter(l => p.links && p.links[l.key])
            .map(l => ({ key: l.key, label: l.label, url: p.links[l.key] })),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt
    };
}

module.exports = async function handler(req, res) {
    const url = new URL(req.url, 'https://x');
    const action = url.searchParams.get('action') || '';
    const slug = (url.searchParams.get('slug') || '').toLowerCase();

    // ---------- public reads ----------
    if (req.method === 'GET') {
        const packs = await getPacks();

        if (action === 'download') {
            const pack = packs.find(p => p.slug === slug);
            if (!pack || !pack.file) return json(res, 404, { error: 'Pack not found' });

            pack.downloads = (pack.downloads || 0) + 1;
            // Best-effort counter; a failed write must not block the download.
            try { await setPacks(packs); } catch { /* ignore */ }

            res.statusCode = 302;
            res.setHeader('Location', pack.file.url);
            res.setHeader('Cache-Control', 'no-store');
            return res.end();
        }

        if (slug) {
            const pack = packs.find(p => p.slug === slug);
            if (!pack) return json(res, 404, { error: 'Pack not found' });
            return json(res, 200, publicView(pack));
        }

        res.setHeader('Cache-Control', 'public, max-age=60');
        return json(res, 200, packs.map(publicView));
    }

    // ---------- everything below is admin-only ----------
    if (!isAdminReq(req)) return json(res, 403, { error: 'Not authorized' });

    if (req.method === 'POST' && action === 'upload') {
        if (!SLUG_RE.test(slug)) return json(res, 400, { error: 'Invalid slug' });

        const kind = url.searchParams.get('kind') === 'icon' ? 'icon' : 'file';
        const filename = sanitizeText(url.searchParams.get('filename'), 120).replace(/[^a-zA-Z0-9._-]/g, '_');
        if (!filename) return json(res, 400, { error: 'Missing filename' });

        const maxBytes = kind === 'icon' ? MAX_ICON_BYTES : MAX_PACK_BYTES;

        let buf;
        try {
            buf = await readRawBody(req, maxBytes);
        } catch (e) {
            const tooBig = e.message === 'Payload too large';
            return json(res, tooBig ? 413 : 400, {
                error: tooBig
                    ? `File exceeds the ${Math.round(maxBytes / 1024 / 1024 * 10) / 10}MB limit for this route`
                    : 'Could not read upload'
            });
        }
        if (!buf.length) return json(res, 400, { error: 'Empty upload' });

        if (kind === 'file') {
            const ext = filename.slice(filename.lastIndexOf('.')).toLowerCase();
            if (!ALLOWED_PACK_EXT.includes(ext)) {
                return json(res, 400, { error: `Extension must be one of ${ALLOWED_PACK_EXT.join(', ')}` });
            }
            if (!looksLikeZip(buf)) {
                return json(res, 400, { error: 'File is not a valid pack archive (missing zip signature)' });
            }
        } else if (!looksLikeImage(buf)) {
            return json(res, 400, { error: 'Icon must be a PNG or JPEG' });
        }

        let put;
        try {
            ({ put } = require('@vercel/blob'));
        } catch {
            return json(res, 500, { error: '@vercel/blob is not installed. Run: npm install @vercel/blob' });
        }
        if (!process.env.BLOB_READ_WRITE_TOKEN) {
            return json(res, 500, { error: 'BLOB_READ_WRITE_TOKEN is not set. Create a Blob store in the Vercel dashboard.' });
        }

        let blob;
        try {
            blob = await put(`packs/${slug}/${filename}`, buf, {
                access: 'public',
                addRandomSuffix: true,
                contentType: kind === 'icon'
                    ? (buf[0] === 0x89 ? 'image/png' : 'image/jpeg')
                    : 'application/octet-stream'
            });
        } catch (e) {
            return json(res, 502, { error: 'Blob upload failed: ' + e.message });
        }

        const packs = await getPacks();
        let pack = packs.find(p => p.slug === slug);
        if (!pack) {
            pack = { slug, name: slug, description: '', version: '', edition: 'bedrock', minecraft: '', downloads: 0, createdAt: Date.now() };
            packs.push(pack);
        }

        const old = kind === 'icon' ? pack.icon : pack.file;
        if (kind === 'icon') {
            pack.icon = { url: blob.url, size: buf.length };
        } else {
            pack.file = { url: blob.url, filename, size: buf.length };
        }
        pack.updatedAt = Date.now();
        await setPacks(packs);

        // Replaced an existing object — drop the orphan so the store doesn't grow forever.
        if (old && old.url) {
            try {
                const { del } = require('@vercel/blob');
                await del(old.url);
            } catch { /* non-fatal */ }
        }

        return json(res, 200, { success: true, pack: publicView(pack) });
    }

    if (req.method === 'POST' && action === 'meta') {
        let data;
        try { data = await parseBody(req, 16 * 1024); }
        catch (e) {
            return json(res, e.message === 'Payload too large' ? 413 : 400, { error: e.message });
        }

        const s = String(data.slug || '').toLowerCase();
        if (!SLUG_RE.test(s)) {
            return json(res, 400, { error: 'Slug must be lowercase letters, numbers and hyphens (max 40)' });
        }

        // Validate everything before mutating, so a rejected request leaves no ghost record.
        const edition = String(data.edition || '').toLowerCase();
        if (edition && !EDITIONS.includes(edition)) {
            return json(res, 400, { error: `Edition must be one of ${EDITIONS.join(', ')}` });
        }

        const links = {};
        for (const l of LINK_KEYS) {
            const url = sanitizeUrl(data[l.key]);
            if (url === null) {
                return json(res, 400, { error: `${l.label} link must be a full https:// URL` });
            }
            if (url) links[l.key] = url;
        }

        const packs = await getPacks();
        let pack = packs.find(p => p.slug === s);
        if (!pack) {
            pack = { slug: s, downloads: 0, createdAt: Date.now(), file: null, icon: null };
            packs.push(pack);
        }

        pack.name = sanitizeText(data.name, 80) || s;
        pack.description = sanitizeText(data.description, 600);
        pack.version = sanitizeText(data.version, 24);
        pack.edition = edition || pack.edition || 'bedrock';
        pack.minecraft = sanitizeText(data.minecraft, 40);
        pack.links = links;
        pack.updatedAt = Date.now();

        await setPacks(packs);
        return json(res, 200, { success: true, pack: publicView(pack) });
    }

    if (req.method === 'DELETE') {
        if (!SLUG_RE.test(slug)) return json(res, 400, { error: 'Invalid slug' });

        const packs = await getPacks();
        const pack = packs.find(p => p.slug === slug);
        if (!pack) return json(res, 404, { error: 'Pack not found' });

        try {
            const { del } = require('@vercel/blob');
            const urls = [pack.file && pack.file.url, pack.icon && pack.icon.url].filter(Boolean);
            if (urls.length) await del(urls);
        } catch { /* metadata removal still proceeds */ }

        await setPacks(packs.filter(p => p.slug !== slug));
        return json(res, 200, { success: true });
    }

    return json(res, 405, { error: 'Method not allowed' });
};
