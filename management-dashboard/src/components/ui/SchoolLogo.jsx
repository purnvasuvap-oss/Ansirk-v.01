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
  mode = 'fill',
  className = 'h-11 w-16 rounded-xl',
  imageClassName = 'object-contain',
  fallbackClassName = 'text-base',
  alt,
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const preview = logoPreview && !imageFailed ? logoPreview : ''
  const fitMode = mode === 'fit'
  const wrapperClassName = fitMode
    ? `inline-flex shrink-0 items-center justify-center overflow-hidden border border-slate-700 bg-slate-900 text-white ${className}`
    : `flex shrink-0 items-center justify-center overflow-hidden border border-slate-700 bg-slate-900 text-white ${className}`
  const imageModeClassName = fitMode
    ? `block h-auto w-auto object-contain ${imageClassName}`
    : `h-full w-full ${imageClassName}`

  return (
    <div className={wrapperClassName}>
      {preview ? (
        <img
          src={preview}
          alt={alt || `${name || 'School'} logo`}
          className={imageModeClassName}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className={`font-black ${fallbackClassName}`}>{firstLetter(name)}</span>
      )}
    </div>
  )
}
