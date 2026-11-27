import { request, type Page, type ResidentProfile } from "@/lib/api";

export type PregnancyStatus =
  | "not_pregnant"
  | "pregnant"
  | "delivered"
  | "miscarried"
  | "terminated";
export type Trimester = "first" | "second" | "third";
export type MaternalVisitType =
  | "registration"
  | "first_trimester_check"
  | "second_trimester_check"
  | "third_trimester_check"
  | "last_month_check"
  | "delivery_plan";

export interface MaternalCheckup {
  id: string;
  resident_id: string;
  pregnancy_status: PregnancyStatus;
  current_trimester: Trimester;
  visit_type: MaternalVisitType;
  visit_date: string;
  last_menstrual_period: string | null;
  estimated_date_of_delivery: string | null;
  gestational_age_weeks: number | null;
  weight_mother: number | null;
  weight_change: number | null;
  blood_pressure_systolic: number | null;
  blood_pressure_diastolic: number | null;
  urine_protein: string | null;
  hemoglobin: number | null;
  blood_group: string | null;
  tetanus_toxoid: boolean;
  iron_folic_acid_supplements: number | null;
  calcium_supplements: number | null;
  high_risk_flags: string[];
  high_risk_flag_details: string | null;
  referred_to: string | null;
  referred_on: string | null;
  follow_up_date: string | null;
  follow_up_completed: boolean;
  attended_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaternalCheckupPage extends Page<MaternalCheckup> {}

export interface CreateMaternalCheckup {
  resident_id: string;
  pregnancy_status: PregnancyStatus;
  current_trimester: Trimester;
  visit_type: MaternalVisitType;
  visit_date: string;
  last_menstrual_period?: string;
  estimated_date_of_delivery?: string;
  gestational_age_weeks?: number;
  weight_mother?: number;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  urine_protein?: string;
  hemoglobin?: number;
  blood_group?: string;
  tetanus_toxoid: boolean;
  iron_folic_acid_supplements?: number;
  calcium_supplements?: number;
  high_risk_flags: string[];
  high_risk_flag_details?: string;
  referred_to?: string;
  follow_up_date?: string;
}

export interface VaccinationRecord {
  id: string;
  resident_id: string;
  vaccine_name: string;
  batch_number: string | null;
  dose_number: number | null;
  administered_on: string;
  administered_by: string | null;
  next_due_date: string | null;
  is_active: boolean;
  created_at: string;
}

export interface VaccinationPage extends Page<VaccinationRecord> {}

export interface CreateVaccination {
  resident_id: string;
  vaccine_name: string;
  batch_number?: string;
  dose_number?: number;
  administered_on: string;
  next_due_date?: string;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const maternalService = {
  listResidents(params: {
    village_id?: string;
    search?: string;
    skip?: number;
    limit?: number;
  } = {}): Promise<Page<ResidentProfile>> {
    return request(`/residents/${queryString(params)}`);
  },
  listCheckups(params: {
    resident_id?: string;
    skip?: number;
    limit?: number;
  } = {}): Promise<MaternalCheckupPage> {
    return request(`/maternal/checkups${queryString(params)}`);
  },
  createCheckup(data: CreateMaternalCheckup): Promise<MaternalCheckup> {
    return request("/maternal/checkups", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateFollowUp(
    checkupId: string,
    data: { follow_up_date?: string | null; follow_up_completed?: boolean },
  ): Promise<MaternalCheckup> {
    return request(`/maternal/checkups/${checkupId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  listVaccinations(params: {
    resident_id?: string;
    skip?: number;
    limit?: number;
  } = {}): Promise<VaccinationPage> {
    return request(`/maternal/vaccinations${queryString(params)}`);
  },
  createVaccination(data: CreateVaccination): Promise<VaccinationRecord> {
    return request("/maternal/vaccinations", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};
