import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { CreateViolationRequest } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { fetchJson } from "@/lib/queryClient";

export function useViolations(projectId?: number, contractorId?: number) {
  return useQuery({
    queryKey: [api.violations.list.path, projectId, contractorId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.append("projectId", projectId.toString());
      if (contractorId) params.append("contractorId", contractorId.toString());
      
      return fetchJson(`${api.violations.list.path}?${params.toString()}`, api.violations.list.responses[200]);
    },
  });
}

export function useCreateViolation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateViolationRequest) => {
      const res = await fetch(api.violations.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        throw new Error("Failed to report violation");
      }

      return api.violations.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.violations.list.path] });
      toast({
        title: "Violation Reported",
        description: "The violation has been logged successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
