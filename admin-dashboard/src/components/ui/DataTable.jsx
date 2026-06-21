export default function DataTable({ columns, children, minWidth = '900px' }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        <thead className="text-slate-400">
          <tr>
            {columns.map((column) => (
              <th key={column} className="pb-3 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
