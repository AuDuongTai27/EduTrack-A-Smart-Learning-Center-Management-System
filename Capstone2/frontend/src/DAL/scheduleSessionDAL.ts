import { scheduleSessionApi } from '../api/scheduleSessionApi.ts';

// An empty response stays empty. Network/auth/contract errors propagate to the view.
export const scheduleSessionDAL = {
  getWeek: (from: string, toExclusive: string, signal?: AbortSignal, userId?: number, role?: string) =>
    scheduleSessionApi.getWeek(from, toExclusive, signal, userId, role),
  getClasses: (signal?: AbortSignal, userId?: number, role?: string) =>
    scheduleSessionApi.getClasses(signal, userId, role),
};
