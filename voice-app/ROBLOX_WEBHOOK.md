# Roblox Donation → Voice Pro Webhook Setup

When someone buys a donation Developer Product in the Roblox donation hub, you want their userId auto-added to the Voice Changer Pro allowlist. Here's how.

## 1. Generate a shared secret

Pick a long random string. Set it as an env var on Vercel:

```
ROBLOX_GRANT_SECRET=<paste-the-random-string-here>
```

Don't commit this anywhere. The Roblox game and the GameHubs API both know it; nobody else.

## 2. Update your in-Roblox `ProcessReceipt` handler

In your donation place (Roblox place id `132517408476944`), find the script that calls `MarketplaceService:ProcessReceipt`. Add an HTTP POST after granting the in-game thank-you so the website knows too:

```lua
local HttpService = game:GetService("HttpService")

local function notifyVoicePro(userId)
    local ok, err = pcall(function()
        HttpService:RequestAsync({
            Url = "https://gamehubsofficial.com/api/voice-access?action=webhook-grant",
            Method = "POST",
            Headers = {
                ["Content-Type"] = "application/json",
                ["x-roblox-secret"] = "<paste-the-same-random-string-here>"
            },
            Body = HttpService:JSONEncode({ userId = tostring(userId) })
        })
    end)
    if not ok then warn("[VoicePro grant] " .. tostring(err)) end
end

-- Inside your ProcessReceipt handler, after a successful purchase:
notifyVoicePro(receiptInfo.PlayerId)
```

You also need HTTP requests enabled in your game: **Game Settings → Security → Allow HTTP Requests = ON**.

## 3. Verify

1. Donate any amount as a test account
2. Check the admin Voice Pro tab on the website
3. The test account's userId should appear in the "Currently granted" list

If it doesn't:
- Check the Roblox script output window for `[VoicePro grant]` errors
- Check Vercel logs for `/api/voice-access?action=webhook-grant` requests
- Confirm the shared secret matches on both sides exactly (no leading/trailing whitespace)
