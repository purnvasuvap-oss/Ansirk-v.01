export default function FilterBar({ children, right }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-800 p-4 shadow-lg xl:flex-row xl:items-center xl:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3 xl:flex-row xl:items-center xl:gap-4">{children}</div>
      {right && <div className="shrink-0 whitespace-nowrap text-sm text-slate-400">{right}</div>}
    </div>
  )
}
