import userDAL from "./userDAL";
import tuitionDAL from "./tuitionDAL";
import feedbackDAL from "./feedbackDAL";
import {
  countActiveStudents,
  countPendingIncomingRequests,
  getMyRequests,
  getTodaySessions,
  loadDashboardSection,
  summarizeTuition,
  type DashboardSection,
} from "../BLL/services/adminStaffDashboardService";
import type { MonitoringSessionDto, TeacherClassAssignmentDto } from "../api/teachingMonitoringApi";
import { getAuthHeaders } from "../api/authApi";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

async function getList<T>(endpoint: string): Promise<T[]> {
  const response = await fetch(`${API_BASE_URL}/${endpoint}`, { headers: { Accept: "application/json", ...getAuthHeaders() } });
  if (!response.ok) throw new Error(`Failed to load schedule (HTTP ${response.status}). Please try again.`);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Failed to load schedule. Please try again.");
  return data as T[];
}

async function getCurrentStaff(userId: number | null) {
  if (userId == null) {
    throw new Error("Unable to select admin staff account from system data.");
  }
  const user = await userDAL.getUserById(userId);
  if (!user || user.userId !== userId || user.status.trim().toLowerCase() !== "active"
    || !user.roles?.some((role) => role.trim().toLowerCase() === "admin_staff")) {
    throw new Error("Current account does not have active admin staff permissions.");
  }
  return user;
}

export interface DashboardSections {
  students: DashboardSection<number>;
  tuition: DashboardSection<ReturnType<typeof summarizeTuition>>;
  schedule: DashboardSection<ReturnType<typeof getTodaySessions>>;
  staff: DashboardSection<Awaited<ReturnType<typeof getCurrentStaff>>>;
  requests: DashboardSection<ReturnType<typeof getMyRequests>>;
  incomingPending: DashboardSection<number>;
}

export interface AdminStaffDashboardData extends DashboardSections {
  userId: number | null;
  today: string;
}

export const adminStaffDashboardDAL = {
  async getDashboard(userId: number | null, today: string, onUpdate?: (data: AdminStaffDashboardData) => void, previous?: AdminStaffDashboardData, only?: (keyof DashboardSections)[]): Promise<AdminStaffDashboardData> {
    const empty = () => ({ data: null, error: null });
    const data: AdminStaffDashboardData = {
      userId, today, students: empty(), tuition: empty(), schedule: empty(),
      staff: empty(), requests: empty(), incomingPending: empty(),
    };
    if (previous) Object.assign(data, previous);
    const selected = new Set<keyof DashboardSections>(previous ? only ?? (Object.keys(previous).filter(key => key in data && typeof previous[key as keyof DashboardSections] === 'object' && previous[key as keyof DashboardSections]?.error) as (keyof DashboardSections)[]) : ['students','tuition','schedule','staff','requests','incomingPending']);
    if (previous && (selected.has('requests') || selected.has('incomingPending'))) {
      if (previous.requests.error) selected.add('requests');
      if (previous.incomingPending.error) selected.add('incomingPending');
    }
    const sections: DashboardSections = data;
    // Publish each section as it resolves so a slow Payments request cannot hide student data.
    const update = <K extends keyof DashboardSections>(key: K) => (section: DashboardSections[K]) => {
      sections[key] = section;
      onUpdate?.({ ...data });
    };
    const needsRequests = selected.has('requests') || selected.has('incomingPending');
    const currentStaff = selected.has('staff') || needsRequests && !previous?.staff.data ? getCurrentStaff(userId) : Promise.resolve(previous!.staff.data!);
    // One authenticated response supplies both outgoing and incoming dashboard data.
    const allRequests = needsRequests ? currentStaff.then(async () => {
      const result = await feedbackDAL.getAllRequests();
      if (!Array.isArray(result.data)) throw new Error('Approval Requests API returned invalid data.');
      return result.data;
    }) : Promise.resolve([]);
    await Promise.all([
      selected.has("students") && loadDashboardSection(userDAL.getAllUsers().then((result) => countActiveStudents(result.data))).then(update("students")),
      selected.has("tuition") && loadDashboardSection(Promise.all([tuitionDAL.getAllInvoices(), tuitionDAL.getAllPayments()])
        .then(([invoices, payments]) => summarizeTuition(invoices.data, payments.data))).then(update("tuition")),
      selected.has("schedule") && loadDashboardSection(Promise.all([
        getList<MonitoringSessionDto>("classsessions"),
        getList<TeacherClassAssignmentDto>("teacherclasses"),
      ]).then(([sessions, assignments]) => getTodaySessions(sessions, assignments, today))).then(update("schedule")),
      selected.has("staff") && loadDashboardSection(currentStaff).then(update("staff")),
      selected.has("requests") && loadDashboardSection(allRequests.then(requests => getMyRequests(requests, userId!))).then(update("requests")),
      selected.has("incomingPending") && loadDashboardSection(allRequests.then(countPendingIncomingRequests)).then(update("incomingPending")),
    ]);
    return data;
  },
};
