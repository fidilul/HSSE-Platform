import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { useAuthStore } from "@/hooks/use-auth";
import { usePermits, useCreatePermit } from "@/hooks/use-permits";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Truck, FileText, CheckCircle2, Clock, XCircle, ChevronDown, Plus, X, Info, Search, Users, CalendarDays, ClipboardList } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { Villa, EntrySchedule } from "@shared/schema";
import { api } from "@shared/routes";
import { apiRequest, fetchJson } from "@/lib/queryClient";

const PROJECT_ID = 1;

const ACTIVITY_CATEGORIES: Record<string, string[]> = {
  cold_work: [
    "plastering", "tiling", "painting", "carpentry", "ironwork", "masonry",
    "plumbing", "electrical_works", "insulation", "waterproofing",
    "gypsum", "cladding", "landscaping", "concrete", "formwork", "rebar",
    "hvac", "firefighting", "elevator_works", "cleaning"
  ],
  hot_work: [
    "welding", "cutting_grinding", "soldering", "brazing", "torch_work", "hot_tapping",
    "metal_heating", "bitumen_heating", "hot_riveting"
  ],
  lifting: [
    "crane_operation", "forklift_operation", "hoist_work", "rigging", "scaffolding_erection", "material_hoisting",
    "steel_lifting", "tank_lifting", "concrete_block_lifting", "equipment_lifting", "beam_lifting", "column_lifting",
    "precast_lifting", "generator_lifting", "hvac_unit_lifting"
  ],
  scaffolding: [
    "scaffolding_erection_work", "scaffolding_dismantling", "scaffolding_modification",
    "scaffolding_inspection", "scaffolding_tagging", "mobile_scaffold", "suspended_scaffold",
    "cantilever_scaffold", "ladder_access_scaffold"
  ],
  confined_space: [
    "tank_entry", "manhole_work", "pit_work", "duct_work", "underground_chamber", "pipeline_entry",
    "sewer_work", "elevator_shaft_work", "basement_confined", "water_tank_cleaning", "septic_tank_work"
  ],
};

const WORK_TYPES = Object.keys(ACTIVITY_CATEGORIES);

const ALL_ACTIVITIES: { name: string; workType: string }[] = [];
const ACTIVITY_TO_WORK_TYPE: Record<string, string> = {};
for (const [workType, activities] of Object.entries(ACTIVITY_CATEGORIES)) {
  for (const name of activities) {
    ALL_ACTIVITIES.push({ name, workType });
    ACTIVITY_TO_WORK_TYPE[name] = workType;
  }
}

interface WorkerEntry {
  name: string;
  idNumber: string;
}

interface ScheduleWorkerEntry {
  name: string;
  idNumber: string;
  nationality: string;
  trade: string;
}

export default function SubcontractorDashboard() {
  const { t, language } = useLanguage();
  const { user } = useAuthStore();
  const { data: permits } = usePermits(PROJECT_ID, user?.id);
  const { mutate: createPermit, isPending } = useCreatePermit();

  const { data: villas } = useQuery<Villa[]>({
    queryKey: [api.villas.list.path, PROJECT_ID],
    queryFn: async () => {
      return fetchJson(`${api.villas.list.path}?projectId=${PROJECT_ID}`, api.villas.list.responses[200]);
    },
  });

  const [permitType, setPermitType] = useState<"ptw" | "gate_pass">("ptw");

  const [gpForm, setGpForm] = useState({
    vehicleType: "",
    plateNumber: "",
    driverDetails: "",
    materialDescription: "",
    companyName: "",
    workerCount: "",
    toolsDescription: "",
    toolsPhotoUrl: ""
  });

  const [ptwForm, setPtwForm] = useState({
    workType: "",
    activityName: "",
    isHeightWork: false,
    supervisorName: "",
    workerCount: "",
    toolsDescription: "",
    toolsPhotoUrl: "",
    workPhotoUrl: "",
    details: "",
  });
  const [selectedVillaIds, setSelectedVillaIds] = useState<number[]>([]);
  const [currentVillaId, setCurrentVillaId] = useState<string>("");
  const [villaSearch, setVillaSearch] = useState("");
  const [villaDropdownOpen, setVillaDropdownOpen] = useState(false);
  const villaSearchRef = useRef<HTMLDivElement>(null);
  const [activitySearch, setActivitySearch] = useState("");
  const [activityDropdownOpen, setActivityDropdownOpen] = useState(false);
  const activitySearchRef = useRef<HTMLDivElement>(null);
  const [ptwWorkers, setPtwWorkers] = useState<WorkerEntry[]>([{ name: "", idNumber: "" }]);

  const queryClient = useQueryClient();

  const defaultEntrySchedForm = { companyName: user?.companyName || "", scheduleDate: "", expectedEntryTime: "07:00", expectedExitTime: "17:00", workArea: "", notes: "" };
  const [entrySchedForm, setEntrySchedForm] = useState(defaultEntrySchedForm);
  const [entrySchedWorkers, setEntrySchedWorkers] = useState<ScheduleWorkerEntry[]>([{ name: "", idNumber: "", nationality: "", trade: "" }]);
  const [showEntrySchedForm, setShowEntrySchedForm] = useState(false);

  const { data: entrySchedules } = useQuery<EntrySchedule[]>({
    queryKey: [api.entrySchedules.list.path, PROJECT_ID, user?.id],
    queryFn: async () => {
      return fetchJson(`${api.entrySchedules.list.path}?projectId=${PROJECT_ID}&subcontractorId=${user?.id}`, api.entrySchedules.list.responses[200]);
    },
    enabled: !!user?.id,
  });

  const { mutate: createEntrySchedule, isPending: isEntryPending } = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", api.entrySchedules.create.path, data);
      return api.entrySchedules.create.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.entrySchedules.list.path, PROJECT_ID, user?.id] });
      setEntrySchedForm(defaultEntrySchedForm);
      setEntrySchedWorkers([{ name: "", idNumber: "", nationality: "", trade: "" }]);
      setShowEntrySchedForm(false);
    },
  });

  const handleSubmitEntrySchedule = () => {
    const validWorkers = entrySchedWorkers.filter(w => w.name.trim() && w.idNumber.trim());
    if (!entrySchedForm.companyName || !entrySchedForm.scheduleDate || !entrySchedForm.workArea || validWorkers.length === 0) return;
    createEntrySchedule({
      projectId: PROJECT_ID,
      subcontractorId: user?.id,
      companyName: entrySchedForm.companyName,
      scheduleDate: new Date(entrySchedForm.scheduleDate),
      expectedEntryTime: entrySchedForm.expectedEntryTime,
      expectedExitTime: entrySchedForm.expectedExitTime,
      workArea: entrySchedForm.workArea,
      workers: validWorkers,
      totalCount: validWorkers.length,
      notes: entrySchedForm.notes || null,
    });
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (villaSearchRef.current && !villaSearchRef.current.contains(e.target as Node)) {
        setVillaDropdownOpen(false);
      }
      if (activitySearchRef.current && !activitySearchRef.current.contains(e.target as Node)) {
        setActivityDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedVillas = useMemo(() => {
    if (!villas) return [];
    return selectedVillaIds.map(id => villas.find(v => v.id === id)).filter(Boolean) as Villa[];
  }, [villas, selectedVillaIds]);

  const firstSelectedZone = selectedVillas.length > 0 ? selectedVillas[0].zone : null;

  const availableVillas = useMemo(() => {
    if (!villas) return [];
    const filtered = villas.filter(v => !selectedVillaIds.includes(v.id));
    if (firstSelectedZone) {
      return filtered.filter(v => v.zone === firstSelectedZone);
    }
    return filtered;
  }, [villas, selectedVillaIds, firstSelectedZone]);

  const filteredVillas = useMemo(() => {
    if (!villaSearch.trim()) return availableVillas;
    const q = villaSearch.trim().toLowerCase();
    return availableVillas.filter(v =>
      v.unitNumber.toLowerCase().includes(q) ||
      String(v.block).toLowerCase().includes(q) ||
      String(v.zone).toLowerCase().includes(q)
    );
  }, [availableVillas, villaSearch]);

  const filteredActivities = useMemo(() => {
    if (!activitySearch.trim()) return ALL_ACTIVITIES;
    const q = activitySearch.trim().toLowerCase();
    return ALL_ACTIVITIES.filter(({ name }) => {
      const label = t(name) || name;
      return label.toLowerCase().includes(q) || name.toLowerCase().includes(q);
    });
  }, [activitySearch, t]);

  const handleAddVilla = (villaId?: string) => {
    const id = parseInt(villaId || currentVillaId);
    if (!id) return;
    if (!selectedVillaIds.includes(id)) {
      setSelectedVillaIds([...selectedVillaIds, id]);
    }
    setCurrentVillaId("");
    setVillaSearch("");
    setVillaDropdownOpen(false);
  };

  const handleRemoveVilla = (villaId: number) => {
    setSelectedVillaIds(selectedVillaIds.filter(id => id !== villaId));
  };

  const handleAddWorker = () => {
    setPtwWorkers([...ptwWorkers, { name: "", idNumber: "" }]);
  };

  const handleRemoveWorker = (index: number) => {
    if (ptwWorkers.length <= 1) return;
    setPtwWorkers(ptwWorkers.filter((_, i) => i !== index));
  };

  const handleWorkerChange = (index: number, field: keyof WorkerEntry, value: string) => {
    const updated = [...ptwWorkers];
    updated[index] = { ...updated[index], [field]: value };
    setPtwWorkers(updated);
  };

  const handleFileUpload = (setter: (url: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setter(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleCreatePermit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const baseData = {
      projectId: PROJECT_ID,
      subcontractorId: user.id,
      type: permitType,
    };

    if (permitType === 'gate_pass') {
      createPermit({
        ...baseData,
        ...gpForm,
        workerCount: gpForm.workerCount ? parseInt(gpForm.workerCount) : 0,
      }, {
        onSuccess: () => {
          setGpForm({ vehicleType: "", plateNumber: "", driverDetails: "", materialDescription: "", companyName: "", workerCount: "", toolsDescription: "", toolsPhotoUrl: "" });
        }
      });
    } else {
      const validWorkers = ptwWorkers.filter(w => w.name.trim() || w.idNumber.trim());
      const computedActivityType = ptwForm.isHeightWork ? "height_work" : (ptwForm.workType || "cold_work");
      createPermit({
        ...baseData,
        activityType: computedActivityType,
        activityName: ptwForm.activityName,
        isHeightWork: ptwForm.isHeightWork,
        supervisorName: ptwForm.supervisorName,
        workerCount: ptwForm.workerCount ? parseInt(ptwForm.workerCount) : 0,
        toolsDescription: ptwForm.toolsDescription,
        toolsPhotoUrl: ptwForm.toolsPhotoUrl || null,
        workPhotoUrl: ptwForm.workPhotoUrl || null,
        details: ptwForm.details,
        villaIds: selectedVillaIds.length > 0 ? selectedVillaIds : null,
        workers: validWorkers.length > 0 ? validWorkers : null,
      } as any, {
        onSuccess: () => {
          setPtwForm({ workType: "", activityName: "", isHeightWork: false, supervisorName: "", workerCount: "", toolsDescription: "", toolsPhotoUrl: "", workPhotoUrl: "", details: "" });
          setSelectedVillaIds([]);
          setCurrentVillaId("");
          setPtwWorkers([{ name: "", idNumber: "" }]);
        }
      });
    }
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case 'approved': return <Badge className="bg-green-500 hover:bg-green-600 gap-1"><CheckCircle2 className="w-3 h-3" /> {t("approved")}</Badge>;
      case 'rejected': return <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" /> {t("rejected")}</Badge>;
      default: return <Badge variant="secondary" className="gap-1"><Clock className="w-3 h-3" /> {t("pending")}</Badge>;
    }
  };

  const activityTypeLabel = (type: string | null) => {
    const map: Record<string, string> = {
      hot_work: t("hot_work"), cold_work: t("cold_work"), confined_space: t("confined_space"),
      height_work: t("height_work"), excavation: t("excavation"), electrical: t("electrical"), lifting: t("lifting"),
      scaffolding: t("scaffolding"),
    };
    return map[type || ""] || type || "—";
  };

  const activityNameLabel = (name: string | null) => {
    if (!name) return "—";
    return t(name) || name;
  };

  const getVillaLabel = (villaId: number) => {
    const villa = villas?.find(v => v.id === villaId);
    if (!villa) return `#${villaId}`;
    return `${t("villa")} ${villa.unitNumber}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{t("dashboard")}</h1>

      <Tabs defaultValue="permits" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-8">
          <TabsTrigger value="permits">{t("permits")}</TabsTrigger>
          <TabsTrigger value="entry_schedule" className="gap-1"><Users className="w-3.5 h-3.5" />{t("entry_schedule")}</TabsTrigger>
          <TabsTrigger value="observations">{t("observations")}</TabsTrigger>
          <TabsTrigger value="violations">{t("violations")}</TabsTrigger>
        </TabsList>

        <TabsContent value="permits" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            <Card>
              <CardHeader>
                <CardTitle>{t("create_permit")}</CardTitle>
                <CardDescription>{t("request_new_ptw_gatepass")}</CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs value={permitType} onValueChange={(v) => setPermitType(v as any)} className="w-full">
                  <TabsList className="grid w-full grid-cols-2 mb-6">
                    <TabsTrigger value="ptw" className="gap-2"><FileText className="w-4 h-4" /> {t("ptw")}</TabsTrigger>
                    <TabsTrigger value="gate_pass" className="gap-2"><Truck className="w-4 h-4" /> {t("gate_pass")}</TabsTrigger>
                  </TabsList>

                  <form onSubmit={handleCreatePermit} className="space-y-4">
                    {permitType === 'gate_pass' ? (
                      <>
                        <div className="space-y-2">
                          <Label>{t("company_name")}</Label>
                          <Input 
                            required
                            data-testid="input-company-name"
                            value={gpForm.companyName}
                            onChange={e => setGpForm({...gpForm, companyName: e.target.value})}
                            placeholder={t("contractor_company_name")} 
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>{t("vehicle_type")}</Label>
                            <Input 
                              required
                              data-testid="input-vehicle-type"
                              value={gpForm.vehicleType}
                              onChange={e => setGpForm({...gpForm, vehicleType: e.target.value})}
                              placeholder={t("eg_truck")} 
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t("plate_number")}</Label>
                            <Input 
                              required
                              data-testid="input-plate-number"
                              value={gpForm.plateNumber}
                              onChange={e => setGpForm({...gpForm, plateNumber: e.target.value})}
                              placeholder="ABC-123" 
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>{t("driver_details")}</Label>
                            <Input 
                              required
                              data-testid="input-driver-details"
                              value={gpForm.driverDetails}
                              onChange={e => setGpForm({...gpForm, driverDetails: e.target.value})}
                              placeholder={t("name_and_id")} 
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t("worker_count")}</Label>
                            <Input 
                              required
                              type="number"
                              min="1"
                              data-testid="input-worker-count"
                              value={gpForm.workerCount}
                              onChange={e => setGpForm({...gpForm, workerCount: e.target.value})}
                              placeholder="0" 
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>{t("tools_in_vehicle")}</Label>
                          <Textarea 
                            required
                            data-testid="input-tools-description"
                            value={gpForm.toolsDescription}
                            onChange={e => setGpForm({...gpForm, toolsDescription: e.target.value})}
                            placeholder={t("list_tools_equipment")} 
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("tools_photo")}</Label>
                          <Input 
                            type="file"
                            accept="image/*"
                            data-testid="input-tools-photo"
                            onChange={e => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  setGpForm({...gpForm, toolsPhotoUrl: reader.result as string});
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                          />
                          {gpForm.toolsPhotoUrl && (
                            <img src={gpForm.toolsPhotoUrl} alt="Tools" className="mt-2 rounded-md max-h-32 object-cover" data-testid="img-tools-preview" />
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label>{t("material_desc")}</Label>
                          <Textarea 
                            data-testid="input-material-desc"
                            value={gpForm.materialDescription}
                            onChange={e => setGpForm({...gpForm, materialDescription: e.target.value})}
                            placeholder={t("list_materials")} 
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <Label>{t("activity_name")}</Label>
                          {ptwForm.activityName ? (
                            <div className="flex items-center gap-2 border rounded-md px-3 py-2 bg-muted/30">
                              <span className="flex-1 text-sm font-medium">{activityNameLabel(ptwForm.activityName)}</span>
                              <button
                                type="button"
                                data-testid="btn-clear-activity"
                                onClick={() => { setPtwForm({...ptwForm, activityName: "", workType: ""}); setActivitySearch(""); }}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="relative" ref={activitySearchRef}>
                              <div className="relative">
                                <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                                <Input
                                  data-testid="input-activity-search"
                                  placeholder={t("select_activity")}
                                  className="ps-9"
                                  value={activitySearch}
                                  onChange={e => { setActivitySearch(e.target.value); setActivityDropdownOpen(true); }}
                                  onFocus={() => setActivityDropdownOpen(true)}
                                />
                              </div>
                              {activityDropdownOpen && (
                                <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                  {filteredActivities.length === 0 ? (
                                    <div className="px-3 py-2 text-sm text-muted-foreground">{t("no_results")}</div>
                                  ) : (
                                    filteredActivities.map(({ name, workType }) => (
                                      <button
                                        key={name}
                                        type="button"
                                        data-testid={`btn-activity-${name}`}
                                        className="w-full text-start px-3 py-2 text-sm hover:bg-accent cursor-pointer flex items-center justify-between"
                                        onClick={() => {
                                          setPtwForm({...ptwForm, activityName: name, workType});
                                          setActivitySearch("");
                                          setActivityDropdownOpen(false);
                                        }}
                                      >
                                        <span>{activityNameLabel(name)}</span>
                                        <span className="text-[10px] text-muted-foreground">{activityTypeLabel(workType)}</span>
                                      </button>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {ptwForm.activityName && ptwForm.workType && (
                          <div className="flex items-center gap-2 p-2.5 rounded-md bg-muted/40 border">
                            <Badge variant="secondary" className="text-xs">{activityTypeLabel(ptwForm.workType)}</Badge>
                            <span className="text-xs text-muted-foreground">{t("work_type")}</span>
                          </div>
                        )}

                        <div className="flex items-center gap-3 p-3 rounded-md border">
                          <input
                            type="checkbox"
                            id="height-work-check"
                            data-testid="checkbox-height-work"
                            checked={ptwForm.isHeightWork}
                            onChange={e => setPtwForm({...ptwForm, isHeightWork: e.target.checked})}
                            className="w-4 h-4 rounded border-gray-300 accent-primary"
                          />
                          <Label htmlFor="height-work-check" className="cursor-pointer text-sm font-medium leading-tight">
                            {t("height_work_question")}
                          </Label>
                        </div>

                        {ptwForm.workType && (
                          <div className="space-y-2">
                            <Label>{t("activity_type")}</Label>
                            <div className="p-3 rounded-md bg-muted/40">
                              <p className="text-sm font-medium" data-testid="text-auto-activity-type">
                                {ptwForm.isHeightWork ? t("height_work") : activityTypeLabel(ptwForm.workType)}
                              </p>
                            </div>
                          </div>
                        )}

                        <div className="space-y-2">
                          <Label>{t("villa_location")}</Label>
                          <div className="relative">
                            <div className="flex items-end gap-2">
                              <div className="flex-1 relative" ref={villaSearchRef}>
                                <div className="relative">
                                  <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                                  <Input
                                    data-testid="input-villa-search"
                                    className="ps-9"
                                    placeholder={t("search_villa")}
                                    value={villaSearch}
                                    onChange={(e) => {
                                      setVillaSearch(e.target.value);
                                      setVillaDropdownOpen(true);
                                    }}
                                    onFocus={() => setVillaDropdownOpen(true)}
                                    autoComplete="off"
                                  />
                                </div>
                                {villaDropdownOpen && (
                                  <div className="absolute z-50 w-full mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover shadow-md">
                                    {filteredVillas.length === 0 ? (
                                      <div className="p-3 text-sm text-muted-foreground text-center" data-testid="text-no-villas">
                                        {t("no_villas_available")}
                                      </div>
                                    ) : (
                                      filteredVillas.map(v => (
                                        <button
                                          key={v.id}
                                          type="button"
                                          data-testid={`option-villa-${v.id}`}
                                          className="w-full text-start px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer transition-colors"
                                          onClick={() => handleAddVilla(v.id.toString())}
                                        >
                                          {t("villa")} {v.unitNumber} — {t("block")} {v.block}, {t("zone")} {v.zone}
                                        </button>
                                      ))
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          {selectedVillas.length > 0 && (
                            <div className="space-y-2 mt-2">
                              <p className="text-xs text-muted-foreground font-medium">{t("selected_villas")}:</p>
                              <div className="flex flex-wrap gap-2">
                                {selectedVillas.map(v => (
                                  <Badge key={v.id} variant="secondary" className="gap-1" data-testid={`badge-villa-${v.id}`}>
                                    {t("villa")} {v.unitNumber} | {t("block")} {v.block} | {t("zone")} {v.zone}
                                    <button type="button" onClick={() => handleRemoveVilla(v.id)} className="ml-1" data-testid={`button-remove-villa-${v.id}`}>
                                      <X className="w-3 h-3" />
                                    </button>
                                  </Badge>
                                ))}
                              </div>
                              {selectedVillas.length > 0 && (
                                <div className="flex items-start gap-1.5 text-xs text-muted-foreground mt-1">
                                  <Info className="w-3 h-3 mt-0.5 shrink-0" />
                                  <span>{t("same_zone_note")}</span>
                                </div>
                              )}
                            </div>
                          )}
                          {selectedVillas.length > 0 && (
                            <div className="grid grid-cols-2 gap-3 mt-2 p-3 rounded-md bg-muted/40">
                              <div>
                                <p className="text-xs text-muted-foreground">{t("block")}</p>
                                <p className="text-sm font-semibold" data-testid="text-auto-block">{selectedVillas[0].block || "—"}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">{t("zone")}</p>
                                <p className="text-sm font-semibold" data-testid="text-auto-zone">{selectedVillas[0].zone || "—"}</p>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label>{t("supervisor_name")}</Label>
                          <Input 
                            required
                            data-testid="input-supervisor-name"
                            value={ptwForm.supervisorName}
                            onChange={e => setPtwForm({...ptwForm, supervisorName: e.target.value})}
                            placeholder={t("enter_supervisor_name")}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>{t("number_of_workers")}</Label>
                          <Input 
                            required
                            type="number"
                            min="1"
                            data-testid="input-ptw-worker-count"
                            value={ptwForm.workerCount}
                            onChange={e => setPtwForm({...ptwForm, workerCount: e.target.value})}
                            placeholder="0"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>{t("tools_used")}</Label>
                          <Textarea 
                            required
                            data-testid="input-ptw-tools"
                            value={ptwForm.toolsDescription}
                            onChange={e => setPtwForm({...ptwForm, toolsDescription: e.target.value})}
                            placeholder={t("list_tools_used")}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>{t("tools_photo_upload")}</Label>
                          <Input 
                            type="file"
                            accept="image/*"
                            data-testid="input-ptw-tools-photo"
                            onChange={handleFileUpload(url => setPtwForm({...ptwForm, toolsPhotoUrl: url}))}
                          />
                          {ptwForm.toolsPhotoUrl && (
                            <img src={ptwForm.toolsPhotoUrl} alt="Tools" className="mt-2 rounded-md max-h-32 object-cover" data-testid="img-ptw-tools-preview" />
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label>{t("work_photo")}</Label>
                          <Input 
                            type="file"
                            accept="image/*"
                            data-testid="input-work-photo"
                            onChange={handleFileUpload(url => setPtwForm({...ptwForm, workPhotoUrl: url}))}
                          />
                          {ptwForm.workPhotoUrl && (
                            <img src={ptwForm.workPhotoUrl} alt="Work" className="mt-2 rounded-md max-h-32 object-cover" data-testid="img-work-preview" />
                          )}
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <Label>{t("worker_details")}</Label>
                            <Button type="button" variant="outline" size="sm" onClick={handleAddWorker} className="gap-1" data-testid="button-add-worker">
                              <Plus className="w-3 h-3" /> {t("add_worker")}
                            </Button>
                          </div>
                          {ptwWorkers.map((worker, idx) => (
                            <div key={idx} className="flex items-center gap-2" data-testid={`worker-row-${idx}`}>
                              <Input 
                                placeholder={t("enter_worker_name")}
                                value={worker.name}
                                onChange={e => handleWorkerChange(idx, "name", e.target.value)}
                                data-testid={`input-worker-name-${idx}`}
                              />
                              <Input 
                                placeholder={t("enter_id_number")}
                                value={worker.idNumber}
                                onChange={e => handleWorkerChange(idx, "idNumber", e.target.value)}
                                data-testid={`input-worker-id-${idx}`}
                              />
                              {ptwWorkers.length > 1 && (
                                <Button type="button" size="icon" variant="ghost" onClick={() => handleRemoveWorker(idx)} data-testid={`button-remove-worker-${idx}`}>
                                  <X className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2">
                          <Label>{t("details_risk_assessment")}</Label>
                          <Textarea 
                            data-testid="input-ptw-details"
                            value={ptwForm.details}
                            onChange={e => setPtwForm({...ptwForm, details: e.target.value})}
                            placeholder={t("describe_work_safety")}
                          />
                        </div>
                      </>
                    )}

                    <Button className="w-full" disabled={isPending} data-testid="button-submit-permit">
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {t("submit")}
                    </Button>
                  </form>
                </Tabs>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <h2 className="text-xl font-semibold">{t("recent_requests")}</h2>
              {permits?.length === 0 ? (
                <div className="text-center p-8 border rounded-lg bg-muted/20 text-muted-foreground">
                  {t("no_permits_yet")}
                </div>
              ) : (
                permits?.map((permit) => (
                  <Collapsible key={permit.id}>
                    <Card data-testid={`card-permit-${permit.id}`}>
                      <CollapsibleTrigger asChild>
                        <button className="w-full text-start group" data-testid={`button-expand-permit-${permit.id}`}>
                          <div className="flex items-center gap-4 p-4">
                            <div className={`p-3 rounded-lg shrink-0 ${permit.type === 'gate_pass' ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400' : 'bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400'}`}>
                              {permit.type === 'gate_pass' ? <Truck className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                                <span className="font-semibold">
                                  {permit.type === 'gate_pass' ? t("gate_pass") : t("ptw")}
                                </span>
                                {getStatusBadge(permit.status)}
                              </div>
                              {permit.type === 'gate_pass' ? (
                                <p className="text-sm text-muted-foreground line-clamp-1">
                                  {permit.materialDescription || permit.details || "—"}
                                </p>
                              ) : (
                                <div className="space-y-0.5">
                                  {(permit as any).activityName && (
                                    <p className="text-sm font-medium text-foreground/80">{activityNameLabel((permit as any).activityName)}</p>
                                  )}
                                  <p className="text-xs text-muted-foreground">
                                    {activityTypeLabel(permit.activityType)}
                                    {(permit as any).isHeightWork && ` • ${t("height_above_1_8")}`}
                                  </p>
                                </div>
                              )}
                              <div className="text-xs text-muted-foreground mt-1">
                                {new Date(permit.createdAt || '').toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}
                              </div>
                            </div>
                            <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                          </div>
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="px-4 pb-4 pt-0">
                          <div className="border-t pt-3 space-y-2.5">
                            {permit.type === 'gate_pass' ? (
                              <>
                                <div data-testid={`text-company-name-${permit.id}`}>
                                  <p className="text-xs text-muted-foreground">{t("company_name")}</p>
                                  <p className="text-sm font-medium">{permit.companyName || "—"}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                  <div data-testid={`text-vehicle-type-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("vehicle_type")}</p>
                                    <p className="text-sm font-medium">{permit.vehicleType || "—"}</p>
                                  </div>
                                  <div data-testid={`text-plate-number-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("plate_number")}</p>
                                    <p className="text-sm font-medium">{permit.plateNumber || "—"}</p>
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                  <div data-testid={`text-driver-details-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("driver_details")}</p>
                                    <p className="text-sm font-medium">{permit.driverDetails || "—"}</p>
                                  </div>
                                  <div data-testid={`text-worker-count-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("worker_count")}</p>
                                    <p className="text-sm font-medium">{permit.workerCount || "—"}</p>
                                  </div>
                                </div>
                                <div data-testid={`text-tools-desc-${permit.id}`}>
                                  <p className="text-xs text-muted-foreground">{t("tools_in_vehicle")}</p>
                                  <p className="text-sm">{permit.toolsDescription || "—"}</p>
                                </div>
                                {permit.toolsPhotoUrl && (
                                  <div data-testid={`img-tools-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground mb-1">{t("tools_photo")}</p>
                                    <img src={permit.toolsPhotoUrl} alt="Tools" className="rounded-md max-h-40 object-cover" />
                                  </div>
                                )}
                                <div data-testid={`text-material-desc-${permit.id}`}>
                                  <p className="text-xs text-muted-foreground">{t("material_desc")}</p>
                                  <p className="text-sm">{permit.materialDescription || "—"}</p>
                                </div>
                                {(permit.entryTime || permit.exitTime) && (
                                  <div className="grid grid-cols-2 gap-3 pt-1 border-t">
                                    <div data-testid={`text-entry-time-${permit.id}`}>
                                      <p className="text-xs text-muted-foreground">{t("entry_time")}</p>
                                      <p className="text-sm font-medium">{permit.entryTime ? new Date(permit.entryTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US') : "—"}</p>
                                    </div>
                                    <div data-testid={`text-exit-time-${permit.id}`}>
                                      <p className="text-xs text-muted-foreground">{t("exit_time")}</p>
                                      <p className="text-sm font-medium">{permit.exitTime ? new Date(permit.exitTime).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US') : "—"}</p>
                                    </div>
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                {(permit as any).activityName && (
                                  <div data-testid={`text-activity-name-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("activity_name")}</p>
                                    <p className="text-sm font-medium">{activityNameLabel((permit as any).activityName)}</p>
                                  </div>
                                )}
                                <div data-testid={`text-activity-type-${permit.id}`}>
                                  <p className="text-xs text-muted-foreground">{t("activity_type")}</p>
                                  <p className="text-sm font-medium">
                                    {activityTypeLabel(permit.activityType)}
                                    {(permit as any).isHeightWork && (
                                      <Badge variant="destructive" className="ms-2 text-[10px]">{t("height_above_1_8")}</Badge>
                                    )}
                                  </p>
                                </div>
                                {permit.villaIds && Array.isArray(permit.villaIds) && (permit.villaIds as number[]).length > 0 && (
                                  <div data-testid={`text-villas-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("villa_location")}</p>
                                    <div className="flex flex-wrap gap-1.5 mt-1">
                                      {(permit.villaIds as number[]).map(vid => (
                                        <Badge key={vid} variant="secondary" className="text-xs">
                                          {getVillaLabel(vid)}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {permit.supervisorName && (
                                  <div data-testid={`text-supervisor-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("supervisor_name")}</p>
                                    <p className="text-sm font-medium">{permit.supervisorName}</p>
                                  </div>
                                )}
                                <div className="grid grid-cols-2 gap-3">
                                  <div data-testid={`text-ptw-workers-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("number_of_workers")}</p>
                                    <p className="text-sm font-medium">{permit.workerCount || "—"}</p>
                                  </div>
                                </div>
                                {permit.toolsDescription && (
                                  <div data-testid={`text-ptw-tools-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("tools_used")}</p>
                                    <p className="text-sm">{permit.toolsDescription}</p>
                                  </div>
                                )}
                                {permit.toolsPhotoUrl && (
                                  <div data-testid={`img-ptw-tools-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground mb-1">{t("tools_photo_upload")}</p>
                                    <img src={permit.toolsPhotoUrl} alt="Tools" className="rounded-md max-h-40 object-cover" />
                                  </div>
                                )}
                                {permit.workPhotoUrl && (
                                  <div data-testid={`img-work-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground mb-1">{t("work_photo")}</p>
                                    <img src={permit.workPhotoUrl} alt="Work" className="rounded-md max-h-40 object-cover" />
                                  </div>
                                )}
                                {permit.workers && Array.isArray(permit.workers) && (permit.workers as WorkerEntry[]).length > 0 && (
                                  <div data-testid={`text-worker-list-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground mb-1">{t("worker_details")}</p>
                                    <div className="space-y-1">
                                      {(permit.workers as WorkerEntry[]).map((w, i) => (
                                        <div key={i} className="text-sm flex items-center gap-2">
                                          <span className="font-medium">{w.name}</span>
                                          {w.idNumber && <span className="text-muted-foreground">({t("worker_id_number")}: {w.idNumber})</span>}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {permit.details && (
                                  <div data-testid={`text-permit-details-${permit.id}`}>
                                    <p className="text-xs text-muted-foreground">{t("details_risk_assessment")}</p>
                                    <p className="text-sm whitespace-pre-wrap">{permit.details}</p>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                ))
              )}
            </div>

          </div>
        </TabsContent>

        <TabsContent value="entry_schedule" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold flex items-center gap-2"><CalendarDays className="w-5 h-5" />{t("entry_schedule")}</h2>
              <p className="text-sm text-muted-foreground mt-1">{t("entry_schedule_desc")}</p>
            </div>
            <Button onClick={() => setShowEntrySchedForm(!showEntrySchedForm)} className="gap-2">
              <Plus className="w-4 h-4" />{t("new_entry_schedule")}
            </Button>
          </div>

          {showEntrySchedForm && (
            <Card>
              <CardHeader><CardTitle className="text-base">{t("new_entry_schedule")}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>{t("company_name")}</Label>
                    <Input value={entrySchedForm.companyName} onChange={e => setEntrySchedForm({...entrySchedForm, companyName: e.target.value})} placeholder={t("company_name")} data-testid="input-es-company" />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("schedule_date")}</Label>
                    <Input type="date" value={entrySchedForm.scheduleDate} onChange={e => setEntrySchedForm({...entrySchedForm, scheduleDate: e.target.value})} data-testid="input-es-date" />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("expected_entry_time")}</Label>
                    <Input type="time" value={entrySchedForm.expectedEntryTime} onChange={e => setEntrySchedForm({...entrySchedForm, expectedEntryTime: e.target.value})} data-testid="input-es-entry-time" />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("expected_exit_time")}</Label>
                    <Input type="time" value={entrySchedForm.expectedExitTime} onChange={e => setEntrySchedForm({...entrySchedForm, expectedExitTime: e.target.value})} data-testid="input-es-exit-time" />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>{t("work_area")}</Label>
                    <Input value={entrySchedForm.workArea} onChange={e => setEntrySchedForm({...entrySchedForm, workArea: e.target.value})} placeholder={t("work_area_placeholder")} data-testid="input-es-work-area" />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>{t("notes")}</Label>
                    <Textarea value={entrySchedForm.notes} onChange={e => setEntrySchedForm({...entrySchedForm, notes: e.target.value})} placeholder={t("optional_notes")} rows={2} data-testid="input-es-notes" />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">{t("workers_list")}</Label>
                    <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setEntrySchedWorkers([...entrySchedWorkers, { name: "", idNumber: "", nationality: "", trade: "" }])} data-testid="btn-es-add-worker">
                      <Plus className="w-3.5 h-3.5" />{t("add_worker")}
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {entrySchedWorkers.map((w, i) => (
                      <div key={i} className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2 border rounded-md bg-muted/20" data-testid={`row-es-worker-${i}`}>
                        <Input placeholder={t("worker_name")} value={w.name} onChange={e => { const upd = [...entrySchedWorkers]; upd[i] = {...upd[i], name: e.target.value}; setEntrySchedWorkers(upd); }} data-testid={`input-es-worker-name-${i}`} />
                        <Input placeholder={t("id_number")} value={w.idNumber} onChange={e => { const upd = [...entrySchedWorkers]; upd[i] = {...upd[i], idNumber: e.target.value}; setEntrySchedWorkers(upd); }} data-testid={`input-es-worker-id-${i}`} />
                        <Input placeholder={t("nationality")} value={w.nationality} onChange={e => { const upd = [...entrySchedWorkers]; upd[i] = {...upd[i], nationality: e.target.value}; setEntrySchedWorkers(upd); }} data-testid={`input-es-worker-nationality-${i}`} />
                        <div className="flex gap-1">
                          <Input placeholder={t("trade")} value={w.trade} onChange={e => { const upd = [...entrySchedWorkers]; upd[i] = {...upd[i], trade: e.target.value}; setEntrySchedWorkers(upd); }} data-testid={`input-es-worker-trade-${i}`} />
                          {entrySchedWorkers.length > 1 && <button type="button" onClick={() => setEntrySchedWorkers(entrySchedWorkers.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-destructive shrink-0" data-testid={`btn-es-remove-worker-${i}`}><X className="w-4 h-4" /></button>}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{t("total_workers")}: <span className="font-semibold">{entrySchedWorkers.filter(w => w.name.trim()).length}</span></p>
                </div>

                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setShowEntrySchedForm(false)} data-testid="btn-es-cancel">{t("cancel")}</Button>
                  <Button onClick={handleSubmitEntrySchedule} disabled={isEntryPending} data-testid="btn-es-submit">
                    {isEntryPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t("submit")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {!entrySchedules || entrySchedules.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground border rounded-lg">
                <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>{t("no_entry_schedules")}</p>
              </div>
            ) : entrySchedules.map(sched => {
              const schedWorkers = (sched.workers as ScheduleWorkerEntry[]) || [];
              const statusColors: Record<string, string> = { pending: "text-yellow-600 bg-yellow-50 border-yellow-200", approved: "text-green-600 bg-green-50 border-green-200", rejected: "text-red-600 bg-red-50 border-red-200" };
              const statusIcons: Record<string, JSX.Element> = { pending: <Clock className="w-3.5 h-3.5" />, approved: <CheckCircle2 className="w-3.5 h-3.5" />, rejected: <XCircle className="w-3.5 h-3.5" /> };
              return (
                <Card key={sched.id} data-testid={`card-sched-${sched.id}`}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">{sched.companyName}</span>
                          <Badge className={`text-xs border flex items-center gap-1 ${statusColors[sched.status || 'pending']}`} variant="outline">
                            {statusIcons[sched.status || 'pending']}{t(sched.status || 'pending')}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" />{new Date(sched.scheduleDate).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}</span>
                          <span>{sched.expectedEntryTime} - {sched.expectedExitTime}</span>
                          <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{sched.totalCount} {t("workers")}</span>
                        </div>
                        <p className="text-sm font-medium">{sched.workArea}</p>
                        {sched.reviewNote && <p className="text-xs text-muted-foreground italic mt-1">{sched.reviewNote}</p>}
                      </div>
                    </div>
                    {schedWorkers.length > 0 && (
                      <div className="mt-3 border-t pt-3">
                        <p className="text-xs font-medium text-muted-foreground mb-2">{t("workers_list")}</p>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs border-collapse">
                            <thead><tr className="border-b bg-muted/30">{["#", t("worker_name"), t("id_number"), t("nationality"), t("trade")].map(h => <th key={h} className="text-start px-2 py-1 font-medium">{h}</th>)}</tr></thead>
                            <tbody>{schedWorkers.map((w, i) => (<tr key={i} className="border-b last:border-0 hover:bg-muted/20"><td className="px-2 py-1 text-muted-foreground">{i + 1}</td><td className="px-2 py-1 font-medium">{w.name}</td><td className="px-2 py-1">{w.idNumber}</td><td className="px-2 py-1">{w.nationality || "—"}</td><td className="px-2 py-1">{w.trade || "—"}</td></tr>))}</tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="observations">
          <div className="text-center py-12 text-muted-foreground border rounded-lg">
            {t("no_observations")}
          </div>
        </TabsContent>

        <TabsContent value="violations">
          <div className="text-center py-12 text-muted-foreground border rounded-lg">
            {t("no_violations")}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
