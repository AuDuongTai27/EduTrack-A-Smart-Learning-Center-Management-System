import { useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuthToken, getAuthUser, subscribeAuth } from '../../../api/authApi';
import { resolveDashboardPath } from '../../../routes/RoleRouteGuard';
import { DataState } from '../../components/Common/DataState';

export function NotFoundPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useSyncExternalStore(subscribeAuth, getAuthUser);
  const authenticated = user && getAuthToken();
  const inShell = authenticated && /^\/(center-manager|admin-staff|teacher|teaching-assistant|student|parent)\//.test(pathname);
  const target = authenticated ? user.redirectPath || resolveDashboardPath(user.primaryRole) : '/';
  const state = <DataState variant="not-found" size="page" action={{ label: authenticated ? 'Go to Dashboard' : 'Go Home', onClick: () => navigate(target, { replace: true }) }} />;
  return inShell ? state : <main className="et-state-public">{state}</main>;
}
export default NotFoundPage;
