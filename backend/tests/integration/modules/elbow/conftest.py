from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base
from app.main import app
from app.modules.datasets.models import Dataset
from app.modules.elbow.router import router as elbow_router
from app.shared.dependencies.common import get_database
from app.modules.elbow.service import ElbowSearchService


@compiles(BigInteger, "sqlite")
def _compile_bigint_sqlite(type_, compiler, **kwargs):
    return "INTEGER"


if not any(getattr(route, "path", "").startswith("/api/ip-dca/elbow-searches") for route in app.routes):
    app.include_router(elbow_router, prefix="/api/ip-dca")


@pytest.fixture
def elbow_client(tmp_path, monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)
    session = TestingSession()

    data_path = tmp_path / "numeric.csv"
    data_path.write_text(
        "x,y\n0,0\n0.1,0\n0,0.1\n10,10\n10.1,10\n10,10.1\n20,20\n20.1,20\n20,20.1\n30,30\n30.1,30\n30,30.1\n",
        encoding="utf-8",
    )
    session.add(Dataset(
        id=1,
        name="elbow-fixture",
        original_file_name="numeric.csv",
        file_path=str(data_path),
        file_format="csv",
        file_size=data_path.stat().st_size,
        delimiter=",",
        encoding="utf-8",
        has_header=True,
        has_target=False,
        status=Dataset.STATUS_READY,
        row_count=12,
        column_count=2,
    ))
    session.commit()

    def override_database():
        yield session

    app.dependency_overrides[get_database] = override_database
    monkeypatch.setattr("app.modules.elbow.service.SessionLocal", TestingSession)
    monkeypatch.setattr(ElbowSearchService, "_render_chart", staticmethod(lambda search, rows: str(tmp_path / "elbow.png")))

    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()
