import { matchPath } from 'react-router-dom';

const DEFAULT_TITLE = 'EduTrack - Smart Learning Center';

const ROUTE_TITLES: Array<{ pattern: string; title: string }> = [
  { pattern: '/', title: 'EduTrack Learning Center | Find Your Learning Path' },

  // Shared role pages
  { pattern: '/center-manager/dashboard', title: 'Dashboard - EduTrack' },
  { pattern: '/admin-staff/dashboard', title: 'Dashboard - EduTrack' },
  { pattern: '/teacher/dashboard', title: 'Dashboard - EduTrack' },
  { pattern: '/teaching-assistant/dashboard', title: 'Dashboard - EduTrack' },
  { pattern: '/student/dashboard', title: 'Dashboard - EduTrack' },
  { pattern: '/parent/dashboard', title: 'Dashboard - EduTrack' },

  // Classes & Class Details
  { pattern: '/center-manager/classes', title: 'Class Management - EduTrack' },
  { pattern: '/admin-staff/classes', title: 'Class Management - EduTrack' },
  { pattern: '/teacher/classes', title: 'My Classes - EduTrack' },
  { pattern: '/teaching-assistant/classes', title: 'My Classes - EduTrack' },
  { pattern: '/student/classes', title: 'My Classes - EduTrack' },
  { pattern: '/parent/classes', title: "Child's Classes - EduTrack" },

  { pattern: '/center-manager/classes/:id', title: 'Class Details - EduTrack' },
  { pattern: '/admin-staff/classes/:id', title: 'Class Details - EduTrack' },
  { pattern: '/teacher/classes/:id', title: 'Class Details - EduTrack' },
  { pattern: '/teaching-assistant/classes/:id', title: 'Class Details - EduTrack' },
  { pattern: '/student/classes/:id', title: 'Class Details - EduTrack' },
  { pattern: '/student/class-detail', title: 'Class Details - EduTrack' },
  { pattern: '/parent/classes/:id', title: 'Class Details - EduTrack' },
  { pattern: '/parent/class-detail', title: 'Class Details - EduTrack' },

  // Teacher & TA Class Sub-pages
  { pattern: '/teacher/classes/:id/attendance', title: 'Attendance - EduTrack' },
  { pattern: '/teaching-assistant/classes/:id/attendance', title: 'Attendance - EduTrack' },
  { pattern: '/teacher/classes/:id/assignment/new-assignment', title: 'New Assignment - EduTrack' },
  { pattern: '/teacher/classes/:classId/assignment/:assignmentId', title: 'Assignment Details - EduTrack' },
  { pattern: '/teaching-assistant/classes/:classId/assignment/:assignmentId', title: 'Assignment Details - EduTrack' },
  { pattern: '/teacher/classes/:classId/student/:studentId', title: 'Student Progress - EduTrack' },
  { pattern: '/teaching-assistant/classes/:classId/student/:studentId', title: 'Student Progress - EduTrack' },
  { pattern: '/teacher/learning-progress/class/:classId/student/:studentId', title: 'Student Progress - EduTrack' },
  { pattern: '/teacher/learning-progress/student/:studentId', title: 'Student Progress - EduTrack' },
  { pattern: '/teaching-assistant/learning-progress/class/:classId/student/:studentId', title: 'Student Progress - EduTrack' },
  { pattern: '/teaching-assistant/learning-progress/student/:studentId', title: 'Student Progress - EduTrack' },

  // Student Assignment Detail
  { pattern: '/student/assignments/:id', title: 'Assignment Details - EduTrack' },
  { pattern: '/student/assignment-detail', title: 'Assignment Details - EduTrack' },

  // Schedule
  { pattern: '/center-manager/schedule', title: 'Schedule Management - EduTrack' },
  { pattern: '/admin-staff/schedule', title: 'Schedule Management - EduTrack' },
  { pattern: '/teacher/schedule', title: 'Schedule - EduTrack' },
  { pattern: '/teaching-assistant/schedule', title: 'Schedule - EduTrack' },
  { pattern: '/student/schedule', title: 'Schedule - EduTrack' },
  { pattern: '/parent/schedule', title: "Child's Schedule - EduTrack" },

  // Tuition & Payments
  { pattern: '/center-manager/tuition', title: 'Tuition Management - EduTrack' },
  { pattern: '/admin-staff/tuition', title: 'Tuition Management - EduTrack' },
  { pattern: '/student/tuition', title: 'Tuition & Payments - EduTrack' },
  { pattern: '/parent/tuition', title: 'Tuition & Payments - EduTrack' },

  // Requests & Approvals
  { pattern: '/center-manager/approval-requests', title: 'Approval Requests - EduTrack' },
  { pattern: '/admin-staff/approval-requests', title: 'Approval Requests - EduTrack' },
  { pattern: '/teacher/request', title: 'Teaching Requests - EduTrack' },
  { pattern: '/teaching-assistant/request', title: 'Teaching Requests - EduTrack' },

  // Notifications
  { pattern: '/center-manager/notifications', title: 'Notifications - EduTrack' },
  { pattern: '/admin-staff/notifications', title: 'Notifications - EduTrack' },
  { pattern: '/teacher/notifications', title: 'Notifications - EduTrack' },
  { pattern: '/teaching-assistant/notifications', title: 'Notifications - EduTrack' },
  { pattern: '/student/notifications', title: 'Notifications - EduTrack' },
  { pattern: '/parent/notifications', title: 'Notifications - EduTrack' },

  // Feedback
  { pattern: '/admin-staff/feedback', title: 'Feedback & Support - EduTrack' },
  { pattern: '/student/feedback', title: 'Feedback & Support - EduTrack' },
  { pattern: '/parent/feedback', title: 'Feedback & Support - EduTrack' },

  // Profile
  { pattern: '/teacher/profile', title: 'Profile - EduTrack' },
  { pattern: '/teaching-assistant/profile', title: 'Profile - EduTrack' },
  { pattern: '/student/profile', title: 'Profile - EduTrack' },
  { pattern: '/parent/profile', title: 'Profile - EduTrack' },

  // Management-specific pages
  { pattern: '/center-manager/user-accounts', title: 'User Accounts - EduTrack' },
  { pattern: '/center-manager/students', title: 'Students - EduTrack' },
  { pattern: '/admin-staff/students', title: 'Students - EduTrack' },
  { pattern: '/center-manager/subjects', title: 'Subjects - EduTrack' },
  { pattern: '/center-manager/grades', title: 'Grades - EduTrack' },
  { pattern: '/center-manager/reports', title: 'Reports - EduTrack' },
  { pattern: '/admin-staff/reports', title: 'Reports - EduTrack' },
  { pattern: '/center-manager/settings', title: 'Center Settings - EduTrack' },
  { pattern: '/admin-staff/teaching-monitoring', title: 'Teaching Monitoring - EduTrack' },
];

export function resolveRouteTitle(pathname: string): string {
  for (const entry of ROUTE_TITLES) {
    if (matchPath({ path: entry.pattern, end: true }, pathname)) {
      return entry.title;
    }
  }
  return pathname.startsWith('/') ? 'Page Not Found - EduTrack' : DEFAULT_TITLE;
}
