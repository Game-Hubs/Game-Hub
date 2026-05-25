---
name: setup-datastore
description: Set up a full PlayerData save system with DataStoreService in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: data fields]
---

Set up a complete PlayerData save system in the currently open Roblox Studio place.

## Step 1: Ask what data to save

Use AskUserQuestion to ask the user what player data they want to save. Ask up to 4 questions at once:

**Question 1 — Core Data** (multiSelect: true)
- `Coins / Cash` — Currency system
- `Level / XP` — Leveling system
- `Wins / Losses / Kills / Deaths` — Stats tracking
- `Settings` — Player settings (music volume, etc.)

**Question 2 — Advanced Data** (multiSelect: true)
- `Inventory` — List of owned items
- `Equipped Items` — Currently equipped gear/cosmetics
- `Quests / Missions` — Quest progress tracking
- `Custom` — Let me specify my own fields

**Question 3 — Save Options** (multiSelect: false)
- `Auto-save every 60s (Recommended)` — Periodic auto-save with 60 second interval
- `Auto-save every 30s` — More frequent, uses more DataStore budget
- `Save on leave only` — Only saves when the player leaves
- `Manual save only` — Only save when your code calls the save function

**Question 4 — Extra Features** (multiSelect: true)
- `Session locking` — Prevent data duplication from multiple servers
- `Data validation` — Validate data types before saving
- `Backup system` — Save to a backup DataStore periodically
- `Leaderstats display` — Show selected stats on the leaderboard

Wait for answers before proceeding. If user selected "Custom", ask what fields they want.

## Step 2: Create the DataStore module

Create a ModuleScript `PlayerDataManager` in `ServerScriptService` that:

1. Uses `DataStoreService:GetDataStore("PlayerData_v2")`
2. Defines a `DEFAULT_DATA` template with all selected fields and sensible defaults
3. Implements `loadData(player)` — loads with pcall, retries up to 3 times, falls back to defaults
4. Implements `saveData(player)` — saves with pcall, retries up to 3 times
5. Implements `getData(player)` — returns cached data for a player
6. Implements `updateData(player, key, value)` — updates a single field
7. If auto-save selected: runs a loop that saves all players periodically
8. If session locking selected: uses UpdateAsync with a session lock key
9. If data validation selected: validates types match DEFAULT_DATA before saving
10. If backup selected: saves to a separate "PlayerData_Backup" store every 5 minutes

## Step 3: Create the server script

Create a Script in `ServerScriptService` that:
1. Requires `PlayerDataManager`
2. Connects `Players.PlayerAdded` to load data
3. Connects `Players.PlayerRemoving` to save data
4. Connects `game:BindToClose` to save all players on shutdown
5. If leaderstats selected: creates leaderstats folder with IntValue/StringValue for selected stats

## Step 4: Create helper API

Create a ModuleScript `DataAPI` in `ReplicatedStorage` that provides:
- Remote functions for the client to read their own data (read-only)
- Server-side functions for other scripts to get/set player data

## Step 5: Verify

List all created scripts and their locations. Remind the user:
- Test in Studio with Play Solo first to verify saving/loading
- Check the Output window for any DataStore errors
- DataStore requests have rate limits — don't save too frequently
- Data won't persist in Studio test mode unless you enable Studio Access to API Services in Game Settings

## Important Notes
- Always use `pcall` around DataStore calls
- Always implement retries for failed requests
- Always save on `PlayerRemoving` AND `BindToClose`
- Use `UpdateAsync` instead of `SetAsync` when session locking is enabled
- Create ALL scripts via `mcp__Roblox_Studio__run_code`
