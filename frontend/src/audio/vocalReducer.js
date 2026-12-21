// Karaoke vocal reducer built on the Web Audio API (no AI, runs in the browser).
//
// Lead vocals are almost always mixed dead-center, i.e. equally in the left and
// right channels, while most instruments are spread out in stereo. So we split
// the audio into
//   mid  = (L + R) / 2   -> everything in the center (vocals, plus bass/kick)
//   side = (L - R) / 2   -> everything panned to the sides
// and turn down only the vocal frequency range of the mid signal. Bass and kick
// (below LOW_HZ) and cymbals/air (above HIGH_HZ) in the center are kept, so the
// song doesn't go thin. Then L = mid + side, R = mid - side.
//
// The bands are split with Linkwitz-Riley crossovers (two Butterworth filters in
// series), which add back up to a flat response, so at 100% vocals the sound is
// unchanged. Limits: anything else in the center in the vocal range (snare, a
// centered piano) is reduced too, and a mono recording has no side signal at all.

const LOW_HZ = 150;
const HIGH_HZ = 8000;
const RAMP_S = 0.05; // smooth gain changes, no clicks

let context = null;
const graphs = new WeakMap(); // media element -> graph

// Call from a click handler: browsers only start audio after a user gesture.
export function ensureAudioContext() {
  if (!context) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx();
  }
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

export const isWired = (element) => !!element && graphs.has(element);

function gain(ctx, value) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

// Two cascaded 2nd-order Butterworth filters = 4th-order Linkwitz-Riley.
function lr4(ctx, type, frequency) {
  const a = ctx.createBiquadFilter();
  const b = ctx.createBiquadFilter();
  for (const f of [a, b]) {
    f.type = type;
    f.frequency.value = frequency;
    // For lowpass/highpass, Web Audio takes Q in dB: Butterworth (Q = 0.7071) is -3.01 dB.
    f.Q.value = 20 * Math.log10(Math.SQRT1_2);
  }
  a.connect(b);
  return { input: a, output: b };
}

// Split a signal into low / mid / high bands.
function threeBand(ctx, input) {
  const low = lr4(ctx, "lowpass", LOW_HZ);
  const rest = lr4(ctx, "highpass", LOW_HZ);
  const mid = lr4(ctx, "lowpass", HIGH_HZ);
  const high = lr4(ctx, "highpass", HIGH_HZ);
  input.connect(low.input);
  input.connect(rest.input);
  rest.output.connect(mid.input);
  rest.output.connect(high.input);
  return { low: low.output, mid: mid.output, high: high.output };
}

function buildGraph(ctx, element) {
  const source = ctx.createMediaElementSource(element);

  // Always work in stereo (a mono file is up-mixed to identical L and R).
  const stereo = ctx.createGain();
  stereo.channelCount = 2;
  stereo.channelCountMode = "explicit";
  stereo.channelInterpretation = "speakers";
  source.connect(stereo);

  // Dry path (karaoke off) and processed path (karaoke on), crossfaded.
  const dry = gain(ctx, 1);
  const wet = gain(ctx, 0);
  stereo.connect(dry);
  dry.connect(ctx.destination);

  const splitter = ctx.createChannelSplitter(2);
  stereo.connect(splitter);
  const mid = gain(ctx, 1);
  const side = gain(ctx, 1);
  const lToMid = gain(ctx, 0.5);
  const rToMid = gain(ctx, 0.5);
  const lToSide = gain(ctx, 0.5);
  const rToSide = gain(ctx, -0.5);
  splitter.connect(lToMid, 0);
  splitter.connect(rToMid, 1);
  splitter.connect(lToSide, 0);
  splitter.connect(rToSide, 1);
  lToMid.connect(mid);
  rToMid.connect(mid);
  lToSide.connect(side);
  rToSide.connect(side);

  const midBands = threeBand(ctx, mid);
  const sideBands = threeBand(ctx, side); // same filtering, so mid and side stay in phase

  const vocals = gain(ctx, 1); // the center vocal band: this is what the slider turns down
  midBands.mid.connect(vocals);

  const midOut = gain(ctx, 1);
  midBands.low.connect(midOut);
  vocals.connect(midOut);
  midBands.high.connect(midOut);

  const sideOut = gain(ctx, 1);
  sideBands.low.connect(sideOut);
  sideBands.mid.connect(sideOut);
  sideBands.high.connect(sideOut);
  const sideInverted = gain(ctx, -1);
  sideOut.connect(sideInverted);

  // L = mid + side, R = mid - side
  const merger = ctx.createChannelMerger(2);
  midOut.connect(merger, 0, 0);
  midOut.connect(merger, 0, 1);
  sideOut.connect(merger, 0, 0);
  sideInverted.connect(merger, 0, 1);
  merger.connect(wet);
  wet.connect(ctx.destination);

  const ramp = (param, value) => {
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, RAMP_S / 3);
  };

  return {
    source,
    setEnabled(on) {
      ramp(dry.gain, on ? 0 : 1);
      ramp(wet.gain, on ? 1 : 0);
    },
    // 0 = vocals removed as far as possible, 1 = original level
    setVocalLevel(level) {
      ramp(vocals.gain, Math.max(0, Math.min(1, level)));
    },
    dispose() {
      try {
        source.disconnect();
      } catch {
      // already disconnected
    }
    },
  };
}

// Route a media element through the vocal reducer (only once per element).
// The element's URL must allow CORS, or the browser outputs silence.
export function attach(element) {
  const ctx = ensureAudioContext();
  if (!ctx || !element) return null;
  if (!graphs.has(element)) {
    try {
      graphs.set(element, buildGraph(ctx, element));
    } catch (error) {
      console.warn("Vocal reducer unavailable:", error);
      return null;
    }
  }
  return graphs.get(element);
}

export function detach(element) {
  const graph = element && graphs.get(element);
  if (graph) {
    graph.dispose();
    graphs.delete(element);
  }
}

export const getGraph = (element) => (element ? graphs.get(element) : null);

// Only audio served with CORS headers can be processed. Songs cached on
// Cloudinary or Cloudflare R2 can; the temporary source link for a brand-new
// song may not. VITE_AUDIO_CDN_HOST covers an R2 custom domain.
const AUDIO_CDN_HOST = (import.meta.env.VITE_AUDIO_CDN_HOST || "").toLowerCase();

export function canProcess(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.endsWith("cloudinary.com") ||
      host.endsWith(".r2.dev") ||
      (AUDIO_CDN_HOST !== "" && host === AUDIO_CDN_HOST)
    );
  } catch {
    return false;
  }
}
