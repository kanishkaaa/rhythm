'use client'

import { useState, useEffect, useCallback } from 'react'
import type { ElementId, ElementLayer } from '@/lib/rhythmTypes'
import { useAudioEngine } from '@/hooks/useAudioEngine'
import { useElementSynth } from '@/hooks/useElementSynth'
import { useCameraMotion } from '@/hooks/useCameraMotion'
import { useRecorder } from '@/hooks/useRecorder'
import Visualizer from '@/components/rhythm/Visualizer'
import ElementMixer from '@/components/rhythm/ElementMixer'
import CameraMode from '@/components/rhythm/CameraMode'

let layerIdCounter = 0
function nextId() { return `layer-${++layerIdCounter}` }

function fmtDuration(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function RhythmPage() {
  const [mode, setMode] = useState<'mixer' | 'camera'>('mixer')
  const [layers, setLayers] = useState<ElementLayer[]>([])
  const [isStarted, setIsStarted] = useState(false)

  const { startEngine, resumeIfSuspended, audioCtx, masterGain, analyser, isReady } =
    useAudioEngine()
  const { setMotionForAll } = useElementSynth({ layers, audioCtx, masterGain })
  const { videoRef, startCamera, stopCamera, isActive: cameraActive, motionMetrics, motionGridRef, error: cameraError } =
    useCameraMotion()
  const { startRecording, stopRecording, isRecording, duration } =
    useRecorder({ audioCtx, masterGain })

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
      <header className="flex items-center justify-between px-4 py-3 border-b border-[#1c1c1c] gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <a href="/" className="text-xs shrink-0 transition-colors" style={{ color: '#6e6a64' }}>
            ← back
          </a>
          <span className="text-[#1c1c1c] shrink-0">/</span>
          <span className="text-sm font-medium truncate">
            kanishka. <span style={{ color: '#d4a96a' }}>/ rhythm</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Record button — only shown after engine starts */}
          {isReady && (
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs transition-all"
              style={isRecording ? {
                background: 'rgba(239,68,68,0.12)',
                border: '1px solid rgba(239,68,68,0.35)',
                color: '#f87171',
              } : {
                background: 'rgba(212,169,106,0.08)',
                border: '1px solid rgba(212,169,106,0.2)',
                color: '#6e6a64',
              }}
            >
              {isRecording ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                  <span>{fmtDuration(duration)}</span>
                  <span style={{ color: '#6e6a64' }}>stop</span>
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#6e6a64' }} />
                  <span>rec</span>
                </>
              )}
            </button>
          )}

          {/* Mode toggle */}
          <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: '#0f0f0f', border: '1px solid #1c1c1c' }}>
            {(['mixer', 'camera'] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="px-3 py-1 rounded-md text-xs transition-all whitespace-nowrap"
                style={{
                  background: mode === m ? 'rgba(212,169,106,0.15)' : 'transparent',
                  color: mode === m ? '#d4a96a' : '#6e6a64',
                  border: mode === m ? '1px solid rgba(212,169,106,0.3)' : '1px solid transparent',
                }}
              >
                {m === 'mixer' ? '♩ mix' : '📷 cam'}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Visualizer */}
      <div className="border-b border-[#1c1c1c]">
        <Visualizer analyser={isReady ? analyser : null} layers={layers} />
      </div>

      {/* Camera-active strip when in mixer mode */}
      {mode === 'mixer' && cameraActive && (
        <div
          className="flex items-center gap-2 px-4 py-1.5 text-xs border-b border-[#1c1c1c]"
          style={{ background: 'rgba(212,169,106,0.04)' }}
        >
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: '#d4a96a' }} />
          <span style={{ color: '#d4a96a' }}>camera active</span>
          <span style={{ color: '#6e6a64' }}>· motion {Math.round(motionMetrics.overall * 100)}%</span>
          <button
            onClick={() => setMode('camera')}
            className="ml-auto text-xs"
            style={{ color: '#6e6a64' }}
          >
            view →
          </button>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 p-4">
        {mode === 'mixer' ? (
          <ElementMixer
            layers={layers}
            motionMetrics={cameraActive ? motionMetrics : undefined}
            cameraActive={cameraActive}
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
            motionGridRef={motionGridRef}
            layers={layers}
            error={cameraError}
            onStart={startCamera}
            onStop={stopCamera}
          />
        )}
      </main>

      {/* Begin overlay */}
      {!isStarted && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50 px-6"
          style={{ background: 'rgba(7,7,7,0.95)' }}
        >
          <div className="flex flex-col items-center gap-6 text-center max-w-xs w-full">
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-light tracking-wide" style={{ color: '#ede8df' }}>
                rhythm
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: '#6e6a64' }}>
                layer natural sounds into a personal soundscape.<br />
                your movement shapes the audio in real time. record and export.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 w-full">
              {[
                ['🌊', 'tap elements to layer sounds'],
                ['📷', 'enable camera — wave your hand to shape intensity'],
                ['⏺', 'hit rec to capture and download your composition'],
              ].map(([icon, text]) => (
                <div key={text} className="flex items-start gap-2.5 text-left">
                  <span className="text-sm shrink-0 mt-0.5">{icon}</span>
                  <span className="text-xs" style={{ color: '#6e6a64' }}>{text}</span>
                </div>
              ))}
            </div>

            <button
              onClick={handleBegin}
              className="px-10 py-3 rounded-xl text-sm tracking-widest uppercase transition-all w-full"
              style={{
                background: 'rgba(212,169,106,0.1)',
                border: '1px solid rgba(212,169,106,0.4)',
                color: '#d4a96a',
              }}
            >
              begin
            </button>
            <p className="text-[10px]" style={{ color: '#3a3832' }}>
              pure web audio · no files loaded · recordings stay on your device
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
