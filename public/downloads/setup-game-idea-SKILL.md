---
name: setup-game-idea
description: Generate a full Roblox game concept with mechanics, systems, and a development roadmap
disable-model-invocation: true
allowed-tools: AskUserQuestion
argument-hint: [optional: genre or theme]
---

Generate a complete, original Roblox game idea with detailed mechanics, systems, monetization, and a step-by-step development plan.

## Step 1: Ask about preferences

Use AskUserQuestion to ask the user about what kind of game they want:

**Question 1 — Genre** (multiSelect: false)
- `Adventure / Exploration` — Open world, quests, story-driven
- `Combat / PvP` — Fighting, battle royale, arena
- `Simulator` — Tycoon, clicker, farming, grinding
- `Obby / Parkour` — Obstacle courses, platforming
- `Horror / Survival` — Scary atmosphere, resource management
- `Social / Roleplay` — Hangout, roleplay, life sim
- `Puzzle / Strategy` — Brain teasers, tower defense, tactics
- `Surprise me` — Generate a random genre mashup

**Question 2 — Player Count** (multiSelect: false)
- `Solo` — Single-player focused experience
- `Co-op (2-4 players)` — Small group teamwork
- `Multiplayer (5-20)` — Medium lobbies, competitive or cooperative
- `MMO-style (20+)` — Large servers, persistent world
- `Any` — Design for flexible player count

**Question 3 — Complexity** (multiSelect: false)
- `Simple & Quick` — Can be built in a weekend, minimal systems
- `Medium` — A few interconnected systems, 1-2 weeks of work
- `Complex` — Full game with multiple systems, progression, and polish
- `Ambitious` — Large-scale project with deep mechanics

**Question 4 — What matters most?** (multiSelect: true)
- `Unique core mechanic` — A gameplay hook no other game has
- `Replay value` — Players keep coming back
- `Monetization` — Clear path to earning Robux
- `Visual style` — Distinctive look and feel
- `Social features` — Players interact, trade, team up
- `Competitive` — Ranked, leaderboards, tournaments
- `Story / Lore` — Rich world with narrative

Wait for all answers before proceeding.

## Step 2: Generate the game concept

Based on the user's answers, create a complete game concept document with these sections:

### Game Title
- Come up with 3 title options (creative, memorable, Roblox-friendly)
- The user can pick one or request more

### Elevator Pitch
- One paragraph (2-3 sentences) describing the game to someone who's never heard of it
- This should be exciting and make someone want to play immediately

### Core Gameplay Loop
- Describe the minute-to-minute gameplay — what does the player DO?
- Define the core loop: Action > Reward > Progression > Repeat
- Explain what makes it fun and what keeps players engaged
- Include a "first 5 minutes" walkthrough of a new player's experience

### Key Mechanics (3-5)
For each mechanic:
- Name and description
- How it works technically (briefly)
- Why it's fun
- Example scenario

### Progression System
- How do players get stronger/unlock things?
- What are the milestones? (levels, zones, abilities, items)
- Early game vs mid game vs end game content
- Prestige/rebirth system if applicable

### Monetization Plan
- Game Passes (3-5 ideas with suggested Robux prices)
- Developer Products (consumable purchases)
- Premium benefits
- Estimated daily revenue potential at 100/500/1000 concurrent players

### Map / World Design
- Describe the game world layout
- List 4-6 distinct areas/zones with themes
- How players navigate between areas
- Any special locations (shops, arenas, secret areas)

### Social Features
- How do players interact?
- Trading, parties, guilds/teams, chat features
- Co-op or competitive elements

### Unique Selling Point
- What makes this game different from every other Roblox game?
- Why would a player choose THIS game over competitors?
- What's the "wow factor"?

## Step 3: Create a development roadmap

Break the game into buildable phases:

### Phase 1: Prototype (MVP)
- List the absolute minimum features to test the core loop
- 5-8 specific tasks
- Goal: "Is this fun?"

### Phase 2: Core Systems
- List the systems needed for a playable alpha
- 8-12 specific tasks
- Goal: "Can players progress?"

### Phase 3: Content & Polish
- List content additions and polish tasks
- 8-12 specific tasks
- Goal: "Would players stay?"

### Phase 4: Launch & Monetization
- Marketing, monetization, and launch prep
- 5-8 specific tasks
- Goal: "Ready for players"

### Skills to Use
List which Game-Hub Claude Code skills would help build this game:
- `/setup-datastore` for saving player data
- `/setup-combat` if combat is involved
- `/setup-shop` if there's a shop
- `/setup-inventory` if players collect items
- `/setup-leaderboard` if there are rankings
- `/setup-lobby` if there are rounds
- `/setup-vip` for monetization
- `/setup-cmdr` for admin commands

## Step 4: Ask for feedback

Use AskUserQuestion to ask:

**Question — What next?** (multiSelect: false)
- `Love it — start building!` — Begin Phase 1 with Claude Code skills
- `Tweak it` — I want to change some aspects
- `New idea` — Generate a completely different concept
- `Save it` — Just save this document for later

If they want tweaks, ask what they'd change and regenerate the relevant sections.
If they want to start building, list the skills they should run first and in what order.
