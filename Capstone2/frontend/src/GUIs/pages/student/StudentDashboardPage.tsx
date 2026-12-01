import { DataState, dataError } from '../../components/Common/DataState';
import React, { useState, useEffect } from 'react';
import '../../../assets/css/student-academy.css';
import { StudentPageHeader } from '../../components/student/common/StudentPageHeader';
import { LearnerPageLoader } from '../../components/student/common/LearnerPageLoader';
import { DashboardWelcomeBanner } from '../../components/student/dashboard/DashboardWelcomeBanner';
import { DashboardStatsGrid } from '../../components/student/dashboard/DashboardStatsGrid';
import { DashboardClassesSection } from '../../components/student/dashboard/DashboardClassesSection';
import { learningDAL, DEFAULT_STUDENT_ID } from '../../../DAL/learningDAL';
import type { EnrolledClassItem } from '../../components/student/classes/classesData';

export function StudentDashboardPage() {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);

  const [studentName, setStudentName] = useState<string>('');
  const [avatarInitials, setAvatarInitials] = useState<string>('HS');
  const [avatarUrl, setAvatarUrl] = useState<string | null | undefined>(null);
  const [enrolledClassesCount, setEnrolledClassesCount] = useState<number>(0);
  const [pendingAssignmentsCount, setPendingAssignmentsCount] = useState<number>(0);
  const [attendanceRate, setAttendanceRate] = useState<number>(0);
  const [averageScore, setAverageScore] = useState<number | null>(null);
  const [classes, setClasses] = useState<EnrolledClassItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        setLoading(true);
      setLoadError(null);
        const dashboardData = await learningDAL.getStudentDashboard(DEFAULT_STUDENT_ID);

        if (isMounted && dashboardData) {
          setStudentName(dashboardData.fullName);
          setAvatarInitials(dashboardData.avatarInitials);
          setAvatarUrl(dashboardData.avatarUrl);
          setEnrolledClassesCount(dashboardData.enrolledClassesCount);
          setPendingAssignmentsCount(dashboardData.pendingAssignmentsCount);
          setAttendanceRate(dashboardData.attendanceRate);
          setAverageScore(dashboardData.averageScore);
          setClasses(dashboardData.classes);
        }
      } catch (err) {
        if (isMounted) setLoadError(dataError(err));
        console.warn('Lỗi khi tải dữ liệu Dashboard học sinh:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [retryVersion]);

  if (loadError) return <main className="main-content et-student-academy"><div className="content-container"><StudentPageHeader title="Dashboard" /><DataState context="dashboard" size="page" title={loadError === 'Unable to load this information. Please try again.' ? "Couldn't load your dashboard" : undefined} error message={loadError} onRetry={() => { setLoadError(null); setRetryVersion(v => v + 1); }} /></div></main>;

  if (loading) {
    return (
      <LearnerPageLoader
        title="Loading learning overview..."
        message="The system is synchronizing your classes and assignments."
      />
    );
  }

  return (
    <main className="main-content et-student-academy et-student-dashboard">
      <div className="content-container">
        {/* 1. Page Header */}
        <StudentPageHeader
          title="Dashboard"
        />

        {/* 2. Welcome Banner */}
        <DashboardWelcomeBanner
          studentName={studentName}
          avatarInitials={avatarInitials}
          avatarUrl={avatarUrl}
        />

        {/* 3. Stats Row */}
        <DashboardStatsGrid
          enrolledClassesCount={enrolledClassesCount}
          pendingAssignmentsCount={pendingAssignmentsCount}
          attendanceRate={attendanceRate}
          averageScore={averageScore}
        />

        {/* 4 & 5. Section Header & Classes Grid */}
        <DashboardClassesSection
          classes={classes}
          loading={loading}
        />
      </div>
    </main>
  );
}

export default StudentDashboardPage;
