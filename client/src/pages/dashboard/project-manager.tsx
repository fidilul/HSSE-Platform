import { useLanguage } from "@/hooks/use-language";
import { useManpowerStats, useObservations } from "@/hooks/use-stats";
import { useViolations } from "@/hooks/use-violations";
import { usePermits } from "@/hooks/use-permits";
import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { Activity as ActivityType, Villa, Equipment } from "@shared/schema";
import { fetchJson } from "@/lib/queryClient";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { CollapsiblePanel } from "@/components/collapsible-panel";
import { DashboardError } from "@/components/dashboard-error";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { Users, AlertTriangle, ClipboardList, ShieldCheck, FileText, Truck, Clock, CheckCircle2, XCircle, AlertCircle, Activity, Loader2, Home, Package, Wrench, HardHat, Flame, Zap, Mountain, Building2, Settings, MapPin, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useState } from "react";

const PROJECT_ID = 1;

export default function ProjectManagerDashboard() {
  const { t, language } = useLanguage();
  const [allOpen, setAllOpen] = useState<boolean | undefined>(undefined);
  const { data: manpower, isLoading: loadingManpower, isError: manpowerError } = useManpowerStats(PROJECT_ID);
  const { data: observations, isLoading: loadingObs, isError: observationsError } = useObservations(PROJECT_ID);
  const { data: violations, isLoading: loadingViolations, isError: violationsError } = useViolations(PROJECT_ID);
  const { data: permits, isLoading: loadingPermits, isError: permitsError } = usePermits(PROJECT_ID);

  const { data: activitiesData, isLoading: loadingActivities, isError: activitiesError } = useQuery<ActivityType[]>({
    queryKey: [api.activities.list.path, PROJECT_ID],
    queryFn: async () => fetchJson(`${api.activities.list.path}?projectId=${PROJECT_ID}`, api.activities.list.responses[200]),
  });
  const { data: villasData, isLoading: loadingVillas, isError: villasError } = useQuery<Villa[]>({
    queryKey: [api.villas.list.path, PROJECT_ID],
    queryFn: async () => fetchJson(`${api.villas.list.path}?projectId=${PROJECT_ID}`, api.villas.list.responses[200]),
  });
  const { data: equipmentData, isLoading: loadingEquipment, isError: equipmentError } = useQuery<Equipment[]>({
    queryKey: [api.equipment.list.path, PROJECT_ID],
    queryFn: async () => fetchJson(`${api.equipment.list.path}?projectId=${PROJECT_ID}`, api.equipment.list.responses[200]),
  });

  const isLoading = loadingManpower || loadingObs || loadingViolations || loadingPermits;
  const hasLoadError = manpowerError || observationsError || violationsError || permitsError || activitiesError || villasError || equipmentError;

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
  ];

  const stats = [
    { label: t("manpower"), value: manpower?.[manpower.length - 1]?.count || 0, icon: Users, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950" },
    { label: t("open_violations"), value: openViolations.length, icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-50 dark:bg-orange-950" },
    { label: t("safety_score"), value: `${safetyScore}%`, icon: ShieldCheck, color: safetyScore >= 70 ? "text-green-500" : "text-red-500", bg: safetyScore >= 70 ? "bg-green-50 dark:bg-green-950" : "bg-red-50 dark:bg-red-950" },
    { label: t("pending_permits_count"), value: pendingPermits.length, icon: Clock, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-950" },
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
      default: return <Badge variant="secondary" className="gap-1" data-testid={`badge-permit-${status}`}><Clock className="w-3 h-3" /> {t("pending")}</Badge>;
    }
  };

  const getViolationTypeLabel = (type: string) => {
    const map: Record<string, string> = { ppe: t("missing_ppe"), height: t("working_at_height"), electrical: t("electrical_hazard"), housekeeping: t("poor_housekeeping") };
    return map[type] || type;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h1 className="text-3xl font-bold font-display" data-testid="text-dashboard-title">{t("dashboard")}</h1>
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
          title={t("recent_permits")}
          icon={<FileText className="h-4 w-4 text-purple-500" />}
          summary={<Badge variant="secondary">{permits?.length || 0} {t("total")}</Badge>}
          open={allOpen}
          testId="card-recent-permits"
        >
          <div className="space-y-3">
            {permits?.slice(0, 5).map((permit) => (
              <div key={permit.id} className="flex items-center gap-3 p-3 rounded-md bg-muted/40" data-testid={`item-permit-${permit.id}`}>
                <div className={`p-2 rounded-md shrink-0 ${permit.type === 'gate_pass' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300' : 'bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300'}`}>
                  {permit.type === 'gate_pass' ? <Truck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{permit.type === 'gate_pass' ? t("gate_pass") : t("ptw")}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {permit.type === 'gate_pass' ? permit.materialDescription : permit.details}
                  </p>
                </div>
                {getPermitStatusBadge(permit.status)}
              </div>
            ))}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <CollapsiblePanel
          title={t("activities")}
          icon={<Activity className="h-4 w-4 text-blue-500" />}
          summary={!loadingActivities ? <Badge variant="secondary">{activitiesData?.length || 0} {t("total")}</Badge> : undefined}
          open={allOpen}
          testId="card-pm-activities"
        >
            {loadingActivities ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">{[0,1,2,3].map(i => <Skeleton key={i} className="h-16" />)}</div>
                <Skeleton className="h-4 w-32 mx-auto" />
                {[0,1,2].map(i => <Skeleton key={i} className="h-6" />)}
              </div>
            ) : (() => {
              const acts = activitiesData || [];
              const inProgress = acts.filter(a => a.status === "in_progress");
              const completed = acts.filter(a => a.status === "completed");
              const suspended = acts.filter(a => a.status === "suspended");
              const onHold = acts.filter(a => a.status === "on_hold");
              const actByType: Record<string, number> = {};
              acts.forEach(a => { actByType[a.activityType] = (actByType[a.activityType] || 0) + 1; });
              const totalWorkers = acts.reduce((s, a) => s + (a.teamSize || 0), 0);

              const typeIcons: Record<string, any> = {
                structural: <Building2 className="h-3 w-3" />,
                electrical: <Zap className="h-3 w-3" />,
                plumbing: <Wrench className="h-3 w-3" />,
                fire_safety: <Flame className="h-3 w-3" />,
                excavation: <Mountain className="h-3 w-3" />,
                scaffolding: <HardHat className="h-3 w-3" />,
              };

              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-md bg-blue-50 dark:bg-blue-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{inProgress.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("in_progress")}</p>
                    </div>
                    <div className="rounded-md bg-green-50 dark:bg-green-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-green-600 dark:text-green-400">{completed.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("completed")}</p>
                    </div>
                    <div className="rounded-md bg-red-50 dark:bg-red-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-red-600 dark:text-red-400">{suspended.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("suspended")}</p>
                    </div>
                    <div className="rounded-md bg-amber-50 dark:bg-amber-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{onHold.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("on_hold")}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Users className="h-3 w-3" /> {totalWorkers} {t("total_workers")}
                  </div>
                  <div className="space-y-1.5">
                    {Object.entries(actByType).slice(0, 5).map(([type, count]) => (
                      <div key={type} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs">
                          {typeIcons[type] || <Activity className="h-3 w-3" />}
                          <span>{t(type)}</span>
                        </div>
                        <Badge variant="secondary" className="text-[10px]">{count}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
        </CollapsiblePanel>

        <CollapsiblePanel
          title={t("equipment_dashboard")}
          icon={<Package className="h-4 w-4 text-indigo-500" />}
          summary={!loadingEquipment ? <Badge variant="secondary">{equipmentData?.length || 0} {t("total")}</Badge> : undefined}
          open={allOpen}
          testId="card-pm-equipment"
        >
            {loadingEquipment ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">{[0,1,2,3].map(i => <Skeleton key={i} className="h-16" />)}</div>
                <Skeleton className="h-4 w-32 mx-auto" />
                {[0,1,2].map(i => <Skeleton key={i} className="h-6" />)}
              </div>
            ) : (() => {
              const eqs = equipmentData || [];
              const operational = eqs.filter(e => e.status === "operational");
              const maintenance = eqs.filter(e => e.status === "under_maintenance");
              const outOfService = eqs.filter(e => e.status === "out_of_service");
              const idle = eqs.filter(e => e.status === "idle");
              const totalQty = eqs.reduce((s, e) => s + (e.quantity || 0), 0);
              const overdueInspection = eqs.filter(e => e.nextInspectionDate && new Date(e.nextInspectionDate) < new Date());
              const expiredCert = eqs.filter(e => e.certificationExpiry && new Date(e.certificationExpiry) < new Date());

              const byType: Record<string, number> = {};
              eqs.forEach(e => { byType[e.type] = (byType[e.type] || 0) + (e.quantity || 1); });
              const sortedTypes = Object.entries(byType).sort((a, b) => b[1] - a[1]);

              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-md bg-green-50 dark:bg-green-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-green-600 dark:text-green-400">{operational.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("operational")}</p>
                    </div>
                    <div className="rounded-md bg-amber-50 dark:bg-amber-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{maintenance.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("under_maintenance")}</p>
                    </div>
                    <div className="rounded-md bg-red-50 dark:bg-red-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-red-600 dark:text-red-400">{outOfService.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("out_of_service")}</p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2.5 text-center">
                      <p className="text-lg font-bold">{idle.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("idle")}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Package className="h-3 w-3" /> {totalQty} {t("total_units")}
                  </div>
                  {(overdueInspection.length > 0 || expiredCert.length > 0) && (
                    <div className="space-y-1">
                      {overdueInspection.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                          <AlertTriangle className="h-3 w-3" />
                          {overdueInspection.length} {t("overdue_inspection")}
                        </div>
                      )}
                      {expiredCert.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3 w-3" />
                          {expiredCert.length} {t("cert_expired")}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {sortedTypes.slice(0, 5).map(([type, qty]) => (
                      <div key={type} className="flex items-center justify-between gap-2">
                        <span className="text-xs">{t(type)}</span>
                        <Badge variant="secondary" className="text-[10px]">{qty}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
        </CollapsiblePanel>

        <CollapsiblePanel
          title={t("villas")}
          icon={<Home className="h-4 w-4 text-teal-500" />}
          summary={!loadingVillas ? <Badge variant="secondary">{villasData?.length || 0} {t("total")}</Badge> : undefined}
          open={allOpen}
          testId="card-pm-villas"
        >
            {loadingVillas ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">{[0,1,2,3].map(i => <Skeleton key={i} className="h-16" />)}</div>
                <Skeleton className="h-4 w-32 mx-auto" />
                {[0,1,2,3].map(i => <Skeleton key={i} className="h-10" />)}
              </div>
            ) : (() => {
              const villas = villasData || [];
              const acts = activitiesData || [];
              const zones = ["1", "2", "3", "4"];

              const zoneStats = zones.map(z => {
                const zVillas = villas.filter(v => v.zone === z);
                const zActs = acts.filter(a => zVillas.some(v => v.id === a.villaId));
                const activeActs = zActs.filter(a => a.status === "in_progress");
                const completedActs = zActs.filter(a => a.status === "completed");
                const workers = zActs.reduce((s, a) => s + (a.teamSize || 0), 0);
                return { zone: z, villas: zVillas.length, activities: zActs.length, active: activeActs.length, completed: completedActs.length, workers };
              });

              const totalWorkers = acts.reduce((s, a) => s + (a.teamSize || 0), 0);
              const villaIds = acts.map(a => a.villaId).filter(Boolean) as number[];
              const villasWithActivity = Array.from(new Set(villaIds)).length;
              const blockSet = Array.from(new Set(villas.map(v => v.block)));
              const blocks = blockSet;

              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-md bg-teal-50 dark:bg-teal-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-teal-600 dark:text-teal-400">{villas.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("villas")}</p>
                    </div>
                    <div className="rounded-md bg-blue-50 dark:bg-blue-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{villasWithActivity}</p>
                      <p className="text-[10px] text-muted-foreground">{t("active_villas")}</p>
                    </div>
                    <div className="rounded-md bg-purple-50 dark:bg-purple-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-purple-600 dark:text-purple-400">{blocks.length}</p>
                      <p className="text-[10px] text-muted-foreground">{t("blocks")}</p>
                    </div>
                    <div className="rounded-md bg-indigo-50 dark:bg-indigo-950/40 p-2.5 text-center">
                      <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">4</p>
                      <p className="text-[10px] text-muted-foreground">{t("zones")}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                    <Users className="h-3 w-3" /> {totalWorkers} {t("total_workers")}
                  </div>
                  <div className="space-y-1.5">
                    {zoneStats.map(zs => (
                      <div key={zs.zone} className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-2">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs font-medium">{t("zone")} {zs.zone}</span>
                          <span className="text-[10px] text-muted-foreground">({zs.villas} {t("villas")})</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {zs.active > 0 && <div className="w-4 h-1.5 rounded-full bg-blue-500" title={`${zs.active} ${t("in_progress")}`} />}
                          {zs.completed > 0 && <div className="w-4 h-1.5 rounded-full bg-green-500" title={`${zs.completed} ${t("completed")}`} />}
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Users className="h-2.5 w-2.5" />{zs.workers}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
        </CollapsiblePanel>
      </div>
    </div>
  );
}
