'use client'

import type { ElementLayer } from '@/lib/rhythmTypes'
import { synthProfiles } from '@/lib/synthProfiles'

interface Props {
  layer: ElementLayer
  motionLevel?: number
  cameraActive?: boolean
  onVolumeChange(id: string, v: number): void
  onPanChange(id: string, p: number): void
  onRemove(id: string): void
}

export default function ElementLayerRow({
  layer, motionLevel = 0, cameraActive = false, onVolumeChange, onPanChange, onRemove,
}: Props) {
  const profile = synthProfiles[layer.elementId]
  const isBeingDriven = cameraActive && motionLevel > 0.05

  return (
    <div
      className="px-3 py-2.5 rounded-lg border transition-all"
      style={{
        background: '#0f0f0f',
        borderColor: isBeingDriven
          ? `rgba(212,169,106,${0.15 + motionLevel * 0.5})`
          : '#1c1c1c',
        boxShadow: isBeingDriven
          ? `0 0 ${Math.round(motionLevel * 12)}px rgba(212,169,106,${motionLevel * 0.2})`
          : 'none',
      }}
    >
      {/* Top row: name + camera badge + remove */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-base leading-none">{profile.emoji}</span>
        <span className="text-xs text-[#ede8df]/70 flex-1">{profile.label}</span>
        {isBeingDriven && (
          <span
            className="text-[9px] px-1.5 py-0.5 rounded-full"
            style={{
              background: `rgba(212,169,106,${0.1 + motionLevel * 0.2})`,
              color: '#d4a96a',
              border: '1px solid rgba(212,169,106,0.3)',
            }}
          >
            ● cam
          </span>
        )}
        <button
          onClick={() => onRemove(layer.id)}
          className="text-[#6e6a64] hover:text-[#ede8df] transition-colors text-sm leading-none ml-1 shrink-0"
          aria-label={`Remove ${profile.label}`}
        >
          ×
        </button>
      </div>

      {/* Sliders row — stacks on very narrow screens */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex items-center gap-2 flex-1">
          <span className="text-[10px] text-[#6e6a64] w-6 shrink-0">vol</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={layer.volume}
            onChange={e => onVolumeChange(layer.id, parseFloat(e.target.value))}
            className="flex-1 accent-[#d4a96a]"
            style={{
              background: `linear-gradient(to right, #d4a96a ${layer.volume * 100}%, #1c1c1c ${layer.volume * 100}%)`,
            }}
          />
        </div>
        <div className="flex items-center gap-2 flex-1">
          <span className="text-[10px] text-[#6e6a64] w-6 shrink-0">pan</span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={layer.pan}
            onChange={e => onPanChange(layer.id, parseFloat(e.target.value))}
            className="flex-1 accent-[#d4a96a]"
            style={{
              background: (() => {
                const pct = ((layer.pan + 1) / 2) * 100
                if (layer.pan < 0)
                  return `linear-gradient(to right, #1c1c1c ${pct}%, #d4a96a ${pct}%, #d4a96a 50%, #1c1c1c 50%)`
                if (layer.pan > 0)
                  return `linear-gradient(to right, #1c1c1c 50%, #d4a96a 50%, #d4a96a ${pct}%, #1c1c1c ${pct}%)`
                return '#1c1c1c'
              })(),
            }}
          />
        </div>
      </div>
    </div>
  )
}
