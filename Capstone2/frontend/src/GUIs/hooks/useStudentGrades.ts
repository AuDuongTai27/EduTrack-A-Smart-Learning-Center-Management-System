import { useEffect } from 'react';
import { gradeApi } from '../../api/gradeApi';
import { sortedStudentGrades } from '../../BLL/services/studentGradeService';
import { useReadQuery } from './useReadQuery';

export function useStudentGrades() {
  const query = useReadQuery(async () => sortedStudentGrades(await gradeApi.getAll()));
  useEffect(() => {
    const focus = () => { void query.reload(); };
    window.addEventListener('focus', focus);
    return () => window.removeEventListener('focus', focus);
  }, [query.reload]);
  return { grades: query.data ?? [], loading: query.loading, loaded: query.data != null, error: query.error, refresh: query.reload };
}
