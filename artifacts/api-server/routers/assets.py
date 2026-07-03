from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Asset, Project
from schemas import AssetUpdate, RegenerateInput, RejectInput
from agent_engine import regenerate_single_asset
import asyncio

router = APIRouter()


@router.get("/assets/{assetId}")
def get_asset(assetId: int, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset


@router.patch("/assets/{assetId}")
def update_asset(assetId: int, data: AssetUpdate, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(asset, field, val)
    db.commit()
    db.refresh(asset)
    return asset


@router.delete("/assets/{assetId}", status_code=204)
def delete_asset(assetId: int, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    db.delete(asset)
    db.commit()
    return


@router.post("/assets/{assetId}/regenerate")
def regenerate_asset(assetId: int, data: RegenerateInput, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    asset.status = "generating"
    db.commit()

    asyncio.create_task(run_regenerate(asset.id, data.customPrompt))
    return asset


async def run_regenerate(asset_id: int, custom_prompt: str | None):
    from database import db_session
    with db_session() as db:
        asset = db.query(Asset).filter(Asset.id == asset_id).first()
        if asset:
            await regenerate_single_asset(asset, custom_prompt)


@router.post("/assets/{assetId}/approve")
def approve_asset(assetId: int, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    asset.status = "approved"
    db.commit()
    db.refresh(asset)
    return asset


@router.post("/assets/{assetId}/reject")
def reject_asset(assetId: int, data: RejectInput, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    asset.status = "rejected"
    asset.rejection_reason = data.reason or "Rejected"
    db.commit()
    db.refresh(asset)
    return asset


@router.get("/assets/{assetId}/download")
def download_asset(assetId: int, db: Session = Depends(get_db)):
    asset = db.query(Asset).filter(Asset.id == assetId).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    if asset.text_content:
        from fastapi.responses import PlainTextResponse
        return PlainTextResponse(
            asset.text_content,
            headers={
                "Content-Disposition": f'attachment; filename="{asset.platform}_{asset.content_type}_{asset.id}.txt"'
            },
        )

    if asset.file_url:
        from fastapi.responses import RedirectResponse
        return RedirectResponse(url=asset.file_url)

    raise HTTPException(status_code=404, detail="Asset has no downloadable content")


@router.get("/projects/{id}/download")
def download_project(id: int, db: Session = Depends(get_db)):
    assets = db.query(Asset).filter(Asset.project_id == id).all()
    if not assets:
        raise HTTPException(status_code=404, detail="No assets found")

    import io, zipfile
    from fastapi.responses import StreamingResponse

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for a in assets:
            name = f"{a.platform}/{a.content_type}_{a.id}.txt"
            zf.writestr(name, a.text_content or "")
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="project_{id}.zip"'},
    )
