import type { ReactNode } from 'react';
interface TableToolbarProps {
  action?: ReactNode;
  totalItems: number;
  totalLabel: string;
  entriesPerPage?: number;
  onEntriesPerPageChange?: (value: number) => void;
}

export default function TableToolbar({
  totalItems,
  totalLabel,
  action,
}: TableToolbarProps) {
  return (
    <div className="user-table-toolbar d-flex align-items-center justify-content-end flex-wrap gap-3">
      {action}
      <span className="text-muted small">
        {totalLabel}: <strong className="text-dark">{totalItems}</strong>
      </span>
    </div>
  );
}
