import type { UserDto } from '../models/UserDto';

export type AccountStatus = 'active' | 'inactive' | 'locked';
export type StatusAction = { label: string; target: AccountStatus; tone: 'secondary' | 'danger' | 'success'; icon: 'user' | 'lock' | 'unlock' | 'confirm'; description: string };
export const STATUS_REASON_LIMIT = 500;
export function validStatusReason(reason: string): boolean {
  return reason.trim().length > 0 && reason.length <= STATUS_REASON_LIMIT;
}
export function statusActions(status: string): StatusAction[] {
  switch (status) {
    case 'active': return [
      { label: 'Deactivate Account', target: 'inactive', tone: 'secondary', icon: 'user', description: 'Disables account access while preserving historical records.' },
      { label: 'Lock Account', target: 'locked', tone: 'danger', icon: 'lock', description: 'Restricts account access without affecting existing enrollments or assignments.' },
    ];
    case 'inactive': return [{ label: 'Reactivate Account', target: 'active', tone: 'success', icon: 'confirm', description: 'Restores account access without restoring previous enrollments or assignments.' }];
    case 'locked': return [{ label: 'Unlock Account', target: 'active', tone: 'success', icon: 'unlock', description: 'Restores account access.' }];
    default: return [];
  }
}
export function canManageAccount(actor: { roles: string[] } | null, target: UserDto): boolean {
  return !!actor && (actor.roles.includes('center_manager') || actor.roles.includes('admin_staff')
    && !!target.roles?.length && target.roles.every(role => role === 'student' || role === 'parent'));
}
export const statusLabel = (status: string) => ({ active: 'Active', inactive: 'Inactive', locked: 'Locked' })[status] ?? status;
export function transitionLabel(previous: string, next: string): string {
  return statusActions(previous).find(action => action.target === next)?.label ?? 'Account status changed';
}
