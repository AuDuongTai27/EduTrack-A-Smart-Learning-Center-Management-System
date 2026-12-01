export interface DashboardStatItem {
  id: string;
  label: string;
  value: number | string;
  badge?: string;
  icon: string;
  bgColor: string;
  color: string;
}

export const DASHBOARD_STATS: DashboardStatItem[] = [
  {
    id: 'classes',
    label: 'Total Active Classes',
    value: '—',
    icon: 'bi-journal-bookmark-fill',
    bgColor: '#EFF6FF',
    color: '#2563EB',
  },
  {
    id: 'assignments',
    label: 'Pending Assignments',
    value: '—',
    icon: 'bi-clipboard-check-fill',
    bgColor: '#FFFBEB',
    color: '#D97706',
  },
  {
    id: 'attendance',
    label: 'Attendance Rate',
    value: '—',
    icon: 'bi-calendar2-check-fill',
    bgColor: '#ECFDF5',
    color: '#059669',
  },
  {
    id: 'averageScore',
    label: 'Average Score',
    value: '—',
    icon: 'bi-award-fill',
    bgColor: '#F5F3FF',
    color: '#7C3AED',
  },
];
