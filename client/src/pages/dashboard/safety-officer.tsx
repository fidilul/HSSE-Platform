import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useCreateViolation } from "@/hooks/use-violations";
import { useAuthStore } from "@/hooks/use-auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, fetchJson, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { api } from "@shared/routes";
import type { SafetyTask } from "@shared/schema";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Camera, AlertTriangle, Loader2, CalendarDays, CalendarRange, CalendarClock,
  ClipboardCheck, FileText, GraduationCap, Wrench, Users, Search as SearchIcon,
  CheckCircle2, Clock, AlertCircle, Play, Plus, Eye, MapPin, Layers
} from "lucide-react";
import { format } from "date-fns";

const PROJECT_ID = 1;

export default function SafetyOfficerDashboard() {
  const { t } = useLanguage();
  const { user } = useAuthStore();
  const { toast } = useToast();
  const { mutate: createViolation, isPending } = useCreateViolation();

  const [form, setForm] = useState({
    type: "",
    description: "",
    subcontractorId: "",
  });

  const [activeTab, setActiveTab] = useState<"daily" | "weekly" | "monthly">("daily");
  const [selectedTask, setSelectedTask] = useState<SafetyTask | null>(null);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    frequency: "daily",
    category: "inspection",
    assignedTo: "",
    zone: "",
    priority: "medium",
  });

  const { data: tasksData, isLoading: loadingTasks } = useQuery<SafetyTask[]>({
    queryKey: [`${api.safetyTasks.list.path}?projectId=${PROJECT_ID}`],
    queryFn: async () => fetchJson(`${api.safetyTasks.list.path}?projectId=${PROJECT_ID}`, api.safetyTasks.list.responses[200]),
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, updates }: { taskId: number; updates: Partial<SafetyTask> }) => {
      const res = await apiRequest("PATCH", `/api/safety-tasks/${taskId}`, updates);
      return api.safetyTasks.update.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${api.safetyTasks.list.path}?projectId=${PROJECT_ID}`] });
      toast({ title: t("task_updated") });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: async (task: any) => {
      const res = await apiRequest("POST", api.safetyTasks.create.path, task);
      return api.safetyTasks.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${api.safetyTasks.list.path}?projectId=${PROJECT_ID}`] });
      toast({ title: t("task_added") });
      setShowAddTask(false);
      setNewTask({ title: "", description: "", frequency: "daily", category: "inspection", assignedTo: "", zone: "", priority: "medium" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    createViolation({
      projectId: PROJECT_ID,
      reportedBy: user.id,
      type: form.type,
      description: form.description,
      subcontractorId: form.subcontractorId ? parseInt(form.subcontractorId) : undefined,
      photoUrl: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&q=80",
    }, {
      onSuccess: () => {
        setForm({ type: "", description: "", subcontractorId: "" });
      }
    });
  };

  const handleAddTask = () => {
    if (!newTask.title) return;
    createTaskMutation.mutate({
      projectId: PROJECT_ID,
      ...newTask,
      dueDate: new Date().toISOString(),
    });
  };

  const handleMarkCompleted = (taskId: number) => {
    updateTaskMutation.mutate({
      taskId,
      updates: { status: "completed", completedAt: new Date() },
    });
  };

  const handleStartTask = (taskId: number) => {
    updateTaskMutation.mutate({
      taskId,
      updates: { status: "in_progress" },
    });
  };

  const filteredTasks = (tasksData || []).filter(t => t.frequency === activeTab);

  const dailyTasks = (tasksData || []).filter(t => t.frequency === "daily");
  const weeklyTasks = (tasksData || []).filter(t => t.frequency === "weekly");
  const monthlyTasks = (tasksData || []).filter(t => t.frequency === "monthly");

  const getTaskStats = (tasks: SafetyTask[]) => ({
    total: tasks.length,
    completed: tasks.filter(t => t.status === "completed").length,
    inProgress: tasks.filter(t => t.status === "in_progress").length,
    pending: tasks.filter(t => t.status === "pending").length,
    overdue: tasks.filter(t => t.status === "overdue").length,
  });

  const getCategoryIcon = (category: string) => {
    const map: Record<string, typeof ClipboardCheck> = {
      inspection: ClipboardCheck,
      documentation: FileText,
      training: GraduationCap,
      equipment: Wrench,
      meeting: Users,
      audit: SearchIcon,
    };
    const Icon = map[category] || ClipboardCheck;
    return <Icon className="w-4 h-4" />;
  };

  const getCategoryColor = (category: string) => {
    const map: Record<string, string> = {
      inspection: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
      documentation: "bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300",
      training: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
      equipment: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      meeting: "bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-300",
      audit: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
    };
    return map[category] || "bg-muted text-muted-foreground";
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "completed": return <Badge className="bg-green-500" data-testid={`badge-task-${status}`}><CheckCircle2 className="w-3 h-3 mr-1" />{t("completed")}</Badge>;
      case "in_progress": return <Badge className="bg-blue-500" data-testid={`badge-task-${status}`}><Play className="w-3 h-3 mr-1" />{t("in_progress")}</Badge>;
      case "overdue": return <Badge variant="destructive" data-testid={`badge-task-${status}`}><AlertCircle className="w-3 h-3 mr-1" />{t("overdue")}</Badge>;
      default: return <Badge variant="secondary" data-testid={`badge-task-${status}`}><Clock className="w-3 h-3 mr-1" />{t("pending")}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string | null) => {
    switch (priority) {
      case "critical": return <Badge variant="destructive">{t("critical")}</Badge>;
      case "high": return <Badge className="bg-orange-500">{t("high")}</Badge>;
      case "medium": return <Badge className="bg-yellow-500 text-black">{t("medium")}</Badge>;
      case "low": return <Badge className="bg-green-500">{t("low")}</Badge>;
      default: return <Badge variant="secondary">{priority}</Badge>;
    }
  };

  const tabData = [
    { key: "daily" as const, label: t("daily"), icon: CalendarDays, tasks: dailyTasks, color: "text-blue-500", bgActive: "bg-blue-500 text-white" },
    { key: "weekly" as const, label: t("weekly"), icon: CalendarRange, tasks: weeklyTasks, color: "text-violet-500", bgActive: "bg-violet-500 text-white" },
    { key: "monthly" as const, label: t("monthly"), icon: CalendarClock, tasks: monthlyTasks, color: "text-amber-500", bgActive: "bg-amber-500 text-white" },
  ];

  const currentStats = getTaskStats(filteredTasks);
  const progressPercent = currentStats.total > 0 ? Math.round((currentStats.completed / currentStats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <Card data-testid="card-task-schedule">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-lg flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-blue-500" />
              {t("task_schedule")}
            </CardTitle>
            <Button onClick={() => setShowAddTask(true)} data-testid="button-add-task">
              <Plus className="w-4 h-4 mr-1" />
              {t("add_task")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2" data-testid="tabs-frequency">
            {tabData.map(tab => {
              const stats = getTaskStats(tab.tasks);
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-1 flex flex-col items-center gap-1.5 p-3 rounded-md border transition-all ${
                    isActive ? `${tab.bgActive} border-transparent` : "border-muted hover-elevate"
                  }`}
                  data-testid={`tab-${tab.key}`}
                >
                  <tab.icon className={`w-5 h-5 ${isActive ? "" : tab.color}`} />
                  <span className="text-sm font-semibold">{tab.label}</span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span>{stats.total} {t("total")}</span>
                    {stats.completed > 0 && (
                      <span className={`flex items-center gap-0.5 ${isActive ? "opacity-80" : "text-green-600 dark:text-green-400"}`}>
                        <CheckCircle2 className="w-3 h-3" />{stats.completed}
                      </span>
                    )}
                    {stats.overdue > 0 && (
                      <span className={`flex items-center gap-0.5 ${isActive ? "opacity-80" : "text-red-600 dark:text-red-400"}`}>
                        <AlertCircle className="w-3 h-3" />{stats.overdue}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 p-3 rounded-md bg-muted/30">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium">{t("task_progress")}</span>
                <span className="text-sm font-bold">{progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-green-500 transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
              <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" />{currentStats.completed}</span>
              <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-blue-500" />{currentStats.pending + currentStats.inProgress}</span>
              {currentStats.overdue > 0 && <span className="flex items-center gap-1"><AlertCircle className="w-3 h-3 text-red-500" />{currentStats.overdue}</span>}
            </div>
          </div>

          {loadingTasks ? (
            <div className="space-y-3">
              {[0,1,2].map(i => <Skeleton key={i} className="h-20 w-full" />)}
            </div>
          ) : filteredTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t("no_tasks")}</p>
          ) : (
            <div className="space-y-2">
              {filteredTasks.map(task => (
                <div
                  key={task.id}
                  className={`flex items-start gap-3 p-3 rounded-md border hover-elevate cursor-pointer transition-all ${
                    task.status === "completed" ? "bg-green-50/50 dark:bg-green-950/20 border-green-200 dark:border-green-800" :
                    task.status === "overdue" ? "bg-red-50/50 dark:bg-red-950/20 border-red-200 dark:border-red-800" :
                    task.status === "in_progress" ? "bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800" :
                    "border-muted"
                  }`}
                  onClick={() => setSelectedTask(task)}
                  data-testid={`card-task-${task.id}`}
                >
                  <div className={`p-2 rounded-md shrink-0 ${getCategoryColor(task.category)}`}>
                    {getCategoryIcon(task.category)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <p className={`text-sm font-semibold ${task.status === "completed" ? "line-through opacity-60" : ""}`}>
                        {task.title}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {getPriorityBadge(task.priority)}
                        {getStatusBadge(task.status)}
                      </div>
                    </div>

                    {task.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{task.description}</p>
                    )}

                    <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                      {task.assignedTo && (
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {task.assignedTo}
                        </span>
                      )}
                      {task.zone && (
                        <span className="flex items-center gap-1">
                          <Layers className="w-3 h-3" />
                          {t("zone")} {task.zone}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {t(task.category)}
                      </span>
                      {task.dueDate && (
                        <span className="flex items-center gap-1">
                          <CalendarDays className="w-3 h-3" />
                          {format(new Date(task.dueDate), "MMM d")}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    {task.status === "pending" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => { e.stopPropagation(); handleStartTask(task.id); }}
                        data-testid={`button-start-task-${task.id}`}
                      >
                        <Play className="w-3 h-3 mr-1" />
                        {t("mark_in_progress")}
                      </Button>
                    )}
                    {(task.status === "in_progress" || task.status === "overdue") && (
                      <Button
                        size="sm"
                        onClick={(e) => { e.stopPropagation(); handleMarkCompleted(task.id); }}
                        data-testid={`button-complete-task-${task.id}`}
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        {t("mark_completed")}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-t-4 border-t-orange-500" data-testid="card-violation-form">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" />
            {t("create_violation")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>{t("subcontractor")}</Label>
              <Select
                value={form.subcontractorId}
                onValueChange={(val) => setForm({...form, subcontractorId: val})}
              >
                <SelectTrigger data-testid="select-contractor">
                  <SelectValue placeholder={t("select_contractor")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Alpha Construction</SelectItem>
                  <SelectItem value="2">Beta Electrical</SelectItem>
                  <SelectItem value="3">Gamma Plumbing</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("type")}</Label>
              <Select
                value={form.type}
                onValueChange={(val) => setForm({...form, type: val})}
                required
              >
                <SelectTrigger data-testid="select-violation-type">
                  <SelectValue placeholder={t("violation_type")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ppe">{t("missing_ppe")}</SelectItem>
                  <SelectItem value="height">{t("working_at_height")}</SelectItem>
                  <SelectItem value="electrical">{t("electrical_hazard")}</SelectItem>
                  <SelectItem value="housekeeping">{t("poor_housekeeping")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("description")}</Label>
              <Textarea
                required
                value={form.description}
                onChange={(e) => setForm({...form, description: e.target.value})}
                placeholder={t("violation_details_placeholder")}
                className="h-24 resize-none"
                data-testid="input-violation-description"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("evidence_photo")}</Label>
              <div className="border-2 border-dashed rounded-md p-6 flex flex-col items-center justify-center text-muted-foreground hover-elevate cursor-pointer">
                <Camera className="h-6 w-6 mb-2" />
                <span className="text-sm">{t("tap_to_take_photo")}</span>
                <Input type="file" className="hidden" accept="image/*" data-testid="input-photo" />
              </div>
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={isPending}
              data-testid="button-submit-violation"
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("submit")}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Dialog open={!!selectedTask} onOpenChange={() => setSelectedTask(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedTask && getCategoryIcon(selectedTask.category)}
              {selectedTask?.title}
            </DialogTitle>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                {getStatusBadge(selectedTask.status)}
                {getPriorityBadge(selectedTask.priority)}
                <Badge variant="secondary">{t(selectedTask.frequency)}</Badge>
                <Badge variant="secondary" className={getCategoryColor(selectedTask.category)}>
                  {getCategoryIcon(selectedTask.category)}
                  <span className="ml-1">{t(selectedTask.category)}</span>
                </Badge>
              </div>

              {selectedTask.description && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">{t("task_description")}</p>
                  <p className="text-sm">{selectedTask.description}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {selectedTask.assignedTo && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">{t("assigned_to")}</p>
                    <p className="text-sm font-medium">{selectedTask.assignedTo}</p>
                  </div>
                )}
                {selectedTask.zone && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">{t("zone")}</p>
                    <p className="text-sm font-medium">{t("zone")} {selectedTask.zone}</p>
                  </div>
                )}
                {selectedTask.dueDate && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">{t("due_date")}</p>
                    <p className="text-sm font-medium">{format(new Date(selectedTask.dueDate), "MMM d, yyyy")}</p>
                  </div>
                )}
                {selectedTask.completedAt && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">{t("completed_at")}</p>
                    <p className="text-sm font-medium">{format(new Date(selectedTask.completedAt), "MMM d, yyyy")}</p>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                {selectedTask.status === "pending" && (
                  <Button className="flex-1" variant="outline" onClick={() => { handleStartTask(selectedTask.id); setSelectedTask(null); }} data-testid="button-dialog-start">
                    <Play className="w-4 h-4 mr-1" />
                    {t("mark_in_progress")}
                  </Button>
                )}
                {(selectedTask.status === "in_progress" || selectedTask.status === "overdue") && (
                  <Button className="flex-1" onClick={() => { handleMarkCompleted(selectedTask.id); setSelectedTask(null); }} data-testid="button-dialog-complete">
                    <CheckCircle2 className="w-4 h-4 mr-1" />
                    {t("mark_completed")}
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showAddTask} onOpenChange={setShowAddTask}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {t("add_new_task")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("task_title")}</Label>
              <Input
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                placeholder={t("task_title")}
                data-testid="input-new-task-title"
              />
            </div>
            <div className="space-y-2">
              <Label>{t("task_description")}</Label>
              <Textarea
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                placeholder={t("task_description")}
                className="h-20 resize-none"
                data-testid="input-new-task-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t("select_frequency")}</Label>
                <Select value={newTask.frequency} onValueChange={(val) => setNewTask({ ...newTask, frequency: val })}>
                  <SelectTrigger data-testid="select-new-task-frequency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">{t("daily")}</SelectItem>
                    <SelectItem value="weekly">{t("weekly")}</SelectItem>
                    <SelectItem value="monthly">{t("monthly")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("select_category")}</Label>
                <Select value={newTask.category} onValueChange={(val) => setNewTask({ ...newTask, category: val })}>
                  <SelectTrigger data-testid="select-new-task-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inspection">{t("inspection")}</SelectItem>
                    <SelectItem value="documentation">{t("documentation")}</SelectItem>
                    <SelectItem value="training">{t("training")}</SelectItem>
                    <SelectItem value="equipment">{t("equipment")}</SelectItem>
                    <SelectItem value="meeting">{t("meeting")}</SelectItem>
                    <SelectItem value="audit">{t("audit")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t("select_priority")}</Label>
                <Select value={newTask.priority} onValueChange={(val) => setNewTask({ ...newTask, priority: val })}>
                  <SelectTrigger data-testid="select-new-task-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">{t("low")}</SelectItem>
                    <SelectItem value="medium">{t("medium")}</SelectItem>
                    <SelectItem value="high">{t("high")}</SelectItem>
                    <SelectItem value="critical">{t("critical")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("zone")}</Label>
                <Select value={newTask.zone} onValueChange={(val) => setNewTask({ ...newTask, zone: val })}>
                  <SelectTrigger data-testid="select-new-task-zone">
                    <SelectValue placeholder={t("zone")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">{t("zone")} 1</SelectItem>
                    <SelectItem value="2">{t("zone")} 2</SelectItem>
                    <SelectItem value="3">{t("zone")} 3</SelectItem>
                    <SelectItem value="4">{t("zone")} 4</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t("assigned_to")}</Label>
              <Input
                value={newTask.assignedTo}
                onChange={(e) => setNewTask({ ...newTask, assignedTo: e.target.value })}
                placeholder={t("assigned_to")}
                data-testid="input-new-task-assigned"
              />
            </div>
            <Button
              className="w-full"
              onClick={handleAddTask}
              disabled={!newTask.title || createTaskMutation.isPending}
              data-testid="button-submit-new-task"
            >
              {createTaskMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("add_task")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
