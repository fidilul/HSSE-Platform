import { Project, Role } from "@/lib/types";

export const demoProjects: Project[] = [
  {
    id: 1,
    name: "Dar Al Sadan",
    status: "active",
    location: "Riyadh, Saudi Arabia",
    progress: 68,
    manpower: 148,
    openViolations: 3,
    pendingPermits: 12
  },
  {
    id: 2,
    name: "Al Narjis Compound",
    status: "locked",
    location: "Riyadh",
    progress: 41,
    manpower: 84,
    openViolations: 7,
    pendingPermits: 5
  }
];

export const roleLabels: Record<Role, string> = {
  project_manager: "Project Manager",
  safety_manager: "Safety Manager",
  safety_officer: "Safety Officer",
  subcontractor: "Subcontractor",
  gate_security: "Gate Security"
};

export const dashboardActions: Record<Role, string[]> = {
  project_manager: ["Project progress", "Manpower", "Delay alerts"],
  safety_manager: ["Engineer approvals", "Deductions", "Risk register"],
  safety_officer: ["Report violation", "Daily inspections", "Safety tasks"],
  subcontractor: ["Permit center", "Gate pass", "Observations"],
  gate_security: ["Plate lookup", "Approve entry", "Record exit"]
};
