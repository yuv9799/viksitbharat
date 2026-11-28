import type { UserRole } from "@/lib/api";

export type ServiceModule = {
  href: string;
  title: string;
  description: string;
  roles: UserRole[];
};

export type Vertical = {
  id: "agriculture" | "governance" | "water" | "energy" | "health" | "safety";
  title: string;
  /** Bar colour from the Gram Vista artwork, darkened where needed for white text. */
  color: string;
  /** Background that blends with the edges of the cropped illustration. */
  tint: string;
  summary: string;
  modules: ServiceModule[];
  /** Capabilities that have no workflow yet. They are labelled, never linked. */
  planned: string[];
};

const careRoles: UserRole[] = [
  "resident", "healthcare_worker", "asha_worker", "doctor",
  "village_administrator", "super_admin",
];
const safetyRoles: UserRole[] = [
  "resident", "emergency_responder", "village_administrator", "super_admin",
];
const everyRole: UserRole[] = [
  "resident", "healthcare_worker", "asha_worker", "doctor", "teacher",
  "emergency_responder", "village_administrator", "super_admin",
];
const adminRoles: UserRole[] = ["village_administrator", "super_admin"];

export const verticals: Vertical[] = [
  {
    id: "agriculture",
    title: "Smart Agriculture",
    color: "#b84d0b",
    tint: "#e8f1f5",
    summary: "Field monitoring and farm support for the village.",
    modules: [],
    planned: ["Farm and crop monitoring"],
  },
  {
    id: "governance",
    title: "Governance & Digital Twin",
    color: "#a35a00",
    tint: "#ee952e",
    summary: "Village records, accounts and an accountable audit trail.",
    modules: [
      { href: "/admin", title: "Administration overview", description: "Totals from saved village records.", roles: adminRoles },
      { href: "/admin/villages", title: "Village management", description: "Add and maintain villages.", roles: adminRoles },
      { href: "/admin/users", title: "User management", description: "Create accounts and assign roles.", roles: adminRoles },
      { href: "/admin/audit-logs", title: "Audit logs", description: "Review administration changes.", roles: adminRoles },
    ],
    planned: ["Village digital twin"],
  },
  {
    id: "water",
    title: "Water Management",
    color: "#1257ad",
    tint: "#e8f1f5",
    summary: "Water devices and quality readings.",
    modules: [
      { href: "/water", title: "JalRakshak", description: "Water devices and staff-entered readings.", roles: careRoles },
    ],
    planned: [],
  },
  {
    id: "energy",
    title: "Energy & Microgrids",
    color: "#1d6f2d",
    tint: "#e3f0ea",
    summary: "Local solar generation and village power.",
    modules: [],
    planned: ["Solar and microgrid monitoring"],
  },
  {
    id: "health",
    title: "Digital Health",
    color: "#bc2f1b",
    tint: "#e3f0ea",
    summary: "Screenings, maternal care and vaccinations.",
    modules: [
      { href: "/health", title: "AI Health Guardian", description: "Resident profiles and screening history.", roles: careRoles },
      { href: "/maternal-care", title: "Mother & Child Care", description: "Maternal visits, follow-ups and vaccinations.", roles: careRoles },
    ],
    planned: [],
  },
  {
    id: "safety",
    title: "Safety & Assistive CPS",
    color: "#642a94",
    tint: "#cfdff0",
    summary: "Emergency response, alerts and shelters.",
    modules: [
      { href: "/women-safety", title: "NariSuraksha", description: "Emergency contacts and incident response.", roles: safetyRoles },
      { href: "/disaster-management", title: "DisasterShield", description: "Village alerts and shelter information.", roles: everyRole },
    ],
    planned: [],
  },
];

/** Learning sits outside the six verticals but remains part of the platform. */
export const learningModule: ServiceModule = {
  href: "/education",
  title: "Digital Learning Hub",
  description: "Village courses and authorized learning records.",
  roles: ["resident", "teacher", "village_administrator", "super_admin"],
};

export function allowedModules(vertical: Vertical, role: UserRole): ServiceModule[] {
  return vertical.modules.filter((item) => item.roles.includes(role));
}

export function verticalForPath(pathname: string): Vertical | undefined {
  return verticals.find((vertical) =>
    vertical.modules.some((item) => item.href === pathname),
  );
}
