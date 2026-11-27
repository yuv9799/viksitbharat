import { request, type Page, type ResidentProfile } from "@/lib/api";

export type IncidentType =
  | "sos"
  | "medical"
  | "fire"
  | "accident"
  | "crime"
  | "domestic"
  | "other";
export type IncidentStatus =
  | "active"
  | "acknowledged"
  | "responding"
  | "resolved"
  | "closed";

export interface SafetyIncident {
  id: string;
  resident_id: string;
  incident_type: IncidentType;
  status: IncidentStatus;
  title: string;
  description: string | null;
  location_lat: number | null;
  location_lon: number | null;
  reported_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  acknowledged_by: string | null;
  resolved_by: string | null;
  closed_by: string | null;
  emergency_contacts_notified: boolean;
  is_active: boolean;
}

export interface EmergencyContact {
  id: string;
  resident_id: string;
  contact_name: string;
  contact_phone: string;
  contact_relationship: string | null;
  is_primary: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateIncident {
  resident_id: string;
  incident_type: IncidentType;
  title: string;
  description?: string;
  location_lat?: number;
  location_lon?: number;
}

export interface CreateEmergencyContact {
  resident_id: string;
  contact_name: string;
  contact_phone: string;
  contact_relationship?: string;
  is_primary: boolean;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const safetyService = {
  listResidents(): Promise<Page<ResidentProfile>> {
    return request("/residents/?skip=0&limit=100");
  },
  listIncidents(params: {
    active_only?: boolean;
    skip?: number;
    limit?: number;
  } = {}): Promise<Page<SafetyIncident>> {
    return request(`/safety/incidents${queryString(params)}`);
  },
  createIncident(data: CreateIncident): Promise<SafetyIncident> {
    return request("/safety/incidents", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateIncidentStatus(id: string, status: IncidentStatus): Promise<SafetyIncident> {
    return request(`/safety/incidents/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  listContacts(residentId: string): Promise<Page<EmergencyContact>> {
    return request(`/safety/residents/${residentId}/contacts`);
  },
  createContact(data: CreateEmergencyContact): Promise<EmergencyContact> {
    return request("/safety/contacts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateContact(
    id: string,
    data: Partial<Pick<EmergencyContact, "contact_name" | "contact_phone" | "contact_relationship" | "is_primary">>,
  ): Promise<EmergencyContact> {
    return request(`/safety/contacts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  deactivateContact(id: string): Promise<void> {
    return request(`/safety/contacts/${id}`, { method: "DELETE" });
  },
};
