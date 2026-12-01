import {useReadQuery} from '../../../hooks/useReadQuery';
import {useEffect, useMemo, useState} from 'react';
import type {ScheduleClassSummary, ScheduleFilters, ScheduleRole, ScheduleSession} from '../../../../BLL/models/ScheduleSession';
import {addScheduleDays, emptyScheduleFilters, filterSchedule, mondayOf, sortSchedule, vietnamClock} from '../../../../BLL/services/scheduleViewService';
import {scheduleSessionDAL} from '../../../../DAL/scheduleSessionDAL';
import {useSelectedUser} from '../../../hooks/useSelectedUser';

// Role chooses presentation; selected database userId chooses timetable business scope.
export function useScheduleReadModel(role: ScheduleRole, userIdOverride?: number, lockedClassId?: number) {
  const {user: selectedUser} = useSelectedUser();
  const selectedUserKey = userIdOverride ?? selectedUser;
  const [now, setNow] = useState(() => new Date());
  const [monday, setMonday] = useState(() => mondayOf(vietnamClock().date));
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [filters, setFilters] = useState<ScheduleFilters>(emptyScheduleFilters);
  const [sort, setSort] = useState(role === 'teacher' ? 'className:asc' : 'dayOfWeek:asc');
  const [requestedPage, setPage] = useState(1);
  const [selection, setSelection] = useState<{id: number; monday: string; actor: typeof selectedUserKey} | null>(null);
  const scope = `${role}/${String(userIdOverride ?? selectedUser?.userId ?? 'none')}`;
  const week = useReadQuery(() => scheduleSessionDAL.getWeek(monday, addScheduleDays(monday, 7), undefined, userIdOverride, role), scope + '/' + monday);
  const catalogue = useReadQuery(() => scheduleSessionDAL.getClasses(undefined, userIdOverride, role), scope);
  const refresh = () => Promise.all([week.reload(), catalogue.reload()]);
  const toExclusive = addScheduleDays(monday, 7);
  const pageSize = 10;
  useEffect(() => {const timer = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(timer);}, []);
  useEffect(() => {
    const onFocus = () => {if (document.visibilityState === 'visible') void Promise.all([week.reload(), catalogue.reload()]);};
    window.addEventListener('focus', onFocus); document.addEventListener('visibilitychange', onFocus);
    return () => {window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus);};
  }, [week.reload, catalogue.reload]);
  const classesLoaded = catalogue.data !== null;
  const classes = useMemo(() => {
    if (!classesLoaded) return [];
    const all = catalogue.data!;
    return lockedClassId ? all.filter(c => c.classId === lockedClassId) : all;
  }, [classesLoaded, catalogue.data, lockedClassId]);
  const loading = week.loading;
  const error = week.error;
  const sessions = useMemo(() => {
    const all = week.data ?? [];
    return lockedClassId ? all.filter(s => s.classId === lockedClassId) : all;
  }, [week.data, lockedClassId]);
  const filtered = useMemo(() => sortSchedule(filterSchedule(sessions, monday, toExclusive, filters), sort),
    [sessions, monday, toExclusive, filters, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const selected = selection?.monday === monday && selection.actor === selectedUserKey ? sessions.find(s => s.sessionId === selection.id) : undefined;
  const updateFilter = (key: keyof ScheduleFilters, value: string) => {setFilters(previous => ({...previous, [key]: value})); setPage(1);};
  const navigate = (date: string) => {setMonday(date); setPage(1); setSelection(null);};
  const handleSort = (field: string) => {
    const [current, order] = sort.split(':'); setSort(field + ':' + (current === field && order === 'asc' ? 'desc' : 'asc'));
  };
  return {now, monday, view, setView, filters, updateFilter, sort, handleSort, sessions, filtered, classes, classesLoaded, page, pageSize, pageCount,
    setPage: (value: number) => {if (Number.isInteger(value)) setPage(Math.max(1, Math.min(value, pageCount)));},
    navigate, loading, error, selected, retry: refresh,
    classesError: catalogue.error, classesLoading: catalogue.loading,
    retryClasses: catalogue.reload, retryWeek: week.reload,
    retryFailed: () => Promise.all([...(week.error ? [week.reload()] : []), ...(catalogue.error ? [catalogue.reload()] : [])]),
    clear: () => {setFilters(emptyScheduleFilters()); setPage(1);},
    open: (session: ScheduleSession) => setSelection({id: session.sessionId, monday, actor: selectedUserKey}),
    close: () => setSelection(null)};
}
