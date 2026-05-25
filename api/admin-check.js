const { isAdmin, rateLimit } = require('./_helpers');

module.exports = async function handler(req, res) {
    if (rateLimit(req, res)) return;

    res.setHeader('Content-Type', 'application/json');
    if (isAdmin(req)) {
        return res.end(JSON.stringify({ admin: true }));
    }
    res.statusCode = 403;
    return res.end(JSON.stringify({ admin: false }));
};
