from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.modules.elbow.models import ElbowSearch, ElbowSearchResult


class ElbowSearchRepository:
    def __init__(self, session: Session):
        self.session = session

    def create(self, search: ElbowSearch) -> ElbowSearch:
        self.session.add(search)
        self.session.flush()
        return search

    def get(self, search_id: int) -> ElbowSearch | None:
        stmt = (
            select(ElbowSearch)
            .options(selectinload(ElbowSearch.results))
            .where(ElbowSearch.id == search_id)
        )
        return self.session.scalar(stmt)

    def list(self, *, dataset_id: int | None = None, status: str | None = None,
             page: int = 1, page_size: int = 10) -> tuple[list[ElbowSearch], int]:
        stmt = select(ElbowSearch)
        count_stmt = select(func.count()).select_from(ElbowSearch)
        if dataset_id is not None:
            stmt = stmt.where(ElbowSearch.dataset_id == dataset_id)
            count_stmt = count_stmt.where(ElbowSearch.dataset_id == dataset_id)
        if status:
            stmt = stmt.where(ElbowSearch.status == status.upper())
            count_stmt = count_stmt.where(ElbowSearch.status == status.upper())
        total = self.session.scalar(count_stmt) or 0
        items = list(self.session.scalars(
            stmt.options(selectinload(ElbowSearch.results))
            .order_by(ElbowSearch.created_at.desc(), ElbowSearch.id.desc())
            .offset((page - 1) * page_size).limit(page_size)
        ).all())
        return items, total

    def add_results(self, results: list[ElbowSearchResult]) -> None:
        self.session.add_all(results)
        self.session.flush()
