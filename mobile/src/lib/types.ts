export type Role =
  | "project_manager"
  | "safety_manager"
  | "safety_officer"
  | "subcontractor"
  | "gate_security";

export type IdentityType = "main" | "sub" | "gate";

export type Project = {
  id: number;
  name: string;
  status: "active" | "locked";
  location: string;
  progress: number;
  manpower: number;
  openViolations: number;
  pendingPermits: number;
};

export type UserSession = {
  username: string;
  role: Role;
  identityType: IdentityType;
};
