# Patreon "Link Account" — Setup Steps

When done, your Patreon supporters can click **Link Patreon** on `/supporters`, authorize once, and automatically receive their orb-claim eligibility with tier matched to their pledge amount.

## 1. Register the OAuth client on Patreon

1. Go to https://www.patreon.com/portal/registration/register-clients while logged in as your creator account (`gamehubsofficial`).
2. Click **Create Client**.
3. Fill in:
   - **App Name**: `Game - Hub`
   - **App Description**: `Links Patreon supporters to the Game - Hub Supporter Constellation`
   - **App Category**: `Other`
   - **Author Name**: Your name
   - **App URL**: `https://gamehubsofficial.com`
   - **Redirect URI**: `https://gamehubsofficial.com/auth/patreon/callback`
   - (Add a second redirect for local dev: `http://localhost:3000/auth/patreon/callback`)
   - **Scopes needed**: `identity`, `identity[email]` (optional), `identity.memberships`
4. Save and copy the **Client ID** and **Client Secret** that appear.

## 2. Set the env vars

On Vercel:

```bash
vercel env add PATREON_CLIENT_ID production
# paste Client ID

vercel env add PATREON_CLIENT_SECRET production --sensitive
# paste Client Secret
```

Locally — append to your `.env`:

```
PATREON_CLIENT_ID=<paste-here>
PATREON_CLIENT_SECRET=<paste-here>
```

## 3. Define your tiers on Patreon

The code maps **monthly pledge amount** to orb tier — Patreon tier *names* don't matter, only the amount cents:

| Patreon pledge | Orb tier | Orb color | Orb size |
|---|---|---|---|
| $1.00 – $4.99/month | **Bronze** | #cd7f32 | small |
| $5.00 – $9.99/month | **Silver** | #c0c0c0 | medium |
| $10.00+/month | **Gold** | #ffd700 | large |

If you want different thresholds, edit `amountToTier()` in `api/patreon-auth.js` and `patreonAmountToTier()` in `server.js`.

## 4. Test the flow

1. Sign in via Roblox on the site (`/auth/login`).
2. Go to `/supporters` → click **Link Patreon**.
3. Authorize on patreon.com — you'll come back to `/supporters`.
4. If you're an active patron of `gamehubsofficial`, a green banner shows "✓ Patreon linked — you're a ___ supporter" and the Claim button activates.
5. If you're not, a red banner explains why ("No active Game - Hub pledge found…").

## 5. Redeploy

```bash
vercel --prod
```

The env vars take effect on next cold start (or immediately after redeploy).

## Notes

- The OAuth client is owned by your creator account, so the API only returns memberships to **your** campaign — no extra filtering needed.
- Membership status refreshes whenever a supporter re-clicks **Link Patreon** (the same endpoint re-runs the check). They can do this monthly to re-verify their pledge.
- Webhook-driven auto-revoke (when a supporter cancels) is not implemented in BETA — manual admin revoke via the admin panel covers that case for now. Add a Patreon webhook → `/api/voice-access?action=webhook-grant`-style endpoint in v0.2.
