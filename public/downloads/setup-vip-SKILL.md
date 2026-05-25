---
name: setup-vip
description: Add a Game Pass and VIP perks system with MarketplaceService in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: perk types]
---

Set up a VIP/Game Pass perks system in the currently open Roblox Studio place.

## Step 1: Ask about the VIP system

Use AskUserQuestion:

**Question 1 — Pass Types** (multiSelect: true)
- `VIP Pass` — General VIP with multiple perks
- `2x Coins / XP` — Double earnings multiplier
- `Speed Boost` — Permanent walkspeed increase
- `Custom pass` — Let me describe my own pass

**Question 2 — VIP Perks** (multiSelect: true)
- `VIP chat tag` — Special name tag/color in chat
- `VIP nameplate` — Overhead display showing VIP status
- `Exclusive area` — VIP-only zone in the game
- `Extra inventory slots` — More storage for VIP players

**Question 3 — Monetization Extras** (multiSelect: true)
- `Developer Products (consumable)` — Coin packs, instant boosts
- `Premium (Roblox Premium) benefits` — Bonus for Premium subscribers
- `Daily rewards boost` — VIP players get better daily rewards
- `No ads / skip wait` — Remove wait times for VIP

**Question 4 — How to get Game Pass IDs** (multiSelect: false)
- `I have my Game Pass IDs ready` — User will provide IDs
- `I need to create them first` — Show instructions for creating Game Passes
- `Use placeholder IDs for now` — Set up with dummy IDs to replace later
- `Use Developer Products instead` — Use dev products, not game passes

Wait for answers. If user has IDs ready, ask for them. If they need to create passes, explain the process on the Roblox Creator Hub.

## Step 2: Create the Game Pass checker

Create a ModuleScript `GamePassService` in `ServerScriptService`:
1. Define a config table mapping pass names to Game Pass IDs
2. `hasPass(player, passName)` — checks if player owns the game pass using `MarketplaceService:UserOwnsGamePassAsync`
3. `getPlayerPasses(player)` — returns list of all owned passes
4. Cache results to avoid repeated API calls
5. Listen for `MarketplaceService.PromptGamePassPurchaseFinished` to update cache on purchase
6. Fire RemoteEvent to client when pass status changes

## Step 3: Create perk handlers

For each selected perk, create the implementation:

**VIP chat tag:** Hook into `Players.PlayerAdded`, set `Player.Team` or use `TextChatService` to add a VIP prefix/color

**VIP nameplate:** Create a BillboardGui above VIP players' heads showing a "VIP" badge with special styling

**2x Coins/XP:** Create a multiplier system in the reward code — `getMultiplier(player)` returns 2 if VIP, 1 otherwise

**Speed boost:** On `CharacterAdded`, check VIP status and set `Humanoid.WalkSpeed` to boosted value

**Exclusive area:** Create an invisible wall/barrier that checks VIP status on touch, only lets VIP players through

**Extra inventory slots:** Modify inventory limit based on VIP status

## Step 4: Create Developer Products (if selected)

Create a Script `ProductHandler` in `ServerScriptService`:
1. Define products: `{ productId, name, handler }`
2. Implement `MarketplaceService.ProcessReceipt`
3. Each product has a handler function (e.g., add 1000 coins, give a boost)
4. Grant the product and return `PurchaseGranted`
5. Handle edge cases (player leaves during purchase)

## Step 5: Create VIP purchase prompts

Create a ScreenGui `VIPShop` in `StarterGui`:
1. A button to open the VIP shop
2. Display each available pass with: name, description, perks list, price
3. "Buy" button that calls `MarketplaceService:PromptGamePassPurchase`
4. Shows "Owned" badge on already-purchased passes
5. If dev products: show consumable products with buy buttons

## Step 6: Create Premium benefits (if selected)

Add to the GamePassService:
1. Check `player.MembershipType == Enum.MembershipType.Premium`
2. Apply Premium-specific bonuses
3. Listen for `Players.PlayerMembershipChanged` to handle upgrades mid-session

## Step 7: Verify

List all created scripts. Remind the user:
- Create actual Game Passes on the Roblox Creator Hub and replace placeholder IDs
- Game Pass purchases are permanent — test with a separate account
- Developer Products are consumable — can be bought multiple times
- Test in a live server (MarketplaceService doesn't work in Studio solo mode)
- Set prices on the Creator Hub, not in code
