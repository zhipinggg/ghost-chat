# Ghost Chat 👻

**Slack off at work. Don't get caught.**

A translucent, always-on-top overlay for Windows — disguised as a terminal window. Chat with Claude, jot notes, browse the web. Your boss walks by and sees you deep in some very serious command-line work. 😌

Frameless, acrylic-glass, no taskbar icon. One hotkey to vanish, another to click straight through it.

![Ghost Chat with Claude open](assets/screenshot.png)

| Fade it out to a ghost | Or use the built-in browser |
| :---: | :---: |
| ![barely a ghost](assets/screenshot-ghost.png) | ![browser tab](assets/screenshot-browser.png) |

## Features

- **Frameless acrylic window** — Windows acrylic blur, always on top, drag anywhere, resize from any edge
- **Claude tab** — claude.ai in a persistent session (login cookies are kept for 30 days, no re-login every launch)
- **Notes tab** — a terminal-styled scratchpad, auto-saved locally
- **Browser tab** — minimal built-in browser with quick links
- **Click-through mode** — the whole window ignores your mouse so you can work *through* it (border turns orange as a reminder)
- **Opacity slider** — 15% to 95%, from "clearly there" to "barely a ghost"
- Window position, size and opacity are remembered between launches
- Popup links open in your system browser instead of spawning ugly native windows

## Hotkeys

| Key | Action |
| --- | --- |
| `Alt+Z` | Show / hide the window (global) |
| `Ctrl+Shift+G` | Toggle click-through mode (global) |
| `Ctrl+Wheel` | Adjust font size in the notes tab |

If `Alt+Z` is already taken by another app, Ghost Chat falls back to `Ctrl+Alt+Z` and keeps its taskbar icon visible so the window can always be recovered.

## Install & run

**No install** — grab the portable `.exe` from [Releases](https://github.com/<you>/ghost-chat/releases), double-click, done. Windows 10/11, x64.

**From source:**

```
git clone https://github.com/<you>/ghost-chat.git
cd ghost-chat
npm install
npm start
```

After `npm install`, double-clicking `Ghost-Chat.bat` also works (launches without a console window). For a desktop shortcut, point it at the bat file and use `icon.ico`.

**Build your own portable exe:**

```
npm run dist
```

Produces `dist\GhostChat-<version>-portable.exe` (~70 MB).

## Notes & limitations

- **Windows only.** The acrylic background uses a Windows API (tested on Windows 11).
- The Claude webview pins a Chrome user agent, because the default Electron UA gets blocked in front of claude.ai. If it ever gets blocked again, bump the version number in `index.html`.
- Your login lives in a local Electron partition on your machine. Nothing is sent anywhere except to the sites you open.

## License

MIT
