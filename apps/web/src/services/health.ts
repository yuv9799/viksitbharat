import { api } from "@/lib/api";

export const healthService = {
  listResidents: api.health.residents,
  listScreenings: api.health.screenings,
  createScreening: api.health.createScreening,
  getVillageStats: api.health.villageStats,
};
