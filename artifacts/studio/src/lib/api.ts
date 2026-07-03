import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:80/api",
  headers: { "Content-Type": "application/json" },
});

// Generic wrappers for React Query
export async function get<T>(url: string): Promise<T> {
  const res = await api.get(url);
  return res.data;
}

export async function post<T>(url: string, data?: any): Promise<T> {
  const res = await api.post(url, data);
  return res.data;
}

export async function patch<T>(url: string, data?: any): Promise<T> {
  const res = await api.patch(url, data);
  return res.data;
}

export async function del(url: string): Promise<void> {
  await api.delete(url);
}

// Specific endpoints for cleaner usage
export const projectsApi = {
  list: () => get<any[]>("/projects"),
  get: (id: number) => get<any>(`/projects/${id}`),
  create: (data: any) => post<any>("/projects", data),
  update: (id: number, data: any) => patch<any>(`/projects/${id}`, data),
  delete: (id: number) => del(`/projects/${id}`),
  platforms: (id: number) => get<any[]>(`/projects/${id}/platforms`),
  setPlatforms: (id: number, platforms: any[]) =>
    put<any>(`/projects/${id}/platforms`, { platforms }),
  generate: (id: number) => post<any>(`/projects/${id}/generate`, { forceRegenerate: false }),
  jobs: (id: number) => get<any[]>(`/projects/${id}/jobs`),
  assets: (id: number) => get<any[]>(`/projects/${id}/assets`),
  summary: (id: number) => get<any>(`/projects/${id}/summary`),
  brief: (id: number) => get<any>(`/projects/${id}/campaign-brief`),
  approveAll: (id: number) => post<any>(`/projects/${id}/assets/approve-all`),
  download: (id: number) => `/api/projects/${id}/download`,
};

export const assetsApi = {
  get: (id: number) => get<any>(`/assets/${id}`),
  update: (id: number, data: any) => patch<any>(`/assets/${id}`, data),
  regenerate: (id: number, customPrompt?: string) =>
    post<any>(`/assets/${id}/regenerate", { customPrompt }),
  approve: (id: number) => post<any>(`/assets/${id}/approve`),
  reject: (id: number, reason?: string) =>
    post<any>(`/assets/${id}/reject", { reason }),
  download: (id: number) => `/api/assets/${id}/download`,
};

export const dashboardApi = {
  summary: () => get<any>("/dashboard/summary"),
};

async function put<T>(url: string, data?: any): Promise<T> {
  const res = await api.put(url, data);
  return res.data;
}

// Install axios if needed
export default api;
