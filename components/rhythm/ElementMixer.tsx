'use client'

import type { ElementId, ElementLayer } from '@/lib/rhythmTypes'
import { synthProfiles } from '@/lib/synthProfiles'
import ElementLayerRow from './ElementLayer'

const ELEMENT_IDS = Object.keys(synthProfiles) as ElementId[]

interface Props {
  layers: ElementLayer[]
  onAdd(id: ElementId): void
  onVolumeChange(id: string, v: number): void
  onPanChange(id: string, p: number): void
  onRemove(id: string): void
}

export default function ElementMixer({ layers, onAdd, onVolumeChange, onPanChange, onRemove }: Props) {
  const activeElementIds = new Set(layers.map(l => l.elementId))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-2">
        {ELEMENT_IDS.map(id => {
          const profile = synthProfiles[id]
          const isActive = activeElementIds.has(id)
          return (
            <button
              key={id}
              onClick={() => onAdd(id)}
              className={[
                'flex flex-col items-center gap-1.5 px-2 py-3 rounded-xl border transition-all text-center',
                isActive
                  ? 'border-[#d4a96a]/40 bg-[#d4a96a]/5 text-[#d4a96a]'
                  : 'border-[#1c1c1c] bg-[#0f0f0f] text-[#6e6a64] hover:border-[#d4a96a]/20 hover:text-[#ede8df]',
              ].join(' ')}
            >
              <span className="text-xl leading-none">{profile.emoji}</span>
              <span className="text-[10px] leading-tight">{profile.label}</span>
            </button>
          )
        })}
      </div>

      {layers.length > 0 && (
        <div className="flex flex-col gap-2">
          {layers.map(layer => (
            <ElementLayerRow
              key={layer.id}
              layer={layer}
              onVolumeChange={onVolumeChange}
              onPanChange={onPanChange}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}

      {layers.length === 0 && (
        <p className="text-center text-[#6e6a64] text-xs py-4">
          tap an element to begin layering
        </p>
      )}
    </div>
  )
}
