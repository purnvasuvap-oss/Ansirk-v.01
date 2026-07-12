import { useState } from 'react'

function firstLetter(value = 'School') {
  const trimmed = String(value || '').trim()
  if (!trimmed) {
    return 'S'
  }

  return trimmed.slice(0, 1).toUpperCase()
}

export default function SchoolLogo({
  name,
  logoPreview,
  className = 'h-11 w-16 rounded-xl',
  imageClassName = 'object-contain p-1.5',
  fallbackClassName = 'text-base',
  alt,
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const preview = logoPreview && !imageFailed ? logoPreview : ''

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-700 bg-slate-900 text-white ${className}`}>
      {preview ? (
        <img
          src={preview}
          alt={alt || `${name || 'School'} logo`}
          className={`h-full w-full ${imageClassName}`}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className={`font-black ${fallbackClassName}`}>{firstLetter(name)}</span>
      )}
    </div>
  )
}
