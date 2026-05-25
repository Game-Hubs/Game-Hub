---
name: setup-shop
description: Create an in-game shop system with GUI and server validation in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: shop type]
---

Set up a complete in-game shop system in the currently open Roblox Studio place.

## Step 1: Ask about the shop

Use AskUserQuestion to ask the user about their shop setup:

**Question 1 — Shop Type** (multiSelect: false)
- `Item Shop` — Buy items (swords, tools, cosmetics)
- `Upgrade Shop` — Buy stat upgrades (speed, damage, health)
- `Both` — Items and upgrades in separate tabs
- `Custom` — Let me describe what I want

**Question 2 — Currency** (multiSelect: false)
- `Coins (in-game earned)` — Use an in-game currency
- `Robux (Developer Products)` — Real money purchases
- `Both` — Some items cost coins, some cost Robux
- `Multiple currencies` — More than one in-game currency

**Question 3 — Shop GUI Style** (multiSelect: false)
- `Grid layout (Recommended)` — Items in a scrollable grid with icons
- `List layout` — Vertical list with details
- `Category tabs` — Grid with category tabs at the top
- `NPC dialog` — Talk to an NPC to open the shop

**Question 4 — Features** (multiSelect: true)
- `Item previews` — Show item details on hover/click
- `Sale/discount system` — Support for limited-time sales
- `Stock limits` — Items can sell out
- `Purchase confirmation` — "Are you sure?" dialog before buying

Wait for answers before proceeding.

## Step 2: Create the item database

Create a ModuleScript `ShopItems` in `ReplicatedStorage` containing:
- A table of all shop items with: id, name, description, price, currency, category, icon (asset ID placeholder)
- Include 3-5 example items based on the shop type chosen
- Add comments showing how to add more items

## Step 3: Create the server handler

Create a Script `ShopHandler` in `ServerScriptService` that:
1. Creates RemoteEvents: `PurchaseItem`, `GetShopData`
2. Validates all purchases server-side (check currency, check if already owned, check stock)
3. Deducts currency from player data
4. Grants the item (adds to inventory/applies upgrade)
5. If Robux selected: implements `MarketplaceService:PromptProductPurchase` and `ProcessReceipt`
6. Fires back success/failure to the client
7. If stock limits: tracks remaining stock per item

## Step 4: Create the shop GUI

Create a ScreenGui `ShopGui` in `StarterGui` with:
1. A main frame (centered, dark themed, rounded corners)
2. Title bar with shop name and close button
3. Scrollable item container with the chosen layout style
4. Item template: icon, name, price, buy button
5. If category tabs: tab buttons at the top that filter items
6. If item previews: detail panel showing full description
7. If purchase confirmation: confirmation dialog overlay
8. Toggle button to open/close the shop (or NPC ClickDetector/ProximityPrompt)

## Step 5: Create the client script

Create a LocalScript inside the ShopGui that:
1. Populates the GUI from the `ShopItems` module
2. Handles buy button clicks — fires `PurchaseItem` remote
3. Listens for responses and updates the GUI
4. Handles open/close animations
5. Updates item availability based on player's owned items
6. If sale system: checks for active sales and shows discounted prices

## Step 6: Verify

List all created scripts and remind the user to:
- Add real item icons (ImageLabel asset IDs)
- Connect to their DataStore system for currency/inventory
- Test purchases in a live server
- Add more items to the `ShopItems` module
