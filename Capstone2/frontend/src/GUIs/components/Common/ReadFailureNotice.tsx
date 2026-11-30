import { DataState } from './DataState';
import { groupReadFailures, type ReadFailure } from './dataStateModel';

const resourceTitles: Record<string, string> = {
  users: 'User information unavailable', classes: 'Class information unavailable',
  invoices: 'Invoice information unavailable', payments: 'Payment information unavailable',
  collection: 'Collection information unavailable', subjects: 'Subject information unavailable',
  grades: 'Grade information unavailable', staff: 'Account information unavailable',
  requests: 'Approval request information unavailable', incomingPending: 'Feedback and request information unavailable',
  approvals: 'Approval request information unavailable', notifications: 'Notifications unavailable', parents: 'Parent information unavailable',
  teachers: 'Assigned teacher information unavailable', assistants: 'Assigned teaching assistant information unavailable',
};

/** Caller chooses the functional group; unrelated semantic failures remain separate. */
export function ReadFailureNotice({ failures, title, description, onRetry, retrying = false, size = 'compact' }: {
  failures: ReadFailure[]; title: string; description?: string;
  onRetry?: (resources: string[]) => void | Promise<unknown>; retrying?: boolean; size?: 'compact' | 'section';
}) {
  const groups = groupReadFailures(failures);
  if (!groups.length) return null;
  return <div className="et-read-failures" data-failed-resources={failures.filter(item => item.error).map(item => item.key).join(' ')}>
    {groups.map(group => <DataState key={group.key} size={size} variant={group.variant}
      title={group.variant === 'error' ? group.key.includes(':') ? resourceTitles[group.resources[0]] ?? title : title : undefined}
      description={group.variant === 'error' ? description : undefined}
      onRetry={onRetry ? () => onRetry(group.resources) : undefined} retrying={retrying} />)}
  </div>;
}
