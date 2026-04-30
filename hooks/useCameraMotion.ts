'use client'

import { useRef, useState, useCallback } from 'react'
import type { MotionMetrics } from '@/lib/rhythmTypes'

const DEAD_ZONE = 0.05
const DIFF_THRESHOLD = 25
const SMOOTH_A = 0.7
const SMOOTH_B = 0.3

const DEFAULT_METRICS: MotionMetrics = { overall: 0, topZone: 0, bottomZone: 0, leftZone: 0, rightZone: 0 }

export function useCameraMotion() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const offscreenRef = useRef<HTMLCanvasElement | null>(null)
  const prevFrameRef = useRef<ImageData | null>(null)
  const smoothedRef = useRef<MotionMetrics>({ ...DEFAULT_METRICS })
  const rafRef = useRef<number>(0)
  const lastTickRef = useRef<number>(0)
  const streamRef = useRef<MediaStream | null>(null)

  const [isActive, setIsActive] = useState(false)
  const [motionMetrics, setMotionMetrics] = useState<MotionMetrics>({ ...DEFAULT_METRICS })
  const [error, setError] = useState<string | null>(null)

  const processFrame = useCallback(() => {
    rafRef.current = requestAnimationFrame((timestamp) => {
      if (timestamp - lastTickRef.current < 100) {
        processFrame()
        return
      }
      lastTickRef.current = timestamp

      const video = videoRef.current
      const canvas = offscreenRef.current
      if (!video || !canvas || video.readyState < 2) {
        processFrame()
        return
      }

      const W = canvas.width
      const H = canvas.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) { processFrame(); return }

      ctx.drawImage(video, 0, 0, W, H)
      const current = ctx.getImageData(0, 0, W, H)
      const prev = prevFrameRef.current

      if (prev) {
        const d = current.data
        const p = prev.data
        const total = W * H

        let allChanged = 0
        let topChanged = 0, bottomChanged = 0, leftChanged = 0, rightChanged = 0
        let topTotal = 0, bottomTotal = 0, leftTotal = 0, rightTotal = 0

        for (let i = 0; i < total; i++) {
          const off = i * 4
          const diff = Math.abs(d[off] - p[off]) + Math.abs(d[off + 1] - p[off + 1]) + Math.abs(d[off + 2] - p[off + 2])
          if (diff > DIFF_THRESHOLD) {
            allChanged++
            const x = i % W
            const y = Math.floor(i / W)
            if (y < H / 3) { topChanged++; }
            else { bottomChanged++ }
            if (x < W / 3) { leftChanged++ }
            else if (x > (W * 2) / 3) { rightChanged++ }
            if (y < H / 3) topTotal++
            if (y >= (H * 2) / 3) bottomTotal++
            if (x < W / 3) leftTotal++
            if (x >= (W * 2) / 3) rightTotal++
          }
          if (i % W === 0) {
            const y = Math.floor(i / W)
            if (y < H / 3) topTotal = 0
          }
        }

        // Recount zone totals properly
        const topPixels = W * Math.floor(H / 3)
        const bottomPixels = W * Math.floor(H / 3)
        const sidePixels = Math.floor(W / 3) * H

        const raw: MotionMetrics = {
          overall: Math.min((allChanged / total) * 4, 1),
          topZone: Math.min((topChanged / topPixels) * 4, 1),
          bottomZone: Math.min((bottomChanged / bottomPixels) * 4, 1),
          leftZone: Math.min((leftChanged / sidePixels) * 4, 1),
          rightZone: Math.min((rightChanged / sidePixels) * 4, 1),
        }

        const s = smoothedRef.current
        const next: MotionMetrics = {
          overall: s.overall * SMOOTH_A + raw.overall * SMOOTH_B,
          topZone: s.topZone * SMOOTH_A + raw.topZone * SMOOTH_B,
          bottomZone: s.bottomZone * SMOOTH_A + raw.bottomZone * SMOOTH_B,
          leftZone: s.leftZone * SMOOTH_A + raw.leftZone * SMOOTH_B,
          rightZone: s.rightZone * SMOOTH_A + raw.rightZone * SMOOTH_B,
        }

        // Dead zone snap
        const snapped: MotionMetrics = {
          overall: next.overall < DEAD_ZONE ? 0 : next.overall,
          topZone: next.topZone < DEAD_ZONE ? 0 : next.topZone,
          bottomZone: next.bottomZone < DEAD_ZONE ? 0 : next.bottomZone,
          leftZone: next.leftZone < DEAD_ZONE ? 0 : next.leftZone,
          rightZone: next.rightZone < DEAD_ZONE ? 0 : next.rightZone,
        }

        smoothedRef.current = snapped
        setMotionMetrics({ ...snapped })
      }

      prevFrameRef.current = current
      processFrame()
    })
  }, [])

  const startCamera = useCallback(async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240 },
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
      }

      if (!offscreenRef.current) {
        const canvas = document.createElement('canvas')
        canvas.width = 320
        canvas.height = 240
        offscreenRef.current = canvas
      }

      setIsActive(true)
      processFrame()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Camera access denied')
    }
  }, [processFrame])

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    prevFrameRef.current = null
    smoothedRef.current = { ...DEFAULT_METRICS }
    setMotionMetrics({ ...DEFAULT_METRICS })
    setIsActive(false)
  }, [])

  return { videoRef, startCamera, stopCamera, isActive, motionMetrics, error }
}
