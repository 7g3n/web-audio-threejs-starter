interface MeterProps {
  label: string
  value: number
  color: string
}

export function Meter({ label, value, color }: MeterProps) {
  const percent = Math.round(value * 100)

  return (
    <div className="meter">
      <div className="meter__header">
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <div
        className="meter__track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className="meter__fill"
          style={{
            width: `${percent}%`,
            background: color,
            boxShadow: `0 0 18px ${color}`,
          }}
        />
      </div>
    </div>
  )
}
