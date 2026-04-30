'use client'

import { useEffect, useRef } from 'react'
import type { MotionMetrics, ElementLayer, ElementId } from '@/lib/rhythmTypes'
import { synthProfiles } from '@/lib/synthProfiles'
import { GRID_COLS, GRID_ROWS } from '@/hooks/useCameraMotion'

// ── helpers ────────────────────────────────────────────────────────────────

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
  return { x: (sumX / total) / GRID_COLS, y: (sumY / total) / GRID_ROWS }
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
    case 'coffee':    return p > 0.5 ? 'fast stir' : 'slow stir'
    case 'hand':      return `${Math.round(p * 100)}%`
    default:          return `${Math.round(p * 100)}%`
  }
}

function formatDuration(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ── component ──────────────────────────────────────────────────────────────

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
  // trail: last 1.2s of centroid pixel positions
  const trailRef = useRef<Array<{ x: number; y: number; t: number }>>([])
  // previous centroid for velocity arrow
  const prevCxRef = useRef<number | null>(null)
  const prevCyRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isActive) {
      trailRef.current = []
      prevCxRef.current = null
      prevCyRef.current = null
      return
    }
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

      // ── 1. mirrored video frame ──────────────────────────────────────────
      ctx!.save()
      ctx!.scale(-1, 1)
      ctx!.drawImage(video!, -W, 0, W, H)
      ctx!.restore()

      // slight darkening so gold reads clearly
      ctx!.fillStyle = 'rgba(7,7,7,0.28)'
      ctx!.fillRect(0, 0, W, H)

      // ── 2. glowing heatmap cells ─────────────────────────────────────────
      const grid = motionGridRef.current ?? []
      const cellW = W / GRID_COLS
      const cellH = H / GRID_ROWS

      // glow pass (shadowBlur)
      ctx!.shadowColor = 'rgba(212,169,106,0.9)'
      for (let i = 0; i < grid.length; i++) {
        const val = grid[i]
        if (val < 0.04) continue
        const dispCol = GRID_COLS - 1 - (i % GRID_COLS)  // mirror x
        const row = Math.floor(i / GRID_COLS)
        const x = dispCol * cellW
        const y = row * cellH
        ctx!.shadowBlur = val * 18
        ctx!.fillStyle = `rgba(212,169,106,${Math.min(val * 0.75, 0.65)})`
        ctx!.fillRect(x, y, cellW, cellH)
      }
      ctx!.shadowBlur = 0

      // ── 3. centroid + trail + velocity arrow ─────────────────────────────
      const centroid = computeCentroid(grid)
      const now = performance.now()

      if (centroid) {
        const cx = (1 - centroid.x) * W
        const cy = centroid.y * H

        // append to trail
        trailRef.current.push({ x: cx, y: cy, t: now })
        // prune older than 1.2s
        trailRef.current = trailRef.current.filter(p => now - p.t < 1200)

        // draw trail (comet tail — oldest=faintest, newest=brightest)
        for (const pt of trailRef.current) {
          const age = (now - pt.t) / 1200   // 0=new, 1=old
          const alpha = (1 - age) * 0.55
          const r = 2.5 + (1 - age) * 7
          ctx!.beginPath()
          ctx!.arc(pt.x, pt.y, r, 0, Math.PI * 2)
          ctx!.fillStyle = `rgba(212,169,106,${alpha})`
          ctx!.fill()
        }

        // velocity arrow from previous to current centroid
        const prevCx = prevCxRef.current
        const prevCy = prevCyRef.current
        if (prevCx !== null && prevCy !== null) {
          const dx = cx - prevCx
          const dy = cy - prevCy
          const speed = Math.sqrt(dx * dx + dy * dy)
          if (speed > 1.5) {
            const angle = Math.atan2(dy, dx)
            const len = Math.min(speed * 3.5, 55)
            const ex = cx + Math.cos(angle) * len
            const ey = cy + Math.sin(angle) * len
            const headLen = 7

            ctx!.strokeStyle = `rgba(212,169,106,${Math.min(speed / 20, 0.9)})`
            ctx!.lineWidth = 1.8
            ctx!.beginPath()
            ctx!.moveTo(cx, cy)
            ctx!.lineTo(ex, ey)
            ctx!.stroke()

            // arrowhead
            ctx!.beginPath()
            ctx!.moveTo(ex, ey)
            ctx!.lineTo(ex - headLen * Math.cos(angle - 0.45), ey - headLen * Math.sin(angle - 0.45))
            ctx!.moveTo(ex, ey)
            ctx!.lineTo(ex - headLen * Math.cos(angle + 0.45), ey - headLen * Math.sin(angle + 0.45))
            ctx!.stroke()
          }
        }
        prevCxRef.current = cx
        prevCyRef.current = cy

        // tracking ring — size pulses with overall motion
        const m = motionMetrics
        const ringR = 15 + m.overall * 24
        ctx!.strokeStyle = `rgba(212,169,106,${0.5 + m.overall * 0.45})`
        ctx!.lineWidth = 1.5
        ctx!.beginPath()
        ctx!.arc(cx, cy, ringR, 0, Math.PI * 2)
        ctx!.stroke()

        // dashed crosshair through ring
        ctx!.strokeStyle = 'rgba(212,169,106,0.28)'
        ctx!.lineWidth = 1
        ctx!.setLineDash([3, 4])
        ctx!.beginPath()
        ctx!.moveTo(cx - ringR - 8, cy); ctx!.lineTo(cx + ringR + 8, cy)
        ctx!.moveTo(cx, cy - ringR - 8); ctx!.lineTo(cx, cy + ringR + 8)
        ctx!.stroke()
        ctx!.setLineDash([])

        // centre dot
        ctx!.shadowBlur = 6
        ctx!.shadowColor = '#d4a96a'
        ctx!.fillStyle = '#d4a96a'
        ctx!.beginPath()
        ctx!.arc(cx, cy, 3.5, 0, Math.PI * 2)
        ctx!.fill()
        ctx!.shadowBlur = 0
      } else {
        // no centroid — clear trail slowly
        trailRef.current = trailRef.current.filter(p => now - p.t < 400)
        for (const pt of trailRef.current) {
          const age = (now - pt.t) / 400
          ctx!.beginPath()
          ctx!.arc(pt.x, pt.y, 2, 0, Math.PI * 2)
          ctx!.fillStyle = `rgba(212,169,106,${(1 - age) * 0.3})`
          ctx!.fill()
        }
        prevCxRef.current = null
        prevCyRef.current = null
      }

      // ── 4. zone labels ───────────────────────────────────────────────────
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

      // ── 5. TRACKING badge ────────────────────────────────────────────────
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
      {/* Camera canvas */}
      <div
        className="relative rounded-xl overflow-hidden"
        style={{ background: '#0a0a0a', border: '1px solid #1c1c1c' }}
      >
        {/* Always mounted so videoRef is non-null when startCamera attaches the stream */}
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
                wave your hand — fast = intense, slow = calm.<br />
                your movement is tracked live with a gold heatmap.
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

      {/* Per-element motion → audio status */}
      {isActive && (
        <div
          className="rounded-xl p-3.5 flex flex-col gap-2.5"
          style={{ background: '#0f0f0f', border: '1px solid #1c1c1c' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest" style={{ color: '#6e6a64' }}>
              motion → audio
            </span>
            <span
              className="text-[10px]"
              style={{ color: motionMetrics.overall > 0.07 ? '#d4a96a' : '#3a3832' }}
            >
              {motionMetrics.overall > 0.07 ? `● ${Math.round(motionMetrics.overall * 100)}%` : '· still'}
            </span>
          </div>

          {layers.length === 0 ? (
            <p className="text-xs" style={{ color: '#3a3832' }}>
              add elements in mixer — then come back to see what motion drives
            </p>
          ) : (
            layers.map(layer => {
              const profile = synthProfiles[layer.elementId]
              const label = getMotionLabel(layer.elementId, motionMetrics)
              const intensity = motionMetrics.overall
              return (
                <div key={layer.id} className="flex items-center gap-2.5">
                  <span className="text-base leading-none">{profile.emoji}</span>
                  <span className="text-xs w-16 shrink-0" style={{ color: '#6e6a64' }}>{profile.label}</span>
                  <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: '#1c1c1c' }}>
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${intensity * 100}%`,
                        background: `rgba(212,169,106,${0.35 + intensity * 0.65})`,
                      }}
                    />
                  </div>
                  <span
                    className="text-[11px] w-20 text-right shrink-0 tabular-nums"
                    style={{ color: '#d4a96a' }}
                  >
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
