import { Star } from 'lucide-react'

export default function Stars({ value = 5, size = 12, label }) {
  const filled = Math.round(value)
  return (
    <span className="stars" role="img" aria-label={label || `Rating ${value} dari 5`}>
      {[0, 1, 2, 3, 4].map((index) => (
        <Star
          key={index}
          size={size}
          strokeWidth={1.5}
          aria-hidden="true"
          className={index < filled ? 'star star--on' : 'star'}
          fill={index < filled ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  )
}
