'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

function getSupportedMime(): string {
  const types = [
    'audio/webm;codecs=opus',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/webm',
  ]
  return types.find(t => {
    try { return MediaRecorder.isTypeSupported(t) } catch { return false }
  }) ?? ''
}

function extForMime(mime: string): string {
  if (mime.includes('ogg')) return 'ogg'
  if (mime.includes('mp4')) return 'm4a'
  return 'webm'
}

export function useRecorder({
  audioCtx,
  masterGain,
}: {
  audioCtx: AudioContext | null
  masterGain: GainNode | null
}) {
  const [isRecording, setIsRecording] = useState(false)
  const [duration, setDuration] = useState(0)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const destRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const startTimeRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startRecording = useCallback(() => {
    if (!audioCtx || !masterGain || isRecording) return

    const dest = audioCtx.createMediaStreamDestination()
    masterGain.connect(dest)
    destRef.current = dest
    chunksRef.current = []

    const mime = getSupportedMime()
    const recorder = new MediaRecorder(dest.stream, mime ? { mimeType: mime } : undefined)

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }

    recorder.onstop = () => {
      const type = recorder.mimeType || 'audio/webm'
      const blob = new Blob(chunksRef.current, { type })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `rhythm-${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.${extForMime(type)}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }

    recorder.start(200)
    recorderRef.current = recorder
    startTimeRef.current = Date.now()
    setIsRecording(true)
    setDuration(0)
    timerRef.current = setInterval(
      () => setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000)),
      1000,
    )
  }, [audioCtx, masterGain, isRecording])

  const stopRecording = useCallback(() => {
    if (!recorderRef.current || !isRecording) return
    recorderRef.current.stop()
    if (timerRef.current) clearInterval(timerRef.current)
    try { if (destRef.current) masterGain?.disconnect(destRef.current) } catch {}
    recorderRef.current = null
    destRef.current = null
    setIsRecording(false)
    setDuration(0)
  }, [masterGain, isRecording])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  return { startRecording, stopRecording, isRecording, duration }
}
