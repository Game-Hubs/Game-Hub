---
name: setup-leaderboard
description: Build a leaderboard system with leaderstats and global rankings in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: stat names]
---

Set up a leaderboard system in the currently open Roblox Studio place.

## Step 1: Ask about the leaderboard

Use AskUserQuestion:

**Question 1 — Stats to Track** (multiSelect: true)
- `Coins / Cash` — Currency on the leaderboard
- `Kills / Deaths / KDR` — Combat stats
- `Wins / Losses` — Round-based stats
- `Level / XP` — Progression stats

**Question 2 — Leaderboard Type** (multiSelect: true)
- `Leaderstats (tab list)` — Default Roblox player list stats
- `Global top players board` — A physical board in-game showing top 100
- `Weekly/daily reset board` — Leaderboard that resets on a schedule
- `Team/group leaderboard` — Track team scores

**Question 3 — Data Persistence** (multiSelect: false)
- `Use existing DataStore (Recommended)` — Connect to a PlayerDataManager if it exists
- `Create new DataStore` — Set up a dedicated leaderboard DataStore
- `No persistence` — Stats reset each server (for minigames)
- `OrderedDataStore` — Use OrderedDataStore for global rankings

**Question 4 — Display Features** (multiSelect: true)
- `Stat icons` — Show icons next to stat names
- `Color-coded ranks` — Top 3 players get gold/silver/bronze
- `Auto-refresh` — Global board updates every 30 seconds
- `Player profile on click` — Click a name to see their full stats

Wait for answers before proceeding.

## Step 2: Create leaderstats

If leaderstats selected, create a Script in `ServerScriptService` that:
1. On `PlayerAdded`: creates a `leaderstats` Folder in the player
2. Adds IntValue/NumberValue for each selected stat
3. Loads values from DataStore if persistence is enabled
4. Updates leaderstats when data changes

## Step 3: Create global leaderboard

If global board selected:
1. Create a physical Part in workspace (a dark board model)
2. Add a SurfaceGui with a scrollable frame
3. Create a Script that reads from OrderedDataStore
4. Populates the board with top 100 players (name + score)
5. Auto-refreshes on the selected interval
6. If color-coded: top 3 get special colors

## Step 4: Create the OrderedDataStore handler

If OrderedDataStore or global board selected:
1. Create a ModuleScript `LeaderboardService` in `ServerScriptService`
2. On player leave / periodic save: write the player's score to the OrderedDataStore
3. Implement `getTopPlayers(count)` — returns sorted list
4. If weekly reset: use a DataStore key that includes the week number

## Step 5: Create update API

Create a ModuleScript `LeaderboardAPI` in `ServerScriptService` that other scripts can require:
- `addStat(player, statName, amount)` — increment a stat
- `setStat(player, statName, value)` — set a stat directly
- `getStat(player, statName)` — get current value

## Step 6: Verify

List all created scripts. Remind the user:
- OrderedDataStore only stores integers — no decimals
- Global boards have rate limits, don't refresh too often
- Enable "Studio Access to API Services" in Game Settings to test DataStores
