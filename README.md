# Ring Cut

**Live app (pending GH Pages publication):** https://peterkuo.github.io/ring-cut/
**More apps by TaiOne:** https://peterkuo.github.io/webApps/

Ring Cut is a quiet, zero-upload, ad-free audio trimmer and ringtone maker that runs 100% inside your browser. It opens ready to use with a synthesized warm chime demo, so you can drag trim handles, shape smooth cosine fade-in / fade-out curves, snap to zero-crossings, and export **MP3**, **M4R**, or **WAV** in seconds.

## Features

- **Instant local waveform editor:** Trim with tactile handles, tap to seek, zoom in/out, or type exact start/end times (`mm:ss.cc`).
- **Built-in interactive demo:** Opens immediately with an 18-second stereo harmonic chime generated in memory—no file required to try it.
- **Smooth cosine fades & zero-crossing snap:** Eliminate sudden clicks at cut boundaries with live visual envelope previews and optional −0.5 dBFS peak normalization.
- **Quick ringtone presets:** One-tap `30s` (iPhone GarageBand), `40s` (Finder sync), and `Full` clip selections.
- **Real client-side exports (no cloud, no WASM, no COOP/COEP):**
  - **WAV:** Instant lossless 16-bit PCM, universally supported.
  - **MP3:** Real MPEG-1 Layer III CBR (`128` / `192 kbps`) via unmodified pure-JS `lamejs` (LGPL).
  - **M4R (iPhone AAC ringtone):** Uses native WebCodecs `AudioEncoder` (`mp4a.40.2`) + a self-authored pure-JS ISO BMFF MP4/M4R muxer when supported, with automatic real-time `MediaRecorder` (`audio/mp4`) fallback on older Safari. Browsers without AAC encoding display a clear notice.
- **Desktop shortcuts:** `Space` play/pause, `I` / `O` set start/end at playhead, `[` / `]` jump to bounds, `Ctrl+S` / `⌘S` save offline HTML, `?` open Help.
- **18 languages & offline single-file HTML:** Automatic primary-language detection with manual override (including RTL Arabic), PWA install support, and downloadable single-file `offline.html` (fixed version).

## Privacy & Analytics

- **Zero audio uploads:** Decoding, waveform rendering, fading, and encoding happen entirely in your browser memory. Nothing is sent to a server.
- **Local preferences only:** Language, export format, bitrate, fade times, loop, normalize, and zero-crossing settings are stored in `localStorage`.
- **Page-view counter (online GitHub Pages only):** Uses TaiOne's shared [GoatCounter](https://www.goatcounter.com/) pixel endpoint for fixed-path page views (`/ring-cut/`). Disabled on localhost, previews, `file://`, and downloaded offline copies.

## Platform Notes

- **iPhone / iPad Safari:** Turn off the physical silent switch and keep the browser tab active while playing audio. For very large files (> 50 MB), mobile browsers may use extra memory.
- **Installing as a Web App:**
  - *iPhone / iPad:* Safari → Share → Add to Home Screen → Add.
  - *Android:* Chrome → `⋮` → Install or Add to Home screen.
- **Offline HTML:** Download from Help (`?`) or press `Ctrl+S` / `⌘S`. The standalone file never auto-updates.

## Development

```sh
node tools/prepare-preview.mjs
node tools/preview.mjs
node --test tools/verify.mjs
```

## Author & License

Written by **TaiOne** (pen name inspired by Taiwan).
Original Ring Cut source code, icons, and documentation are released under the [MIT License](LICENSE).

### Third-Party Notice

MP3 encoding uses the unmodified pure-JavaScript library [`lamejs`](https://github.com/zhuker/lamejs) (`vendor/lame.min.js`, LGPL, based on [LAME](https://lame.sourceforge.net/)). See [`vendor/lame.LICENSE.txt`](vendor/lame.LICENSE.txt) and [`docs/RIGHTS.md`](docs/RIGHTS.md) for details.
