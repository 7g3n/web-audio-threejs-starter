export interface AudioFeatures {
  volume: number
  bass: number
  mids: number
  highs: number
  waveform: Float32Array
}

export interface FrequencyBands {
  bass: number
  mids: number
  highs: number
}

export const EMPTY_FEATURES: AudioFeatures = {
  volume: 0,
  bass: 0,
  mids: 0,
  highs: 0,
  waveform: new Float32Array(128),
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function calculateRms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0

  let sum = 0
  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index] ?? 0
    sum += sample * sample
  }

  return Math.sqrt(sum / samples.length)
}

export function averageFrequencyBand(
  frequencyData: Uint8Array,
  sampleRate: number,
  fftSize: number,
  minimumHz: number,
  maximumHz: number,
): number {
  if (frequencyData.length === 0 || sampleRate <= 0 || fftSize <= 0) return 0

  const binWidth = sampleRate / fftSize
  const start = Math.max(0, Math.ceil(minimumHz / binWidth))
  const end = Math.min(frequencyData.length - 1, Math.floor(maximumHz / binWidth))
  if (end < start) return 0

  let sum = 0
  for (let index = start; index <= end; index += 1) {
    sum += frequencyData[index] ?? 0
  }

  return sum / (end - start + 1) / 255
}

export function analyzeFrequencyBands(
  frequencyData: Uint8Array,
  sampleRate: number,
  fftSize: number,
): FrequencyBands {
  return {
    bass: averageFrequencyBand(frequencyData, sampleRate, fftSize, 20, 250),
    mids: averageFrequencyBand(frequencyData, sampleRate, fftSize, 250, 2_000),
    highs: averageFrequencyBand(frequencyData, sampleRate, fftSize, 2_000, 8_000),
  }
}

export function downsampleWaveform(
  samples: Float32Array,
  targetLength = 128,
): Float32Array {
  if (targetLength <= 0) return new Float32Array()
  if (samples.length === 0) return new Float32Array(targetLength)

  const output = new Float32Array(targetLength)
  const windowSize = samples.length / targetLength

  for (let outputIndex = 0; outputIndex < targetLength; outputIndex += 1) {
    const start = Math.floor(outputIndex * windowSize)
    const end = Math.max(start + 1, Math.floor((outputIndex + 1) * windowSize))
    let peak = 0

    for (let sampleIndex = start; sampleIndex < end && sampleIndex < samples.length; sampleIndex += 1) {
      const sample = samples[sampleIndex] ?? 0
      if (Math.abs(sample) > Math.abs(peak)) peak = sample
    }

    output[outputIndex] = peak
  }

  return output
}

export function applySensitivity(value: number, sensitivity: number): number {
  return clamp01(value * Math.max(0, sensitivity))
}
