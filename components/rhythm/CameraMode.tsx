'use client'

import type { MotionMetrics } from '@/lib/rhythmTypes'

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>
  isActive: boolean
  motionMetrics: MotionMetrics
  error: string | null
  onStart(): void
  onStop(): void
}

function MotionBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-[#6e6a64] w-14 shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-[#1c1c1c] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-100"
          style={{
            width: `${value * 100}%`,
            background: `rgba(212,169,106,${0.4 + value * 0.6})`,
          }}
        />
      </div>
      <span className="text-[10px] text-[#6e6a64] w-8 text-right shrink-0">
        {Math.round(value * 100)}%
      </span>
    </div>
  )
}

export default function CameraMode({ videoRef, isActive, motionMetrics, error, onStart, onStop }: Props) {
  return (
    <div className="flex flex-col sm:flex-row gap-4">
      {/* Video preview */}
      <div className="relative flex-1 rounded-xl overflow-hidden bg-[#0f0f0f] border border-[#1c1c1c] aspect-video flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)', display: isActive ? 'block' : 'none' }}
        />
        {!isActive && (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <span className="text-3xl">📷</span>
            <p className="text-xs text-[#6e6a64]">camera motion drives the audio</p>
            <button
              onClick={onStart}
              className="px-4 py-2 rounded-lg bg-[#d4a96a]/10 border border-[#d4a96a]/30 text-[#d4a96a] text-xs hover:bg-[#d4a96a]/20 transition-colors"
            >
              enable camera
            </button>
            {error && (
              <p className="text-xs text-red-400 max-w-[200px]">{error}</p>
            )}
          </div>
        )}
      </div>

      {/* Motion bars */}
      <div className="flex flex-col gap-3 sm:w-48 justify-center">
        <p className="text-[10px] text-[#6e6a64] uppercase tracking-widest">motion</p>
        <MotionBar label="overall" value={motionMetrics.overall} />
        <MotionBar label="top" value={motionMetrics.topZone} />
        <MotionBar label="bottom" value={motionMetrics.bottomZone} />
        <MotionBar label="left" value={motionMetrics.leftZone} />
        <MotionBar label="right" value={motionMetrics.rightZone} />

        {isActive && (
          <button
            onClick={onStop}
            className="mt-2 px-3 py-1.5 rounded-lg border border-[#1c1c1c] text-[#6e6a64] text-xs hover:text-[#ede8df] hover:border-[#6e6a64] transition-colors"
          >
            stop camera
          </button>
        )}
      </div>
    </div>
  )
}
