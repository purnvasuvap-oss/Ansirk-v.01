import { FileText } from 'lucide-react'

export default function EmptyState({ icon: Icon = FileText, title, subtitle }) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-800/40 px-6 py-10 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-700 text-slate-300">
        <Icon size={24} />
      </div>
      <h3 className="text-base font-semibold text-slate-100">{title}</h3>
      {subtitle && <p className="mt-1 max-w-md text-sm text-slate-400">{subtitle}</p>}
    </div>
  )
}
