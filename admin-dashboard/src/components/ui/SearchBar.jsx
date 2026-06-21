import { Search, X } from 'lucide-react'

export default function SearchBar({ value, onChange, placeholder, className = '' }) {
  return (
    <div className={`relative min-w-0 flex-1 ${className}`}>
      <Search size={18} className="pointer-events-none absolute left-4 top-3.5 text-slate-400" />
      <input
        className="h-12 w-full rounded-xl border border-slate-600 bg-slate-700 px-11 text-sm text-slate-100 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-600 hover:text-slate-100"
          aria-label="Clear search"
        >
          <X size={15} />
        </button>
      )}
    </div>
  )
}
