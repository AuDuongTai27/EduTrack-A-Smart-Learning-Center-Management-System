import React, { useEffect } from "react";
import { useLocation, useNavigate, useRoutes } from "react-router-dom";
import { StateRecoveryContext } from '../GUIs/components/Common/DataState';
import { authApi, getAuthUser } from '../api/authApi';
import { resolveDashboardPath } from './RoleRouteGuard';
import { resolveRouteTitle } from './routeTitles';
import type { RouteObject } from "react-router-dom";
import { landingRoutes } from "./landing.routes";
import { studentRoutes } from "./student.routes";
import { parentRoutes } from "./parent.routes";
import { centerManagerRoutes } from "./centerManager.routes";
import { adminStaffRoutes } from "./adminStaff.routes";
import { teacherRoutes } from "./teacher.routes";
import { teachingAssistantRoutes } from "./teachingAssistant.routes";
import { NotFoundPage } from "../GUIs/pages/shared/NotFoundPage";

export const routes: RouteObject[] = [
  landingRoutes,
  studentRoutes,
  parentRoutes,
  centerManagerRoutes,
  adminStaffRoutes,
  teacherRoutes,
  teachingAssistantRoutes,
  {
    path: "*",
    element: <NotFoundPage />,
  },
];

export const AppRoutes: React.FC = () => {
  const content = useRoutes(routes);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = resolveRouteTitle(pathname);
  }, [pathname]);
  return <StateRecoveryContext.Provider value={{
    signIn: { label: 'Sign In', onClick: () => { authApi.logout(); navigate('/'); } },
    dashboard: { label: 'Back to Dashboard', onClick: () => {
      const user = getAuthUser();
      navigate(user ? user.redirectPath || resolveDashboardPath(user.primaryRole) : '/');
    } },
  }}>{content}</StateRecoveryContext.Provider>;
};

export default AppRoutes;
