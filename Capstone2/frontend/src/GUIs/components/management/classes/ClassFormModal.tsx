import { DataState } from '../../Common/DataState';
import DateInput from '../../Common/DateInput';
import ModalIcon from '../../Common/ModalIcon';
import ModalSurface from '../../Common/ModalSurface';
import { useEffect, useRef, useState } from "react";
import classDAL from "../../../../DAL/classDAL";
import managementDAL from "../../../../DAL/managementDAL";
import MoneyInput from "../../Common/MoneyInput";
import type { ClassFormValues } from "../../../../BLL/models/ClassManagement";
import type { ClassDto } from "../../../../BLL/models/ClassDto";
import { classError, classFormPayload, classToForm, emptyClassForm, suggestedClassEndDate, validateClassForm } from "../../../../BLL/services/classManagementService";
import { vietnamClock } from "../../../../BLL/services/scheduleViewService";
import { useReadQuery } from '../../../hooks/useReadQuery';
import subjectDAL from '../../../../DAL/subjectDAL';
import { gradeApi } from '../../../../api/gradeApi';
import { classOperationsApi } from '../../../../api/classOperationsApi';

interface Props {
  classId?: number;
  onClose: () => void;
  onSaved: (item: ClassDto) => void;
}
const FIELD_PLACEHOLDERS: Partial<Record<keyof ClassFormValues, string>> = {
  className: "e.g., Grade 9 - Math",
  tuitionFee: "e.g., 1,700,000",
  room: "e.g., Room A101",
};
export default function ClassFormModal({classId, onClose, onSaved}: Props) {
  const todayVietnam = vietnamClock().date;
  const subjects = useReadQuery(async () => {
    const result = await subjectDAL.getAllSubjects();
    if (!Array.isArray(result.data)) throw new Error('Invalid subject list.');
    return result.data;
  });
  const grades = useReadQuery(() => gradeApi.getAll());
  const eligibility = useReadQuery(() => classOperationsApi.editing(classId!), String(classId), !!classId);
  const referencesLocked = !!classId && (eligibility.loading || eligibility.data?.canReclassify !== true || !!eligibility.error);
  const referenceLockHint = eligibility.loading ? 'Checking subject and grade availability...' : eligibility.error ? 'Read-only until eligibility can be verified.' : 'Locked because this class has existing records.';
  const [original, setOriginal] = useState<ClassDto | null>(null);
  const onRetrySubjects = () => { void subjects.reload(); void grades.reload(); };
  const [form, setForm] = useState<ClassFormValues | null>(() => classId ? null : emptyClassForm());
  const [loading, setLoading] = useState(!!classId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [badDates, setBadDates] = useState<{ startDate?: boolean; endDate?: boolean }>({});
  const [retry, setRetry] = useState(0);
  const [allowUnclassified, setAllowUnclassified] = useState(false);
  const mounted = useRef(false);
  const savingRef = useRef(false);
  useEffect(() => {
    mounted.current = true;
    let active = true;
    if (classId) {
      setForm(null); setLoading(true); setError(null);
      classDAL.getClassById(classId).then(item => {
        if (!item) throw new Error("Class not found.");
        if (active) {setForm(classToForm(item)); setOriginal(item); setAllowUnclassified(item.gradeId == null);}
      }).catch(cause => {if (active) setError(classError(cause));})
        .finally(() => {if (active) setLoading(false);});
    }
    return () => {active = false; mounted.current = false;};
  }, [classId, retry]);

  const change = (key: keyof ClassFormValues, value: string, badDateInput = false) => {
    const suggestEnd = !classId && key === "startDate";
    if (key === "startDate" || key === "endDate") {
      setBadDates(previous => ({ ...previous, [key]: badDateInput, ...(suggestEnd ? { endDate: false } : {}) }));
    }
    setForm(previous => previous ? {...previous, [key]: value,
      ...(suggestEnd ? {endDate: suggestedClassEndDate(value)} : {})} : previous);
    setErrors(previous => {
      const next = {...previous};
      if (badDateInput) {
        next[key] = "Invalid calendar date. Please check the day, month, and leap year.";
      } else {
        delete next[key];
      }
      if (suggestEnd) delete next.endDate;
      return next;
    });
  };
  const input = (key: keyof ClassFormValues, label: string, type = "text", required = false, maxLength?: number) => (
    <div className={key === 'className' ? 'col-12' : 'col-md-6'}>
      <label className="form-label fw-semibold" htmlFor={`class-${key}`}>{label}{required && <span className="text-danger"> *</span>}</label>
      {key === "tuitionFee" ? <MoneyInput id={`class-${key}`} name={key} value={form?.[key] ?? ""}
        placeholder={FIELD_PLACEHOLDERS[key]}
        onValueChange={value => change(key, value)} maxFractionDigits={2} required={required}
        className={errors[key] ? "is-invalid" : ""} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `error-${key}` : undefined} />
        : type === "date" ? <DateInput id={`class-${key}`} name={key} value={form?.[key] ?? ""}
        onChange={(iso, isBad) => change(key, iso, Boolean(isBad))}
        min={key === "endDate" ? form?.startDate || (!classId ? todayVietnam : "1000-01-01") : (!classId ? todayVietnam : "1000-01-01")}
        max="9999-12-31" required={required}
        className={errors[key] ? "is-invalid" : ""} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `error-${key}` : undefined} />
        : <input id={`class-${key}`} name={key} type={type} className={`form-control${errors[key] ? " is-invalid" : ""}`}
        placeholder={FIELD_PLACEHOLDERS[key]}
        value={form?.[key] ?? ""}
        onChange={event => change(key, event.target.value)}
        required={required}
        maxLength={maxLength} min={type === "number" ? "0" : undefined}
        max={type === "number" ? "9999999999.99" : undefined}
        step={type === "number" ? "0.01" : undefined} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `error-${key}` : undefined} />}
      {errors[key] && <div id={`error-${key}`} className="invalid-feedback d-block">{errors[key]}</div>}
    </div>
  );
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || savingRef.current || subjects.loading || !subjects.data || grades.loading || !grades.data) return;
    const formEl = event.currentTarget as HTMLFormElement;
    const startBad = badDates.startDate || formEl.querySelector<HTMLInputElement>('#class-startDate')?.validity.badInput;
    const endBad = badDates.endDate || formEl.querySelector<HTMLInputElement>('#class-endDate')?.validity.badInput;
    const validation = validateClassForm(form, subjects.data.filter(s => s.status === 'active' || s.subjectId === original?.subjectId), classId ? "edit" : "create", grades.data.filter(g => g.status === 'active' || g.gradeId === original?.gradeId), allowUnclassified);
    if (startBad) validation.startDate = "Invalid calendar date. Please check the day, month, and leap year.";
    if (endBad) validation.endDate = "Invalid calendar date. Please check the day, month, and leap year.";
    setErrors(validation); setError(null);
    if (Object.keys(validation).length) return;
    savingRef.current = true; setSaving(true);
    try {
      const payload = classFormPayload(form);
      const result = classId ? await managementDAL.updateClass(classId, payload) : await managementDAL.createClass(payload);
      if (!result.success || !result.data) throw new Error(result.message || "Server did not confirm saving class.");
      if (mounted.current) onSaved(result.data);
    } catch (cause) {if (mounted.current) setError(classError(cause));}
    finally {savingRef.current = false; if (mounted.current) setSaving(false);}
  };
  return (
    <div className="modal show d-block" role="dialog" aria-modal="true" aria-labelledby="class-form-title" tabIndex={-1} style={{backgroundColor: "rgba(0,0,0,0.5)"}}>
      <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
        <ModalSurface className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-primary text-white"><ModalIcon name="class" />
            <h5 id="class-form-title" className="modal-title fw-bold">{classId ? "Edit Class" : "Open New Class"}</h5>
            <button type="button" className="btn-close btn-close-white" aria-label="Close" disabled={saving} onClick={onClose} />
          </div>
          <form onSubmit={submit} noValidate className="d-flex flex-column overflow-hidden">
            <div className="modal-body p-4">
              {loading && <div className="text-muted py-4" role="status"><span className="spinner-border spinner-border-sm me-2" />Loading latest class data...</div>}
              {error && <DataState size="compact" error message={error} />}
              {form && <fieldset disabled={saving}>
                {eligibility.error && <DataState size="compact" error message={eligibility.error} onRetry={eligibility.reload} />}
                <h6 className="fw-bold mb-3">A. Class Information</h6>
                <div className="row g-3">
                  {input("className", "Class Name", "text", true, 150)}
                  <div className="col-md-6">
                    <label className="form-label fw-semibold" htmlFor="class-gradeId">Grade{!allowUnclassified && <span className="text-danger"> *</span>}</label>
                    {referencesLocked ? <div id="class-gradeId" className="form-control d-flex align-items-center gap-2" role="textbox" aria-readonly="true" tabIndex={0} title={referenceLockHint} aria-describedby="class-reference-lock-hint" aria-label="Grade"><ModalIcon name="lock" /><span>{grades.data?.find(grade => String(grade.gradeId) === form.gradeId)?.gradeName || original?.gradeName || (form.gradeId ? 'Grade #' + form.gradeId : 'Unclassified')}{grades.data?.find(grade => String(grade.gradeId) === form.gradeId)?.status === 'inactive' ? ' (inactive - current reference)' : ''}</span></div> : <select id="class-gradeId" name="gradeId" className={`form-select${errors.gradeId ? " is-invalid" : ""}`}
                      value={form.gradeId} disabled={referencesLocked || grades.loading || !grades.data?.length} required={!allowUnclassified}
                      aria-invalid={!!errors.gradeId} aria-describedby={errors.gradeId ? "error-gradeId" : undefined}
                      onChange={event => change("gradeId", event.target.value)}>
                      <option value="" disabled={!allowUnclassified}>{allowUnclassified ? "Unclassified" : "Select Grade"}</option>
                      {form.gradeId && !grades.data?.some(grade => String(grade.gradeId) === form.gradeId)
                        && <option value={form.gradeId} disabled>Current grade #{form.gradeId} is not in the list</option>}
                      {grades.data?.filter(grade => grade.status === 'active' || original?.gradeId === grade.gradeId).map(grade => <option key={grade.gradeId} disabled={grade.status !== 'active' && original?.gradeId !== grade.gradeId} value={String(grade.gradeId)}>{grade.gradeName}{grade.status === 'inactive' ? ' (inactive — current reference)' : ''}</option>)}
                    </select>}
                    {errors.gradeId && <div id="error-gradeId" className="invalid-feedback">{errors.gradeId}</div>}
                    {grades.loading ? <div className="small text-muted" role="status">Loading grades...</div>
                      : grades.error ? <DataState size="compact" error message={grades.error} onRetry={onRetrySubjects} />
                        : grades.data?.length === 0 && <DataState size="compact" message="No grade list available. Please reload later." />}
                  </div>
                {subjects.loading ? <div className="text-muted small" role="status">Loading subjects...</div>
                  : subjects.error ? <DataState size="compact" error message={subjects.error} onRetry={onRetrySubjects} />
                    : subjects.data?.length === 0 && <DataState size="compact" message="No subjects available. Please add subjects before opening a class." />}
                  <div className="col-md-6">
                    <label className="form-label fw-semibold" htmlFor="class-subjectId">Subject <span className="text-danger">*</span></label>
                    {referencesLocked ? <div id="class-subjectId" className="form-control d-flex align-items-center gap-2" role="textbox" aria-readonly="true" tabIndex={0} title={referenceLockHint} aria-describedby="class-reference-lock-hint" aria-label="Subject"><ModalIcon name="lock" /><span>{subjects.data?.find(subject => String(subject.subjectId) === form.subjectId)?.subjectName || original?.subjectName || 'Subject #' + form.subjectId}{subjects.data?.find(subject => String(subject.subjectId) === form.subjectId)?.status === 'inactive' ? ' (inactive - current reference)' : ''}</span></div> : <select id="class-subjectId" name="subjectId" className={`form-select${errors.subjectId ? " is-invalid" : ""}`} value={form.subjectId}
                      disabled={referencesLocked || subjects.loading || !subjects.data?.length} onChange={event => change("subjectId", event.target.value)} required>
                      <option value="">Select Subject</option>
                      {form.subjectId && !subjects.data?.some(item => String(item.subjectId) === form.subjectId)
                        && <option value={form.subjectId} disabled>Current subject #{form.subjectId} is not in the list</option>}
                      {subjects.data?.filter(subject => subject.status === 'active' || original?.subjectId === subject.subjectId).map(subject => <option key={subject.subjectId} value={String(subject.subjectId)}>{subject.subjectName} ({subject.subjectCode}){subject.status === 'inactive' ? ' (inactive — current reference)' : ''}</option>)}
                    </select>}
                    {errors.subjectId && <div className="invalid-feedback">{errors.subjectId}</div>}
                  </div>

                </div>
                {referencesLocked && <span id="class-reference-lock-hint" className="visually-hidden">{referenceLockHint}</span>}
                <h6 className="fw-bold mt-4 mb-3">B. Tuition &amp; Room</h6>
                <div className="row g-3">
                  {input("tuitionFee", "Monthly Tuition", "text", true)}
                  {input("room", "Room (optional)", "text", false, 50)}
                </div>
                <h6 className="fw-bold mt-4 mb-3">C. Class Duration</h6>
                <div className="row g-3">
                  {input("startDate", "Start Date", "date", true)}
                  {input("endDate", "Expected End Date", "date")}
                </div>
              </fieldset>}
            </div>
            <div className="modal-footer bg-light">
              <button type="button" className="btn btn-outline-secondary" disabled={saving} onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving || loading || !form || subjects.loading || !subjects.data?.length || grades.loading || !grades.data?.length}>
                {saving ? "Saving..." : classId ? "Save Changes" : "Create Class"}
              </button>
            </div>
          </form>
        </ModalSurface>
      </div>
    </div>
  );
}
