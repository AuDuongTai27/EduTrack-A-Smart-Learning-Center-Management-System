import { StudentPageHeader } from '../../components/student/common/StudentPageHeader';
import { downloadFile } from '../../../api/downloadFile';
import { DataState, dataError } from '../../components/Common/DataState';
import ModalSurface from '../../components/Common/ModalSurface';
import ModalIcon from '../../components/Common/ModalIcon';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type {
  AssignmentDetailItem,
  SubmissionStatus,
} from '../../components/student/assignmentDetail/assignmentDetailData';
import { learningDAL, DEFAULT_STUDENT_ID } from '../../../DAL/learningDAL';
import type { StudentSubmissionDetailApiDto } from '../../../api/learningApi';
import { LearnerPageLoader } from '../../components/student/common/LearnerPageLoader';
import { AssignmentDetailHeader } from '../../components/student/assignmentDetail/AssignmentDetailHeader';
import { AssignmentMetaCards } from '../../components/student/assignmentDetail/AssignmentMetaCards';
import { AssignmentInstructions } from '../../components/student/assignmentDetail/AssignmentInstructions';
import { AssignmentAttachedFiles } from '../../components/student/assignmentDetail/AssignmentAttachedFiles';
import { AssignmentSubmissionSection } from '../../components/student/assignmentDetail/AssignmentSubmissionSection';

export function StudentAssignmentDetailPage() {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);

  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();

  const rawId = paramId || searchParams.get('id') || '';
  const asgId = Number(rawId);

  const [asg, setAsg] = useState<AssignmentDetailItem | null>(null);
  const [status, setStatus] = useState<SubmissionStatus>('not-submitted');
  const [submittedFileName, setSubmittedFileName] = useState('');
  const [submittedMeta, setSubmittedMeta] = useState('');
  const [submission, setSubmission] = useState<StudentSubmissionDetailApiDto | null>(null);
  const actionLock = React.useRef(false);
  const [busy, setBusy] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadAssignmentDetail() {
      setLoading(true);
      setLoadError(null);
      try {
        const vm = await learningDAL.getStudentAssignmentDetail(asgId, DEFAULT_STUDENT_ID);
        if (isMounted && vm) {
          setAsg(vm.asg);
          setStatus(vm.status);
          setSubmittedFileName(vm.submittedFileName);
          setSubmittedMeta(vm.submittedMeta);
          setSubmission(vm.submission || null);
        }
      } catch (err) {
        if (isMounted) setLoadError(dataError(err));
        console.warn('Lỗi khi tải chi tiết bài tập:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadAssignmentDetail();

    return () => {
      isMounted = false;
    };
  }, [retryVersion, asgId]);

  useEffect(() => {
    if (asg?.title) {
      document.title = `${asg.title} – EduTrack`;
    }
  }, [asg?.title]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleDownload = async (fileName: string, url?: string) => {
    try { await downloadFile(url || asg?.fileUrl, fileName); showToast('File downloaded.'); }
    catch { setActionError('Unable to download this file. It may be unavailable.'); }
  };

  const handleSubmit = async (file: File | null) => {
    if (actionLock.current) return;
    if (asg?.isClosed) {
      setActionError('This assignment is closed and no longer accepts submissions.');
      return;
    }
    if (!file || file.size === 0 || file.size > 25 * 1024 * 1024) {
      setActionError('Please select a valid file up to 25 MB.'); return;
    }
    actionLock.current = true; setBusy(true); setActionError(null);
    try {
      const uploaded = await learningDAL.uploadSubmissionFile(file, asgId);
      const saved = await learningDAL.submitHomework(asgId, file.name,
        (file.size / (1024 * 1024)).toFixed(2), DEFAULT_STUDENT_ID, uploaded.fileUrl);
      setSubmittedFileName(saved.fileName || file.name);
      setSubmittedMeta(saved.submittedAt ? 'Submitted at ' + saved.submittedAt : '');
      setSubmission(saved); setStatus('submitted');
      showToast('Assignment submitted successfully!');
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('closed') || msg.includes('đã bị đóng')) {
        setActionError('This assignment was just closed by your teacher and no longer accepts submissions.');
        setAsg((prev) => (prev ? { ...prev, isClosed: true } : prev));
        setStatus((prev) => (prev === 'submitted' ? 'submitted' : 'closed'));
      } else {
        setActionError(msg || 'Submission was not confirmed. Please retry or refresh to check its status.');
      }
    } finally { actionLock.current = false; setBusy(false); }
  };

  const handleEdit = () => {
    if (asg?.isClosed) {
      setActionError('This assignment is closed and submissions can no longer be edited.');
      return;
    }
    setStatus('not-submitted');
    showToast('Select a new file to update your submission');
  };

  const handleDelete = () => {
    if (asg?.isClosed) {
      setActionError('This assignment is closed and submissions can no longer be deleted.');
      return;
    }
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true); setActionError(null);
    try {
      const deleted = await learningDAL.deleteSubmission(asgId, DEFAULT_STUDENT_ID);
      if (!deleted) throw new Error('Deletion was not confirmed.');
      setShowDeleteModal(false);
      setSubmission(null); setSubmittedFileName(''); setSubmittedMeta('');
      setStatus('not-submitted'); showToast('Submission deleted successfully');
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('closed') || msg.includes('đã bị đóng')) {
        setActionError('This assignment was just closed by your teacher and your submission can no longer be deleted.');
        setAsg((prev) => (prev ? { ...prev, isClosed: true } : prev));
        setShowDeleteModal(false);
      } else {
        setActionError(msg || 'Deletion was not confirmed. Your submission has been kept. Please retry.');
      }
    }
    finally { actionLock.current = false; setBusy(false); }
  };

  if (loadError) return <main className="main-content"><div className="content-container"><StudentPageHeader title="Assignment Details" /><DataState context="assignments" size="page" error message={loadError} onRetry={() => { setLoadError(null); setRetryVersion(v => v + 1); }} /></div></main>;

  if (loading || !asg) {
    return (
      <LearnerPageLoader
        title="Loading assignment details..."
        message="The system is loading the prompt, instructions, and your submission status."
      />
    );
  }

  return (
    <main className="main-content">
      <div className="content-container assignment-detail-container">
        {/* Toast Feedback */}
        {toastMessage && (
          <div
            className="position-fixed end-0 p-3"
            style={{ zIndex: 1090, top: '76px' }}
          >
            <div className="toast show align-items-center text-bg-primary border-0 shadow" role="alert">
              <div className="d-flex">
                <div className="toast-body d-flex align-items-center gap-2">
                  <i className="bi bi-info-circle fs-6"></i>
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

        {/* 1, 2. Header & Back Link */}
        <AssignmentDetailHeader
          asg={asg}
          currentStatus={status}
        />

        {/* 4. Meta Cards Row */}
        <AssignmentMetaCards asg={asg} currentStatus={status} />

        {/* 5. Instructions Section */}
        <AssignmentInstructions description={asg.description} />

        {/* 6. Attached Files Section */}
        <AssignmentAttachedFiles
          onDownload={handleDownload}
          fileUrl={asg.fileUrl}
          fileName={asg.title}
        />

        {/* 7. Submission Section */}
        {actionError && <div className="alert alert-danger" role="alert">{actionError}</div>}
        <fieldset disabled={busy} className="border-0 p-0 m-0">
        <AssignmentSubmissionSection
          status={status}
          isClosed={asg.isClosed}
          submittedFileName={submittedFileName}
          submittedMeta={submittedMeta}
          dueDate={asg.dueDate}
          maxScore={asg.maxScore}
          submission={submission}
          onSubmit={handleSubmit}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
        </fieldset>

        {showDeleteModal && (
          <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <div className="modal-dialog modal-dialog-centered modal-sm">
              <ModalSurface className="modal-content">
                <div className="modal-header border-bottom-0 pb-0">
                  <h5 className="modal-title fw-bold text-danger">
                    <ModalIcon name="warning" /> Delete Submission
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowDeleteModal(false)}
                    disabled={busy}
                  />
                </div>
                <div className="modal-body p-4 text-center">
                  <i className="bi bi-trash3 text-danger fs-1 d-block mb-3" />
                  <p className="text-dark fw-medium mb-1">
                    Are you sure you want to delete this submission?
                  </p>
                  <p className="text-muted small mb-0">
                    Your uploaded file <strong>{submittedFileName}</strong> will be removed and you will need to upload again.
                  </p>
                </div>
                <div className="modal-footer border-top-0 pt-0 justify-content-center pb-4">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm px-4"
                    onClick={() => setShowDeleteModal(false)}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm px-4 d-inline-flex align-items-center gap-1"
                    onClick={handleDeleteConfirm}
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <span className="spinner-border spinner-border-sm" role="status" />
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <>
                        <i className="bi bi-trash" />
                        <span>Yes, Delete</span>
                      </>
                    )}
                  </button>
                </div>
              </ModalSurface>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default StudentAssignmentDetailPage;
