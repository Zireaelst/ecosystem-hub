import type { Metadata } from 'next'
import { DataTable } from '@/components/data-table'
import { PageHeader } from '@/components/layout/page-header'
import { Pager } from '@/components/layout/pager'
import { SearchForm } from '@/components/layout/search-form'
import { Badge } from '@/components/ui/badge'
import { prisma } from '@/lib/db'
import { requirePermission } from '@/lib/guards'
import { pageParam, sortParams, textParam } from '@/lib/params'
import { isEnvSuperAdmin } from '@/lib/session'
import { userSearchWhere } from '@/lib/user-search'

export const metadata: Metadata = { title: 'Users' }

const PAGE_SIZE = 50
const SORTS = ['name', 'email', 'createdAt'] as const

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[]; sort?: string | string[]; dir?: string | string[] }> }) {
  const viewer = await requirePermission('users.view')
  const sp = await searchParams
  const q = textParam(sp.q)
  const page = pageParam(sp.page)
  const sort = sortParams(sp, SORTS, { key: 'createdAt', dir: 'desc' })
  const where = userSearchWhere(q)
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ [sort.key]: sort.dir }, { id: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
      select: { id: true, name: true, email: true, emailVerified: true, createdAt: true, isSuperAdmin: true, roles: { select: { role: { select: { label: true } } } } },
    }),
    prisma.user.count({ where }),
  ])
  const users = rows.slice(0, PAGE_SIZE)
  return (
    <>
      <PageHeader title="Users" description="Everyone who has signed in to the Ecosystem Hub." />
      <SearchForm q={q} placeholder="Search name or email" />
      <DataTable
        id="admin-users"
        total={total}
        noun={['user', 'users']}
        sort={sort}
        empty={users.length === 0 && page > 1 ? 'Nothing on this page.' : 'No users found.'}
        columns={[
          { key: 'name', label: 'Name', sortable: true, hideable: false },
          { key: 'email', label: 'Email', sortable: true },
          { key: 'createdAt', label: 'Joined', sortable: true, firstDir: 'desc', className: 'whitespace-nowrap' },
          { key: 'roles', label: 'Roles' },
        ]}
        rows={users.map((u) => ({
          id: u.id,
          cells: {
            name: <span className="text-fg-heading">{u.name}</span>,
            email: u.email,
            createdAt: u.createdAt.toISOString().slice(0, 10),
            roles: (
              <span className="space-x-1">
                {/* break-glass super admins (SUPER_ADMIN_EMAILS) only to super admins, like /admin/access */}
                {(u.isSuperAdmin || (viewer.isSuperAdmin && u.emailVerified && isEnvSuperAdmin(u.email))) && <Badge>Super admin{u.isSuperAdmin ? '' : ' (env)'}</Badge>}
                {u.roles.map((r) => <Badge key={r.role.label} variant="secondary">{r.role.label}</Badge>)}
              </span>
            ),
          },
        }))}
      />
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} params={{ q, sort: sort.key, dir: sort.dir }} total={total} pageSize={PAGE_SIZE} empty={users.length === 0} />
    </>
  )
}
