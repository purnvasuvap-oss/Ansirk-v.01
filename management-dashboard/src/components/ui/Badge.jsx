export default function Badge({ label, type = 'neutral' }) {
  const styles = {
    success: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    warning: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    danger: 'bg-red-500/15 text-red-400 border-red-500/25',
    info: 'bg-blue-500/15 text-blue-400 border-blue-500/25',
    violet: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
    neutral: 'bg-slate-700/70 text-slate-300 border-slate-600',
  }

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[type] || styles.neutral}`}>
      {label}
    </span>
  )
}
