import { useLanguage } from "@/hooks/use-language";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HardHat, Users, ArrowLeft, Shield, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function IdentityPage() {
  const { t } = useLanguage();
  const [location, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const projectId = searchParams.get("project");

  const handleSelection = (type: 'main' | 'sub' | 'gate') => {
    setLocation(`/login?project=${projectId}&type=${type}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <Button 
        variant="ghost" 
        className="gap-2"
        onClick={() => setLocation("/")}
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t("back")}
      </Button>

      <div className="mx-auto max-w-3xl space-y-4 text-center">
        <Badge variant="outline" className="mx-auto w-fit">
          {t("role_based_access")}
        </Badge>
        <h1 className="text-3xl font-display font-bold md:text-4xl">
          {t("identity_check")}
        </h1>
        <p className="text-muted-foreground">
          {t("identity_description")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Card 
            className="flex h-full cursor-pointer flex-col gap-6 border-2 border-transparent p-6 text-start transition-all hover:border-primary hover:shadow-lg"
            onClick={() => handleSelection('main')}
            data-testid="card-main-contractor"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-md bg-primary/10 text-primary">
              <HardHat className="h-7 w-7" />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-2">{t("main_contractor")}</h2>
              <p className="text-muted-foreground">{t("main_contractor_desc")}</p>
            </div>
            <div className="flex items-center justify-between text-sm font-semibold text-primary">
              <span>{t("continue")}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </div>
          </Card>
        </motion.div>

        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Card 
            className="flex h-full cursor-pointer flex-col gap-6 border-2 border-transparent p-6 text-start transition-all hover:border-accent hover:shadow-lg"
            onClick={() => handleSelection('sub')}
            data-testid="card-subcontractor"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-md bg-accent/10 text-accent">
              <Users className="h-7 w-7" />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-2">{t("subcontractor")}</h2>
              <p className="text-muted-foreground">{t("subcontractor_desc")}</p>
            </div>
            <div className="flex items-center justify-between text-sm font-semibold text-accent">
              <span>{t("continue")}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </div>
          </Card>
        </motion.div>

        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Card 
            className="flex h-full cursor-pointer flex-col gap-6 border-2 border-transparent p-6 text-start transition-all hover:border-emerald-500 hover:shadow-lg dark:hover:border-emerald-400"
            onClick={() => handleSelection('gate')}
            data-testid="card-gate-security"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Shield className="h-7 w-7" />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-2">{t("gate_security")}</h2>
              <p className="text-muted-foreground">{t("gate_security_desc")}</p>
            </div>
            <div className="flex items-center justify-between text-sm font-semibold text-emerald-700">
              <span>{t("continue")}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
