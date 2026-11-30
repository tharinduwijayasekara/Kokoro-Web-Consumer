# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working Style

- Don't start building or editing code from the first prompt of a task. Ask clarifying questions first.
- Default to plan mode: investigate, then present a plan and open questions, and wait for approval before making changes.
- Small, explicit follow-up instructions on already-approved work (e.g. "commit and push", "bump the version") can be done directly.

## Overview

**Orator** is a static web app for reading EPUBs/text files as audiobooks. Users upload books, see a library, open books, and read with full playback controls and TTS customization (voice, speed, pitch, pitch, colors, fonts).

**Tech:** Vanilla JS + jQuery, Bootstrap 5, epubjs, howler.js, Dexie.js (IndexedDB), Pickr color picker.

## Project Structure

Self-contained within `/orator` folder:
- `index.html`: Entry point with view templates
- `js/app.js`: Main orchestration, view routing
- `js/utils/`: Services (storage, reader, settings, import, auth)
- `css/styles.css`: Styles (dark theme)
- `js/default/defaults.js`: Voice lists, default config
- `images/`, `fonts/`, `audio/`: Static assets

## Core Services

- **StorageService**: IndexedDB wrapper (books, data, audios tables) for progress, settings, cached TTS audio
- **ReaderService**: Playback logic, paragraph buffering, progress tracking (chapterIdx::paragraphIdx::%)
- **SettingsService**: Real-time config binding (TTS endpoint/voice, speed, pitch, font, colors)
- **ImportEpub/ImportText**: Parse files into chapter arrays
- **LoginService**: Auth checks, offline mode support

## Running Locally

The site is served via Docker at `https://orator-audio.com/?v=<defaults.current_version>&isProd=false` for development.

For local static testing if needed, serve with any HTTP server (can't use file:// due to IndexedDB CORS):
```bash
python -m http.server 8000
# Then: http://localhost:8000/orator/
```

Dev mode: append `?isProd=false` to the URL to bust cache and reload assets on every page load.

## Versioning

Whenever any JS or CSS file changes, bump `CURRENT_VERSION` in `js/default/defaults.js` by 1 in the same commit. The version busts the asset cache (including in the Android WebView), so without a bump users keep loading stale files. Don't double-bump if the version was already bumped in work that hasn't been pushed yet.

## The API

The Orator project has a Laravel backend (`D:\Apps\orator-api`, package `com.oratoraudio.oratorapi`, runs in Docker) for auth (Sanctum), orator-json sync, book uploads, and TTS. When this readme refers to "the api," that project is what's meant. Key services accessible from this frontend:
- `https://api.orator-audio.com/api/login`, `/register`, `/user` (auth)
- `https://api.orator-audio.com/api/orator` (GET/POST user settings)
- `https://api.orator-audio.com/api/books` (GET/POST user books)
- `https://api.orator-audio.com/api/library-backgrounds` (GET latest 20 Unsplash-sourced carousel backgrounds, protected by Sanctum)

See the api repo's `CLAUDE.md` and `routes/api.php` for the full list of endpoints.

## Native Webview Integration

This site is wrapped in a native Android WebView (`OratorWebView` at `D:\Apps\OratorWebView`, package `com.oratoraudio.oratorwebview`). The native app loads `https://app.orator-audio.com` and bridges playback state via `window.AndroidBridge.onPlaybackUpdate()` for native media notifications. No changes to the webview wrapper are needed for web-only features (like clipboard reads); `navigator.clipboard.readText()` is handled transparently by the WebView's Chromium engine (assuming HTTPS context and foreground focus, which the current setup provides).

## Verification Rules

By default, verify changes manually — don't proactively spin up a server or exercise features. When a live-check is explicitly requested, use the Docker-served site (`https://orator-audio.com/?v=<defaults.current_version>&isProd=false`) instead of starting a local Python server.

## Key Patterns

- Dynamic script loading in app.js before initialization
- Templates: `<script type="text/html" id="template-*">` rendered via `App.fromTemplate()`
- Audio cached paragraph-level in IndexedDB; offline playback from cache
- Progress: `orator.reading[bookId] = "chapterIdx::paragraphIdx::percent"`
- TTS endpoints: Kokoro (default) or EdgeTTS, user-selectable in settings
