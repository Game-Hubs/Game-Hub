#!/usr/bin/env python3
"""
Release helper for the Voice Changer desktop app.

Usage:
  python scripts/release-voice-app.py            # rebuild current version (e.g. for re-publish)
  python scripts/release-voice-app.py patch      # 0.1.0 -> 0.1.1
  python scripts/release-voice-app.py minor      # 0.1.x -> 0.2.0
  python scripts/release-voice-app.py major      # 0.x.x -> 1.0.0
  python scripts/release-voice-app.py 0.2.0-beta # set explicit version

What it does:
  1. (Optionally) bumps the version in voice-app/package.json
  2. Runs `npm run build:win` in voice-app/
  3. Computes SHA-256 + file size
  4. Creates a GitHub Release on Game-Hubs/Game-Hub with the .exe attached
     (uses `gh release create`; requires `gh auth login` once)
  5. Updates voice.html with the new GitHub download URL, version, size, and hash
  6. Prints a deploy reminder (does NOT auto-deploy)

Note: We no longer host the .exe on Vercel — too big, slow deploys, and Chrome
flags direct .exe downloads from new domains. GitHub Releases has better
reputation and unlimited asset size.
"""
import sys, os, re, json, shutil, subprocess, hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_APP = ROOT / "voice-app"
DOWNLOADS = ROOT / "public" / "downloads"
VOICE_HTML = ROOT / "public" / "voice.html"
PKG_JSON = VOICE_APP / "package.json"

def die(msg):
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)

def bump(current, kind):
    parts = current.split("-", 1)
    suffix = "-" + parts[1] if len(parts) > 1 else ""
    nums = [int(x) for x in parts[0].split(".")]
    while len(nums) < 3:
        nums.append(0)
    major, minor, patch = nums[0], nums[1], nums[2]
    if kind == "patch":
        patch += 1
    elif kind == "minor":
        minor += 1; patch = 0
    elif kind == "major":
        major += 1; minor = 0; patch = 0
    else:
        die(f"Unknown bump kind: {kind}")
    return f"{major}.{minor}.{patch}{suffix}"

def resolve_version(arg, current):
    if arg is None:
        return current
    if arg in ("patch", "minor", "major"):
        return bump(current, arg)
    if not re.match(r"^\d+\.\d+\.\d+(-[\w.]+)?$", arg):
        die(f"Invalid version string: {arg}")
    return arg

def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else None

    # 1. Read current version, decide target version
    pkg = json.loads(PKG_JSON.read_text(encoding="utf-8"))
    current = pkg["version"]
    target = resolve_version(arg, current)
    print(f"Current version: {current}")
    print(f"Target version:  {target}")

    if target != current:
        pkg["version"] = target
        PKG_JSON.write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")
        print(f"  -> bumped voice-app/package.json")

    # 2. Build
    print(f"\nBuilding Windows installer (this takes a few minutes)...")
    dist = VOICE_APP / "dist"
    if dist.exists():
        shutil.rmtree(dist)
    r = subprocess.run(["npm", "run", "build:win"], cwd=VOICE_APP, shell=True)
    if r.returncode != 0:
        die("electron-builder failed — check the output above")

    # 3. Find the produced .exe
    candidates = list(dist.glob("*Setup*.exe"))
    if not candidates:
        die(f"No installer found in {dist}")
    src_exe = candidates[0]
    size = src_exe.stat().st_size
    print(f"\nBuilt: {src_exe.name} ({size:,} bytes, {size/1024/1024:.1f} MB)")

    # 4. Hash
    h = hashlib.sha256()
    with src_exe.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    sha = h.hexdigest()
    size_mb = f"{size / 1024 / 1024:.1f}"
    print(f"SHA-256: {sha}")

    # 5. Publish GitHub Release with the .exe attached
    tag = f"v{target}"
    gh_url = f"https://github.com/Game-Hubs/Game-Hub/releases/download/{tag}/{src_exe.name.replace(' ', '.')}"
    print(f"\nCreating GitHub Release {tag}...")
    notes = f"""Voice Changer {tag} for Windows.

## Install
1. Download the .exe below
2. Windows will warn "Windows protected your PC" (unsigned build) — click **More info → Run anyway**
3. Run the installer

## Verify (optional)
```powershell
Get-FileHash '{src_exe.name}' -Algorithm SHA256
```
Expected SHA-256: `{sha}`

## Requirements
- Windows 10 or 11 (64-bit)
- Optional: [VB-CABLE](https://vb-audio.com/Cable/) for routing into Discord/Roblox/Zoom
"""
    gh = r"C:\Program Files\GitHub CLI\gh.exe"
    if not Path(gh).exists():
        gh = "gh"  # try PATH
    r2 = subprocess.run(
        [gh, "release", "create", tag,
         f"{src_exe}#Game-Hub Voice Changer (Windows installer)",
         "--title", f"Voice Changer {tag}",
         "--notes", notes,
         "--repo", "Game-Hubs/Game-Hub"],
        cwd=ROOT)
    if r2.returncode != 0:
        die("gh release create failed — check that gh is installed and authed (`gh auth status`)")

    # 6. Patch voice.html
    html = VOICE_HTML.read_text(encoding="utf-8")

    # download link href -> GitHub Release asset URL
    html, n1 = re.subn(
        r'href="https://github\.com/Game-Hubs/Game-Hub/releases/[^"]+\.exe"',
        f'href="{gh_url}"',
        html, count=1)
    if n1 == 0: die("Couldn't find GitHub download link href in voice.html")

    # version + size line (matches "v0.1.0-beta &middot; 91.7 MB &middot; ...")
    html, n2 = re.subn(
        r'v\d+\.\d+\.\d+(?:-[\w.]+)? &middot; [\d.]+ MB',
        f'v{target} &middot; {size_mb} MB',
        html, count=1)
    if n2 == 0: die("Couldn't find version/size line in voice.html")

    # verify-command filename — wrap in single quotes (filename has spaces)
    html, n3 = re.subn(
        r"Get-FileHash '[^']+\.exe'",
        f"Get-FileHash '{src_exe.name}'",
        html, count=1)
    if n3 == 0: print("WARN: verify-command line not updated (continuing)")

    # SHA-256 hash (64 hex chars in a <code> block)
    html, n4 = re.subn(
        r'(>)[0-9a-f]{64}(</code>)',
        rf'\g<1>{sha}\g<2>',
        html, count=1)
    if n4 == 0: die("Couldn't find SHA-256 line in voice.html")

    VOICE_HTML.write_text(html, encoding="utf-8")
    print(f"\nUpdated public/voice.html (4 patches)")

    print("\nDONE. To publish the new website version:")
    print("  1. git add -A && git commit -m 'Release voice-app " + tag + "' && git push")
    print("  2. Review the diff in public/voice.html")
    print("  3. vercel --prod --yes")
    print(f"\nGitHub Release:")
    print(f"  https://github.com/Game-Hubs/Game-Hub/releases/tag/{tag}")
    print(f"Direct download URL:")
    print(f"  {gh_url}")

if __name__ == "__main__":
    main()
