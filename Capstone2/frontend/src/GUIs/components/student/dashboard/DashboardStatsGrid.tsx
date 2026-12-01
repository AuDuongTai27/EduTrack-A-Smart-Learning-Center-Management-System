import React from 'react';
import { DASHBOARD_STATS, type DashboardStatItem } from './dashboardData';

export interface DashboardStatsGridProps {
  enrolledClassesCount?: number;
  pendingAssignmentsCount?: number;
  attendanceRate?: number;
  averageScore?: number | null;
}

export function DashboardStatsGrid({
  enrolledClassesCount,
  pendingAssignmentsCount,
  attendanceRate,
  averageScore,
}: DashboardStatsGridProps) {
  const stats: DashboardStatItem[] = DASHBOARD_STATS.map((stat) => {
    if (stat.id === 'classes' && typeof enrolledClassesCount === 'number') {
      return { ...stat, value: enrolledClassesCount };
    }
    if (stat.id === 'assignments' && typeof pendingAssignmentsCount === 'number') {
      return {
        ...stat,
        value: pendingAssignmentsCount,
        badge: pendingAssignmentsCount > 0 ? 'Pending' : 'All Caught Up',
      };
    }
    if (stat.id === 'attendance' && typeof attendanceRate === 'number') {
      return {
        ...stat,
        value: `${attendanceRate}%`,
      };
    }
    if (stat.id === 'averageScore') {
      return {
        ...stat,
        value: typeof averageScore === 'number' ? `${averageScore.toFixed(1)} / 10` : '—',
      };
    }
    return { ...stat, value: "—", badge: undefined };
  });

  return (
    <div className="stats-grid">
      {stats.map((stat) => (
        <div key={stat.id} className="stat-card">
          <div
            className="stat-icon-wrapper"
            style={{ backgroundColor: stat.id === 'classes' ? 'var(--et-mint)' : stat.bgColor, color: stat.id === 'classes' ? 'var(--et-primary)' : stat.color }}
          >
            <i className={`bi ${stat.icon}`}></i>
          </div>
          <div className="stat-info">
            <p className="stat-label">{stat.label}</p>
            <div className="stat-value-group">
              <span className="stat-number" style={{ color: stat.id === 'classes' ? 'var(--et-primary)' : stat.color }}>
                {stat.value}
              </span>
              {stat.badge && (
                <span className="stat-due-badge">{stat.badge}</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default DashboardStatsGrid;
