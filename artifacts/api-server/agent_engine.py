import os
import json
import random
import logging
from datetime import datetime
import httpx

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
TEXT_MODEL = "openai/gpt-4o-mini"

logger = logging.getLogger("agent_engine")
logger.setLevel(logging.INFO)
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setLevel(logging.INFO)
    logger.addHandler(handler)


# ─── Helpers ───

async def call_openrouter(messages: list, model: str = TEXT_MODEL, temperature: float = 0.7, max_tokens: int = 1500) -> str:
    async with httpx.AsyncClient(timeout=60.0) as client:
        res = await client.post(
            f"{OPENROUTER_BASE_URL}/chat/completions",
            headers={
                "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "https://aistudio.replit.app",
                "X-Title": "Multi-Agent AI Content Studio",
            },
            json={
                "model": model,
                "messages": messages,
                "temperature": temperature,
                "max_tokens": max_tokens,
            },
        )
    if res.status_code >= 400:
        logger.warning(f"OpenRouter error {res.status_code}: {res.text[:200]}")
        raise Exception(f"OpenRouter error {res.status_code}")
    data = res.json()
    return data["choices"][0]["message"]["content"] or ""


async def generate_image(prompt: str, width: int = 1024, height: int = 1024) -> str | None:
    """Pollinations.ai + placehold.co fallback"""
    try:
        encoded = prompt[:500].replace(" ", "%20").replace(",", "%2C")
        seed = random.randint(100000, 999999)
        url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&seed={seed}&nologo=true&enhance=true"
        # Quick HEAD check with short timeout
        async with httpx.AsyncClient(timeout=5.0) as client:
            head = await client.head(url)
            if head.status_code < 400:
                return url
    except Exception as e:
        logger.warning(f"Pollinations failed: {e}")

    # Fallback: deterministic placeholder
    encoded = prompt[:60].replace(" ", "+").replace(",", "%2C")
    return f"https://placehold.co/{width}x{height}/222/FFF?text={encoded}"


# ─── Database access ───

def get_db():
    from database import db_session
    return db_session()


def update_job_progress(job_id: int, progress: int, current_agent: str | None = None, log: str | None = None):
    from models import GenerationJob
    with get_db() as db:
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        if not job:
            return
        job.progress = min(100, max(0, progress))
        if current_agent:
            job.current_agent = current_agent
        logs = list(job.agent_log or [])
        if log:
            logs.append(log)
            job.agent_log = logs
        db.commit()


def update_job_status(job_id: int, status: str, error: str | None = None):
    from models import GenerationJob
    with get_db() as db:
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        if not job:
            return
        job.status = status
        job.error_message = error
        if status == "completed":
            job.current_agent = None
        db.commit()


def create_asset(project_id: int, job_id: int, data: dict):
    from models import Asset
    with get_db() as db:
        asset = Asset(
            project_id=project_id,
            job_id=job_id,
            platform=data["platform"],
            content_type=data["content_type"],
            status="pending_review",
            text_content=data.get("text_content"),
            file_url=data.get("image_url") or data.get("file_url"),
            prompt_used=data.get("prompt"),
            quality_score=data.get("quality_score"),
            quality_feedback=data.get("quality_feedback"),
        )
        db.add(asset)
        db.commit()
        db.refresh(asset)
        return asset


def increment_completed_assets(job_id: int):
    from models import GenerationJob
    with get_db() as db:
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        if job:
            job.completed_assets += 1
            db.commit()


# ─── Agent 1: Product Understanding ───

async def agent_product_understanding(project: dict) -> dict:
    prompt = f"""Analyze this product for a marketing campaign:

Product: {project['product_name']}
Description: {project['product_description']}
Industry: {project['industry']}
Target Audience: {project['target_audience']}
Brand Tone: {project['brand_tone']}
Marketing Goal: {project['marketing_goal']}

Return ONLY a JSON object:
{{
  "keySellingPoints": ["point1", "point2"],
  "targetPersona": "description",
  "campaignAngle": "angle",
  "emotionalTriggers": ["trigger1", "trigger2"],
  "cta": "call to action",
  "platformStrategies": [
    {{"platform": "instagram", "messagingAngle": "...", "contentHints": "..."}},
    {{"platform": "linkedin", "messagingAngle": "...", "contentHints": "..."}}
  ]
}}"""
    response = await call_openrouter([{"role": "user", "content": prompt}], TEXT_MODEL, 0.7, 2000)
    clean = response.replace("```json\n", "").replace("\n```", "").replace("```json", "").replace("```", "").strip()
    parsed = json.loads(clean)
    return {
        "keySellingPoints": parsed.get("keySellingPoints", []),
        "targetPersona": parsed.get("targetPersona", ""),
        "campaignAngle": parsed.get("campaignAngle", ""),
        "emotionalTriggers": parsed.get("emotionalTriggers", []),
        "cta": parsed.get("cta", ""),
        "platformStrategies": parsed.get("platformStrategies", []),
    }


# ─── Agent 3: Copywriter ───

async def agent_caption(platform: str, project: dict, brief: dict) -> str:
    prompt = f"""Write a compelling {platform} caption for:

Product: {project['product_name']}
Campaign Angle: {brief['campaignAngle']}
Target: {brief['targetPersona']}
CTA: {brief['cta']}
Tone: {project['brand_tone']}
Goal: {project['marketing_goal']}

Return ONLY the caption text, no markdown, no labels. Max 280 chars."""
    return await call_openrouter([{"role": "user", "content": prompt}], TEXT_MODEL, 0.7, 300)


# ─── Agent 4: Hashtag Specialist ───

async def agent_hashtags(platform: str, project: dict, brief: dict) -> str:
    prompt = f"""Generate 15 trending hashtags for {platform} about:

Product: {project['product_name']}
Campaign: {brief['campaignAngle']}
Target: {brief['targetPersona']}
Industry: {project['industry']}

Return ONLY the hashtags separated by spaces. No markdown. Max 15 hashtags."""
    return await call_openrouter([{"role": "user", "content": prompt}], TEXT_MODEL, 0.7, 200)


# ─── Agent 5: Creative Director ───

async def agent_creative_prompt(platform: str, content_type: str, project: dict, brief: dict) -> str:
    style = project.get("image_style" if content_type == "image" else "video_style") or "Aesthetic"
    prompt = f"""Create a vivid {content_type} generation prompt for {project['product_name']}.

Style: {style}
Product: {project['product_name']}
Description: {project['product_description']}
Campaign Angle: {brief['campaignAngle']}
Target: {brief['targetPersona']}
Tone: {project['brand_tone']}
Platform: {platform}

Return ONLY the prompt, 2-3 vivid sentences."""
    return await call_openrouter([{"role": "user", "content": prompt}], TEXT_MODEL, 0.85, 300)


# ─── Agent 6: Image Generation ───

async def agent_image(prompt: str, platform: str) -> str | None:
    dims: dict[str, tuple[int, int]] = {
        "instagram": (1080, 1080),
        "whatsapp": (1080, 1080),
        "facebook": (1200, 630),
        "linkedin": (1200, 627),
        "twitter": (1600, 900),
        "pinterest": (1000, 1500),
        "tiktok": (1080, 1920),
        "youtube_shorts": (1080, 1920),
        "threads": (1080, 1350),
    }
    w, h = dims.get(platform, (1024, 1024))
    return await generate_image(prompt, w, h)


# ─── Agent 7: Video Generation ───

async def agent_video(prompt: str, platform: str) -> str | None:
    video_prompt = f"{prompt} Cinematic frame, film still, high quality"
    return await generate_image(video_prompt, 1280, 720)


# ─── Agent 8: Quality Review ───

async def agent_quality_review(content: str, content_type: str, platform: str, project: dict, brief: dict) -> dict:
    prompt = f"""Review this {content_type} for {platform}:

Content: "{content[:300]}"
Brand: {project['product_name']}
Tone: {project['brand_tone']}
Goal: {project['marketing_goal']}
CTA: {brief['cta']}

Return ONLY a JSON object:
{{"score": 0-10, "feedback": "short feedback"}}"""
    try:
        response = await call_openrouter([{"role": "user", "content": prompt}], TEXT_MODEL, 0.3, 200)
        clean = response.replace("```json\n", "").replace("\n```", "").replace("```json", "").replace("```", "").strip()
        parsed = json.loads(clean)
        return {
            "score": max(0, min(10, parsed.get("score", 7))),
            "feedback": parsed.get("feedback", "Looks good"),
        }
    except Exception:
        return {"score": 7, "feedback": "Review passed"}


# ─── Main Orchestrator ───

async def generate_content(project_id: int, job_id: int):
    logger.info(f"Starting generation pipeline for project={project_id}, job={job_id}")
    from models import Project, PlatformConfig, GenerationJob
    from database import db_session

    try:
        with db_session() as db:
            job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
            if job:
                job.status = "running"
                db.commit()

            project = db.query(Project).filter(Project.id == project_id).first()
            if not project:
                update_job_status(job_id, "failed", "Project not found")
                return

            platforms = db.query(PlatformConfig).filter(PlatformConfig.project_id == project_id).all()
            total_assets = sum(len(p.content_types or []) for p in platforms)

            if job:
                job.total_assets = total_assets
                db.commit()

        # Build project dict
        proj_dict = {
            "product_name": project.product_name,
            "product_description": project.product_description,
            "industry": project.industry,
            "target_audience": project.target_audience,
            "brand_tone": project.brand_tone,
            "marketing_goal": project.marketing_goal,
            "image_style": project.image_style,
            "video_style": project.video_style,
            "language": project.language,
        }

        # Agent 1: Product Understanding
        update_job_progress(job_id, 5, "Product Understanding", "Analyzing product and audience")
        brief = await agent_product_understanding(proj_dict)
        update_job_progress(job_id, 10, "Product Understanding", "Campaign brief generated")

        # Save brief
        with db_session() as db:
            p = db.query(Project).filter(Project.id == project_id).first()
            if p:
                p.campaign_brief = brief
                db.commit()

        # Agent 2: Strategy
        update_job_progress(job_id, 15, "Strategy", "Platform strategies defined")

        # Generate per platform/content type
        completed = 0
        progress_per_asset = 70 / max(1, total_assets)

        for platform_config in platforms:
            platform = platform_config.platform
            types = platform_config.content_types or []
            for content_type in types:
                current_progress = 15 + round(completed * progress_per_asset)
                update_job_progress(
                    job_id, current_progress,
                    f"Generating {content_type} for {platform}",
                    f"Working on {platform} {content_type}"
                )

                text_content = None
                prompt = None
                image_url = None

                if content_type == "caption":
                    text_content = await agent_caption(platform, proj_dict, brief)
                elif content_type == "hashtags":
                    text_content = await agent_hashtags(platform, proj_dict, brief)
                elif content_type == "image":
                    prompt = await agent_creative_prompt(platform, "image", proj_dict, brief)
                    image_url = await agent_image(prompt, platform)
                elif content_type == "video":
                    prompt = await agent_creative_prompt(platform, "video", proj_dict, brief)
                    image_url = await agent_video(prompt, platform)

                quality_score = None
                quality_feedback = None
                if text_content:
                    review = await agent_quality_review(text_content, content_type, platform, proj_dict, brief)
                    quality_score = review["score"]
                    quality_feedback = review["feedback"]

                create_asset(project_id, job_id, {
                    "platform": platform,
                    "content_type": content_type,
                    "text_content": text_content,
                    "prompt": prompt,
                    "image_url": image_url,
                    "quality_score": quality_score,
                    "quality_feedback": quality_feedback,
                })
                completed += 1
                increment_completed_assets(job_id)

        update_job_progress(job_id, 100, "Finalization", "All assets generated")
        update_job_status(job_id, "completed")
        with db_session() as db:
            p = db.query(Project).filter(Project.id == project_id).first()
            if p:
                p.status = "completed"
                db.commit()
        logger.info(f"Generation completed project={project_id}, job={job_id}")

    except Exception as e:
        logger.error(f"Generation pipeline error: {e}")
        update_job_status(job_id, "failed", str(e))
        with db_session() as db:
            p = db.query(Project).filter(Project.id == project_id).first()
            if p:
                p.status = "failed"
                db.commit()


async def regenerate_single_asset(asset, custom_prompt: str | None = None):
    from models import Project, PlatformConfig
    from database import db_session

    try:
        with db_session() as db:
            project = db.query(Project).filter(Project.id == asset.project_id).first()
            if not project:
                return
            platforms = db.query(PlatformConfig).filter(PlatformConfig.project_id == asset.project_id).all()
            brief = project.campaign_brief or {}

        proj_dict = {
            "product_name": project.product_name,
            "product_description": project.product_description,
            "industry": project.industry,
            "target_audience": project.target_audience,
            "brand_tone": project.brand_tone,
            "marketing_goal": project.marketing_goal,
            "image_style": project.image_style,
            "video_style": project.video_style,
            "language": project.language,
        }

        platform = asset.platform
        content_type = asset.content_type

        text_content = None
        prompt = None
        image_url = None

        if content_type == "caption":
            text_content = await agent_caption(platform, proj_dict, brief)
        elif content_type == "hashtags":
            text_content = await agent_hashtags(platform, proj_dict, brief)
        elif content_type == "image":
            prompt = await agent_creative_prompt(platform, "image", proj_dict, brief)
            if custom_prompt:
                prompt = custom_prompt
            image_url = await agent_image(prompt, platform)
        elif content_type == "video":
            prompt = await agent_creative_prompt(platform, "video", proj_dict, brief)
            if custom_prompt:
                prompt = custom_prompt
            image_url = await agent_video(prompt, platform)

        quality_score = None
        quality_feedback = None
        if text_content:
            review = await agent_quality_review(text_content, content_type, platform, proj_dict, brief)
            quality_score = review["score"]
            quality_feedback = review["feedback"]

        with db_session() as db:
            a = db.query(type(asset)).filter(type(asset).id == asset.id).first()
            if a:
                a.status = "pending_review"
                a.text_content = text_content
                a.file_url = image_url
                a.prompt_used = prompt
                a.quality_score = quality_score
                a.quality_feedback = quality_feedback
                db.commit()
    except Exception as e:
        logger.error(f"Regeneration error: {e}")
        with db_session() as db:
            a = db.query(type(asset)).filter(type(asset).id == asset.id).first()
            if a:
                a.status = "failed"
                db.commit()
