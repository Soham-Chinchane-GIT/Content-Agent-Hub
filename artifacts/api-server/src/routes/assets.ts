import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { assetsTable } from "@workspace/db";
import {
  GetAssetParams,
  GetAssetResponse,
  UpdateAssetParams,
  UpdateAssetBody,
  UpdateAssetResponse,
  DeleteAssetParams,
  RegenerateAssetParams,
  RegenerateAssetBody,
  RegenerateAssetResponse,
  ApproveAssetParams,
  ApproveAssetResponse,
  RejectAssetParams,
  RejectAssetBody,
  RejectAssetResponse,
  DownloadAssetParams,
  DownloadProjectParams,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { regenerateSingleAsset } from "../lib/agentEngine";

const router: IRouter = Router();

// Get asset
router.get("/assets/:assetId", async (req, res): Promise<void> => {
  const params = GetAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [asset] = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.id, params.data.assetId));

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  res.json(GetAssetResponse.parse(asset));
});

// Update asset
router.patch("/assets/:assetId", async (req, res): Promise<void> => {
  const params = UpdateAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAssetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [asset] = await db
    .update(assetsTable)
    .set(parsed.data)
    .where(eq(assetsTable.id, params.data.assetId))
    .returning();

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  res.json(UpdateAssetResponse.parse(asset));
});

// Delete asset
router.delete("/assets/:assetId", async (req, res): Promise<void> => {
  const params = DeleteAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [asset] = await db
    .delete(assetsTable)
    .where(eq(assetsTable.id, params.data.assetId))
    .returning();

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  res.sendStatus(204);
});

// Regenerate asset
router.post("/assets/:assetId/regenerate", async (req, res): Promise<void> => {
  const params = RegenerateAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = RegenerateAssetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [asset] = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.id, params.data.assetId));

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  await db
    .update(assetsTable)
    .set({ status: "generating" })
    .where(eq(assetsTable.id, params.data.assetId));

  setImmediate(() => {
    regenerateSingleAsset(asset, parsed.data?.customPrompt)
      .catch((err) => {
        logger.error({ err, assetId: asset.id }, "Regeneration failed");
      });
  });

  res.status(202).json(RegenerateAssetResponse.parse(asset));
});

// Approve asset
router.post("/assets/:assetId/approve", async (req, res): Promise<void> => {
  const params = ApproveAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [asset] = await db
    .update(assetsTable)
    .set({ status: "approved" })
    .where(eq(assetsTable.id, params.data.assetId))
    .returning();

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  res.json(ApproveAssetResponse.parse(asset));
});

// Reject asset
router.post("/assets/:assetId/reject", async (req, res): Promise<void> => {
  const params = RejectAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = RejectAssetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [asset] = await db
    .update(assetsTable)
    .set({
      status: "rejected",
      rejectionReason: parsed.data?.reason || "Rejected",
    })
    .where(eq(assetsTable.id, params.data.assetId))
    .returning();

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  res.json(RejectAssetResponse.parse(asset));
});

// Download asset
router.get("/assets/:assetId/download", async (req, res): Promise<void> => {
  const params = DownloadAssetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [asset] = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.id, params.data.assetId));

  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }

  if (asset.textContent) {
    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Content-Disposition", `attachment; filename="${asset.platform}_${asset.contentType}.txt"`);
    res.send(asset.textContent);
    return;
  }

  if (asset.fileUrl) {
    res.redirect(asset.fileUrl);
    return;
  }

  res.status(404).json({ error: "Asset has no downloadable content" });
});

// Download project ZIP
router.get("/projects/:id/download", async (req, res): Promise<void> => {
  const params = DownloadProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const approved = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.projectId, params.data.id));

  const [project] = await db
    .select()
    .from(assetsTable)
    .where(eq(assetsTable.projectId, params.data.id));

  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="project_${params.data.id}.zip"`);

  // Stream minimal ZIP
  const Archiver = (await import("archiver")) as any;
  const archive = Archiver("zip", { zlib: { level: 9 } });
  archive.on("error", (err: any) => {
    logger.error({ err }, "ZIP error");
    res.status(500).json({ error: "Failed to create ZIP" });
  });
  archive.pipe(res);

  for (const a of approved) {
    const name = `${a.platform}/${a.contentType}_${a.id}.txt`;
    archive.append(a.textContent || "", { name });
  }

  await archive.finalize();
});

export default router;
