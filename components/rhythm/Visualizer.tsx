'use client'

import { useEffect, useRef } from 'react'
import type { ElementLayer } from '@/lib/rhythmTypes'

interface Props {
  analyser: AnalyserNode | null
  layers: ElementLayer[]
}

export default function Visualizer({ analyser, layers }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ro = new ResizeObserver(() => {
      canvas.width = canvas.offsetWidth
    })
    ro.observe(canvas)
    canvas.width = canvas.offsetWidth

    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !analyser) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const buf = new Uint8Array(analyser.fftSize)

    function draw() {
      rafRef.current = requestAnimationFrame(draw)
      if (!canvas || !ctx) return

      analyser!.getByteTimeDomainData(buf)

      const W = canvas.width
      const H = canvas.height
      ctx.clearRect(0, 0, W, H)
      ctx.fillStyle = '#070707'
      ctx.fillRect(0, 0, W, H)

      const sliceW = W / buf.length

      // Glow pass
      ctx.beginPath()
      ctx.lineWidth = 5
      ctx.strokeStyle = 'rgba(212,169,106,0.15)'
      for (let i = 0; i < buf.length; i++) {
        const v = buf[i] / 128.0
        const y = (v * H) / 2
        if (i === 0) ctx.moveTo(0, y)
        else ctx.lineTo(i * sliceW, y)
      }
      ctx.stroke()

      // Main line
      ctx.beginPath()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = 'rgba(212,169,106,0.7)'
      for (let i = 0; i < buf.length; i++) {
        const v = buf[i] / 128.0
        const y = (v * H) / 2
        if (i === 0) ctx.moveTo(0, y)
        else ctx.lineTo(i * sliceW, y)
      }
      ctx.stroke()

      // Breathing circles per layer
      if (layers.length > 0) {
        const circleY = H - 10
        const spacing = 16
        const startX = W / 2 - ((layers.length - 1) * spacing) / 2
        for (let i = 0; i < layers.length; i++) {
          const now = Date.now() / 1000
          const breath = 0.5 + 0.5 * Math.sin(now * 1.5 + i * 0.8)
          ctx.beginPath()
          ctx.arc(startX + i * spacing, circleY, 3 + breath * 2, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(212,169,106,${0.2 + breath * 0.5})`
          ctx.fill()
        }
      }
    }

    draw()
    return () => cancelAnimationFrame(rafRef.current)
  }, [analyser, layers])

  return (
    <canvas
      ref={canvasRef}
      height={160}
      className="w-full h-[160px] block"
      style={{ background: '#070707' }}
    />
  )
}
