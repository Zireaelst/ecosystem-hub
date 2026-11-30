import type { Prisma } from '@prisma/client'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { DataTable } from '@/components/data-table'
import { PageHeader } from '@/components/layout/page-header'
import { Pager } from '@/components/layout/pager'
import { SearchForm } from '@/components/layout/search-form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { prisma } from '@/lib/db'
import { requireSuperAdmin } from '@/lib/guards'
import { pageParam, sortParams, textParam, withFrom } from '@/lib/params'
import { envSuperAdminEmails } from '@/lib/session'
import { isPermission } from '@/lib/permissions'
import { userSearchWhere } from '@/lib/user-search'
import { DeleteRoleButton, RoleDialog } from './_components/role-dialog'

export const metadata: Metadata = { title: 'Access' }

const PAGE_SIZE = 50
const SORTS = ['name', 'email', 'direct'] as const
const PERSON = { id: true, name: true, email: true, emailVerified: true, isSuperAdmin: true, roles: { select: { role: { select: { label: true } } } }, _count: { select: { permissions: true } } } as const

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string | string[]; sort?: string | string[]; dir?: string | string[] }> }) {
  await requireSuperAdmin()
  const sp = await searchParams
  const q = textParam(sp.q)
  const page = pageParam(sp.page)
  const sort = sortParams(sp, SORTS, { key: 'name', dir: 'asc' })
  const where: Prisma.UserWhereInput = q
    ? userSearchWhere(q)
    : { OR: [{ isSuperAdmin: true }, { email: { in: envSuperAdminEmails(), mode: 'insensitive' } }, { roles: { some: {} } }, { permissions: { some: {} } }] }
  const [roles, rows, total] = await Promise.all([
    prisma.role.findMany({ orderBy: { label: 'asc' }, include: { _count: { select: { users: true } } } }),
    prisma.user.findMany({
      where,
      orderBy: [sort.key === 'direct' ? { permissions: { _count: sort.dir } } : { [sort.key]: sort.dir }, { id: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
      select: PERSON,
    }),
    prisma.user.count({ where }),
  ])
  const users = rows.slice(0, PAGE_SIZE)
  const params = { q, sort: sp.sort ? sort.key : undefined, dir: sp.sort ? sort.dir : undefined }
  const listParams = { ...params, page: page > 1 ? String(page) : undefined }
  const envAdmins = new Set(envSuperAdminEmails().map((e) => e.toLowerCase()))

  return (
    <>
      <PageHeader title="Access" description="Roles bundle permissions; assign roles or single permissions to people.">
        <RoleDialog trigger={<Button size="sm"><Plus aria-hidden /> New role</Button>} />
      </PageHeader>

      <section className="mb-12">
        <h2 className="mb-1 text-lg">People</h2>
        <p className="mb-4 text-sm text-fg-muted">{q ? 'Search results.' : 'Everyone with any access. Search to find others.'}</p>
        <SearchForm q={q} placeholder="Search name or email" keep={params.sort ? { sort: params.sort, dir: params.dir! } : undefined} />
        <DataTable
          id="admin-access-people"
          total={total}
          noun={['person', 'people']}
          sort={sort}
          empty={users.length === 0 && page > 1 ? 'Nothing on this page.' : 'No one found.'}
          columns={[
            { key: 'name', label: 'Name', sortable: true, hideable: false },
            { key: 'email', label: 'Email', sortable: true },
            { key: 'access', label: 'Access' },
            { key: 'direct', label: 'Direct permissions', sortable: true, firstDir: 'desc' },
          ]}
          rows={users.map((u) => {
            const superAdmin = u.isSuperAdmin || (u.emailVerified && envAdmins.has(u.email.toLowerCase()))
            return {
              id: u.id,
              cells: {
                name: <Link href={withFrom(`/admin/access/users/${u.id}`, listParams)} className="text-fg-heading underline-offset-4 hover:underline">{u.name}</Link>,
                email: u.email,
                access: (
                  <span className="space-x-1">
                    {superAdmin && <Badge>Super admin{u.isSuperAdmin ? '' : ' (env)'}</Badge>}
                    {u.roles.map((r) => <Badge key={r.role.label} variant="secondary">{r.role.label}</Badge>)}
                  </span>
                ),
                direct: u._count.permissions || '',
              },
            }
          })}
        />
        <Pager page={page} hasMore={rows.length > PAGE_SIZE} params={params} total={total} pageSize={PAGE_SIZE} empty={users.length === 0} />
      </section>

      <section>
        <h2 className="mb-3 text-lg">Roles</h2>
        <DataTable
          id="admin-roles"
          noun={['role', 'roles']}
          empty="No roles yet."
          columns={[
            { key: 'label', label: 'Role', sortable: true, hideable: false },
            { key: 'permissions', label: 'Permissions' },
            { key: 'holders', label: 'Holders', sortable: true, firstDir: 'desc' },
            { key: 'actions', label: '', hideable: false, className: 'text-right whitespace-nowrap' },
          ]}
          rows={roles.map(({ _count, ...role }) => ({
            id: role.id,
            sort: { label: role.label },
            cells: {
              label: (
                <>
                  <div className="text-fg-heading">{role.label}</div>
                  <code className="text-xs text-fg-faint">{role.slug}</code>
                </>
              ),
              permissions: (
                <span className="space-x-1">
                  {role.permissions.map((p) => (
                    <Badge key={p} variant={isPermission(p) ? 'secondary' : 'outline'} title={isPermission(p) ? undefined : 'Unknown key - ignored'}>{p}</Badge>
                  ))}
                </span>
              ),
              holders: _count.users,
              actions: (
                <>
                  <RoleDialog role={{ ...role, permissions: role.permissions.filter(isPermission) }} trigger={<Button variant="ghost" size="sm">Edit</Button>} />
                  <DeleteRoleButton role={role} holders={_count.users} />
                </>
              ),
            },
          }))}
        />
      </section>

    </>
  )
}
