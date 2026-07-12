import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { fetchJson } from "@/lib/queryClient";

export function useProjects() {
  return useQuery({
    queryKey: [api.projects.list.path],
    queryFn: async () => {
      return fetchJson(api.projects.list.path, api.projects.list.responses[200]);
    },
  });
}

export function useProject(id: number) {
  return useQuery({
    queryKey: [api.projects.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.projects.get.path, { id });
      return fetchJson(url, api.projects.get.responses[200]);
    },
    enabled: !!id,
  });
}
