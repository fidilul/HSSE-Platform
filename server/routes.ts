import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import type { User } from "@shared/schema";
import { z } from "zod";

function toSafeUser(user: User) {
  const { password: _password, ...safeUser } = user;
  return safeUser;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // === Auth Routes ===
  app.post(api.auth.login.path, async (req, res) => {
    try {
      const { username, password, role } = api.auth.login.input.parse(req.body);
      
      const user = await storage.getUserByUsername(username);
      
      if (!user || user.password !== password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // If a specific role is requested (e.g., from the Main Contractor dropdown), verify it
      if (role && user.role !== role) {
         return res.status(401).json({ message: "Invalid role for this user" });
      }

      res.json(toSafeUser(user));
    } catch (error) {
       res.status(400).json({ message: "Validation error" });
    }
  });

  app.post(api.auth.register.path, async (req, res) => {
    try {
      const userData = api.auth.register.input.parse(req.body);
      const existing = await storage.getUserByUsername(userData.username);
      if (existing) {
        return res.status(400).json({ message: "Username exists" });
      }
      const user = await storage.createUser(userData);
      res.status(201).json(toSafeUser(user));
    } catch (e) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  // === Project Routes ===
  app.get(api.projects.list.path, async (req, res) => {
    const projects = await storage.getProjects();
    res.json(projects);
  });

  app.get(api.projects.get.path, async (req, res) => {
    const project = await storage.getProject(Number(req.params.id));
    if (!project) return res.status(404).json({ message: "Project not found" });
    res.json(project);
  });

  // === Violation Routes ===
  app.get(api.violations.list.path, async (req, res) => {
    const violations = await storage.getViolations(
      req.query.projectId ? Number(req.query.projectId) : undefined,
      req.query.contractorId ? Number(req.query.contractorId) : undefined
    );
    res.json(violations);
  });

  app.post(api.violations.create.path, async (req, res) => {
    try {
      const input = api.violations.create.input.parse(req.body);
      const violation = await storage.createViolation(input);
      res.status(201).json(violation);
    } catch (e) {
      res.status(400).json({ message: "Invalid violation data" });
    }
  });

  // === Permit Routes ===
  app.get(api.permits.list.path, async (req, res) => {
    const permits = await storage.getPermits(
       req.query.projectId ? Number(req.query.projectId) : undefined,
       req.query.subcontractorId ? Number(req.query.subcontractorId) : undefined
    );
    res.json(permits);
  });

  app.post(api.permits.create.path, async (req, res) => {
    try {
      const input = api.permits.create.input.parse(req.body);
      const permit = await storage.createPermit(input);
      res.status(201).json(permit);
    } catch (e) {
      res.status(400).json({ message: "Invalid permit data" });
    }
  });

  // === Stats Routes ===
  app.get(api.stats.manpower.path, async (req, res) => {
    const logs = await storage.getManpowerLogs(Number(req.params.id));
    res.json(logs);
  });

  app.get(api.stats.observations.path, async (req, res) => {
    const obs = await storage.getObservations(Number(req.params.id));
    res.json(obs);
  });

  // === Permit Actions Routes ===
  app.patch(api.permitActions.suspend.path, async (req, res) => {
    try {
      const permitId = Number(req.params.id);
      const permit = await storage.updatePermitStatus(permitId, 'suspended');
      if (!permit) return res.status(404).json({ message: "Permit not found" });

      const roles = ['safety_officer', 'subcontractor', 'project_manager'];
      for (const role of roles) {
        await storage.createNotification({
          projectId: permit.projectId,
          recipientRole: role,
          title: permit.type === 'gate_pass' ? 'Gate Pass Suspended' : 'Work Permit Suspended',
          message: `Permit #${permit.id} (${permit.type === 'gate_pass' ? 'Gate Pass' : 'PTW'}) has been suspended by Safety Manager.`,
          type: 'permit_suspended',
        });
      }

      res.json(permit);
    } catch (e) {
      res.status(400).json({ message: "Failed to suspend permit" });
    }
  });

  app.patch(api.permitActions.reactivate.path, async (req, res) => {
    try {
      const permitId = Number(req.params.id);
      const permit = await storage.updatePermitStatus(permitId, 'approved');
      if (!permit) return res.status(404).json({ message: "Permit not found" });

      const roles = ['safety_officer', 'subcontractor', 'project_manager'];
      for (const role of roles) {
        await storage.createNotification({
          projectId: permit.projectId,
          recipientRole: role,
          title: permit.type === 'gate_pass' ? 'Gate Pass Reactivated' : 'Work Permit Reactivated',
          message: `Permit #${permit.id} (${permit.type === 'gate_pass' ? 'Gate Pass' : 'PTW'}) has been reactivated by Safety Manager.`,
          type: 'permit_reactivated',
        });
      }

      res.json(permit);
    } catch (e) {
      res.status(400).json({ message: "Failed to reactivate permit" });
    }
  });

  app.post(api.permitActions.suspendAll.path, async (req, res) => {
    try {
      const { projectId } = api.permitActions.suspendAll.input.parse(req.body);
      const suspended = await storage.suspendAllPermits(projectId);

      const roles = ['safety_officer', 'subcontractor', 'project_manager'];
      let notifCount = 0;
      for (const role of roles) {
        await storage.createNotification({
          projectId,
          recipientRole: role,
          title: 'All Permits Suspended',
          message: `All active permits (${suspended.length}) have been suspended by Safety Manager due to safety concerns.`,
          type: 'permit_suspended',
        });
        notifCount++;
      }

      res.json({ suspended, notificationsSent: notifCount });
    } catch (e) {
      res.status(400).json({ message: "Failed to suspend permits" });
    }
  });

  // === Gate Security Routes ===
  app.patch(api.gateSecurityActions.approveEntry.path, async (req, res) => {
    try {
      const permitId = Number(req.params.id);
      const permit = await storage.updatePermitEntry(permitId);
      if (!permit) return res.status(404).json({ message: "Permit not found" });
      res.json(permit);
    } catch (e) {
      res.status(400).json({ message: "Failed to approve entry" });
    }
  });

  app.patch(api.gateSecurityActions.recordExit.path, async (req, res) => {
    try {
      const permitId = Number(req.params.id);
      const permit = await storage.updatePermitExit(permitId);
      if (!permit) return res.status(404).json({ message: "Permit not found" });
      res.json(permit);
    } catch (e) {
      res.status(400).json({ message: "Failed to record exit" });
    }
  });

  app.get(api.gateSecurityActions.lookupByPlate.path, async (req, res) => {
    try {
      const plateNumber = req.query.plateNumber as string;
      const projectId = Number(req.query.projectId);
      if (!plateNumber) return res.status(400).json({ message: "Plate number required" });
      const permit = await storage.getPermitByPlateNumber(plateNumber, projectId);
      if (!permit) return res.status(404).json({ message: "No gate pass found for this plate number" });
      res.json(permit);
    } catch (e) {
      res.status(400).json({ message: "Lookup failed" });
    }
  });

  // === Notifications Routes ===
  app.get(api.notifications.list.path, async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : 1;
    const role = req.query.role as string | undefined;
    const notifs = await storage.getNotifications(projectId, role);
    res.json(notifs);
  });

  app.patch(api.notifications.markRead.path, async (req, res) => {
    await storage.markNotificationRead(Number(req.params.id));
    res.json({ success: true });
  });

  app.patch(api.notifications.markAllRead.path, async (req, res) => {
    const { projectId, recipientRole } = api.notifications.markAllRead.input.parse(req.body);
    await storage.markAllNotificationsRead(projectId, recipientRole);
    res.json({ success: true });
  });

  // === Activities Routes ===
  app.get(api.activities.list.path, async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : 1;
    const acts = await storage.getActivities(projectId);
    res.json(acts);
  });

  // === Risk Register Routes ===
  app.get(api.risks.list.path, async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : 1;
    const risks = await storage.getRisks(projectId);
    res.json(risks);
  });

  // === Villas Routes ===
  app.get(api.villas.list.path, async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : 1;
    const villaList = await storage.getVillas(projectId);
    res.json(villaList);
  });

  // === Safety Tasks Routes ===
  app.get(api.safetyTasks.list.path, async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : 1;
    const tasks = await storage.getSafetyTasks(projectId);
    res.json(tasks);
  });

  app.post(api.safetyTasks.create.path, async (req, res) => {
    try {
      const data = { ...req.body };
      if (data.dueDate && typeof data.dueDate === "string") data.dueDate = new Date(data.dueDate);
      if (data.completedAt && typeof data.completedAt === "string") data.completedAt = new Date(data.completedAt);
      const task = await storage.createSafetyTask(data);
      res.status(201).json(task);
    } catch (e: any) {
      console.error("Error creating safety task:", e?.message || e);
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.patch("/api/safety-tasks/:id", async (req, res) => {
    const taskId = Number(req.params.id);
    const data = { ...req.body };
    if (data.dueDate && typeof data.dueDate === "string") data.dueDate = new Date(data.dueDate);
    if (data.completedAt && typeof data.completedAt === "string") data.completedAt = new Date(data.completedAt);
    const updated = await storage.updateSafetyTask(taskId, data);
    if (!updated) return res.status(404).json({ message: "Task not found" });
    res.json(updated);
  });

  // === Equipment Routes ===
  app.get(api.equipment.list.path, async (req, res) => {
    const projectId = req.query.projectId ? Number(req.query.projectId) : 1;
    const items = await storage.getEquipment(projectId);
    res.json(items);
  });

  app.post(api.equipment.create.path, async (req, res) => {
    try {
      const data = { ...req.body };
      if (data.lastInspectionDate && typeof data.lastInspectionDate === "string") data.lastInspectionDate = new Date(data.lastInspectionDate);
      if (data.nextInspectionDate && typeof data.nextInspectionDate === "string") data.nextInspectionDate = new Date(data.nextInspectionDate);
      if (data.certificationExpiry && typeof data.certificationExpiry === "string") data.certificationExpiry = new Date(data.certificationExpiry);
      const item = await storage.createEquipment(data);
      res.status(201).json(item);
    } catch (e: any) {
      console.error("Error creating equipment:", e?.message || e);
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.patch("/api/equipment/:id", async (req, res) => {
    const equipmentId = Number(req.params.id);
    const data = { ...req.body };
    if (data.lastInspectionDate && typeof data.lastInspectionDate === "string") data.lastInspectionDate = new Date(data.lastInspectionDate);
    if (data.nextInspectionDate && typeof data.nextInspectionDate === "string") data.nextInspectionDate = new Date(data.nextInspectionDate);
    if (data.certificationExpiry && typeof data.certificationExpiry === "string") data.certificationExpiry = new Date(data.certificationExpiry);
    const updated = await storage.updateEquipment(equipmentId, data);
    if (!updated) return res.status(404).json({ message: "Equipment not found" });
    res.json(updated);
  });

  // === Entry Schedules ===
  app.get("/api/entry-schedules", async (req, res) => {
    try {
      const projectId = parseInt(req.query.projectId as string) || 1;
      const subcontractorId = req.query.subcontractorId ? parseInt(req.query.subcontractorId as string) : undefined;
      const schedules = await storage.getEntrySchedules(projectId, subcontractorId);
      res.json(schedules);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch entry schedules" });
    }
  });

  app.post("/api/entry-schedules", async (req, res) => {
    try {
      const schedule = await storage.createEntrySchedule(req.body);
      res.json(schedule);
    } catch (err) {
      res.status(500).json({ message: "Failed to create entry schedule" });
    }
  });

  app.patch("/api/entry-schedules/:id/status", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status, reviewNote } = req.body;
      const updated = await storage.updateEntryScheduleStatus(id, status, reviewNote);
      if (!updated) return res.status(404).json({ message: "Schedule not found" });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update schedule status" });
    }
  });

  // === Seed Data ===
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const projects = await storage.getProjects();
  const existingActivities = await storage.getActivities(1);
  const needsNewSeed = existingActivities.length === 0;
  if (projects.length === 0) {
    const mainProject = await storage.createProject({
      name: "Dar Al Sadan",
      status: "active",
      location: "Riyadh, Saudi Arabia",
      imageUrl: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?q=80&w=1000&auto=format&fit=crop"
    });

    await storage.createProject({
      name: "Al Narjis Compound",
      status: "locked", 
      location: "Riyadh",
      imageUrl: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?q=80&w=1000&auto=format&fit=crop"
    });

    const pmUser = await storage.createUser({
      username: "pm_user",
      password: "123",
      role: "project_manager",
      isMainContractor: true
    });

    await storage.createUser({
      username: "safety_manager",
      password: "123",
      role: "safety_manager",
      isMainContractor: true
    });

    const soUser = await storage.createUser({
      username: "safety_officer",
      password: "123",
      role: "safety_officer",
      isMainContractor: true
    });

    const subUser = await storage.createUser({
      username: "sub_user",
      password: "123",
      role: "subcontractor",
      isMainContractor: false,
      companyName: "ElectroMech Co."
    });

    await storage.createUser({
      username: "gate_guard",
      password: "123",
      role: "gate_security",
      isMainContractor: true
    });

    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const counts = [120, 135, 145, 128, 152, 140, 148];
      await storage.createManpowerLog({ projectId: mainProject.id, count: counts[6 - i], date });
    }

    const observationData = [
      { content: "Scaffolding at Block C needs inspection.", severity: "warning" },
      { content: "Fire extinguisher missing at Level 3, Zone B.", severity: "critical" },
      { content: "PPE compliance is excellent in Zone A today.", severity: "info" },
      { content: "Electrical wiring exposed near staircase Block D.", severity: "critical" },
      { content: "Housekeeping improved at material storage area.", severity: "info" },
      { content: "Safety signage missing at excavation site.", severity: "warning" },
      { content: "Emergency exit blocked by stored materials.", severity: "critical" },
      { content: "First aid kit fully stocked at site office.", severity: "info" },
    ];
    for (const obs of observationData) {
      await storage.createObservation({ projectId: mainProject.id, ...obs });
    }

    const violationData = [
      { type: "ppe", description: "Workers not wearing helmets in Zone A", fineAmount: 500, status: "open" },
      { type: "height", description: "No harness while working on scaffolding Level 5", fineAmount: 1000, status: "open" },
      { type: "electrical", description: "Exposed live wires near water source", fineAmount: 1500, status: "rectified" },
      { type: "housekeeping", description: "Debris blocking emergency exit path", fineAmount: 300, status: "open" },
      { type: "ppe", description: "Missing safety goggles during welding", fineAmount: 500, status: "closed" },
      { type: "height", description: "Guardrails removed from 4th floor opening", fineAmount: 2000, status: "open" },
      { type: "ppe", description: "No reflective vest during night shift", fineAmount: 250, status: "rectified" },
      { type: "electrical", description: "Overloaded power strip in site office", fineAmount: 400, status: "closed" },
      { type: "housekeeping", description: "Oil spill not cleaned near machinery area", fineAmount: 350, status: "open" },
      { type: "ppe", description: "Workers without ear protection near compressor", fineAmount: 300, status: "open" },
      { type: "height", description: "Ladder not secured on wet surface", fineAmount: 800, status: "rectified" },
      { type: "electrical", description: "Junction box left open in rain", fineAmount: 600, status: "open" },
    ];
    for (const v of violationData) {
      await storage.createViolation({
        projectId: mainProject.id,
        subcontractorId: subUser.id,
        reportedBy: soUser.id,
        ...v,
      });
    }

    const permitData = [
      { type: "gate_pass" as const, status: "approved", vehicleType: "Truck", plateNumber: "KSA-1234", driverDetails: "Ahmed Ali", materialDescription: "Cement Bags x50" },
      { type: "gate_pass" as const, status: "pending", vehicleType: "Pickup", plateNumber: "KSA-5678", driverDetails: "Khalid Nasser", materialDescription: "Steel Rebars 12mm" },
      { type: "ptw" as const, status: "approved", details: "Hot work welding at Level 3, Block A. Fire watch assigned." },
      { type: "ptw" as const, status: "pending", details: "Confined space entry for pipeline inspection at basement." },
      { type: "ptw" as const, status: "rejected", details: "Working at height on rooftop without proper anchor points." },
      { type: "gate_pass" as const, status: "approved", vehicleType: "Crane", plateNumber: "KSA-9012", driverDetails: "Saeed Mohammed", materialDescription: "Precast panels x8" },
      { type: "ptw" as const, status: "approved", details: "Electrical isolation for panel replacement at substation." },
      { type: "gate_pass" as const, status: "rejected", vehicleType: "Truck", plateNumber: "KSA-3456", driverDetails: "Omar Hassan", materialDescription: "Timber formwork" },
    ];
    for (const p of permitData) {
      await storage.createPermit({
        projectId: mainProject.id,
        subcontractorId: subUser.id,
        ...p,
      });
    }

  }

  // Seed new tables (villas, activities, risks) if they don't exist yet
  if (needsNewSeed) {
    const mainProjectId = 1;

    const blockDefs: { block: string; zone: string; count: number; villaType: string }[] = [
      { block: "1", zone: "2", count: 42, villaType: "type1" },
      { block: "2", zone: "2", count: 42, villaType: "type1" },
      { block: "3", zone: "2", count: 42, villaType: "type2" },
      { block: "4", zone: "1", count: 26, villaType: "type1" },
      { block: "5", zone: "1", count: 26, villaType: "type1" },
      { block: "6", zone: "1", count: 15, villaType: "type1" },
      { block: "7", zone: "1", count: 19, villaType: "type2" },
      { block: "8", zone: "4", count: 22, villaType: "type1" },
      { block: "9", zone: "4", count: 24, villaType: "type1" },
      { block: "10", zone: "4", count: 22, villaType: "type2" },
      { block: "11", zone: "4", count: 20, villaType: "type1" },
      { block: "12", zone: "4", count: 18, villaType: "type1" },
      { block: "13", zone: "3", count: 18, villaType: "type1" },
      { block: "14", zone: "3", count: 20, villaType: "type2" },
      { block: "15", zone: "3", count: 22, villaType: "type1" },
      { block: "16", zone: "3", count: 20, villaType: "type1" },
      { block: "17", zone: "3", count: 18, villaType: "type1" },
      { block: "18", zone: "3", count: 22, villaType: "type2" },
    ];

    const createdVillas: any[] = [];
    for (const bd of blockDefs) {
      for (let i = 1; i <= bd.count; i++) {
        const unitNum = `${bd.block}-${String(i).padStart(3, "0")}`;
        const villa = await storage.createVilla({
          projectId: mainProjectId,
          unitNumber: unitNum,
          block: bd.block,
          zone: bd.zone,
          villaType: bd.villaType,
        });
        createdVillas.push(villa);
      }
    }

    const contractors = ["Alpha Construction", "ElectroMech Co.", "CoolAir Systems", "WaterShield LLC", "Beta Electrical", "GroundWorks Inc.", "HeavyLift Corp.", "WeldPro Services", "PaintPro LLC"];
    const engineers = ["Eng. Mohammed Al-Harbi", "Eng. Sarah Ali", "Eng. Abdulaziz Nasser", "Eng. Khalid Saud", "Eng. Nora Fahd", "Eng. Ahmed Yousef", "Eng. Faisal Omar", "Eng. Hamad Turki"];
    const actTypes = ["hot_work", "cold_work", "confined_space", "height_work", "excavation", "electrical", "lifting"];
    const actNames: Record<string, string[]> = {
      hot_work: ["Welding - Steel Framing", "Gas Line Welding", "Steel Cutting & Welding", "Pipe Welding", "Metal Fabrication"],
      cold_work: ["HVAC Duct Installation", "Plumbing Cold Work", "Concrete Pouring", "Tiling Work", "Plastering"],
      confined_space: ["Pipeline Inspection", "Sewer Line Inspection", "Underground Tank Entry", "Manhole Work", "Duct Inspection"],
      height_work: ["Rooftop Waterproofing", "Scaffold Erection", "Exterior Painting at Height", "Window Installation at Height", "Roof Insulation"],
      excavation: ["Foundation Digging", "Trench Excavation", "Drainage Channel", "Pool Excavation", "Utility Trench"],
      electrical: ["Electrical Panel Installation", "Fire Alarm Wiring", "Main Switchgear Install", "Lighting Installation", "Cable Tray Work"],
      lifting: ["Crane Lifting - Precast Panels", "Tower Crane Assembly", "Material Hoisting", "Steel Beam Lifting", "AC Unit Placement"],
    };
    const workerNames = ["Ahmad", "Khalid", "Faisal", "Omar", "Nasser", "Yousif", "Tariq", "Hassan", "Sami", "Zaid", "Majed", "Sultan", "Bandar", "Fahad", "Rami", "Ali", "Saeed", "Mansour", "Hani", "Turki", "Waleed", "Badr", "Saleh", "Rashid", "Hamad", "Ibrahim", "Saad", "Mazen", "Adel", "Nawaf"];
    const statuses = ["in_progress", "in_progress", "in_progress", "in_progress", "completed", "completed", "on_hold", "suspended"];

    let villaIdx = 0;
    for (const bd of blockDefs) {
      const numActs = Math.max(2, Math.floor(bd.count / 5));
      for (let a = 0; a < numActs; a++) {
        const actType = actTypes[(villaIdx + a) % actTypes.length];
        const names = actNames[actType];
        const teamSize = 3 + Math.floor(Math.random() * 8);
        const members = [];
        for (let w = 0; w < teamSize; w++) members.push(workerNames[(villaIdx + a + w) % workerNames.length]);

        await storage.createActivity({
          projectId: mainProjectId,
          name: names[a % names.length],
          activityType: actType,
          contractor: contractors[(villaIdx + a) % contractors.length],
          engineer: engineers[(villaIdx + a) % engineers.length],
          teamSize,
          teamMembers: members.join(", "),
          villaId: createdVillas[villaIdx + a]?.id,
          status: statuses[Math.floor(Math.random() * statuses.length)],
        });
      }
      villaIdx += bd.count;
    }

    const riskData = [
      { activityType: "hot_work", riskDescription: "Fire hazard from sparks and molten metal during welding operations", severity: "high", likelihood: "possible", mitigationMeasures: "Fire watch assigned, fire extinguishers within 10m, hot work permit required, combustibles removed from area", status: "active" },
      { activityType: "hot_work", riskDescription: "Burns and eye injury from arc flash and UV radiation", severity: "high", likelihood: "likely", mitigationMeasures: "Welding masks, leather gloves, fire-resistant clothing mandatory", status: "active" },
      { activityType: "electrical", riskDescription: "Electrocution risk from live circuits during panel installation", severity: "critical", likelihood: "possible", mitigationMeasures: "LOTO procedures enforced, insulated tools required, qualified electricians only", status: "active" },
      { activityType: "electrical", riskDescription: "Arc flash causing severe burns during switchgear work", severity: "critical", likelihood: "unlikely", mitigationMeasures: "Arc flash analysis completed, proper PPE rating selected, safe work boundaries marked", status: "active" },
      { activityType: "height_work", riskDescription: "Fall from height during scaffold work and rooftop activities", severity: "critical", likelihood: "possible", mitigationMeasures: "Full body harness mandatory, guardrails installed, scaffold inspection daily, safety nets deployed", status: "active" },
      { activityType: "height_work", riskDescription: "Falling objects injuring workers below elevated work areas", severity: "high", likelihood: "likely", mitigationMeasures: "Toe boards on all platforms, tool tethering, exclusion zones below, hard hats mandatory", status: "active" },
      { activityType: "confined_space", riskDescription: "Oxygen deficiency and toxic gas exposure in enclosed spaces", severity: "critical", likelihood: "possible", mitigationMeasures: "Atmospheric monitoring continuous, ventilation fans running, rescue team standby, entry permit required", status: "active" },
      { activityType: "confined_space", riskDescription: "Entrapment in underground tanks and pipelines", severity: "high", likelihood: "unlikely", mitigationMeasures: "Communication system in place, rescue plan documented, attendant always present", status: "active" },
      { activityType: "excavation", riskDescription: "Trench collapse and soil cave-in during digging", severity: "critical", likelihood: "possible", mitigationMeasures: "Shoring and trench boxes used, soil classification done, excavation >1.2m requires sloping", status: "active" },
      { activityType: "excavation", riskDescription: "Striking underground utilities (gas, electrical, water)", severity: "high", likelihood: "possible", mitigationMeasures: "Underground utility survey completed, hand digging near utilities, utility maps reviewed", status: "mitigated" },
      { activityType: "lifting", riskDescription: "Crane tip-over or load drop during heavy lifting operations", severity: "critical", likelihood: "unlikely", mitigationMeasures: "Lift plan approved, ground bearing assessed, outriggers fully extended, wind speed monitored", status: "active" },
      { activityType: "lifting", riskDescription: "Workers in swing radius struck by suspended load", severity: "high", likelihood: "possible", mitigationMeasures: "Exclusion zone enforced, signal person assigned, two-way radio communication", status: "active" },
      { activityType: "cold_work", riskDescription: "Manual handling injuries during plumbing and HVAC installation", severity: "medium", likelihood: "likely", mitigationMeasures: "Mechanical aids provided, team lifting for heavy items, proper lifting techniques training", status: "active" },
      { activityType: "cold_work", riskDescription: "Slip and trip hazards from wet surfaces and materials", severity: "low", likelihood: "possible", mitigationMeasures: "Housekeeping program enforced, non-slip footwear, materials stored properly", status: "mitigated" },
    ];
    for (const r of riskData) {
      await storage.createRisk({ projectId: mainProjectId, ...r });
    }

  }

  // Seed Safety Tasks independently
  const existingTasks = await storage.getSafetyTasks(1);
  if (existingTasks.length === 0) {
    const mainProjectId = 1;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const nextWeek = new Date(today); nextWeek.setDate(nextWeek.getDate() + 7);
    const nextMonth = new Date(today); nextMonth.setMonth(nextMonth.getMonth() + 1);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);

    const safetyTasksData = [
      { title: "Morning Safety Briefing", description: "Conduct daily toolbox talk with all work crews covering today's hazards and safety precautions", frequency: "daily", category: "meeting", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "completed", priority: "high", dueDate: today, completedAt: today },
      { title: "PPE Compliance Inspection", description: "Verify all workers on site are wearing required PPE: hard hats, safety vests, safety boots, gloves", frequency: "daily", category: "inspection", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "in_progress", priority: "high", dueDate: today },
      { title: "Scaffold Daily Check", description: "Inspect all active scaffolds for stability, guardrails, toe boards, and access ladders", frequency: "daily", category: "inspection", assignedTo: "Khalid Omar", zone: "2", status: "pending", priority: "critical", dueDate: today },
      { title: "Fire Extinguisher Availability Check", description: "Verify fire extinguishers are in place at all hot work locations and accessible", frequency: "daily", category: "equipment", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "high", dueDate: today },
      { title: "Excavation Safety Inspection", description: "Check all open excavations for shoring, barriers, signage, and safe access points", frequency: "daily", category: "inspection", assignedTo: "Khalid Omar", zone: "3", status: "pending", priority: "critical", dueDate: today },
      { title: "Housekeeping Walkthrough", description: "Ensure all work areas are clean, materials stored properly, walkways clear of obstacles", frequency: "daily", category: "inspection", assignedTo: "John Smith", zone: "2", status: "overdue", priority: "medium", dueDate: yesterday },
      { title: "Hot Work Permit Verification", description: "Verify all hot work activities have valid permits and fire watch personnel assigned", frequency: "daily", category: "documentation", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "completed", priority: "high", dueDate: today, completedAt: today },
      { title: "Daily Safety Log Entry", description: "Record all safety activities, incidents, near-misses, and observations in the daily log", frequency: "daily", category: "documentation", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "medium", dueDate: today },
      { title: "Crane Pre-Operation Check", description: "Verify crane daily inspection checklist completed by operator before lifting operations begin", frequency: "daily", category: "equipment", assignedTo: "Khalid Omar", zone: "4", status: "pending", priority: "critical", dueDate: today },
      { title: "First Aid Kit Inspection", description: "Check all first aid stations are fully stocked and accessible", frequency: "daily", category: "equipment", assignedTo: "John Smith", zone: "3", status: "completed", priority: "medium", dueDate: today, completedAt: today },
      { title: "Weekly Safety Committee Meeting", description: "Chair weekly safety meeting with all zone supervisors, review incidents, near-misses, and corrective actions", frequency: "weekly", category: "meeting", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "high", dueDate: nextWeek },
      { title: "Electrical Installation Audit", description: "Audit all temporary electrical installations, panel boards, and cable routing for compliance", frequency: "weekly", category: "audit", assignedTo: "Khalid Omar", zone: "2", status: "in_progress", priority: "high", dueDate: nextWeek },
      { title: "Emergency Evacuation Drill", description: "Conduct emergency evacuation drill for all zones, verify assembly points and head counts", frequency: "weekly", category: "training", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "critical", dueDate: nextWeek },
      { title: "Lifting Equipment Inspection", description: "Inspect all slings, shackles, chains, and lifting accessories for wear and certification validity", frequency: "weekly", category: "equipment", assignedTo: "Khalid Omar", zone: "4", status: "pending", priority: "high", dueDate: nextWeek },
      { title: "Safety Signage Review", description: "Verify all safety signs, barricades, and warning tapes are in place and readable across all zones", frequency: "weekly", category: "inspection", assignedTo: "John Smith", zone: "3", status: "pending", priority: "medium", dueDate: nextWeek },
      { title: "Incident Investigation Follow-up", description: "Review all open incident reports and verify corrective actions have been implemented", frequency: "weekly", category: "documentation", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "high", dueDate: nextWeek },
      { title: "Contractor Safety Performance Review", description: "Evaluate each contractor's safety compliance, violation history, and corrective action status", frequency: "weekly", category: "audit", assignedTo: "Khalid Omar", zone: "2", status: "pending", priority: "medium", dueDate: nextWeek },
      { title: "Working at Height Equipment Check", description: "Inspect all harnesses, lanyards, anchor points, and fall arrest systems", frequency: "weekly", category: "equipment", assignedTo: "John Smith", zone: "3", status: "overdue", priority: "critical", dueDate: yesterday },
      { title: "Confined Space Permit Review", description: "Review and validate all confined space entry permits, rescue plans, and atmospheric test records", frequency: "weekly", category: "documentation", assignedTo: "Khalid Omar", zone: "4", status: "pending", priority: "high", dueDate: nextWeek },
      { title: "New Worker Safety Orientation", description: "Conduct safety induction for all new workers entering the site this week", frequency: "weekly", category: "training", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "completed", priority: "high", dueDate: today, completedAt: today },
      { title: "Comprehensive Site Safety Audit", description: "Full site safety audit covering all zones, documenting compliance levels and creating action items", frequency: "monthly", category: "audit", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "critical", dueDate: nextMonth },
      { title: "Safety Training Program Update", description: "Review and update safety training materials, schedule refresher courses for all workers", frequency: "monthly", category: "training", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "high", dueDate: nextMonth },
      { title: "Fire Protection Systems Inspection", description: "Full inspection of all fire alarm systems, fire suppression equipment, and emergency lighting", frequency: "monthly", category: "equipment", assignedTo: "Khalid Omar", zone: "2", status: "in_progress", priority: "critical", dueDate: nextMonth },
      { title: "Environmental Compliance Check", description: "Verify waste disposal procedures, dust control measures, and noise level compliance", frequency: "monthly", category: "audit", assignedTo: "John Smith", zone: "3", status: "pending", priority: "medium", dueDate: nextMonth },
      { title: "Safety KPI Report Generation", description: "Compile monthly safety statistics: incident rates, near-miss reports, violation trends, and safety scores", frequency: "monthly", category: "documentation", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "high", dueDate: nextMonth },
      { title: "Emergency Response Plan Review", description: "Review and update emergency response plan, verify emergency contact lists, and test communication systems", frequency: "monthly", category: "documentation", assignedTo: "Khalid Omar", zone: "4", status: "pending", priority: "high", dueDate: nextMonth },
      { title: "Subcontractor Safety Meeting", description: "Monthly safety coordination meeting with all subcontractor safety representatives", frequency: "monthly", category: "meeting", assignedTo: "Ahmed Al-Sayed", zone: "1", status: "pending", priority: "high", dueDate: nextMonth },
      { title: "PPE Inventory and Replacement", description: "Monthly inventory check of all PPE stock, order replacements, and distribute to workers as needed", frequency: "monthly", category: "equipment", assignedTo: "John Smith", zone: "3", status: "pending", priority: "medium", dueDate: nextMonth },
    ];
    for (const t of safetyTasksData) {
      await storage.createSafetyTask({ projectId: mainProjectId, ...t });
    }
  }

  // Seed Equipment independently
  const existingEquipment = await storage.getEquipment(1);
  if (existingEquipment.length === 0) {
    const mainProjectId = 1;
    const now = new Date();
    const daysAgo = (d: number) => { const dt = new Date(now); dt.setDate(dt.getDate() - d); return dt; };
    const daysFromNow = (d: number) => { const dt = new Date(now); dt.setDate(dt.getDate() + d); return dt; };
    const monthsFromNow = (m: number) => { const dt = new Date(now); dt.setMonth(dt.getMonth() + m); return dt; };

    const equipmentData = [
      { name: "Tower Crane TC-7030", type: "crane", model: "Liebherr 7030", serialNumber: "TC-2024-001", status: "operational", condition: "good", location: "Main Building Area", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(5), nextInspectionDate: daysFromNow(25), certificationExpiry: monthsFromNow(8), quantity: 1 },
      { name: "Mobile Crane 50T", type: "crane", model: "Tadano GR-500EXL", serialNumber: "MC-2024-002", status: "operational", condition: "good", location: "Zone 2 Staging", zone: "2", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(10), nextInspectionDate: daysFromNow(20), certificationExpiry: monthsFromNow(6), quantity: 1 },
      { name: "CAT 320 Excavator", type: "excavator", model: "Caterpillar 320F", serialNumber: "EX-2024-003", status: "operational", condition: "good", location: "Excavation Area Block 5", zone: "2", assignedTo: "Beta Electrical", lastInspectionDate: daysAgo(3), nextInspectionDate: daysFromNow(27), certificationExpiry: monthsFromNow(10), quantity: 1 },
      { name: "Komatsu Excavator", type: "excavator", model: "Komatsu PC200", serialNumber: "EX-2024-004", status: "under_maintenance", condition: "fair", location: "Maintenance Yard", zone: "3", assignedTo: "Gamma Plumbing", lastInspectionDate: daysAgo(15), nextInspectionDate: daysFromNow(1), certificationExpiry: monthsFromNow(4), quantity: 1, notes: "Hydraulic system repair in progress" },
      { name: "Wheel Loader L150", type: "loader", model: "Volvo L150H", serialNumber: "LD-2024-005", status: "operational", condition: "good", location: "Material Storage Area", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(7), nextInspectionDate: daysFromNow(23), certificationExpiry: monthsFromNow(9), quantity: 1 },
      { name: "Backhoe Loader", type: "loader", model: "JCB 3CX", serialNumber: "LD-2024-006", status: "idle", condition: "good", location: "Parking Area", zone: "4", assignedTo: "Gamma Plumbing", lastInspectionDate: daysAgo(20), nextInspectionDate: daysFromNow(10), certificationExpiry: monthsFromNow(7), quantity: 1 },
      { name: "Generator 500KVA", type: "generator", model: "Cummins C500D5", serialNumber: "GN-2024-007", status: "operational", condition: "good", location: "Power Distribution Zone 1", zone: "1", assignedTo: "Beta Electrical", lastInspectionDate: daysAgo(2), nextInspectionDate: daysFromNow(28), certificationExpiry: monthsFromNow(11), quantity: 2 },
      { name: "Generator 250KVA", type: "generator", model: "Perkins 250", serialNumber: "GN-2024-008", status: "operational", condition: "fair", location: "Power Distribution Zone 3", zone: "3", assignedTo: "Beta Electrical", lastInspectionDate: daysAgo(12), nextInspectionDate: daysFromNow(18), certificationExpiry: monthsFromNow(3), quantity: 1 },
      { name: "Generator 100KVA (Backup)", type: "generator", model: "CAT DE100", serialNumber: "GN-2024-009", status: "idle", condition: "good", location: "Emergency Power Station", zone: "2", assignedTo: "Beta Electrical", lastInspectionDate: daysAgo(8), nextInspectionDate: daysFromNow(22), certificationExpiry: monthsFromNow(5), quantity: 1 },
      { name: "Air Compressor 250CFM", type: "compressor", model: "Atlas Copco XAS 250", serialNumber: "CP-2024-010", status: "operational", condition: "good", location: "Pneumatic Tools Station", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(6), nextInspectionDate: daysFromNow(24), certificationExpiry: monthsFromNow(8), quantity: 2 },
      { name: "Scaffolding Set - Zone 1", type: "scaffolding", model: "Layher Allround", serialNumber: "SC-2024-011", status: "operational", condition: "good", location: "Block 1-4 Facade", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(1), nextInspectionDate: daysFromNow(6), certificationExpiry: monthsFromNow(12), quantity: 45, notes: "45 sets deployed across Zone 1 blocks" },
      { name: "Scaffolding Set - Zone 2", type: "scaffolding", model: "Layher Allround", serialNumber: "SC-2024-012", status: "operational", condition: "fair", location: "Block 5-9 Interior", zone: "2", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(3), nextInspectionDate: daysFromNow(4), certificationExpiry: monthsFromNow(12), quantity: 60, notes: "60 sets across Zone 2" },
      { name: "Scaffolding Set - Zone 3", type: "scaffolding", model: "Cuplock System", serialNumber: "SC-2024-013", status: "under_maintenance", condition: "poor", location: "Maintenance Yard", zone: "3", assignedTo: "Gamma Plumbing", lastInspectionDate: daysAgo(30), nextInspectionDate: daysAgo(2), certificationExpiry: monthsFromNow(1), quantity: 30, notes: "Multiple components need replacement" },
      { name: "Concrete Mixer Truck", type: "concrete_mixer", model: "Schwing Stetter AM 9C", serialNumber: "CM-2024-014", status: "operational", condition: "good", location: "Batching Plant", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(4), nextInspectionDate: daysFromNow(26), certificationExpiry: monthsFromNow(7), quantity: 2 },
      { name: "Concrete Pump Truck", type: "pump", model: "Putzmeister BSF 36", serialNumber: "PM-2024-015", status: "operational", condition: "good", location: "Active Pouring Area", zone: "2", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(5), nextInspectionDate: daysFromNow(25), certificationExpiry: monthsFromNow(9), quantity: 1 },
      { name: "Welding Machines Set", type: "welding_machine", model: "Lincoln Electric", serialNumber: "WM-2024-016", status: "operational", condition: "good", location: "Steel Workshop", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(7), nextInspectionDate: daysFromNow(23), certificationExpiry: monthsFromNow(6), quantity: 8 },
      { name: "Welding Machine (Spare)", type: "welding_machine", model: "Miller XMT 350", serialNumber: "WM-2024-017", status: "out_of_service", condition: "needs_repair", location: "Maintenance Yard", zone: "3", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(45), nextInspectionDate: daysAgo(15), certificationExpiry: daysAgo(10), quantity: 2, notes: "Transformer burnt, awaiting replacement parts" },
      { name: "Forklift 3T", type: "forklift", model: "Toyota 8FD30", serialNumber: "FL-2024-018", status: "operational", condition: "good", location: "Material Storage", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(3), nextInspectionDate: daysFromNow(27), certificationExpiry: monthsFromNow(10), quantity: 2 },
      { name: "Forklift 5T", type: "forklift", model: "Hyster H50FT", serialNumber: "FL-2024-019", status: "operational", condition: "fair", location: "Heavy Material Yard", zone: "4", assignedTo: "Gamma Plumbing", lastInspectionDate: daysAgo(10), nextInspectionDate: daysFromNow(20), certificationExpiry: monthsFromNow(5), quantity: 1 },
      { name: "Dump Trucks", type: "dump_truck", model: "Hino 500", serialNumber: "DT-2024-020", status: "operational", condition: "good", location: "Haulage Route", zone: "2", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(6), nextInspectionDate: daysFromNow(24), certificationExpiry: monthsFromNow(8), quantity: 4 },
      { name: "Water Pump Station", type: "pump", model: "Grundfos CR 32-4", serialNumber: "WP-2024-021", status: "operational", condition: "good", location: "Dewatering Point Zone 3", zone: "3", assignedTo: "Gamma Plumbing", lastInspectionDate: daysAgo(4), nextInspectionDate: daysFromNow(26), certificationExpiry: monthsFromNow(11), quantity: 3 },
      { name: "Fire Extinguisher Sets", type: "safety_equipment", model: "Various", serialNumber: "FE-2024-022", status: "operational", condition: "good", location: "All Zones", zone: "1", assignedTo: "Safety Department", lastInspectionDate: daysAgo(2), nextInspectionDate: daysFromNow(28), certificationExpiry: monthsFromNow(6), quantity: 120, notes: "120 units across all zones - monthly inspection required" },
      { name: "Fall Protection Harness Kit", type: "safety_equipment", model: "3M DBI-SALA", serialNumber: "FP-2024-023", status: "operational", condition: "good", location: "PPE Store", zone: "1", assignedTo: "Safety Department", lastInspectionDate: daysAgo(7), nextInspectionDate: daysFromNow(23), certificationExpiry: monthsFromNow(9), quantity: 50 },
      { name: "SCBA Breathing Apparatus", type: "safety_equipment", model: "Drager PSS 5000", serialNumber: "BA-2024-024", status: "operational", condition: "good", location: "Emergency Response Station", zone: "2", assignedTo: "Safety Department", lastInspectionDate: daysAgo(5), nextInspectionDate: daysFromNow(25), certificationExpiry: monthsFromNow(4), quantity: 10 },
      { name: "Power Drill Set", type: "power_tools", model: "Hilti TE 6-A36", serialNumber: "PT-2024-025", status: "operational", condition: "good", location: "Tool Store Zone 1", zone: "1", assignedTo: "Alpha Construction", lastInspectionDate: daysAgo(10), nextInspectionDate: daysFromNow(20), certificationExpiry: monthsFromNow(12), quantity: 15 },
    ];
    for (const eq of equipmentData) {
      await storage.createEquipment({ projectId: mainProjectId, ...eq });
    }
  }
}
