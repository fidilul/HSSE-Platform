import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { fetchJson } from "@/lib/queryClient";

export function useManpowerStats(projectId: number) {
  return useQuery({
    queryKey: [api.stats.manpower.path, projectId],
    queryFn: async () => {
      const url = buildUrl(api.stats.manpower.path, { id: projectId });
      return fetchJson(url, api.stats.manpower.responses[200]);
    },
    enabled: !!projectId,
  });
}

export function useObservations(projectId: number) {
  return useQuery({
    queryKey: [api.stats.observations.path, projectId],
    queryFn: async () => {
      const url = buildUrl(api.stats.observations.path, { id: projectId });
      return fetchJson(url, api.stats.observations.responses[200]);
    },
    enabled: !!projectId,
  });
}
