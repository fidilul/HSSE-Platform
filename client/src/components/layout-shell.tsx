import { ReactNode } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { useAuthStore, useLogout } from "@/hooks/use-auth";
import { LogOut, Globe, User } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";

export function LayoutShell({ children }: { children: ReactNode }) {
  const { language, setLanguage, t, isRTL } = useLanguage();
  const { user } = useAuthStore();
  const logout = useLogout();

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "ar" : "en");
  };

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className={`min-h-screen bg-muted/30 ${isRTL ? "rtl" : "ltr"}`}>
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <span className="text-xl font-bold text-white">R</span>
            </div>
            <span className="hidden font-display text-xl font-bold tracking-tight sm:inline-block">
              RADIAL
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleLanguage}
              className="gap-2 font-medium"
            >
              <Globe className="h-4 w-4" />
              {language === "en" ? "العربية" : "English"}
            </Button>

            {user && (
              <div className="flex items-center gap-2 border-l pl-4 rtl:border-l-0 rtl:border-r rtl:pl-0 rtl:pr-4">
                <NotificationBell />
                <div className="mr-2 hidden flex-col items-end rtl:ml-2 rtl:mr-0 md:flex">
                  <span className="text-sm font-medium leading-none">{user.username}</span>
                  <span className="text-xs text-muted-foreground">{t(user.role)}</span>
                </div>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary">
                  <User className="h-4 w-4" />
                </div>
                <Button variant="ghost" size="icon" onClick={logout} title={t("logout")}>
                  <LogOut className="h-4 w-4 text-muted-foreground transition-colors hover:text-destructive" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto animate-in fade-in slide-in-from-bottom-4 px-4 py-8 duration-500">
        {children}
      </main>
    </div>
  );
}
