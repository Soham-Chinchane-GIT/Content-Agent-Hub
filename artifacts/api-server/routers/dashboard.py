from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from models import Project, Asset
from schemas import DashboardSummary

router = APIRouter()


@router.get("/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    all_projects = db.query(Project).all()
    all_assets = db.query(Asset).all()
    recent_projects = (
        db.query(Project)
        .order_by(Project.created_at.desc())
        .limit(5)
        .all()
    )

    by_platform: dict[str, dict] = {}
    for a in all_assets:
        p = by_platform.setdefault(a.platform, {"platform": a.platform, "count": 0, "approved": 0})
        p["count"] += 1
        if a.status == "approved":
            p["approved"] += 1

    return DashboardSummary(
        totalProjects=len(all_projects),
        activeProjects=len([p for p in all_projects if p.status in ("generating", "completed")]),
        totalAssets=len(all_assets),
        approvedAssets=len([a for a in all_assets if a.status == "approved"]),
        pendingAssets=len([a for a in all_assets if a.status == "pending_review"]),
        rejectedAssets=len([a for a in all_assets if a.status == "rejected"]),
        recentProjects=recent_projects,
        assetsByPlatform=list(by_platform.values()),
    )
