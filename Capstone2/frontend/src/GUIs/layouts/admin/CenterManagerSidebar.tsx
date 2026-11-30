import { DataState } from '../../components/Common/DataState';
import { BrandIcon } from "../../components/Common/BrandIcon";
import CenterSchoolIcon from "../../components/admin/CenterManager/CenterSchoolIcon";
import { NavLink } from "react-router-dom";
import { useCenterSettings } from "../../../contexts/CenterSettingsContext";
import { useSidebarToggle } from "../../hooks/useSidebarToggle";

export default function CenterManagerSidebar() {
  const { centerName, loading: settingsLoading, error: settingsError , refresh: retryCenter} = useCenterSettings();
  const { collapsed, toggleSidebar } = useSidebarToggle();
  const displayCenterName = centerName || (settingsLoading ? "Loading..." : settingsError ? "Failed to load center name" : "Center name not configured");
  return (
    <aside className="sidebar" id="sidebar">
      <div className="sidebar-header">
        <NavLink className="brand" to="/center-manager">
          <span className="brand-mark">
            <BrandIcon />
          </span>
          <span className="brand-text">EduTrack</span>
        </NavLink>
        <button
          className="sidebar-collapse-btn"
          id="sidebarCollapseBtn"
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <i className={`bi ${collapsed ? "bi-layout-sidebar-inset" : "bi-list"}`} />
        </button>
      </div>
      <div className="center-box">
        {settingsError ? <DataState size="compact" collapsed={collapsed} error message={settingsError} title="Center information unavailable" onRetry={retryCenter} /> : <>
        <span className="center-avatar">
          <CenterSchoolIcon />
        </span>
        <div className="center-info">
          <span className="center-name" title={displayCenterName}>{displayCenterName}</span>
          <small>Learning Center</small>
        </div>
      </>}
      </div>
      <nav className="sidebar-nav">
        <div className="nav-section">
          <div className="nav-heading">MAIN</div>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/dashboard"
          >
            <i className="bi bi-grid-1x2-fill" />
            <span>Dashboard</span>
          </NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-heading">MANAGEMENT</div>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/user-accounts"
          >
            <i className="bi bi-person-gear" />
            <span>User Accounts</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/students"
          >
            <i className="bi bi-mortarboard" />
            <span>Students</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/subjects"
          >
            <i className="bi bi-journal-bookmark-fill" />
            <span>Subjects</span>
          </NavLink>
          <NavLink className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} to="/center-manager/grades">
            <i className="bi bi-layers" />
            <span>Grades</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/classes"
          >
            <i className="bi bi-collection-fill" />
            <span>Classes</span>
          </NavLink>
          <NavLink className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} to="/center-manager/schedule">
            <i className="bi bi-calendar-week" /><span>Schedule</span>
          </NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-heading">FINANCE</div>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/tuition"
          >
            <i className="bi bi-cash-stack" />
            <span>Tuition</span>
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/approval-requests"
          >
            <i className="bi bi-check2-square" />
            <span>Approval Requests</span>
          </NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-heading">COMMUNICATION</div>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/notifications"
          >
            <i className="bi bi-megaphone-fill" />
            <span>Notifications</span>
          </NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-heading">REPORTING</div>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/reports"
          >
            <i className="bi bi-bar-chart-fill" />
            <span>Reports</span>
          </NavLink>
        </div>
        <div className="nav-section pb-4">
          <div className="nav-heading">SYSTEM</div>
          <NavLink
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            to="/center-manager/settings"
          >
            <i className="bi bi-gear-fill" />
            <span>Settings</span>
          </NavLink>
        </div>
      </nav>
    </aside>
  );
}
