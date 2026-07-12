import { lazy, Suspense } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { LanguageProvider, useLanguage } from "@/hooks/use-language";
import { LayoutShell } from "@/components/layout-shell";
import NotFound from "@/pages/not-found";
import { Loader2 } from "lucide-react";

const LandingPage = lazy(() => import("@/pages/landing"));
const IdentityPage = lazy(() => import("@/pages/identity"));
const LoginPage = lazy(() => import("@/pages/login"));
const DashboardRouter = lazy(() => import("@/pages/dashboard/index"));

function PageLoader() {
  const { t } = useLanguage();

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <span className="text-sm font-medium">{t("loading_workspace")}</span>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/identity" component={IdentityPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/dashboard" component={DashboardRouter} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <LayoutShell>
          <Suspense fallback={<PageLoader />}>
            <Router />
          </Suspense>
        </LayoutShell>
        <Toaster />
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
