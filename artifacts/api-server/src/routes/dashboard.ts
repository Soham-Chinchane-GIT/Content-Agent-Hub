import { Router, type IRouter } from "express";
import { desc, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { projectsTable, assetsTable } from "@workspace/db";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const allProjects = await db.select().from(projectsTable);
  const allAssets = await db.select().from(assetsTable);

  const recentProjects = await db
    .select()
    .from(projectsTable)
    .orderBy(desc(projectsTable.createdAt))
    .limit(5);

  const byPlatform = allAssets.reduce((acc, a) => {
    const p = acc.find((x: { platform: string; count: number; approved: number }) => x.platform === a.platform);
    if (p) {
      p.count++;
      if (a.status === "approved") p.approved++;
    } else {
      acc.push({ platform: a.platform, count: 1, approved: a.status === "approved" ? 1 : 0 });
    }
    return acc;
  }, [] as Array<{ platform: string; count: number; approved: number }>);

  const summary = {
    totalProjects: allProjects.length,
    activeProjects: allProjects.filter((p) => p.status === "generating" || p.status === "completed").length,
    totalAssets: allAssets.length,
    approvedAssets: allAssets.filter((a) => a.status === "approved").length,
    pendingAssets: allAssets.filter((a) => a.status === "pending_review").length,
    rejectedAssets: allAssets.filter((a) => a.status === "rejected").length,
    recentProjects,
    assetsByPlatform: byPlatform,
  };

  res.json(GetDashboardSummaryResponse.parse(summary));
});

export default router;
