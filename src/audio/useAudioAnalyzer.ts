import { useCallback, useEffect, useRef, useState } from 'react'
import {
  analyzeFrequencyBands,
  applySensitivity,
  calculateRms,
  downsampleWaveform,
  EMPTY_FEATURES,
  type AudioFeatures,
} from './analysis'

interface AudioAnalyzerOptions {
  sensitivity: number
  smoothing: number
}

interface AudioAnalyzerState {
  audioRef: React.RefObject<HTMLAudioElement | null>
  features: AudioFeatures
  featuresRef: React.RefObject<AudioFeatures>
  fileName: string | null
  isPlaying: boolean
  currentTime: number
  duration: number
  error: string | null
  loadFile: (file: File) => void
  togglePlayback: () => Promise<void>
  seek: (time: number) => void
}

export function useAudioAnalyzer({
  sensitivity,
  smoothing,
}: AudioAnalyzerOptions): AudioAnalyzerState {
  const audioRef = useRef<HTMLAudioElement>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const frameRef = useRef<number | null>(null)
  const featuresRef = useRef<AudioFeatures>(EMPTY_FEATURES)
  const sensitivityRef = useRef(sensitivity)
  const lastUiUpdateRef = useRef(0)

  const [features, setFeatures] = useState<AudioFeatures>(EMPTY_FEATURES)
  const [fileName, setFileName] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    sensitivityRef.current = sensitivity
  }, [sensitivity])

  useEffect(() => {
    if (analyserRef.current) {
      analyserRef.current.smoothingTimeConstant = smoothing
    }
  }, [smoothing])

  const stopAnalysis = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [])

  const startAnalysis = useCallback(() => {
    stopAnalysis()
    const analyser = analyserRef.current
    const context = contextRef.current
    if (!analyser || !context) return

    const timeData = new Float32Array(analyser.fftSize)
    const frequencyData = new Uint8Array(analyser.frequencyBinCount)

    const update = (timestamp: number) => {
      analyser.getFloatTimeDomainData(timeData)
      analyser.getByteFrequencyData(frequencyData)

      const bands = analyzeFrequencyBands(frequencyData, context.sampleRate, analyser.fftSize)
      const gain = sensitivityRef.current
      const nextFeatures: AudioFeatures = {
        volume: applySensitivity(calculateRms(timeData) * 3.2, gain),
        bass: applySensitivity(bands.bass * 1.7, gain),
        mids: applySensitivity(bands.mids * 2.1, gain),
        highs: applySensitivity(bands.highs * 2.8, gain),
        waveform: downsampleWaveform(timeData.map((sample) => sample * gain)),
      }

      featuresRef.current = nextFeatures
      if (timestamp - lastUiUpdateRef.current >= 33) {
        lastUiUpdateRef.current = timestamp
        setFeatures(nextFeatures)
      }

      frameRef.current = requestAnimationFrame(update)
    }

    frameRef.current = requestAnimationFrame(update)
  }, [stopAnalysis])

  const ensureAudioGraph = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) throw new Error('Audio element is not ready')

    if (!contextRef.current) {
      const context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 2_048
      analyser.minDecibels = -90
      analyser.maxDecibels = -10
      analyser.smoothingTimeConstant = smoothing

      const source = context.createMediaElementSource(audio)
      source.connect(analyser)
      analyser.connect(context.destination)

      contextRef.current = context
      analyserRef.current = analyser
      sourceRef.current = source
    }

    if (contextRef.current.state === 'suspended') {
      await contextRef.current.resume()
    }
  }, [smoothing])

  const loadFile = useCallback(
    (file: File) => {
      const audio = audioRef.current
      if (!audio) return

      if (!file.type.startsWith('audio/')) {
        setError('Choose a browser-supported audio file.')
        return
      }

      stopAnalysis()
      audio.pause()
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)

      const objectUrl = URL.createObjectURL(file)
      objectUrlRef.current = objectUrl
      audio.src = objectUrl
      audio.load()

      featuresRef.current = EMPTY_FEATURES
      setFeatures(EMPTY_FEATURES)
      setFileName(file.name)
      setCurrentTime(0)
      setDuration(0)
      setIsPlaying(false)
      setError(null)
    },
    [stopAnalysis],
  )

  const togglePlayback = useCallback(async () => {
    const audio = audioRef.current
    if (!audio || !fileName) return

    try {
      if (audio.paused) {
        await ensureAudioGraph()
        await audio.play()
      } else {
        audio.pause()
      }
    } catch (playbackError) {
      setError(
        playbackError instanceof Error
          ? playbackError.message
          : 'Unable to start audio playback.',
      )
    }
  }, [ensureAudioGraph, fileName])

  const seek = useCallback((time: number) => {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(time)) return
    audio.currentTime = Math.min(Math.max(0, time), audio.duration || 0)
    setCurrentTime(audio.currentTime)
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handlePlay = () => {
      setIsPlaying(true)
      startAnalysis()
    }
    const handlePause = () => {
      setIsPlaying(false)
      stopAnalysis()
    }
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime)
    const handleMetadata = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
    const handleEnded = () => {
      setIsPlaying(false)
      stopAnalysis()
    }
    const handleError = () => setError('This file could not be decoded by the browser.')

    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('loadedmetadata', handleMetadata)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', handleError)

    return () => {
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('loadedmetadata', handleMetadata)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('error', handleError)
    }
  }, [startAnalysis, stopAnalysis])

  useEffect(
    () => () => {
      stopAnalysis()
      audioRef.current?.pause()
      sourceRef.current?.disconnect()
      analyserRef.current?.disconnect()
      void contextRef.current?.close()
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    },
    [stopAnalysis],
  )

  return {
    audioRef,
    features,
    featuresRef,
    fileName,
    isPlaying,
    currentTime,
    duration,
    error,
    loadFile,
    togglePlayback,
    seek,
  }
}
