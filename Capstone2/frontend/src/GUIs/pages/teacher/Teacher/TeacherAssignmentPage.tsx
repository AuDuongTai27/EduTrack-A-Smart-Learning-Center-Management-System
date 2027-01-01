import { DataState, dataError } from '../../../components/Common/DataState';
import { useEffect, useState } from "react";
import PageHeader from "../../../components/Common/PageHeader";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  StudentSubmissionsTable,
  AssignmentOverviewCard,
} from "../../../components/teacher/Teacher/assignment";
import teachingDAL, { type TeachingAiStatusDto, type TeachingClassItemDto } from "../../../../DAL/teachingDAL";
import type { TeachingAssignmentItemDto, TeachingSubmissionItemDto } from "../../../../BLL/models/teaching/TeachingAssignmentDto";

export default function TeacherAssignmentPage() {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);

  const navigate = useNavigate();
  const { id, classId, assignmentId } = useParams<{ id?: string; classId?: string; assignmentId?: string }>();
  const numAssignmentId = Number(assignmentId || (classId ? id : undefined) || "0");
  const numClassId = Number(classId || (assignmentId ? id : undefined) || "0");
  const targetClassId = String(numClassId);
  const targetAssignmentId = String(numAssignmentId);

  const [assignment, setAssignment] = useState<TeachingAssignmentItemDto | any | null>(null);
  const [classInfo, setClassInfo] = useState<TeachingClassItemDto | null>(null);
  const [submissions, setSubmissions] = useState<TeachingSubmissionItemDto[] | any[]>([]);
  const [aiStatus, setAiStatus] = useState<TeachingAiStatusDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function fetchAssignmentData() {
      try {
        setLoading(true);
      setLoadError(null);
        // 1. Fetch real assignment detail by ID
        const asg = await teachingDAL.getAssignmentById(numAssignmentId);

        // 2. Fetch class detail scoped to teacher
        const cls = await teachingDAL.getClassById(numClassId);
        if (!cls || asg?.classId !== numClassId) throw new Error("Assignment context not found");

        // 3. Fetch real submissions for this assignment
        const subs = await teachingDAL.getAssignmentSubmissions(numAssignmentId);

        // 4. Check center AI grading availability when user is main Teacher
        let status: TeachingAiStatusDto | null = null;
        if (cls.myRoleInClass === "teacher") {
          try {
            status = await teachingDAL.getAiGradingStatus();
          } catch {
            status = null;
          }
        }

        if (isMounted) {
          setAssignment(asg);
          setClassInfo(cls);
          setSubmissions(subs);
          setAiStatus(status);
        }
      } catch (err) {
        if (isMounted) setLoadError(dataError(err));
        console.error("Failed to load assignment page data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchAssignmentData();

    return () => {
      isMounted = false;
    };
  }, [retryVersion, numAssignmentId, numClassId]);

  const className = classInfo?.className || `Class #${targetClassId}`;
  const assignmentTitle = assignment?.title || `Assignment #${targetAssignmentId}`;

  const handleSubmissionGraded = (updated: TeachingSubmissionItemDto) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.submissionId === updated.submissionId ? updated : s))
    );
    // Also increment or update graded count
    if (assignment) {
      setAssignment((prev: any) => ({
        ...prev,
        gradedCount: (prev?.gradedCount ?? 0) + 1,
      }));
    }
  };

  if (loadError) return <><PageHeader title="Assignment Details" breadcrumbItems={[{ label: 'Dashboard', path: '/teacher/dashboard' }, { label: 'My Classes', path: '/teacher/classes' }, { label: "Assignment Details" }]} /><DataState context="assignments" size="page" error message={loadError} onRetry={() => { setLoadError(null); setRetryVersion(v => v + 1); }} /></>;

  return (
    <>
      {/* Breadcrumb & Page Title */}
      <PageHeader
        title={assignmentTitle}
        breadcrumbItems={[
          { label: "Dashboard", path: "/teacher/dashboard" },
          { label: "My Classes", path: "/teacher/classes" },
          { label: className, path: `/teacher/classes/${targetClassId}` },
          { label: assignmentTitle },
        ]}
        action={
          <div className="d-flex align-items-center gap-2">
            <Link
              to={`/teacher/classes/${targetClassId}`}
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
            >
              <i className="bi bi-arrow-left" /> Back to Class Details
            </Link>
          </div>
        }
      />

      {loading ? (
        <div className="card class-list-card border-0 mb-4 p-5 text-center">
          <div className="spinner-border text-primary mx-auto mb-2" role="status" />
          <p className="text-muted mb-0">Loading assignment details & submissions...</p>
        </div>
      ) : (
        <>
          {/* Assignment Overview Header Card */}
          <AssignmentOverviewCard
            assignment={assignment}
            className={className}
            readOnly={classInfo?.myRoleInClass !== "teacher"}
            onAssignmentUpdated={(updated) => setAssignment(updated)}
            onAssignmentDeleted={() => navigate(`/teacher/classes/${targetClassId}`)}
          />

          {/* Student List Section */}
          <StudentSubmissionsTable
            assignmentId={numAssignmentId}
            submissions={submissions}
            hasRubric={Boolean(assignment?.answerKeyFileUrl)}
            rubricFileName={
              assignment?.answerKeyFileUrl
                ? assignment.answerKeyFileUrl.split("/").pop()
                : undefined
            }
            readOnly={classInfo?.myRoleInClass !== "teacher"}
            aiStatus={aiStatus}
            onSubmissionGraded={handleSubmissionGraded}
            onAiEvaluated={(subId, aiScore, aiFeedback) => {
              setSubmissions((prev) =>
                prev.map((s) =>
                  s.submissionId === subId ? { ...s, aiScore, aiFeedback } : s
                )
              );
            }}
          />
        </>
      )}
    </>
  );
}
