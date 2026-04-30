'use client'

import { useEffect, useRef } from 'react'
import type { MotionMetrics, ElementLayer, ElementId } from '@/lib/rhythmTypes'
import { synthProfiles } from '@/lib/synthProfiles'
import { GRID_COLS, GRID_ROWS } from '@/hooks/useCameraMotion'

function computeCentroid(grid: number[]): { x: number; y: number } | null {
  let sumX = 0, sumY = 0, total = 0
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i]
    if (v > 0.08) {
      sumX += ((i % GRID_COLS) + 0.5) * v
      sumY += (Math.floor(i / GRID_COLS) + 0.5) * v
      total += v
    }
  }
  if (total < 0.4) return null
  return { x: sumX / total / GRID_COLS, y: sumY / total / GRID_ROWS }
}

function getMotionLabel(id: ElementId, m: MotionMetrics): string {
  const p = m.overall
  switch (id) {
    case 'walking':   return `${Math.round(40 + p * 140)} bpm`
    case 'sea':       return p > 0.6 ? 'stormy' : p > 0.25 ? 'choppy' : 'calm'
    case 'rain':      return p > 0.6 ? 'downpour' : p > 0.25 ? 'shower' : 'drizzle'
    case 'wind':      return p > 0.6 ? 'gale' : p > 0.25 ? 'breeze' : 'still'
    case 'fire':      return p > 0.6 ? 'roaring' : p > 0.25 ? 'crackling' : 'embers'
    case 'birds':     return p > 0.6 ? 'flock' : p > 0.2 ? 'singing' : 'resting'
    case 'heartbeat': return `${Math.round(40 + p * 110)} bpm`
    case 'breath':    return p > 0.5 ? 'rapid' : 'slow'
    case 'trees':     return p > 0.5 ? 'rustling' : 'still'
    case 'coffee':    return p > 0.5 ? 'stirring fast' : 'slow stir'
    case 'hand':      return `${Math.round(p * 100)}%`
    default:          return `${Math.round(p * 100)}%`
  }
}

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>
  isActive: boolean
  motionMetrics: MotionMetrics
  motionGridRef: React.RefObject<number[]>
  layers: ElementLayer[]
  error: string | null
  onStart(): void
  onStop(): void
}

export default function CameraMode({
  videoRef, isActive, motionMetrics, motionGridRef, layers, error, onStart, onStop,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!isActive) return
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!canvas || !video) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0

    function draw() {
      rafId = requestAnimationFrame(draw)
      const W = canvas!.width
      const H = canvas!.height
      if (video!.readyState < 2) return

      // ── mirrored video ──
      ctx!.save()
      ctx!.scale(-1, 1)
      ctx!.drawImage(video!, -W, 0, W, H)
      ctx!.restore()

      // subtle dark vignette so gold pops
      ctx!.fillStyle = 'rgba(7,7,7,0.25)'
      ctx!.fillRect(0, 0, W, H)

      // ── motion heatmap ──
      const grid = motionGridRef.current ?? []
      const cellW = W / GRID_COLS
      const cellH = H / GRID_ROWS

      for (let i = 0; i < grid.length; i++) {
        const val = grid[i]
        if (val < 0.04) continue
        const col = GRID_COLS - 1 - (i % GRID_COLS)  // mirror x
        const row = Math.floor(i / GRID_COLS)
        // glow: semi-transparent warm gold
        ctx!.fillStyle = `rgba(212,169,106,${Math.min(val * 0.8, 0.68)})`
        ctx!.fillRect(col * cellW, row * cellH, cellW + 1, cellH + 1)
      }

      // ── tracking ring at motion centroid ──
      const centroid = computeCentroid(grid)
      if (centroid) {
        const cx = (1 - centroid.x) * W   // mirror x to match display
        const cy = centroid.y * H
        const motion = motionGridRef.current
          ? motionGridRef.current.reduce((a, b) => a + b, 0) / (GRID_COLS * GRID_ROWS) * 10
          : 0
        const r = 16 + Math.min(motion, 1) * 22

        // outer pulsing ring
        ctx!.strokeStyle = `rgba(212,169,106,${0.55 + Math.min(motion, 1) * 0.4})`
        ctx!.lineWidth = 1.5
        ctx!.beginPath()
        ctx!.arc(cx, cy, r, 0, Math.PI * 2)
        ctx!.stroke()

        // dashed crosshair
        ctx!.strokeStyle = 'rgba(212,169,106,0.3)'
        ctx!.lineWidth = 1
        ctx!.setLineDash([4, 4])
        ctx!.beginPath()
        ctx!.moveTo(cx - r - 10, cy); ctx!.lineTo(cx + r + 10, cy)
        ctx!.moveTo(cx, cy - r - 10); ctx!.lineTo(cx, cy + r + 10)
        ctx!.stroke()
        ctx!.setLineDash([])

        // centre dot
        ctx!.fillStyle = '#d4a96a'
        ctx!.beginPath()
        ctx!.arc(cx, cy, 3.5, 0, Math.PI * 2)
        ctx!.fill()
      }

      // ── zone labels (appear when that zone is active) ──
      const m = motionMetrics
      ctx!.font = 'bold 9px monospace'

      if (m.topZone > 0.06) {
        ctx!.textAlign = 'center'
        ctx!.fillStyle = `rgba(212,169,106,${0.4 + m.topZone * 0.55})`
        ctx!.fillText('▲ TOP', W / 2, 13)
      }
      if (m.bottomZone > 0.06) {
        ctx!.textAlign = 'center'
        ctx!.fillStyle = `rgba(212,169,106,${0.4 + m.bottomZone * 0.55})`
        ctx!.fillText('▼ BOTTOM', W / 2, H - 5)
      }
      if (m.leftZone > 0.06) {
        ctx!.textAlign = 'left'
        ctx!.fillStyle = `rgba(212,169,106,${0.4 + m.leftZone * 0.55})`
        ctx!.fillText('◀ L', 5, H / 2 + 4)
      }
      if (m.rightZone > 0.06) {
        ctx!.textAlign = 'right'
        ctx!.fillStyle = `rgba(212,169,106,${0.4 + m.rightZone * 0.55})`
        ctx!.fillText('R ▶', W - 5, H / 2 + 4)
      }

      // ── TRACKING badge ──
      if (m.overall > 0.07) {
        ctx!.textAlign = 'right'
        ctx!.font = '8px monospace'
        ctx!.fillStyle = 'rgba(212,169,106,0.75)'
        ctx!.fillText(`● TRACKING  ${Math.round(m.overall * 100)}%`, W - 6, H - 6)
      }
    }

    draw()
    return () => cancelAnimationFrame(rafId)
  }, [isActive, motionMetrics, motionGridRef, videoRef])

  return (
    <div className="flex flex-col gap-4">
      {/* Camera canvas — always render <video> so the stream can attach before isActive */}
      <div
        className="relative rounded-xl overflow-hidden"
        style={{ background: '#0a0a0a', border: '1px solid #1c1c1c' }}
      >
        {/* Video element always in DOM, hidden; stream needs it mounted before startCamera is called */}
        <video
          ref={videoRef}
          playsInline
          muted
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
        />

        {!isActive ? (
          <div className="aspect-[4/3] flex flex-col items-center justify-center gap-4 p-6 text-center">
            <span className="text-4xl">📷</span>
            <div className="flex flex-col gap-1.5">
              <p className="text-sm" style={{ color: '#ede8df' }}>motion shapes the audio</p>
              <p className="text-xs leading-relaxed" style={{ color: '#6e6a64' }}>
                wave your hand — fast moves = intense, slow = calm.<br />
                your movement is tracked live on the feed.
              </p>
            </div>
            <button
              onClick={onStart}
              className="px-6 py-2.5 rounded-lg text-sm transition-all"
              style={{
                background: 'rgba(212,169,106,0.1)',
                border: '1px solid rgba(212,169,106,0.3)',
                color: '#d4a96a',
              }}
            >
              enable camera
            </button>
            {error && <p className="text-xs max-w-[220px]" style={{ color: '#f87171' }}>{error}</p>}
          </div>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              width={320}
              height={240}
              className="w-full block aspect-[4/3]"
            />
            <button
              onClick={onStop}
              className="absolute top-2 right-2 px-2 py-1 rounded text-xs transition-colors"
              style={{
                background: 'rgba(7,7,7,0.75)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#6e6a64',
              }}
            >
              stop
            </button>
          </>
        )}
      </div>

      {/* Per-element motion→audio status */}
      {isActive && (
        <div
          className="rounded-xl p-3.5 flex flex-col gap-2.5"
          style={{ background: '#0f0f0f', border: '1px solid #1c1c1c' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest" style={{ color: '#6e6a64' }}>
              motion → audio
            </span>
            <span className="text-[10px]" style={{ color: motionMetrics.overall > 0.07 ? '#d4a96a' : '#3a3832' }}>
              {motionMetrics.overall > 0.07 ? `● ${Math.round(motionMetrics.overall * 100)}%` : '· still'}
            </span>
          </div>

          {layers.length === 0 ? (
            <p className="text-xs" style={{ color: '#3a3832' }}>
              add elements in mixer to see what motion is driving
            </p>
          ) : (
            layers.map(layer => {
              const profile = synthProfiles[layer.elementId]
              const label = getMotionLabel(layer.elementId, motionMetrics)
              const intensity = motionMetrics.overall
              return (
                <div key={layer.id} className="flex items-center gap-2.5">
                  <span className="text-base leading-none">{profile.emoji}</span>
                  <span className="text-xs shrink-0 w-16" style={{ color: '#6e6a64' }}>{profile.label}</span>
                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: '#1c1c1c' }}>
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${intensity * 100}%`,
                        background: `rgba(212,169,106,${0.35 + intensity * 0.65})`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] w-20 text-right shrink-0 tabular-nums" style={{ color: '#d4a96a' }}>
                    {label}
                  </span>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
