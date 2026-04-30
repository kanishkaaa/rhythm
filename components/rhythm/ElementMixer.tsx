'use client'

import type { ElementId, ElementLayer, MotionMetrics } from '@/lib/rhythmTypes'
import { synthProfiles, motionReactive } from '@/lib/synthProfiles'
import ElementLayerRow from './ElementLayer'

const ELEMENT_IDS = Object.keys(synthProfiles) as ElementId[]

interface Props {
  layers: ElementLayer[]
  motionMetrics?: MotionMetrics
  cameraActive?: boolean
  onAdd(id: ElementId): void
  onVolumeChange(id: string, v: number): void
  onPanChange(id: string, p: number): void
  onRemove(id: string): void
}

export default function ElementMixer({
  layers, motionMetrics, cameraActive = false,
  onAdd, onVolumeChange, onPanChange, onRemove,
}: Props) {
  const activeElementIds = new Set(layers.map(l => l.elementId))
  const motionLevel = motionMetrics?.overall ?? 0

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-2">
        {ELEMENT_IDS.map(id => {
          const profile = synthProfiles[id]
          const isActive = activeElementIds.has(id)
          const isReactive = motionReactive.has(id)
          const pulse = cameraActive && isActive && isReactive && motionLevel > 0.05

          return (
            <button
              key={id}
              onClick={() => onAdd(id)}
              className="flex flex-col items-center gap-1.5 px-2 py-3 rounded-xl border transition-all text-center relative"
              style={{
                borderColor: isActive
                  ? pulse
                    ? `rgba(212,169,106,${0.3 + motionLevel * 0.6})`
                    : 'rgba(212,169,106,0.4)'
                  : '#1c1c1c',
                background: isActive ? 'rgba(212,169,106,0.07)' : '#0f0f0f',
                color: isActive ? '#d4a96a' : '#6e6a64',
                boxShadow: pulse
                  ? `0 0 ${Math.round(motionLevel * 16)}px rgba(212,169,106,${motionLevel * 0.3})`
                  : 'none',
              }}
            >
              <span className="text-xl leading-none">{profile.emoji}</span>
              <span className="text-[10px] leading-tight">{profile.label}</span>
              {cameraActive && isReactive && (
                <span
                  className="absolute top-1 right-1 w-1 h-1 rounded-full"
                  style={{ background: isActive ? '#d4a96a' : '#3a3832' }}
                />
              )}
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
              motionLevel={motionLevel}
              cameraActive={cameraActive}
              onVolumeChange={onVolumeChange}
              onPanChange={onPanChange}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}

      {layers.length === 0 && (
        <p className="text-center text-xs py-4" style={{ color: '#6e6a64' }}>
          {cameraActive
            ? 'tap an element — your movement will shape it'
            : 'tap an element to begin layering'}
        </p>
      )}
    </div>
  )
}
