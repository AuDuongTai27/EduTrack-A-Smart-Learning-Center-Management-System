import React, { useEffect, useState } from 'react';
import { DashboardClassesHeader } from './DashboardClassesHeader';
import './dashboard-classes-carousel.css';

function getVisibleColumns(): number {
  if (typeof window === 'undefined') return 4;
  if (window.innerWidth < 576) return 1;
  if (window.innerWidth < 900) return 2;
  if (window.innerWidth < 1200) return 3;
  return 4;
}

export interface DashboardClassesCarouselProps<T> {
  title: string;
  items: T[];
  viewAllPath: string;
  renderItem: (item: T) => React.ReactNode;
  getKey: (item: T) => React.Key;
  className?: string;
}

export function DashboardClassesCarousel<T>({
  title,
  items,
  viewAllPath,
  renderItem,
  getKey,
  className = '',
}: DashboardClassesCarouselProps<T>) {
  const [index, setIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState<number>(getVisibleColumns);

  useEffect(() => {
    const onResize = () => setVisibleCount(getVisibleColumns());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const maxIndex = Math.max(0, items.length - visibleCount);
  const safeIndex = Math.min(index, maxIndex);

  return (
    <div className={className}>
      <DashboardClassesHeader
        title={title}
        totalCount={items.length}
        index={safeIndex}
        visibleCount={visibleCount}
        onIndexChange={setIndex}
        viewAllPath={viewAllPath}
      />

      <div className="et-classes-carousel-viewport">
        <div
          className="et-classes-carousel-track"
          style={{ '--carousel-index': safeIndex } as React.CSSProperties}
        >
          {items.map((item) => (
            <div key={getKey(item)} className="et-classes-carousel-item">
              {renderItem(item)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default DashboardClassesCarousel;
