import React from 'react';
import { Link } from 'react-router-dom';
import type { AssignmentDetailItem, SubmissionStatus } from './assignmentDetailData';

interface AssignmentDetailHeaderProps {
  asg: AssignmentDetailItem;
  currentStatus: SubmissionStatus;
}

export function AssignmentDetailHeader({
  asg,
  currentStatus,
}: AssignmentDetailHeaderProps) {
  return (
    <>
      {/* 1. Back Link */}
      <Link to={`/student/classes/${asg.classId || 1}`} className="btn-back-page" id="btnBackToClass">
        <i className="bi bi-arrow-left"></i>
        <span>Back to Class</span>
      </Link>

      {/* 2. Assignment Header */}
      <div className="asg-detail-header">
        <div className="asg-detail-title-row">
          <h1 className="asg-detail-title" id="asgTitle">
            {asg.title}
          </h1>
          {currentStatus === 'not-submitted' && (
            <span className="asg-status-badge asg-status-chuanop" id="asgStatusBadge">
              <i className="bi bi-clock"></i>
              <span>Not Submitted</span>
            </span>
          )}
          {currentStatus === 'submitted' && (
            <span className="asg-status-badge asg-status-danop" id="asgStatusBadge">
              <i className="bi bi-check-circle"></i>
              <span>Submitted</span>
            </span>
          )}
          {currentStatus === 'overdue' && (
            <span className="asg-status-badge asg-status-quahan" id="asgStatusBadge">
              <i className="bi bi-exclamation-circle"></i>
              <span>Overdue</span>
            </span>
          )}
          {(currentStatus === 'closed' || asg.isClosed) && (
            <span className="asg-status-badge asg-status-quahan" id="asgClosedBadge">
              <i className="bi bi-lock-fill"></i>
              <span>Closed</span>
            </span>
          )}
        </div>
        <p className="asg-detail-class-info" id="asgClassInfo">
          {asg.class}
        </p>
      </div>
    </>
  );
};

export default AssignmentDetailHeader;
