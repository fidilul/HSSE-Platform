import { 
  users, projects, violations, permits, manpowerLogs, observations, notifications,
  activities, riskRegister, villas, safetyTasks, equipment, entrySchedules,
  type User, type Project, type Violation, type CreateViolationRequest,
  type Permit, type CreatePermitRequest, type ManpowerLog, type Observation,
  type Notification, type InsertNotification,
  type Activity, type InsertActivity, type Risk, type InsertRisk, type Villa, type InsertVilla,
  type SafetyTask, type InsertSafetyTask,
  type Equipment, type InsertEquipment,
  type EntrySchedule, type InsertEntrySchedule,
  type CreateUserRequest,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, inArray } from "drizzle-orm";

type InsertUser = CreateUserRequest;

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: any): Promise<User>;

  getProjects(): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(project: Partial<Project>): Promise<Project>;

  getViolations(projectId?: number, contractorId?: number): Promise<Violation[]>;
  createViolation(violation: CreateViolationRequest): Promise<Violation>;

  getPermits(projectId?: number, subcontractorId?: number): Promise<Permit[]>;
  createPermit(permit: CreatePermitRequest): Promise<Permit>;
  updatePermitStatus(permitId: number, status: string): Promise<Permit | undefined>;
  updatePermitEntry(permitId: number): Promise<Permit | undefined>;
  updatePermitExit(permitId: number): Promise<Permit | undefined>;
  getPermitByPlateNumber(plateNumber: string, projectId: number): Promise<Permit | undefined>;
  suspendAllPermits(projectId: number): Promise<Permit[]>;

  getManpowerLogs(projectId: number): Promise<ManpowerLog[]>;
  getObservations(projectId: number): Promise<Observation[]>;

  createManpowerLog(log: Partial<ManpowerLog> & { date?: Date }): Promise<ManpowerLog>;
  createObservation(obs: Partial<Observation>): Promise<Observation>;

  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(projectId: number, recipientRole?: string): Promise<Notification[]>;
  markNotificationRead(notificationId: number): Promise<void>;
  markAllNotificationsRead(projectId: number, recipientRole: string): Promise<void>;

  getActivities(projectId: number): Promise<Activity[]>;
  createActivity(activity: any): Promise<Activity>;
  getRisks(projectId: number): Promise<Risk[]>;
  createRisk(risk: any): Promise<Risk>;
  getVillas(projectId: number): Promise<Villa[]>;
  createVilla(villa: any): Promise<Villa>;
  getSafetyTasks(projectId: number): Promise<SafetyTask[]>;
  createSafetyTask(task: any): Promise<SafetyTask>;
  updateSafetyTask(taskId: number, updates: Partial<SafetyTask>): Promise<SafetyTask | undefined>;
  getEquipment(projectId: number): Promise<Equipment[]>;
  createEquipment(item: any): Promise<Equipment>;
  updateEquipment(equipmentId: number, updates: Partial<Equipment>): Promise<Equipment | undefined>;

  getEntrySchedules(projectId: number, subcontractorId?: number): Promise<EntrySchedule[]>;
  createEntrySchedule(schedule: any): Promise<EntrySchedule>;
  updateEntryScheduleStatus(scheduleId: number, status: string, reviewNote?: string): Promise<EntrySchedule | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects);
  }

  async getProject(id: number): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async createProject(project: Partial<Project>): Promise<Project> {
    // @ts-ignore
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async getViolations(projectId?: number, contractorId?: number): Promise<Violation[]> {
    let query = db.select().from(violations);
    if (projectId) {
      query.where(eq(violations.projectId, projectId));
    }
    return await query.orderBy(desc(violations.createdAt));
  }

  async createViolation(violation: CreateViolationRequest): Promise<Violation> {
    const [newViolation] = await db.insert(violations).values(violation).returning();
    return newViolation;
  }

  async getPermits(projectId?: number, subcontractorId?: number): Promise<Permit[]> {
    const conditions = [];
    if (projectId) conditions.push(eq(permits.projectId, projectId));
    if (subcontractorId) conditions.push(eq(permits.subcontractorId, subcontractorId));
    
    if (conditions.length > 0) {
      return await db.select().from(permits).where(and(...conditions)).orderBy(desc(permits.createdAt));
    }
    return await db.select().from(permits).orderBy(desc(permits.createdAt));
  }

  async createPermit(permit: CreatePermitRequest): Promise<Permit> {
    const [newPermit] = await db.insert(permits).values(permit).returning();
    return newPermit;
  }

  async updatePermitStatus(permitId: number, status: string): Promise<Permit | undefined> {
    const [updated] = await db.update(permits).set({ status }).where(eq(permits.id, permitId)).returning();
    return updated;
  }

  async updatePermitEntry(permitId: number): Promise<Permit | undefined> {
    const [updated] = await db.update(permits)
      .set({ status: 'approved', entryTime: new Date() })
      .where(eq(permits.id, permitId))
      .returning();
    return updated;
  }

  async updatePermitExit(permitId: number): Promise<Permit | undefined> {
    const [updated] = await db.update(permits)
      .set({ exitTime: new Date() })
      .where(eq(permits.id, permitId))
      .returning();
    return updated;
  }

  async getPermitByPlateNumber(plateNumber: string, projectId: number): Promise<Permit | undefined> {
    const [permit] = await db.select().from(permits)
      .where(and(
        eq(permits.plateNumber, plateNumber),
        eq(permits.projectId, projectId),
        eq(permits.type, 'gate_pass')
      ))
      .orderBy(desc(permits.createdAt))
      .limit(1);
    return permit;
  }

  async suspendAllPermits(projectId: number): Promise<Permit[]> {
    const updated = await db.update(permits)
      .set({ status: 'suspended' })
      .where(
        and(
          eq(permits.projectId, projectId),
          or(
            eq(permits.status, 'approved'),
            eq(permits.status, 'pending')
          )
        )
      )
      .returning();
    return updated;
  }

  async getManpowerLogs(projectId: number): Promise<ManpowerLog[]> {
    return await db.select().from(manpowerLogs).where(eq(manpowerLogs.projectId, projectId)).orderBy(desc(manpowerLogs.date));
  }

  async getObservations(projectId: number): Promise<Observation[]> {
    return await db.select().from(observations).where(eq(observations.projectId, projectId)).orderBy(desc(observations.createdAt));
  }

  async createManpowerLog(log: Partial<ManpowerLog> & { date?: Date }): Promise<ManpowerLog> {
    // @ts-ignore
    const [newLog] = await db.insert(manpowerLogs).values(log).returning();
    return newLog;
  }

  async createObservation(obs: Partial<Observation>): Promise<Observation> {
    // @ts-ignore
    const [newObs] = await db.insert(observations).values(obs).returning();
    return newObs;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db.insert(notifications).values(notification).returning();
    return newNotification;
  }

  async getNotifications(projectId: number, recipientRole?: string): Promise<Notification[]> {
    if (recipientRole) {
      return await db.select().from(notifications)
        .where(and(eq(notifications.projectId, projectId), eq(notifications.recipientRole, recipientRole)))
        .orderBy(desc(notifications.createdAt));
    }
    return await db.select().from(notifications)
      .where(eq(notifications.projectId, projectId))
      .orderBy(desc(notifications.createdAt));
  }

  async markNotificationRead(notificationId: number): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, notificationId));
  }

  async markAllNotificationsRead(projectId: number, recipientRole: string): Promise<void> {
    await db.update(notifications).set({ isRead: true })
      .where(and(eq(notifications.projectId, projectId), eq(notifications.recipientRole, recipientRole)));
  }

  async getActivities(projectId: number): Promise<Activity[]> {
    return await db.select().from(activities).where(eq(activities.projectId, projectId)).orderBy(desc(activities.createdAt));
  }

  async createActivity(activity: any): Promise<Activity> {
    const [newActivity] = await db.insert(activities).values(activity).returning();
    return newActivity;
  }

  async getRisks(projectId: number): Promise<Risk[]> {
    return await db.select().from(riskRegister).where(eq(riskRegister.projectId, projectId)).orderBy(desc(riskRegister.createdAt));
  }

  async createRisk(risk: any): Promise<Risk> {
    const [newRisk] = await db.insert(riskRegister).values(risk).returning();
    return newRisk;
  }

  async getVillas(projectId: number): Promise<Villa[]> {
    return await db.select().from(villas).where(eq(villas.projectId, projectId));
  }

  async createVilla(villa: any): Promise<Villa> {
    const [newVilla] = await db.insert(villas).values(villa).returning();
    return newVilla;
  }

  async getSafetyTasks(projectId: number): Promise<SafetyTask[]> {
    return await db.select().from(safetyTasks).where(eq(safetyTasks.projectId, projectId)).orderBy(desc(safetyTasks.createdAt));
  }

  async createSafetyTask(task: any): Promise<SafetyTask> {
    const [newTask] = await db.insert(safetyTasks).values(task).returning();
    return newTask;
  }

  async updateSafetyTask(taskId: number, updates: Partial<SafetyTask>): Promise<SafetyTask | undefined> {
    const [updated] = await db.update(safetyTasks).set(updates).where(eq(safetyTasks.id, taskId)).returning();
    return updated;
  }

  async getEquipment(projectId: number): Promise<Equipment[]> {
    return await db.select().from(equipment).where(eq(equipment.projectId, projectId)).orderBy(desc(equipment.createdAt));
  }

  async createEquipment(item: any): Promise<Equipment> {
    const [newItem] = await db.insert(equipment).values(item).returning();
    return newItem;
  }

  async updateEquipment(equipmentId: number, updates: Partial<Equipment>): Promise<Equipment | undefined> {
    const [updated] = await db.update(equipment).set(updates).where(eq(equipment.id, equipmentId)).returning();
    return updated;
  }

  async getEntrySchedules(projectId: number, subcontractorId?: number): Promise<EntrySchedule[]> {
    if (subcontractorId) {
      return await db.select().from(entrySchedules)
        .where(and(eq(entrySchedules.projectId, projectId), eq(entrySchedules.subcontractorId, subcontractorId)))
        .orderBy(desc(entrySchedules.createdAt));
    }
    return await db.select().from(entrySchedules)
      .where(eq(entrySchedules.projectId, projectId))
      .orderBy(desc(entrySchedules.createdAt));
  }

  async createEntrySchedule(schedule: any): Promise<EntrySchedule> {
    const [newSchedule] = await db.insert(entrySchedules).values(schedule).returning();
    return newSchedule;
  }

  async updateEntryScheduleStatus(scheduleId: number, status: string, reviewNote?: string): Promise<EntrySchedule | undefined> {
    const [updated] = await db.update(entrySchedules)
      .set({ status, ...(reviewNote !== undefined ? { reviewNote } : {}) })
      .where(eq(entrySchedules.id, scheduleId))
      .returning();
    return updated;
  }
}

class MemoryStorage implements IStorage {
  private usersData: User[] = [];
  private projectsData: Project[] = [];
  private violationsData: Violation[] = [];
  private permitsData: Permit[] = [];
  private manpowerLogsData: ManpowerLog[] = [];
  private observationsData: Observation[] = [];
  private notificationsData: Notification[] = [];
  private activitiesData: Activity[] = [];
  private risksData: Risk[] = [];
  private villasData: Villa[] = [];
  private safetyTasksData: SafetyTask[] = [];
  private equipmentData: Equipment[] = [];
  private entrySchedulesData: EntrySchedule[] = [];

  private nextIds = {
    users: 1,
    projects: 1,
    violations: 1,
    permits: 1,
    manpowerLogs: 1,
    observations: 1,
    notifications: 1,
    activities: 1,
    risks: 1,
    villas: 1,
    safetyTasks: 1,
    equipment: 1,
    entrySchedules: 1,
  };

  private nextId(key: keyof MemoryStorage["nextIds"]) {
    return this.nextIds[key]++;
  }

  private byNewest<T extends { createdAt?: Date | null }>(items: T[]) {
    return [...items].sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.usersData.find((user) => user.id === id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return this.usersData.find((user) => user.username === username);
  }

  async createUser(user: InsertUser): Promise<User> {
    const newUser = {
      id: this.nextId("users"),
      username: user.username,
      password: user.password,
      role: user.role,
      companyName: user.companyName ?? null,
      isMainContractor: user.isMainContractor ?? false,
      createdAt: new Date(),
    } as User;
    this.usersData.push(newUser);
    return newUser;
  }

  async getProjects(): Promise<Project[]> {
    return [...this.projectsData];
  }

  async getProject(id: number): Promise<Project | undefined> {
    return this.projectsData.find((project) => project.id === id);
  }

  async createProject(project: Partial<Project>): Promise<Project> {
    const newProject = {
      id: this.nextId("projects"),
      name: project.name || "Untitled Project",
      status: project.status || "active",
      location: project.location ?? null,
      imageUrl: project.imageUrl ?? null,
    } as Project;
    this.projectsData.push(newProject);
    return newProject;
  }

  async getViolations(projectId?: number, contractorId?: number): Promise<Violation[]> {
    return this.byNewest(
      this.violationsData.filter((violation) => {
        if (projectId && violation.projectId !== projectId) return false;
        if (contractorId && violation.subcontractorId !== contractorId) return false;
        return true;
      }),
    );
  }

  async createViolation(violation: CreateViolationRequest): Promise<Violation> {
    const newViolation = {
      id: this.nextId("violations"),
      status: "open",
      fineAmount: 0,
      photoUrl: null,
      createdAt: new Date(),
      ...violation,
    } as Violation;
    this.violationsData.push(newViolation);
    return newViolation;
  }

  async getPermits(projectId?: number, subcontractorId?: number): Promise<Permit[]> {
    return this.byNewest(
      this.permitsData.filter((permit) => {
        if (projectId && permit.projectId !== projectId) return false;
        if (subcontractorId && permit.subcontractorId !== subcontractorId) return false;
        return true;
      }),
    );
  }

  async createPermit(permit: CreatePermitRequest): Promise<Permit> {
    const newPermit = {
      id: this.nextId("permits"),
      status: "pending",
      vehicleType: null,
      plateNumber: null,
      driverDetails: null,
      materialDescription: null,
      companyName: null,
      workerCount: null,
      toolsDescription: null,
      toolsPhotoUrl: null,
      entryTime: null,
      exitTime: null,
      details: null,
      activityType: null,
      activityName: null,
      isHeightWork: false,
      villaIds: null,
      supervisorName: null,
      workers: null,
      workPhotoUrl: null,
      createdAt: new Date(),
      ...permit,
    } as Permit;
    this.permitsData.push(newPermit);
    return newPermit;
  }

  async updatePermitStatus(permitId: number, status: string): Promise<Permit | undefined> {
    const permit = this.permitsData.find((item) => item.id === permitId);
    if (!permit) return undefined;
    permit.status = status;
    return permit;
  }

  async updatePermitEntry(permitId: number): Promise<Permit | undefined> {
    const permit = this.permitsData.find((item) => item.id === permitId);
    if (!permit) return undefined;
    permit.status = "approved";
    permit.entryTime = new Date();
    return permit;
  }

  async updatePermitExit(permitId: number): Promise<Permit | undefined> {
    const permit = this.permitsData.find((item) => item.id === permitId);
    if (!permit) return undefined;
    permit.exitTime = new Date();
    return permit;
  }

  async getPermitByPlateNumber(plateNumber: string, projectId: number): Promise<Permit | undefined> {
    return this.byNewest(
      this.permitsData.filter(
        (permit) =>
          permit.projectId === projectId &&
          permit.type === "gate_pass" &&
          permit.plateNumber?.toLowerCase() === plateNumber.toLowerCase(),
      ),
    )[0];
  }

  async suspendAllPermits(projectId: number): Promise<Permit[]> {
    const suspended = this.permitsData.filter(
      (permit) => permit.projectId === projectId && (permit.status === "approved" || permit.status === "pending"),
    );
    suspended.forEach((permit) => {
      permit.status = "suspended";
    });
    return suspended;
  }

  async getManpowerLogs(projectId: number): Promise<ManpowerLog[]> {
    return [...this.manpowerLogsData]
      .filter((log) => log.projectId === projectId)
      .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  }

  async getObservations(projectId: number): Promise<Observation[]> {
    return this.byNewest(this.observationsData.filter((observation) => observation.projectId === projectId));
  }

  async createManpowerLog(log: Partial<ManpowerLog> & { date?: Date }): Promise<ManpowerLog> {
    const newLog = {
      id: this.nextId("manpowerLogs"),
      projectId: log.projectId || 1,
      count: log.count || 0,
      date: log.date || new Date(),
    } as ManpowerLog;
    this.manpowerLogsData.push(newLog);
    return newLog;
  }

  async createObservation(obs: Partial<Observation>): Promise<Observation> {
    const newObservation = {
      id: this.nextId("observations"),
      projectId: obs.projectId || 1,
      content: obs.content || "",
      severity: obs.severity || "info",
      createdAt: new Date(),
    } as Observation;
    this.observationsData.push(newObservation);
    return newObservation;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const newNotification = {
      id: this.nextId("notifications"),
      isRead: false,
      createdAt: new Date(),
      recipientId: null,
      type: "info",
      ...notification,
    } as Notification;
    this.notificationsData.push(newNotification);
    return newNotification;
  }

  async getNotifications(projectId: number, recipientRole?: string): Promise<Notification[]> {
    return this.byNewest(
      this.notificationsData.filter((notification) => {
        if (notification.projectId !== projectId) return false;
        if (recipientRole && notification.recipientRole !== recipientRole) return false;
        return true;
      }),
    );
  }

  async markNotificationRead(notificationId: number): Promise<void> {
    const notification = this.notificationsData.find((item) => item.id === notificationId);
    if (notification) notification.isRead = true;
  }

  async markAllNotificationsRead(projectId: number, recipientRole: string): Promise<void> {
    this.notificationsData
      .filter((notification) => notification.projectId === projectId && notification.recipientRole === recipientRole)
      .forEach((notification) => {
        notification.isRead = true;
      });
  }

  async getActivities(projectId: number): Promise<Activity[]> {
    return this.byNewest(this.activitiesData.filter((activity) => activity.projectId === projectId));
  }

  async createActivity(activity: InsertActivity): Promise<Activity> {
    const newActivity = {
      id: this.nextId("activities"),
      permitId: null,
      teamSize: 0,
      teamMembers: null,
      villaId: null,
      status: "in_progress",
      startDate: new Date(),
      endDate: null,
      createdAt: new Date(),
      ...activity,
    } as Activity;
    this.activitiesData.push(newActivity);
    return newActivity;
  }

  async getRisks(projectId: number): Promise<Risk[]> {
    return this.byNewest(this.risksData.filter((risk) => risk.projectId === projectId));
  }

  async createRisk(risk: InsertRisk): Promise<Risk> {
    const newRisk = {
      id: this.nextId("risks"),
      status: "active",
      createdAt: new Date(),
      ...risk,
    } as Risk;
    this.risksData.push(newRisk);
    return newRisk;
  }

  async getVillas(projectId: number): Promise<Villa[]> {
    return this.villasData.filter((villa) => villa.projectId === projectId);
  }

  async createVilla(villa: InsertVilla): Promise<Villa> {
    const newVilla = {
      id: this.nextId("villas"),
      block: null,
      zone: null,
      villaType: "type1",
      status: "active",
      createdAt: new Date(),
      ...villa,
    } as Villa;
    this.villasData.push(newVilla);
    return newVilla;
  }

  async getSafetyTasks(projectId: number): Promise<SafetyTask[]> {
    return this.byNewest(this.safetyTasksData.filter((task) => task.projectId === projectId));
  }

  async createSafetyTask(task: InsertSafetyTask): Promise<SafetyTask> {
    const newTask = {
      id: this.nextId("safetyTasks"),
      description: null,
      assignedTo: null,
      zone: null,
      status: "pending",
      priority: "medium",
      dueDate: null,
      completedAt: null,
      notes: null,
      createdAt: new Date(),
      ...task,
    } as SafetyTask;
    this.safetyTasksData.push(newTask);
    return newTask;
  }

  async updateSafetyTask(taskId: number, updates: Partial<SafetyTask>): Promise<SafetyTask | undefined> {
    const task = this.safetyTasksData.find((item) => item.id === taskId);
    if (!task) return undefined;
    Object.assign(task, updates);
    return task;
  }

  async getEquipment(projectId: number): Promise<Equipment[]> {
    return this.byNewest(this.equipmentData.filter((item) => item.projectId === projectId));
  }

  async createEquipment(item: InsertEquipment): Promise<Equipment> {
    const newItem = {
      id: this.nextId("equipment"),
      model: null,
      serialNumber: null,
      status: "operational",
      condition: "good",
      location: null,
      zone: null,
      assignedTo: null,
      lastInspectionDate: null,
      nextInspectionDate: null,
      certificationExpiry: null,
      quantity: 1,
      notes: null,
      createdAt: new Date(),
      ...item,
    } as Equipment;
    this.equipmentData.push(newItem);
    return newItem;
  }

  async updateEquipment(equipmentId: number, updates: Partial<Equipment>): Promise<Equipment | undefined> {
    const item = this.equipmentData.find((equipmentItem) => equipmentItem.id === equipmentId);
    if (!item) return undefined;
    Object.assign(item, updates);
    return item;
  }

  async getEntrySchedules(projectId: number, subcontractorId?: number): Promise<EntrySchedule[]> {
    return this.byNewest(
      this.entrySchedulesData.filter((schedule) => {
        if (schedule.projectId !== projectId) return false;
        if (subcontractorId && schedule.subcontractorId !== subcontractorId) return false;
        return true;
      }),
    );
  }

  async createEntrySchedule(schedule: InsertEntrySchedule): Promise<EntrySchedule> {
    const newSchedule = {
      id: this.nextId("entrySchedules"),
      status: "pending",
      notes: null,
      reviewNote: null,
      createdAt: new Date(),
      ...schedule,
    } as EntrySchedule;
    this.entrySchedulesData.push(newSchedule);
    return newSchedule;
  }

  async updateEntryScheduleStatus(scheduleId: number, status: string, reviewNote?: string): Promise<EntrySchedule | undefined> {
    const schedule = this.entrySchedulesData.find((item) => item.id === scheduleId);
    if (!schedule) return undefined;
    schedule.status = status;
    if (reviewNote !== undefined) schedule.reviewNote = reviewNote;
    return schedule;
  }
}

export const storage = process.env.DATABASE_URL ? new DatabaseStorage() : new MemoryStorage();
