import { describe, expect, it } from 'vitest'
import {
  analyzeFrequencyBands,
  applySensitivity,
  averageFrequencyBand,
  calculateRms,
  downsampleWaveform,
} from './analysis'

describe('calculateRms', () => {
  it('returns zero for silence and empty input', () => {
    expect(calculateRms(new Float32Array())).toBe(0)
    expect(calculateRms(new Float32Array([0, 0, 0]))).toBe(0)
  })

  it('calculates root mean square amplitude', () => {
    expect(calculateRms(new Float32Array([1, -1, 1, -1]))).toBe(1)
    expect(calculateRms(new Float32Array([1, 0, -1, 0]))).toBeCloseTo(Math.SQRT1_2)
  })
})

describe('frequency analysis', () => {
  it('averages a selected frequency range and normalizes it', () => {
    const data = new Uint8Array(16)
    data[2] = 255
    data[3] = 127

    expect(averageFrequencyBand(data, 16_000, 16, 2_000, 3_000)).toBeCloseTo(0.749)
  })

  it('separates bass, mids, and highs', () => {
    const sampleRate = 48_000
    const fftSize = 2_048
    const data = new Uint8Array(fftSize / 2)
    data[Math.round(100 / (sampleRate / fftSize))] = 255
    data[Math.round(1_000 / (sampleRate / fftSize))] = 255
    data[Math.round(4_000 / (sampleRate / fftSize))] = 255

    const result = analyzeFrequencyBands(data, sampleRate, fftSize)

    expect(result.bass).toBeGreaterThan(0)
    expect(result.mids).toBeGreaterThan(0)
    expect(result.highs).toBeGreaterThan(0)
  })
})

describe('waveform helpers', () => {
  it('keeps the peak in each downsample window', () => {
    const result = downsampleWaveform(new Float32Array([0.1, -0.8, 0.2, 0.6]), 2)
    expect(result[0]).toBeCloseTo(-0.8)
    expect(result[1]).toBeCloseTo(0.6)
  })

  it('clamps sensitivity to a normalized range', () => {
    expect(applySensitivity(0.4, 2)).toBe(0.8)
    expect(applySensitivity(0.7, 2)).toBe(1)
    expect(applySensitivity(0.7, -1)).toBe(0)
  })
})
