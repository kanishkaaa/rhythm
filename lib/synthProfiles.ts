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
      const newBpm = 60 + Math.round(m.overall * 80)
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

  return {
    start() { noise.start(); lfo.start() },
    stop() { try { noise.stop(); lfo.stop() } catch {} },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
    setMotion(m: MotionMetrics) {
      lfo.frequency.value = 0.05 + m.overall * 0.15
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
  }
}

// ─── BIRDS ──────────────────────────────────────────────────────────────────

function buildBirds(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  const pitches = [2093, 2349, 2637, 2960, 3136]
  let stopped = false
  let motionTopZone = 0
  let timeouts: ReturnType<typeof setTimeout>[] = []

  function chirp() {
    if (stopped) return
    const count = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < count; i++) {
      const delay = i * 120
      const t = setTimeout(() => {
        if (stopped) return
        const baseFreq = pitches[Math.floor(Math.random() * pitches.length)]
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.value = baseFreq
        const env = ctx.createGain()
        env.gain.value = 0
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 1000
        osc.connect(env); env.connect(hp); hp.connect(gainNode)

        const now = ctx.currentTime
        osc.frequency.setValueAtTime(baseFreq, now)
        osc.frequency.linearRampToValueAtTime(baseFreq + 200, now + 0.08)
        env.gain.setValueAtTime(0, now)
        env.gain.linearRampToValueAtTime(0.6 + motionTopZone * 0.3, now + 0.01)
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
        osc.start(now)
        osc.stop(now + 0.15)
      }, delay)
      timeouts.push(t)
    }

    const density = 1 + motionTopZone * 2
    const next = 800 + Math.random() * (3500 / density - 800)
    const t2 = setTimeout(chirp, next)
    timeouts.push(t2)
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
    setMotion(m: MotionMetrics) { motionTopZone = m.topZone },
  }
}

// ─── COFFEE ─────────────────────────────────────────────────────────────────

function buildCoffee(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let stopped = false
  let timeouts: ReturnType<typeof setTimeout>[] = []

  function tink() {
    if (stopped) return
    const now = ctx.currentTime

    const osc1 = ctx.createOscillator()
    osc1.type = 'sine'
    osc1.frequency.value = 1800
    const osc2 = ctx.createOscillator()
    osc2.type = 'sine'
    osc2.frequency.value = 3600
    const env = ctx.createGain()
    env.gain.value = 0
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
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 3000
    bp.Q.value = 2.5
    const hissGain = ctx.createGain()
    hissGain.gain.value = 0.15
    noise.connect(bp); bp.connect(hissGain); hissGain.connect(gainNode)
    noise.start()
    const t = setTimeout(() => { try { noise.stop() } catch {} }, 400)
    timeouts.push(t)
  }

  function cycle() {
    if (stopped) return
    tink()
    setTimeout(() => { if (!stopped) hiss() }, 250)
    const t = setTimeout(cycle, 500)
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
  }
}

// ─── RAIN ───────────────────────────────────────────────────────────────────

function buildRain(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let stopped = false
  let timeouts: ReturnType<typeof setTimeout>[] = []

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
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 1200 + Math.random() * 1200
    const env = ctx.createGain(); env.gain.value = 0
    osc.connect(env); env.connect(gainNode)
    env.gain.setValueAtTime(0, now)
    env.gain.linearRampToValueAtTime(0.3, now + 0.002)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.025)
    osc.start(now); osc.stop(now + 0.03)
    const t = setTimeout(drop, 80 + Math.random() * 220)
    timeouts.push(t)
  }

  return {
    start() { noise1.start(); noise2.start(); noise3.start(); drop() },
    stop() {
      stopped = true
      timeouts.forEach(t => clearTimeout(t))
      try { noise1.stop(); noise2.stop(); noise3.stop() } catch {}
    },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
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
  const lfoDepth = ctx.createGain(); lfoDepth.gain.value = 0.6
  lfo.connect(lfoDepth); lfoDepth.connect(gainNode.gain)

  const noise2 = makeNoise(ctx)
  const whistle = ctx.createBiquadFilter(); whistle.type = 'bandpass'; whistle.frequency.value = 800; whistle.Q.value = 8
  const wGain = ctx.createGain(); wGain.gain.value = 0.08
  noise2.connect(whistle); whistle.connect(wGain); wGain.connect(gainNode)

  return {
    start() { noise.start(); noise2.start(); lfo.start() },
    stop() { try { noise.stop(); noise2.stop(); lfo.stop() } catch {} },
    setVolume(v) { gainNode.gain.value = v },
    setPan(p) { panNode.pan.value = p },
  }
}

// ─── FIRE ───────────────────────────────────────────────────────────────────

function buildFire(ctx: AudioContext, dest: AudioNode): SynthInstance {
  const { gainNode, panNode } = buildGainPan(ctx, dest)
  let stopped = false
  let timeouts: ReturnType<typeof setTimeout>[] = []

  const pink = makePinkNoise(ctx)
  const pinkGain = ctx.createGain(); pinkGain.gain.value = 0.5
  pink.connect(pinkGain); pinkGain.connect(gainNode)

  function crackle() {
    if (stopped) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = 80 + Math.random() * 100
    const env = ctx.createGain(); env.gain.value = 0
    const peak = ctx.createBiquadFilter(); peak.type = 'peaking'; peak.frequency.value = 1000; peak.gain.value = 6
    osc.connect(env); env.connect(peak); peak.connect(gainNode)
    env.gain.setValueAtTime(0, now)
    env.gain.linearRampToValueAtTime(0.35, now + 0.003)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.03)
    osc.start(now); osc.stop(now + 0.04)
    const t = setTimeout(crackle, 100 + Math.random() * 500)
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

    // lub
    const osc1 = ctx.createOscillator(); osc1.type = 'sine'; osc1.frequency.value = 60
    const env1 = ctx.createGain(); env1.gain.value = 0
    osc1.connect(env1); env1.connect(filter)
    osc1.frequency.setValueAtTime(70, now + lookahead)
    osc1.frequency.linearRampToValueAtTime(50, now + lookahead + 0.12)
    env1.gain.setValueAtTime(0, now + lookahead)
    env1.gain.linearRampToValueAtTime(0.9, now + lookahead + 0.01)
    env1.gain.exponentialRampToValueAtTime(0.001, now + lookahead + 0.12)
    osc1.start(now + lookahead); osc1.stop(now + lookahead + 0.15)

    // dub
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
      const newBpm = Math.round(50 + m.overall * 50)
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
