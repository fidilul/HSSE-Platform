import { useMemo } from "react";
import { useProjects } from "@/hooks/use-projects";
import { useLanguage } from "@/hooks/use-language";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useLocation } from "wouter";

const demoProjects = [
  {
    id: 1,
    name: "Dar Al Sadan",
    status: "active",
    location: "Riyadh, Saudi Arabia",
    imageUrl:
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?q=80&w=1600&auto=format&fit=crop",
  },
  {
    id: 2,
    name: "Al Narjis Compound",
    status: "locked",
    location: "Riyadh",
    imageUrl:
      "https://images.unsplash.com/photo-1503387762-592deb58ef4e?q=80&w=1600&auto=format&fit=crop",
  },
];

const operationalStats = [
  { labelKey: "active_work_fronts", value: "18", icon: Building2 },
  { labelKey: "safety_readiness", value: "94%", icon: ShieldCheck },
  { labelKey: "workers_planned", value: "148", icon: Users },
  { labelKey: "critical_alerts", value: "3", icon: AlertTriangle },
];

export default function LandingPage() {
  const { data: projects, isLoading, isError } = useProjects();
  const { t } = useLanguage();
  const [, setLocation] = useLocation();

  const visibleProjects = useMemo(() => {
    return projects && projects.length > 0 ? projects : demoProjects;
  }, [projects]);

  if (isLoading) {
    return (
      <div className="flex h-[72vh] flex-col items-center justify-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
        <p className="text-sm font-medium text-muted-foreground">{t("loading")}...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <section className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <div className="grid min-h-[420px] lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col justify-between gap-10 p-6 sm:p-8 lg:p-10">
            <div className="space-y-5">
              <Badge className="w-fit bg-accent text-accent-foreground hover:bg-accent">
                {t("hsse_command_center")}
              </Badge>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-bold leading-tight md:text-5xl">
                  {t("welcome")}
                </h1>
                <p className="max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
                  {t("landing_description")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {operationalStats.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.labelKey} className="rounded-md border bg-background p-4">
                    <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="text-2xl font-bold">{item.value}</div>
                    <div className="text-xs font-medium text-muted-foreground">{t(item.labelKey)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative min-h-[300px]">
            <img
              src="https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?q=80&w=1600&auto=format&fit=crop"
              alt="Construction control room and site coordination"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 rounded-md border border-white/20 bg-white/90 p-4 shadow-lg backdrop-blur">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-slate-950">{t("site_status_synchronized")}</p>
                  <p className="text-sm text-slate-600">
                    {t("site_status_description")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold">{t("select_project")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("select_project_description")}
            </p>
          </div>
          {isError && (
            <Badge variant="outline" className="w-fit border-amber-300 bg-amber-50 text-amber-800">
              {t("demo_data_notice")}
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleProjects.map((project) => {
            const isLocked = project.status === "locked";
            return (
              <Card
                key={project.id}
                onClick={() => !isLocked && setLocation(`/identity?project=${project.id}`)}
                className={`group overflow-hidden border transition-all duration-300 ${
                  isLocked
                    ? "cursor-not-allowed opacity-75"
                    : "cursor-pointer hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
                }`}
              >
                <div className="relative h-48 overflow-hidden bg-muted">
                  <img
                    src={project.imageUrl || demoProjects[0].imageUrl}
                    alt={project.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 text-white">
                    <Badge className={isLocked ? "bg-slate-600 hover:bg-slate-600" : "bg-emerald-600 hover:bg-emerald-600"}>
                      {t(project.status)}
                    </Badge>
                    <span className="text-xs font-medium uppercase tracking-wide">
                      {t("project_number")} #{project.id}
                    </span>
                  </div>
                </div>

                <div className="space-y-5 p-5">
                  <div className="space-y-2">
                    <h3 className="text-xl font-semibold">{project.name}</h3>
                    {project.location && (
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        {project.location}
                      </div>
                    )}
                  </div>

                  <Button
                    variant={isLocked ? "secondary" : "default"}
                    className="w-full justify-between"
                    disabled={isLocked}
                  >
                    <span>{isLocked ? t("locked") : t("continue")}</span>
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
