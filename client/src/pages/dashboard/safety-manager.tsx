import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useManpowerStats, useObservations } from "@/hooks/use-stats";
import { useViolations } from "@/hooks/use-violations";
import { usePermits } from "@/hooks/use-permits";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, fetchJson, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { api } from "@shared/routes";
import type { Activity as ActivityType, Risk, Villa, Equipment, Permit } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { CollapsiblePanel } from "@/components/collapsible-panel";
import { DashboardError } from "@/components/dashboard-error";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, AlertTriangle, ClipboardList, ShieldCheck, FileText, Truck, Clock, CheckCircle2, XCircle, AlertCircle, Activity, Check, X, Ban, ShieldOff, HardHat, Flame, Zap, Mountain, ChevronsUp, Box, Wrench, Eye, Home, Building2, ChevronDown, ChevronRight, MapPin, Layers, Plus, Package, Settings, CircleDot, Timer, Calendar, ChevronsUpDown } from "lucide-react";
import { motion } from "framer-motion";

const PROJECT_ID = 1;

export default function SafetyManagerDashboard() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { data: manpower, isLoading: loadingManpower, isError: manpowerError } = useManpowerStats(PROJECT_ID);
  const { data: observations, isLoading: loadingObs, isError: observationsError } = useObservations(PROJECT_ID);
  const { data: violations, isLoading: loadingViolations, isError: violationsError } = useViolations(PROJECT_ID);
  const { data: permits, isLoading: loadingPermits, isError: permitsError } = usePermits(PROJECT_ID);

  const { data: equipmentData, isLoading: loadingEquipment, isError: equipmentError } = useQuery<Equipment[]>({
    queryKey: [api.equipment.list.path, PROJECT_ID],
    queryFn: async () => fetchJson(`${api.equipment.list.path}?projectId=${PROJECT_ID}`, api.equipment.list.responses[200]),
  });

  const createEquipmentMutation = useMutation({
    mutationFn: async (item: any) => {
      const res = await apiRequest("POST", api.equipment.create.path, item);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.equipment.list.path, PROJECT_ID] });
      toast({ title: t("equipment_added") });
      setShowAddEquipment(false);
      setNewEquipment({ name: "", type: "crane", model: "", serialNumber: "", status: "operational", condition: "good", location: "", zone: "", assignedTo: "", quantity: 1 });
    },
  });

  const updateEquipmentMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<Equipment> }) => {
      const res = await apiRequest("PATCH", `/api/equipment/${id}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.equipment.list.path, PROJECT_ID] });
      toast({ title: t("equipment_updated") });
    },
  });

  const { data: activitiesData, isLoading: loadingActivities, isError: activitiesError } = useQuery<ActivityType[]>({ queryKey: [api.activities.list.path, PROJECT_ID], queryFn: async () => fetchJson(`${api.activities.list.path}?projectId=${PROJECT_ID}`, api.activities.list.responses[200]) });
  const { data: risksData, isLoading: loadingRisks, isError: risksError } = useQuery<Risk[]>({ queryKey: [api.risks.list.path, PROJECT_ID], queryFn: async () => fetchJson(`${api.risks.list.path}?projectId=${PROJECT_ID}`, api.risks.list.responses[200]) });
  const { data: villasData, isLoading: loadingVillas, isError: villasError } = useQuery<Villa[]>({ queryKey: [api.villas.list.path, PROJECT_ID], queryFn: async () => fetchJson(`${api.villas.list.path}?projectId=${PROJECT_ID}`, api.villas.list.responses[200]) });

  const [allOpen, setAllOpen] = useState<boolean | undefined>(undefined);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [suspendAllDialogOpen, setSuspendAllDialogOpen] = useState(false);
  const [reactivateDialogOpen, setReactivateDialogOpen] = useState(false);
  const [permitToSuspend, setPermitToSuspend] = useState<number | null>(null);
  const [permitToReactivate, setPermitToReactivate] = useState<number | null>(null);
  const [activityFilter, setActivityFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [selectedActivity, setSelectedActivity] = useState<ActivityType | null>(null);
  const [selectedVilla, setSelectedVilla] = useState<Villa | null>(null);
  const [selectedZone, setSelectedZone] = useState("all");
  const [expandedBlocks, setExpandedBlocks] = useState<Set<string>>(new Set());
  const [equipmentFilter, setEquipmentFilter] = useState("all");
  const [equipmentStatusFilter, setEquipmentStatusFilter] = useState("all");
  const [showAddEquipment, setShowAddEquipment] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [selectedPermit, setSelectedPermit] = useState<Permit | null>(null);
  const [newEquipment, setNewEquipment] = useState({
    name: "", type: "crane", model: "", serialNumber: "",
    status: "operational", condition: "good", location: "", zone: "", assignedTo: "", quantity: 1,
  });

  const suspendPermitMutation = useMutation({
    mutationFn: async (permitId: number) => {
      const res = await apiRequest("PATCH", `/api/permits/${permitId}/suspend`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.permits.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.notifications.list.path] });
      toast({ title: t("permit_suspended"), description: t("notifications_sent") });
    },
    onError: () => {
      toast({ title: t("error"), description: t("suspend_failed"), variant: "destructive" });
    },
  });

  const suspendAllMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/permits/suspend-all", { projectId: PROJECT_ID });
      return res.json();
    },
    onSuccess: (data: { suspended: unknown[], notificationsSent: number }) => {
      queryClient.invalidateQueries({ queryKey: [api.permits.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.notifications.list.path] });
      toast({
        title: t("all_permits_suspended"),
        description: `${data.suspended.length} ${t("permits_suspended_count")}. ${t("notifications_sent")}`,
      });
    },
    onError: () => {
      toast({ title: t("error"), description: t("suspend_failed"), variant: "destructive" });
    },
  });

  const reactivatePermitMutation = useMutation({
    mutationFn: async (permitId: number) => {
      const res = await apiRequest("PATCH", `/api/permits/${permitId}/reactivate`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.permits.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.notifications.list.path] });
      toast({ title: t("permit_reactivated"), description: t("permit_reactivated_desc") });
    },
    onError: () => {
      toast({ title: t("error"), description: t("reactivate_failed"), variant: "destructive" });
    },
  });

  const isLoading = loadingManpower || loadingObs || loadingViolations || loadingPermits;
  const hasLoadError = manpowerError || observationsError || violationsError || permitsError || equipmentError || activitiesError || risksError || villasError;

  const manpowerData = manpower?.map(log => ({
    name: new Date(log.date || '').toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'short', day: 'numeric' }),
    workers: log.count
  })) || [];

  const openViolations = violations?.filter(v => v.status === 'open') || [];
  const rectifiedViolations = violations?.filter(v => v.status === 'rectified') || [];
  const closedViolations = violations?.filter(v => v.status === 'closed') || [];

  const pendingPermits = permits?.filter(p => p.status === 'pending') || [];
  const approvedPermits = permits?.filter(p => p.status === 'approved') || [];
  const rejectedPermits = permits?.filter(p => p.status === 'rejected') || [];
  const suspendedPermits = permits?.filter(p => p.status === 'suspended') || [];
  const activePermits = permits?.filter(p => p.status === 'approved' || p.status === 'pending') || [];

  const totalViolations = violations?.length || 0;
  const safetyScore = totalViolations > 0
    ? Math.round(((closedViolations.length + rectifiedViolations.length) / totalViolations) * 100)
    : 100;

  const totalFines = violations?.reduce((sum, v) => sum + (v.fineAmount || 0), 0) || 0;

  const criticalObs = observations?.filter(o => o.severity === 'critical') || [];
  const warningObs = observations?.filter(o => o.severity === 'warning') || [];
  const infoObs = observations?.filter(o => o.severity === 'info') || [];

  const violationsByType = [
    { name: t("missing_ppe"), count: violations?.filter(v => v.type === 'ppe').length || 0, fill: 'hsl(215 85% 50%)' },
    { name: t("working_at_height"), count: violations?.filter(v => v.type === 'height').length || 0, fill: 'hsl(25 95% 55%)' },
    { name: t("electrical_hazard"), count: violations?.filter(v => v.type === 'electrical').length || 0, fill: 'hsl(0 80% 55%)' },
    { name: t("poor_housekeeping"), count: violations?.filter(v => v.type === 'housekeeping').length || 0, fill: 'hsl(150 60% 40%)' },
  ];

  const permitPieData = [
    { name: t("approved"), value: approvedPermits.length, fill: '#22c55e' },
    { name: t("pending"), value: pendingPermits.length, fill: '#f59e0b' },
    { name: t("rejected"), value: rejectedPermits.length, fill: '#ef4444' },
    { name: t("suspended"), value: suspendedPermits.length, fill: '#6b7280' },
  ];

  const stats = [
    { label: t("manpower"), value: manpower?.[manpower.length - 1]?.count || 0, icon: Users, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950" },
    { label: t("open_violations"), value: openViolations.length, icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-50 dark:bg-orange-950" },
    { label: t("safety_score"), value: `${safetyScore}%`, icon: ShieldCheck, color: safetyScore >= 70 ? "text-green-500" : "text-red-500", bg: safetyScore >= 70 ? "bg-green-50 dark:bg-green-950" : "bg-red-50 dark:bg-red-950" },
    { label: t("pending_permits_count"), value: pendingPermits.length, icon: Clock, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-950" },
  ];

  const pendingApprovals = [
    { id: 1, typeKey: "fine_deduction", contractor: "Alpha Construction", amount: "500 SAR", reasonKey: "repeated_ppe_violation", date: "2024-03-15" },
    { id: 2, typeKey: "work_stoppage", contractor: "Beta Electrical", amount: "-", reasonKey: "unsafe_scaffolding", date: "2024-03-14" },
  ];

  const safetyTeam = [
    { id: 1, name: "Ahmed Al-Sayed", roleKey: "safety_officer", locationKey: "zone_a", statusKey: "active_status" },
    { id: 2, name: "John Smith", roleKey: "safety_officer", locationKey: "zone_b", statusKey: "on_leave" },
    { id: 3, name: "Khalid Omar", roleKey: "site_engineer", locationKey: "zone_c", statusKey: "active_status" },
  ];

  const getViolationStatusBadge = (status: string | null) => {
    switch (status) {
      case 'open': return <Badge variant="destructive" data-testid={`badge-status-${status}`}>{t("open")}</Badge>;
      case 'rectified': return <Badge className="bg-amber-500" data-testid={`badge-status-${status}`}>{t("rectified")}</Badge>;
      case 'closed': return <Badge variant="secondary" data-testid={`badge-status-${status}`}>{t("closed")}</Badge>;
      default: return <Badge variant="secondary" data-testid="badge-status-unknown">{status}</Badge>;
    }
  };

  const getPermitStatusBadge = (status: string | null) => {
    switch (status) {
      case 'approved': return <Badge className="bg-green-500 gap-1" data-testid={`badge-permit-${status}`}><CheckCircle2 className="w-3 h-3" /> {t("approved")}</Badge>;
      case 'rejected': return <Badge variant="destructive" className="gap-1" data-testid={`badge-permit-${status}`}><XCircle className="w-3 h-3" /> {t("rejected")}</Badge>;
      case 'suspended': return <Badge variant="secondary" className="gap-1 bg-gray-500 text-white" data-testid={`badge-permit-${status}`}><Ban className="w-3 h-3" /> {t("suspended")}</Badge>;
      default: return <Badge variant="secondary" className="gap-1" data-testid={`badge-permit-${status}`}><Clock className="w-3 h-3" /> {t("pending")}</Badge>;
    }
  };

  const getViolationTypeLabel = (type: string) => {
    const map: Record<string, string> = { ppe: t("missing_ppe"), height: t("working_at_height"), electrical: t("electrical_hazard"), housekeeping: t("poor_housekeeping") };
    return map[type] || type;
  };

  const handleSuspendPermit = (permitId: number) => {
    setPermitToSuspend(permitId);
    setSuspendDialogOpen(true);
  };

  const handleReactivatePermit = (permitId: number) => {
    setPermitToReactivate(permitId);
    setReactivateDialogOpen(true);
  };

  const confirmSuspendPermit = () => {
    if (permitToSuspend) {
      suspendPermitMutation.mutate(permitToSuspend);
    }
    setSuspendDialogOpen(false);
    setPermitToSuspend(null);
  };

  const confirmReactivatePermit = () => {
    if (permitToReactivate) {
      reactivatePermitMutation.mutate(permitToReactivate);
    }
    setReactivateDialogOpen(false);
    setPermitToReactivate(null);
  };

  const confirmSuspendAll = () => {
    suspendAllMutation.mutate();
    setSuspendAllDialogOpen(false);
  };

  const activityTypes = ["hot_work", "cold_work", "confined_space", "height_work", "excavation", "electrical", "lifting"];

  const getActivityTypeIcon = (type: string) => {
    const iconMap: Record<string, typeof Flame> = {
      hot_work: Flame, cold_work: Wrench, confined_space: Box,
      height_work: ChevronsUp, excavation: Mountain, electrical: Zap, lifting: HardHat,
    };
    const Icon = iconMap[type] || Activity;
    return <Icon className="w-4 h-4" />;
  };

  const getActivityTypeColor = (type: string) => {
    const map: Record<string, string> = {
      hot_work: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
      cold_work: "bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-300",
      confined_space: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
      height_work: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300",
      excavation: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      electrical: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
      lifting: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
    };
    return map[type] || "bg-muted text-muted-foreground";
  };

  const getActivityStatusBadge = (status: string | null) => {
    switch (status) {
      case "in_progress": return <Badge className="bg-blue-500">{t("in_progress")}</Badge>;
      case "completed": return <Badge className="bg-green-500">{t("completed")}</Badge>;
      case "on_hold": return <Badge variant="secondary">{t("on_hold")}</Badge>;
      case "suspended": return <Badge variant="destructive">{t("suspended")}</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical": return <Badge variant="destructive">{t("critical")}</Badge>;
      case "high": return <Badge className="bg-orange-500">{t("high")}</Badge>;
      case "medium": return <Badge className="bg-yellow-500 text-black">{t("medium")}</Badge>;
      case "low": return <Badge className="bg-green-500">{t("low")}</Badge>;
      default: return <Badge variant="secondary">{severity}</Badge>;
    }
  };

  const getLikelihoodBadge = (likelihood: string) => {
    switch (likelihood) {
      case "certain": return <Badge variant="destructive">{t("certain")}</Badge>;
      case "likely": return <Badge className="bg-orange-500">{t("likely")}</Badge>;
      case "possible": return <Badge className="bg-yellow-500 text-black">{t("possible")}</Badge>;
      case "unlikely": return <Badge className="bg-sky-500">{t("unlikely")}</Badge>;
      case "rare": return <Badge className="bg-green-500">{t("rare")}</Badge>;
      default: return <Badge variant="secondary">{likelihood}</Badge>;
    }
  };

  const filteredActivities = activityFilter === "all"
    ? (activitiesData || [])
    : (activitiesData || []).filter(a => a.activityType === activityFilter);

  const filteredRisks = riskFilter === "all"
    ? (risksData || [])
    : (risksData || []).filter(r => r.activityType === riskFilter);

  const totalWorkers = activitiesData?.reduce((sum, a) => sum + (a.teamSize || 0), 0) || 0;
  const activeActivities = activitiesData?.filter(a => a.status === "in_progress").length || 0;
  const criticalRisks = risksData?.filter(r => r.severity === "critical").length || 0;

  const getVillaActivities = (villaId: number) => activitiesData?.filter(a => a.villaId === villaId) || [];

  const getVillaEffectivenessColor = (villaId: number) => {
    const villaActs = getVillaActivities(villaId);
    if (villaActs.length === 0) return { color: "bg-muted text-muted-foreground", label: t("no_activities"), border: "border-muted" };
    const hasSuspended = villaActs.some(a => a.status === "suspended");
    const hasOnHold = villaActs.some(a => a.status === "on_hold");
    const allCompleted = villaActs.every(a => a.status === "completed");
    if (hasSuspended) return { color: "bg-red-500 text-white", label: t("at_risk"), border: "border-red-500" };
    if (hasOnHold) return { color: "bg-amber-500 text-black", label: t("needs_attention"), border: "border-amber-500" };
    if (allCompleted) return { color: "bg-green-500 text-white", label: t("completed"), border: "border-green-500" };
    return { color: "bg-blue-500 text-white", label: t("in_progress"), border: "border-blue-500" };
  };

  const villasByBlock = (villasData || []).reduce((acc, v) => {
    const block = v.block || "?";
    if (!acc[block]) acc[block] = [];
    acc[block].push(v);
    return acc;
  }, {} as Record<string, Villa[]>);

  const zoneBlockMap: Record<string, string[]> = {
    "1": ["4", "5", "6", "7"],
    "2": ["1", "2", "3"],
    "3": ["13", "14", "15", "16", "17", "18"],
    "4": ["8", "9", "10", "11", "12"],
  };

  const zoneColors: Record<string, { bg: string; border: string; text: string; label: string }> = {
    "1": { bg: "bg-emerald-50 dark:bg-emerald-950/30", border: "border-emerald-300 dark:border-emerald-700", text: "text-emerald-700 dark:text-emerald-300", label: "bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200" },
    "2": { bg: "bg-sky-50 dark:bg-sky-950/30", border: "border-sky-300 dark:border-sky-700", text: "text-sky-700 dark:text-sky-300", label: "bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-200" },
    "3": { bg: "bg-violet-50 dark:bg-violet-950/30", border: "border-violet-300 dark:border-violet-700", text: "text-violet-700 dark:text-violet-300", label: "bg-violet-100 dark:bg-violet-900 text-violet-800 dark:text-violet-200" },
    "4": { bg: "bg-amber-50 dark:bg-amber-950/30", border: "border-amber-300 dark:border-amber-700", text: "text-amber-700 dark:text-amber-300", label: "bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200" },
  };

  const getZoneStats = (zone: string) => {
    const blocks = zoneBlockMap[zone] || [];
    const zoneVillas = blocks.flatMap(b => villasByBlock[b] || []);
    const zoneActivities = zoneVillas.flatMap(v => getVillaActivities(v.id));
    const active = zoneActivities.filter(a => a.status === "in_progress").length;
    const completed = zoneActivities.filter(a => a.status === "completed").length;
    const atRisk = zoneActivities.filter(a => a.status === "suspended").length;
    const workers = zoneActivities.reduce((s, a) => s + (a.teamSize || 0), 0);
    return { total: zoneVillas.length, activities: zoneActivities.length, active, completed, atRisk, workers };
  };

  const getBlockStats = (block: string) => {
    const bVillas = villasByBlock[block] || [];
    const bActs = bVillas.flatMap(v => getVillaActivities(v.id));
    return {
      villas: bVillas.length,
      activities: bActs.length,
      workers: bActs.reduce((s, a) => s + (a.teamSize || 0), 0),
      inProgress: bActs.filter(a => a.status === "in_progress").length,
      completed: bActs.filter(a => a.status === "completed").length,
      atRisk: bActs.filter(a => a.status === "suspended").length,
    };
  };

  const toggleBlock = (block: string) => {
    setExpandedBlocks(prev => {
      const next = new Set(prev);
      if (next.has(block)) next.delete(block);
      else next.add(block);
      return next;
    });
  };

  const zonesToShow = selectedZone === "all" ? ["1", "2", "3", "4"] : [selectedZone];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h1 className="text-3xl font-bold font-display" data-testid="text-dashboard-title">{t("safety_manager")} - {t("dashboard")}</h1>
        <div className="flex items-center gap-3 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            data-testid="button-toggle-all-panels"
            onClick={() => setAllOpen(prev => prev === undefined ? true : !prev)}
          >
            <ChevronsUpDown className="h-4 w-4" />
            {allOpen ? t("collapse_all") : t("expand_all")}
          </Button>
          <Button
            variant="destructive"
            className="gap-2"
            onClick={() => setSuspendAllDialogOpen(true)}
            disabled={activePermits.length === 0 || suspendAllMutation.isPending}
            data-testid="button-suspend-all-permits"
          >
            <ShieldOff className="h-4 w-4" />
            {t("suspend_all_permits")}
            {activePermits.length > 0 && (
              <Badge variant="secondary" className="bg-white/20 text-white no-default-hover-elevate no-default-active-elevate">{activePermits.length}</Badge>
            )}
          </Button>
          <div className="text-sm text-muted-foreground" data-testid="text-current-date">
            {new Date().toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>
      </div>

      {hasLoadError && (
        <DashboardError
          title={t("dashboard_load_failed")}
          description={t("dashboard_load_failed_desc")}
          actionLabel={t("retry")}
          onRetry={() => window.location.reload()}
        />
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0,1,2,3].map(i => (
            <Card key={i}><CardContent className="p-5"><Skeleton className="h-16 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <Card data-testid={`card-stat-${i}`}>
                <CardContent className="p-5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                    <h3 className="text-3xl font-bold mt-1">{stat.value}</h3>
                  </div>
                  <div className={`h-12 w-12 rounded-full flex items-center justify-center shrink-0 ${stat.bg}`}>
                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CollapsiblePanel
          title={t("pending_approvals")}
          icon={<ClipboardList className="h-4 w-4" />}
          summary={<Badge variant="secondary">{pendingApprovals.length} {t("total")}</Badge>}
          open={allOpen}
          testId="card-pending-approvals"
        >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("type")}</TableHead>
                  <TableHead>{t("contractor")}</TableHead>
                  <TableHead>{t("action")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingApprovals.map((item) => (
                  <TableRow key={item.id} data-testid={`row-approval-${item.id}`}>
                    <TableCell>
                      <div className="font-medium">{t(item.typeKey)}</div>
                      <div className="text-xs text-muted-foreground">{t(item.reasonKey)}</div>
                    </TableCell>
                    <TableCell>{item.contractor}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="icon" variant="outline" className="text-green-600" data-testid={`button-approve-${item.id}`}>
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="outline" className="text-red-600" data-testid={`button-reject-${item.id}`}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        </CollapsiblePanel>

        <CollapsiblePanel
          title={t("safety_team_overview")}
          icon={<Users className="h-4 w-4" />}
          summary={<Badge variant="secondary">{safetyTeam.length} {t("total")}</Badge>}
          open={allOpen}
          testId="card-safety-team"
        >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("location")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {safetyTeam.map((member) => (
                  <TableRow key={member.id} data-testid={`row-team-${member.id}`}>
                    <TableCell>
                      <div className="font-medium">{member.name}</div>
                      <div className="text-xs text-muted-foreground">{t(member.roleKey)}</div>
                    </TableCell>
                    <TableCell>{t(member.locationKey)}</TableCell>
                    <TableCell>
                      <Badge variant={member.statusKey === 'active_status' ? 'default' : 'secondary'}>
                        {t(member.statusKey)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        </CollapsiblePanel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CollapsiblePanel
          title={t("manpower_last_7_days")}
          icon={<Users className="h-4 w-4 text-blue-500" />}
          summary={<Badge variant="secondary">{manpower?.[manpower.length - 1]?.count || 0} {t("latest")}</Badge>}
          open={allOpen}
          testId="card-manpower-chart"
        >
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={manpowerData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} dy={10} fontSize={12} />
                <YAxis axisLine={false} tickLine={false} fontSize={12} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Line type="monotone" dataKey="workers" stroke="hsl(215 85% 50%)" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CollapsiblePanel>

        <CollapsiblePanel
          title={t("violations_by_type")}
          icon={<AlertTriangle className="h-4 w-4 text-orange-500" />}
          summary={<Badge variant="secondary">{totalViolations} {t("total")}</Badge>}
          open={allOpen}
          testId="card-violations-type-chart"
        >
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={violationsByType} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                <XAxis type="number" axisLine={false} tickLine={false} fontSize={12} />
                <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={language === 'ar' ? 180 : 120} fontSize={11} />
                <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CollapsiblePanel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <CollapsiblePanel
            title={t("recent_violations")}
            icon={<AlertTriangle className="h-4 w-4 text-orange-500" />}
            summary={<Badge variant="secondary">{openViolations.length} {t("open")}</Badge>}
            open={allOpen}
            testId="card-recent-violations"
          >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("type")}</TableHead>
                    <TableHead>{t("description")}</TableHead>
                    <TableHead>{t("fine_sar")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {violations?.slice(0, 6).map((v) => (
                    <TableRow key={v.id} data-testid={`row-violation-${v.id}`}>
                      <TableCell className="font-medium whitespace-nowrap">{getViolationTypeLabel(v.type)}</TableCell>
                      <TableCell className="max-w-[200px] truncate text-muted-foreground">{v.description}</TableCell>
                      <TableCell className="font-semibold">{v.fineAmount?.toLocaleString()} {t("currency_sar")}</TableCell>
                      <TableCell>{getViolationStatusBadge(v.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {totalViolations > 6 && (
                <div className="text-center mt-3">
                  <span className="text-sm text-muted-foreground">6 / {totalViolations}</span>
                </div>
              )}
          </CollapsiblePanel>
        </div>

        <div className="space-y-6">
          <CollapsiblePanel
            title={t("fines_summary")}
            icon={<AlertCircle className="h-4 w-4 text-orange-500" />}
            summary={<Badge variant="secondary">{totalFines.toLocaleString()} {t("currency_sar")}</Badge>}
            open={allOpen}
            testId="card-fines-summary"
          >
            <div className="space-y-4">
              <div className="text-center py-3">
                <p className="text-sm text-muted-foreground mb-1">{t("total_fines")}</p>
                <p className="text-3xl font-bold text-orange-600">{totalFines.toLocaleString()} {t("currency_sar")}</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">{t("open")}</span>
                  <span className="font-semibold text-sm">{openViolations.reduce((s, v) => s + (v.fineAmount || 0), 0).toLocaleString()} {t("currency_sar")}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">{t("rectified")}</span>
                  <span className="font-semibold text-sm">{rectifiedViolations.reduce((s, v) => s + (v.fineAmount || 0), 0).toLocaleString()} {t("currency_sar")}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">{t("closed")}</span>
                  <span className="font-semibold text-sm">{closedViolations.reduce((s, v) => s + (v.fineAmount || 0), 0).toLocaleString()} {t("currency_sar")}</span>
                </div>
              </div>
            </div>
          </CollapsiblePanel>

          <CollapsiblePanel
            title={t("permits_overview")}
            icon={<FileText className="h-4 w-4 text-purple-500" />}
            summary={<Badge variant="secondary">{permits?.length || 0} {t("total")}</Badge>}
            open={allOpen}
            testId="card-permit-overview"
          >
              <div className="h-40" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={permitPieData} cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={3} dataKey="value">
                      {permitPieData.map((entry, index) => (
                        <Cell key={index} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-center gap-4 flex-wrap mt-2">
                {permitPieData.map((entry) => (
                  <div key={entry.name} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.fill }} />
                    <span className="text-xs text-muted-foreground">{entry.name} ({entry.value})</span>
                  </div>
                ))}
              </div>
          </CollapsiblePanel>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CollapsiblePanel
          title={t("recent_observations")}
          icon={<ClipboardList className="h-4 w-4 text-blue-500" />}
          summary={<>
            <Badge variant="destructive" className="text-xs">{criticalObs.length} {t("critical")}</Badge>
            <Badge className="bg-amber-500 text-xs">{warningObs.length} {t("warning")}</Badge>
          </>}
          open={allOpen}
          testId="card-observations-list"
        >
            <div className="space-y-3">
              {observations?.slice(0, 5).map((obs) => (
                <div key={obs.id} className="flex items-start gap-3 p-3 rounded-md bg-muted/40" data-testid={`item-observation-${obs.id}`}>
                  <div className={`mt-0.5 shrink-0 ${obs.severity === 'critical' ? 'text-red-500' : obs.severity === 'warning' ? 'text-amber-500' : 'text-blue-500'}`}>
                    {obs.severity === 'critical' ? <AlertCircle className="h-4 w-4" /> : obs.severity === 'warning' ? <AlertTriangle className="h-4 w-4" /> : <Activity className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm leading-relaxed">{obs.content}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(obs.createdAt || '').toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}
                    </p>
                  </div>
                  <Badge variant={obs.severity === 'critical' ? 'destructive' : obs.severity === 'warning' ? 'default' : 'secondary'} className={`text-xs shrink-0 ${obs.severity === 'warning' ? 'bg-amber-500' : ''}`}>
                    {t(obs.severity || 'info')}
                  </Badge>
                </div>
              ))}
            </div>
        </CollapsiblePanel>

        <CollapsiblePanel
          title={t("permit_management")}
          icon={<FileText className="h-4 w-4 text-purple-500" />}
          summary={<>
            <Badge variant="secondary">{activePermits.length} {t("active")}</Badge>
            <Badge variant="secondary" className="bg-gray-500 text-white">{suspendedPermits.length} {t("suspended")}</Badge>
          </>}
          open={allOpen}
          testId="card-recent-permits"
        >
            <div className="space-y-3">
              {permits?.map((permit) => {
                const activityMap: Record<string, string> = { hot_work: t("hot_work"), cold_work: t("cold_work"), confined_space: t("confined_space"), height_work: t("height_work"), excavation: t("excavation"), electrical: t("electrical"), lifting: t("lifting"), scaffolding: t("scaffolding") };
                const permitVillas = permit.type === 'ptw' && permit.villaIds && Array.isArray(permit.villaIds)
                  ? (permit.villaIds as number[]).map(vid => villasData?.find(v => v.id === vid)).filter(Boolean)
                  : [];
                return (
                <div key={permit.id} className={`flex items-center gap-3 p-3 rounded-md ${permit.status === 'suspended' ? 'bg-muted/70 opacity-80' : 'bg-muted/40'}`} data-testid={`item-permit-${permit.id}`}>
                  <div className={`p-2 rounded-md shrink-0 ${permit.type === 'gate_pass' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300' : 'bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300'}`}>
                    {permit.type === 'gate_pass' ? <Truck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium">#{permit.id} - {permit.type === 'gate_pass' ? t("gate_pass") : t("ptw")}</p>
                      {permit.type === 'ptw' && permit.activityType && (
                        <Badge variant="outline" className="text-[10px]">
                          {activityMap[permit.activityType || ''] || permit.activityType}
                        </Badge>
                      )}
                      {permit.type === 'ptw' && (permit as any).activityName && (
                        <Badge variant="secondary" className="text-xs">
                          {t((permit as any).activityName)}
                        </Badge>
                      )}
                      {(permit as any).isHeightWork && (
                        <Badge variant="destructive" className="text-[10px]">{t("height_above_1_8")}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {permit.type === 'gate_pass'
                        ? permit.materialDescription
                        : permitVillas.length > 0
                          ? permitVillas.map(v => v!.unitNumber).join(", ")
                          : permit.details}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {getPermitStatusBadge(permit.status)}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setSelectedPermit(permit)}
                      data-testid={`button-view-permit-${permit.id}`}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {(permit.status === 'approved' || permit.status === 'pending') && (
                      <Button
                        size="icon"
                        variant="outline"
                        className="text-red-600"
                        onClick={() => handleSuspendPermit(permit.id)}
                        disabled={suspendPermitMutation.isPending}
                        data-testid={`button-suspend-permit-${permit.id}`}
                      >
                        <Ban className="h-4 w-4" />
                      </Button>
                    )}
                    {permit.status === 'suspended' && (
                      <Button
                        size="icon"
                        variant="outline"
                        className="text-green-600"
                        onClick={() => handleReactivatePermit(permit.id)}
                        disabled={reactivatePermitMutation.isPending}
                        data-testid={`button-reactivate-permit-${permit.id}`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
        </CollapsiblePanel>
      </div>

      <CollapsiblePanel
        title={t("observation_severity")}
        icon={<Activity className="h-4 w-4 text-blue-500" />}
        summary={<Badge variant="secondary">{observations?.length || 0} {t("total")}</Badge>}
        open={allOpen}
        testId="card-observation-severity-chart"
      >
        <div className="h-64" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[
              { name: t("info"), count: infoObs.length, fill: '#3B82F6' },
              { name: t("warning"), count: warningObs.length, fill: '#F59E0B' },
              { name: t("critical"), count: criticalObs.length, fill: '#EF4444' },
            ]}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} dy={10} fontSize={12} />
              <YAxis axisLine={false} tickLine={false} fontSize={12} />
              <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={50} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CollapsiblePanel>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card data-testid="card-stat-activities">
          <CardContent className="p-5 flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{t("active_activities")}</p>
              <h3 className="text-3xl font-bold mt-1">{activeActivities}</h3>
              <p className="text-xs text-muted-foreground mt-1">{t("total_activities")}: {activitiesData?.length || 0}</p>
            </div>
            <div className="h-12 w-12 rounded-full flex items-center justify-center shrink-0 bg-blue-50 dark:bg-blue-950">
              <Activity className="h-6 w-6 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-stat-workers">
          <CardContent className="p-5 flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{t("total_workers")}</p>
              <h3 className="text-3xl font-bold mt-1">{totalWorkers}</h3>
            </div>
            <div className="h-12 w-12 rounded-full flex items-center justify-center shrink-0 bg-green-50 dark:bg-green-950">
              <Users className="h-6 w-6 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-stat-risks">
          <CardContent className="p-5 flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{t("risks_identified")}</p>
              <h3 className="text-3xl font-bold mt-1">{risksData?.length || 0}</h3>
              <p className="text-xs text-muted-foreground mt-1">{t("critical_risks")}: {criticalRisks}</p>
            </div>
            <div className="h-12 w-12 rounded-full flex items-center justify-center shrink-0 bg-red-50 dark:bg-red-950">
              <AlertTriangle className="h-6 w-6 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <CollapsiblePanel
        title={t("activities_tracking")}
        icon={<Activity className="h-4 w-4 text-blue-500" />}
        summary={<Badge variant="secondary">{activeActivities} {t("active")}</Badge>}
        open={allOpen}
        testId="card-activities-tracking"
      >
          <div className="flex items-center justify-end gap-2 mb-3">
            <Select value={activityFilter} onValueChange={setActivityFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-activity-filter">
                <SelectValue placeholder={t("filter_by_type")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all_types")}</SelectItem>
                {activityTypes.map(type => (
                  <SelectItem key={type} value={type}>{t(type)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {loadingActivities ? (
            <div className="space-y-3">
              {[0,1,2].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : filteredActivities.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("no_activities")}</p>
          ) : (
            <div className="space-y-2">
              {filteredActivities.map((act) => {
                const villa = villasData?.find(v => v.id === act.villaId);
                return (
                  <div
                    key={act.id}
                    className="flex items-center gap-3 p-3 rounded-md bg-muted/40 hover-elevate cursor-pointer"
                    onClick={() => setSelectedActivity(act)}
                    data-testid={`item-activity-${act.id}`}
                  >
                    <div className={`p-2 rounded-md shrink-0 ${getActivityTypeColor(act.activityType)}`}>
                      {getActivityTypeIcon(act.activityType)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{act.name}</p>
                      <div className="flex items-center gap-2 flex-wrap mt-1">
                        <span className="text-xs text-muted-foreground">{act.contractor}</span>
                        {villa && (
                          <span className="text-xs text-muted-foreground">
                            <Home className="w-3 h-3 inline-block" /> {villa.unitNumber}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          <Users className="w-3 h-3 inline-block" /> {act.teamSize}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {getActivityStatusBadge(act.status)}
                      <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); setSelectedActivity(act); }} data-testid={`button-view-activity-${act.id}`}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
      </CollapsiblePanel>

      <CollapsiblePanel
        title={t("risk_register")}
        icon={<AlertTriangle className="h-4 w-4 text-red-500" />}
        summary={<Badge variant="secondary">{risksData?.length || 0} {t("total")}</Badge>}
        open={allOpen}
        testId="card-risk-register"
      >
          <div className="flex items-center justify-end gap-2 mb-3">
            <Select value={riskFilter} onValueChange={setRiskFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-risk-filter">
                <SelectValue placeholder={t("filter_by_type")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all_types")}</SelectItem>
                {activityTypes.map(type => (
                  <SelectItem key={type} value={type}>{t(type)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {loadingRisks ? (
            <div className="space-y-3">
              {[0,1,2].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : filteredRisks.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("no_risks")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("activity_type")}</TableHead>
                  <TableHead>{t("risk_description")}</TableHead>
                  <TableHead>{t("severity")}</TableHead>
                  <TableHead>{t("likelihood")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRisks.map((risk) => (
                  <TableRow key={risk.id} data-testid={`row-risk-${risk.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-md ${getActivityTypeColor(risk.activityType)}`}>
                          {getActivityTypeIcon(risk.activityType)}
                        </div>
                        <span className="text-sm font-medium whitespace-nowrap">{t(risk.activityType)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[300px]">
                      <p className="text-sm">{risk.riskDescription}</p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{risk.mitigationMeasures}</p>
                    </TableCell>
                    <TableCell>{getSeverityBadge(risk.severity)}</TableCell>
                    <TableCell>{getLikelihoodBadge(risk.likelihood)}</TableCell>
                    <TableCell>
                      <Badge variant={risk.status === "active" ? "default" : "secondary"}>
                        {risk.status === "mitigated" ? t("mitigated") : t(risk.status || "active")}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
      </CollapsiblePanel>

      <CollapsiblePanel
        title={t("villa_effectiveness")}
        icon={<Home className="h-4 w-4 text-teal-500" />}
        summary={<Badge variant="secondary">{villasData?.length || 0} {t("villas")}</Badge>}
        open={allOpen}
        testId="card-villa-effectiveness"
      >
          <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-blue-500" />
                <span className="text-xs text-muted-foreground">{t("in_progress")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-green-500" />
                <span className="text-xs text-muted-foreground">{t("completed")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <span className="text-xs text-muted-foreground">{t("needs_attention")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-xs text-muted-foreground">{t("at_risk")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-muted" />
                <span className="text-xs text-muted-foreground">{t("no_activities")}</span>
              </div>
            </div>
            <Select value={selectedZone} onValueChange={setSelectedZone}>
              <SelectTrigger className="w-[160px]" data-testid="select-zone-filter">
                <SelectValue placeholder={t("all_zones")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all_zones")}</SelectItem>
                <SelectItem value="1">{t("zone")} 1</SelectItem>
                <SelectItem value="2">{t("zone")} 2</SelectItem>
                <SelectItem value="3">{t("zone")} 3</SelectItem>
                <SelectItem value="4">{t("zone")} 4</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {loadingVillas ? (
            <Skeleton className="h-40 w-full" />
          ) : Object.keys(villasByBlock).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("no_villas")}</p>
          ) : (
            <div className="space-y-4" data-testid="villa-site-map">
              <div className="flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-muted/40 text-xs text-muted-foreground">
                <MapPin className="w-3.5 h-3.5" />
                <span>{t("project_site")} - {villasData?.length || 0} {t("villas")} | 17 {t("blocks")} | 4 {t("zones")} | {activitiesData?.length || 0} {t("activities")} | {totalWorkers} {t("workers")}</span>
              </div>

              <div className="relative rounded-md border border-dashed border-muted-foreground/30 bg-muted/10 p-4">
                <div className="text-center mb-3">
                  <span className="px-4 py-1 rounded-full bg-muted text-xs font-medium text-muted-foreground inline-flex items-center gap-1">
                    <ChevronsUp className="w-3 h-3 rotate-90" />
                    {t("main_road")}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {zonesToShow.map(zone => {
                    const zc = zoneColors[zone];
                    const zs = getZoneStats(zone);
                    const blocks = zoneBlockMap[zone] || [];
                    return (
                      <div key={zone} className={`rounded-md border ${zc.border} ${zc.bg} p-3`} data-testid={`map-zone-${zone}`}>
                        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                          <div className="flex items-center gap-2">
                            <Badge className={`${zc.label} font-bold`} data-testid={`badge-zone-${zone}`}>
                              <Layers className="w-3 h-3 mr-1" />
                              {t("zone")} {zone}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{zs.total} {t("villas")}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500" />{zs.active}</span>
                            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500" />{zs.completed}</span>
                            {zs.atRisk > 0 && <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" />{zs.atRisk}</span>}
                            <span className="flex items-center gap-1"><Users className="w-3 h-3" />{zs.workers}</span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {blocks.map(block => {
                            const bs = getBlockStats(block);
                            const isExpanded = expandedBlocks.has(block);
                            const bVillas = villasByBlock[block] || [];
                            return (
                              <div key={block} className="rounded-md border border-muted-foreground/15 bg-background" data-testid={`map-block-${block}`}>
                                <div
                                  className="flex items-center justify-between gap-2 p-2.5 cursor-pointer hover-elevate rounded-md"
                                  onClick={() => toggleBlock(block)}
                                  data-testid={`button-toggle-block-${block}`}
                                >
                                  <div className="flex items-center gap-2">
                                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
                                    <span className="text-sm font-semibold">{t("block")} {block}</span>
                                    <span className="text-xs text-muted-foreground">({bs.villas} {t("villas")})</span>
                                  </div>
                                  <div className="flex items-center gap-2 text-xs">
                                    {bs.activities > 0 && (
                                      <span className="text-muted-foreground">{bs.activities} {t("activities")}</span>
                                    )}
                                    <div className="flex items-center gap-1">
                                      {bs.inProgress > 0 && <div className="w-5 h-1.5 rounded-full bg-blue-500" title={`${bs.inProgress} ${t("in_progress")}`} />}
                                      {bs.completed > 0 && <div className="w-5 h-1.5 rounded-full bg-green-500" title={`${bs.completed} ${t("completed")}`} />}
                                      {bs.atRisk > 0 && <div className="w-5 h-1.5 rounded-full bg-red-500" title={`${bs.atRisk} ${t("at_risk")}`} />}
                                    </div>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="px-2.5 pb-2.5 pt-0">
                                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                                      {bVillas.map((villa) => {
                                        const eff = getVillaEffectivenessColor(villa.id);
                                        const villaActs = getVillaActivities(villa.id);
                                        return (
                                          <div
                                            key={villa.id}
                                            className={`relative rounded-md border p-1.5 cursor-pointer hover-elevate transition-all text-center ${eff.border}`}
                                            onClick={() => setSelectedVilla(villa)}
                                            data-testid={`card-villa-${villa.id}`}
                                          >
                                            <span className="text-[10px] font-bold leading-tight block">{villa.unitNumber}</span>
                                            {villaActs.length > 0 && (
                                              <div className="flex items-center justify-center gap-0.5 mt-0.5">
                                                {villaActs.slice(0, 3).map((act) => (
                                                  <div key={act.id} className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                                    act.status === "completed" ? "bg-green-500" :
                                                    act.status === "suspended" ? "bg-red-500" :
                                                    act.status === "on_hold" ? "bg-amber-500" :
                                                    "bg-blue-500"
                                                  }`} />
                                                ))}
                                                {villaActs.length > 3 && (
                                                  <span className="text-[7px] text-muted-foreground">+{villaActs.length - 3}</span>
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="text-center mt-3">
                  <span className="px-4 py-1 rounded-full bg-muted text-xs font-medium text-muted-foreground inline-flex items-center gap-1">
                    <ChevronsUp className="w-3 h-3 rotate-180" />
                    {t("entrance")}
                  </span>
                </div>
              </div>
            </div>
          )}
      </CollapsiblePanel>

      <CollapsiblePanel
        title={t("equipment_dashboard")}
        icon={<Package className="h-4 w-4 text-indigo-500" />}
        summary={<Badge variant="secondary">{equipmentData?.length || 0} {t("total")}</Badge>}
        open={allOpen}
        testId="card-equipment-dashboard"
      >
          <div className="flex items-center justify-end gap-2 mb-3">
            <Button onClick={() => setShowAddEquipment(true)} data-testid="button-add-equipment">
              <Plus className="h-4 w-4 mr-1" />
              {t("add_equipment")}
            </Button>
          </div>
          {loadingEquipment ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Clock className="h-4 w-4 animate-spin mr-2" /> {t("loading")}...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                {[
                  { label: t("total_equipment"), value: equipmentData?.length || 0, icon: <Package className="h-4 w-4" />, color: "text-foreground" },
                  { label: t("operational"), value: equipmentData?.filter(e => e.status === "operational").length || 0, icon: <CheckCircle2 className="h-4 w-4 text-green-500" />, color: "text-green-600" },
                  { label: t("under_maintenance"), value: equipmentData?.filter(e => e.status === "under_maintenance").length || 0, icon: <Settings className="h-4 w-4 text-amber-500" />, color: "text-amber-600" },
                  { label: t("out_of_service"), value: equipmentData?.filter(e => e.status === "out_of_service").length || 0, icon: <XCircle className="h-4 w-4 text-red-500" />, color: "text-red-600" },
                ].map((stat, i) => (
                  <div key={i} className="rounded-md border p-3 text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">{stat.icon}</div>
                    <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-4">
                <Select value={equipmentFilter} onValueChange={setEquipmentFilter}>
                  <SelectTrigger className="w-[160px]" data-testid="select-equipment-type">
                    <SelectValue placeholder={t("equipment_type")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("all_types")}</SelectItem>
                    {["crane", "excavator", "loader", "generator", "compressor", "scaffolding", "concrete_mixer", "welding_machine", "forklift", "dump_truck", "pump", "safety_equipment", "power_tools"].map(type => (
                      <SelectItem key={type} value={type}>{t(type)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={equipmentStatusFilter} onValueChange={setEquipmentStatusFilter}>
                  <SelectTrigger className="w-[160px]" data-testid="select-equipment-status">
                    <SelectValue placeholder={t("status")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("all_statuses")}</SelectItem>
                    <SelectItem value="operational">{t("operational")}</SelectItem>
                    <SelectItem value="under_maintenance">{t("under_maintenance")}</SelectItem>
                    <SelectItem value="out_of_service">{t("out_of_service")}</SelectItem>
                    <SelectItem value="idle">{t("idle")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("name")}</TableHead>
                      <TableHead>{t("equipment_type")}</TableHead>
                      <TableHead>{t("status")}</TableHead>
                      <TableHead>{t("condition")}</TableHead>
                      <TableHead>{t("location")}</TableHead>
                      <TableHead>{t("zone")}</TableHead>
                      <TableHead>{t("quantity")}</TableHead>
                      <TableHead>{t("next_inspection")}</TableHead>
                      <TableHead>{t("actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(equipmentData || [])
                      .filter(e => equipmentFilter === "all" || e.type === equipmentFilter)
                      .filter(e => equipmentStatusFilter === "all" || e.status === equipmentStatusFilter)
                      .map(eq => {
                        const statusColor = eq.status === "operational" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                          eq.status === "under_maintenance" ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" :
                          eq.status === "out_of_service" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" :
                          "bg-muted text-muted-foreground";
                        const condColor = eq.condition === "good" ? "text-green-600 dark:text-green-400" :
                          eq.condition === "fair" ? "text-amber-600 dark:text-amber-400" :
                          eq.condition === "poor" ? "text-orange-600 dark:text-orange-400" :
                          "text-red-600 dark:text-red-400";
                        const nextInsp = eq.nextInspectionDate ? new Date(eq.nextInspectionDate) : null;
                        const isOverdue = nextInsp && nextInsp < new Date();
                        return (
                          <TableRow key={eq.id} data-testid={`row-equipment-${eq.id}`}>
                            <TableCell>
                              <div>
                                <p className="font-medium text-sm">{eq.name}</p>
                                {eq.model && <p className="text-xs text-muted-foreground">{eq.model}</p>}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="text-xs">{t(eq.type)}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={`text-xs ${statusColor}`}>{t(eq.status || "operational")}</Badge>
                            </TableCell>
                            <TableCell>
                              <span className={`text-sm font-medium ${condColor}`}>{t(eq.condition || "good")}</span>
                            </TableCell>
                            <TableCell className="text-sm">{eq.location}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{t("zone")} {eq.zone}</Badge>
                            </TableCell>
                            <TableCell className="text-sm font-medium">{eq.quantity}</TableCell>
                            <TableCell>
                              {nextInsp ? (
                                <span className={`text-xs flex items-center gap-1 ${isOverdue ? "text-red-600 dark:text-red-400 font-semibold" : "text-muted-foreground"}`}>
                                  <Calendar className="h-3 w-3" />
                                  {nextInsp.toLocaleDateString()}
                                  {isOverdue && <AlertTriangle className="h-3 w-3" />}
                                </span>
                              ) : <span className="text-xs text-muted-foreground">-</span>}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button size="icon" variant="ghost" onClick={() => setSelectedEquipment(eq)} data-testid={`button-view-equipment-${eq.id}`}>
                                  <Eye className="h-4 w-4" />
                                </Button>
                                {eq.status === "operational" && (
                                  <Button size="icon" variant="ghost" onClick={() => updateEquipmentMutation.mutate({ id: eq.id, updates: { status: "under_maintenance" } })} data-testid={`button-maintenance-equipment-${eq.id}`}>
                                    <Wrench className="h-4 w-4 text-amber-500" />
                                  </Button>
                                )}
                                {eq.status === "under_maintenance" && (
                                  <Button size="icon" variant="ghost" onClick={() => updateEquipmentMutation.mutate({ id: eq.id, updates: { status: "operational" } })} data-testid={`button-activate-equipment-${eq.id}`}>
                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
      </CollapsiblePanel>

      <Dialog open={showAddEquipment} onOpenChange={setShowAddEquipment}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {t("add_equipment")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("name")}</Label>
                <Input value={newEquipment.name} onChange={e => setNewEquipment(p => ({ ...p, name: e.target.value }))} data-testid="input-equipment-name" />
              </div>
              <div>
                <Label>{t("equipment_type")}</Label>
                <Select value={newEquipment.type} onValueChange={v => setNewEquipment(p => ({ ...p, type: v }))}>
                  <SelectTrigger data-testid="select-new-equipment-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["crane", "excavator", "loader", "generator", "compressor", "scaffolding", "concrete_mixer", "welding_machine", "forklift", "dump_truck", "pump", "safety_equipment", "power_tools"].map(type => (
                      <SelectItem key={type} value={type}>{t(type)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("model")}</Label>
                <Input value={newEquipment.model} onChange={e => setNewEquipment(p => ({ ...p, model: e.target.value }))} data-testid="input-equipment-model" />
              </div>
              <div>
                <Label>{t("serial_number")}</Label>
                <Input value={newEquipment.serialNumber} onChange={e => setNewEquipment(p => ({ ...p, serialNumber: e.target.value }))} data-testid="input-equipment-serial" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>{t("location")}</Label>
                <Input value={newEquipment.location} onChange={e => setNewEquipment(p => ({ ...p, location: e.target.value }))} data-testid="input-equipment-location" />
              </div>
              <div>
                <Label>{t("zone")}</Label>
                <Select value={newEquipment.zone} onValueChange={v => setNewEquipment(p => ({ ...p, zone: v }))}>
                  <SelectTrigger data-testid="select-new-equipment-zone"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["1", "2", "3", "4"].map(z => <SelectItem key={z} value={z}>{t("zone")} {z}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("quantity")}</Label>
                <Input type="number" min={1} value={newEquipment.quantity} onChange={e => setNewEquipment(p => ({ ...p, quantity: parseInt(e.target.value) || 1 }))} data-testid="input-equipment-quantity" />
              </div>
            </div>
            <div>
              <Label>{t("assigned_to")}</Label>
              <Input value={newEquipment.assignedTo} onChange={e => setNewEquipment(p => ({ ...p, assignedTo: e.target.value }))} data-testid="input-equipment-assigned" />
            </div>
            <Button
              className="w-full"
              disabled={!newEquipment.name || createEquipmentMutation.isPending}
              onClick={() => createEquipmentMutation.mutate({ projectId: PROJECT_ID, ...newEquipment })}
              data-testid="button-submit-equipment"
            >
              {createEquipmentMutation.isPending ? <Clock className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
              {t("add_equipment")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedEquipment} onOpenChange={() => setSelectedEquipment(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {selectedEquipment?.name}
            </DialogTitle>
          </DialogHeader>
          {selectedEquipment && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("equipment_type")}</p>
                  <Badge variant="secondary">{t(selectedEquipment.type)}</Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("status")}</p>
                  <Badge className={selectedEquipment.status === "operational" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : selectedEquipment.status === "under_maintenance" ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" : selectedEquipment.status === "out_of_service" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" : "bg-muted text-muted-foreground"}>
                    {t(selectedEquipment.status || "operational")}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("model")}</p>
                  <p className="text-sm font-medium">{selectedEquipment.model || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("serial_number")}</p>
                  <p className="text-sm font-medium">{selectedEquipment.serialNumber || "-"}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("condition")}</p>
                  <p className={`text-sm font-medium ${selectedEquipment.condition === "good" ? "text-green-600" : selectedEquipment.condition === "fair" ? "text-amber-600" : "text-red-600"}`}>
                    {t(selectedEquipment.condition || "good")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("location")}</p>
                  <p className="text-sm">{selectedEquipment.location || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("zone")}</p>
                  <p className="text-sm">{t("zone")} {selectedEquipment.zone}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("quantity")}</p>
                  <p className="text-sm font-medium">{selectedEquipment.quantity}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("assigned_to")}</p>
                  <p className="text-sm font-medium">{selectedEquipment.assignedTo || "-"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("last_inspection")}</p>
                  <p className="text-sm">{selectedEquipment.lastInspectionDate ? new Date(selectedEquipment.lastInspectionDate).toLocaleDateString() : "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("next_inspection")}</p>
                  <p className={`text-sm ${selectedEquipment.nextInspectionDate && new Date(selectedEquipment.nextInspectionDate) < new Date() ? "text-red-600 font-semibold" : ""}`}>
                    {selectedEquipment.nextInspectionDate ? new Date(selectedEquipment.nextInspectionDate).toLocaleDateString() : "-"}
                  </p>
                </div>
              </div>
              {selectedEquipment.certificationExpiry && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("certification_expiry")}</p>
                  <p className={`text-sm ${new Date(selectedEquipment.certificationExpiry) < new Date() ? "text-red-600 font-semibold" : ""}`}>
                    {new Date(selectedEquipment.certificationExpiry).toLocaleDateString()}
                  </p>
                </div>
              )}
              {selectedEquipment.notes && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("notes")}</p>
                  <p className="text-sm bg-muted/50 rounded-md p-2">{selectedEquipment.notes}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedActivity} onOpenChange={() => setSelectedActivity(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedActivity && getActivityTypeIcon(selectedActivity.activityType)}
              {selectedActivity?.name}
            </DialogTitle>
          </DialogHeader>
          {selectedActivity && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("activity_type")}</p>
                  <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-sm ${getActivityTypeColor(selectedActivity.activityType)}`}>
                    {getActivityTypeIcon(selectedActivity.activityType)}
                    {t(selectedActivity.activityType)}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("status")}</p>
                  {getActivityStatusBadge(selectedActivity.status)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("contractor")}</p>
                  <p className="text-sm font-medium">{selectedActivity.contractor}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("engineer")}</p>
                  <p className="text-sm font-medium">{selectedActivity.engineer}</p>
                </div>
              </div>
              {(() => {
                const villa = villasData?.find(v => v.id === selectedActivity.villaId);
                return villa ? (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">{t("villa")}</p>
                    <p className="text-sm font-medium">{villa.unitNumber} ({t("block")} {villa.block})</p>
                  </div>
                ) : null;
              })()}
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("work_team")} ({selectedActivity.teamSize})</p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {selectedActivity.teamMembers?.split(",").map((member, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs">{member.trim()}</Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedVilla} onOpenChange={() => setSelectedVilla(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              {selectedVilla?.unitNumber} - {t("block")} {selectedVilla?.block} ({t("zone")} {selectedVilla?.zone})
            </DialogTitle>
          </DialogHeader>
          {selectedVilla && (() => {
            const villaActs = getVillaActivities(selectedVilla.id);
            const eff = getVillaEffectivenessColor(selectedVilla.id);
            return (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Badge className={eff.color}>{eff.label}</Badge>
                  <span className="text-sm text-muted-foreground">
                    {villaActs.length} {t("activities")} | {villaActs.reduce((s, a) => s + (a.teamSize || 0), 0)} {t("total_workers")}
                  </span>
                </div>
                {villaActs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">{t("no_activities")}</p>
                ) : (
                  <div className="space-y-2">
                    {villaActs.map((act) => (
                      <div key={act.id} className="flex items-center gap-3 p-3 rounded-md bg-muted/40" data-testid={`villa-detail-activity-${act.id}`}>
                        <div className={`p-1.5 rounded-md shrink-0 ${getActivityTypeColor(act.activityType)}`}>
                          {getActivityTypeIcon(act.activityType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{act.name}</p>
                          <p className="text-xs text-muted-foreground">{act.contractor} | {act.engineer}</p>
                          <p className="text-xs text-muted-foreground">{t("team_size")}: {act.teamSize}</p>
                        </div>
                        {getActivityStatusBadge(act.status)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedPermit} onOpenChange={(open) => !open && setSelectedPermit(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto" data-testid="dialog-permit-details">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedPermit?.type === 'gate_pass' ? <Truck className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
              {selectedPermit?.type === 'gate_pass' ? t("gate_pass") : t("ptw")} #{selectedPermit?.id}
            </DialogTitle>
          </DialogHeader>
          {selectedPermit && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                {getPermitStatusBadge(selectedPermit.status)}
                <span className="text-xs text-muted-foreground">
                  {new Date(selectedPermit.createdAt || '').toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {selectedPermit.type === 'ptw' && (() => {
                const activityMap: Record<string, string> = { hot_work: t("hot_work"), cold_work: t("cold_work"), confined_space: t("confined_space"), height_work: t("height_work"), excavation: t("excavation"), electrical: t("electrical"), lifting: t("lifting"), scaffolding: t("scaffolding") };
                const activityIconMap: Record<string, typeof Flame> = { hot_work: Flame, electrical: Zap, excavation: Mountain, lifting: ChevronsUp, confined_space: Box, height_work: ChevronsUp, cold_work: Wrench };
                const ActivityIcon = selectedPermit.activityType ? activityIconMap[selectedPermit.activityType] || HardHat : HardHat;
                const resolvedVillas = selectedPermit.villaIds && Array.isArray(selectedPermit.villaIds)
                  ? (selectedPermit.villaIds as number[]).map(vid => villasData?.find(v => v.id === vid)).filter(Boolean)
                  : [];
                const firstVilla = resolvedVillas[0];
                const workersArr = selectedPermit.workers && Array.isArray(selectedPermit.workers)
                  ? (selectedPermit.workers as Array<{name: string; idNumber: string}>)
                  : [];

                return (
                <div className="space-y-4">
                  {(selectedPermit as any).activityName && (
                    <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
                      <div className="p-2 rounded-md bg-indigo-100 text-indigo-600 dark:bg-indigo-900 dark:text-indigo-300">
                        <HardHat className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">{t("activity_name")}</p>
                        <p className="text-sm font-semibold" data-testid="text-permit-detail-activity-name">
                          {t((selectedPermit as any).activityName)}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
                    <div className="p-2 rounded-md bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300">
                      <ActivityIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t("activity_type")}</p>
                      <p className="text-sm font-semibold" data-testid="text-permit-detail-activity">
                        {selectedPermit.activityType ? (activityMap[selectedPermit.activityType] || selectedPermit.activityType) : "—"}
                        {(selectedPermit as any).isHeightWork && (
                          <Badge variant="destructive" className="ms-2 text-[10px]">{t("height_above_1_8")}</Badge>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-md bg-muted/50">
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                      <MapPin className="w-3 h-3" /> {t("villa_location")}
                    </p>
                    {resolvedVillas.length > 0 ? (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          {resolvedVillas.map((villa) => (
                            <Badge key={villa!.id} variant="secondary" className="text-xs" data-testid={`badge-detail-villa-${villa!.id}`}>
                              <Home className="w-3 h-3 mr-1" />
                              {villa!.unitNumber}
                            </Badge>
                          ))}
                        </div>
                        {firstVilla && (
                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1"><Layers className="w-3 h-3" /> {t("block")}: {firstVilla.block}</span>
                            <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {t("zone")}: {firstVilla.zone}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">—</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-md bg-muted/50">
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <HardHat className="w-3 h-3" /> {t("supervisor_name")}
                      </p>
                      <p className="text-sm font-medium mt-0.5" data-testid="text-permit-detail-supervisor">{selectedPermit.supervisorName || "—"}</p>
                    </div>
                    <div className="p-3 rounded-md bg-muted/50">
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Users className="w-3 h-3" /> {t("number_of_workers")}
                      </p>
                      <p className="text-sm font-medium mt-0.5" data-testid="text-permit-detail-workers">{selectedPermit.workerCount || "—"}</p>
                    </div>
                  </div>

                  <div className="p-3 rounded-md bg-muted/50">
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                      <Wrench className="w-3 h-3" /> {t("tools_used")}
                    </p>
                    <p className="text-sm" data-testid="text-permit-detail-tools">{selectedPermit.toolsDescription || "—"}</p>
                  </div>

                  {(selectedPermit.toolsPhotoUrl || selectedPermit.workPhotoUrl) && (
                    <div className={`grid gap-3 ${selectedPermit.toolsPhotoUrl && selectedPermit.workPhotoUrl ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {selectedPermit.toolsPhotoUrl && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">{t("tools_photo_upload")}</p>
                          <img src={selectedPermit.toolsPhotoUrl} alt="Tools" className="rounded-md w-full max-h-48 object-cover" data-testid="img-permit-tools-photo" />
                        </div>
                      )}
                      {selectedPermit.workPhotoUrl && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">{t("work_photo")}</p>
                          <img src={selectedPermit.workPhotoUrl} alt="Work" className="rounded-md w-full max-h-48 object-cover" data-testid="img-permit-work-photo" />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-3 rounded-md bg-muted/50">
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                      <Users className="w-3 h-3" /> {t("worker_details")} {workersArr.length > 0 ? `(${workersArr.length})` : ""}
                    </p>
                    {workersArr.length > 0 ? (
                      <div className="space-y-1.5">
                        {workersArr.map((w, i) => (
                          <div key={i} className="flex items-center justify-between text-sm p-1.5 rounded bg-background/60" data-testid={`row-worker-detail-${i}`}>
                            <span className="font-medium">{w.name}</span>
                            {w.idNumber && (
                              <span className="text-xs text-muted-foreground font-mono">{t("worker_id_number")}: {w.idNumber}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">—</p>
                    )}
                  </div>

                  <div className="p-3 rounded-md bg-muted/50">
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                      <ClipboardList className="w-3 h-3" /> {t("details_risk_assessment")}
                    </p>
                    <p className="text-sm whitespace-pre-wrap" data-testid="text-permit-detail-desc">{selectedPermit.details || "—"}</p>
                  </div>
                </div>
                );
              })()}

              {selectedPermit.type === 'gate_pass' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Building2 className="w-3 h-3" /> {t("company_name")}</p>
                      <p className="text-sm font-medium" data-testid="text-permit-detail-company">{selectedPermit.companyName || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Truck className="w-3 h-3" /> {t("plate_number")}</p>
                      <p className="text-sm font-medium font-mono" data-testid="text-permit-detail-plate">{selectedPermit.plateNumber || "—"}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">{t("vehicle_type")}</p>
                      <p className="text-sm">{selectedPermit.vehicleType || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Users className="w-3 h-3" /> {t("worker_count")}</p>
                      <p className="text-sm font-medium">{selectedPermit.workerCount || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t("driver_details")}</p>
                      <p className="text-sm">{selectedPermit.driverDetails || "—"}</p>
                    </div>
                  </div>

                  {selectedPermit.materialDescription && (
                    <div>
                      <p className="text-xs text-muted-foreground">{t("material_desc")}</p>
                      <p className="text-sm">{selectedPermit.materialDescription}</p>
                    </div>
                  )}

                  {selectedPermit.toolsDescription && (
                    <div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Wrench className="w-3 h-3" /> {t("tools_in_vehicle")}</p>
                      <p className="text-sm">{selectedPermit.toolsDescription}</p>
                    </div>
                  )}

                  {selectedPermit.toolsPhotoUrl && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t("tools_photo")}</p>
                      <img src={selectedPermit.toolsPhotoUrl} alt="Tools" className="rounded-md max-h-48 object-cover" />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                    <div data-testid="text-permit-detail-entry">
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> {t("entry_time")}</p>
                      <p className="text-sm font-medium">
                        {selectedPermit.entryTime
                          ? new Date(selectedPermit.entryTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', year: 'numeric', month: 'short', day: 'numeric' })
                          : "—"}
                      </p>
                    </div>
                    <div data-testid="text-permit-detail-exit">
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> {t("exit_time")}</p>
                      <p className="text-sm font-medium">
                        {selectedPermit.exitTime
                          ? new Date(selectedPermit.exitTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', year: 'numeric', month: 'short', day: 'numeric' })
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("suspend_permit")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirm_suspend_permit")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-suspend">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSuspendPermit} data-testid="button-confirm-suspend" className="bg-destructive text-destructive-foreground">
              {t("confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={suspendAllDialogOpen} onOpenChange={setSuspendAllDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("suspend_all_permits")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirm_suspend_all")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-suspend-all">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSuspendAll} data-testid="button-confirm-suspend-all" className="bg-destructive text-destructive-foreground">
              {t("confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={reactivateDialogOpen} onOpenChange={setReactivateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("reactivate_permit")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirm_reactivate_permit")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-reactivate">{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReactivatePermit} data-testid="button-confirm-reactivate">
              {t("confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
