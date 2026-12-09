export type { Permission } from '@/generated/permissions'
export { PERMISSION_VALUES } from '@/generated/permissions'

import type { Permission } from '@/generated/permissions'

export function hasPermission(permissions: Permission[] | undefined, permission: Permission): boolean {
  if (!permissions?.length) return false
  return permissions.includes(permission)
}

export function hasAnyPermission(permissions: Permission[] | undefined, values: Permission[]): boolean {
  return values.some((p) => hasPermission(permissions, p))
}
