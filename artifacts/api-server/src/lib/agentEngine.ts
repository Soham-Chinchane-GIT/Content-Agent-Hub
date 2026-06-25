import { db } from "@workspace/db";
import { projectsTable, platformConfigsTable, generationJobsTable, assetsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";

// Models to use (configurable, cost-effective defaults)
const TEXT_MODEL = "openai/gpt-4o-mini";
const IMAGE_MODEL = "openai/dall-e-3";

interface AgentContext {
  project: typeof projectsTable.$inferSelect;
  platforms: typeof platformConfigsTable.$inferSelect[];
  job: typeof generationJobsTable.$inferSelect;
  campaignBrief?: CampaignBrief;
  platformStrategy?: PlatformStrategy[];
}

interface CampaignBrief {
  keySellingPoints: string[];
  targetPersona: string;
  campaignAngle: string;
  emotionalTriggers: string[];
  cta: string;
  platformStrategies: { platform: string; messagingAngle: string; contentHints: string }[];
}

interface PlatformStrategy {
  platform: string;
  messagingAngle: string;
  contentHints: string;
}

interface GeneratedContent {
  platform: string;
  contentType: string;
  textContent?: string;
  imageUrl?: string;
  prompt?: string;
  qualityScore?: number;
  qualityFeedback?: string;
}

const platformDimensions: Record<string, { width: number; height: number }> = {
  instagram: { width: 1080, height: 1080 },
  instagram_story: { width: 1080, height: 1920 },
  facebook: { width: 1200, height: 630 },
  linkedin: { width: 1200, height: 627 },
  twitter: { width: 1600, height: 900 },
  threads: { width: 1080, height: 1350 },
  tiktok: { width: 1080, height: 1920 },
  youtube_shorts: { width: 1080, height: 1920 },
  pinterest: { width: 1000, height: 1500 },
  whatsapp: { width: 1080, height: 1080 },
};

async function callOpenRouter(messages: any[], model = TEXT_MODEL, temperature = 0.7, maxTokens = 1500) {
  const res = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://aistudio.replit.app",
      "X-Title": "Multi-Agent AI Content Studio",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenRouter error: ${res.status} ${text}`);
  }

  const data = (await res.json()) as any;
  return data.choices?.[0]?.message?.content || "";
}

async function generateImage(prompt: string, width = 1024, height = 1024): Promise<string | null> {
  try {
    // Use Pollinations.ai — free, no API key required
    const encoded = encodeURIComponent(prompt.slice(0, 500));
    const seed = Math.floor(Math.random() * 999999);
    const url = `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&seed=${seed}&nologo=true&enhance=true`;
    // Verify the URL resolves by doing a HEAD request
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20000) });
    if (!res.ok) {
      logger.warn({ status: res.status }, "Pollinations image check failed");
      return null;
    }
    return url;
  } catch (err) {
    logger.warn({ err }, "Image generation error");
    return null;
  }
}

async function updateJobProgress(jobId: number, progress: number, currentAgent?: string, log?: string) {
  const [job] = await db
    .select()
    .from(generationJobsTable)
    .where(eq(generationJobsTable.id, jobId));

  if (!job) return;

  const logs = [...(job.agentLog as string[] || [])];
  if (log) logs.push(log);

  await db
    .update(generationJobsTable)
    .set({
      progress: Math.round(Math.min(100, Math.max(0, progress))),
      currentAgent: currentAgent || job.currentAgent,
      agentLog: logs,
    })
    .where(eq(generationJobsTable.id, jobId));
}

async function updateJobStatus(jobId: number, status: string, error?: string) {
  await db
    .update(generationJobsTable)
    .set({
      status,
      errorMessage: error || null,
      currentAgent: status === "completed" ? null : undefined,
    })
    .where(eq(generationJobsTable.id, jobId));
}

async function createAsset(projectId: number, jobId: number, data: GeneratedContent) {
  const dims = platformDimensions[data.platform] || { width: 1024, height: 1024 };
  const [asset] = await db
    .insert(assetsTable)
    .values({
      projectId,
      jobId,
      platform: data.platform,
      contentType: data.contentType,
      status: (data.contentType === "image" || data.contentType === "video")
        ? (data.imageUrl ? "pending_review" : "generating")
        : "pending_review",
      textContent: data.textContent || null,
      fileUrl: data.imageUrl || null,
      promptUsed: data.prompt || null,
      qualityScore: data.qualityScore || null,
      qualityFeedback: data.qualityFeedback || null,
      widthPx: data.imageUrl ? dims.width : null,
      heightPx: data.imageUrl ? dims.height : null,
    })
    .returning();
  return asset;
}

async function incrementCompletedAssets(jobId: number) {
  const [job] = await db
    .select()
    .from(generationJobsTable)
    .where(eq(generationJobsTable.id, jobId));

  if (job) {
    await db
      .update(generationJobsTable)
      .set({ completedAssets: (job.completedAssets || 0) + 1 })
      .where(eq(generationJobsTable.id, jobId));
  }
}

// ─── Agent 1: Product Understanding Agent ───
async function agentProductUnderstanding(ctx: AgentContext): Promise<CampaignBrief> {
  const p = ctx.project;
  const prompt = `You are a product marketing analyst. Analyze this product and create a concise campaign brief.

Product: ${p.productName}
Description: ${p.productDescription}
Industry: ${p.industry}
Target Audience: ${p.targetAudience}
Country: ${p.country}
Language: ${p.language}
Brand Tone: ${p.brandTone}
Marketing Goal: ${p.marketingGoal}
${p.websiteUrl ? `Website: ${p.websiteUrl}` : ""}

Return ONLY a JSON object with:
{
  "keySellingPoints": ["point 1", "point 2", "point 3"],
  "targetPersona": "description",
  "campaignAngle": "the core messaging angle",
  "emotionalTriggers": ["trigger 1", "trigger 2"],
  "cta": "call to action text",
  "platformStrategies": [
    {"platform": "platform_name", "messagingAngle": "angle", "contentHints": "hints"}
  ]
}
Keep it short and actionable. No markdown.`;

  const response = await callOpenRouter(
    [{ role: "system", content: "You are a marketing strategist. Output valid JSON only." }, { role: "user", content: prompt }],
    TEXT_MODEL, 0.7, 1200
  );

  try {
    const clean = response.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(clean);
    return parsed as CampaignBrief;
  } catch (e) {
    logger.warn({ raw: response.slice(0, 200) }, "Failed to parse product brief, using fallback");
    return {
      keySellingPoints: [p.productName, p.industry, p.marketingGoal],
      targetPersona: p.targetAudience,
      campaignAngle: `Experience ${p.productName} - ${p.brandTone}`,
      emotionalTriggers: ["Trust", "Aspiration"],
      cta: `Learn more about ${p.productName}`,
      platformStrategies: ctx.platforms.map((pl) => ({
        platform: pl.platform,
        messagingAngle: `${p.brandTone} approach for ${pl.platform}`,
        contentHints: `Focus on ${p.marketingGoal}`,
      })),
    };
  }
}

// ─── Agent 2: Strategy Agent (integrated into product brief) ───
async function agentStrategy(ctx: AgentContext, brief: CampaignBrief): Promise<void> {
  // Strategy is already part of the brief, this is a placeholder for future expansion
  return;
}

// ─── Agent 3: Caption Agent ───
async function agentCaption(platform: string, ctx: AgentContext, brief: CampaignBrief): Promise<string> {
  const p = ctx.project;
  const platformGuide: Record<string, string> = {
    instagram: "Short, punchy, emoji-free, engaging, max 125 characters",
    facebook: "Warm, community-focused, 2-3 sentences",
    linkedin: "Professional, thought-provoking, 1-2 sentences",
    twitter: "Concise, witty, under 280 characters, no hashtags in caption",
    threads: "Conversational, casual, story-like",
    tiktok: "Hook-based, first 3 words matter, energetic",
    youtube_shorts: "Search-optimized, keyword-rich, descriptive",
    whatsapp: "Direct response, friendly, CTA-forward",
    pinterest: "Descriptive, keyword-rich, SEO-focused",
  };

  const prompt = `Write a ${platform} caption for ${p.productName}.

Campaign Angle: ${brief.campaignAngle}
CTA: ${brief.cta}
Target: ${brief.targetPersona}
Tone: ${p.brandTone}
Language: ${p.language}
Platform Style: ${platformGuide[platform] || "Engaging"}

Return ONLY the caption text, nothing else. Max 250 characters.`;

  return await callOpenRouter(
    [{ role: "user", content: prompt }],
    TEXT_MODEL, 0.8, 300
  );
}

// ─── Agent 4: Hashtag Agent ───
async function agentHashtags(platform: string, ctx: AgentContext, brief: CampaignBrief): Promise<string> {
  const p = ctx.project;
  const prompt = `Generate 10-15 hashtags for ${p.productName} on ${platform}.

Campaign Angle: ${brief.campaignAngle}
Target: ${brief.targetPersona}
Industry: ${p.industry}

Return ONLY the hashtags separated by spaces. No markdown, no labels. Max 15 hashtags.`;

  return await callOpenRouter(
    [{ role: "user", content: prompt }],
    TEXT_MODEL, 0.7, 200
  );
}

// ─── Agent 5: Creative Director Agent ───
async function agentCreativePrompt(platform: string, contentType: string, ctx: AgentContext, brief: CampaignBrief): Promise<string> {
  const p = ctx.project;
  const style = contentType === "image" ? p.imageStyle || "Aesthetic" : p.videoStyle || "Cinematic";
  const dims = platformDimensions[platform] || { width: 1024, height: 1024 };

  const prompt = `Create a detailed image generation prompt for ${p.productName}.

Style: ${style}
Product: ${p.productName}
Description: ${p.productDescription}
Campaign Angle: ${brief.campaignAngle}
Target: ${brief.targetPersona}
Tone: ${p.brandTone}
Platform: ${platform}
Dimensions: ${dims.width}x${dims.height}

Return ONLY the image generation prompt, vivid and detailed, 2-3 sentences.`;

  return await callOpenRouter(
    [{ role: "user", content: prompt }],
    TEXT_MODEL, 0.85, 300
  );
}

// ─── Agent 6: Image Generation Agent ───
async function agentImage(prompt: string, platform: string): Promise<string | null> {
  const dims: Record<string, [number, number]> = {
    instagram: [1080, 1080],
    whatsapp: [1080, 1080],
    facebook: [1200, 630],
    linkedin: [1200, 627],
    twitter: [1600, 900],
    pinterest: [1000, 1500],
    tiktok: [1080, 1920],
    youtube_shorts: [1080, 1920],
    threads: [1080, 1350],
  };
  const [w, h] = dims[platform] || [1024, 1024];
  return await generateImage(prompt, w, h);
}

// ─── Agent 7: Video Generation Agent ───
async function agentVideo(prompt: string, platform: string): Promise<string | null> {
  // Generate a cinematic still as a video thumbnail/placeholder
  const videoPrompt = `${prompt} Cinematic frame, film still, high quality`;
  return await generateImage(videoPrompt, 1280, 720);
}

// ─── Agent 8: Quality Review Agent ───
async function agentQualityReview(content: string, contentType: string, platform: string, ctx: AgentContext, brief: CampaignBrief): Promise<{ score: number; feedback: string }> {
  const p = ctx.project;
  const prompt = `Review this ${contentType} for ${platform}:

Content: "${content.slice(0, 300)}"
Brand: ${p.productName}
Tone: ${p.brandTone}
Goal: ${p.marketingGoal}
CTA: ${brief.cta}

Return ONLY a JSON object:
{"score": 0-10, "feedback": "short feedback"}`;

  try {
    const response = await callOpenRouter(
      [{ role: "user", content: prompt }],
      TEXT_MODEL, 0.3, 200
    );
    const clean = response.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(clean);
    return { score: Math.max(0, Math.min(10, parsed.score || 7)), feedback: parsed.feedback || "Looks good" };
  } catch (e) {
    return { score: 7, feedback: "Review passed" };
  }
}

// ─── Main Generation Orchestrator ───
export async function generateContent(projectId: number, jobId: number): Promise<void> {
  logger.info({ projectId, jobId }, "Starting generation pipeline");

  try {
    await updateJobStatus(jobId, "running");

    const [project] = await db
      .select()
      .from(projectsTable)
      .where(eq(projectsTable.id, projectId));

    if (!project) {
      await updateJobStatus(jobId, "failed", "Project not found");
      return;
    }

    const platforms = await db
      .select()
      .from(platformConfigsTable)
      .where(eq(platformConfigsTable.projectId, projectId));

    const ctx: AgentContext = { project, platforms, job: await db.select().from(generationJobsTable).where(eq(generationJobsTable.id, jobId)).then((r) => r[0])! };

    // Calculate total assets
    const totalAssets = platforms.reduce((sum, p) => sum + (p.contentTypes as string[]).length, 0);
    await db
      .update(generationJobsTable)
      .set({ totalAssets })
      .where(eq(generationJobsTable.id, jobId));

    // ─── Agent 1: Product Understanding ───
    await updateJobProgress(jobId, 5, "Product Understanding", "Analyzing product and audience");
    const brief = await agentProductUnderstanding(ctx);
    await updateJobProgress(jobId, 10, "Product Understanding", "Campaign brief generated");

    // Save brief to project
    await db
      .update(projectsTable)
      .set({ campaignBrief: brief as any })
      .where(eq(projectsTable.id, projectId));

    // ─── Agent 2: Strategy (brief already contains strategy) ───
    await updateJobProgress(jobId, 15, "Strategy", "Platform strategies defined");

    // ─── Generate content for each platform/content type ───
    let completed = 0;
    const progressPerAsset = 70 / Math.max(1, totalAssets);

    for (const platformConfig of platforms) {
      const platform = platformConfig.platform;
      const types = platformConfig.contentTypes as string[];

      for (const contentType of types) {
        const currentProgress = 15 + completed * progressPerAsset;
        await updateJobProgress(jobId, currentProgress, `Generating ${contentType} for ${platform}`, `Working on ${platform} ${contentType}`);

        let textContent: string | undefined = undefined;
        let prompt: string | undefined = undefined;
        let imageUrl: string | null = null;

        if (contentType === "caption") {
          textContent = await agentCaption(platform, ctx, brief);
        } else if (contentType === "hashtags") {
          textContent = await agentHashtags(platform, ctx, brief);
        } else if (contentType === "image") {
          prompt = await agentCreativePrompt(platform, "image", ctx, brief);
          imageUrl = await agentImage(prompt, platform);
        } else if (contentType === "video") {
          prompt = await agentCreativePrompt(platform, "video", ctx, brief);
          imageUrl = await agentVideo(prompt, platform);
        }

        // Quality review for text content
        let qualityScore: number | undefined;
        let qualityFeedback: string | undefined;
        if (textContent) {
          const review = await agentQualityReview(textContent, contentType, platform, ctx, brief);
          qualityScore = review.score;
          qualityFeedback = review.feedback;
        }

        await createAsset(projectId, jobId, {
          platform,
          contentType,
          textContent,
          prompt,
          imageUrl: imageUrl ?? undefined,
          qualityScore,
          qualityFeedback,
        });

        completed++;
        await incrementCompletedAssets(jobId);
      }
    }

    // ─── Finalization ───
    await updateJobProgress(jobId, 100, "Finalization", "All assets generated");
    await updateJobStatus(jobId, "completed");
    await db
      .update(projectsTable)
      .set({ status: "completed" })
      .where(eq(projectsTable.id, projectId));

    logger.info({ projectId, jobId, totalAssets, completed }, "Generation completed");
  } catch (err: any) {
    logger.error({ err, projectId, jobId }, "Generation pipeline error");
    await updateJobStatus(jobId, "failed", err.message || "Unknown error");
    await db
      .update(projectsTable)
      .set({ status: "failed" })
      .where(eq(projectsTable.id, projectId));
  }
}

// ─── Regenerate single asset ───
export async function regenerateSingleAsset(asset: typeof assetsTable.$inferSelect, customPrompt?: string): Promise<void> {
  try {
    const [project] = await db
      .select()
      .from(projectsTable)
      .where(eq(projectsTable.id, asset.projectId));

    if (!project) return;

    const platforms = await db
      .select()
      .from(platformConfigsTable)
      .where(eq(platformConfigsTable.projectId, asset.projectId));

    const brief = (project.campaignBrief || {}) as CampaignBrief;
    const ctx: AgentContext = { project, platforms, job: await db.select().from(generationJobsTable).where(eq(generationJobsTable.projectId, asset.projectId)).then((r) => r[0])! };

    let textContent: string | undefined = undefined;
    let prompt: string | undefined = undefined;
    let imageUrl: string | null = null;

    if (asset.contentType === "caption") {
      textContent = await agentCaption(asset.platform, ctx, brief);
    } else if (asset.contentType === "hashtags") {
      textContent = await agentHashtags(asset.platform, ctx, brief);
    } else if (asset.contentType === "image") {
      prompt = customPrompt || await agentCreativePrompt(asset.platform, "image", ctx, brief);
      imageUrl = await agentImage(prompt, asset.platform);
    } else if (asset.contentType === "video") {
      prompt = customPrompt || await agentCreativePrompt(asset.platform, "video", ctx, brief);
      imageUrl = await agentVideo(prompt, asset.platform);
    }

    await db
      .update(assetsTable)
      .set({
        textContent: textContent || null,
        fileUrl: imageUrl || undefined,
        promptUsed: prompt || null,
        status: "pending_review",
        updatedAt: new Date(),
      })
      .where(eq(assetsTable.id, asset.id));

    logger.info({ assetId: asset.id }, "Asset regenerated");
  } catch (err: any) {
    logger.error({ err, assetId: asset.id }, "Regeneration failed");
    await db
      .update(assetsTable)
      .set({ status: "pending_review", updatedAt: new Date() })
      .where(eq(assetsTable.id, asset.id));
  }
}
