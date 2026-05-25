const Anthropic = require('@anthropic-ai/sdk');
const { rateLimit, parseBody, getUserFromCookies } = require('./_helpers');

function isSameOrigin(req) {
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    if (!host) return false;
    const origin = req.headers.origin || '';
    const referer = req.headers.referer || '';
    const check = (val) => {
        if (!val) return false;
        try { return new URL(val).host.toLowerCase() === host; } catch { return false; }
    };
    return check(origin) || check(referer);
}

const TOOLS = [
    {
        name: 'open_page',
        description: 'Navigate the user to a page on Game - Hub. Use this when the user wants to go to a specific section or when opening a page would help them.',
        input_schema: {
            type: 'object',
            properties: {
                page: {
                    type: 'string',
                    enum: ['home', 'games', 'events', 'tools', 'ideas', 'tutorials', 'docs', 'learn', 'design', 'play', 'commissions', 'chatbot', 'challenges', 'changelog', 'api-explorer'],
                    description: 'The page to open'
                }
            },
            required: ['page']
        }
    }
];

// Stricter rate limit for chat (15 req/min per IP)
const chatRateMap = new Map();
function chatRateLimitCheck(req, res) {
    const ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown';
    const now = Date.now();
    if (!chatRateMap.has(ip)) { chatRateMap.set(ip, { count: 1, start: now }); return false; }
    const entry = chatRateMap.get(ip);
    if (now - entry.start > 60000) { entry.count = 1; entry.start = now; return false; }
    entry.count++;
    if (entry.count > 15) {
        res.statusCode = 429;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Too many requests. Max 15 messages per minute.' }));
        return true;
    }
    return false;
}

module.exports = async function handler(req, res) {
    if (chatRateLimitCheck(req, res)) return;

    if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end('Method not allowed');
        return;
    }

    if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Cross-origin requests not allowed' }));
    }

    const user = getUserFromCookies(req);
    if (!user) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Sign in with Roblox to use the chat.' }));
    }

    let data;
    try {
        data = await parseBody(req, 102400);
    } catch (e) {
        res.statusCode = e.message === 'Payload too large' ? 413 : 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: e.message }));
    }

    const { apiKey, messages, system } = data;

    if (!apiKey || typeof apiKey !== 'string') {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'API key required' }));
    }

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: 'Messages required' }));
    }

    const trimmedMessages = messages.slice(-20).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: String(m.content || '').slice(0, 4000)
    }));

    try {
        const client = new Anthropic({ apiKey });

        const response = await client.messages.create({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 1024,
            system: system || 'You are a helpful assistant for a Roblox game development community website.',
            messages: trimmedMessages,
            tools: TOOLS
        });

        let reply = '';
        let action = null;

        for (const block of response.content) {
            if (block.type === 'text') {
                reply += block.text;
            } else if (block.type === 'tool_use' && block.name === 'open_page') {
                action = { type: 'open_page', page: block.input.page };

                // If Claude only returned a tool call with no text, send a follow-up
                // to get an actual text response alongside the navigation
                if (response.stop_reason === 'tool_use' && !reply) {
                    const followUp = [...trimmedMessages,
                        { role: 'assistant', content: response.content },
                        { role: 'user', content: [{ type: 'tool_result', tool_use_id: block.id, content: 'Navigation pending user confirmation. Now also provide a helpful text response — if the user asked about coding, write Luau code. If they asked to navigate, briefly confirm the page will open.' }] }
                    ];
                    const followResponse = await client.messages.create({
                        model: 'claude-sonnet-4-20250514',
                        max_tokens: 2048,
                        system: system || 'You are a helpful coding assistant.',
                        messages: followUp
                    });
                    for (const fb of followResponse.content) {
                        if (fb.type === 'text') reply += fb.text;
                    }
                }
            }
        }

        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ reply, action }));
    } catch (err) {
        const status = err?.status || 500;
        // Don't leak internal error details — return safe messages only
        let safeMsg = 'Something went wrong. Please try again.';
        if (status === 401) safeMsg = 'Invalid API key. Check your key and try again.';
        else if (status === 429) safeMsg = 'Claude API rate limit reached. Wait a moment and try again.';
        else if (status === 400) safeMsg = 'Bad request. Check your input.';

        res.statusCode = status >= 400 && status < 600 ? status : 500;
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ error: safeMsg }));
    }
};
