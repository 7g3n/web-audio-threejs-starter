interface WaveformProps {
  samples: Float32Array
}

export function Waveform({ samples }: WaveformProps) {
  const width = 600
  const height = 90
  const center = height / 2
  const points = Array.from(samples, (sample, index) => {
    const x = samples.length > 1 ? (index / (samples.length - 1)) * width : 0
    const y = center - sample * (center - 6)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')

  return (
    <svg
      className="waveform"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Live audio waveform"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="wave-gradient" x1="0" x2="1">
          <stop offset="0%" stopColor="#6fffe9" />
          <stop offset="50%" stopColor="#8d7cff" />
          <stop offset="100%" stopColor="#ff4ecd" />
        </linearGradient>
      </defs>
      <line x1="0" y1={center} x2={width} y2={center} className="waveform__axis" />
      <polyline points={points} fill="none" stroke="url(#wave-gradient)" strokeWidth="2.5" />
    </svg>
  )
}
