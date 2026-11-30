import type {ReactNode} from 'react';
import type {ScheduleFilters} from '../../../../../BLL/models/ScheduleSession';

export interface ScheduleListToolbarProps {
  filters: ScheduleFilters;
  statuses?: string[];
  classOptions?: [string, string][];
  classesAvailable?: boolean;
  classesLoading?: boolean;
  onFilter: (key: keyof ScheduleFilters, value: string) => void;
  onClear?: () => void;
  children?: ReactNode;
  expanded?: boolean;
}

// Global Schedule Toolbar: Only keeps Class filter for all roles
export default function ScheduleListToolbar({
  filters,
  classOptions = [],
  classesAvailable = true,
  classesLoading = false,
  onFilter,
  children,
  expanded,
}: ScheduleListToolbarProps) {
  return (
    <div
      id="et-schedule-filters"
      className={
        'table-toolbar p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2 et-schedule-filters' +
        (expanded ? ' et-filters-expanded' : '')
      }
    >
      <div className="d-flex align-items-center flex-wrap gap-2">
        <label className="d-flex align-items-center gap-2 mb-0">
          <i className="bi bi-funnel-fill text-primary" />
          <span className="small fw-semibold text-secondary">Filter by Class:</span>
          <select
            aria-label="Filter by Class"
            className="form-select form-select-sm"
            style={{ minWidth: 220, width: 'auto' }}
            disabled={!classesAvailable}
            value={filters.classId || ''}
            onChange={(e) => onFilter('classId', e.target.value)}
          >
            <option value="">{classesAvailable ? `All Classes (${classOptions.length})` : classesLoading ? "Loading classes..." : "Class information unavailable"}</option>
            {classOptions.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {children}
    </div>
  );
}
