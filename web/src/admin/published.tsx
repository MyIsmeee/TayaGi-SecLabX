import { type ColumnDef, useTable } from '@tanstack/react-table'
import type { PublishedSummary } from '../api/generated'

const dates = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
})
const features = {}
const columns: ColumnDef<typeof features, PublishedSummary>[] = [
  { accessorKey: 'title', header: '题目名称' },
  { accessorKey: 'category', header: '方向' },
  {
    accessorKey: 'difficulty', header: '难度',
    cell: ({ row }) => <span className="difficulty" data-level={row.original.difficulty}>{row.original.difficulty}</span>,
  },
  { accessorKey: 'points', header: '分值' },
  {
    accessorKey: 'publishedAt', header: '发布时间',
    cell: ({ row }) => <time dateTime={row.original.publishedAt}>{dates.format(new Date(row.original.publishedAt))}</time>,
  },
]

export function PublishedTable({ data }: { data: PublishedSummary[] }) {
  const table = useTable({ features, data, columns, getRowId: item => item.id })
  return (
    <div className="publication-sheet">
      <table aria-label="最近发布">
        <thead>
          {table.getHeaderGroups().map(group => (
            <tr key={group.id}>
              {group.headers.map(header => (
                <th key={header.id} scope="col"><table.FlexRender header={header} /></th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map(row => (
            <tr key={row.id}>
              {row.getAllCells().map(cell => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}
            </tr>
          ))}
          {!data.length && <tr><td colSpan={5}>还没有发布题目</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
