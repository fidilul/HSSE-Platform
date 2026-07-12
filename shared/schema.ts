import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull(), // 'project_manager', 'safety_manager', 'safety_officer', 'subcontractor'
  companyName: text("company_name"), // For subcontractors
  isMainContractor: boolean("is_main_contractor").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  status: text("status").notNull().default("active"), // 'active', 'locked'
  location: text("location"),
  imageUrl: text("image_url"),
});

export const manpowerLogs = pgTable("manpower_logs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  count: integer("count").notNull(),
  date: timestamp("date").defaultNow(),
});

export const violations = pgTable("violations", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  subcontractorId: integer("subcontractor_id"), // Nullable if general
  type: text("type").notNull(),
  description: text("description").notNull(),
  photoUrl: text("photo_url"),
  status: text("status").default("open"), // 'open', 'rectified', 'closed'
  fineAmount: integer("fine_amount").default(0),
  reportedBy: integer("reported_by").notNull(), // User ID
  createdAt: timestamp("created_at").defaultNow(),
});

export const permits = pgTable("permits", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  subcontractorId: integer("subcontractor_id").notNull(),
  type: text("type").notNull(), // 'ptw', 'gate_pass'
  status: text("status").default("pending"), // 'pending', 'approved', 'rejected', 'suspended'
  vehicleType: text("vehicle_type"),
  plateNumber: text("plate_number"),
  driverDetails: text("driver_details"),
  materialDescription: text("material_description"),
  companyName: text("company_name"),
  workerCount: integer("worker_count"),
  toolsDescription: text("tools_description"),
  toolsPhotoUrl: text("tools_photo_url"),
  entryTime: timestamp("entry_time"),
  exitTime: timestamp("exit_time"),
  details: text("details"),
  activityType: text("activity_type"), // 'hot_work','cold_work','confined_space','height_work','excavation','electrical','lifting'
  activityName: text("activity_name"),
  isHeightWork: boolean("is_height_work").default(false),
  villaIds: jsonb("villa_ids"), // array of villa IDs for PTW
  supervisorName: text("supervisor_name"), // main contractor supervisor
  workers: jsonb("workers"), // array of {name, idNumber}
  workPhotoUrl: text("work_photo_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const observations = pgTable("observations", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  content: text("content").notNull(),
  severity: text("severity").default("info"), // 'info', 'warning', 'critical'
  createdAt: timestamp("created_at").defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  recipientRole: text("recipient_role").notNull(), // 'safety_officer', 'subcontractor', 'project_manager', 'site_engineer'
  recipientId: integer("recipient_id"),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").default("info"), // 'info', 'warning', 'permit_suspended'
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  permitId: integer("permit_id"),
  name: text("name").notNull(),
  activityType: text("activity_type").notNull(), // 'hot_work', 'cold_work', 'confined_space', 'height_work', 'excavation', 'electrical', 'lifting'
  contractor: text("contractor").notNull(),
  engineer: text("engineer").notNull(),
  teamSize: integer("team_size").default(0),
  teamMembers: text("team_members"),
  villaId: integer("villa_id"),
  status: text("status").default("in_progress"), // 'in_progress', 'completed', 'on_hold', 'suspended'
  startDate: timestamp("start_date").defaultNow(),
  endDate: timestamp("end_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const riskRegister = pgTable("risk_register", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  activityType: text("activity_type").notNull(),
  riskDescription: text("risk_description").notNull(),
  severity: text("severity").notNull(), // 'low', 'medium', 'high', 'critical'
  likelihood: text("likelihood").notNull(), // 'rare', 'unlikely', 'possible', 'likely', 'certain'
  mitigationMeasures: text("mitigation_measures").notNull(),
  status: text("status").default("active"), // 'active', 'mitigated', 'closed'
  createdAt: timestamp("created_at").defaultNow(),
});

export const villas = pgTable("villas", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  unitNumber: text("unit_number").notNull(),
  block: text("block"),
  zone: text("zone"),
  villaType: text("villa_type").default("type1"), // 'type1', 'type2'
  status: text("status").default("active"), // 'active', 'completed', 'on_hold'
  createdAt: timestamp("created_at").defaultNow(),
});

export const safetyTasks = pgTable("safety_tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  frequency: text("frequency").notNull(), // 'daily', 'weekly', 'monthly'
  category: text("category").notNull(), // 'inspection', 'documentation', 'training', 'equipment', 'meeting', 'audit'
  assignedTo: text("assigned_to"), // officer name or role
  zone: text("zone"), // zone assignment
  status: text("status").default("pending"), // 'pending', 'in_progress', 'completed', 'overdue'
  priority: text("priority").default("medium"), // 'low', 'medium', 'high', 'critical'
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const entrySchedules = pgTable("entry_schedules", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  subcontractorId: integer("subcontractor_id").notNull(),
  companyName: text("company_name").notNull(),
  scheduleDate: timestamp("schedule_date").notNull(),
  expectedEntryTime: text("expected_entry_time").notNull(),
  expectedExitTime: text("expected_exit_time").notNull(),
  workArea: text("work_area").notNull(),
  workers: jsonb("workers").notNull(), // [{name, idNumber, nationality, trade}]
  totalCount: integer("total_count").notNull(),
  status: text("status").default("pending"), // 'pending','approved','rejected'
  notes: text("notes"),
  reviewNote: text("review_note"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const equipment = pgTable("equipment", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  model: text("model"),
  serialNumber: text("serial_number"),
  status: text("status").default("operational"),
  condition: text("condition").default("good"),
  location: text("location"),
  zone: text("zone"),
  assignedTo: text("assigned_to"),
  lastInspectionDate: timestamp("last_inspection_date"),
  nextInspectionDate: timestamp("next_inspection_date"),
  certificationExpiry: timestamp("certification_expiry"),
  quantity: integer("quantity").default(1),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// === SCHEMAS ===

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertProjectSchema = createInsertSchema(projects).omit({ id: true });
export const insertManpowerSchema = createInsertSchema(manpowerLogs).omit({ id: true, date: true });
export const insertViolationSchema = createInsertSchema(violations).omit({ id: true, createdAt: true, status: true, fineAmount: true });
export const insertPermitSchema = createInsertSchema(permits).omit({ id: true, createdAt: true, status: true });
export const insertObservationSchema = createInsertSchema(observations).omit({ id: true, createdAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true, isRead: true });
export const insertActivitySchema = createInsertSchema(activities).omit({ id: true, createdAt: true });
export const insertRiskSchema = createInsertSchema(riskRegister).omit({ id: true, createdAt: true });
export const insertVillaSchema = createInsertSchema(villas).omit({ id: true, createdAt: true });
export const insertSafetyTaskSchema = createInsertSchema(safetyTasks).omit({ id: true, createdAt: true });
export const insertEquipmentSchema = createInsertSchema(equipment).omit({ id: true, createdAt: true });
export const insertEntryScheduleSchema = createInsertSchema(entrySchedules).omit({ id: true, createdAt: true, status: true });

// === TYPES ===

export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Violation = typeof violations.$inferSelect;
export type Permit = typeof permits.$inferSelect;
export type Observation = typeof observations.$inferSelect;
export type ManpowerLog = typeof manpowerLogs.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Risk = typeof riskRegister.$inferSelect;
export type Villa = typeof villas.$inferSelect;

export type CreateUserRequest = z.infer<typeof insertUserSchema>;
export type CreateViolationRequest = z.infer<typeof insertViolationSchema>;
export type CreatePermitRequest = z.infer<typeof insertPermitSchema>;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type InsertRisk = z.infer<typeof insertRiskSchema>;
export type InsertVilla = z.infer<typeof insertVillaSchema>;
export type SafetyTask = typeof safetyTasks.$inferSelect;
export type InsertSafetyTask = z.infer<typeof insertSafetyTaskSchema>;
export type Equipment = typeof equipment.$inferSelect;
export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type EntrySchedule = typeof entrySchedules.$inferSelect;
export type InsertEntrySchedule = z.infer<typeof insertEntryScheduleSchema>;

