---
name: setup-inventory
description: Build an inventory system with GUI and DataStore saving in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: inventory type]
---

Set up an inventory system in the currently open Roblox Studio place.

## Step 1: Ask about the inventory

Use AskUserQuestion:

**Question 1 — Item Types** (multiSelect: true)
- `Weapons / Tools` — Swords, guns, pickaxes
- `Armor / Cosmetics` — Hats, skins, outfits
- `Consumables` — Potions, food, boosts
- `Materials / Resources` — Wood, stone, ore (stackable)

**Question 2 — Inventory Features** (multiSelect: true)
- `Equip system` — Players can equip/unequip items
- `Item stacking` — Stack multiples of the same item
- `Item rarity` — Common, Rare, Epic, Legendary tiers
- `Inventory limit` — Max number of items/slots

**Question 3 — GUI Style** (multiSelect: false)
- `Grid slots (Recommended)` — Classic grid inventory like Minecraft
- `List view` — Scrollable list with item details
- `Hotbar + backpack` — Bottom hotbar with expandable backpack
- `Category tabs` — Separate tabs per item type

**Question 4 — Persistence** (multiSelect: false)
- `Save with DataStore (Recommended)` — Persists between sessions
- `Connect to existing PlayerDataManager` — Use existing data system
- `No saving` — Inventory resets each session
- `Custom` — Let me describe my setup

Wait for answers before proceeding.

## Step 2: Create the item database

Create a ModuleScript `ItemDatabase` in `ReplicatedStorage`:
- Define item template: `{ id, name, description, type, rarity, stackable, maxStack, icon, stats }`
- Include 4-6 example items based on selected types
- If rarity: define rarity colors and labels
- Add helper functions: `getItem(id)`, `getItemsByType(type)`

## Step 3: Create the server inventory manager

Create a ModuleScript `InventoryManager` in `ServerScriptService`:
1. Manages each player's inventory as a table of `{ itemId, quantity, slot }`
2. `addItem(player, itemId, quantity)` — adds item, handles stacking
3. `removeItem(player, itemId, quantity)` — removes item
4. `hasItem(player, itemId)` — check ownership
5. `getInventory(player)` — returns full inventory
6. `equipItem(player, itemId)` / `unequipItem(player, itemId)` — if equip system selected
7. If inventory limit: checks slot count before adding
8. Saves/loads from DataStore or existing PlayerDataManager
9. Creates RemoteEvents for client communication

## Step 4: Create the inventory GUI

Create a ScreenGui `InventoryGui` in `StarterGui`:
1. Main frame with chosen layout style
2. Item slot template: icon, quantity badge, rarity border color
3. If equip system: equipped slots section at the top
4. If categories: tab buttons to filter by type
5. Item detail panel: shows name, description, stats, equip/drop buttons
6. Toggle button (backpack icon) to open/close
7. If hotbar: bottom bar with quick-access slots

## Step 5: Create the client script

Create a LocalScript inside the InventoryGui:
1. Requests inventory data from server on load
2. Populates slots from data
3. Handles drag-and-drop or click-to-select
4. Fires RemoteEvents for equip/unequip/drop
5. Updates in real-time when items are added/removed
6. If rarity: applies color borders (grey/green/purple/gold)

## Step 6: Create the equip handler (if selected)

Create a Script `EquipHandler` in `ServerScriptService`:
1. When item equipped: clones the tool/accessory from a folder and gives to player
2. When unequipped: removes the tool/accessory
3. Handles character respawning (re-equip on respawn)
4. Limits equipped items (e.g., 1 weapon + 1 armor)

## Step 7: Verify

List all created scripts. Remind the user:
- Add actual tool models/accessories to a folder in ServerStorage
- Set real icon asset IDs in the ItemDatabase
- Test adding/removing items via the server console
- Connect shop system to inventory for purchases
