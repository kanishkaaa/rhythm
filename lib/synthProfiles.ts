import type { ElementId, MotionMetrics, SynthInstance, SynthProfile } from './rhythmTypes'

function makeNoise(ctx: AudioContext): AudioBufferSourceNode {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  return src
}

function makePinkNoise(ctx: AudioContext): AudioBufferSourceNode {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + white * 0.0555179
    b1 = 0.99332 * b1 + white * 0.0750759
    b2 = 0.96900 * b2 + white * 0.1538520
    b3 = 0.86650 * b3 + white * 0.3104856
    b4 = 0.55000 * b4 + white * 0.5329522
    b5 = -0.7616 * b5 - white * 0.0168980
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
    b6 = white * 0.115926
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  return src
}

function buildGainPan(
  ctx: AudioContext,
  dest: AudioNode,
  initialGain = 1,
): { gainNode: GainNode; panNode: StereoPannerNode } {
  const gainNode = ctx.createGain()
  gainNode.gain.value = initialGain
  const panNode = ctx.createStereoPanner()
  panNode.pan.value = 0
  gainNode.connect(panNode)
  panNode.connect(dest)
  return { gainNode, panNode }
}

// ─── WALKING ────────────────────────────────────────────────────────────────

function buildWalking(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  const envGain = ctx.createGain()
  envGain.gain.value = 0
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 200
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = 80
  osc.connect(envGain)
  envGain.connect(filter)
  filter.connect(gainNode)

  let bpm = 110
  let intervalId: ReturnType<typeof setInterval> | null = null
  let stopped = false

  function scheduleThump() {
    if (stopped) return
    const now = ctx.currentTime
    const lookahead = 0.1
    osc.frequency.cancelScheduledValues(now)
    osc.frequency.setValueAtTime(90, now + lookahead)
    osc.frequency.linearRampToValueAtTime(60, now + lookahead + 0.18)
    envGain.gain.cancelScheduledValues(now)
    envGain.gain.setValueAtTime(0, now + lookahead)
    envGain.gain.linearRampToValueAtTime(0.8, now + lookahead + 0.01)
    envGain.gain.exponentialRampToValueAtTime(0.001, now + lookahead + 0.18)
  }

  return {
    start() {
      osc.start()
      scheduleThump()
      intervalId = setInterval(() => scheduleThump(), (60 / bpm) * 1000)
    },
    stop() {
      stopped = true
      if (intervalId) clearInterval(intervalId)
      try { osc.stop() } catch {}
    },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // dramatic range: slow stroll → sprint
      const newBpm = Math.round(40 + m.overall * 140)
      if (Math.abs(newBpm - bpm) > 2) {
        bpm = newBpm
        if (intervalId) clearInterval(intervalId)
        intervalId = setInterval(() => scheduleThump(), (60 / bpm) * 1000)
      }
    },
  }
}

// ─── SEA ────────────────────────────────────────────────────────────────────

function buildSea(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  const noise = makeNoise(ctx)
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 400
  bp.Q.value = 0.3
  const shelf = ctx.createBiquadFilter()
  shelf.type = 'lowshelf'
  shelf.frequency.value = 200
  shelf.gain.value = 8
  noise.connect(bp)
  bp.connect(shelf)
  shelf.connect(gainNode)

  const lfo = ctx.createOscillator()
  lfo.type = 'sine'
  lfo.frequency.value = 0.08
  const lfoDepth = ctx.createGain()
  lfoDepth.gain.value = 0.4
  lfo.connect(lfoDepth)
  lfoDepth.connect(gainNode.gain)

  let baseVolume = 1

  return {
    start() { noise.start(); lfo.start() },
    stop() { try { noise.stop(); lfo.stop() } catch {} },
    setVolume(v) { baseVolume = v; gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // rough sea: faster choppier waves + filter opens up
      lfo.frequency.value = 0.04 + m.overall * 0.5
      lfoDepth.gain.value = 0.2 + m.overall * 0.7
      bp.frequency.value = 400 + m.overall * 1200
    },
  }
}

// ─── TREES ──────────────────────────────────────────────────────────────────

function buildTrees(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  const merger = ctx.createGain()
  merger.connect(gainNode)

  const noise1 = makeNoise(ctx)
  const bp1 = ctx.createBiquadFilter()
  bp1.type = 'bandpass'
  bp1.frequency.value = 2800
  const g1 = ctx.createGain()
  g1.gain.value = 0.5
  noise1.connect(bp1); bp1.connect(g1); g1.connect(merger)

  const noise2 = makeNoise(ctx)
  const bp2 = ctx.createBiquadFilter()
  bp2.type = 'bandpass'
  bp2.frequency.value = 1200
  bp2.Q.value = 0.5
  const g2 = ctx.createGain()
  g2.gain.value = 0.5
  noise2.connect(bp2); bp2.connect(g2); g2.connect(merger)

  const lfo = ctx.createOscillator()
  lfo.type = 'sine'
  lfo.frequency.value = 0.3
  const lfoDepth = ctx.createGain()
  lfoDepth.gain.value = 0.25
  lfo.connect(lfoDepth)
  lfoDepth.connect(gainNode.gain)

  return {
    start() { noise1.start(); noise2.start(); lfo.start() },
    stop() { try { noise1.stop(); noise2.stop(); lfo.stop() } catch {} },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // wind picking up: faster tremolo + more rustle
      lfo.frequency.value = 0.1 + m.overall * 4
      lfoDepth.gain.value = 0.1 + m.overall * 0.7
    },
  }
}

// ─── BIRDS ──────────────────────────────────────────────────────────────────
// Two-part chirps with vibrato + triangle waves for natural warmth

function buildBirds(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)

  // Four call types: low warble, mid trill, high tweet, bright tweet
  const callSets = [
    [523, 659],   // C5, E5 — warm low call
    [784, 1047],  // G5, C6 — mid whistle
    [1319, 1568], // E6, G6 — clear chirp
    [2093, 2637], // C7, E7 — bright tweet
  ]

  let stopped = false
  let motionLevel = 0
  let timeouts: ReturnType<typeof setTimeout>[] = []

  function tone(freq: number, startOffset: number, dur: number, amp: number) {
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = freq

    // subtle vibrato
    const vib = ctx.createOscillator(); vib.type = 'sine'; vib.frequency.value = 7 + Math.random() * 3
    const vibDepth = ctx.createGain(); vibDepth.gain.value = freq * 0.015
    vib.connect(vibDepth); vibDepth.connect(osc.frequency)

    // second harmonic for body
    const harm = ctx.createOscillator(); harm.type = 'sine'; harm.frequency.value = freq * 2
    const harmGain = ctx.createGain(); harmGain.gain.value = 0.15

    const env = ctx.createGain(); env.gain.value = 0
    osc.connect(env); harm.connect(harmGain); harmGain.connect(env)
    env.connect(gainNode)

    const now = ctx.currentTime + startOffset
    // slight upward pitch sweep on attack
    osc.frequency.setValueAtTime(freq * 0.96, now)
    osc.frequency.linearRampToValueAtTime(freq * 1.04, now + dur * 0.4)
    osc.frequency.linearRampToValueAtTime(freq, now + dur)

    env.gain.setValueAtTime(0, now)
    env.gain.linearRampToValueAtTime(amp, now + 0.012)
    env.gain.setValueAtTime(amp, now + dur * 0.6)
    env.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02)

    osc.start(now); osc.stop(now + dur + 0.05)
    vib.start(now); vib.stop(now + dur + 0.05)
    harm.start(now); harm.stop(now + dur + 0.05)
  }

  function chirp() {
    if (stopped) return

    const [f1, f2] = callSets[Math.floor(Math.random() * callSets.length)]
    const dur = 0.06 + Math.random() * 0.08
    const gap = 0.02 + Math.random() * 0.04
    const amp = 0.4 + Math.random() * 0.3

    // first note
    tone(f1, 0, dur, amp)
    // second note (slightly higher/lower for natural call)
    const ratio = Math.random() > 0.5 ? 1.05 : 0.95
    tone(f2 * ratio, dur + gap, dur * 0.8, amp * 0.8)

    // occasionally a third grace note
    if (Math.random() > 0.6) tone(f1 * 1.08, (dur + gap) * 2, dur * 0.5, amp * 0.5)

    // next chirp: denser when motion detected
    const minGap = Math.max(300, 600 - motionLevel * 450)
    const maxGap = Math.max(minGap + 200, 2800 - motionLevel * 2200)
    const t = setTimeout(chirp, minGap + Math.random() * (maxGap - minGap))
    timeouts.push(t)
  }

  return {
    start() { chirp() },
    stop() {
      stopped = true
      timeouts.forEach(t => clearTimeout(t))
      timeouts = []
    },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // motion makes birds louder and more frequent
      motionLevel = m.overall
    },
  }
}

// ─── COFFEE ─────────────────────────────────────────────────────────────────

function buildCoffee(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let stopped = false
  let stirRate = 500
  let timeouts: ReturnType<typeof setTimeout>[] = []

  function tink() {
    if (stopped) return
    const now = ctx.currentTime
    const osc1 = ctx.createOscillator(); osc1.type = 'sine'; osc1.frequency.value = 1800
    const osc2 = ctx.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = 3600
    const env = ctx.createGain(); env.gain.value = 0
    osc1.connect(env); osc2.connect(env); env.connect(gainNode)
    env.gain.setValueAtTime(0, now)
    env.gain.linearRampToValueAtTime(0.4, now + 0.005)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
    osc1.start(now); osc1.stop(now + 0.1)
    osc2.start(now); osc2.stop(now + 0.1)
  }

  function hiss() {
    if (stopped) return
    const noise = makeNoise(ctx)
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 2.5
    const hissGain = ctx.createGain(); hissGain.gain.value = 0.15
    noise.connect(bp); bp.connect(hissGain); hissGain.connect(gainNode)
    noise.start()
    const t = setTimeout(() => { try { noise.stop() } catch {} }, Math.min(stirRate * 0.7, 400))
    timeouts.push(t)
  }

  function cycle() {
    if (stopped) return
    tink()
    setTimeout(() => { if (!stopped) hiss() }, stirRate * 0.5)
    const t = setTimeout(cycle, stirRate)
    timeouts.push(t)
  }

  return {
    start() { cycle() },
    stop() {
      stopped = true
      timeouts.forEach(t => clearTimeout(t))
      timeouts = []
    },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // faster stirring with motion
      stirRate = Math.round(150 + (1 - m.overall) * 450)
    },
  }
}

// ─── RAIN ───────────────────────────────────────────────────────────────────

function buildRain(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let stopped = false
  let timeouts: ReturnType<typeof setTimeout>[] = []
  let dropInterval = 150
  let baseVolume = 1

  const noise1 = makeNoise(ctx)
  const bp1 = ctx.createBiquadFilter(); bp1.type = 'bandpass'; bp1.frequency.value = 2000
  const g1 = ctx.createGain(); g1.gain.value = 0.35
  noise1.connect(bp1); bp1.connect(g1); g1.connect(gainNode)

  const noise2 = makeNoise(ctx)
  const bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 4000
  const g2 = ctx.createGain(); g2.gain.value = 0.25
  noise2.connect(bp2); bp2.connect(g2); g2.connect(gainNode)

  const noise3 = makeNoise(ctx)
  const shelf = ctx.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 300; shelf.gain.value = 6
  const g3 = ctx.createGain(); g3.gain.value = 0.2
  noise3.connect(shelf); shelf.connect(g3); g3.connect(gainNode)

  function drop() {
    if (stopped) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator(); osc.type = 'sine'
    osc.frequency.value = 1000 + Math.random() * 1600
    const env = ctx.createGain(); env.gain.value = 0
    osc.connect(env); env.connect(gainNode)
    env.gain.setValueAtTime(0, now)
    env.gain.linearRampToValueAtTime(0.3, now + 0.002)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.025)
    osc.start(now); osc.stop(now + 0.03)
    const t = setTimeout(drop, dropInterval * (0.5 + Math.random()))
    timeouts.push(t)
  }

  return {
    start() { noise1.start(); noise2.start(); noise3.start(); drop() },
    stop() {
      stopped = true
      timeouts.forEach(t => clearTimeout(t))
      try { noise1.stop(); noise2.stop(); noise3.stop() } catch {}
    },
    setVolume(v) { baseVolume = v; gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // heavy downpour: drops 10× more frequent, noise layer louder
      dropInterval = Math.round(20 + (1 - m.overall) * 280)
      g1.gain.value = 0.35 + m.overall * 0.5
      g2.gain.value = 0.25 + m.overall * 0.4
    },
  }
}

// ─── WIND ───────────────────────────────────────────────────────────────────

function buildWind(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)

  const noise = makeNoise(ctx)
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 250
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600
  noise.connect(bp); bp.connect(lp); lp.connect(gainNode)

  const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.04
  const lfoDepth = ctx.createGain(); lfoDepth.gain.value = 0.5
  lfo.connect(lfoDepth); lfoDepth.connect(gainNode.gain)

  const noise2 = makeNoise(ctx)
  const whistle = ctx.createBiquadFilter(); whistle.type = 'bandpass'; whistle.frequency.value = 800; whistle.Q.value = 8
  const wGain = ctx.createGain(); wGain.gain.value = 0.06
  noise2.connect(whistle); whistle.connect(wGain); wGain.connect(gainNode)

  return {
    start() { noise.start(); noise2.start(); lfo.start() },
    stop() { try { noise.stop(); noise2.stop(); lfo.stop() } catch {} },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // gale: gust cycle speeds up, filter opens, whistle louder
      lfo.frequency.value = 0.02 + m.overall * 0.8
      lfoDepth.gain.value = 0.2 + m.overall * 0.75
      bp.frequency.value = 250 + m.overall * 500
      wGain.gain.value = 0.04 + m.overall * 0.25
    },
  }
}

// ─── FIRE ───────────────────────────────────────────────────────────────────

function buildFire(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let stopped = false
  let crackleRate = 350
  let crackleAmp = 0.35
  let timeouts: ReturnType<typeof setTimeout>[] = []

  const pink = makePinkNoise(ctx)
  const pinkGain = ctx.createGain(); pinkGain.gain.value = 0.5
  pink.connect(pinkGain); pinkGain.connect(gainNode)

  function crackle() {
    if (stopped) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'
    osc.frequency.value = 60 + Math.random() * 140
    const env = ctx.createGain(); env.gain.value = 0
    const peak = ctx.createBiquadFilter(); peak.type = 'peaking'; peak.frequency.value = 900 + Math.random() * 400; peak.gain.value = 8
    osc.connect(env); env.connect(peak); peak.connect(gainNode)
    env.gain.setValueAtTime(0, now)
    env.gain.linearRampToValueAtTime(crackleAmp, now + 0.003)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.03)
    osc.start(now); osc.stop(now + 0.04)
    const t = setTimeout(crackle, crackleRate * Math.random())
    timeouts.push(t)
  }

  return {
    start() { pink.start(); crackle() },
    stop() {
      stopped = true
      timeouts.forEach(t => clearTimeout(t))
      try { pink.stop() } catch {}
    },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // roaring fire: faster crackles, louder, more pink noise
      crackleRate = Math.round(30 + (1 - m.overall) * 570)
      crackleAmp = 0.25 + m.overall * 0.6
      pinkGain.gain.value = 0.4 + m.overall * 0.5
    },
  }
}

// ─── HEARTBEAT ──────────────────────────────────────────────────────────────

function buildHeartbeat(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let bpm = 72
  let intervalId: ReturnType<typeof setInterval> | null = null
  let stopped = false

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 120
  filter.Q.value = 2
  filter.connect(gainNode)

  function scheduleBeat() {
    if (stopped) return
    const now = ctx.currentTime
    const lookahead = 0.1

    const osc1 = ctx.createOscillator(); osc1.type = 'sine'; osc1.frequency.value = 60
    const env1 = ctx.createGain(); env1.gain.value = 0
    osc1.connect(env1); env1.connect(filter)
    osc1.frequency.setValueAtTime(70, now + lookahead)
    osc1.frequency.linearRampToValueAtTime(50, now + lookahead + 0.12)
    env1.gain.setValueAtTime(0, now + lookahead)
    env1.gain.linearRampToValueAtTime(0.9, now + lookahead + 0.01)
    env1.gain.exponentialRampToValueAtTime(0.001, now + lookahead + 0.12)
    osc1.start(now + lookahead); osc1.stop(now + lookahead + 0.15)

    const osc2 = ctx.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = 60
    const env2 = ctx.createGain(); env2.gain.value = 0
    osc2.connect(env2); env2.connect(filter)
    osc2.frequency.setValueAtTime(65, now + lookahead + 0.2)
    osc2.frequency.linearRampToValueAtTime(48, now + lookahead + 0.29)
    env2.gain.setValueAtTime(0, now + lookahead + 0.2)
    env2.gain.linearRampToValueAtTime(0.7, now + lookahead + 0.21)
    env2.gain.exponentialRampToValueAtTime(0.001, now + lookahead + 0.29)
    osc2.start(now + lookahead + 0.2); osc2.stop(now + lookahead + 0.32)
  }

  return {
    start() {
      scheduleBeat()
      intervalId = setInterval(() => scheduleBeat(), (60 / bpm) * 1000)
    },
    stop() {
      stopped = true
      if (intervalId) clearInterval(intervalId)
    },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // panic to rest: 40–150 BPM
      const newBpm = Math.round(40 + m.overall * 110)
      if (Math.abs(newBpm - bpm) > 2) {
        bpm = newBpm
        if (intervalId) clearInterval(intervalId)
        intervalId = setInterval(() => scheduleBeat(), (60 / bpm) * 1000)
      }
    },
  }
}

// ─── BREATH ─────────────────────────────────────────────────────────────────

function buildBreath(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)

  const noise = makeNoise(ctx)
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 1.2
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300
  noise.connect(bp); bp.connect(hp); hp.connect(gainNode)

  const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.2
  const lfoDepth = ctx.createGain(); lfoDepth.gain.value = 0.5
  lfo.connect(lfoDepth); lfoDepth.connect(gainNode.gain)

  return {
    start() { noise.start(); lfo.start() },
    stop() { try { noise.stop(); lfo.stop() } catch {} },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // heavy breathing: faster + higher breath filter
      lfo.frequency.value = 0.1 + m.overall * 1.2
      bp.frequency.value = 600 + m.overall * 800
    },
  }
}

// ─── HAND ───────────────────────────────────────────────────────────────────

function buildHand(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest, 0.2)

  const noise = makeNoise(ctx)
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 180; bp.Q.value = 2
  const shelf = ctx.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 100; shelf.gain.value = 6
  noise.connect(bp); bp.connect(shelf); shelf.connect(gainNode)

  const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 40
  const subGain = ctx.createGain(); subGain.gain.value = 0.08
  sub.connect(subGain); subGain.connect(gainNode)

  return {
    start() { noise.start(); sub.start() },
    stop() { try { noise.stop(); sub.stop() } catch {} },
    setVolume(v) { gainNode.gain.value = v * 0.2 },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      // hand motion directly drives the rumble intensity
      gainNode.gain.value = 0.05 + m.overall * 0.6
      bp.frequency.value = 120 + m.overall * 200
    },
  }
}

// ─── PROFILES MAP ───────────────────────────────────────────────────────────

export const synthProfiles: Record<ElementId, SynthProfile> = {
  walking: { label: 'walking', emoji: '🚶', build: buildWalking },
  sea: { label: 'sea', emoji: '🌊', build: buildSea },
  trees: { label: 'trees', emoji: '🌲', build: buildTrees },
  birds: { label: 'birds', emoji: '🐦', build: buildBirds },
  coffee: { label: 'coffee', emoji: '☕', build: buildCoffee },
  rain: { label: 'rain', emoji: '🌧️', build: buildRain },
  wind: { label: 'wind', emoji: '💨', build: buildWind },
  fire: { label: 'fire', emoji: '🔥', build: buildFire },
  heartbeat: { label: 'heartbeat', emoji: '💗', build: buildHeartbeat },
  breath: { label: 'breath', emoji: '🫁', build: buildBreath },
  hand: { label: 'hand', emoji: '🤚', build: buildHand },
}

// which elements visibly respond to motion (for UI badges)
export const motionReactive: Set<ElementId> = new Set<ElementId>([
  'walking', 'sea', 'trees', 'birds', 'coffee', 'rain', 'wind', 'fire', 'heartbeat', 'breath', 'hand',
])
