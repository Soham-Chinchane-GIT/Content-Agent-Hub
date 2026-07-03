from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Float, JSON, create_engine
)
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.sql import func

Base = declarative_base()


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    product_name = Column(String(255), nullable=False)
    product_description = Column(Text, nullable=False)
    website_url = Column(Text)
    industry = Column(String(100), nullable=False)
    target_audience = Column(Text, nullable=False)
    country = Column(String(100), nullable=False)
    language = Column(String(50), nullable=False)
    brand_tone = Column(String(100), nullable=False)
    marketing_goal = Column(String(100), nullable=False)
    image_style = Column(String(100))
    video_style = Column(String(100))
    product_image_url = Column(Text)
    logo_url = Column(Text)
    brand_asset_url = Column(Text)
    status = Column(String(50), nullable=False, default="draft")
    campaign_brief = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class PlatformConfig(Base):
    __tablename__ = "platform_configs"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    project_id = Column(Integer, nullable=False)
    platform = Column(String(100), nullable=False)
    content_types = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class GenerationJob(Base):
    __tablename__ = "generation_jobs"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    project_id = Column(Integer, nullable=False)
    status = Column(String(50), nullable=False, default="queued")
    progress = Column(Integer, nullable=False, default=0)
    current_agent = Column(String(255))
    agent_log = Column(JSON, nullable=False, default=list)
    error_message = Column(Text)
    total_assets = Column(Integer, nullable=False, default=0)
    completed_assets = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Asset(Base):
    __tablename__ = "assets"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    project_id = Column(Integer, nullable=False)
    job_id = Column(Integer)
    platform = Column(String(100), nullable=False)
    content_type = Column(String(50), nullable=False)
    status = Column(String(50), nullable=False, default="generating")
    text_content = Column(Text)
    file_url = Column(Text)
    thumbnail_url = Column(Text)
    prompt_used = Column(Text)
    quality_score = Column(Float)
    quality_feedback = Column(Text)
    width_px = Column(Integer)
    height_px = Column(Integer)
    duration_secs = Column(Float)
    rejection_reason = Column(Text)
    asset_metadata = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
