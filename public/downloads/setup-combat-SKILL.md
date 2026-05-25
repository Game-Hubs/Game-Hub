---
name: setup-combat
description: Set up a combat system with health bars, damage, and respawning in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: combat style]
---

Set up a combat system in the currently open Roblox Studio place.

## Step 1: Ask about the combat system

Use AskUserQuestion:

**Question 1 — Combat Style** (multiSelect: false)
- `Melee` — Swords, fists, close-range combat
- `Ranged` — Guns, bows, projectiles
- `Both melee + ranged` — Mix of weapons
- `Ability-based` — Special powers/skills with cooldowns

**Question 2 — Core Features** (multiSelect: true)
- `Health bar UI` — Custom health bar above default
- `Damage numbers` — Floating damage text on hit
- `Knockback` — Push players back on hit
- `Hit effects` — Visual/sound effects on hit

**Question 3 — Advanced Features** (multiSelect: true)
- `Combo system` — Chain attacks for bonus damage
- `Blocking / Parry` — Defend against attacks
- `Critical hits` — Random chance for extra damage
- `Stamina system` — Attacks cost stamina

**Question 4 — Respawn** (multiSelect: false)
- `Instant respawn at spawn` — Die and respawn immediately
- `Timed respawn (3-5 seconds)` — Wait before respawning
- `Spectate then respawn` — Watch other players while waiting
- `No respawn (elimination)` — Dead players are out until round ends

Wait for answers before proceeding.

## Step 2: Create the combat module

Create a ModuleScript `CombatManager` in `ServerScriptService`:
1. `dealDamage(attacker, target, amount)` — applies damage with validation
2. `isAlive(player)` — check if player is alive
3. Prevents self-damage
4. Prevents damage to same team (if teams exist)
5. If knockback: applies velocity to target's HumanoidRootPart
6. If critical hits: random chance (configurable %) for 2x damage
7. If stamina: tracks stamina per player, attacks cost stamina, regenerates over time
8. Fires RemoteEvents to clients for UI updates and effects
9. Tracks kill/death stats

## Step 3: Create weapons

Based on combat style selected:

**Melee:** Create a Tool in ServerStorage with:
- Handle part with hitbox
- Server Script: detects Touched during swing animation, calls CombatManager.dealDamage
- If combo: tracks swing count, increases damage for consecutive hits
- If blocking: alternate click to block, reduces incoming damage

**Ranged:** Create a Tool in ServerStorage with:
- Handle part (gun/bow model)
- LocalScript: handles aiming, fires RemoteEvent on click
- Server Script: raycasts from camera, validates hit, calls CombatManager.dealDamage
- Ammo system with reload

**Abilities:** Create a ModuleScript `AbilitySystem`:
- Define abilities: name, damage, cooldown, range, effect
- LocalScript: ability hotkeys (Q, E, R, F)
- Server validation and execution

## Step 4: Create the health bar UI

If health bar selected, create a ScreenGui `CombatUI` in `StarterGui`:
1. Health bar frame (bottom or top of screen)
2. Gradient fill that changes color (green > yellow > red)
3. Health text (current / max)
4. If stamina: stamina bar below health bar
5. If abilities: cooldown indicators for each ability
6. LocalScript that updates bars from Humanoid.Health changes

## Step 5: Create damage effects

If damage numbers selected:
- Create a LocalScript that listens for damage events
- Spawns a BillboardGui with TextLabel showing the damage number
- Animates it floating up and fading out
- Critical hits show larger, different colored numbers

If hit effects selected:
- Flash the target's character red briefly
- Play a hit sound
- Spawn a small particle effect at the hit point

## Step 6: Create respawn handler

Based on respawn choice:
- Create a Script `RespawnHandler` in `ServerScriptService`
- Implements the selected respawn behavior
- If timed: shows countdown on client before respawning
- If spectate: enables a spectate camera system
- If elimination: tracks alive players, fires event when only 1 remains

## Step 7: Verify

List all created scripts. Remind the user:
- Add actual weapon models/meshes in Studio
- Tune damage values, cooldowns, and stamina costs in the config sections
- Test with 2+ players in local server
- Connect to DataStore for persistent kill/death tracking
