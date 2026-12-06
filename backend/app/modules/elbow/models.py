from __future__ import annotations

from datetime import datetime

from sqlalchemy import (
    BigInteger, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

PK_TYPE = BigInteger().with_variant(Integer, "sqlite")


class ElbowSearch(Base):
    __tablename__ = "elbow_searches"

    STATUS_PENDING = "PENDING"
    STATUS_RUNNING = "RUNNING"
    STATUS_COMPLETED = "COMPLETED"
    STATUS_FAILED = "FAILED"
    STATUS_CANCELLED = "CANCELLED"

    id: Mapped[int] = mapped_column(PK_TYPE, primary_key=True, autoincrement=True)
    dataset_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("datasets.id"), nullable=False, index=True)
    preprocessing_run_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("preprocessing_runs.id"), nullable=True
    )
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    min_k: Mapped[int] = mapped_column(Integer, nullable=False)
    max_k: Mapped[int] = mapped_column(Integer, nullable=False)
    step: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    n_init: Mapped[int] = mapped_column(Integer, nullable=False)
    max_iter: Mapped[int] = mapped_column(Integer, nullable=False, default=1000)
    sample_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    random_state: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    vns_init: Mapped[bool] = mapped_column(nullable=False, default=True)
    objective_type: Mapped[str] = mapped_column(String(50), nullable=False, default="SOFT_MSSC")
    estimated_k: Mapped[int | None] = mapped_column(Integer, nullable=True)
    selected_k: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default=STATUS_PENDING, index=True)
    progress_percentage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    error_message: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    chart_path: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    results: Mapped[list["ElbowSearchResult"]] = relationship(
        back_populates="search", cascade="all, delete-orphan", order_by="ElbowSearchResult.k"
    )


class ElbowSearchResult(Base):
    __tablename__ = "elbow_search_results"
    __table_args__ = (
        UniqueConstraint("elbow_search_id", "k", name="uq_elbow_search_result_search_k"),
    )

    id: Mapped[int] = mapped_column(PK_TYPE, primary_key=True, autoincrement=True)
    elbow_search_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("elbow_searches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    k: Mapped[int] = mapped_column(Integer, nullable=False)
    mssc: Mapped[float | None] = mapped_column(Float, nullable=True)
    soft_mssc: Mapped[float | None] = mapped_column(Float, nullable=True)
    hard_mssc: Mapped[float | None] = mapped_column(Float, nullable=True)
    penalty: Mapped[float | None] = mapped_column(Float, nullable=True)
    normalized_penalty: Mapped[float | None] = mapped_column(Float, nullable=True)
    penalized_objective: Mapped[float | None] = mapped_column(Float, nullable=True)
    clusters_found: Mapped[int | None] = mapped_column(Integer, nullable=True)
    iterations: Mapped[int | None] = mapped_column(Integer, nullable=True)
    runtime_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)

    search: Mapped[ElbowSearch] = relationship(back_populates="results")
