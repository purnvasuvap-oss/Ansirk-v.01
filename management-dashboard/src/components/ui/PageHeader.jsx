export default function PageHeader({ title, subtitle, action }) {
  const Icon = action?.icon

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-3xl font-bold text-slate-100 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-base font-medium text-slate-400">{subtitle}</p>}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-blue-500 px-5 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-600"
        >
          {Icon && <Icon size={19} />}
          {action.label}
        </button>
      )}
    </div>
  )
}
