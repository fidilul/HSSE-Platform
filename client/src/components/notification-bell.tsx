import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLanguage } from "@/hooks/use-language";
import { useAuthStore } from "@/hooks/use-auth";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Ban, AlertTriangle, Info, CheckCheck, CheckCircle2 } from "lucide-react";
import type { Notification } from "@shared/schema";

const PROJECT_ID = 1;

export function NotificationBell() {
  const { t, language } = useLanguage();
  const { user } = useAuthStore();

  const role = user?.role || '';

  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ['/api/notifications', { projectId: PROJECT_ID, role }],
    queryFn: async () => {
      const res = await fetch(`/api/notifications?projectId=${PROJECT_ID}&role=${role}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch notifications');
      return res.json();
    },
    enabled: !!role,
    refetchInterval: 15000,
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PATCH", "/api/notifications/read-all", { projectId: PROJECT_ID, recipientRole: role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("PATCH", `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
    },
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const getNotificationIcon = (type: string | null) => {
    switch (type) {
      case 'permit_suspended': return <Ban className="h-4 w-4 text-red-500 shrink-0" />;
      case 'permit_reactivated': return <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />;
      default: return <Info className="h-4 w-4 text-blue-500 shrink-0" />;
    }
  };

  if (!user) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" data-testid="button-notifications">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground" data-testid="badge-notification-count">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between gap-2 p-3 border-b">
          <h4 className="font-semibold text-sm">{t("notifications")}</h4>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs gap-1"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              data-testid="button-mark-all-read"
            >
              <CheckCheck className="h-3 w-3" />
              {t("mark_all_read")}
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground" data-testid="text-no-notifications">
              {t("no_notifications")}
            </div>
          ) : (
            notifications.slice(0, 20).map((notification) => (
              <div
                key={notification.id}
                className={`flex items-start gap-3 p-3 border-b last:border-b-0 cursor-pointer transition-colors ${
                  notification.isRead ? 'opacity-60' : 'bg-muted/30'
                }`}
                onClick={() => {
                  if (!notification.isRead) markReadMutation.mutate(notification.id);
                }}
                data-testid={`notification-item-${notification.id}`}
              >
                {getNotificationIcon(notification.type)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight">{notification.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{notification.message}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(notification.createdAt || '').toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
                      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                </div>
                {!notification.isRead && (
                  <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1" />
                )}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
