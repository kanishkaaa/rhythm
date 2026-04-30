'use client'

import { useCallback, useRef, useState } from 'react'

export function useAudioEngine() {
  const [isReady, setIsReady] = useState(false)
  const ctxRef = useRef<AudioContext | null>(null)
  const masterGainRef = useRef<GainNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)

  const startEngine = useCallback(() => {
    if (ctxRef.current) return

    // Safari fallback
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()

    const masterGain = ctx.createGain()
    masterGain.gain.value = 0.8

    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    analyser.smoothingTimeConstant = 0.8

    masterGain.connect(analyser)
    analyser.connect(ctx.destination)

    ctxRef.current = ctx
    masterGainRef.current = masterGain
    analyserRef.current = analyser
    setIsReady(true)
  }, [])

  const stopEngine = useCallback(() => {
    ctxRef.current?.close()
    ctxRef.current = null
    masterGainRef.current = null
    analyserRef.current = null
    setIsReady(false)
  }, [])

  const resumeIfSuspended = useCallback(() => {
    if (ctxRef.current?.state === 'suspended') {
      ctxRef.current.resume()
    }
  }, [])

  return {
    startEngine,
    stopEngine,
    resumeIfSuspended,
    audioCtx: ctxRef.current,
    masterGain: masterGainRef.current,
    analyser: analyserRef.current,
    isReady,
  }
}
