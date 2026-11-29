import { Link } from 'react-router-dom';

export interface DashboardClassesHeaderProps {
  title: string;
  totalCount: number;
  index: number;
  visibleCount?: number;
  onIndexChange: (nextIndex: number) => void;
  viewAllPath: string;
  titleClassName?: string;
}

/**
 * Shared dashboard section header for My Classes / Child's Current Classes:
 * keeps the count badge next to the title and shows prev/next controls when
 * more items exist than fit in one row.
 */
export function DashboardClassesHeader({
  title,
  totalCount,
  index,
  visibleCount = 4,
  onIndexChange,
  viewAllPath,
  titleClassName = 'section-title h5 fw-bold mb-0',
}: DashboardClassesHeaderProps) {
  const maxIndex = Math.max(0, totalCount - visibleCount);
  const safeIndex = Math.min(Math.max(0, index), maxIndex);

  return (
    <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
      <div className="section-title-wrap">
        <h2 className={titleClassName}>{title}</h2>
        <span className="section-count-badge">
          {totalCount} {totalCount === 1 ? 'class' : 'classes'}
        </span>
      </div>

      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        {totalCount > visibleCount && (
          <div className="d-inline-flex align-items-center gap-1" role="group" aria-label="Classes carousel controls">
            <button
              type="button"
              className="btn btn-sm btn-outline-primary rounded-circle d-inline-flex align-items-center justify-content-center"
              style={{ width: 32, height: 32, padding: 0 }}
              onClick={() => onIndexChange(Math.max(0, safeIndex - 1))}
              disabled={safeIndex <= 0}
              aria-label="Previous class"
              title="Previous class"
            >
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary rounded-circle d-inline-flex align-items-center justify-content-center"
              style={{ width: 32, height: 32, padding: 0 }}
              onClick={() => onIndexChange(Math.min(maxIndex, safeIndex + 1))}
              disabled={safeIndex >= maxIndex}
              aria-label="Next class"
              title="Next class"
            >
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </div>
        )}

        <Link to={viewAllPath} className="btn btn-sm btn-outline-primary rounded-pill px-3 text-nowrap">
          View All <i className="bi bi-chevron-right ms-1" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export default DashboardClassesHeader;
