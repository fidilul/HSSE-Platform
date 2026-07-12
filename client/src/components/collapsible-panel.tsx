import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface CollapsiblePanelProps {
  title: string;
  icon?: React.ReactNode;
  summary?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  testId?: string;
}

export function CollapsiblePanel({ title, icon, summary, children, defaultOpen = false, open: controlledOpen, testId }: CollapsiblePanelProps) {
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (controlledOpen !== undefined) {
      setOpen(controlledOpen);
    }
  }, [controlledOpen]);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card data-testid={testId}>
        <CollapsibleTrigger asChild>
          <button type="button" className="w-full text-start" data-testid={testId ? `button-toggle-${testId}` : undefined}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="text-base flex items-center gap-2">
                  {icon}
                  {title}
                </CardTitle>
                <div className="flex items-center gap-2 flex-wrap">
                  {summary}
                  <ChevronDown className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
                </div>
              </div>
            </CardHeader>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent>
            {children}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
