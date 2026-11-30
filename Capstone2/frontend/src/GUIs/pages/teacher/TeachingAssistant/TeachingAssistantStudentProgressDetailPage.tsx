import { DataState, dataError } from '../../../components/Common/DataState';
import { getAuthUser } from '../../../../api/authApi';
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import PageHeader from "../../../components/Common/PageHeader";
import {
  StudentProgressHeroCard,
  StudentAssignmentsSection,
  StudentEvaluationSection,
  CreateEvaluationModal,
} from "../../../components/teacher/TeachingAssistant/learningProgress";
import teachingDAL from "../../../../DAL/teachingDAL";
import type {
  TeachingStudentProgressDetailDto,
  CreateTeachingEvaluationPayload,
} from "../../../../BLL/models/teaching";

export default function TeachingAssistantStudentProgressDetailPage() {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);

  const { id: legacyClassId, classId: paramClassId, studentId: paramStudentId } = useParams<{
    id?: string;
    classId?: string;
    studentId?: string;
  }>();

  const classId = Number(paramClassId || legacyClassId || "0");
  const studentId = Number(paramStudentId || "0");

  const [detail, setDetail] = useState<TeachingStudentProgressDetailDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showModal, setShowModal] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        setLoading(true);
      setLoadError(null);
        const res = await teachingDAL.getStudentProgressDetail(classId, studentId);
        if (isMounted && res.data) {
          setDetail(res.data);
        }
      } catch (err) {
        if (isMounted) setLoadError(dataError(err));
        console.warn("Lỗi tải chi tiết tiến độ học sinh:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [retryVersion, classId, studentId]);

  const handleCreateEvaluation = async (payload: CreateTeachingEvaluationPayload) => {
    try {
      const res = await teachingDAL.createStudentEvaluation(classId, studentId, {
        ...payload,
        evaluatorName: getAuthUser()?.fullName,
        evaluatorRole: "Teaching Assistant",
      });

      if (res.data && detail) {
        setDetail({
          ...detail,
          evaluations: [res.data, ...detail.evaluations],
        });
      }

      setToastMessage("Individual evaluation saved successfully to the system!");
    } catch (err) {
      console.warn("Lỗi khi lưu đánh giá:", err);
      throw err;
    }
    setTimeout(() => setToastMessage(null), 3500);
  };

  if (loadError) return <><PageHeader title="Progress Details" breadcrumbItems={[{ label: 'Dashboard', path: '/teaching-assistant/dashboard' }, { label: 'My Classes', path: '/teaching-assistant/classes' }, { label: "Progress Details" }]} /><DataState size="page" error message={loadError} onRetry={() => { setLoadError(null); setRetryVersion(v => v + 1); }} /></>;

  if (loading) {
    return (
      <div className="p-5 text-center">
        <div className="spinner-border text-primary mx-auto mb-2" role="status" />
        <p className="text-muted mb-0">Loading all assignment and evaluation data for the student...</p>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="p-5 text-center">
        <i className="bi bi-exclamation-triangle fs-1 text-warning d-block mb-2" />
        <h5>Student information not found</h5>
        <Link to={`/teaching-assistant/classes/${classId}`} className="btn btn-outline-primary btn-sm mt-2">
          Back to Class
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Toast Notification */}
      {toastMessage &&
        createPortal(
          <div
            style={{ position: "fixed", zIndex: 2000, top: "72px", right: "24px", left: "auto", width: "auto" }}
          >
            <div className="toast show align-items-center text-bg-success border-0 shadow" role="alert">
              <div className="d-flex">
                <div className="toast-body d-flex align-items-center gap-2">
                  <i className="bi bi-check-circle-fill fs-6" />
                  <span>{toastMessage}</span>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white me-2 m-auto"
                  onClick={() => setToastMessage(null)}
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Page Header */}
      <PageHeader
        title={`Progress Details - ${detail.fullName}`}
        breadcrumbItems={[
          { label: "Dashboard", path: "/teaching-assistant/dashboard" },
          { label: "My Classes", path: "/teaching-assistant/classes" },
          { label: detail.className, path: `/teaching-assistant/classes/${classId}` },
          { label: detail.fullName },
        ]}
        action={
          <div className="d-flex align-items-center gap-2">
            <Link
              to={`/teaching-assistant/classes/${classId}`}
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
            >
              <i className="bi bi-arrow-left" /> Back to Class
            </Link>
          </div>
        }
      />

      {/* 1. Student Summary Hero Card */}
      <StudentProgressHeroCard student={detail} />

      {/* 2. Section: Tất cả bài tập trong môn học */}
      <StudentAssignmentsSection assignments={detail.assignments} />

      {/* 3. Section: Đánh giá cá nhân của Trợ giảng & GV */}
      <StudentEvaluationSection
        evaluations={detail.evaluations}
        onOpenEvaluationModal={() => setShowModal(true)}
      />

      {/* Modal tạo đánh giá cá nhân */}
      <CreateEvaluationModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        studentId={detail.studentId}
        studentName={detail.fullName}
        studentCode={detail.studentCode}
        classId={classId}
        className={detail.className}
        evaluatorName={getAuthUser()?.fullName || "Current user"}
        evaluatorRole="Teaching Assistant"
        onSubmit={handleCreateEvaluation}
      />
    </>
  );
}
