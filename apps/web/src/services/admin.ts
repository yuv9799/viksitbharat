import { request, type UserRole } from "@/lib/api";

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  phone_number: string | null;
  role: UserRole;
  village_id: string | null;
  household_id: string | null;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface AdminVillage {
  id: string;
  name: string;
  type: string;
  state: string | null;
  district: string | null;
  block: string | null;
  panchayat: string | null;
  pincode: string | null;
  total_population: number;
  is_active: boolean;
  location: string | null;
}

export interface CreateAdminUser {
  email: string;
  full_name: string;
  password: string;
  role: UserRole;
  phone_number?: string;
  village_id?: string;
  household_id?: string;
}

export interface AdminUserUpdate {
  email?: string;
  full_name?: string;
  phone_number?: string | null;
  role?: UserRole;
  is_active?: boolean;
  village_id?: string | null;
  household_id?: string | null;
}

export interface CreateAdminVillage {
  name: string;
  type: string;
  state?: string;
  district?: string;
  block?: string;
  panchayat?: string;
  pincode?: string;
  total_population?: number;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export interface AdminModuleCounts {
  health_screenings: number;
  pending_health_follow_ups: number;
  maternal_visits: number;
  vaccination_records: number;
  water_devices: number;
  water_readings: number;
  courses: number;
  students: number;
  assessments: number;
  safety_incidents: number;
  active_safety_incidents: number;
  active_disaster_alerts: number;
  shelters: number;
}

export interface AdminRegistration {
  id: string;
  role: UserRole;
  created_at: string;
  is_active: boolean;
  is_verified: boolean;
}

export interface AdminOverview {
  scope_village_id: string | null;
  registered_users: number;
  active_users: number;
  inactive_users: number;
  verified_users: number;
  unverified_users: number;
  villages: number;
  households: number;
  modules: AdminModuleCounts;
  recent_registrations: AdminRegistration[];
}

export interface AdminAuditRecord {
  id: string;
  actor_user_id: string | null;
  village_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  result: "success" | "failure";
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminAuditPage {
  items: AdminAuditRecord[];
  total: number;
  skip: number;
  limit: number;
}

export const adminService = {
  getOverview(): Promise<AdminOverview> {
    return request("/admin/overview");
  },
  listUsers(params: {
    skip?: number;
    limit?: number;
    search?: string;
    role?: UserRole;
    is_active?: boolean;
    is_verified?: boolean;
  } = {}): Promise<AdminUser[]> {
    return request(`/users/${queryString(params)}`);
  },
  createUser(data: CreateAdminUser): Promise<AdminUser> {
    return request("/users/", { method: "POST", body: JSON.stringify(data) });
  },
  updateUser(id: string, data: AdminUserUpdate): Promise<AdminUser> {
    return request(`/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  deactivateUser(id: string): Promise<void> {
    return request(`/users/${id}`, { method: "DELETE" });
  },
  listVillages(params: { skip?: number; limit?: number } = {}): Promise<AdminVillage[]> {
    return request(`/villages/${queryString(params)}`);
  },
  createVillage(data: CreateAdminVillage): Promise<AdminVillage> {
    return request("/villages/", { method: "POST", body: JSON.stringify(data) });
  },
  updateVillage(id: string, data: CreateAdminVillage): Promise<AdminVillage> {
    return request(`/villages/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  deactivateVillage(id: string): Promise<void> {
    return request(`/villages/${id}`, { method: "DELETE" });
  },
  listAuditLogs(params: {
    action?: string;
    resource_type?: string;
    result?: "success" | "failure";
    start?: string;
    end?: string;
    skip?: number;
    limit?: number;
  } = {}): Promise<AdminAuditPage> {
    return request(`/admin/audit-logs${queryString(params)}`);
  },
};
