import { getAuthHeaders } from './authApi';
import { apiError } from './apiError';
import type { ClassDto } from '../BLL/models/ClassDto';

export interface EnrollmentCandidate { studentId: number; studentCode: string; fullName: string; gradeName: string | null; eligible: boolean; reason: string | null }
export interface BulkEnrollmentResult { classId: number; newlyEnrolledStudentIds: number[]; alreadyEnrolledStudentIds: number[]; totalConfirmed: number }
async function request<T>(id: number, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${import.meta.env.VITE_API_URL || '/api'}/classes/${id}/${path}`, {
    method: body === undefined ? 'GET' : 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    if (response.status === 400 || response.status === 409) {
      const body = await response.clone().json().catch(() => null);
      if (typeof body?.message === 'string') throw new Error(body.message);
    }
    throw await apiError(response, 'The class operation could not be confirmed.');
  }
  return response.json();
}
export const classOperationsApi = {
  editing: (id: number) => request<{ canReclassify: boolean; reason: string | null }>(id, 'editing-eligibility'),
  async candidates(id: number) {
    const rows = await request<EnrollmentCandidate[]>(id, 'enrollment-candidates');
    if (!Array.isArray(rows) || rows.some(row => !Number.isSafeInteger(row.studentId) || typeof row.eligible !== 'boolean' || typeof row.fullName !== 'string')
      || new Set(rows.map(row => row.studentId)).size !== rows.length) throw new Error('Invalid student candidate response.');
    return rows;
  },
  async enroll(id: number, studentIds: number[]) {
    const result = await request<BulkEnrollmentResult>(id, 'enrollments/bulk', { studentIds });
    if (result.classId !== id || !Array.isArray(result.newlyEnrolledStudentIds) || !Array.isArray(result.alreadyEnrolledStudentIds))
      throw new Error('Could not confirm the enrollment result. Reload enrollment records to verify.');
    const confirmed = [...result.newlyEnrolledStudentIds, ...result.alreadyEnrolledStudentIds];
    if (new Set(confirmed).size !== confirmed.length || confirmed.length !== new Set(studentIds).size || result.totalConfirmed !== confirmed.length
      || !studentIds.every(value => confirmed.includes(value))) throw new Error('Could not confirm all selected students. Reload enrollment records to verify.');
    return result;
  },
  async transition(id: number, expectedStatus: string, targetStatus: string) {
    const result = await request<ClassDto>(id, 'status-transitions', { expectedStatus, targetStatus });
    if (result.classId !== id || result.status !== targetStatus) throw new Error('Could not confirm the new class status. Reload the class.');
    return result;
  },
};
