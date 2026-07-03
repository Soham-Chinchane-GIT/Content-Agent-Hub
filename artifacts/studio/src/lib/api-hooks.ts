import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { projectsApi, assetsApi, dashboardApi } from "./api";
import type { Project, Asset, GenerationJob, PlatformConfig, CampaignBrief, ProjectSummary, DashboardStats } from "./api-types";

const projectKeys = {
  all: ["projects"] as const,
  list: () => [...projectKeys.all, "list"] as const,
  detail: (id: number) => [...projectKeys.all, "detail", id] as const,
  platforms: (id: number) => [...projectKeys.all, "platforms", id] as const,
  jobs: (id: number) => [...projectKeys.all, "jobs", id] as const,
  assets: (id: number) => [...projectKeys.all, "assets", id] as const,
  summary: (id: number) => [...projectKeys.all, "summary", id] as const,
  brief: (id: number) => [...projectKeys.all, "brief", id] as const,
};

const assetKeys = {
  all: ["assets"] as const,
  detail: (id: number) => [...assetKeys.all, "detail", id] as const,
};

const dashboardKeys = {
  summary: ["dashboard", "summary"] as const,
};

// Query hooks (explicit return types for useQuery data)
export function useListProjects(options?: any) {
  return useQuery<Project[]>({
    queryKey: projectKeys.list(),
    queryFn: projectsApi.list,
    ...options,
  });
}

export function useGetProject(id: number, options?: any) {
  return useQuery<Project>({
    queryKey: projectKeys.detail(id),
    queryFn: () => projectsApi.get(id),
    enabled: !!id && options?.query?.enabled !== false,
    ...options,
  });
}

export function useGetProjectPlatforms(id: number, options?: any) {
  return useQuery<PlatformConfig[]>({
    queryKey: projectKeys.platforms(id),
    queryFn: () => projectsApi.platforms(id),
    enabled: !!id && options?.query?.enabled !== false,
    ...options,
  });
}

export function useListProjectJobs(id: number, options?: any) {
  return useQuery<GenerationJob[]>({
    queryKey: projectKeys.jobs(id),
    queryFn: () => projectsApi.jobs(id),
    enabled: !!id && options?.query?.enabled !== false,
    refetchInterval: options?.query?.refetchInterval || false,
    ...options,
  });
}

export function useGetProjectSummary(id: number, options?: any) {
  return useQuery<ProjectSummary>({
    queryKey: projectKeys.summary(id),
    queryFn: () => projectsApi.summary(id),
    enabled: !!id && options?.query?.enabled !== false,
    ...options,
  });
}

export function useGetCampaignBrief(id: number, options?: any) {
  return useQuery<CampaignBrief>({
    queryKey: projectKeys.brief(id),
    queryFn: () => projectsApi.brief(id),
    enabled: !!id && options?.query?.enabled !== false,
    ...options,
  });
}

export function useListProjectAssets(id: number, options?: any) {
  return useQuery<Asset[]>({
    queryKey: projectKeys.assets(id),
    queryFn: () => projectsApi.assets(id),
    enabled: !!id && options?.query?.enabled !== false,
    ...options,
  });
}

export function useGetDashboardSummary() {
  return useQuery<DashboardStats>({
    queryKey: dashboardKeys.summary,
    queryFn: dashboardApi.summary,
  });
}

// Mutation hooks
export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { data: any }) => projectsApi.create(vars.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKeys.list() }),
  });
}

export function useStartGeneration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: number; data?: any }) =>
      projectsApi.generate(vars.id),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: projectKeys.jobs(vars.id) });
      qc.invalidateQueries({ queryKey: projectKeys.assets(vars.id) });
      qc.invalidateQueries({ queryKey: projectKeys.summary(vars.id) });
    },
  });
}

export function useApproveAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { assetId: number }) => assetsApi.approve(vars.assetId),
    onSuccess: () => qc.invalidateQueries({ queryKey: assetKeys.all }),
  });
}

export function useRejectAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { assetId: number; data?: { reason?: string } }) =>
      assetsApi.reject(vars.assetId, vars.data?.reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: assetKeys.all }),
  });
}

export function useRegenerateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { assetId: number; data?: { customPrompt?: string } }) =>
      assetsApi.regenerate(vars.assetId, vars.data?.customPrompt),
    onSuccess: () => qc.invalidateQueries({ queryKey: assetKeys.all }),
  });
}

export function useUpdateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { assetId: number; data: any }) =>
      assetsApi.update(vars.assetId, vars.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: assetKeys.all }),
  });
}

export function useApproveAllAssets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: number }) => projectsApi.approveAll(vars.id),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: projectKeys.assets(vars.id) });
      qc.invalidateQueries({ queryKey: projectKeys.summary(vars.id) });
    },
  });
}

// Query key helpers (for manual invalidation)
export function getListProjectAssetsQueryKey(id: number) {
  return projectKeys.assets(id);
}

export function getGetProjectSummaryQueryKey(id: number) {
  return projectKeys.summary(id);
}

export function getGetProjectQueryKey(id: number) {
  return projectKeys.detail(id);
}

export function getGetProjectPlatformsQueryKey(id: number) {
  return projectKeys.platforms(id);
}
