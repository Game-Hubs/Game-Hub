# Game - Hub Voice Changer (Desktop, BETA)

Electron desktop wrapper around the Game - Hub voice-changer engine. Adds an output device picker so you can route processed audio directly to a virtual audio cable, which then becomes your mic in Discord / Roblox / Zoom / OBS.

## Dev

```
cd voice-app
npm install
npm start
```

Opens a window. Click **Start Mic**, allow permission, pick an effect, and pick **CABLE Input** under Output Device if you have VB-CABLE installed (the app will detect and tell you).

## Production build

```
npm run build:win     # creates dist/Game - Hub Voice Changer Setup x.y.z.exe
npm run build:mac     # creates a .dmg
npm run build:linux   # creates an AppImage
```

Builds land in `dist/`. The first build downloads Electron binaries (~200 MB) and takes a few minutes.

For unsigned BETA builds you don't need code-signing certificates — Windows users will see a "Windows protected your PC" dialog and need to click "More info → Run anyway". For a public release you'd want:

- Windows: a code-signing cert (~$200/year, or use Azure Trusted Signing)
- Mac: an Apple Developer ID (~$99/year) for notarization

## How users route audio

1. Install [VB-CABLE](https://vb-audio.com/Cable/) (free)
2. Run the voice changer, pick **CABLE Input** under Output Device
3. In Discord / Roblox / Zoom, set the microphone to **CABLE Output**
4. Done — they hear the processed audio

## What's in v0.1 BETA

- 8 live effects: Off / Robot / Echo / Underwater / Radio / Megaphone / Telephone / Cave / Demon
- Intensity + output volume sliders
- Live input level meter
- Recording → `.webm` download
- Input + output device pickers with VB-CABLE auto-detect

## Roadmap

- **v0.2**: True pitch shift (deep/chipmunk voices) via AudioWorklet
- **v0.3**: System tray + hotkeys
- **v0.4**: Bundle a virtual audio driver so users don't have to install VB-CABLE separately (significant scope — kernel driver dev or licensing existing one)
