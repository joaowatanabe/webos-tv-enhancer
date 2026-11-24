# webos-tv-enhancer

**English** · [Português](README.pt-BR.md)

An Apple TV-style launcher and a set of improvements for LG TVs running **webOS**. Your TV's home screen becomes a clean one: an aerial video background, a clock, a carousel of your streaming apps and the weather. On rooted TVs it also opens by itself when the TV turns on, adds a Gemini voice assistant on the Magic Remote mic, and does **PIP** (HDMI + a Twitch live stream at the same time).

> Independent project, not affiliated with LG, Apple or any streaming service. Brands and logos belong to their owners.

![Home: clock, streaming carousel and weather](docs/screenshots/01-home.jpg)

## Contents

- [Features](#features)
- [Compatible TVs](#compatible-tvs)
- [Step-by-step install](#step-by-step-install)
- [Configuration (`config.js` field by field)](#configuration-configjs-field-by-field)
- [Root (optional): always open, voice and PIP](#root-optional-always-open-voice-and-pip)
- [Update and uninstall](#update-and-uninstall)
- [Troubleshooting](#troubleshooting)
- [Prompts for AI coding agents](#prompts-for-ai-coding-agents)
- [Architecture](#architecture)
- [Credits and licenses](#credits-and-licenses)

## Features

| Feature | What it does | Needs root? |
|---|---|---|
| **Clean home** | Just the clock at the top (bundled Inter Display font, tabular digits that don't jump) and no dark band over the video | no |
| **Streaming carousel** | A single row of streaming apps: the ones in your `config.js` first, then any other installed streaming app. It scrolls one tile at a time, Netflix-style. Every icon has the same size, radius and treatment: a white logo on the brand color | no |
| **Learns your routine** | When you come back home, focus lands on the app you open most at that time of day (morning, afternoon or night) | no |
| **Weather** | Open-Meteo (no key): now, the next 5 hours and conditions (sunset, humidity, wind, UV), in a sober style with no gradients | no |
| **Inputs & devices** | HDMI, AirPlay, browser and the PIP shortcut | no |
| **System & utilities** | System, utility and homebrew apps get their own row with monochrome icons. The streaming × system split is configurable | no |
| **Open apps** | What's running and how much memory is free. The **red** button closes the focused app, and there is a "close all" tile | listing: yes |
| **Quick settings** | Wallpaper, picture mode, sound, screen off and settings | no |
| **Aerial wallpapers** | 289 Apple aerial videos in 12 themes, streamed (0 MB on disk), in Full HD. There is also an "OLED black" option | no |
| **Idle mode** | Leave the remote alone and the video takes over, leaving only a card with the time and weather that moves between corners. Later, the screen turns itself off | no |
| **OLED care** | Pixel shift every minute and an idle card that keeps moving | no |
| **Always open the launcher** | Opens when the TV powers on and on the Home button. A "LG Home" shortcut gets you back to the stock home | **yes** |
| **Voice assistant** | Hold the Magic Remote mic and talk, in any app. It answers questions (Gemini) and runs commands: open apps, play on YouTube or Spotify, change the volume, switch the wallpaper, turn the screen off | **yes** |
| **PIP** | HDMI + a Twitch live stream (or a video link) at the same time, using the TV's secondary video scaler. From the remote you can swap the two, pick the corner and size, and control each source's audio | **yes** |

### Gallery

| | |
|---|---|
| ![Carousel focus](docs/screenshots/02-carrossel.jpg) **Carousel**: scrolls one tile at a time | ![Voice](docs/screenshots/06-voz.jpg) **Voice**: the Gemini answer in the ✦ bubble |
| ![Inputs and System](docs/screenshots/03-entradas-sistema.jpg) **Inputs** (with PIP) and **System & utilities** | ![Open apps](docs/screenshots/04-apps-abertos.jpg) **Open apps**: free memory, red button closes |
| ![Quick settings](docs/screenshots/05-ajustes-rapidos.jpg) **Quick settings** | ![Wallpaper](docs/screenshots/07-plano-de-fundo.jpg) **Wallpaper picker**: 12 themes |
| ![Idle mode](docs/screenshots/08-modo-ocioso.jpg) **Idle mode**: just the video and a time/weather card | **PIP**: the HDMI game fills the screen and the live stream sits in the corner (or the other way round). Both videos run on the TV's video planes, so PIP doesn't show in browser captures. Details in [`docs/specs/004-pip.md`](docs/specs/004-pip.md) |

> The screenshots were taken in a browser at 1920×1080 with mock data (app list, sample weather). On the TV you get the real icons and background. The UI is in Brazilian Portuguese.

## Compatible TVs

**Actually tested:** **LG OLED C1 (OLED48C1PSA), webOS 6.5.3** (firmware 03.53.45), installed from a Mac with `@webos-tools/cli`. Everything in the table above works on this model.

**Expected to work, but untested.** Reports in the issues are welcome:

| TV | Launcher (no root) | Root (always open, voice) | PIP |
|---|---|---|---|
| Other webOS 6 (2021: C1, G1, B1, A1, QNED/NanoCell 2021) | should work | depends on a root exploit for your firmware | likely on models with the same chip (C1/G1); uncertain elsewhere |
| webOS 5 (2020: CX, GX, BX…) | should work (Chromium 68, the code is ES5) | depends on firmware | uncertain |
| webOS 22/23/24 (2022+) | should work | root is usually closed on recent firmware | not needed: LG ships Multi View from 2022 |
| webOS 4.x and older | untested, layout issues likely | — | — |

**Known limits**

- **Developer Mode** is required to install, since LG doesn't list this app in its store. The Developer Mode session **expires** and has to be renewed in the app. If it expires, the TV **deletes developer apps**. With root you can make the install permanent (see [Root](#root-optional-always-open-voice-and-pip)).
- A developer app can't replace LG's home. "Always open the launcher" only works with root.
- The UI is laid out for 1920×1080. 4K panels scale it up, and text and logos (SVG) stay sharp. The aerial videos are Full HD.
- PIP uses undocumented LG APIs and was only validated on the C1.

## Step-by-step install

### 1. Enable Developer Mode on the TV

1. Create an account at [webostv.developer.lge.com](https://webostv.developer.lge.com) and sign in to it on the TV.
2. Install the **Developer Mode** app from the LG Content Store, open it, turn on **Dev Mode Status** and restart the TV.
3. Open the app again, turn on **Key Server**, and write down the **IP** and **passphrase** it shows.

Official guide: <https://webostv.developer.lge.com/develop/getting-started/developer-mode-app>

### 2. Set up your computer (Mac, Linux or Windows)

```bash
# Node.js 18+
npm install -g @webos-tools/cli
ares-setup-device            # "add": name it (e.g. mytv), the TV IP, port 9922, user prisoner
ares-novacom --device mytv --getkey   # enter the passphrase shown in the Developer Mode app
ares-device --device mytv --system-info   # connection test
```

### 3. Download and configure

```bash
git clone https://github.com/joaowatanabe/webos-tv-enhancer.git
cd webos-tv-enhancer
cp .env.example .env                       # DEVICE=mytv (the name you gave in ares-setup-device)
cp app/config.example.js app/config.js     # your personal config (git-ignored)
```

Edit `app/config.js` and change only what you need; everything else comes from `config.example.js`. At least set your weather city:

```js
window.LAUNCHER_CONFIG = {
    city: { name: 'Lisbon', lat: 38.7223, lon: -9.1393, timezone: 'Europe/Lisbon' }
};
```

### 4. Install on the TV

```bash
./scripts/deploy.sh          # package (ares-package), install (ares-install) and launch (ares-launch)
./scripts/deploy.sh --no-launch
```

The app shows up in the TV's app list as **Free My TV**.

## Configuration (`config.js` field by field)

`app/config.js` is merged on top of [`app/config.example.js`](app/config.example.js). It is git-ignored, so keep your keys and preferences there.

| Field | Default | What it does |
|---|---|---|
| `name` | `''` | Your name. Only the voice assistant uses it |
| `city` | São Paulo | `{ name, lat, lon, timezone }` for the weather (Open-Meteo). Find lat/lon at [open-meteo.com](https://open-meteo.com/en/docs) |
| `dock` | YouTube, Netflix, Spotify, Twitch, Crunchyroll, HBO Max, Prime Video, Apple TV, Globoplay | Streaming apps pinned to the start of the carousel, in order. Each entry has `id` (webOS appId), `name`, `bg` (tile color), `logo` (file in `assets/brands/`, no `.svg`) and `wide: true` for wide wordmarks. You can also use `mark` (HTML) instead of a logo |
| `streamingMatch` | `''` (built-in list) | Regex matched against installed apps' id and title. Matches go to the carousel, the rest to **System & utilities** |
| `appGroups` | `{}` | Forces an app's row: `{ 'com.example.app': 'streaming' }` or `'system'` |
| `hiddenApps` | Disney+, Star+, Pluto TV, LG Sports, 8 Ball Pool, Sports alerts | appIds hidden from the launcher and from voice. They stay installed |
| `clockFont` | `'Inter Display'` | Clock font. `'Inter Display'` is bundled and works offline. Alternatives: `'LG Smart UI'` (the TV's system font), `'Inter'` (Google Fonts, needs internet) or your own font in `assets/fonts/` with an `@font-face`. Apple's SF Pro can't be redistributed |
| `inputs` | HDMI 1, HDMI 2, AirPlay, Browser | Inputs row: `{ icon, cap, app }`. `icon` is `hdmi`, `airplay`, `globe` or `brand:<file>` (e.g. `brand:playstation5`) |
| `idleMinutes` | `2` | Minutes without touching the remote before idle mode |
| `screenOffMinutes` | `30` | Minutes in idle mode before the screen turns off (the TV stays on) |
| `geminiKey` | `''` | Gemini key for the voice assistant (free at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) |
| `geminiModel` / `voiceModel` | flash-lite | Gemini models. `voiceModel` is tried first and `geminiModel` is the fallback |
| `voiceThinking` | `'low'` | How much the model thinks: `minimal`, `low`, `medium` or `high` |
| `voiceHints` | `''` | Hints to help the assistant with names the TV mis-transcribes |
| `spotifyClientId` / `spotifyClientSecret` | `''` | Free app at [Spotify Developer](https://developer.spotify.com/dashboard). Used for search only; music plays in the TV's Spotify app |
| `rootDaemon` | `false` | `true` only on a rooted TV with the Homebrew Channel. Enables always-open, voice, PIP and "Open apps" |

**Find an installed app's `id`:** `ares-install --device mytv --list`, or with root `luna-send -n 1 luna://com.webos.applicationManager/listLaunchPoints '{}'`.

## Root (optional): always open, voice and PIP

With a rooted TV (e.g. [RootMyTV](https://rootmy.tv) or [faultmanager-autoroot](https://github.com/throwaway96/faultmanager-autoroot), depending on firmware) and the [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel) with its elevated service, set `rootDaemon: true`. On first launch, the launcher installs a small service (`app/system/fmtvd.sh`) under `/var/lib/webosbrew/` that runs at boot and:

- opens the launcher when the TV powers on and whenever LG's home shows up (Home button, leaving an app), with an anti-loop guard of at most 3 launches per minute;
- listens for the mic button in any app and hands the audio to the assistant (`app/system/voiceagent.js` → Gemini);
- puts HDMI on the secondary output for PIP (`app/system/pip.sh`).

To get back to the stock home: **Quick settings → LG Home** (until you open another app) or **Always open here: no** (turns it off). Details in [`docs/specs/001-home-daemon.md`](docs/specs/001-home-daemon.md), [`002-ia-no-controle.md`](docs/specs/002-ia-no-controle.md) and [`004-pip.md`](docs/specs/004-pip.md) (in Portuguese).

> With root you can stop the Developer Mode expiry from wiping your apps. The safe order: root → elevated Homebrew → tested root SSH → `devmode_enabled` as a directory → only then remove the Developer Mode app. Never remove Developer Mode before you have root.

**Remote:** arrows navigate, **OK** opens, **Back** returns to the carousel or closes the picker, and **red** closes the focused app in "Open apps". In PIP, **OK** opens the control panel.

## Update and uninstall

- **Update:** `git pull`, bump `version` in `app/appinfo.json` and run `./scripts/deploy.sh` again. Your `config.js` is kept.
- **Uninstall the app:** `ares-install --device mytv --remove org.webos.freemytv`.
- **Uninstall the root service:** `rm /var/lib/webosbrew/init.d/fmtv && rm -r /var/lib/webosbrew/fmtv` (over root SSH), then restart the TV.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `ares-install ... All configured authentication methods failed` or a timeout | The **TV's IP changed** (DHCP) and now points at another device | Reserve the TV's IP in your router and update: `ares-setup-device --modify mytv -i "host=<new IP>"` |
| The app vanished from the TV | The **Developer Mode session expired** | Open Developer Mode, extend the session, deploy again |
| "Weather unavailable" | No internet or a wrong `city` | Check lat/lon and `timezone` |
| An app won't open from the carousel | Wrong `id` in `dock` | Check the appId with `ares-install --list` |
| Voice does nothing | No root, empty `geminiKey` or Gemini quota used up | Check `rootDaemon: true` and the key. Service logs are in `/tmp` on the TV |
| PIP: "No signal on HDMI" | The HDMI device is off | Turn the console or device on and pick the port in the panel |
| Black background | No internet or "OLED black" wallpaper selected | Quick settings → Wallpaper |
| Debugging on the TV | — | `ares-inspect --device mytv org.webos.freemytv` opens DevTools. With root, DevTools is on port 9998 (`scripts/tv-eval.mjs`) |

## Prompts for AI coding agents

Ready-to-paste prompts for **Claude Code**, **Codex** or any coding agent opened in this folder. Replace the `<...>` parts.

**Install on my TV**
```text
I want to install this launcher on my LG <model, e.g. OLED C1> running webOS <version>. Read README.md and walk me through
it: Developer Mode, ares-setup-device (IP <TV IP>), .env, app/config.js with the city <city> and the deploy. Run what you can
and stop to ask me for anything only I can do on the TV (passphrase, on-screen confirmations).
```

**Add an app to the carousel**
```text
Add <app, e.g. Disney+> to the streaming carousel. Find the real appId (ares-install --list or listLaunchPoints); don't guess.
Follow the icon pattern: a white SVG in app/assets/brands/<name>.svg (Simple Icons if available), the official brand color
as "bg", same size as the others. Only change my app/config.js and note the logo source in SOURCES.md.
```

**Change the weather city**
```text
Change the weather city to <city, region/country>. Find the right lat, lon and timezone (Open-Meteo) and update "city" in my
app/config.js. Don't touch config.example.js.
```

**Change the font or colors**
```text
I want the clock in <font> and a <description, e.g. warmer, lower-contrast> look. If the font is open-licensed (OFL), bundle
the .woff2 in app/assets/fonts with an @font-face and set clockFont in the config. Show before/after screenshots at 1920x1080
without changing the layout.
```

**Add a new row**
```text
Add a "<name, e.g. Games>" row below "Sistema & utilitários" with <apps or rule>. Follow the RAILS/addRailItem pattern in
app/index.html, keep arrow-key navigation and ES5 code (Chromium 79), and make the items configurable in the config.
```

**Debug an app that won't open**
```text
<app> doesn't open from the launcher (toast "<message>"). Investigate: check the appId with listLaunchPoints, read the
console with ares-inspect and try the launch over luna. Explain the cause before fixing it.
```

## Architecture

```mermaid
flowchart LR
    subgraph TV["LG TV (webOS)"]
        L["Launcher<br/>app/index.html"] -->|luna:// applicationManager| AM["Apps and inputs"]
        L -->|fetch| OM["Open-Meteo<br/>(weather)"]
        L -->|video| AE["Apple aerials<br/>(streamed)"]
        L -->|location.replace| P["PIP<br/>app/pip.html"]
        subgraph Root["With root (Homebrew Channel)"]
            D["fmtvd.sh<br/>(boot, Home, mic)"] --> V["voiceagent.js"]
            P --> PS["pip.sh<br/>(HDMI on SUB0, audio)"]
        end
        D -->|opens| L
        V -->|Gemini| G["Google Gemini"]
        V -->|relaunch with voice| L
        L -->|exec| HB["hbchannel.service"]
    end
    Dev["Your computer<br/>scripts/deploy.sh"] -->|ares-package/install| L
```

```
app/
  index.html            launcher (HTML + CSS + JS, ES5)
  pip.html, pip/        PIP screen (tested core.js, twitch.js, pip.js)
  config.example.js     default config (versioned)
  config.js             your config (git-ignored)
  aerials.js            catalog of the 289 aerial videos
  system/               root services: fmtvd.sh, voiceagent.js, pip.sh, init.d-fmtv
  assets/brands/        logos (sources in SOURCES.md)
  assets/fonts/         Inter Display (OFL)
scripts/                deploy.sh, tv-root.mjs, tv-eval.mjs, tv-shot.sh, limpeza-tv.sh
test/                   tests (node --test test/*.test.js)
docs/                   specs, roadmap, TV cleanup, screenshots
```

**webOS 6 (Chromium 79) limits** that shaped the code: no `backdrop-filter` over video (video runs on a hardware plane), a single background `<video>`, no `aspect-ratio` or flexbox `gap`, ES5 JavaScript, and only `transform`/`opacity` animations.

**Tests:** `node --test test/*.test.js` (PIP logic and `pip.sh` against a fake `luna-send`).

## Security

- `app/config.js` and `.env` are git-ignored. Never commit keys.
- The Gemini key ships inside the `.ipk` installed on the TV (it's a client-side web app). Restrict it to the Generative Language API in Google Cloud.
- The root service runs as root on the TV: read `app/system/` before turning on `rootDaemon`.

## Credits and licenses

- Code: **MIT** ([`LICENSE`](LICENSE)). It started as a fork of [FreeMyTvWebOS](https://github.com/danielthejoker18/FreeMyTvWebOS) (MIT, © 2026 Daniel) and was rewritten.
- **Inter / Inter Display** font by Rasmus Andersson, **SIL Open Font License 1.1** ([`app/assets/fonts/Inter-OFL.txt`](app/assets/fonts/Inter-OFL.txt)).
- Brand icons: [Simple Icons](https://simpleicons.org) (CC0) and Wikimedia Commons; see [`app/assets/brands/SOURCES.md`](app/assets/brands/SOURCES.md). **Logos and names are trademarks of their owners** and are used only as app shortcuts, with no endorsement implied.
- Aerial videos: streamed straight from Apple's servers (nothing is redistributed here). Catalog taken from Lumen Launcher.
- Weather: [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
- The webOS homebrew community: [webosbrew](https://www.webosbrew.org), Homebrew Channel, RootMyTV, faultmanager-autoroot.

## Author's playlists

Music I listen to while building this. The author (@wabe) is a DJ and electronic music producer.

- [PROGRESSIVE H A U S](https://open.spotify.com/playlist/1x59JEpekAHTtSm4ITKRs2): progressive and melodic house
- [W A B E H A U S](https://open.spotify.com/playlist/6XQBBoTg7yuku3jscVEzm6): house
- [TECHNO WABE](https://open.spotify.com/playlist/69nY6nGEjGjY3Q5ssyC9ZS): techno
- [DeeP Haus](https://open.spotify.com/playlist/2tUwfUHYnb2SvemNOh3XvV): deep house
- [W A B E Z A D A](https://open.spotify.com/playlist/6ZQv721uMJPVksYXRXZiAA)
- [ROAD](https://open.spotify.com/playlist/6Nxr2GZ1yuzfs4oAT2Ejjj)
- [Spotify profile](https://open.spotify.com/user/12142982263)
