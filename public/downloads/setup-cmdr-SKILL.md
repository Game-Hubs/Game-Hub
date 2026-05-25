---
name: setup-cmdr
description: Set up Cmdr (evaera/Cmdr) admin command framework in Roblox Studio
disable-model-invocation: true
allowed-tools: mcp__Roblox_Studio__run_code, mcp__Roblox_Studio__insert_model, AskUserQuestion
argument-hint: [optional: command list]
---

Set up the Cmdr admin command framework in the currently open Roblox Studio place.

## Step 1: Ask the user which commands they want

Use the AskUserQuestion tool to let the user pick commands. Since AskUserQuestion supports max 4 options per question and multiSelect, split the commands into category-based questions. Ask all questions at once (up to 4 questions per call):

**Question 1 — Player Commands** (multiSelect: true)
- `kick / ban / kill` — Kick, ban, or kill players
- `heal / respawn` — Heal or force respawn players
- `freeze / unfreeze` — Freeze or unfreeze players
- `tp / bring` — Teleport to or bring players

**Question 2 — Server Commands** (multiSelect: true)
- `announce` — Server-wide announcements
- `shutdown` — Shutdown the server
- `lock / unlock` — Lock or unlock the server
- `fly` — Toggle flight for players

**Question 3 — Fun/Utility Commands** (multiSelect: true)
- `speed / jumppower` — Set walkspeed or jump power
- `god / ungod` — Toggle invincibility
- `invisible / visible` — Toggle visibility
- `explode / ff / unff` — Explode, forcefield, remove forcefield

**Question 4 — Admin Authorization** (multiSelect: false)
- `By UserId` — Provide specific admin user IDs
- `By Group Rank` — Use group ID and minimum rank
- `Both` — UserId list + group rank fallback

Wait for answers before proceeding. If the user selects "Other" for any command question, ask them what custom commands they want.

## Step 2: Install Cmdr

Use the Roblox Studio MCP tools to set up Cmdr. Run code to:

1. Create a folder `Cmdr` in `ReplicatedStorage`
2. Create `CmdrClient` (ModuleScript) in `ReplicatedStorage.Cmdr` — this is the client-side Cmdr module
3. Create `CmdrServer` (Script) in `ServerScriptService` — this initializes Cmdr on the server
4. Create a `Commands` folder inside `ServerScriptService` for server command definitions
5. Create a `Commands` folder inside `ReplicatedStorage.Cmdr` for shared command definitions

The server initialization script should:
- Require and set up Cmdr
- Register the selected default commands
- Set up admin authorization based on the user's choice from Step 1

## Step 3: Create the selected commands

For each command the user selected, create two modules:
1. **Definition** (shared, in `ReplicatedStorage.Cmdr.Commands`) — defines the command name, description, args
2. **Server handler** (in `ServerScriptService.Commands`) — the server-side execution logic

Each command definition follows this pattern:
```lua
return {
    Name = "commandname",
    Aliases = {"alias"},
    Description = "What it does",
    Group = "Admin",
    Args = {
        {
            Type = "player",
            Name = "target",
            Description = "Target player",
        },
    },
}
```

Each server handler follows this pattern:
```lua
return function(context, target)
    -- command logic here
end
```

## Step 4: Set up authorization

Based on the user's answer from Question 4:

**By UserId:** Ask the user for their admin UserIds using AskUserQuestion or just ask in chat. Create the auth hook checking against a table of IDs.

**By Group Rank:** Ask for group ID and minimum rank. Create the auth hook using GroupService.

**Both:** Combine both checks (allow if either matches).

## Step 5: Verify

After setup, list all files created and confirm Cmdr is ready. Remind the user to:
- Publish and test in a live server (Cmdr requires client-server communication)
- Commands won't work in Studio solo test mode for some features

## Important Notes
- Create ALL scripts via `mcp__Roblox_Studio__run_code` using `Instance.new("ModuleScript")` / `Instance.new("Script")` etc.
- Set `.Source` for each script with the full Lua code
- Make sure to handle the Cmdr require chain properly — Cmdr uses a specific module loading pattern
- Since we can't install the full Cmdr package via MCP, implement a lightweight custom command framework that follows Cmdr's API patterns (command definitions + server handlers + client activation via chat or keybind)
