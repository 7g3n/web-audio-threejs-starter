import { useState } from 'react'
import { useAudioAnalyzer } from './audio/useAudioAnalyzer'
import { Meter } from './components/Meter'
import { Waveform } from './components/Waveform'
import { Visualizer } from './visual/Visualizer'

const PARTICLE_OPTIONS = [
  { label: 'Low', value: 600 },
  { label: 'Balanced', value: 1_200 },
  { label: 'High', value: 2_000 },
]

export default function App() {
  const [sensitivity, setSensitivity] = useState(1.2)
  const [smoothing, setSmoothing] = useState(0.76)
  const [particleCount, setParticleCount] = useState(1_200)
  const {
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
  } = useAudioAnalyzer({ sensitivity, smoothing })

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="https://github.com/7g3n/web-audio-threejs-starter">
          <span className="brand__mark" aria-hidden="true">
            W/
          </span>
          <span>
            <strong>Web Audio</strong>
            <small>Three.js starter</small>
          </span>
        </a>
        <div className="privacy-pill">
          <span className="privacy-pill__dot" />
          Local processing only
        </div>
      </header>

      <section className="workspace">
        <div className="stage">
          <Visualizer featuresRef={featuresRef} particleCount={particleCount} />
          <div className="stage__copy">
            <span className="eyebrow">React Three Fiber / Web Audio API</span>
            <h1>Make sound visible.</h1>
            <p>
              Load a track. The mesh follows volume and bass while particles respond to
              mids, highs, and waveform peaks.
            </p>
          </div>
          <div className="stage__status">
            <span className={isPlaying ? 'status-dot status-dot--active' : 'status-dot'} />
            {isPlaying ? 'Analyzing live audio' : fileName ? 'Ready to play' : 'Idle scene'}
          </div>
        </div>

        <aside className="panel" aria-label="Audio visualizer controls">
          <section className="panel__section">
            <div className="section-heading">
              <span>01</span>
              <h2>Source</h2>
            </div>

            <label className="file-picker">
              <input
                type="file"
                accept="audio/*"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) loadFile(file)
                  event.target.value = ''
                }}
              />
              <span className="file-picker__icon">+</span>
              <span>
                <strong>{fileName ?? 'Choose local audio'}</strong>
                <small>MP3, WAV, OGG, FLAC, AAC</small>
              </span>
            </label>

            <audio ref={audioRef} preload="metadata" />

            <div className="transport">
              <button
                type="button"
                className="play-button"
                disabled={!fileName}
                onClick={() => void togglePlayback()}
                aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              >
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <div className="timeline">
                <input
                  aria-label="Seek"
                  type="range"
                  min="0"
                  max={duration || 0}
                  step="0.01"
                  value={Math.min(currentTime, duration || 0)}
                  disabled={!fileName}
                  onChange={(event) => seek(Number(event.target.value))}
                />
                <div className="timeline__labels">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            </div>

            {error && <p className="error-message">{error}</p>}
          </section>

          <section className="panel__section">
            <div className="section-heading">
              <span>02</span>
              <h2>Analysis</h2>
            </div>
            <div className="meter-grid">
              <Meter label="Volume" value={features.volume} color="#6fffe9" />
              <Meter label="Bass" value={features.bass} color="#8d7cff" />
              <Meter label="Mids" value={features.mids} color="#4f8cff" />
              <Meter label="Highs" value={features.highs} color="#ff4ecd" />
            </div>
            <Waveform samples={features.waveform} />
          </section>

          <section className="panel__section panel__section--controls">
            <div className="section-heading">
              <span>03</span>
              <h2>Tune</h2>
            </div>
            <ControlRange
              label="Sensitivity"
              value={sensitivity}
              min={0.5}
              max={2.5}
              step={0.05}
              onChange={setSensitivity}
            />
            <ControlRange
              label="Smoothing"
              value={smoothing}
              min={0}
              max={0.95}
              step={0.01}
              onChange={setSmoothing}
            />
            <label className="select-control">
              <span>Particles</span>
              <select
                value={particleCount}
                onChange={(event) => setParticleCount(Number(event.target.value))}
              >
                {PARTICLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label} / {option.value.toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          </section>
        </aside>
      </section>
    </main>
  )
}

interface ControlRangeProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}

function ControlRange({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: ControlRangeProps) {
  return (
    <label className="range-control">
      <span>
        {label}
        <output>{value.toFixed(2)}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '0:00'
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
