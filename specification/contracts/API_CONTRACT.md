# API SERVICE CONTRACT
**Bank Customer Clustering System using IP-DCA**

| Attribute | Value |
| :--- | :--- |
| **System Name** | Bank Customer Clustering using IP-DCA |
| **API Prefix** | `/api/ip-dca` |
| **API Style** | RESTful API |
| **API Version** | Initial Design |
| **Database** | MySQL 8.0 |
| **Data Format** | JSON |
| **File Format** | CSV |
| **File Storage** | Local Storage on drive `D:` |
| **Authentication** | Not required |
| **Scope** | UC01–UC61 |

---

## 1. Introduction

### 1.1. Document Purpose
This document describes the API Service Contract for the bank customer clustering system using the IP-DCA algorithm.

The API Contract defines the communication rules between the Frontend and Backend, including:
- List of API Endpoints.
- HTTP Methods.
- Request Parameters.
- Request Bodies.
- Response Bodies.
- Data validation rules.
- Business processing rules.
- Execution states.
- Mapping among APIs, Use Cases, and the Database Schema.

This document is constructed based on three components:
1. **Use Case Specification:** UC01–UC61.
2. **Database Schema:** Database design consisting of 21 tables.
3. **Service Contract and Core (`app/algorithms/`):** Processing modules for Dataset & Preprocessing (`benchmark_data.py`), PCA Feature Ranking (`feature_selection.py`), Clustering Models (`model/dca.py`, `model/kmeans.py`, `model/fcm.py`), Elbow Search (`elbow_dca.py`), Evaluation (`evaluate_dca.py`), and Multi-Algorithm Comparison (`compare.py`).

### 1.2. System Scope
The system provides 12 functional groups:

| No. | Functional Group | Use Cases |
| :---: | :--- | :--- |
| 1 | Dataset Management | UC01–UC06 |
| 2 | Preprocessing and Feature Selection | UC37–UC43 |
| 3 | Algorithm Documentation | UC33–UC36 |
| 4 | IP-DCA Configuration and Execution | UC07–UC12 |
| 5 | Elbow Search | UC13–UC16 |
| 6 | Algorithm Comparison | UC44–UC47 |
| 7 | Sensitivity and Initialization Analysis | UC49–UC53 |
| 8 | Clustering Result Evaluation | UC17–UC21, UC48 |
| 9 | Result Visualization | UC22–UC26 |
| 10 | Cluster Profile Analysis | UC54–UC58 |
| 11 | Experiment Management and Export | UC27–UC32 |
| 12 | Data Privacy and Protection | UC59–UC61 |

### 1.3. Design Principles

| Principle | Description |
| :--- | :--- |
| **RESTful** | Uses HTTP Methods corresponding to resource operations |
| **Consistency** | Resources are linked via IDs |
| **Separation of Concerns** | Separates Dataset, Preprocessing, Experiment, and Result |
| **Asynchronous Execution** | Long-running computational tasks are executed asynchronously |
| **Traceability** | Results must trace back to the Dataset and configuration used |
| **Reproducibility** | Persists parameters and initialization details to support experiment reproducibility |
| **Local Storage** | Files are managed by the Backend on drive `D:`; physical paths are never exposed to the Frontend |
| **No Authentication** | No login, user management, or role-based access control APIs are built |

### 1.4. API Prefix Convention
All APIs use the prefix:
```text
/api/ip-dca
```

Examples:
```http
GET    /api/ip-dca/datasets
POST   /api/ip-dca/experiments
GET    /api/ip-dca/experiments/{experiment_id}
POST   /api/ip-dca/elbow-searches
```
`/api/v1` is not used in this design.

---

## 2. General Conventions

### 2.1. HTTP Methods

| Method | Meaning | Usage |
| :--- | :--- | :--- |
| `GET` | Query resources | Retrieve lists, details, results |
| `POST` | Create resources or execute business operations | Upload, create Experiment, run algorithms |
| `PUT` | Replace an entire configuration | Update configurations |
| `PATCH` | Partially update a resource | Update descriptions, configuration statuses |
| `DELETE` | Delete a resource | Delete Dataset, Experiment, configurations |

### 2.2. HTTP Status Codes

| Status Code | Meaning |
| :--- | :--- |
| `200 OK` | Request processed successfully |
| `201 Created` | Resource created successfully |
| `202 Accepted` | Task accepted for execution |
| `204 No Content` | Deleted successfully, no content returned |
| `400 Bad Request` | Invalid request |
| `404 Not Found` | Resource not found |
| `409 Conflict` | State or resource conflict |
| `413 Payload Too Large` | File exceeds allowed size limit |
| `415 Unsupported Media Type` | Unsupported file format |
| `422 Unprocessable Entity` | Data fails business validation rules |
| `500 Internal Server Error` | Backend processing error |

### 2.3. Naming Conventions
- URLs use lowercase plural nouns.
- JSON keys use `snake_case`.
- IDs are represented as strings in the API.
- Timestamps follow ISO 8601 format.
- Non-computable values are represented as `null`.
- Do not use `0` as a substitute for undefined values.
- Optional fields may be omitted or set to `null` depending on each API specification.

Example:
```json
{
  "experiment_id": "exp_001",
  "created_at": "2026-11-30T10:30:00+07:00"
}
```

### 2.4. Success Response Structure
Standard success response structure:
```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {}
}
```

Paginated list response:
```json
{
  "success": true,
  "message": "Datasets retrieved successfully",
  "data": [],
  "pagination": {
    "page": 1,
    "page_size": 10,
    "total_items": 25,
    "total_pages": 3
  }
}
```

Resource creation response:
```json
{
  "success": true,
  "message": "Resource created successfully",
  "data": {
    "id": "resource_001"
  }
}
```

### 2.5. Error Response Structure
```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "INVALID_DATASET",
    "details": [
      {
        "field": "dataset_id",
        "message": "Dataset does not exist"
      }
    ]
  }
}
```
Business errors must provide a stable `error.code` so the Frontend can handle them reliably.

### 2.6. Pagination
APIs returning lists may support:

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | Integer | `1` | Current page |
| `page_size` | Integer | `10` | Number of items per page |
| `keyword` | String | `null` | Search keyword |
| `sort_by` | String | `created_at` | Sorting field |
| `sort_order` | String | `desc` | Order: `asc` or `desc` |

The Backend must cap `page_size` according to system configuration.

---

## 3. Task Execution Conventions
Clustering and analytical algorithms can require substantial computation time. The Backend uses asynchronous execution for these tasks.

### 3.1. Execution Statuses

| Status | Meaning |
| :--- | :--- |
| `PENDING` | Accepted and queued for execution |
| `RUNNING` | Currently executing |
| `COMPLETED` | Completed |
| `FAILED` | Execution failed |
| `CANCELLED` | Cancelled |

These statuses apply to Experiment, Preprocessing Run, Elbow Search, Algorithm Comparison, and Sensitivity Analysis.

### 3.2. Execution Flow
```text
Frontend
   |
   | POST request
   v
Backend API
   |
   | Validate request
   | Create execution resource
   | Save configuration
   | Submit execution task
   v
Return HTTP 202 Accepted
   |
   v
Frontend receives resource_id
   |
   | GET resource/{id}
   v
Backend returns status and progress
   |
   +---- PENDING: waiting
   |
   +---- RUNNING: continue monitoring
   |
   +---- COMPLETED: retrieve result
   |
   +---- FAILED: display error
   |
   +---- CANCELLED: display cancellation
```

### 3.3. Task Status Structure
```json
{
  "id": "exp_001",
  "status": "RUNNING",
  "progress": 45.5,
  "started_at": "2026-11-30T10:30:00+07:00",
  "completed_at": null,
  "error_message": null
}
```

Conventions:
- `progress` ranges from `0–100`.
- `progress` may be `null` if the algorithm does not report granular progress.
- `started_at` and `completed_at` reflect actual execution timestamps.
- `error_message` is populated only when describing an execution failure.

### 3.4. Task Monitoring and Cancellation
The Frontend uses `GET` to poll execution status.

The Backend permits task cancellation only while the status is `PENDING` or `RUNNING`. If the algorithm has already completed or failed, the cancellation API must return `409 Conflict`.

Cancellation must be propagated to the computation process via a cancellation token or polling callback. The Database status must not merely be updated while the algorithm continues running in the background.

---

## 4. Dataset API
- **Use Cases:** UC01–UC06.
- **Database Tables:**
  - `datasets`
  - `dataset_columns`
  - `dataset_validation_reports`
  - `artifacts`

### 4.1. Upload Dataset
`POST /api/ip-dca/datasets`
`Content-Type: multipart/form-data`

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `file` | File | Yes | CSV file |
| `has_header` | Boolean | No | Whether the file has a header row |
| `delimiter` | String | No | Delimiter character; defaults to `,` |
| `encoding` | String | No | File character encoding; defaults to `utf-8` |
| `target_column` | String | No | Target label column if the Dataset is labeled |
| `description` | String | No | Dataset description |

**Response: `201 Created`**
```json
{
  "success": true,
  "message": "Dataset uploaded successfully",
  "data": {
    "dataset_id": "ds_001",
    "name": "bank_customers.csv",
    "description": null,
    "file_size": 102400,
    "has_header": true,
    "delimiter": ",",
    "encoding": "utf-8",
    "target_column": null,
    "row_count": null,
    "column_count": null,
    "status": "UPLOADED",
    "created_at": "2026-11-30T10:30:00+07:00"
  }
}
```

**Business Rules:**
- Only accept file formats supported by the system.
- Validate file size before saving.
- Generate a unique ID for the Dataset.
- Generate a safe storage file name to prevent name collisions and path traversal.
- Persist metadata in `datasets`, including `description`, `delimiter`, and `encoding`.
- Default `delimiter` to `,` if omitted; default `encoding` to `utf-8` if omitted.
- Store the original file on drive `D:`.
- Do not assume the last column is the Dataset target label by default.
- If `target_column` is omitted, treat the data as unlabeled clustering data.

### 4.2. List Datasets
`GET /api/ip-dca/datasets`

**Query Parameters:**

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `page` | Integer | Page number |
| `page_size` | Integer | Items per page |
| `keyword` | String | Search by name |
| `status` | String | Filter by status |

**Response: `200 OK`**
```json
{
  "success": true,
  "data": [
    {
      "dataset_id": "ds_001",
      "name": "bank_customers.csv",
      "row_count": 80000,
      "column_count": 12,
      "status": "READY",
      "created_at": "2026-11-30T10:30:00+07:00"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 10,
    "total_items": 1,
    "total_pages": 1
  }
}
```

### 4.3. Get Dataset Details
`GET /api/ip-dca/datasets/{dataset_id}`

**Response:**
```json
{
  "success": true,
  "data": {
    "dataset_id": "ds_001",
    "name": "bank_customers.csv",
    "file_size": 102400,
    "row_count": 80000,
    "column_count": 12,
    "has_header": true,
    "delimiter": ",",
    "encoding": "utf-8",
    "target_column": null,
    "status": "READY",
    "description": "Bank customer dataset",
    "created_at": "2026-11-30T10:30:00+07:00"
  }
}
```

### 4.4. Preview Dataset
`GET /api/ip-dca/datasets/{dataset_id}/preview`

**Query Parameters:**

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `limit` | Integer | `10` | Number of rows |
| `offset` | Integer | `0` | Starting offset |
| `columns` | String | `All` | List of columns |

**Response:**
```json
{
  "success": true,
  "data": {
    "columns": [
      "age",
      "balance",
      "campaign"
    ],
    "rows": [
      {
        "age": 35,
        "balance": 2500,
        "campaign": 2
      },
      {
        "age": 42,
        "balance": 4300,
        "campaign": 1
      }
    ],
    "total_rows": 80000
  }
}
```

### 4.5. Validate Dataset
`POST /api/ip-dca/datasets/{dataset_id}/validate`

**Request:**
```json
{
  "target_column": null,
  "check_duplicates": true,
  "check_missing_values": true,
  "check_invalid_values": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "dataset_id": "ds_001",
    "is_valid": true,
    "row_count": 80000,
    "column_count": 12,
    "missing_values": {
      "age": 0,
      "balance": 10
    },
    "duplicate_rows": 0,
    "warnings": [],
    "errors": []
  }
}
```
Validation results are stored in `dataset_validation_reports`.

### 4.6. Update Dataset Metadata
`PATCH /api/ip-dca/datasets/{dataset_id}`

Allows updating descriptive metadata and target label information of a Dataset. Omitted fields remain unchanged.

**Request:**
```json
{
  "description": "Customer dataset for clustering",
  "target_column": "customer_segment"
}
```

### 4.7. Delete Dataset
`DELETE /api/ip-dca/datasets/{dataset_id}`

**Response:** `204 No Content`.

**Business Rules:**
- Do not delete a Dataset currently in use by an active process.
- Do not silently delete Experiment history.
- Check retention policies and dependent relationships before deleting files.
- Physical deletion and soft deletion must be clearly distinguished in the implementation.

---

## 5. Preprocessing API
- **Use Cases:** UC37–UC43.
- **Database Tables:**
  - `preprocessing_configs`
  - `preprocessing_runs`
  - `artifacts`
  - `datasets`

### 5.1. Get Dataset Features
`GET /api/ip-dca/datasets/{dataset_id}/features`

Returns dataset feature metadata enriched with identifier/target flags and variance-weighted PCA feature contribution scores computed via `app/algorithms/feature_selection.py`.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "name": "age",
      "data_type": "numeric",
      "missing_count": 0,
      "unique_count": 60,
      "is_numeric": true,
      "is_identifier": false,
      "is_target": false,
      "pca_rank": 1,
      "pca_importance": 0.42,
      "pca_cumulative_importance": 0.42,
      "pca_recommended": true
    },
    {
      "name": "balance",
      "data_type": "numeric",
      "missing_count": 10,
      "unique_count": 5000,
      "is_numeric": true,
      "is_identifier": false,
      "is_target": false,
      "pca_rank": 2,
      "pca_importance": 0.35,
      "pca_cumulative_importance": 0.77,
      "pca_recommended": true
    },
    {
      "name": "job",
      "data_type": "categorical",
      "missing_count": 5,
      "unique_count": 12,
      "is_numeric": false,
      "is_identifier": false,
      "is_target": false,
      "pca_rank": 3,
      "pca_importance": 0.23,
      "pca_cumulative_importance": 1.0,
      "pca_recommended": true
    }
  ]
}
```

### 5.1.1. Rank Dataset Features by PCA Contribution
`GET /api/ip-dca/datasets/{dataset_id}/feature-ranking`

**Query Parameters:**
- `variance_threshold` *(Float, optional, default `0.95`)*: Cumulative PCA contribution threshold used to flag `recommended_features`.

**Response:**
```json
{
  "success": true,
  "data": {
    "dataset_id": "ds_001",
    "variance_threshold": 0.95,
    "recommended_features": [
      "age",
      "balance",
      "job"
    ],
    "rankings": [
      {
        "rank": 1,
        "feature_name": "age",
        "importance": 0.42,
        "cumulative_importance": 0.42,
        "recommended": true
      }
    ]
  }
}
```

### 5.2. Create Preprocessing Configuration
`POST /api/ip-dca/datasets/{dataset_id}/preprocessing-configs`

**Request:**
```json
{
  "name": "Bank customer preprocessing",
  "selected_features": [
    "age",
    "balance",
    "campaign",
    "job"
  ],
  "excluded_features": [
    "customer_id"
  ],
  "missing_value_strategy": {
    "numeric": "median",
    "categorical": "most_frequent"
  },
  "outlier_strategy": {
    "method": "NONE",
    "parameters": {}
  },
  "categorical_encoding": {
    "method": "ONE_HOT"
  },
  "scaling": {
    "method": "MIN_MAX",
    "feature_range": [
      0,
      1
    ]
  }
}
```

**Response: `201 Created`**
```json
{
  "success": true,
  "data": {
    "preprocessing_config_id": "pc_001",
    "dataset_id": "ds_001",
    "name": "Bank customer preprocessing"
  }
}
```

### 5.3. List Preprocessing Configurations
`GET /api/ip-dca/datasets/{dataset_id}/preprocessing-configs`

### 5.4. Get Preprocessing Configuration Details
`GET /api/ip-dca/preprocessing-configs/{config_id}`

### 5.5. Update Preprocessing Configuration
`PUT /api/ip-dca/preprocessing-configs/{config_id}`

The request body follows the same structure as the creation endpoint.

### 5.6. Execute Preprocessing
`POST /api/ip-dca/datasets/{dataset_id}/preprocessing-runs`

### 5.6.1. List Preprocessing Runs for Dataset
`GET /api/ip-dca/datasets/{dataset_id}/preprocessing-runs`

**Request:**
```json
{
  "preprocessing_config_id": "pc_001"
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "preprocessing_run_id": "pr_001",
    "status": "PENDING"
  }
}
```

### 5.7. Monitor Preprocessing Run
`GET /api/ip-dca/preprocessing-runs/{run_id}`

**Response:**
```json
{
  "success": true,
  "data": {
    "preprocessing_run_id": "pr_001",
    "status": "COMPLETED",
    "input_rows": 80000,
    "output_rows": 80000,
    "input_features": 4,
    "output_features": 15,
    "output_artifact_id": "art_001",
    "feature_names": [
      "age",
      "balance",
      "campaign",
      "job_admin",
      "job_management"
    ]
  }
}
```

### 5.8. Preview Preprocessed Data
`GET /api/ip-dca/preprocessing-runs/{run_id}/preview`

**Query Parameters:**
- `limit`
- `offset`

The response structure mirrors Preview Dataset, sourcing data from the preprocessed output.

### 5.9. Delete Preprocessing Configuration
`DELETE /api/ip-dca/preprocessing-configs/{config_id}`

Deletion is prohibited if the configuration is currently referenced by an active execution. Completed run histories must retain the configuration details used to guarantee traceability.

---

## 6. Algorithm Documentation API
- **Use Cases:** UC33–UC36.
- **Database:** No dedicated tables required. Algorithm documentation content may be managed in source code or static documents.

### 6.1. List Algorithms
`GET /api/ip-dca/algorithms`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "algorithm_code": "IP_DCA",
      "name": "Improved Proximal Difference-of-Convex Algorithm",
      "category": "PARTITIONAL_CLUSTERING",
      "description": "Algorithm for solving the Minimum Sum-of-Squares Clustering problem"
    },
    {
      "algorithm_code": "KMEANS",
      "name": "K-Means",
      "category": "PARTITIONAL_CLUSTERING"
    },
    {
      "algorithm_code": "FCM",
      "name": "Fuzzy C-Means",
      "category": "PARTITIONAL_CLUSTERING"
    }
  ]
}
```
The actual list must reflect algorithms registered and supported by the Backend.

### 6.2. Get Algorithm Documentation
`GET /api/ip-dca/algorithms/{algorithm_code}/documentation`

### 6.3. Get Objective Function
`GET /api/ip-dca/algorithms/{algorithm_code}/objective-function`

### 6.4. Get Update Process
`GET /api/ip-dca/algorithms/{algorithm_code}/update-process`

### 6.5. Get Algorithm Parameters
`GET /api/ip-dca/algorithms/{algorithm_code}/parameters`

Supported `algorithm_code` values in `app/algorithms/model/` are `IP_DCA` (`model/dca.py`), `KMEANS` (`model/kmeans.py`), and `FCM` (`model/fcm.py`).

**Example Response (`IP_DCA`):**
```json
{
  "success": true,
  "data": {
    "algorithm_code": "IP_DCA",
    "parameters": [
      {
        "name": "n_clusters",
        "type": "integer",
        "required": true,
        "min": 2,
        "description": "Number of clusters"
      },
      {
        "name": "t",
        "type": "number",
        "required": false,
        "default": 10.0,
        "description": "Proximal step parameter (t > 0)"
      },
      {
        "name": "max_iter",
        "type": "integer",
        "default": 1000
      },
      {
        "name": "tol",
        "type": "number",
        "default": 0.000001
      },
      {
        "name": "random_state",
        "type": "integer",
        "default": 42
      },
      {
        "name": "n_init",
        "type": "integer",
        "default": 10
      },
      {
        "name": "vns_init",
        "type": "boolean",
        "default": true
      }
    ]
  }
}
```
Default values and parameter domains (including `fuzziness` > 1.0, default `2.0` for `FCM`) must stay synchronized with the actual core implementations in `app/algorithms/model/`.

---

## 7. Experiment API – IP-DCA
- **Use Cases:** UC07–UC12, UC27–UC31.
- **Database Tables:**
  - `experiments`
  - `experiment_configs`
  - `experiment_results`
  - `experiment_initializations`
  - `execution_logs`
  - `artifacts`

### 7.1. Create Experiment
`POST /api/ip-dca/experiments`

**Request:**
```json
{
  "name": "IP-DCA experiment 01",
  "description": "Clustering bank customers",
  "dataset_id": "ds_001",
  "preprocessing_run_id": "pr_001",
  "algorithm": "IP_DCA",
  "configuration": {
    "n_clusters": 4,
    "t": 10,
    "max_iter": 1000,
    "tol": 0.000001,
    "random_state": 42,
    "n_init": 10,
    "vns_init": false
  }
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "message": "Experiment has been accepted",
  "data": {
    "experiment_id": "exp_001",
    "status": "PENDING",
    "created_at": "2026-11-30T10:30:00+07:00"
  }
}
```

**Business Rules:**
- Dataset must exist and be in a usable state.
- If `preprocessing_run_id` is provided, that preprocessing run must have completed successfully.
- Number of clusters must be valid relative to the sample count.
- Hyperparameters must be validated against algorithm rules.
- `random_state` is used to support reproducibility.
- `n_init` specifies the number of initializations.
- `vns_init` enables or disables VNS initialization.
- `t` is an algorithm parameter whose domain must comply with the implementation.

### 7.2. List Experiments
`GET /api/ip-dca/experiments`

**Query Parameters:**

| Parameter | Type | Description |
| :--- | :--- | :--- |
| `page` | Integer | Page number |
| `page_size` | Integer | Items per page |
| `dataset_id` | String | Filter by Dataset |
| `algorithm` | String | Filter by algorithm |
| `status` | String | Filter by status |
| `keyword` | String | Search by name |

### 7.3. Get Experiment Details
`GET /api/ip-dca/experiments/{experiment_id}`

**Response:**
```json
{
  "success": true,
  "data": {
    "experiment_id": "exp_001",
    "name": "IP-DCA experiment 01",
    "dataset_id": "ds_001",
    "preprocessing_run_id": "pr_001",
    "algorithm": "IP_DCA",
    "status": "RUNNING",
    "progress": 45.5,
    "configuration": {
      "n_clusters": 4,
      "t": 10,
      "max_iter": 1000,
      "tol": 0.000001,
      "random_state": 42,
      "n_init": 10,
      "vns_init": false
    },
    "started_at": "2026-11-30T10:30:00+07:00",
    "completed_at": null
  }
}
```

### 7.4. Monitor Execution Progress
`GET /api/ip-dca/experiments/{experiment_id}/progress`

**Response:**
```json
{
  "success": true,
  "data": {
    "experiment_id": "exp_001",
    "status": "RUNNING",
    "progress": 45.5,
    "current_iteration": 455,
    "max_iterations": 1000,
    "message": "IP-DCA is running"
  }
}
```
`current_iteration` is returned only when provided by the core module.

### 7.5. Cancel Experiment
`POST /api/ip-dca/experiments/{experiment_id}/cancel`

**Response:**
```json
{
  "success": true,
  "message": "Cancellation request accepted",
  "data": {
    "experiment_id": "exp_001",
    "status": "CANCELLED"
  }
}
```
Recommended HTTP status code: `202 Accepted`. The Backend must verify current status and forward the cancellation request to the active execution process.

### 7.6. Get Experiment Results
`GET /api/ip-dca/experiments/{experiment_id}/results`

**Response:**
```json
{
  "success": true,
  "data": {
    "experiment_id": "exp_001",
    "status": "COMPLETED",
    "n_clusters": 4,
    "iterations": 250,
    "runtime_seconds": 12.45,
    "soft_mssc": 1250.45,
    "hard_mssc": 1260.32,
    "penalty": 0.002,
    "normalized_penalty": 0.0002,
    "penalized_objective": 1252.45,
    "silhouette_score": 0.61,
    "davies_bouldin_index": 0.72,
    "ari_score": null,
    "selected_initialization": 3,
    "stopping_reason": "CONVERGENCE"
  }
}
```
Fields not computed by the core module or lacking valid data must return `null`. `ari_score` is meaningful only when the Dataset includes ground-truth labels and the user opts to use them for evaluation.

### 7.7. Get Initialization Results
`GET /api/ip-dca/experiments/{experiment_id}/initializations`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "initialization_index": 1,
      "status": "COMPLETED",
      "iterations": 230,
      "soft_mssc": 1300.25,
      "hard_mssc": 1310.10,
      "penalized_objective": 1302.25,
      "runtime_seconds": 10.2,
      "is_selected": false
    },
    {
      "initialization_index": 3,
      "status": "COMPLETED",
      "iterations": 250,
      "soft_mssc": 1250.45,
      "hard_mssc": 1260.32,
      "penalized_objective": 1252.45,
      "runtime_seconds": 12.45,
      "is_selected": true
    }
  ]
}
```
Selecting the best initialization must follow the selection criterion defined in the Service Contract and implementation. Do not default to selecting by a metric different from the algorithm's actual selection criterion.

### 7.8. Get Execution Logs
`GET /api/ip-dca/experiments/{experiment_id}/logs`

**Query Parameters:**
- `level`
- `page`
- `page_size`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "level": "INFO",
      "message": "Experiment started",
      "created_at": "2026-11-30T10:30:00+07:00"
    },
    {
      "level": "INFO",
      "message": "Initialization completed",
      "created_at": "2026-11-30T10:30:05+07:00"
    }
  ]
}
```

### 7.9. Update Experiment Metadata
`PATCH /api/ip-dca/experiments/{experiment_id}`

**Request:**
```json
{
  "name": "Updated experiment name",
  "description": "Updated description"
}
```
Modifying algorithm configurations of an already executed Experiment is prohibited. Create a new Experiment to test a different configuration.

### 7.10. Delete Experiment
`DELETE /api/ip-dca/experiments/{experiment_id}`

**Response:** `204 No Content`.

Deleting a running Experiment is prohibited. Deletion of associated artifacts must comply with retention policies.

---

## 8. Elbow Search API
- **Use Cases:** UC13–UC16.
- **Database Tables:**
  - `elbow_searches`
  - `elbow_search_results`
  - `artifacts`
  - `datasets`
  - `preprocessing_runs`

### 8.1. Create Elbow Search
`POST /api/ip-dca/elbow-searches`

**Request:**
```json
{
  "name": "Elbow search for bank customers",
  "dataset_id": "ds_001",
  "preprocessing_run_id": "pr_001",
  "configuration": {
    "k_min": 2,
    "k_max": 10,
    "step": 1,
    "t": 10.0,
    "tol": 0.000001,
    "n_init": 3,
    "max_iter": 1000,
    "random_state": 42,
    "vns_init": true,
    "sample_size": 5000,
    "objective_code": "HARD_MSSC"
  }
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "elbow_search_id": "elbow_001",
    "status": "PENDING"
  }
}
```

### 8.2. List Elbow Searches
`GET /api/ip-dca/elbow-searches`

### 8.3. Get Elbow Search Details
`GET /api/ip-dca/elbow-searches/{search_id}`

### 8.4. Monitor Elbow Search Progress
`GET /api/ip-dca/elbow-searches/{search_id}/progress`

### 8.5. Cancel Elbow Search
`POST /api/ip-dca/elbow-searches/{search_id}/cancel`

### 8.6. Get Elbow Search Results
`GET /api/ip-dca/elbow-searches/{search_id}/results`

**Response:**
```json
{
  "success": true,
  "data": {
    "elbow_search_id": "elbow_001",
    "status": "COMPLETED",
    "estimated_k": 4,
    "objective_code": "SOFT_MSSC",
    "results": [
      {
        "k": 2,
        "objective_value": 2500.5,
        "runtime_seconds": 5.2,
        "iterations": 100
      },
      {
        "k": 3,
        "objective_value": 1800.4,
        "runtime_seconds": 6.1,
        "iterations": 120
      },
      {
        "k": 4,
        "objective_value": 1200.2,
        "runtime_seconds": 7.3,
        "iterations": 150
      }
    ]
  }
}
```

### 8.7. Get Elbow Chart
`GET /api/ip-dca/elbow-searches/{search_id}/chart`

**Response:**
```json
{
  "success": true,
  "data": {
    "x_axis": "n_clusters",
    "y_axis": "objective_value",
    "points": [
      {
        "k": 2,
        "value": 2500.5
      },
      {
        "k": 3,
        "value": 1800.4
      },
      {
        "k": 4,
        "value": 1200.2
      }
    ],
    "estimated_k": 4,
    "chart_artifact_id": "art_elbow_001"
  }
}
```

### 8.8. Select K
`POST /api/ip-dca/elbow-searches/{search_id}/select-k`

**Request:**
```json
{
  "selected_k": 4
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "elbow_search_id": "elbow_001",
    "estimated_k": 4,
    "selected_k": 4
  }
}
```

**Business Rules:**
- `k_min` must be less than or equal to `k_max`.
- K values must be valid relative to the sample count.
- K values must be sorted and unique.
- Runs should use the same sampled subset if subsampling is applied.
- `objective_code` must explicitly identify the metric used to construct the Elbow Curve.
- The current core implementation uses MSSC for Elbow estimation; supporting additional objectives requires corresponding implementation.
- The current Elbow estimation method computes the maximum perpendicular distance from curve points to the line connecting the two endpoints.
- Both estimated K and user-selected K must be stored separately.

---

## 9. Algorithm Comparison API
- **Use Cases:** UC44–UC47.
- **Database Tables:**
  - `algorithm_comparisons`
  - `algorithm_comparison_results`
  - `experiment_results`
  - `artifacts`

### 9.1. List Comparison-Supported Algorithms
`GET /api/ip-dca/comparison-algorithms`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "algorithm_code": "IP_DCA",
      "name": "IP-DCA",
      "supported": true
    },
    {
      "algorithm_code": "KMEANS",
      "name": "K-Means",
      "supported": true
    },
    {
      "algorithm_code": "FCM",
      "name": "Fuzzy C-Means",
      "supported": true
    },
    {
      "algorithm_code": "HIERARCHICAL",
      "name": "Hierarchical Clustering",
      "supported": false
    }
  ]
}
```
The `supported` flag must be retrieved from algorithms registered in the Backend rather than hardcoded by the Frontend.

### 9.2. Create Comparison Configuration
`POST /api/ip-dca/algorithm-comparisons`

**Request:**
```json
{
  "name": "Comparison experiment 01",
  "dataset_id": "ds_001",
  "preprocessing_run_id": "pr_001",
  "algorithms": [
    {
      "algorithm_code": "IP_DCA",
      "parameters": {
        "n_clusters": 4,
        "t": 10,
        "max_iter": 1000,
        "tol": 0.000001,
        "random_state": 42,
        "n_init": 5,
        "vns_init": false
      }
    },
    {
      "algorithm_code": "KMEANS",
      "parameters": {
        "n_clusters": 4,
        "max_iter": 1000,
        "tol": 0.000001,
        "random_state": 42,
        "n_init": 10
      }
    },
    {
      "algorithm_code": "FCM",
      "parameters": {
        "n_clusters": 4,
        "fuzziness": 2.0,
        "max_iter": 1000,
        "tol": 0.000001,
        "random_state": 42,
        "n_init": 10
      }
    }
  ],
  "evaluation_metrics": [
    "SILHOUETTE",
    "DAVIES_BOULDIN",
    "MSSC",
    "ARI",
    "RUNTIME"
  ]
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "comparison_id": "cmp_001",
    "status": "PENDING"
  }
}
```

### 9.3. List Algorithm Comparisons
`GET /api/ip-dca/algorithm-comparisons`

### 9.4. Get Algorithm Comparison Details
`GET /api/ip-dca/algorithm-comparisons/{comparison_id}`

### 9.5. Monitor Comparison Progress
`GET /api/ip-dca/algorithm-comparisons/{comparison_id}/progress`

### 9.6. Cancel Algorithm Comparison
`POST /api/ip-dca/algorithm-comparisons/{comparison_id}/cancel`

### 9.7. Get Comparison Results
`GET /api/ip-dca/algorithm-comparisons/{comparison_id}/results`

**Response:**
```json
{
  "success": true,
  "data": {
    "comparison_id": "cmp_001",
    "status": "COMPLETED",
    "results": [
      {
        "algorithm_code": "IP_DCA",
        "n_clusters": 4,
        "clusters_found": 4,
        "iterations": 250,
        "silhouette_score": 0.61,
        "davies_bouldin_index": 0.72,
        "mssc": 1250.45,
        "ari": null,
        "runtime_seconds": 12.45
      },
      {
        "algorithm_code": "KMEANS",
        "n_clusters": 4,
        "clusters_found": 4,
        "iterations": 18,
        "silhouette_score": 0.55,
        "davies_bouldin_index": 0.83,
        "mssc": 1380.25,
        "ari": null,
        "runtime_seconds": 0.42
      },
      {
        "algorithm_code": "FCM",
        "n_clusters": 4,
        "clusters_found": 4,
        "iterations": 44,
        "silhouette_score": 0.57,
        "davies_bouldin_index": 0.79,
        "mssc": 1310.12,
        "ari": null,
        "runtime_seconds": 1.15
      }
    ]
  }
}
```

**Business Rules:**
- All algorithms must use the same Dataset and preprocessed input data.
- Number of clusters must be controlled to ensure fair comparison.
- Each algorithm maintains its own parameter set.
- Evaluation metrics must be computed consistently under identical rules.
- Metrics unsupported by an algorithm or non-computable must return `null`.
- The Backend must only execute algorithms marked as supported.

---

## 10. Sensitivity Analysis API
- **Use Cases:** UC49–UC53.
- **Database Tables:**
  - `sensitivity_analyses`
  - `sensitivity_analysis_results`
  - `artifacts`
  - `experiments`

### 10.1. Create Sensitivity Analysis
`POST /api/ip-dca/sensitivity-analyses`

**Request:**
```json
{
  "name": "Sensitivity analysis 01",
  "dataset_id": "ds_001",
  "preprocessing_run_id": "pr_001",
  "analysis_type": "PARAMETER",
  "algorithm": "IP_DCA",
  "base_configuration": {
    "n_clusters": 4,
    "t": 10,
    "max_iter": 1000,
    "tol": 0.000001,
    "random_state": 42,
    "n_init": 5,
    "vns_init": false
  },
  "parameter_name": "t",
  "parameter_values": [
    1,
    5,
    10,
    20,
    50
  ],
  "evaluation_metrics": [
    "MSSC",
    "SILHOUETTE",
    "DAVIES_BOULDIN"
  ]
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "analysis_id": "sa_001",
    "status": "PENDING"
  }
}
```

### 10.2. Initialization Method Analysis
To compare initialization methods, use:
```json
{
  "name": "Initialization comparison",
  "dataset_id": "ds_001",
  "preprocessing_run_id": "pr_001",
  "analysis_type": "INITIALIZATION",
  "algorithm": "IP_DCA",
  "base_configuration": {
    "n_clusters": 4,
    "t": 10,
    "max_iter": 1000,
    "tol": 0.000001,
    "random_state": 42,
    "n_init": 5
  },
  "initialization_methods": [
    "KMEANS_PLUS_PLUS",
    "VNS"
  ],
  "evaluation_metrics": [
    "MSSC",
    "SILHOUETTE"
  ]
}
```
Methods must be supported by the Backend. Method names serve as standardized identifiers between Frontend and Backend.

### 10.3. List Sensitivity Analyses
`GET /api/ip-dca/sensitivity-analyses`

### 10.4. Get Sensitivity Analysis Details
`GET /api/ip-dca/sensitivity-analyses/{analysis_id}`

### 10.5. Monitor Sensitivity Analysis Progress
`GET /api/ip-dca/sensitivity-analyses/{analysis_id}/progress`

### 10.6. Cancel Sensitivity Analysis
`POST /api/ip-dca/sensitivity-analyses/{analysis_id}/cancel`

### 10.7. Get Sensitivity Analysis Results
`GET /api/ip-dca/sensitivity-analyses/{analysis_id}/results`

**Response:**
```json
{
  "success": true,
  "data": {
    "analysis_id": "sa_001",
    "analysis_type": "PARAMETER",
    "parameter_name": "t",
    "results": [
      {
        "parameter_value": 1,
        "mssc": 1500.25,
        "silhouette_score": 0.51,
        "runtime_seconds": 8.2
      },
      {
        "parameter_value": 5,
        "mssc": 1350.50,
        "silhouette_score": 0.56,
        "runtime_seconds": 9.1
      },
      {
        "parameter_value": 10,
        "mssc": 1250.45,
        "silhouette_score": 0.61,
        "runtime_seconds": 12.45
      }
    ]
  }
}
```

### 10.8. Get Sensitivity Chart
`GET /api/ip-dca/sensitivity-analyses/{analysis_id}/chart`

**Query Parameters:**
- `metric`: metric to visualize.
- `group_by`: parameter or initialization method.

**Response:**
```json
{
  "success": true,
  "data": {
    "x_axis": "parameter_value",
    "y_axis": "silhouette_score",
    "points": [
      {
        "x": 1,
        "y": 0.51
      },
      {
        "x": 5,
        "y": 0.56
      },
      {
        "x": 10,
        "y": 0.61
      }
    ],
    "chart_artifact_id": "art_sa_001"
  }
}
```

**Business Rules:**
- Each analysis varies only the target variable while holding all remaining hyperparameters fixed.
- When evaluating initialization methods, hold other hyperparameters constant and control the random seed where appropriate.
- Parameter values must be valid for the algorithm.
- Results must record the exact parameter values associated with each run.
- Do not conclude that one method is superior based on a single run if the experimental design requires multiple repetitions.

---

## 11. Evaluation API
- **Use Cases:** UC17–UC21, UC48.
- **Database Tables:**
  - `experiment_results`
  - `experiment_initializations`
  - `experiment_cluster_summaries`
  - `artifacts`

Metrics are computed from clustering results and their corresponding input datasets.

### 11.1. Compute Evaluation
`POST /api/ip-dca/experiments/{experiment_id}/evaluations`

**Request:**
```json
{
  "metrics": [
    "SILHOUETTE",
    "ARI",
    "MSSC",
    "HARD_MSSC",
    "DAVIES_BOULDIN"
  ],
  "target_column": null,
  "sample_size": 2000,
  "random_state": 42
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "experiment_id": "exp_001",
    "metrics": {
      "silhouette_score": 0.61,
      "ari_score": null,
      "mssc": 1250.45,
      "hard_mssc": 1260.32,
      "davies_bouldin_index": 0.72
    },
    "evaluated_samples": 2000
  }
}
```

### 11.2. Get Evaluation Report
`GET /api/ip-dca/experiments/{experiment_id}/evaluations`

**Response:**
```json
{
  "success": true,
  "data": {
    "experiment_id": "exp_001",
    "metrics": {
      "silhouette_score": 0.61,
      "ari_score": null,
      "mssc": 1250.45,
      "davies_bouldin_index": 0.72
    },
    "runtime_seconds": 12.45,
    "iterations": 250,
    "n_clusters": 4
  }
}
```

### 11.3. Compute Silhouette Score
`POST /api/ip-dca/experiments/{experiment_id}/evaluations/silhouette`

**Request:**
```json
{
  "sample_size": 5000,
  "random_state": 42
}
```

### 11.4. Compute ARI
`POST /api/ip-dca/experiments/{experiment_id}/evaluations/ari`

**Request:**
```json
{
  "target_column": "customer_segment"
}
```

**Business Rules:**
- Compute ARI only when valid ground-truth labels are available.
- Never use ground-truth labels to train or guide the unsupervised clustering process.
- If ground-truth labels are unavailable, return an appropriate business error or `null` depending on the query context.

### 11.5. Compute MSSC
`POST /api/ip-dca/experiments/{experiment_id}/evaluations/mssc`

**Response:**
```json
{
  "success": true,
  "data": {
    "soft_mssc": 1250.45,
    "hard_mssc": 1260.32
  }
}
```

### 11.6. Compute Davies-Bouldin Index
`POST /api/ip-dca/experiments/{experiment_id}/evaluations/davies-bouldin`

**Response:**
```json
{
  "success": true,
  "data": {
    "davies_bouldin_index": 0.72
  }
}
```
Davies-Bouldin Index is evaluated over the full feature matrix `X`, consistent with `app/algorithms/evaluate_dca.py` and `app/algorithms/compare.py`, whereas Silhouette Score uses cluster-preserving subsampling (`sample_indices_preserving_clusters()`, default `2000` samples).

---

## 12. Visualization API
- **Use Cases:** UC22–UC26.
- **Database Tables:**
  - `experiment_cluster_summaries`
  - `artifacts`
  - `experiment_results`

### 12.1. Visualize Clusters
`GET /api/ip-dca/experiments/{experiment_id}/visualizations/clusters`

**Query Parameters:**
- `method`: dimensionality reduction or projection method.
- `dimensions`: number of dimensions to display.
- `sample_size`: number of samples.

**Response:**
```json
{
  "success": true,
  "data": {
    "method": "PCA",
    "dimensions": 2,
    "points": [
      {
        "x": 0.25,
        "y": 0.42,
        "cluster": 0
      },
      {
        "x": 0.71,
        "y": 0.19,
        "cluster": 1
      }
    ],
    "explained_variance_ratio": [
      0.45,
      0.25
    ]
  }
}
```

### 12.2. Visualize PCA
`GET /api/ip-dca/experiments/{experiment_id}/visualizations/pca`

**Query Parameters:**
- `dimensions`: `2` or `3` if supported by the implementation.
- `sample_size`
- `random_state`

**Response:**
```json
{
  "success": true,
  "data": {
    "dimensions": 2,
    "explained_variance_ratio": [
      0.45,
      0.25
    ],
    "points": [
      {
        "x": 0.25,
        "y": 0.42,
        "cluster": 0
      }
    ],
    "artifact_id": "art_pca_001"
  }
}
```

### 12.3. View Customer Distribution per Cluster
`GET /api/ip-dca/experiments/{experiment_id}/visualizations/distribution`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "cluster_label": 0,
      "sample_count": 25000,
      "percentage": 31.25
    },
    {
      "cluster_label": 1,
      "sample_count": 30000,
      "percentage": 37.5
    }
  ]
}
```

### 12.4. Compare Predicted and True Labels
`GET /api/ip-dca/experiments/{experiment_id}/visualizations/label-comparison`

**Query Parameters:**
- `target_column`

**Response:**
```json
{
  "success": true,
  "data": {
    "target_column": "customer_segment",
    "labels": [
      {
        "predicted_cluster": 0,
        "true_label": "A",
        "count": 120
      },
      {
        "predicted_cluster": 1,
        "true_label": "B",
        "count": 150
      }
    ]
  }
}
```
This API is available only when the Dataset contains ground-truth labels.

### 12.5. View Cluster Centers
`GET /api/ip-dca/experiments/{experiment_id}/cluster-centers`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "cluster_label": 0,
      "center": {
        "age": 35.2,
        "balance": 2500.5,
        "campaign": 2.1
      }
    },
    {
      "cluster_label": 1,
      "center": {
        "age": 48.5,
        "balance": 5200.3,
        "campaign": 1.5
      }
    }
  ]
}
```
Cluster center values must map accurately to the input feature list fed into the algorithm. If the data was encoded or scaled, the coordinate space of the cluster centers must be clearly specified.

---

## 13. Cluster Analysis API
- **Use Cases:** UC54–UC58.
- **Database Tables:**
  - `cluster_profiles`
  - `cluster_profile_features`
  - `experiment_cluster_summaries`
  - `artifacts`

### 13.1. Generate Cluster Profiles
`POST /api/ip-dca/experiments/{experiment_id}/cluster-profiles`

**Request:**
```json
{
  "features": [
    "age",
    "balance",
    "campaign"
  ],
  "statistics": [
    "MEAN",
    "MEDIAN",
    "MIN",
    "MAX",
    "STD"
  ],
  "include_categorical_distribution": true
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "experiment_id": "exp_001",
    "status": "PENDING"
  }
}
```

### 13.2. List Cluster Profiles
`GET /api/ip-dca/experiments/{experiment_id}/cluster-profiles`

### 13.3. Get Cluster Profile Details
`GET /api/ip-dca/experiments/{experiment_id}/cluster-profiles/{cluster_label}`

**Response:**
```json
{
  "success": true,
  "data": {
    "cluster_label": 0,
    "sample_count": 25000,
    "percentage": 31.25,
    "features": [
      {
        "feature_name": "age",
        "mean": 35.2,
        "median": 34,
        "min": 18,
        "max": 65,
        "std": 8.5
      },
      {
        "feature_name": "balance",
        "mean": 2500.5,
        "median": 1800,
        "min": -100,
        "max": 20000,
        "std": 1200.5
      }
    ]
  }
}
```

### 13.4. Interpret Cluster Characteristics
`POST /api/ip-dca/experiments/{experiment_id}/cluster-profiles/{cluster_label}/interpret`

**Request:**
```json
{
  "include_feature_comparison": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "cluster_label": 0,
    "characteristics": [
      {
        "feature_name": "age",
        "description": "Average age is relatively low compared with the overall dataset"
      },
      {
        "feature_name": "balance",
        "description": "Average balance is relatively moderate"
      }
    ],
    "summary": "This cluster contains customers with relatively younger age and moderate account balance."
  }
}
```
Interpretations must be grounded in actual computed statistics. Do not infer sensitive attributes or draw conclusions unsupported by the data.

### 13.5. Generate Business Recommendations
`POST /api/ip-dca/experiments/{experiment_id}/cluster-profiles/{cluster_label}/recommendations`

**Request:**
```json
{
  "business_context": "Bank customer segmentation",
  "recommendation_scope": [
    "CUSTOMER_RETENTION",
    "PRODUCT_SUGGESTION"
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "cluster_label": 0,
    "recommendations": [
      {
        "title": "Customer retention",
        "description": "Consider suitable retention programs based on observed customer behavior."
      }
    ]
  }
}
```
Business recommendations must be treated as analytical suggestions rather than automated decisions regarding customer credit, finances, or entitlements.

### 13.6. Export Cluster Analysis Report
`POST /api/ip-dca/experiments/{experiment_id}/cluster-profiles/export`

**Request:**
```json
{
  "format": "PDF",
  "include": [
    "CLUSTER_DISTRIBUTION",
    "CLUSTER_FEATURES",
    "INTERPRETATION",
    "RECOMMENDATIONS"
  ]
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "export_id": "art_report_001",
    "status": "PENDING"
  }
}
```

---

## 14. Experiment Management API
- **Use Cases:** UC27–UC32.
- **Database Tables:**
  - `experiments`
  - `experiment_configs`
  - `experiment_results`
  - `artifacts`

### 14.1. Save Experiment
`POST /api/ip-dca/experiments`

An Experiment is created along with its configuration and execution status. Therefore, a separate API to save results post-execution is unnecessary when Experiment creation automatically persists all outputs.

### 14.2. Experiment History
`GET /api/ip-dca/experiments`

Supports filtering by Dataset, algorithm, status, and timestamp.

### 14.3. Get Experiment Details
`GET /api/ip-dca/experiments/{experiment_id}`

### 14.4. Compare Experiments
`POST /api/ip-dca/experiments/compare`

**Request:**
```json
{
  "experiment_ids": [
    "exp_001",
    "exp_002",
    "exp_003"
  ],
  "metrics": [
    "SILHOUETTE",
    "DAVIES_BOULDIN",
    "MSSC",
    "RUNTIME"
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "experiments": [
      {
        "experiment_id": "exp_001",
        "algorithm": "IP_DCA",
        "silhouette_score": 0.61,
        "davies_bouldin_index": 0.72,
        "mssc": 1250.45,
        "runtime_seconds": 12.45
      },
      {
        "experiment_id": "exp_002",
        "algorithm": "IP_DCA",
        "silhouette_score": 0.58,
        "davies_bouldin_index": 0.81,
        "mssc": 1350.25,
        "runtime_seconds": 10.5
      }
    ]
  }
}
```

**Business Rules:**
- Experiments must have completed results.
- The Dataset and corresponding input data must be clearly identified.
- If input datasets differ across experiments, the API must surface this explicitly to prevent misleading comparisons.
- Do not aggregate metrics with distinct mathematical meanings into a single composite score without a defined methodology.

### 14.5. Delete Experiment
`DELETE /api/ip-dca/experiments/{experiment_id}`

### 14.6. Export Results
`POST /api/ip-dca/experiments/{experiment_id}/exports`

**Request:**
```json
{
  "format": "CSV",
  "include": [
    "CLUSTER_LABELS",
    "CLUSTER_CENTERS",
    "METRICS",
    "CONFIGURATION"
  ]
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "export_id": "art_export_001",
    "status": "PENDING"
  }
}
```
Supported export formats must be explicitly advertised by the Backend. Formats such as CSV, JSON, or PDF must not be assumed implemented by default.

---

## 15. Artifact API
- **Database Table:** `artifacts`.

Artifacts manage files generated during execution, such as:
- Processed Dataset.
- Cluster Labels.
- Membership Matrix.
- Cluster Centers.
- PCA Visualization.
- Elbow Chart.
- Sensitivity Chart.
- Exported Report.
- Evaluation Report.

### 15.1. List Artifacts
`GET /api/ip-dca/artifacts`

**Query Parameters:**
- `artifact_type`
- `owner_type`
- `owner_id`
- `page`
- `page_size`

### 15.2. Get Artifact Metadata
`GET /api/ip-dca/artifacts/{artifact_id}`

**Response:**
```json
{
  "success": true,
  "data": {
    "artifact_id": "art_001",
    "artifact_type": "PCA_CHART",
    "file_name": "pca_visualization.png",
    "mime_type": "image/png",
    "size_bytes": 102400,
    "created_at": "2026-11-30T10:30:00+07:00"
  }
}
```

### 15.3. Download Artifact
`GET /api/ip-dca/artifacts/{artifact_id}/download`

**Response:** Binary file stream with the corresponding `Content-Type`.

The Backend resolves the file path from metadata in the Database. The Frontend must never pass physical file paths to request file reads.

### 15.4. Delete Artifact
`DELETE /api/ip-dca/artifacts/{artifact_id}`

Artifact deletion must verify owning resources and retention policies.

---

## 16. Privacy API
- **Use Cases:** UC59–UC61.
- **Database Tables:**
  - `data_retention_policies`
  - `privacy_audits`
  - `datasets`
  - `preprocessing_runs`
  - `artifacts`

### 16.1. Validate Sensitive Features
`POST /api/ip-dca/datasets/{dataset_id}/privacy/validate-features`

**Request:**
```json
{
  "features": [
    "customer_id",
    "age",
    "balance",
    "phone_number"
  ],
  "rules": {
    "check_direct_identifiers": true,
    "check_sensitive_attributes": true
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "dataset_id": "ds_001",
    "results": [
      {
        "feature_name": "customer_id",
        "classification": "DIRECT_IDENTIFIER",
        "is_allowed": false,
        "recommendation": "EXCLUDE_OR_ANONYMIZE"
      },
      {
        "feature_name": "balance",
        "classification": "NON_DIRECT_IDENTIFIER",
        "is_allowed": true,
        "recommendation": "REVIEW_BUSINESS_PURPOSE"
      }
    ]
  }
}
```
Feature classification must rely on configured validation rules. Do not assume every column can be accurately classified solely by its column name.

### 16.2. Anonymize Dataset
`POST /api/ip-dca/datasets/{dataset_id}/privacy/anonymize`

**Request:**
```json
{
  "columns": [
    "customer_id",
    "phone_number"
  ],
  "method": "MASK",
  "options": {
    "preserve_original": true
  }
}
```

**Response: `202 Accepted`**
```json
{
  "success": true,
  "data": {
    "dataset_id": "ds_001",
    "status": "PENDING",
    "message": "Anonymization task has been accepted"
  }
}
```

**Business Rules:**
- Do not overwrite the original file.
- Generate a new derived dataset file.
- Store metadata regarding the anonymization method used.
- Record the action in `privacy_audits`.
- Never log raw sensitive data values directly.

### 16.3. Get Data Retention Policy
`GET /api/ip-dca/privacy/retention-policy`

### 16.4. Update Data Retention Policy
`PUT /api/ip-dca/privacy/retention-policy`

**Request:**
```json
{
  "retention_days": 365,
  "auto_delete": false,
  "anonymize_on_export": true
}
```

### 16.5. View Privacy Audit Logs
`GET /api/ip-dca/privacy/audits`

**Query Parameters:**
- `action`
- `entity_type`
- `entity_id`
- `page`
- `page_size`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "audit_id": "audit_001",
      "action": "ANONYMIZE_DATASET",
      "entity_type": "DATASET",
      "entity_id": "ds_001",
      "status": "COMPLETED",
      "created_at": "2026-11-30T10:30:00+07:00"
    }
  ]
}
```

---

## 17. Database Mapping
This section defines the mapping between API Resources and the 21 tables in the Database Schema.

| No. | Database Table | Primary API Resource | Role |
| :---: | :--- | :--- | :--- |
| 1 | `datasets` | Dataset | Manages Datasets |
| 2 | `dataset_validation_reports` | Dataset Validation | Stores validation results |
| 3 | `preprocessing_configs` | Preprocessing Config | Stores preprocessing configurations |
| 4 | `preprocessing_runs` | Preprocessing Run | Stores preprocessing executions |
| 5 | `experiments` | Experiment | Manages algorithm runs |
| 6 | `experiment_configs` | Experiment Configuration | Stores algorithm hyperparameters |
| 7 | `experiment_results` | Experiment Result | Stores primary clustering outputs |
| 8 | `experiment_initializations` | Initialization Result | Stores results per initialization |
| 9 | `elbow_searches` | Elbow Search | Manages K-search processes |
| 10 | `elbow_search_results` | Elbow Search Result | Stores results per K value |
| 11 | `algorithm_comparisons` | Algorithm Comparison | Manages comparison groups |
| 12 | `algorithm_comparison_results` | Comparison Result | Stores results per algorithm |
| 13 | `sensitivity_analyses` | Sensitivity Analysis | Manages sensitivity analyses |
| 14 | `sensitivity_analysis_results` | Sensitivity Result | Stores results per trial run |
| 15 | `cluster_profiles` | Cluster Profile | Stores cluster profiles |
| 16 | `cluster_profile_features` | Cluster Profile Feature | Stores feature statistics |
| 17 | `artifacts` | Artifact | Manages generated output files |
| 18 | `execution_logs` | Execution Log | Stores execution logs |
| 19 | `data_retention_policies` | Retention Policy | Manages data retention policies |
| 20 | `privacy_audits` | Privacy Audit | Logs data protection activities |
| 21 | `experiment_cluster_summaries` | Cluster Summary | Stores cluster distributions and centers |

### 17.1. Mapping Principles
A single API operation may interact with multiple tables. For example, creating an Experiment involves:
1. Creating a record in `experiments`.
2. Saving hyperparameters in `experiment_configs`.
3. Creating tracking entries in `execution_logs` during execution.
4. Saving summary outputs in `experiment_results`.
5. Saving per-initialization outputs in `experiment_initializations`.
6. Registering output files in `artifacts`.
7. Saving cluster statistics in `experiment_cluster_summaries`.

Execution workflows must apply appropriate database transactions for metadata operations, without holding a database transaction open across the entire duration of long-running algorithm computations.

### 17.2. Data Excluded from Direct Database Persistence

| Data | Storage Location |
| :--- | :--- |
| Original CSV file | Local Storage |
| Processed Dataset | Local Storage |
| Large Cluster Labels | Local Storage |
| Membership Matrix | Local Storage |
| Large PCA Coordinates | Local Storage |
| Elbow Chart | Local Storage |
| Sensitivity Chart | Local Storage |
| PDF Reports | Local Storage |
| Metadata and file paths | MySQL |
| Metrics | MySQL |
| Algorithm configurations | MySQL |

---

## 18. Use Case – API Mapping

| UC | Use Case | Primary API |
| :--- | :--- | :--- |
| `UC01` | Upload Dataset | `POST /datasets` |
| `UC02` | View Dataset | `GET /datasets`, `GET /datasets/{id}` |
| `UC03` | Preview Dataset | `GET /datasets/{id}/preview` |
| `UC04` | Validate Dataset | `POST /datasets/{id}/validate` |
| `UC05` | Configure Dataset | `PATCH /datasets/{id}` |
| `UC06` | Delete Dataset | `DELETE /datasets/{id}` |
| `UC07` | Configure IP-DCA | `POST /experiments` |
| `UC08` | Select Cluster Count | `POST /experiments`, `POST /elbow-searches/{id}/select-k` |
| `UC09` | Configure Initialization | `POST /experiments` |
| `UC10` | Execute IP-DCA | `POST /experiments` |
| `UC11` | Monitor Execution | `GET /experiments/{id}/progress` |
| `UC12` | Cancel Execution | `POST /experiments/{id}/cancel` |
| `UC13` | Configure Elbow Search | `POST /elbow-searches` |
| `UC14` | Execute Elbow Search | `POST /elbow-searches` |
| `UC15` | View Elbow Chart | `GET /elbow-searches/{id}/chart` |
| `UC16` | Select Estimated K | `POST /elbow-searches/{id}/select-k` |
| `UC17` | Evaluate Clustering | `POST /experiments/{id}/evaluations` |
| `UC18` | Calculate Silhouette Score | `POST /experiments/{id}/evaluations/silhouette` |
| `UC19` | Calculate ARI | `POST /experiments/{id}/evaluations/ari` |
| `UC20` | Calculate MSSC | `POST /experiments/{id}/evaluations/mssc` |
| `UC21` | View Evaluation Report | `GET /experiments/{id}/evaluations` |
| `UC22` | Visualize Clusters | `GET /experiments/{id}/visualizations/clusters` |
| `UC23` | Visualize PCA | `GET /experiments/{id}/visualizations/pca` |
| `UC24` | View Cluster Distribution | `GET /experiments/{id}/visualizations/distribution` |
| `UC25` | Compare Predicted and True Labels | `GET /experiments/{id}/visualizations/label-comparison` |
| `UC26` | View Cluster Centers | `GET /experiments/{id}/cluster-centers` |
| `UC27` | Save Experiment | `POST /experiments` |
| `UC28` | View Experiment History | `GET /experiments` |
| `UC29` | View Experiment Details | `GET /experiments/{id}` |
| `UC30` | Compare Experiments | `POST /experiments/compare` |
| `UC31` | Delete Experiment | `DELETE /experiments/{id}` |
| `UC32` | Export Results | `POST /experiments/{id}/exports` |
| `UC33` | View Algorithm Documentation | `GET /algorithms/{code}/documentation` |
| `UC34` | View Objective Function | `GET /algorithms/{code}/objective-function` |
| `UC35` | View Algorithm Update Process | `GET /algorithms/{code}/update-process` |
| `UC36` | View Algorithm Parameters | `GET /algorithms/{code}/parameters` |
| `UC37` | Select Customer Features | `GET /datasets/{id}/features`, `GET /datasets/{id}/feature-ranking`, `POST /preprocessing-configs` |
| `UC38` | Handle Missing Values | `POST /preprocessing-configs` |
| `UC39` | Handle Outliers | `POST /preprocessing-configs` |
| `UC40` | Encode Categorical Features | `POST /preprocessing-configs` |
| `UC41` | Normalize Features | `POST /preprocessing-configs` |
| `UC42` | Preview Processed Dataset | `GET /preprocessing-runs/{id}/preview` |
| `UC43` | Save Preprocessing Configuration | `POST /preprocessing-configs` |
| `UC44` | Select Clustering Algorithms | `GET /comparison-algorithms` |
| `UC45` | Configure Comparison Algorithms | `POST /algorithm-comparisons` |
| `UC46` | Execute Algorithm Comparison | `POST /algorithm-comparisons` |
| `UC47` | View Algorithm Comparison Results | `GET /algorithm-comparisons/{id}/results` |
| `UC48` | Calculate Davies-Bouldin Index | `POST /experiments/{id}/evaluations/davies-bouldin` |
| `UC49` | Configure Parameter Sensitivity Test | `POST /sensitivity-analyses` |
| `UC50` | Execute Parameter Sensitivity Test | `POST /sensitivity-analyses` |
| `UC51` | Compare Initialization Methods | `POST /sensitivity-analyses` |
| `UC52` | Analyze Parameter Sensitivity | `GET /sensitivity-analyses/{id}/results` |
| `UC53` | View Sensitivity Analysis Chart | `GET /sensitivity-analyses/{id}/chart` |
| `UC54` | Generate Cluster Profiles | `POST /experiments/{id}/cluster-profiles` |
| `UC55` | View Cluster Profiles | `GET /experiments/{id}/cluster-profiles` |
| `UC56` | Interpret Cluster Characteristics | `POST /cluster-profiles/{id}/interpret` |
| `UC57` | Generate Business Recommendations | `POST /cluster-profiles/{id}/recommendations` |
| `UC58` | Export Cluster Analysis Report | `POST /cluster-profiles/export` |
| `UC59` | Anonymize Customer Data | `POST /datasets/{id}/privacy/anonymize` |
| `UC60` | Configure Data Retention | `GET`, `PUT /privacy/retention-policy` |
| `UC61` | Validate Sensitive Features | `POST /datasets/{id}/privacy/validate-features` |

> URLs in the table above are abbreviated; prepend `/api/ip-dca` during implementation.

---

## 19. Business Rules and Data Constraints

### 19.1. Dataset
- Dataset must exist prior to creating a Preprocessing Run or Experiment.
- Do not assume the last column is the target label by default.
- Datasets without target labels must still be supported.
- Original files must never be overwritten during preprocessing or anonymization.

### 19.2. Preprocessing
- At least one feature must be selected.
- Customer IDs or identifier columns must not be fed into the clustering model without a valid analytical purpose.
- Missing value, outlier, categorical encoding, and scaling methods must be supported by the Backend.
- Preprocessing configurations must be persisted for reproducibility.
- Preprocessing Runs must record both input and output references.

### 19.3. IP-DCA
- `n_clusters` must be a positive integer strictly less than the sample count.
- `max_iter` must be greater than `0`.
- `tol` must be a positive number.
- `n_init` must be greater than `0`.
- `random_state` must be persisted.
- `vns_init` must be a Boolean.
- `t` must satisfy the mathematical constraints of the implementation.
- Hyperparameter values must be validated on the Backend, not solely on the Frontend.

### 19.4. Evaluation
- Silhouette and Davies-Bouldin require valid predicted cluster labels and corresponding input data.
- ARI requires ground-truth labels.
- MSSC must be computed using the exact input data and corresponding objective function definition.
- Undefined metrics must be represented as `null` or an appropriate business error.

### 19.5. Experiment
- Experiments must persist the Dataset and configuration used.
- Completed Experiment configurations cannot be modified.
- Testing a new configuration requires creating a new Experiment.
- Experiments must maintain clear execution statuses and timestamps.
- Results must remain linked to their corresponding Experiment.

### 19.6. Privacy
- Never write sensitive data values to logs.
- Never overwrite the original Dataset during anonymization.
- Data deletion must adhere to configured retention policies.
- Never use sensitive attributes as the basis for unsubstantiated business recommendations.

---

## 20. Alignment Between API Contract and Current Core
This table distinguishes capabilities already present in the inspected core modules from functionalities that must be added. It does not assert whether all Repository layers have been implemented yet.

| Module | Existing Core Capabilities (`app/algorithms/`) | API/Logic Provided by Backend Services |
| :--- | :--- | :--- |
| `benchmark_data.py` | CSV reading (`load_csv_file`, `load_csv_file_with_feature_names`), identifier/missing detection (`_is_identifier_column`, `_is_missing`), OneHotEncoder, SimpleImputer, MinMaxScaler, cluster-preserving subsampling (`sample_indices_preserving_clusters`) | Upload validation, outlier handling (IQR), saving fitted preprocessing pipelines, post-processing preview, row-mapping persistence |
| `feature_selection.py` | Variance-weighted PCA loading ranking (`rank_features_by_pca`, `rank_feature_groups_by_pca`, `apply_feature_subset`) | Enriched `/datasets/{id}/features` and `/datasets/{id}/feature-ranking` endpoints |
| `model/dca.py` | `ip_dca()`, soft/hard MSSC, penalty, K-Means++ & VNS initialization, `n_init`, progress & initialization callbacks | Cancellation support, persistent execution states, per-initialization history logging |
| `model/kmeans.py` & `model/fcm.py` | Custom NumPy `kmeans()` (K-Means++ + Lloyd updates) and `fuzzy_c_means()` (Bezdek soft memberships with `fuzziness`) | Algorithm documentation and multi-initialization comparison integration |
| `elbow_dca.py` | `run_elbow_search()`, `estimate_elbow_k()`, `save_elbow_plot()` across `hard_mssc`, `soft_mssc`, and `penalized_objective` | State management, task cancellation, persisting history and chart artifacts via API |
| `evaluate_dca.py` | Full-dataset Davies-Bouldin Index, cluster-preserving sampled Silhouette Score, ARI (when labeled), PCA plot generation (`save_pca_plot`), CSV export | Persistent `experiment_metrics`, ground-truth label resolution via `row_mapping.json`, JSON evaluation reports |
| `compare.py` | Multi-init `IP-DCA` vs `K-Means` vs `Fuzzy C-Means` benchmarking (`run_kmeans_multi_init`, `run_fcm_multi_init`, `score_clustering`) | Asynchronous `AlgorithmComparisonService` persistence, filtering, and REST endpoints |
| `Sensitivity Analysis` | Leverages `ip_dca()` and `score_clustering()` | Multi-configuration sweep execution, initialization comparisons, and chart endpoints |
| `Cluster Profiles` | Consumes persisted `labels.npy`, `centers`, and dataset rows | Descriptive statistics, interpretations, recommendations, and report exports |
| `Privacy` | Complements `_is_identifier_column()` with governance rules | Sensitive feature validation, anonymization (`MASK`/`HASH`/`DROP`/`GENERALIZE`), and retention policies |
| `Experiment Management` | Consumes outputs from `model/dca.py`, `evaluate_dca.py`, and `compare.py` | Full CRUD, history tracking, cross-experiment comparison, and artifact management |

> **Principle:** The API Contract is the target system specification. Never assume an endpoint is ready merely because its underlying algorithm exists in the core module.

---

## 21. Technical Decisions to Finalize During Implementation
Key details to finalize during the implementation phase:

| No. | Topic | Decision Required |
| :---: | :--- | :--- |
| 1 | Resource IDs | UUID vs. prefixed string IDs |
| 2 | File uploads | Maximum file size, supported encodings, and delimiters |
| 3 | Task execution | Threads, processes, or distributed task queue |
| 4 | Progress tracking | Progress calculation formula for each task type |
| 5 | Cancellation | Mechanism for propagating cancellation signals into running algorithms |
| 6 | Elbow objective | Restrict to Soft MSSC or support additional objective functions |
| 7 | Comparison algorithms | Exact list of algorithms implemented in production |
| 8 | Sensitivity analysis | Parameter value ranges and grid/sweep strategies |
| 9 | Evaluation | Subsampling rules and exact computation methods for DBI, Silhouette, and ARI |
| 10 | PCA | Output dimensions, subsampling, and coordinate storage format |
| 11 | Export | Supported export file formats |
| 12 | Storage | Directory hierarchy and physical file cleanup policies |

---

## 22. Conclusion
The API Service Contract is designed across 12 functional groups and covers all 61 Use Cases of the system.

The design ensures:
1. Every business group has corresponding API endpoints.
2. API resources map cleanly to the 21-table Database Schema.
3. Long-running computational tasks execute asynchronously.
4. Datasets, configurations, Experiments, and results are managed independently.
5. Large outputs are stored as Artifacts on drive `D:`.
6. Evaluation metrics and execution histories are fully traceable.
7. Capabilities missing from the core modules are explicitly identified for further development.

This is a design-level API Contract. Prior to implementation, data types, value domains, and response payloads must be synchronized with the actual core implementations—particularly for IP-DCA, Elbow Search, and Evaluation.