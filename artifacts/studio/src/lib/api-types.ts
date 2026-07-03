export interface Project {
  id: number;
  name: string;
  productName: string;
  productDescription: string;
  websiteUrl: string | null;
  industry: string;
  targetAudience: string;
  country: string;
  language: string;
  brandTone: string;
  marketingGoal: string;
  imageStyle: string | null;
  videoStyle: string | null;
  productImageUrl: string | null;
  logoUrl: string | null;
  brandAssetUrl: string | null;
  status: string;
  campaignBrief: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface Asset {
  id: number;
  projectId: number;
  jobId: number | null;
  platform: string;
  contentType: string;
  status: string;
  textContent: string | null;
  fileUrl: string | null;
  thumbnailUrl: string | null;
  promptUsed: string | null;
  qualityScore: number | null;
  qualityFeedback: string | null;
  widthPx: number | null;
  heightPx: number | null;
  durationSecs: number | null;
  rejectionReason: string | null;
  assetMetadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface GenerationJob {
  id: number;
  projectId: number;
  status: string;
  progress: number;
  currentAgent: string | null;
  agentLog: string[];
  errorMessage: string | null;
  totalAssets: number;
  completedAssets: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformConfig {
  id: number;
  projectId: number;
  platform: string;
  contentTypes: string[];
  createdAt: string;
}

export interface CampaignBrief {
  projectId: number;
  keySellingPoints: string[];
  targetPersona: string;
  campaignAngle: string;
  emotionalTriggers: string[];
  cta: string;
  platformStrategies: Array<{ platform: string; messagingAngle: string; contentHints: string }>;
  generatedAt: string;
}

export interface ProjectSummary {
  projectId: number;
  totalAssets: number;
  approvedAssets: number;
  pendingAssets: number;
  rejectedAssets: number;
  assetsByPlatform: Array<{ platform: string; count: number; approved: number }>;
  assetsByContentType: Array<{ contentType: string; count: number }>;
  lastJobStatus: string | null;
}

export interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  totalAssets: number;
  approvedAssets: number;
  pendingAssets: number;
  rejectedAssets: number;
  recentProjects: Project[];
  assetsByPlatform: Array<{ platform: string; count: number; approved: number }>;
}
