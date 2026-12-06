from __future__ import annotations

from datetime import datetime
from sqlalchemy import (
    BigInteger, DateTime, Float, ForeignKey, Integer, JSON, String,
    Text, UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

PK = BigInteger().with_variant(Integer, "sqlite")


class ClusterProfile(Base):
    __tablename__ = "cluster_profiles"
    __table_args__ = (
        UniqueConstraint("experiment_id", "cluster_label", name="uq_cluster_profile_experiment_label"),
    )

    id: Mapped[int] = mapped_column(PK, primary_key=True, autoincrement=True)
    experiment_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("experiments.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    cluster_label: Mapped[int] = mapped_column(Integer, nullable=False)
    sample_count: Mapped[int] = mapped_column(BigInteger, nullable=False)
    percentage: Mapped[float] = mapped_column(Float, nullable=False)
    profile_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(),
    )

    features: Mapped[list["ClusterProfileFeature"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan",
        order_by="ClusterProfileFeature.feature_name",
    )


class ClusterProfileFeature(Base):
    __tablename__ = "cluster_profile_features"
    __table_args__ = (
        UniqueConstraint("cluster_profile_id", "feature_name", name="uq_cluster_profile_feature"),
    )

    id: Mapped[int] = mapped_column(PK, primary_key=True, autoincrement=True)
    cluster_profile_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("cluster_profiles.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    feature_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mean_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    median_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    min_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    std_deviation: Mapped[float | None] = mapped_column(Float, nullable=True)
    statistics: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    profile: Mapped[ClusterProfile] = relationship(back_populates="features")
