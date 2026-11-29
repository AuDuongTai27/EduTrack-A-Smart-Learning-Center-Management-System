import ClassFormModal from './ClassFormModal';

/** Load edit-only catalogues when the existing class editor is opened. */
export default function ClassDetailEditor({ classId, onClose, onSaved }: { classId: number; onClose: () => void; onSaved: () => void }) {
  return <ClassFormModal classId={classId} onClose={onClose} onSaved={onSaved} />;
}
