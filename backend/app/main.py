from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.exceptions import AppException

# ============================================================
# DATASET MODULE - STAGE 1
# ============================================================

from app.modules.datasets.router import router as dataset_router
from app.modules.datasets import models as dataset_models

# ============================================================
# PREPROCESSING MODULE - STAGE 2
# ============================================================

from app.modules.preprocessing import models as preprocessing_models
from app.modules.preprocessing.router import router as preprocessing_router

# ============================================================
# ALGORITHM DOCUMENTATION MODULE - UC33-UC36
# ============================================================

from app.modules.algorithm_documentation.router import router as algorithm_documentation_router

# ============================================================
# EXPERIMENT MODULE - STAGE 4
# ============================================================

from app.modules.experiments.router import router as experiment_router
from app.modules.experiments import models as experiment_models

# ============================================================
# ELBOW MODULE - STAGE 5
# ============================================================

from app.modules.elbow.router import router as elbow_router
from app.modules.elbow import models as elbow_models

# ============================================================
# EVALUATION MODULE - STAGE 6
# ============================================================

from app.modules.evaluation.router import router as evaluation_router

# ============================================================
# VISUALIZATION MODULE - STAGE 6
# ============================================================

from app.modules.visualization.router import router as visualization_router

# ============================================================
# ALGORITHM COMPARISON MODULE - STAGE 7
# ============================================================

from app.modules.comparison.router import router as comparison_router
from app.modules.comparison import models as comparison_models

# ============================================================
# SENSITIVITY ANALYSIS MODULE - STAGE 8
# ============================================================

from app.modules.sensitivity.router import router as sensitivity_router
from app.modules.sensitivity import models as sensitivity_models

# ============================================================
# CLUSTER ANALYSIS MODULE - STAGE 9
# ============================================================

from app.modules.cluster_analysis.router import router as cluster_analysis_router
from app.modules.cluster_analysis import models as cluster_analysis_models

# ============================================================
# ARTIFACT MANAGEMENT MODULE - STAGE 10
# ============================================================

from app.modules.artifacts.router import router as artifact_router
from app.modules.artifacts import models as artifact_models

# ============================================================
# DATA PRIVACY MODULE - STAGE 10
# ============================================================

from app.modules.privacy.router import router as privacy_router
from app.modules.privacy import models as privacy_models

from fastapi.middleware.cors import CORSMiddleware


# ============================================================
# FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="IP-DCA API",
    description="API for the IP-DCA data mining system.",
    version="1.0.0",
)

# ============================================================
# CORS CONFIGURATION
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# ============================================================
# ROUTERS
# ============================================================

API_PREFIX = "/api/ip-dca"

# Stage 1 - Dataset Management
app.include_router(
    dataset_router,
    prefix=API_PREFIX,
)

# Stage 2 - Preprocessing
app.include_router(preprocessing_router, prefix=API_PREFIX)

# UC33-UC36 - Algorithm Documentation
app.include_router(algorithm_documentation_router, prefix=API_PREFIX)

# Stage 4 - Experiment Management
app.include_router(
    experiment_router,
    prefix=API_PREFIX,
)

# Stage 5 - Elbow Search
app.include_router(
    elbow_router,
    prefix=API_PREFIX,
)

# Stage 6 - Evaluation
app.include_router(
    evaluation_router,
    prefix=API_PREFIX,
)

# Stage 6 - Visualization
app.include_router(
    visualization_router,
    prefix=API_PREFIX,
)

# Stage 7 - Algorithm Comparison
app.include_router(
    comparison_router,
    prefix=API_PREFIX,
)

# Stage 8 - Sensitivity Analysis
app.include_router(
    sensitivity_router,
    prefix=API_PREFIX,
)

# Stage 9 - Cluster Analysis
app.include_router(
    cluster_analysis_router,
    prefix=API_PREFIX,
)

# Stage 10 - Artifact Management
app.include_router(
    artifact_router,
    prefix=API_PREFIX,
)

# Stage 10 - Data Privacy
app.include_router(
    privacy_router,
    prefix=API_PREFIX,
)


# ============================================================
# EXCEPTION HANDLERS
# ============================================================

@app.exception_handler(AppException)
async def app_exception_handler(
    request: Request,
    exc: AppException,
):
    details = exc.details

    if details is not None and not isinstance(details, list):
        details = [details]

    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "message": exc.message,
            "error": {
                "code": exc.error_code,
                "details": details,
            },
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
):
    details = [
        {
            "field": ".".join(str(part) for part in error["loc"]),
            "message": error["msg"],
        }
        for error in exc.errors()
    ]

    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "message": "Validation failed",
            "error": {
                "code": "INVALID_REQUEST",
                "details": details,
            },
        },
    )


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "success": True,
        "message": "IP-DCA API is running.",
        "data": {
            "status": "healthy"
        },
    }
