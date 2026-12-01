# Zen Flow for Zen Browser

![Zen Browser](https://img.shields.io/badge/Zen%20Browser-mod-1E1E2E?style=flat&logo=zenbrowser&logoColor=white)
![Sine](https://img.shields.io/badge/Installed%20with-Sine-6E56CF?style=flat)
![CSS](https://img.shields.io/badge/CSS-663399?style=flat&logo=css&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-uc.js-F7DF1E?style=flat&logo=javascript&logoColor=black)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

Zen Flow is a collection of toggleable tweaks for a cleaner, distraction-free Zen Browser. It hides UI that gets in the way (the bookmarks toolbar, the sidebar on hover) and adds a few small tools that keep you on the page: automatic folders per domain, a floating media button, a floating tab picker for keyboard tab switching and a toast that names the workspace you switch to. Every feature has its own switch in Zen's mod settings, so you only turn on what you want.

---

## Table of Contents

- [🧭 Overview](#-overview)
- [✨ Features](#-features)
- [🚀 Installation](#-installation)
- [⚙️ Preferences](#️-preferences)
- [🏗️ How It Works](#️-how-it-works)
- [⚠️ Known Limitations](#️-known-limitations)
- [📄 License](#-license)

---

## 🧭 Overview

- **Scope:** a Zen Browser mod made of a stylesheet (`chrome.css`) and a chrome script (`chrome.uc.js`), installed through Sine.
- **Target setup:** Zen Browser in **single-toolbar** mode with **compact mode** on.
- **Settings:** six independent toggles in the Sine mod settings panel. All of them are on by default; turn off the ones you don't want.

Install the mod from its repository URL, open its settings in Zen and turn on the features you want. Changes apply right away, without a restart.

---

## ✨ Features

### 🔖 Hide the bookmarks toolbar completely

In compact mode, Zen still shows an empty bookmarks bar when you hover the top of the window, even with the toolbar set to **Never show**. This option removes it for good.

Your bookmarks are still available from the bookmarks menu, the sidebar and `Cmd/Ctrl + Shift + O`.

### 🖱️ Disable sidebar hover in compact mode

In compact mode, Zen shows the sidebar whenever the cursor touches the edge of the screen. With this option on, hovering does nothing: the sidebar only appears with the **Show sidebar** shortcut you configured in Zen (for example `Cmd + S`).

> **Note:** the Zen setting this option uses also stops the top toolbar from appearing on hover. In single-toolbar mode this has no visible effect.

### 📁 Group tabs by domain into folders

When you open a second tab on the same site, both tabs move into a folder named after that domain (for example `github.com`). Later tabs on that domain join the same folder.

- It works **per workspace**.
- `www.` is ignored, so `www.github.com` and `github.com` share a folder.
- Turning the option on also groups the tabs that are already open.
- Only regular tabs are grouped. Essentials, pinned tabs, tabs in a folder or split view, and Glance previews are never touched.
- Folders you created yourself are left alone, unless their name is exactly a domain.

> **Note:** in Zen, folders live in the pinned section, so **grouped tabs become pinned tabs** and stay after a restart. To ungroup a tab, drag it out of the folder or unpin it.

### 🎵 Floating media button

<img src="docs/media/screenshots/media-button.png" alt="Floating media button with the YouTube favicon, pause, Picture-in-Picture and close buttons" width="253">

While another tab plays audio or video, a small button appears in the bottom-right corner of the window. It works like Zen's media card in the sidebar, but it stays visible even when the sidebar is hidden in compact mode.

| Control | What it does |
| --- | --- |
| **Favicon** | Jumps to the tab that is playing, switching workspace if needed. Hover it to see the title and artist. |
| **⏯️ Play/pause** | Pauses or resumes without leaving your current tab. After a pause, the button stays for 30 seconds so you can resume, then hides until playback starts again. |
| **🖼️ Picture-in-Picture** | Pops the video out into a PiP window. Shown only when the page has exactly one video that can go into PiP. |
| **✕ Close** | Hides the button. It comes back the next time you visit the playing tab and leave it again. |

The button is hidden while you are on the playing tab, and during Picture-in-Picture or fullscreen. If several tabs play at once, it follows the one that started most recently. Short sounds, such as notification pings, are ignored.

### 🎡 Floating tab picker

<img src="docs/media/screenshots/tab-picker.png" alt="Tab picker wheel with the Pinned section and the selected tab highlighted in the middle" width="273">

When you switch tabs with the keyboard (for example `Ctrl + Tab` or the next/previous tab shortcuts), a picker styled like the iOS wheel picker appears on the left side of the page.

- The tab you just moved to sits in the **highlighted middle row**; the tabs before and after it are listed above and below, in sidebar order, fading toward the edges.
- Section titles (**Essentials**, **Pinned** and **Tabs**) mark where each part of the sidebar starts and roll with the wheel.
- Keep switching and the wheel rolls to the new tab. It disappears **1.5 seconds** after the last switch.
- Switching with the mouse does not show it, since you are already looking at the sidebar.

### 🍞 Workspace toast

<img src="docs/media/screenshots/workspace-toast.png" alt="Two workspace toasts: one for the Work workspace with a laptop icon, one for the Personal workspace with a leaf icon" width="612">

When you switch workspace, a floating toast in the middle of the window shows the icon and name of the workspace you landed on, then fades out. It shows in every layout mode, not only in single-toolbar mode.

- Switching several times in a row keeps a single toast on screen and restarts its timer, so it never flickers.
- Position, size, background, icon and duration have their own settings (see [Preferences](#️-preferences)). Changes apply on the next workspace switch, without a restart.
- An invalid duration (for example `abc`, `0` or `-5`) falls back to `1800` ms.

> **Coming from the standalone Workspace Toast mod?** This feature replaces it. Uninstall the standalone mod so the two don't fight over the same toast. Your settings are copied over automatically the first time Zen Flow runs (see [Preferences](#️-preferences)).

---

## 🚀 Installation

### Before you start

| Requirement | Why |
| --- | --- |
| [Zen Browser](https://zen-browser.app/) | The mod styles and scripts Zen's own UI. |
| [Sine](https://github.com/CosmoCreeper/Sine) | Mod manager that loads both `chrome.css` and the `chrome.uc.js` script. |

### Install the mod

1. Open Zen Browser settings and go to the **Sine** section.
2. Paste the repository URL into the mod input field:
   ```text
   https://github.com/Nelkit/zen-flow
   ```
3. Click **Install** and reload the browser.

### Develop locally

```bash
git clone git@github.com:Nelkit/zen-flow.git      # SSH
git clone https://github.com/Nelkit/zen-flow.git  # HTTPS
cd zen-flow
```

There is no build step: `theme.json` declares the stylesheet, the script and the preferences file, and Sine loads them as they are.

| File | Role |
| --- | --- |
| `theme.json` | Mod manifest: name, version, entry files and tags. |
| `chrome.css` | CSS-only features, each gated with `@media -moz-pref(...)`. |
| `chrome.uc.js` | Features that need JavaScript, loaded into `browser.xhtml`. |
| `preferences.json` | The toggles shown in the mod settings panel. |

---

## ⚙️ Preferences

Every feature has its own toggle in the Sine mod settings panel, grouped into four sections: **Clean interface**, **Tabs**, **Media** and **Workspaces**. The workspace toast options only show up while the toast is on. You can also set everything in `about:config`.

| Preference | Feature | Default |
| --- | --- | --- |
| `mod.zen-flow.hide-bookmarks-toolbar` | 🔖 Hide the bookmarks toolbar completely | `true` |
| `mod.zen-flow.disable-sidebar-hover` | 🖱️ Show the sidebar only with the shortcut in compact mode | `true` |
| `mod.zen-flow.group-tabs-by-domain` | 📁 Group tabs of the same domain into folders (grouped tabs become pinned) | `true` |
| `mod.zen-flow.media-fab` | 🎵 Floating media button while a tab plays | `true` |
| `mod.zen-flow.tab-picker` | 🎡 Floating tab picker when switching tabs with the keyboard | `true` |
| `mod.zen-flow.workspace-toast` | 🍞 Workspace toast when switching workspace | `true` |

The workspace toast has its own options:

| Preference | What it sets | Values | Default |
| --- | --- | --- | --- |
| `mod.zen-flow.workspace-toast.duration` | Toast duration (ms) | Any positive number | `"1800"` |
| `mod.zen-flow.workspace-toast.show-icon` | Show workspace icon | `true` / `false` | `true` |
| `mod.zen-flow.workspace-toast.position` | Position | `bottom`, `top` | `bottom` |
| `mod.zen-flow.workspace-toast.size` | Size | `small`, `regular`, `large` | `small` |
| `mod.zen-flow.workspace-toast.background` | Background style | `solid`, `blur` | `blur` |

**Migrating from the standalone Workspace Toast mod:** it stored these options under `mod.workspace-toast.*`. On its first run, Zen Flow copies every value you changed there into the matching `mod.zen-flow.workspace-toast.*` key, unless you already changed the new key yourself. It then sets `mod.zen-flow.workspace-toast.migrated` to `true` so the copy runs only once. The old keys are left untouched.

---

## 🏗️ How It Works

```text
┌──────────────────────── Zen Browser (browser.xhtml) ────────────────────────┐
│                                                                             │
│  preferences.json ──► mod.zen-flow.* prefs                            │
│                              │                                              │
│              ┌───────────────┴────────────────┐                             │
│              ▼                                ▼                             │
│  chrome.css                          chrome.uc.js                           │
│  @media -moz-pref(...)               pref observers                         │
│   └─ 🔖 hide #PersonalToolbar         ├─ 🖱️ Zen hover pref (off)            │
│                                       ├─ 📁 gZenFolders.createFolder()      │
│                                       ├─ 🎵 soundplaying + MediaController  │
│                                       ├─ 🎡 gBrowser.visibleTabs            │
│                                       └─ 🍞 gZenWorkspaces.changeWorkspace  │
└─────────────────────────────────────────────────────────────────────────────┘
```

- **🔖 Bookmarks toolbar:** Zen moves `#PersonalToolbar` into its own top container, `#zen-appcontent-navbar-wrapper`, which expands on hover in compact mode. The mod hides the toolbar and, in single-toolbar mode, that container too, with `display: none !important`.
- **🖱️ Sidebar hover:** Zen uses two attributes on `#navigator-toolbox`: `zen-has-hover` (cursor at the edge) and `zen-user-show` (the shortcut). The mod turns off Zen's own pref `zen.view.compact.show-sidebar-and-toolbar-on-hover`, which blocks only the hover path, so the shortcut keeps working. The pref is forced only while the feature is on, and turning it off restores Zen's default.
- **📁 Tab folders:** the mod watches tab navigations and, when two or more regular tabs in a workspace share a domain, calls Zen's own `gZenFolders.createFolder()`. Zen folders only accept pinned tabs, which is why grouped tabs get pinned.
- **🎵 Media button:** like Zen's media controls, the mod watches the tab `soundplaying` attribute and, one second later, checks the browser's `MediaController` for playback state, metadata and play/pause. PiP uses the same message as Zen's media card (`PictureInPicture:KeyToggle`).
- **🎡 Tab picker:** the list is `gBrowser.visibleTabs`: Essentials, pinned and normal tabs of the active workspace, without tabs inside collapsed folders. That is the same list keyboard tab cycling uses. To tell keyboard from mouse, the mod remembers whether the last input before the tab switch was a key press or a mouse click.
- **🍞 Workspace toast:** the mod wraps `gZenWorkspaces.changeWorkspace`, waits for the switch to finish and then shows the toast. It wraps whatever version is there at that moment, so other mods that patch the same function keep working, and a flag stops it from wrapping twice.

---

## ⚠️ Known Limitations

- **Built for single-toolbar compact mode.** Other layouts are not tested.
- **Grouped tabs become pinned.** Zen folders live in the pinned section, so grouping by domain pins those tabs and they survive restarts.
- **Hover is also off for the top toolbar.** The Zen pref used to disable sidebar hover covers both the sidebar and the top toolbar.
- **One workspace toast at a time.** If the standalone Workspace Toast mod is still installed, both patch the workspace switch and share the same toast element. Uninstall the standalone mod.
- **PiP needs a single video.** The Picture-in-Picture button only appears when the page has exactly one eligible video.

---

## 📄 License

Released under the [MIT License](LICENSE).
