export interface Role {
  id: string
  code: string
  name: string
  description: string
  builtin: boolean
  enabled: boolean
}

export interface RoleDetail {
  role: Role
  permissions: string[]
  userCount: number
}

export interface MenuEntry {
  id: string
  parentId: string | null
  name: string
  icon: string | null
  routeKey: string | null
  path: string | null
  sortOrder: number
  visible: boolean
  protectedEntry: boolean
  permission: string | null
}

export interface PermissionEntry {
  code: string
  name: string
  module: string
  kind: 'PAGE' | 'OPERATION'
  description: string
  roles: string[]
  pages: string[]
  interfaces: string[]
  prerequisites: string[]
}

export interface AccessDetail {
  roles: Role[]
  permissions: string[]
  sources: Record<string, string[]>
}
