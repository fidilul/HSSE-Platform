import { lazy, Suspense } from "react";
import { useAuthStore } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { Redirect } from "wouter";
import { Loader2 } from "lucide-react";

const ProjectManagerDashboard = lazy(() => import("./project-manager"));
const SafetyOfficerDashboard = lazy(() => import("./safety-officer"));
const SubcontractorDashboard = lazy(() => import("./subcontractor"));
const SafetyManagerDashboard = lazy(() => import("./safety-manager"));
const GateSecurityDashboard = lazy(() => import("./gate-security"));

function DashboardLoader() {
  const { t } = useLanguage();

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <span className="text-sm font-medium">{t("loading_dashboard")}</span>
      </div>
    </div>
  );
}

export default function DashboardRouter() {
  const { user } = useAuthStore();
  const { t } = useLanguage();
  
  if (!user) return <Redirect to="/" />;

  return (
    <Suspense fallback={<DashboardLoader />}>
      {(() => {
        switch (user.role) {
          case 'project_manager':
            return <ProjectManagerDashboard />;
          case 'safety_manager':
            return <SafetyManagerDashboard />;
          case 'safety_officer':
            return <SafetyOfficerDashboard />;
          case 'subcontractor':
            return <SubcontractorDashboard />;
          case 'gate_security':
            return <GateSecurityDashboard />;
          default:
            return <div className="p-8 text-center">{t("unknown_role")}</div>;
        }
      })()}
    </Suspense>
  );
}
