import { getAuthHeaders } from './authApi';
import type { AccountStatus } from '../BLL/services/accountStatusPolicy';

const BASE = import.meta.env?.VITE_API_URL || '/api';
export interface StatusBlocker { classId: number; className: string; responsibility: string; workflow: 'enrollments' | 'classes' }
export interface StatusHistoryItem { logId: number; previousStatus: string; newStatus: string; reason: string; changedBy: number; actorName: string; actorCode: string; actorAvatarUrl?: string | null; changedAt: string }
export interface StatusHistoryPage { items: StatusHistoryItem[]; total: number; page: number; pageSize: number }
export class AccountStatusError extends Error {
  readonly code: string;
  readonly blockers: StatusBlocker[];
  constructor(message: string, code: string, blockers: StatusBlocker[] = []) { super(message); this.code = code; this.blockers = blockers; }
}
async function response<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new AccountStatusError(body.message || 'Account status request failed. Please try again.', body.code || String(res.status), body.blockers || []);
  }
  return res.json();
}
export const accountStatusApi = {
  async transition(id: number, expectedStatus: string, targetStatus: AccountStatus, reason: string) {
    return response<{ success: boolean; status: AccountStatus; logId: number; changedAt: string }>(await fetch(`${BASE}/users/${id}/status`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ expectedStatus, targetStatus, reason: reason.trim() }),
    }));
  },
  async history(id: number, page: number, signal?: AbortSignal) {
    return response<StatusHistoryPage>(await fetch(`${BASE}/users/${id}/status-history?page=${page}&pageSize=20`, { headers: getAuthHeaders(), signal }));
  },
};
