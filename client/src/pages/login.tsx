import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useLogin } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const { t } = useLanguage();
  const [location, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const type = searchParams.get("type") as 'main' | 'sub' | 'gate';
  
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    role: "",
  });

  const { mutate: login, isPending } = useLogin();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submitData = type === 'gate' ? { ...formData, role: 'gate_security' } : formData;
    login(submitData);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 pt-4 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
      <Button 
        variant="ghost" 
        className="w-fit gap-2 lg:col-span-2"
        onClick={() => window.history.back()}
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t("back")}
      </Button>

      <div className="hidden rounded-lg border bg-primary p-8 text-primary-foreground shadow-sm lg:block">
        <div className="mb-10 flex h-12 w-12 items-center justify-center rounded-md bg-white/15">
          <LockKeyhole className="h-6 w-6" />
        </div>
        <h2 className="mb-4 text-3xl font-bold">{t("secure_site_operations")}</h2>
        <p className="leading-7 text-primary-foreground/80">
          {t("secure_site_operations_desc")}
        </p>
        <div className="mt-10 grid gap-3 text-sm">
          <div className="rounded-md bg-white/10 p-3">{t("project_controls_reporting")}</div>
          <div className="rounded-md bg-white/10 p-3">{t("permit_approvals_observations")}</div>
          <div className="rounded-md bg-white/10 p-3">{t("gate_pass_vehicle_movement")}</div>
        </div>
      </div>

      <Card className="border-t-4 border-t-primary shadow-lg">
        <CardHeader className="text-center space-y-2 pb-8">
          <div className="mx-auto h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">
            {type === 'main' ? t("main_contractor") : type === 'gate' ? t("gate_security") : t("subcontractor")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("login")}</p>
        </CardHeader>
        
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {type === 'main' && (
              <div className="space-y-2">
                <Label>{t("role")}</Label>
                <Select 
                  value={formData.role} 
                  onValueChange={(val) => setFormData({...formData, role: val})}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("select_role")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="project_manager">{t("project_manager")}</SelectItem>
                    <SelectItem value="safety_manager">{t("safety_manager")}</SelectItem>
                    <SelectItem value="safety_officer">{t("safety_officer")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="username">{t("username")}</Label>
              <Input 
                id="username"
                required
                value={formData.username}
                onChange={(e) => setFormData({...formData, username: e.target.value})}
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t("password")}</Label>
              <Input 
                id="password"
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                className="h-11"
              />
            </div>

            <Button 
              type="submit" 
              className="h-11 w-full text-base font-semibold"
              disabled={isPending}
            >
              {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {t("login")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
