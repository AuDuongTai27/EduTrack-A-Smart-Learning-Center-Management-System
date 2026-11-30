import { useReadQuery, useReadRecovery } from './useReadQuery';
import { useCallback, useEffect, useState } from "react";
import classDAL from "../../DAL/classDAL";
import subjectDAL from "../../DAL/subjectDAL";
import { classManagementApi } from "../../api/classManagementApi";
import { classError } from "../../BLL/services/classManagementService";
import type { ClassQuery, ClassDetailData } from "../../BLL/models/ClassManagement";
import { gradeApi } from "../../api/gradeApi";

const initial = <T>(): ClassQuery<T> => ({data: null, loading: true, error: null});
async function read<T>(request: () => Promise<T>): Promise<ClassQuery<T>> {
  try { return {data: await request(), loading: false, error: null}; }
  catch (cause) { return {data: null, loading: false, error: classError(cause)}; }
}
export function useClassManagement() {
  const classes = useReadQuery(async () => (await classDAL.getAllClasses()).data);
  const subjects = useReadQuery(async () => {
    const result = await subjectDAL.getAllSubjects();
    if (!Array.isArray(result.data)) throw new Error('Invalid subject list.');
    return result.data;
  });
  const grades = useReadQuery(() => gradeApi.getAll());
  const reloadClasses = classes.reload, reloadSubjects = subjects.reload, reloadGrades = grades.reload;
  const refresh = useCallback(() => Promise.all([reloadClasses(), reloadSubjects(), reloadGrades()]), [reloadClasses, reloadSubjects, reloadGrades]);
  const retryFailed = (only?: string[]) => Promise.all(Object.entries({classes, subjects, grades}).filter(([key, query]) => query.error && (!only || only.includes(key))).map(([, query]) => query.reload()));
  return { classes, subjects, grades, refresh, retryFailed };
}

type DetailState = {[K in keyof ClassDetailData]: ClassQuery<ClassDetailData[K]>};
const detailInitial = (): DetailState => ({overview: initial(), students: initial(), teachers: initial(),
  assistants: initial(), schedules: initial(), sessions: initial()});
export function useClassDetails(classId: number) {
  const recover = useReadRecovery(String(classId));
  const [state, setState] = useState<{id: number; sections: DetailState}>(() => ({id: classId, sections: detailInitial()}));
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    let active = true;
    setState({id: classId, sections: detailInitial()});
    const publish = <K extends keyof ClassDetailData>(key: K, result: ClassQuery<ClassDetailData[K]>) => {
      if (active) setState(previous => ({id: classId, sections: {...previous.sections, [key]: result}}));
    };
    void read(async () => {
      if (!Number.isSafeInteger(classId) || classId <= 0) throw new Error("Invalid class ID.");
      const item = await classDAL.getClassById(classId);
      if (!item) throw new Error("Class not found.");
      return item;
    }).then(overview => {
      if (!active) return;
      publish("overview", overview);
      if (!overview.data) return;
      for (const kind of ["students", "teachers", "assistants", "schedules", "sessions"] as const)
        void read(() => classManagementApi.getRelation(kind, classId)).then(result => publish(kind, result));
    });
    return () => {active = false;};
  }, [classId, revision]);
  const retryRelation = (kind: 'students' | 'teachers' | 'assistants' | 'schedules' | 'sessions') => recover(kind, () => classManagementApi.getRelation(kind, classId), data => {
    setState(previous => previous.id === classId ? {...previous,sections:{...previous.sections,[kind]:{data,error:null,loading:false}}} : previous);
  }, cause => { setState(previous => previous.id === classId ? {...previous,sections:{...previous.sections,[kind]:{...previous.sections[kind],error:classError(cause),loading:false}}} : previous); });
  return {sections: Object.is(state.id, classId) ? state.sections : detailInitial(), refresh, retryRelation};
}
