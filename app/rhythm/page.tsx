'use client'

import { useState, useEffect, useCallback } from 'react'
import type { ElementId, ElementLayer } from '@/lib/rhythmTypes'
import { useAudioEngine } from '@/hooks/useAudioEngine'
import { useElementSynth } from '@/hooks/useElementSynth'
import { useCameraMotion } from '@/hooks/useCameraMotion'
import Visualizer from '@/components/rhythm/Visualizer'
import ElementMixer from '@/components/rhythm/ElementMixer'
import CameraMode from '@/components/rhythm/CameraMode'

let layerIdCounter = 0
function nextId() { return `layer-${++layerIdCounter}` }

export default function RhythmPage() {
  const [mode, setMode] = useState<'mixer' | 'camera'>('mixer')
  const [layers, setLayers] = useState<ElementLayer[]>([])
  const [isStarted, setIsStarted] = useState(false)

  const { startEngine, stopEngine, resumeIfSuspended, audioCtx, masterGain, analyser, isReady } =
    useAudioEngine()
  const { setMotionForAll } = useElementSynth({ layers, audioCtx, masterGain })
  const { videoRef, startCamera, stopCamera, isActive: cameraActive, motionMetrics, error: cameraError } =
    useCameraMotion()

  // Forward motion to synth instances
  useEffect(() => {
    if (cameraActive) setMotionForAll(motionMetrics)
  }, [motionMetrics, cameraActive, setMotionForAll])

  const handleBegin = useCallback(() => {
    startEngine()
    setIsStarted(true)
  }, [startEngine])

  const handleAdd = useCallback((elementId: ElementId) => {
    resumeIfSuspended()
    setLayers(prev => [...prev, { id: nextId(), elementId, volume: 0.7, pan: 0 }])
  }, [resumeIfSuspended])

  const handleRemove = useCallback((id: string) => {
    setLayers(prev => prev.filter(l => l.id !== id))
  }, [])

  const handleVolumeChange = useCallback((id: string, volume: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, volume } : l))
  }, [])

  const handlePanChange = useCallback((id: string, pan: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, pan } : l))
  }, [])

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: '#070707', color: '#ede8df' }}
      onClick={resumeIfSuspended}
    >
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-[#1c1c1c]">
        <div className="flex items-center gap-2">
          <a
            href="/"
            className="text-xs text-[#6e6a64] hover:text-[#ede8df] transition-colors"
          >
            ← back
          </a>
          <span className="text-[#1c1c1c]">/</span>
          <span className="text-sm font-medium">kanishka. <span className="text-[#d4a96a]">/ rhythm</span></span>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0f0f0f] border border-[#1c1c1c]">
          {(['mixer', 'camera'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={[
                'px-3 py-1 rounded-md text-xs transition-all',
                mode === m
                  ? 'bg-[#d4a96a]/15 text-[#d4a96a] border border-[#d4a96a]/30'
                  : 'text-[#6e6a64] hover:text-[#ede8df]',
              ].join(' ')}
            >
              {m === 'mixer' ? '♩ mixer' : '📷 camera'}
            </button>
          ))}
        </div>
      </header>

      {/* Visualizer */}
      <div className="border-b border-[#1c1c1c]">
        <Visualizer analyser={isReady ? analyser : null} layers={layers} />
      </div>

      {/* Main content */}
      <main className="flex-1 p-4">
        {mode === 'mixer' ? (
          <ElementMixer
            layers={layers}
            onAdd={handleAdd}
            onVolumeChange={handleVolumeChange}
            onPanChange={handlePanChange}
            onRemove={handleRemove}
          />
        ) : (
          <CameraMode
            videoRef={videoRef}
            isActive={cameraActive}
            motionMetrics={motionMetrics}
            error={cameraError}
            onStart={startCamera}
            onStop={stopCamera}
          />
        )}
      </main>

      {/* Begin overlay */}
      {!isStarted && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: 'rgba(7,7,7,0.92)' }}>
          <div className="flex flex-col items-center gap-6 text-center px-8">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-light tracking-wide" style={{ color: '#ede8df' }}>rhythm</h1>
              <p className="text-xs" style={{ color: '#6e6a64' }}>
                layer natural sounds into music
              </p>
            </div>
            <button
              onClick={handleBegin}
              className="px-8 py-3 rounded-xl text-sm tracking-widest uppercase transition-all"
              style={{
                background: 'rgba(212,169,106,0.1)',
                border: '1px solid rgba(212,169,106,0.4)',
                color: '#d4a96a',
              }}
              onMouseEnter={e => {
                ;(e.currentTarget as HTMLButtonElement).style.background = 'rgba(212,169,106,0.2)'
              }}
              onMouseLeave={e => {
                ;(e.currentTarget as HTMLButtonElement).style.background = 'rgba(212,169,106,0.1)'
              }}
            >
              begin
            </button>
            <p className="text-[10px]" style={{ color: '#6e6a64' }}>
              initialises audio · no files downloaded
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
