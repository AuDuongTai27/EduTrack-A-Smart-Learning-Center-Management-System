import React from 'react';
import type { EnrolledClassItem } from '../classes/classesData';
import { MOCK_ENROLLED_CLASSES } from '../classes/classesData';
import { ClassItem } from '../common/ClassItem';
import { DashboardClassesCarousel } from './DashboardClassesCarousel';
import { DashboardClassesHeader } from './DashboardClassesHeader';

export interface DashboardClassesSectionProps {
  classes?: EnrolledClassItem[];
  loading?: boolean;
}

export function DashboardClassesSection({
  classes = MOCK_ENROLLED_CLASSES,
  loading = false,
}: DashboardClassesSectionProps) {
  if (loading) {
    return (
      <>
        <DashboardClassesHeader
          title="My Classes"
          totalCount={classes.length}
          index={0}
          onIndexChange={() => {}}
          viewAllPath="/student/classes"
        />
        <div className="text-center my-4 py-3 text-muted">
          <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
          <span>Loading classes list...</span>
        </div>
      </>
    );
  }

  if (classes.length === 0) {
    return (
      <>
        <DashboardClassesHeader
          title="My Classes"
          totalCount={0}
          index={0}
          onIndexChange={() => {}}
          viewAllPath="/student/classes"
        />
        <div className="text-center py-4 text-muted bg-light rounded">
          <i className="bi bi-inbox fs-3 d-block mb-2" />
          No classes available.
        </div>
      </>
    );
  }

  return (
    <DashboardClassesCarousel
      title="My Classes"
      items={classes}
      viewAllPath="/student/classes"
      getKey={(cls) => cls.classId}
      renderItem={(cls) => <ClassItem classItem={cls} />}
    />
  );
}

export default DashboardClassesSection;
