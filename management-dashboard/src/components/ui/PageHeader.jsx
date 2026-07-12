import { useOutletContext } from 'react-router-dom'
import SchoolLogo from './SchoolLogo'

export default function PageHeader({ title, subtitle, action }) {
  const context = useOutletContext()
  const school = context?.school
  const Icon = action?.icon

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        {school && (
          <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-200">
            <SchoolLogo
              name={school.name}
              logoPreview={school.logoPreview}
              mode="fit"
              className="rounded-full border-blue-400/30 bg-blue-600"
              imageClassName="max-h-[1.5rem] max-w-[2.25rem]"
              fallbackClassName="text-[10px]"
            />
            <span className="truncate">{school.name}</span>
            <span className="opacity-70">|</span>
            <span className="shrink-0">{school.code}</span>
          </div>
        )}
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
