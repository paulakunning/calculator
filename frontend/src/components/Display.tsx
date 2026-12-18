type DisplayProps = {
  value: string
  error: string | null
  pending: string | null
}

export function Display({ value, error, pending }: DisplayProps) {
  const size = value.length > 14 ? 'small' : value.length > 10 ? 'medium' : undefined
  return (
    <div className="display">
      <div className="display-pending">{pending}</div>
      <output className="display-value" data-size={size} aria-live="polite">
        {error === null ? (
          value
        ) : (
          <span className="display-error" role="alert">
            {error}
          </span>
        )}
      </output>
    </div>
  )
}
