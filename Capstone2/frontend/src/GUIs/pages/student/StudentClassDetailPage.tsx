import { StudentPageHeader } from '../../components/student/common/StudentPageHeader';
import { downloadFile } from '../../../api/downloadFile';
import { DataState, dataError } from '../../components/Common/DataState';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type {
  ClassDetailItem,
  MaterialItem,
  AssignmentItem,
} from '../../components/student/classDetail/classDetailData';
import { learningDAL, DEFAULT_STUDENT_ID } from '../../../DAL/learningDAL';
import { LearnerPageLoader } from '../../components/student/common/LearnerPageLoader';
import { ClassHeroBanner } from '../../components/student/classDetail/ClassHeroBanner';
import { ClassInfoCard } from '../../components/student/classDetail/ClassInfoCard';
import { ClassEvaluationsSection } from '../../components/student/classDetail/ClassEvaluationsSection';
import { ClassCourseworkSection } from '../../components/student/classDetail/ClassCourseworkSection';
import type { ProgressFeedback } from '../../components/student/progress/progressData';

export function StudentClassDetailPage() {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);

  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const rawId = paramId || searchParams.get('id') || '';
  const classId = Number(rawId);

  const [cls, setCls] = useState<ClassDetailItem | null>(null);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [feedbacksError, setFeedbacksError] = useState<string | undefined>();
  const [feedbacks, setFeedbacks] = useState<ProgressFeedback[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function loadClassDetail() {
      setLoading(true);
      setLoadError(null);
      try {
        const detailData = await learningDAL.getStudentClassDetail(
          classId,
          DEFAULT_STUDENT_ID
        );
        if (isMounted && detailData) {
          setCls(detailData.cls);
          setMaterials(detailData.materials);
          setAssignments(detailData.assignments);
          setFeedbacks(detailData.feedbacks || []);
          setFeedbacksError(detailData.feedbacksError);
        }
      } catch (err) {
        if (isMounted) setLoadError(dataError(err));
        console.warn('Lỗi khi tải chi tiết lớp học:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadClassDetail();

    return () => {
      isMounted = false;
    };
  }, [retryVersion, classId]);

  useEffect(() => {
    if (cls?.name) {
      document.title = `${cls.name} – EduTrack`;
    }
  }, [cls?.name]);

  const handleDownload = async (fileName: string, fileUrl?: string) => {
    try { await downloadFile(fileUrl, fileName); setToastMessage('File downloaded.'); }
    catch { setToastMessage('Unable to download this file. It may be unavailable.'); }
    setTimeout(() => setToastMessage(null), 3500);
  };

  if (loadError) return <main className="main-content"><div className="content-container"><StudentPageHeader title="Class Details" /><DataState context="classes" size="page" error message={loadError} onRetry={() => { setLoadError(null); setRetryVersion(v => v + 1); }} /></div></main>;

  if (loading || !cls) {
    return (
      <LearnerPageLoader
        title="Loading class details..."
        message="The system is loading class information, lecture materials, and assignment list."
      />
    );
  }

  return (
    <main className="main-content">
      <div className={`content-container class-detail-container ${cls.subjectClass}`}>
        {/* Toast Notification */}
        {toastMessage && (
          <div
            className="position-fixed top-0 start-50 translate-middle-x p-3"
            style={{ zIndex: 1090, marginTop: '16px' }}
          >
            <div className="toast show align-items-center text-bg-primary border-0 shadow" role="alert">
              <div className="d-flex">
                <div className="toast-body d-flex align-items-center gap-2">
                  <i className="bi bi-download fs-6"></i>
                  <span>{toastMessage}</span>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white me-2 m-auto"
                  onClick={() => setToastMessage(null)}
                ></button>
              </div>
            </div>
          </div>
        )}

        {/* 1. Hero Banner */}
        <ClassHeroBanner
          cls={cls}
          materialsCount={materials.length}
          assignmentsCount={assignments.length}
        />

        {/* 2. Class Info Card */}
        <ClassInfoCard cls={cls} />

        {/* 3. Teacher Evaluations & Feedback Section */}
        {feedbacksError ? <section className="card class-list-card border-0 mb-4"><div className="class-list-header py-3 px-4"><h4 className="class-list-title mb-0">Teacher Evaluations & Feedback</h4></div><DataState context="feedback" size="section" error message={feedbacksError} onRetry={() => setRetryVersion(v => v + 1)} /></section> : <ClassEvaluationsSection feedbacks={feedbacks} classNameTitle={cls.name} />}

        {/* 4. Unified Coursework & Materials Section (Sorted newest first with filter) */}
        <ClassCourseworkSection
          materials={materials}
          assignments={assignments}
          onDownload={handleDownload}
          classId={classId}
        />
      </div>
    </main>
  );
}

export default StudentClassDetailPage;
