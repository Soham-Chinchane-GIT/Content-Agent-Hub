from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from database import get_db
from models import Project, PlatformConfig, GenerationJob, Asset
from schemas import (
    ProjectInput, ProjectUpdate, ProjectOut, PlatformConfigSet, PlatformConfigOut,
    GenerationRequest, GenerationJobOut, AssetOut, ProjectSummary,
    CampaignBriefOut, BulkActionResult,
)
from agent_engine import generate_content, regenerate_single_asset
from datetime import datetime

router = APIRouter()


@router.get("/projects")
def list_projects(db: Session = Depends(get_db)):
    rows = db.query(Project).order_by(Project.created_at.desc()).all()
    return rows


@router.post("/projects", status_code=201)
def create_project(data: ProjectInput, db: Session = Depends(get_db)):
    project = Project(
        name=data.name,
        product_name=data.productName,
        product_description=data.productDescription,
        website_url=data.websiteUrl,
        industry=data.industry,
        target_audience=data.targetAudience,
        country=data.country,
        language=data.language,
        brand_tone=data.brandTone,
        marketing_goal=data.marketingGoal,
        image_style=data.imageStyle,
        video_style=data.videoStyle,
        product_image_url=data.productImageUrl,
        logo_url=data.logoUrl,
        brand_asset_url=data.brandAssetUrl,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("/projects/{id}")
def get_project(id: int, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/projects/{id}")
def update_project(id: int, data: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(project, field, val)
    db.commit()
    db.refresh(project)
    return project


@router.delete("/projects/{id}", status_code=204)
def delete_project(id: int, db: Session = Depends(get_db)):
    db.query(Asset).filter(Asset.project_id == id).delete()
    db.query(PlatformConfig).filter(PlatformConfig.project_id == id).delete()
    db.query(GenerationJob).filter(GenerationJob.project_id == id).delete()
    project = db.query(Project).filter(Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()
    return


@router.get("/projects/{id}/platforms")
def get_project_platforms(id: int, db: Session = Depends(get_db)):
    rows = db.query(PlatformConfig).filter(PlatformConfig.project_id == id).all()
    return [
        {
            "id": r.id,
            "projectId": r.project_id,
            "platform": r.platform,
            "contentTypes": r.content_types or [],
            "createdAt": r.created_at,
        }
        for r in rows
    ]


@router.put("/projects/{id}/platforms")
def set_project_platforms(id: int, data: PlatformConfigSet, db: Session = Depends(get_db)):
    db.query(PlatformConfig).filter(PlatformConfig.project_id == id).delete()
    inserted = []
    for p in data.platforms:
        cfg = PlatformConfig(
            project_id=id,
            platform=p.get("platform"),
            content_types=p.get("contentTypes", []),
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
        inserted.append(cfg)
    return [
        {
            "id": r.id,
            "projectId": r.project_id,
            "platform": r.platform,
            "contentTypes": r.content_types or [],
            "createdAt": r.created_at,
        }
        for r in inserted
    ]


@router.post("/projects/{id}/generate")
def start_generation(id: int, data: GenerationRequest, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    existing = (
        db.query(GenerationJob)
        .filter(GenerationJob.project_id == id)
        .order_by(GenerationJob.created_at.desc())
        .first()
    )
    if existing and existing.status in ("running", "queued"):
        raise HTTPException(status_code=409, detail="Generation already in progress")

    job = GenerationJob(
        project_id=id,
        status="queued",
        progress=0,
        total_assets=0,
        completed_assets=0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    project.status = "generating"
    db.commit()

    # Run generation in background task
    import asyncio
    asyncio.create_task(run_generation(id, job.id))

    return job


async def run_generation(project_id: int, job_id: int):
    try:
        await generate_content(project_id, job_id)
    except Exception as e:
        from agent_engine import logger
        logger.error(f"Generation failed: {e}")


@router.get("/projects/{id}/jobs")
def list_project_jobs(id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(GenerationJob)
        .filter(GenerationJob.project_id == id)
        .order_by(GenerationJob.created_at.desc())
        .all()
    )
    return rows


@router.get("/jobs/{jobId}")
def get_job(jobId: int, db: Session = Depends(get_db)):
    job = db.query(GenerationJob).filter(GenerationJob.id == jobId).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.get("/projects/{id}/assets")
def list_project_assets(id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(Asset)
        .filter(Asset.project_id == id)
        .order_by(Asset.created_at.desc())
        .all()
    )
    return rows


@router.get("/projects/{id}/summary")
def get_project_summary(id: int, db: Session = Depends(get_db)):
    project_assets = db.query(Asset).filter(Asset.project_id == id).all()
    last_job = (
        db.query(GenerationJob)
        .filter(GenerationJob.project_id == id)
        .order_by(GenerationJob.created_at.desc())
        .first()
    )

    by_platform: dict[str, dict] = {}
    for a in project_assets:
        p = by_platform.setdefault(a.platform, {"platform": a.platform, "count": 0, "approved": 0})
        p["count"] += 1
        if a.status == "approved":
            p["approved"] += 1

    by_content_type: dict[str, dict] = {}
    for a in project_assets:
        ct = by_content_type.setdefault(a.content_type, {"contentType": a.content_type, "count": 0})
        ct["count"] += 1

    return {
        "projectId": id,
        "totalAssets": len(project_assets),
        "approvedAssets": len([a for a in project_assets if a.status == "approved"]),
        "pendingAssets": len([a for a in project_assets if a.status == "pending_review"]),
        "rejectedAssets": len([a for a in project_assets if a.status == "rejected"]),
        "assetsByPlatform": list(by_platform.values()),
        "assetsByContentType": list(by_content_type.values()),
        "lastJobStatus": last_job.status if last_job else None,
    }


@router.get("/projects/{id}/campaign-brief")
def get_campaign_brief(id: int, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == id).first()
    if not project or not project.campaign_brief:
        raise HTTPException(status_code=404, detail="Campaign brief not found")
    brief = project.campaign_brief
    return {
        "projectId": id,
        "keySellingPoints": brief.get("keySellingPoints", []),
        "targetPersona": brief.get("targetPersona", ""),
        "campaignAngle": brief.get("campaignAngle", ""),
        "emotionalTriggers": brief.get("emotionalTriggers", []),
        "cta": brief.get("cta", ""),
        "platformStrategies": brief.get("platformStrategies", []),
        "generatedAt": project.updated_at.isoformat() if project.updated_at else "",
    }


@router.post("/projects/{id}/assets/approve-all")
def approve_all_assets(id: int, db: Session = Depends(get_db)):
    assets = db.query(Asset).filter(Asset.project_id == id).all()
    for a in assets:
        a.status = "approved"
    db.commit()
    return {"count": len(assets)}
