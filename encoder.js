'use strict';

// Pure-frontend audio engine for Ring Cut.
// Original MIT-licensed code: demo synth, peaks, fades, resampling, WAV encoder,
// MP3 chunked wrapper (calls unmodified third-party lamejs), and ISO BMFF M4R/AAC muxer.
const RingCutAudio = (() => {
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

  // Synthesize a warm, calm 18s stereo harmonic chime/marimba melody on first load.
  function createDemoBuffer(audioCtx) {
    const sampleRate = 44100;
    const duration = 18;
    const total = sampleRate * duration;
    const buffer = audioCtx.createBuffer(2, total, sampleRate);
    const L = buffer.getChannelData(0);
    const R = buffer.getChannelData(1);

    // Gentle Fmaj7 -> G6 -> Em7 -> Am9 arpeggio cycle (MIDI notes).
    const motif = [
      // bar 1 (Fmaj7)
      [0.10, 65, 0.55, -0.22], [0.45, 69, 0.42, 0.10], [0.80, 72, 0.46, 0.25], [1.15, 76, 0.44, -0.05],
      [1.50, 72, 0.34, 0.18],  [1.85, 69, 0.32, -0.15],
      // bar 2 (G6)
      [2.35, 67, 0.55, -0.20], [2.70, 71, 0.42, 0.14], [3.05, 74, 0.46, 0.28], [3.40, 76, 0.44, -0.08],
      [3.75, 79, 0.48, 0.22],  [4.20, 74, 0.34, -0.12],
      // bar 3 (Em7)
      [4.70, 64, 0.52, -0.25], [5.05, 71, 0.40, 0.16], [5.40, 74, 0.44, 0.26], [5.75, 79, 0.45, -0.05],
      [6.10, 76, 0.38, 0.20],  [6.45, 71, 0.30, -0.18],
      // bar 4 (Am9)
      [6.95, 57, 0.58, -0.12], [7.30, 69, 0.42, 0.12], [7.65, 72, 0.46, 0.24], [8.00, 76, 0.44, -0.10],
      [8.35, 83, 0.50, 0.22],  [8.70, 76, 0.36, -0.14],
      // bar 5 (Fmaj7 lifted)
      [9.30, 65, 0.58, -0.24], [9.65, 72, 0.45, 0.18], [10.00, 76, 0.48, 0.28], [10.35, 81, 0.52, -0.06],
      [10.75, 79, 0.42, 0.20], [11.15, 76, 0.38, -0.16],
      // bar 6 (G -> C resolution)
      [11.65, 67, 0.54, -0.22], [12.00, 74, 0.44, 0.15], [12.35, 79, 0.50, 0.26], [12.75, 83, 0.48, -0.08],
      [13.20, 84, 0.56, 0.05],  [13.60, 79, 0.38, -0.18], [14.00, 76, 0.36, 0.18],
      // gentle resolving chord
      [14.55, 60, 0.44, -0.28], [14.62, 67, 0.40, 0.12], [14.69, 72, 0.44, -0.10],
      [14.76, 76, 0.38, 0.26],  [14.84, 79, 0.36, -0.04]
    ];

    const midiToHz = m => 440 * Math.pow(2, (m - 69) / 12);

    // Warm bass bed pads on chord roots.
    const pads = [
      [0.05, 4.55, 53, 0.16],
      [2.30, 4.50, 55, 0.14],
      [4.65, 4.50, 52, 0.14],
      [6.90, 4.70, 45, 0.16],
      [9.25, 4.40, 53, 0.16],
      [11.60, 2.90, 55, 0.15],
      [13.15, 4.70, 48, 0.18]
    ];

    for (const [start, len, midi, amp] of pads) {
      const f = midiToHz(midi);
      const s0 = Math.floor(start * sampleRate);
      const s1 = Math.min(total, Math.floor((start + len) * sampleRate));
      const n = s1 - s0;
      const w = 2 * Math.PI * f / sampleRate;
      for (let i = 0; i < n; i++) {
        const t = i / sampleRate;
        const env = Math.min(1, t / 0.18) * Math.exp(-t / (len * 0.55));
        const val = (Math.sin(w * i) * 0.8 + Math.sin(w * 2 * i) * 0.2) * amp * env;
        L[s0 + i] += val * 0.96;
        R[s0 + i] += val * 0.96;
      }
    }

    for (const [start, midi, amp, pan] of motif) {
      const f = midiToHz(midi);
      const noteLen = start >= 14.5 ? 3.2 : 1.75;
      const s0 = Math.floor(start * sampleRate);
      const s1 = Math.min(total, Math.floor((start + noteLen) * sampleRate));
      const n = s1 - s0;
      const w = 2 * Math.PI * f / sampleRate;
      const gl = Math.cos((pan + 1) * Math.PI * 0.25);
      const gr = Math.sin((pan + 1) * Math.PI * 0.25);
      const decay = start >= 14.5 ? 1.15 : 0.42;

      for (let i = 0; i < n; i++) {
        const t = i / sampleRate;
        const atk = t < 0.006 ? t / 0.006 : 1;
        const body = Math.exp(-t / decay);
        const over = Math.exp(-t / (decay * 0.28));
        const bell = Math.exp(-t / 0.065);
        const sig = (
          Math.sin(w * i) * body * 0.72 +
          Math.sin(w * 2 * i + 0.15) * over * 0.21 +
          Math.sin(w * 3 * i) * bell * 0.10 +
          Math.sin(w * 4 * i) * bell * 0.04
        ) * amp * atk;
        L[s0 + i] += sig * gl;
        R[s0 + i] += sig * gr;
      }
    }

    // Gentle stereo ping-pong echo for lush studio space.
    const delayL = Math.floor(0.26 * sampleRate);
    const delayR = Math.floor(0.39 * sampleRate);
    for (let i = delayR; i < total; i++) {
      L[i] += R[i - delayR] * 0.20;
      R[i] += L[i - delayL] * 0.22;
    }

    // Normalize demo safely to -1.2 dBFS peak with soft ending fade.
    let peak = 0;
    for (let i = 0; i < total; i++) {
      const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (a > peak) peak = a;
    }
    const scale = peak > 0 ? 0.87 / peak : 1;
    const tailSamples = Math.floor(0.6 * sampleRate);
    for (let i = 0; i < total; i++) {
      const endFade = i > total - tailSamples ? (total - i) / tailSamples : 1;
      const g = scale * (0.5 - 0.5 * Math.cos(Math.PI * clamp(endFade, 0, 1)));
      L[i] *= g;
      R[i] *= g;
    }
    return buffer;
  }

  // Extract min/max peak envelopes for a given time range without scanning excess samples.
  function computeRangePeaks(audioBuffer, startSec, endSec, numBuckets) {
    const sr = audioBuffer.sampleRate;
    const chCount = audioBuffer.numberOfChannels;
    const startIdx = clamp(Math.floor(startSec * sr), 0, audioBuffer.length);
    const endIdx = clamp(Math.ceil(endSec * sr), startIdx + 1, audioBuffer.length);
    const span = endIdx - startIdx;
    const buckets = Math.max(1, numBuckets);
    const mins = new Float32Array(buckets);
    const maxs = new Float32Array(buckets);
    const channels = [];
    for (let c = 0; c < chCount; c++) channels.push(audioBuffer.getChannelData(c));
    const stepSize = span / buckets;

    for (let b = 0; b < buckets; b++) {
      const from = startIdx + Math.floor(b * stepSize);
      const to = Math.min(endIdx, Math.max(from + 1, startIdx + Math.floor((b + 1) * stepSize)));
      const stride = Math.max(1, Math.floor((to - from) / 48));
      let mn = 1;
      let mx = -1;
      for (let i = from; i < to; i += stride) {
        let s = 0;
        for (let c = 0; c < chCount; c++) s += channels[c][i];
        s /= chCount;
        if (s < mn) mn = s;
        if (s > mx) mx = s;
      }
      mins[b] = mn > mx ? 0 : mn;
      maxs[b] = mx < mn ? 0 : mx;
    }
    return { mins, maxs };
  }

  // Find nearest zero crossing within +/- windowSec to prevent audible cut clicks.
  function findZeroCrossing(audioBuffer, timeSec, windowSec = 0.025) {
    const sr = audioBuffer.sampleRate;
    const center = clamp(Math.round(timeSec * sr), 0, audioBuffer.length - 1);
    const radius = Math.floor(windowSec * sr);
    const lo = Math.max(0, center - radius);
    const hi = Math.min(audioBuffer.length - 2, center + radius);
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const sampleAt = idx => (ch1 ? (ch0[idx] + ch1[idx]) * 0.5 : ch0[idx]);

    let bestIdx = center;
    let bestDist = Infinity;
    let prev = sampleAt(lo);
    for (let i = lo + 1; i <= hi; i++) {
      const cur = sampleAt(i);
      if ((prev <= 0 && cur >= 0) || (prev >= 0 && cur <= 0)) {
        const idx = Math.abs(prev) < Math.abs(cur) ? i - 1 : i;
        const dist = Math.abs(idx - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
          if (dist === 0) break;
        }
      }
      prev = cur;
    }
    return bestIdx / sr;
  }

  // Linear resampler for rate conversion (e.g., 24/96kHz -> 44.1kHz for MP3/M4R compliance).
  function resampleChannel(input, srcRate, dstRate) {
    if (srcRate === dstRate) return input;
    const ratio = srcRate / dstRate;
    const outLen = Math.max(1, Math.round(input.length / ratio));
    const out = new Float32Array(outLen);
    const last = input.length - 1;
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = input[idx < last ? idx : last];
      const b = input[idx + 1 < last ? idx + 1 : last];
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  function renderTrimmedPCM(audioBuffer, options) {
    const srcRate = audioBuffer.sampleRate;
    const dstRate = options.targetSampleRate || srcRate;
    const outCh = Math.min(2, audioBuffer.numberOfChannels);
    const startIdx = clamp(Math.floor(options.startSec * srcRate), 0, audioBuffer.length - 1);
    const endIdx = clamp(Math.ceil(options.endSec * srcRate), startIdx + 1, audioBuffer.length);
    const rawLen = endIdx - startIdx;

    // Fold down cleanly to mono or stereo.
    const raw = [];
    if (audioBuffer.numberOfChannels === 1) {
      raw.push(audioBuffer.getChannelData(0).subarray(startIdx, endIdx));
    } else if (audioBuffer.numberOfChannels === 2) {
      raw.push(audioBuffer.getChannelData(0).subarray(startIdx, endIdx));
      raw.push(audioBuffer.getChannelData(1).subarray(startIdx, endIdx));
    } else {
      const mixL = new Float32Array(rawLen);
      const mixR = new Float32Array(rawLen);
      const n = audioBuffer.numberOfChannels;
      for (let c = 0; c < n; c++) {
        const d = audioBuffer.getChannelData(c);
        for (let i = 0; i < rawLen; i++) {
          const s = d[startIdx + i];
          if (c % 2 === 0) mixL[i] += s;
          else mixR[i] += s;
        }
      }
      const norm = 2 / n;
      for (let i = 0; i < rawLen; i++) { mixL[i] *= norm; mixR[i] *= norm; }
      raw.push(mixL, mixR);
    }

    const channels = raw.map(ch => {
      if (dstRate === srcRate) return new Float32Array(ch);
      return resampleChannel(ch, srcRate, dstRate);
    });
    const length = channels[0].length;
    const durSec = length / dstRate;

    // Proportional scaling if fadeIn + fadeOut exceeds clip length.
    let fadeIn = clamp(options.fadeInSec || 0, 0, durSec);
    let fadeOut = clamp(options.fadeOutSec || 0, 0, durSec);
    if (fadeIn + fadeOut > durSec && durSec > 0) {
      const ratio = durSec / (fadeIn + fadeOut);
      fadeIn *= ratio;
      fadeOut *= ratio;
    }
    const inSamples = Math.floor(fadeIn * dstRate);
    const outSamples = Math.floor(fadeOut * dstRate);

    // Apply smooth half-cosine fades + find peak for optional normalization.
    let peak = 0;
    for (let i = 0; i < length; i++) {
      let gain = 1;
      if (inSamples > 0 && i < inSamples) {
        gain *= 0.5 - 0.5 * Math.cos(Math.PI * (i / inSamples));
      }
      const rem = length - 1 - i;
      if (outSamples > 0 && rem < outSamples) {
        gain *= 0.5 - 0.5 * Math.cos(Math.PI * (rem / outSamples));
      }
      for (let c = 0; c < outCh; c++) {
        const v = channels[c][i] * gain;
        channels[c][i] = v;
        const av = Math.abs(v);
        if (av > peak) peak = av;
      }
    }

    const targetPeak = options.normalize ? 0.944 : 1; // -0.5 dBFS safe headroom
    if ((options.normalize && peak > 0.001) || peak > 1) {
      const g = targetPeak / peak;
      for (let c = 0; c < outCh; c++) {
        const d = channels[c];
        for (let i = 0; i < length; i++) d[i] = clamp(d[i] * g, -1, 1);
      }
    }
    return { sampleRate: dstRate, numberOfChannels: outCh, length, channels };
  }

  function floatToInt16(f32) {
    const out = new Int16Array(f32.length);
    for (let i = 0; i < f32.length; i++) {
      const s = clamp(f32[i], -1, 1);
      out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    return out;
  }

  // Standard 16-bit PCM RIFF/WAVE encoder.
  function encodeWav(pcm) {
    const ch = pcm.numberOfChannels;
    const sr = pcm.sampleRate;
    const dataBytes = pcm.length * ch * 2;
    const buf = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buf);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, ch, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * ch * 2, true);
    view.setUint16(32, ch * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < pcm.length; i++) {
      for (let c = 0; c < ch; c++) {
        const s = clamp(pcm.channels[c][i], -1, 1);
        view.setInt16(offset, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
        offset += 2;
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  // MPEG-1 Layer III sample rate guard.
  function pickMp3Rate(sr) {
    return (sr === 32000 || sr === 44100 || sr === 48000) ? sr : 44100;
  }

  // Chunked non-blocking MP3 encoding using unmodified third-party lamejs (LGPL).
  async function encodeMp3(pcm, bitrateKbps, onProgress, isCancelled) {
    if (typeof lamejs === 'undefined' || !lamejs.Mp3Encoder) {
      throw new Error('MP3 encoder unavailable');
    }
    const ch = pcm.numberOfChannels;
    const sr = pickMp3Rate(pcm.sampleRate);
    const enc = new lamejs.Mp3Encoder(ch, sr, bitrateKbps || 128);
    const left = floatToInt16(pcm.channels[0]);
    const right = ch > 1 ? floatToInt16(pcm.channels[1]) : null;
    const block = 1152 * 16;
    const chunks = [];

    for (let i = 0; i < left.length; i += block) {
      if (isCancelled?.()) return null;
      const lChunk = left.subarray(i, Math.min(left.length, i + block));
      const rChunk = right ? right.subarray(i, Math.min(right.length, i + block)) : undefined;
      const out = ch > 1 ? enc.encodeBuffer(lChunk, rChunk) : enc.encodeBuffer(lChunk);
      if (out.length > 0) chunks.push(new Uint8Array(out));
      onProgress?.(Math.min(0.96, (i + lChunk.length) / Math.max(1, left.length)));
      await new Promise(r => setTimeout(r, 0));
    }
    if (isCancelled?.()) return null;
    const tail = enc.flush();
    if (tail.length > 0) chunks.push(new Uint8Array(tail));
    onProgress?.(1);
    return new Blob(chunks, { type: 'audio/mpeg' });
  }

  // --- Pure-JS ISO BMFF (MP4 / M4A / M4R) muxer for raw AAC-LC access units ---
  const AAC_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

  function buildAudioSpecificConfig(sampleRate, channels) {
    const freqIdx = AAC_RATES.indexOf(sampleRate);
    const fi = freqIdx >= 0 ? freqIdx : 4; // fallback 44100 Hz
    const audioObjectType = 2; // AAC-LC
    const byte0 = (audioObjectType << 3) | ((fi >> 1) & 0x07);
    const byte1 = ((fi & 0x01) << 7) | ((channels & 0x0f) << 3);
    return new Uint8Array([byte0, byte1]);
  }

  function u32(n) {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, n >>> 0, false);
    return b;
  }

  function u16(n) {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, n & 0xffff, false);
    return b;
  }

  function strBytes(s) {
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  function concatBytes(parts) {
    let total = 0;
    for (const p of parts) total += p.byteLength;
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) { out.set(p, off); off += p.byteLength; }
    return out;
  }

  function box(type, ...payloads) {
    const body = concatBytes(payloads);
    return concatBytes([u32(8 + body.byteLength), strBytes(type), body]);
  }

  function fullBox(type, version, flags, ...payloads) {
    const vf = new Uint8Array([(version & 0xff), (flags >> 16) & 0xff, (flags >> 8) & 0xff, flags & 0xff]);
    return box(type, vf, ...payloads);
  }

  function descr(tag, payload) {
    const len = payload.byteLength;
    const header = new Uint8Array([tag, 0x80, 0x80, 0x80, len & 0x7f]);
    if (len < 128) return concatBytes([new Uint8Array([tag, len]), payload]);
    // 4-byte expandable descriptor length (ISO/IEC 14496-1)
    header[1] = 0x80 | ((len >> 21) & 0x7f);
    header[2] = 0x80 | ((len >> 14) & 0x7f);
    header[3] = 0x80 | ((len >> 7) & 0x7f);
    header[4] = len & 0x7f;
    return concatBytes([header, payload]);
  }

  function muxMp4Aac(sampleChunks, sampleDeltas, { sampleRate, channels, totalDuration, bitrate, asc }) {
    const totalSamples = sampleChunks.length;
    const esConfig = asc && asc.byteLength >= 2 ? asc : buildAudioSpecificConfig(sampleRate, channels);
    const maxSample = sampleChunks.reduce((m, c) => Math.max(m, c.byteLength), 0);
    const avgBitrate = bitrate || 128000;

    // stts run-length encode sample deltas
    const sttsEntries = [];
    for (const d of sampleDeltas) {
      const last = sttsEntries[sttsEntries.length - 1];
      if (last && last.delta === d) last.count++;
      else sttsEntries.push({ count: 1, delta: d });
    }
    const sttsPayload = [u32(sttsEntries.length)];
    for (const e of sttsEntries) sttsPayload.push(u32(e.count), u32(e.delta));

    const stszPayload = [u32(0), u32(totalSamples)];
    for (const c of sampleChunks) stszPayload.push(u32(c.byteLength));

    const esds = fullBox('esds', 0, 0,
      descr(0x03, concatBytes([
        u16(1), new Uint8Array([0x00]),
        descr(0x04, concatBytes([
          new Uint8Array([0x40, 0x15]), // MPEG-4 Audio, AudioStream
          new Uint8Array([0x00, (maxSample >> 8) & 0xff, maxSample & 0xff]), // bufferSizeDB
          u32(Math.max(avgBitrate, Math.round(avgBitrate * 1.25))),
          u32(avgBitrate),
          descr(0x05, esConfig)
        ])),
        descr(0x06, new Uint8Array([0x02]))
      ]))
    );

    const mp4a = box('mp4a',
      new Uint8Array(6),
      u16(1), // data reference index
      new Uint8Array(8),
      u16(channels),
      u16(16), // sampleSize
      u16(0), u16(0),
      u32(sampleRate << 16),
      esds
    );

    const ftyp = box('ftyp', strBytes('M4A '), u32(0), strBytes('M4A '), strBytes('mp42'), strBytes('isom'));

    const buildMoov = mdatOffset => {
      const mvhd = fullBox('mvhd', 0, 0,
        u32(0), u32(0), // creation, mod
        u32(sampleRate), u32(totalDuration),
        u32(0x00010000), u16(0x0100), new Uint8Array(10),
        u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000),
        new Uint8Array(24), u32(2)
      );
      const tkhd = fullBox('tkhd', 0, 3,
        u32(0), u32(0), u32(1), u32(0), u32(totalDuration),
        new Uint8Array(8), u16(0), u16(0), u16(0x0100), u16(0),
        u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000),
        u32(0), u32(0)
      );
      const mdhd = fullBox('mdhd', 0, 0,
        u32(0), u32(0), u32(sampleRate), u32(totalDuration),
        u16(0x55c4), u16(0) // 'und' language
      );
      const hdlr = fullBox('hdlr', 0, 0,
        u32(0), strBytes('soun'), new Uint8Array(12), strBytes('SoundHandler\0')
      );
      const smhd = fullBox('smhd', 0, 0, u16(0), u16(0));
      const dref = fullBox('dref', 0, 0, u32(1), fullBox('url ', 0, 1));
      const dinf = box('dinf', dref);
      const stsd = fullBox('stsd', 0, 0, u32(1), mp4a);
      const stts = fullBox('stts', 0, 0, ...sttsPayload);
      const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(totalSamples), u32(1));
      const stsz = fullBox('stsz', 0, 0, ...stszPayload);
      const stco = fullBox('stco', 0, 0, u32(1), u32(mdatOffset));
      const stbl = box('stbl', stsd, stts, stsc, stsz, stco);
      const minf = box('minf', smhd, dinf, stbl);
      const mdia = box('mdia', mdhd, hdlr, minf);
      const trak = box('trak', tkhd, mdia);
      return box('moov', mvhd, trak);
    };

    const dummyMoov = buildMoov(0);
    const mdatPayloadOffset = ftyp.byteLength + dummyMoov.byteLength + 8;
    const moov = buildMoov(mdatPayloadOffset);
    const mdat = box('mdat', ...sampleChunks);
    return new Blob([ftyp, moov, mdat], { type: 'audio/mp4' });
  }

  let cachedM4rMode = null;

  async function detectM4rMode() {
    if (cachedM4rMode) return cachedM4rMode;
    if (typeof AudioEncoder === 'function' && typeof AudioData === 'function') {
      try {
        const res = await AudioEncoder.isConfigSupported({
          codec: 'mp4a.40.2',
          sampleRate: 44100,
          numberOfChannels: 2,
          bitrate: 128000,
          aac: { format: 'aac' }
        });
        if (res && res.supported) {
          cachedM4rMode = 'webcodecs';
          return cachedM4rMode;
        }
      } catch { /* fall through to MediaRecorder check */ }
    }
    if (typeof MediaRecorder === 'function' &&
        (MediaRecorder.isTypeSupported('audio/mp4;codecs=mp4a.40.2') || MediaRecorder.isTypeSupported('audio/mp4'))) {
      cachedM4rMode = 'mediarecorder';
      return cachedM4rMode;
    }
    cachedM4rMode = 'none';
    return cachedM4rMode;
  }

  async function encodeM4rWebCodecs(pcm, bitrateKbps, onProgress, isCancelled) {
    const sr = (pcm.sampleRate === 44100 || pcm.sampleRate === 48000) ? pcm.sampleRate : 44100;
    const ch = pcm.numberOfChannels;
    const bps = (bitrateKbps || 128) * 1000;
    const chunks = [];
    const deltas = [];
    let asc = null;
    let encError = null;

    const encoder = new AudioEncoder({
      output: (chunk, meta) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        chunks.push(data);
        deltas.push(1024);
        if (!asc && meta?.decoderConfig?.description) {
          const desc = meta.decoderConfig.description;
          asc = desc instanceof ArrayBuffer ? new Uint8Array(desc) : new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength);
        }
      },
      error: e => { encError = e; }
    });

    encoder.configure({
      codec: 'mp4a.40.2',
      sampleRate: sr,
      numberOfChannels: ch,
      bitrate: bps,
      aac: { format: 'aac' }
    });

    const frameSize = 1024;
    for (let i = 0; i < pcm.length; i += frameSize) {
      if (isCancelled?.() || encError) break;
      const n = Math.min(frameSize, pcm.length - i);
      const planar = new Float32Array(n * ch);
      for (let c = 0; c < ch; c++) planar.set(pcm.channels[c].subarray(i, i + n), c * n);
      const ad = new AudioData({
        format: 'f32-planar',
        sampleRate: sr,
        numberOfFrames: n,
        numberOfChannels: ch,
        timestamp: Math.round((i / sr) * 1e6),
        data: planar
      });
      encoder.encode(ad);
      ad.close();
      if (i % (frameSize * 32) === 0) {
        onProgress?.(Math.min(0.95, (i + n) / Math.max(1, pcm.length)));
        await new Promise(r => setTimeout(r, 0));
      }
    }

    if (isCancelled?.()) {
      try { encoder.close(); } catch {}
      return null;
    }
    if (encError) {
      try { encoder.close(); } catch {}
      throw encError;
    }
    await encoder.flush();
    encoder.close();
    if (!chunks.length) throw new Error('AAC encoder produced no frames');
    // Adjust final delta if encoder padded last frame slightly beyond source length.
    const totalFrames = chunks.length * 1024;
    const totalDuration = Math.min(pcm.length, totalFrames);
    if (deltas.length > 1) {
      const rem = totalDuration - (deltas.length - 1) * 1024;
      if (rem > 0) deltas[deltas.length - 1] = rem;
    }
    onProgress?.(1);
    return muxMp4Aac(chunks, deltas, { sampleRate: sr, channels: ch, totalDuration, bitrate: bps, asc });
  }

  // Fallback real-time AAC recording for browsers without WebCodecs AudioEncoder (e.g., older Safari).
  async function encodeM4rMediaRecorder(audioCtx, pcm, onProgress, isCancelled) {
    const mime = MediaRecorder.isTypeSupported('audio/mp4;codecs=mp4a.40.2')
      ? 'audio/mp4;codecs=mp4a.40.2' : 'audio/mp4';
    const buf = audioCtx.createBuffer(pcm.numberOfChannels, pcm.length, pcm.sampleRate);
    for (let c = 0; c < pcm.numberOfChannels; c++) buf.copyToChannel(pcm.channels[c], c);
    const dest = audioCtx.createMediaStreamDestination();
    const audioNode = audioCtx.createBufferSource();
    audioNode.buffer = buf;
    audioNode.connect(dest);

    const recorder = new MediaRecorder(dest.stream, { mimeType: mime });
    const parts = [];
    const durMs = (pcm.length / pcm.sampleRate) * 1000;
    const t0 = performance.now();

    return new Promise((resolve, reject) => {
      const poll = setInterval(() => {
        if (isCancelled?.()) {
          clearInterval(poll);
          try { audioNode.stop(); } catch {}
          try { recorder.stop(); } catch {}
          resolve(null);
          return;
        }
        onProgress?.(Math.min(0.96, (performance.now() - t0) / Math.max(200, durMs)));
      }, 120);

      recorder.ondataavailable = e => { if (e.data && e.data.size > 0) parts.push(e.data); };
      recorder.onerror = e => { clearInterval(poll); reject(e.error || new Error('MediaRecorder failed')); };
      recorder.onstop = () => {
        clearInterval(poll);
        if (isCancelled?.()) return resolve(null);
        onProgress?.(1);
        resolve(new Blob(parts, { type: 'audio/mp4' }));
      };
      audioNode.onended = () => { try { if (recorder.state === 'recording') recorder.stop(); } catch {} };
      recorder.start();
      audioNode.start();
    });
  }

  function estimateBytes(format, durationSec, sampleRate, channels, bitrateKbps) {
    if (durationSec <= 0) return 0;
    if (format === 'wav') return 44 + Math.round(durationSec * sampleRate) * Math.min(2, channels) * 2;
    const bps = (bitrateKbps || 128) * 1000;
    return Math.round((durationSec * bps) / 8) + (format === 'm4r' ? 2048 : 512);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  return {
    createDemoBuffer,
    computeRangePeaks,
    findZeroCrossing,
    renderTrimmedPCM,
    encodeWav,
    encodeMp3,
    pickMp3Rate,
    detectM4rMode,
    encodeM4rWebCodecs,
    encodeM4rMediaRecorder,
    muxMp4Aac,
    estimateBytes,
    formatBytes
  };
})();
