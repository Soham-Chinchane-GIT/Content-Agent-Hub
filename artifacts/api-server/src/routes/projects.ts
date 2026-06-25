import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "@workspace/db";
import { projectsTable, platformConfigsTable, generationJobsTable, assetsTable } from "@workspace/db";
import {
  CreateProjectBody,
  CreateProjectResponse,
  GetProjectParams,
  GetProjectResponse,
  UpdateProjectParams,
  UpdateProjectBody,
  UpdateProjectResponse,
  DeleteProjectParams,
  ListProjectsResponse,
  GetProjectPlatformsParams,
  GetProjectPlatformsResponse,
  SetProjectPlatformsParams,
  SetProjectPlatformsBody,
  SetProjectPlatformsResponse,
  StartGenerationParams,
  StartGenerationBody,
  StartGenerationResponse,
  ListProjectJobsParams,
  ListProjectJobsResponse,
  GetJobParams,
  GetJobResponse,
  ListProjectAssetsParams,
  ListProjectAssetsResponse,
  GetProjectSummaryParams,
  GetProjectSummaryResponse,
  GetCampaignBriefParams,
  GetCampaignBriefResponse,
  ApproveAllAssetsParams,
  ApproveAllAssetsResponse,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { generateContent } from "../lib/agentEngine";

const router: IRouter = Router();

// List projects
router.get("/projects", async (req, res): Promise<void> => {
  const rows = await db.select().from(projectsTable).orderBy(desc(projectsTable.createdAt));
  res.json(ListProjectsResponse.parse(rows));
});

// Create project
router.post("/projects", async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db.insert(projectsTable).values(parsed.data).returning();
  res.status(201).json(CreateProjectResponse.parse(project));
});

// Get project
router.get("/projects/:id", async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(GetProjectResponse.parse(project));
});

// Update project
router.patch("/projects/:id", async (req, res): Promise<void> => {
  const params = UpdateProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db
    .update(projectsTable)
    .set(parsed.data)
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(UpdateProjectResponse.parse(project));
});

// Delete project
router.delete("/projects/:id", async (req, res): Promise<void> => {
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(assetsTable).where(eq(assetsTable.projectId, params.data.id));
  await db.delete(platformConfigsTable).where(eq(platformConfigsTable.projectId, params.data.id));
  await db.delete(generationJobsTable).where(eq(generationJobsTable.projectId, params.data.id));
  const [project] = await db.delete(projectsTable).where(eq(projectsTable.id, params.data.id)).returning();

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.sendStatus(204);
});

// Get project platforms
router.get("/projects/:id/platforms", async (req, res): Promise<void> => {
  const params = GetProjectPlatformsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(platformConfigsTable)
    .where(eq(platformConfigsTable.projectId, params.data.id));

  res.json(GetProjectPlatformsResponse.parse(rows));
});

// Set project platforms
router.put("/projects/:id/platforms", async (req, res): Promise<void> => {
  const params = SetProjectPlatformsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = SetProjectPlatformsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.delete(platformConfigsTable).where(eq(platformConfigsTable.projectId, params.data.id));

  const rows = parsed.data.platforms.map((p) => ({
    projectId: params.data.id,
    platform: p.platform,
    contentTypes: p.contentTypes,
  }));

  const inserted = rows.length > 0
    ? await db.insert(platformConfigsTable).values(rows).returning()
    : [];

  res.json(SetProjectPlatformsResponse.parse(inserted));
});

// Start generation
router.post("/projects/:id/generate", async (req, res): Promise<void> => {
  const params = StartGenerationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = StartGenerationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const [existing] = await db
    .select()
    .from(generationJobsTable)
    .where(eq(generationJobsTable.projectId, params.data.id))
    .orderBy(desc(generationJobsTable.createdAt))
    .limit(1);

  if (existing && (existing.status === "running" || existing.status === "queued")) {
    res.status(409).json({ error: "Generation already in progress" });
    return;
  }

  const [job] = await db
    .insert(generationJobsTable)
    .values({
      projectId: params.data.id,
      status: "queued",
      progress: 0,
      totalAssets: 0,
      completedAssets: 0,
    })
    .returning();

  await db
    .update(projectsTable)
    .set({ status: "generating" })
    .where(eq(projectsTable.id, params.data.id));

  // Start generation in background
  setImmediate(() => {
    generateContent(params.data.id, job.id)
      .catch((err) => {
        logger.error({ err, projectId: params.data.id, jobId: job.id }, "Generation failed");
      });
  });

  res.status(202).json(StartGenerationResponse.parse(job));
});

// List project jobs
router.get("/projects/:id/jobs", async (req, res): Promise<void> => {
  const params = ListProjectJobsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(generationJobsTable)
    .where(eq(generationJobsTable.projectId, params.data.id))
    .orderBy(desc(generationJobsTable.createdAt));

  res.json(ListProjectJobsResponse.parse(rows));
});

// Get job
router.get("/jobs/:jobId", async (req, res): Promise<void> => {
  const params = GetJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db
    .select()
    .from(generationJobsTable)
    .where(eq(generationJobsTable.id, params.data.jobId));

  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(GetJobResponse.parse(job));
});

// List project assets
router.get("/projects/:id/assets", async (req, res): Promise<void> => {
  const params = ListProjectAssetsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.projectId, params.data.id))
    .orderBy(desc(assetsTable.createdAt));

  res.json(ListProjectAssetsResponse.parse(rows));
});

// Get project summary
router.get("/projects/:id/summary", async (req, res): Promise<void> => {
  const params = GetProjectSummaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const projectAssets = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.projectId, params.data.id));

  const [lastJob] = await db
    .select()
    .from(generationJobsTable)
    .where(eq(generationJobsTable.projectId, params.data.id))
    .orderBy(desc(generationJobsTable.createdAt))
    .limit(1);

  const byPlatform = projectAssets.reduce((acc, a) => {
    const p = acc.find((x: { platform: string; count: number; approved: number }) => x.platform === a.platform);
    if (p) {
      p.count++;
      if (a.status === "approved") p.approved++;
    } else {
      acc.push({ platform: a.platform, count: 1, approved: a.status === "approved" ? 1 : 0 });
    }
    return acc;
  }, [] as Array<{ platform: string; count: number; approved: number }>);

  const byContentType = projectAssets.reduce((acc, a) => {
    const p = acc.find((x: { contentType: string; count: number }) => x.contentType === a.contentType);
    if (p) {
      p.count++;
    } else {
      acc.push({ contentType: a.contentType, count: 1 });
    }
    return acc;
  }, [] as Array<{ contentType: string; count: number }>);

  const summary = {
    projectId: params.data.id,
    totalAssets: projectAssets.length,
    approvedAssets: projectAssets.filter((a) => a.status === "approved").length,
    pendingAssets: projectAssets.filter((a) => a.status === "pending_review").length,
    rejectedAssets: projectAssets.filter((a) => a.status === "rejected").length,
    assetsByPlatform: byPlatform,
    assetsByContentType: byContentType,
    lastJobStatus: lastJob?.status || null,
  };

  res.json(GetProjectSummaryResponse.parse(summary));
});

// Get campaign brief
router.get("/projects/:id/campaign-brief", async (req, res): Promise<void> => {
  const params = GetCampaignBriefParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project || !project.campaignBrief) {
    res.status(404).json({ error: "Campaign brief not found" });
    return;
  }

  const brief = project.campaignBrief as any;
  res.json(
    GetCampaignBriefResponse.parse({
      projectId: params.data.id,
      keySellingPoints: brief.keySellingPoints || [],
      targetPersona: brief.targetPersona || "",
      campaignAngle: brief.campaignAngle || "",
      emotionalTriggers: brief.emotionalTriggers || [],
      cta: brief.cta || "",
      platformStrategies: brief.platformStrategies || [],
      generatedAt: project.updatedAt.toISOString(),
    }),
  );
});

// Approve all assets
router.post("/projects/:id/assets/approve-all", async (req, res): Promise<void> => {
  const params = ApproveAllAssetsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const result = await db
    .update(assetsTable)
    .set({ status: "approved" })
    .where(eq(assetsTable.projectId, params.data.id))
    .returning();

  res.json(ApproveAllAssetsResponse.parse({ count: result.length }));
});

export default router;
