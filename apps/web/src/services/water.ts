import { request, type Page } from "@/lib/api";

export type WaterStatus =
  | "unknown"
  | "excellent"
  | "good"
  | "fair"
  | "poor"
  | "contaminated";

export type WaterParameter =
  | "ph"
  | "tds"
  | "turbidity"
  | "temperature"
  | "arsenic"
  | "fluoride"
  | "nitrate"
  | "coliform"
  | "e_coli";

export interface WaterDevice {
  id: string;
  village_id: string;
  device_id: string;
  device_name: string | null;
  device_type: string | null;
  manufacturer: string | null;
  model_number: string | null;
  installation_date: string | null;
  location_lat: number | null;
  location_lon: number | null;
  status: WaterStatus;
  last_reading_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WaterReading {
  id: string;
  device_id: string;
  parameter: WaterParameter;
  value: number;
  unit: string | null;
  reading_date: string;
  is_valid: boolean;
  notes: string | null;
}

export interface CreateWaterDevice {
  village_id?: string;
  device_id: string;
  device_name?: string;
  device_type?: string;
  manufacturer?: string;
  model_number?: string;
  installation_date?: string;
  location_lat?: number;
  location_lon?: number;
}

export interface CreateWaterReading {
  device_id: string;
  parameter: WaterParameter;
  value: number;
  unit?: string;
  notes?: string;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const waterService = {
  listDevices(params: { skip?: number; limit?: number } = {}): Promise<Page<WaterDevice>> {
    return request(`/water/devices${queryString(params)}`);
  },
  listAlerts(params: { skip?: number; limit?: number } = {}): Promise<Page<WaterDevice>> {
    return request(`/water/alerts${queryString(params)}`);
  },
  registerDevice(data: CreateWaterDevice): Promise<WaterDevice> {
    return request("/water/devices", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateStatus(deviceId: string, status: WaterStatus): Promise<WaterDevice> {
    return request(`/water/devices/${deviceId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  listReadings(
    deviceId: string,
    params: { parameter?: WaterParameter; skip?: number; limit?: number } = {},
  ): Promise<Page<WaterReading>> {
    return request(
      `/water/devices/${deviceId}/readings${queryString(params)}`,
    );
  },
  createReading(data: CreateWaterReading): Promise<WaterReading> {
    return request("/water/readings", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};
