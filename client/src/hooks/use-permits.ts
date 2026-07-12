import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { CreatePermitRequest } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { fetchJson } from "@/lib/queryClient";

export function usePermits(projectId?: number, subcontractorId?: number) {
  return useQuery({
    queryKey: [api.permits.list.path, projectId, subcontractorId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.append("projectId", projectId.toString());
      if (subcontractorId) params.append("subcontractorId", subcontractorId.toString());

      return fetchJson(`${api.permits.list.path}?${params.toString()}`, api.permits.list.responses[200]);
    },
  });
}

export function useCreatePermit() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreatePermitRequest) => {
      const res = await fetch(api.permits.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error("Failed to create permit");
      return api.permits.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.permits.list.path] });
      toast({
        title: "Permit Requested",
        description: "Your permit request has been submitted.",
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
