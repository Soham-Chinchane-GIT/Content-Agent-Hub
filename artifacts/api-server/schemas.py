from pydantic import BaseModel, ConfigDict
from typing import Optional, Any
from datetime import datetime


class HealthStatus(BaseModel):
    status: str = "ok"


class ProjectInput(BaseModel):
    name: str
    productName: str
    productDescription: str
    websiteUrl: Optional[str] = None
    industry: str
    targetAudience: str
    country: str
    language: str
    brandTone: str
    marketingGoal: str
    imageStyle: Optional[str] = None
    videoStyle: Optional[str] = None
    productImageUrl: Optional[str] = None
    logoUrl: Optional[str] = None
    brandAssetUrl: Optional[str] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    productName: Optional[str] = None
    productDescription: Optional[str] = None
    websiteUrl: Optional[str] = None
    industry: Optional[str] = None
    targetAudience: Optional[str] = None
    country: Optional[str] = None
    language: Optional[str] = None
    brandTone: Optional[str] = None
    marketingGoal: Optional[str] = None
    imageStyle: Optional[str] = None
    videoStyle: Optional[str] = None
    productImageUrl: Optional[str] = None
    logoUrl: Optional[str] = None
    brandAssetUrl: Optional[str] = None
    status: Optional[str] = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    productName: str
    productDescription: str
    websiteUrl: Optional[str]
    industry: str
    targetAudience: str
    country: str
    language: str
    brandTone: str
    marketingGoal: str
    imageStyle: Optional[str]
    videoStyle: Optional[str]
    productImageUrl: Optional[str]
    logoUrl: Optional[str]
    brandAssetUrl: Optional[str]
    status: str
    campaignBrief: Optional[Any]
    createdAt: datetime
    updatedAt: datetime


class PlatformConfigSet(BaseModel):
    platforms: list[dict[str, Any]]


class PlatformConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    projectId: int
    platform: str
    contentTypes: list[str]
    createdAt: datetime


class GenerationRequest(BaseModel):
    forceRegenerate: bool = False


class GenerationJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    projectId: int
    status: str
    progress: int
    currentAgent: Optional[str]
    agentLog: list[str]
    errorMessage: Optional[str]
    totalAssets: int
    completedAssets: int
    createdAt: datetime
    updatedAt: datetime


class AssetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    projectId: int
    jobId: Optional[int]
    platform: str
    contentType: str
    status: str
    textContent: Optional[str]
    fileUrl: Optional[str]
    thumbnailUrl: Optional[str]
    promptUsed: Optional[str]
    qualityScore: Optional[float]
    qualityFeedback: Optional[str]
    widthPx: Optional[int]
    heightPx: Optional[int]
    durationSecs: Optional[float]
    rejectionReason: Optional[str]
    assetMetadata: Optional[Any]
    createdAt: datetime
    updatedAt: datetime


class AssetUpdate(BaseModel):
    textContent: Optional[str] = None
    status: Optional[str] = None
    fileUrl: Optional[str] = None
    promptUsed: Optional[str] = None
    qualityScore: Optional[float] = None
    qualityFeedback: Optional[str] = None
    rejectionReason: Optional[str] = None


class RegenerateInput(BaseModel):
    customPrompt: Optional[str] = None


class RejectInput(BaseModel):
    reason: Optional[str] = None


class BulkActionResult(BaseModel):
    count: int


class DashboardSummary(BaseModel):
    totalProjects: int
    activeProjects: int
    totalAssets: int
    approvedAssets: int
    pendingAssets: int
    rejectedAssets: int
    recentProjects: list[ProjectOut]
    assetsByPlatform: list[dict[str, Any]]


class ProjectSummary(BaseModel):
    projectId: int
    totalAssets: int
    approvedAssets: int
    pendingAssets: int
    rejectedAssets: int
    assetsByPlatform: list[dict[str, Any]]
    assetsByContentType: list[dict[str, Any]]
    lastJobStatus: Optional[str]


class CampaignBriefOut(BaseModel):
    projectId: int
    keySellingPoints: list[str]
    targetPersona: str
    campaignAngle: str
    emotionalTriggers: list[str]
    cta: str
    platformStrategies: list[dict[str, Any]]
    generatedAt: str
