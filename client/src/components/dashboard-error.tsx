import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface DashboardErrorProps {
  title: string;
  description: string;
  actionLabel: string;
  onRetry?: () => void;
}

export function DashboardError({ title, description, actionLabel, onRetry }: DashboardErrorProps) {
  return (
    <Card className="border-destructive/30 bg-destructive/5">
      <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-destructive">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="outline" onClick={onRetry} className="w-full sm:w-auto">
            {actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
