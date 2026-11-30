import React from 'react';
import type { SubmissionStatus } from './assignmentDetailData';
import type { StudentSubmissionDetailApiDto } from '../../../../api/learningApi';
import { AssignmentDropzone } from './components/AssignmentDropzone';
import { SubmittedFileCard } from './components/SubmittedFileCard';
import { OverdueAlertBox } from './components/OverdueAlertBox';

interface AssignmentSubmissionSectionProps {
  maxScore?: number;
  isClosed?: boolean;
  status: SubmissionStatus;
  submittedFileName: string;
  submittedMeta: string;
  dueDate: string;
  submission?: StudentSubmissionDetailApiDto | null;
  onSubmit: (file: File | null) => void | Promise<void>;
  onEdit: () => void;
  onDelete: () => void;
}

export function AssignmentSubmissionSection({
  maxScore,
  isClosed = false,
  status,
  submittedFileName,
  submittedMeta,
  dueDate,
  submission,
  onSubmit,
  onEdit,
  onDelete,
}: AssignmentSubmissionSectionProps) {
  return (
    <section>
      <h2 className="asg-section-heading">Submission & Grading Results</h2>

      {status === 'not-submitted' && !isClosed && <AssignmentDropzone onSubmit={onSubmit} />}

      {status === 'submitted' && (
        <SubmittedFileCard
          maxScore={maxScore}
          isClosed={isClosed}
          fileName={submittedFileName}
          meta={submittedMeta}
          submission={submission}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}

      {status === 'overdue' && !isClosed && <OverdueAlertBox dueDate={dueDate} />}

      {(status === 'closed' || (isClosed && status !== 'submitted')) && (
        <div id="viewClosed">
          <div className="overdue-alert-box">
            <i className="bi bi-lock-fill text-danger fs-5 flex-shrink-0 mt-1"></i>
            <div>
              <div className="overdue-title">Assignment is closed</div>
              <div className="overdue-desc">
                This assignment has been closed by the teacher and no longer accepts submissions.
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default AssignmentSubmissionSection;
