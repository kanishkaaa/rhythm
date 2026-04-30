'use client'

import type { ElementLayer } from '@/lib/rhythmTypes'
import { synthProfiles } from '@/lib/synthProfiles'

interface Props {
  layer: ElementLayer
  onVolumeChange(id: string, v: number): void
  onPanChange(id: string, p: number): void
  onRemove(id: string): void
}

export default function ElementLayerRow({ layer, onVolumeChange, onPanChange, onRemove }: Props) {
  const profile = synthProfiles[layer.elementId]

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-[#0f0f0f] border border-[#1c1c1c]">
      <span className="text-base leading-none">{profile.emoji}</span>
      <span className="text-xs text-[#ede8df]/70 w-16 shrink-0">{profile.label}</span>

      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <span className="text-[10px] text-[#6e6a64] shrink-0">vol</span>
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

      <div className="flex items-center gap-1.5 w-24 shrink-0">
        <span className="text-[10px] text-[#6e6a64] shrink-0">pan</span>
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

      <button
        onClick={() => onRemove(layer.id)}
        className="text-[#6e6a64] hover:text-[#ede8df] transition-colors text-sm leading-none ml-1 shrink-0"
        aria-label={`Remove ${profile.label}`}
      >
        ×
      </button>
    </div>
  )
}
