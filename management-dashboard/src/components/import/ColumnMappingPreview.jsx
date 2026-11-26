import { AlertTriangle, CheckCircle, Download, RefreshCw } from 'lucide-react'
import Badge from '../ui/Badge'
import DataTable from '../ui/DataTable'
import { getImportFields } from '../../data/importSchemas'
import { inputClass } from '../../utils/uiClasses'

function confidenceLabel(value) {
  const numeric = Number(value || 0)
  return numeric ? `${Math.round(numeric * 100)}%` : '-'
}

function methodLabel(value = '') {
  if (value === 'none') return 'Direct'
  if (!value) return '-'
  return value.slice(0, 1).toUpperCase() + value.slice(1)
}

function downloadErrors(errors = []) {
  const lines = ['row,error', ...errors.map((item) => `${item.row},"${String(item.error || '').replace(/"/g, '""')}"`)]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'ansirk-import-errors.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

function downloadRowIssues(rowIssues = []) {
  const lines = ['row,severity,issues', ...rowIssues.map((item) => {
    const bySeverity = ['required', 'recommended', 'info'].map((severity) => (
      item.issues.filter((issue) => (issue.severity || 'required') === severity).map((issue) => issue.message).join(' | ')
    )).filter(Boolean).join(' || ')
    return `${item.row},"${item.issues.map((issue) => issue.severity || 'required').join('/')}","${bySeverity.replace(/"/g, '""')}"`
  })]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'ansirk-import-row-issues.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

const severityMeta = {
  required: { label: 'Required', badge: 'danger', text: 'text-red-200' },
  recommended: { label: 'Recommended', badge: 'warning', text: 'text-amber-200' },
  info: { label: 'Info', badge: 'info', text: 'text-blue-200' },
}

export default function ColumnMappingPreview({
  importType,
  fields: fieldsProp = null,
  mappings = [],
  mergeGroups = [],
  recordCount = 0,
  mappingSource = '',
  fieldCoverage = [],
  rowIssues = [],
  onChangeMapping,
  onSkipUnmapped,
  onCancel,
  onConfirm,
  importing = false,
  importProgress = '',
  importSummary = null,
}) {
  const fields = fieldsProp || getImportFields(importType === 'teachers' ? 'teacher' : 'student')
  const fieldOptions = fields.map((field) => ({ key: field.key, label: `${field.label} (${field.key})` }))
  const unmappedColumns = mappings.filter((mapping) => !mapping.targetField).map((mapping) => mapping.sourceColumn)
  const missingRequiredFields = fieldCoverage.filter((field) => field.required && !field.mapped)

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-lg font-bold text-slate-100">Column Mapping Preview</p>
            <p className="mt-1 text-sm text-slate-400">Review and adjust if needed before importing.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge label={`${recordCount} records`} type="info" />
            <Badge label={mappingSource ? mappingSource.toUpperCase() : 'MANUAL'} type={mappingSource === 'gemini' ? 'success' : 'warning'} />
          </div>
        </div>

        <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-slate-700">
          <DataTable columns={['Your Column', 'Maps To', 'Method', 'Confidence', 'Change']} minWidth="980px">
            {mappings.map((mapping, index) => (
              <tr key={`${mapping.sourceColumn}-${index}`} className="border-t border-slate-700">
                <td className="py-3 pr-4 font-semibold text-slate-100">{mapping.sourceColumn}</td>
                <td className="py-3 pr-4 text-slate-300">
                  {mapping.targetField ? mapping.targetField : <span className="text-red-300">Not mapped</span>}
                </td>
                <td className="py-3 pr-4 text-slate-300">{mapping.targetField ? methodLabel(mapping.transformation) : '-'}</td>
                <td className="py-3 pr-4 text-slate-300">{mapping.targetField ? confidenceLabel(mapping.confidence) : '-'}</td>
                <td className="py-3 pr-4">
                  <select
                    className={inputClass(true)}
                    value={mapping.targetField || ''}
                    onChange={(event) => onChangeMapping(index, event.target.value || null)}
                  >
                    <option value="">Skip / Not mapped</option>
                    {fieldOptions.map((field) => (
                      <option key={field.key} value={field.key}>{field.label}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </DataTable>
        </div>

        {mergeGroups.length > 0 && (
          <div className="mt-4 rounded-xl border border-blue-500/25 bg-blue-500/10 p-3 text-sm leading-6 text-blue-100">
            Merge groups: {mergeGroups.map((group) => `${group.sourceColumns.join(' + ')} -> ${group.targetField}`).join('; ')}
          </div>
        )}

        <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm leading-6 text-amber-100">
          <div className="flex items-start gap-2">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <span>This action cannot be undone. Review carefully before confirming.</span>
          </div>
        </div>

        {unmappedColumns.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-800/60 p-3 md:flex-row md:items-center md:justify-between">
            <p className="text-sm text-slate-300">Unmapped columns: {unmappedColumns.join(', ')}</p>
            <button type="button" onClick={onSkipUnmapped} className="h-10 rounded-xl border border-slate-600 px-3 text-sm font-semibold text-slate-200 hover:bg-slate-700">
              Skip unmapped
            </button>
          </div>
        )}
      </div>

      {fieldCoverage.length > 0 && (
        <div className="rounded-2xl border border-slate-700 bg-slate-900/50 p-4">
          <p className="text-lg font-bold text-slate-100">Field Coverage</p>
          <p className="mt-1 text-sm text-slate-400">Every field our system stores, and whether a column from your file is feeding it.</p>
          {missingRequiredFields.length > 0 && (
            <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm leading-6 text-red-200">
              {missingRequiredFields.length} required field{missingRequiredFields.length === 1 ? '' : 's'} {missingRequiredFields.length === 1 ? 'has' : 'have'} no source column: {missingRequiredFields.map((field) => field.label).join(', ')}.
            </div>
          )}
          <div className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {fieldCoverage.map((field) => {
              const zeroFilledDespiteMapped = field.mapped && field.totalRows > 0 && field.filledRows === 0
              return (
                <div key={field.key} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${!field.mapped ? (field.required ? 'border-red-500/30 bg-red-500/10' : 'border-slate-700/60 bg-slate-900/40') : zeroFilledDespiteMapped ? 'border-amber-500/30 bg-amber-500/10' : 'border-slate-700 bg-slate-800/60'}`}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-100">{field.label}{field.required ? ' *' : ''}</p>
                    {field.mapped ? (
                      <p className="truncate text-xs text-slate-500">
                        from "{field.sourceColumn}" -- {field.filledRows}/{field.totalRows} row{field.totalRows === 1 ? '' : 's'} have a value
                      </p>
                    ) : (
                      <p className="truncate text-xs text-slate-500">No column in your file maps here</p>
                    )}
                  </div>
                  <Badge
                    label={!field.mapped ? 'Not mapped' : zeroFilledDespiteMapped ? 'All empty' : 'Mapped'}
                    type={!field.mapped ? (field.required ? 'danger' : 'neutral') : zeroFilledDespiteMapped ? 'warning' : 'success'}
                  />
                </div>
              )
            })}
          </div>
        </div>
      )}

      {rowIssues.length > 0 && (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-2 text-sm leading-6 text-amber-100">
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              <div>
                <p>{rowIssues.length} of {recordCount} row{recordCount === 1 ? '' : 's'} have field issues. Rows will still be attempted on import -- review before confirming, or cancel and fix the source file.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['required', 'recommended', 'info'].map((severity) => {
                    const count = rowIssues.reduce((total, item) => total + item.issues.filter((issue) => (issue.severity || 'required') === severity).length, 0)
                    if (!count) return null
                    return <Badge key={severity} label={`${severityMeta[severity].label}: ${count}`} type={severityMeta[severity].badge} />
                  })}
                </div>
              </div>
            </div>
            <button type="button" onClick={() => downloadRowIssues(rowIssues)} className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-amber-400/40 px-3 text-sm font-semibold text-amber-100 hover:bg-amber-500/10">
              <Download size={16} />
              Download Row Issues
            </button>
          </div>

          <div className="mt-4 max-h-64 overflow-auto rounded-xl border border-slate-700 bg-slate-900/40">
            <table className="w-full text-left text-sm">
              <tbody>
                {rowIssues.slice(0, 200).map((item) => (
                  <tr key={item.row} className="border-t border-slate-700/60 align-top">
                    <td className="w-16 px-3 py-2 font-semibold text-slate-200">Row {item.row}</td>
                    <td className="px-3 py-2">
                      <ul className="space-y-1">
                        {item.issues.map((issue, issueIndex) => (
                          <li key={`${issue.field}-${issueIndex}`} className={severityMeta[issue.severity || 'required'].text}>
                            <span className="font-semibold">{severityMeta[issue.severity || 'required'].label}:</span> {issue.message}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rowIssues.length > 200 && (
              <p className="p-3 text-xs text-slate-400">Showing first 200 of {rowIssues.length} rows with issues -- download the full report above.</p>
            )}
          </div>
        </div>
      )}

      {importProgress && (
        <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-100">
            <RefreshCw size={16} className="animate-spin" />
            Importing record {importProgress.current} of {importProgress.total}...
            <span className="ml-auto tabular-nums">{Math.round((importProgress.current / importProgress.total) * 100)}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-blue-950/50">
            <div
              className="h-full rounded-full bg-blue-400 transition-all duration-200 ease-out"
              style={{ width: `${Math.min(100, Math.round((importProgress.current / importProgress.total) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {importSummary && (() => {
        const failed = importSummary.success === 0 && importSummary.errors?.length > 0
        const partial = !failed && importSummary.errors?.length > 0
        const tone = failed ? 'border-red-500/25 bg-red-500/10 text-red-100' : partial ? 'border-amber-500/25 bg-amber-500/10 text-amber-100' : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-100'
        const buttonTone = failed ? 'border-red-400/40 text-red-100 hover:bg-red-500/10' : partial ? 'border-amber-400/40 text-amber-100 hover:bg-amber-500/10' : 'border-emerald-400/40 text-emerald-100 hover:bg-emerald-500/10'
        return (
          <div className={`rounded-2xl border p-4 text-sm leading-6 ${tone}`}>
            <div className="flex items-start gap-2">
              {failed ? <AlertTriangle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle size={18} className="mt-0.5 shrink-0" />}
              <div>
                <p className="font-bold">{importSummary.success} record{importSummary.success === 1 ? '' : 's'} successfully imported</p>
                <p>{importSummary.skipped} record{importSummary.skipped === 1 ? '' : 's'} skipped{importSummary.errors?.length > 0 ? ' (see error report -- these were not written to Firestore)' : ''}</p>
                {importSummary.success > 0 && (
                  <p className="mt-2">
                    Login credentials: Login ID = this school's login prefix + Employee ID (teachers), Roll Number (students), or P + Roll Number (parents). The initial password is the same as the Login ID -- each person can change it later. Full Login IDs are shown on each person's profile.
                  </p>
                )}
              </div>
            </div>
            {importSummary.errors?.length > 0 && (
              <button type="button" onClick={() => downloadErrors(importSummary.errors)} className={`mt-4 flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${buttonTone}`}>
                <Download size={16} />
                Download Error Report
              </button>
            )}
          </div>
        )
      })()}

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} disabled={importing} className="h-11 rounded-xl border border-slate-600 px-4 text-sm font-semibold text-slate-300 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60">
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={importing || !recordCount} className="h-11 rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:bg-slate-600">
          Confirm & Import
        </button>
      </div>
    </div>
  )
}
