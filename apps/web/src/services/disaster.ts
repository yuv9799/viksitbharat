import { request, type Page } from "@/lib/api";

export type DisasterType =
  | "flood"
  | "cyclone"
  | "earthquake"
  | "tsunami"
  | "landslide"
  | "heat_wave"
  | "cold_wave"
  | "epidemic";
export type DisasterSeverity = "low" | "moderate" | "high" | "severe";

export interface DisasterAlert {
  id: string;
  village_id: string;
  alert_type: DisasterType;
  severity: DisasterSeverity;
  title: string;
  description: string | null;
  affected_area: string | null;
  alert_level: string | null;
  start_time: string;
  end_time: string | null;
  issued_at: string;
  expires_at: string | null;
  is_active: boolean;
}

export interface DisasterShelter {
  id: string;
  village_id: string;
  name: string;
  capacity: number | null;
  current_occupants: number | null;
  location_lat: number | null;
  location_lon: number | null;
  address: string | null;
  facilities: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateDisasterAlert {
  village_id?: string;
  alert_type: DisasterType;
  severity: DisasterSeverity;
  title: string;
  description?: string;
  affected_area?: string;
  alert_level?: string;
  start_time: string;
  expires_at?: string;
}

export interface CreateDisasterShelter {
  village_id?: string;
  name: string;
  capacity?: number;
  location_lat?: number;
  location_lon?: number;
  address?: string;
  facilities?: string;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const disasterService = {
  listAlerts(params: { active_only?: boolean; skip?: number; limit?: number } = {}): Promise<Page<DisasterAlert>> {
    return request(`/disaster/alerts${queryString(params)}`);
  },
  createAlert(data: CreateDisasterAlert): Promise<DisasterAlert> {
    return request("/disaster/alerts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  deactivateAlert(alertId: string): Promise<DisasterAlert> {
    return request(`/disaster/alerts/${alertId}/deactivate`, { method: "PATCH" });
  },
  listShelters(params: { active_only?: boolean; skip?: number; limit?: number } = {}): Promise<Page<DisasterShelter>> {
    return request(`/disaster/shelters${queryString(params)}`);
  },
  createShelter(data: CreateDisasterShelter): Promise<DisasterShelter> {
    return request("/disaster/shelters", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateShelter(
    shelterId: string,
    data: Partial<Pick<DisasterShelter, "name" | "capacity" | "current_occupants" | "address" | "facilities" | "is_active">>,
  ): Promise<DisasterShelter> {
    return request(`/disaster/shelters/${shelterId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
};
