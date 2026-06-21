import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

const colors = {
  blue: 'from-blue-500/20 text-blue-400',
  violet: 'from-violet-500/20 text-violet-400',
  emerald: 'from-emerald-500/20 text-emerald-400',
  amber: 'from-amber-500/20 text-amber-400',
  red: 'from-red-500/20 text-red-400',
  slate: 'from-slate-500/20 text-slate-300',
}

export default function StatCard({ title, value, icon: Icon, color = 'blue', change, changeType = 'up' }) {
  const ChangeIcon = changeType === 'down' ? ArrowDownRight : ArrowUpRight
  const changeClass = changeType === 'down' ? 'text-red-400' : 'text-emerald-400'

  return (
    <div className={`rounded-2xl border border-slate-700 bg-gradient-to-br ${colors[color] || colors.blue} to-slate-800 p-5 shadow-lg`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-400">{title}</p>
          <p className="mt-2 truncate text-3xl font-bold text-slate-100">{value}</p>
        </div>
        {Icon && (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-900/70">
            <Icon size={22} />
          </div>
        )}
      </div>
      {change && (
        <p className={`mt-4 flex items-center gap-1 text-xs font-semibold ${changeClass}`}>
          <ChangeIcon size={14} />
          {change}
        </p>
      )}
    </div>
  )
}
