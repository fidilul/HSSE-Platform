import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { usePermits } from "@/hooks/use-permits";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { Permit } from "@shared/schema";
import { apiRequest, fetchJson } from "@/lib/queryClient";
import { 
  Shield, Search, LogIn, LogOut, Truck, Clock, CheckCircle2, 
  XCircle, AlertTriangle, Users, Wrench, Building2, Image
} from "lucide-react";

const PROJECT_ID = 1;

export default function GateSecurityDashboard() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: allPermits, isLoading } = usePermits(PROJECT_ID);

  const [searchPlate, setSearchPlate] = useState("");
  const [searchPermitId, setSearchPermitId] = useState("");
  const [foundPermit, setFoundPermit] = useState<Permit | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const gatePassPermits = (allPermits || []).filter(p => p.type === 'gate_pass');
  const pendingPasses = gatePassPermits.filter(p => p.status === 'pending');
  const approvedInside = gatePassPermits.filter(p => p.status === 'approved' && p.entryTime && !p.exitTime);
  const completedToday = gatePassPermits.filter(p => {
    if (!p.exitTime) return false;
    const today = new Date();
    const exitDate = new Date(p.exitTime);
    return exitDate.toDateString() === today.toDateString();
  });

  const handleSearch = async () => {
    if (!searchPlate && !searchPermitId) return;
    setIsSearching(true);
    setFoundPermit(null);

    try {
      if (searchPermitId) {
        const permit = gatePassPermits.find(p => p.id === parseInt(searchPermitId));
        if (permit) {
          setFoundPermit(permit);
        } else {
          toast({ title: t("error"), description: t("no_gate_pass_found"), variant: "destructive" });
        }
      } else if (searchPlate) {
        const permit = await fetchJson<Permit>(`/api/gate-passes/lookup?plateNumber=${encodeURIComponent(searchPlate)}&projectId=${PROJECT_ID}`, api.gateSecurityActions.lookupByPlate.responses[200]);
        setFoundPermit(permit);
      }
    } catch {
      toast({ title: t("error"), description: t("search_failed"), variant: "destructive" });
    } finally {
      setIsSearching(false);
    }
  };

  const handleApproveEntry = async (permitId: number) => {
    setIsProcessing(true);
    try {
      const res = await apiRequest("PATCH", `/api/gate-passes/${permitId}/approve-entry`);
      const updated = api.gateSecurityActions.approveEntry.responses[200].parse(await res.json());
      setFoundPermit(updated);
      queryClient.invalidateQueries({ queryKey: [api.permits.list.path] });
      toast({ title: t("entry_approved"), description: t("entry_time_recorded") });
    } catch {
      toast({ title: t("error"), description: t("approve_failed"), variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRecordExit = async (permitId: number) => {
    setIsProcessing(true);
    try {
      const res = await apiRequest("PATCH", `/api/gate-passes/${permitId}/record-exit`);
      const updated = api.gateSecurityActions.recordExit.responses[200].parse(await res.json());
      setFoundPermit(updated);
      queryClient.invalidateQueries({ queryKey: [api.permits.list.path] });
      toast({ title: t("exit_recorded"), description: t("exit_time_recorded") });
    } catch {
      toast({ title: t("error"), description: t("exit_failed"), variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusBadge = (permit: Permit) => {
    if (permit.exitTime) return <Badge className="bg-gray-500 gap-1"><CheckCircle2 className="w-3 h-3" /> {t("exited")}</Badge>;
    if (permit.entryTime && !permit.exitTime) return <Badge className="bg-green-500 gap-1"><LogIn className="w-3 h-3" /> {t("inside_site")}</Badge>;
    if (permit.status === 'approved') return <Badge className="bg-blue-500 gap-1"><CheckCircle2 className="w-3 h-3" /> {t("approved")}</Badge>;
    if (permit.status === 'rejected') return <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" /> {t("rejected")}</Badge>;
    if (permit.status === 'suspended') return <Badge variant="destructive" className="gap-1"><AlertTriangle className="w-3 h-3" /> {t("suspended")}</Badge>;
    return <Badge variant="secondary" className="gap-1"><Clock className="w-3 h-3" /> {t("pending")}</Badge>;
  };

  const formatTime = (date: string | Date | null) => {
    if (!date) return "—";
    return new Date(date).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', { 
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      year: 'numeric', month: 'short', day: 'numeric'
    });
  };

  const renderPermitCard = (permit: Permit, showActions = true) => (
    <Card key={permit.id} className="overflow-visible" data-testid={`card-gate-pass-${permit.id}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-lg" data-testid={`text-permit-id-${permit.id}`}>#{permit.id}</span>
            {getStatusBadge(permit)}
          </div>
          <span className="text-xs text-muted-foreground">{formatTime(permit.createdAt)}</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div data-testid={`text-gp-company-${permit.id}`}>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Building2 className="w-3 h-3" /> {t("company_name")}</p>
            <p className="text-sm font-medium">{permit.companyName || "—"}</p>
          </div>
          <div data-testid={`text-gp-plate-${permit.id}`}>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Truck className="w-3 h-3" /> {t("plate_number")}</p>
            <p className="text-sm font-medium font-mono">{permit.plateNumber || "—"}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{t("vehicle_type")}</p>
            <p className="text-sm">{permit.vehicleType || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Users className="w-3 h-3" /> {t("worker_count")}</p>
            <p className="text-sm font-medium">{permit.workerCount || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("driver_details")}</p>
            <p className="text-sm">{permit.driverDetails || "—"}</p>
          </div>
        </div>

        {permit.toolsDescription && (
          <div>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Wrench className="w-3 h-3" /> {t("tools_in_vehicle")}</p>
            <p className="text-sm">{permit.toolsDescription}</p>
          </div>
        )}

        {permit.toolsPhotoUrl && (
          <div>
            <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1"><Image className="w-3 h-3" /> {t("tools_photo")}</p>
            <img src={permit.toolsPhotoUrl} alt="Tools" className="rounded-md max-h-32 object-cover" />
          </div>
        )}

        {permit.materialDescription && (
          <div>
            <p className="text-xs text-muted-foreground">{t("material_desc")}</p>
            <p className="text-sm">{permit.materialDescription}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-2 border-t">
          <div data-testid={`text-gp-entry-${permit.id}`}>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><LogIn className="w-3 h-3" /> {t("entry_time")}</p>
            <p className="text-sm font-medium">{formatTime(permit.entryTime)}</p>
          </div>
          <div data-testid={`text-gp-exit-${permit.id}`}>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><LogOut className="w-3 h-3" /> {t("exit_time")}</p>
            <p className="text-sm font-medium">{formatTime(permit.exitTime)}</p>
          </div>
        </div>

        {showActions && (
          <div className="flex gap-2 pt-2">
            {permit.status === 'pending' && !permit.entryTime && (
              <Button 
                className="flex-1 gap-2"
                onClick={() => handleApproveEntry(permit.id)}
                disabled={isProcessing}
                data-testid={`button-approve-entry-${permit.id}`}
              >
                <LogIn className="w-4 h-4" />
                {t("approve_entry")}
              </Button>
            )}
            {permit.status === 'approved' && permit.entryTime && !permit.exitTime && (
              <Button 
                variant="outline" 
                className="flex-1 gap-2"
                onClick={() => handleRecordExit(permit.id)}
                disabled={isProcessing}
                data-testid={`button-record-exit-${permit.id}`}
              >
                <LogOut className="w-4 h-4" />
                {t("record_exit")}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-3xl font-bold font-display flex items-center gap-3" data-testid="text-gate-security-title">
          <Shield className="w-8 h-8" />
          {t("gate_security_panel")}
        </h1>
        <div className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0,1,2].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card data-testid="card-stat-pending">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-bold">{pendingPasses.length}</p>
                <p className="text-sm text-muted-foreground">{t("pending_gate_passes")}</p>
              </div>
            </CardContent>
          </Card>
          <Card data-testid="card-stat-inside">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-100 dark:bg-green-950/50 text-green-600 dark:text-green-400">
                <LogIn className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-bold">{approvedInside.length}</p>
                <p className="text-sm text-muted-foreground">{t("vehicles_inside")}</p>
              </div>
            </CardContent>
          </Card>
          <Card data-testid="card-stat-completed">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedToday.length}</p>
                <p className="text-sm text-muted-foreground">{t("completed_today")}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card data-testid="card-search-section">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="w-5 h-5" />
            {t("search_gate_pass")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px] space-y-2">
              <Label>{t("permit_number")}</Label>
              <Input
                data-testid="input-search-permit-id"
                type="number"
                value={searchPermitId}
                onChange={e => { setSearchPermitId(e.target.value); setSearchPlate(""); }}
                placeholder={t("enter_permit_number")}
              />
            </div>
            <div className="flex items-center pt-6 text-muted-foreground font-medium">{t("or")}</div>
            <div className="flex-1 min-w-[200px] space-y-2">
              <Label>{t("plate_number")}</Label>
              <Input
                data-testid="input-search-plate"
                value={searchPlate}
                onChange={e => { setSearchPlate(e.target.value); setSearchPermitId(""); }}
                placeholder="ABC-123"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleSearch} disabled={isSearching || (!searchPlate && !searchPermitId)} className="gap-2" data-testid="button-search-gate-pass">
                <Search className="w-4 h-4" />
                {t("search")}
              </Button>
            </div>
          </div>

          {foundPermit && (
            <div className="mt-6">
              <h3 className="font-semibold mb-3">{t("search_result")}</h3>
              {renderPermitCard(foundPermit)}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-500" />
            {t("pending_gate_passes")}
          </h2>
          {pendingPasses.length === 0 ? (
            <div className="text-center p-8 border rounded-lg bg-muted/20 text-muted-foreground" data-testid="text-no-pending">
              {t("no_pending_passes")}
            </div>
          ) : (
            <div className="space-y-3">
              {pendingPasses.map(p => renderPermitCard(p))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <LogIn className="w-5 h-5 text-green-500" />
            {t("vehicles_inside")}
          </h2>
          {approvedInside.length === 0 ? (
            <div className="text-center p-8 border rounded-lg bg-muted/20 text-muted-foreground" data-testid="text-no-inside">
              {t("no_vehicles_inside")}
            </div>
          ) : (
            <div className="space-y-3">
              {approvedInside.map(p => renderPermitCard(p))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
