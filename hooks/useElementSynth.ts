'use client'

import { useEffect, useRef, useCallback } from 'react'
import type { ElementLayer, MotionMetrics, SynthInstance } from '@/lib/rhythmTypes'
import { synthProfiles } from '@/lib/synthProfiles'

interface Props {
  layers: ElementLayer[]
  audioCtx: AudioContext | null
  masterGain: GainNode | null
}

export function useElementSynth({ layers, audioCtx, masterGain }: Props) {
  const instancesRef = useRef<Map<string, SynthInstance>>(new Map())
  const prevLayersRef = useRef<ElementLayer[]>([])

  useEffect(() => {
    if (!audioCtx || !masterGain) return

    const prev = prevLayersRef.current
    const prevIds = new Set(prev.map(l => l.id))
    const nextIds = new Set(layers.map(l => l.id))

    // Remove layers that disappeared
    for (const layer of prev) {
      if (!nextIds.has(layer.id)) {
        const inst = instancesRef.current.get(layer.id)
        if (inst) {
          inst.stop()
          instancesRef.current.delete(layer.id)
        }
      }
    }

    // Add new layers
    for (const layer of layers) {
      if (!prevIds.has(layer.id)) {
        const profile = synthProfiles[layer.elementId]
        if (!profile) continue
        const inst = profile.build(audioCtx, masterGain)
        inst.setVolume(layer.volume)
        inst.setPan(layer.pan)
        inst.start()
        instancesRef.current.set(layer.id, inst)
      }
    }

    // Update volume/pan for existing layers
    for (const layer of layers) {
      if (prevIds.has(layer.id)) {
        const inst = instancesRef.current.get(layer.id)
        if (!inst) continue
        const prevLayer = prev.find(l => l.id === layer.id)
        if (!prevLayer) continue
        if (prevLayer.volume !== layer.volume) inst.setVolume(layer.volume)
        if (prevLayer.pan !== layer.pan) inst.setPan(layer.pan)
      }
    }

    prevLayersRef.current = layers
  }, [layers, audioCtx, masterGain])

  // Stop all on unmount
  useEffect(() => {
    return () => {
      Array.from(instancesRef.current.values()).forEach(inst => {
        try { inst.stop() } catch {}
      })
      instancesRef.current.clear()
    }
  }, [])

  const setMotionForAll = useCallback((m: MotionMetrics) => {
    Array.from(instancesRef.current.values()).forEach(inst => {
      inst.setMotion?.(m)
    })
  }, [])

  return { setMotionForAll }
}
