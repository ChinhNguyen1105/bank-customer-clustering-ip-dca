# SYSTEM ARCHITECTURE
**Backend and Frontend Architecture of the IP-DCA System**

---

## 1. Architecture Overview

### 1.1. Design Objectives
The system is organized in a modular manner to ensure scalability, maintainability, and independent development of each functional group.

Selected Architecture:
- **Backend:** Modular Monolith using FastAPI.
- **Frontend:** Feature-based Architecture using Next.js and TypeScript.
- **Database:** MySQL 8.0.
- **Communication:** REST API using JSON.
- **Storage:** Local File Storage.
`
Both the Backend and Frontend are organized into corresponding business modules. Each module is responsible for a specific functional group, making it easy to locate source code when developing, debugging, or extending the system.

### 1.2. Technology Stack

| Component | Technology | Role |
| :--- | :--- | :--- |
| **Backend Framework** | FastAPI | Building REST APIs |
| **Backend Language** | Python 3.12 | Business logic and algorithm execution |
| **ORM** | SQLAlchemy | Interacting with MySQL |
| **Data Validation** | Pydantic | Validating input and output data |
| **Database Migration** | Alembic | Managing database schema migrations |
| **Data Processing** | NumPy, Pandas, Joblib | Data processing, matrix computation, and pipeline serialization |
| **Machine Learning** | Scikit-learn | Preprocessing transformers, PCA projection, and clustering evaluation metrics |
| **Visualization & CLI** | Matplotlib, Seaborn, Tabulate | Visualizing clustering/elbow results and standalone CLI summaries |
| **Frontend Framework** | Next.js | Building the web application UI |
| **Frontend Language** | TypeScript | Developing type-safe user interfaces |
| **Styling** | Tailwind CSS | Styling and responsive layout design |
| **UI Components** | shadcn/ui | Providing reusable UI components |
| **API Client** | Axios | Communicating with the Backend |
| **Server State** | TanStack Query | Managing server data fetched from APIs |
| **Client State** | Zustand | Managing client-side UI state |
| **Form Validation** | React Hook Form, Zod | Managing and validating forms |
| **Charting** | Recharts | Rendering interactive charts on the Frontend |

### 1.3. Overall Architectural Model
The system follows a Client-Server model. The Frontend sends HTTP Requests to the Backend via REST APIs. The Backend processes business logic, interacts with the Database, executes algorithms, and manages data files.

```mermaid
flowchart TB
    U[User]

    subgraph FE["Frontend - Next.js"]
        UI[Pages and Layouts]
        F[Feature Modules]
        API[API Client - Axios]
        STATE[TanStack Query / Zustand]
    end

    subgraph BE["Backend - FastAPI"]
        ROUTER[API Routers]
        SERVICE[Business Services]
        ALG[IP-DCA and Data Mining Algorithms]
        WORKER[Background Workers]
        STORAGE[Storage Management]
    end

    DB[(MySQL 8.0)]
    FS[(Local File Storage)]

    U --> UI
    UI --> F
    F --> API
    F --> STATE
    API -->|REST API / JSON| ROUTER
    ROUTER --> SERVICE
    SERVICE --> ALG
    SERVICE --> WORKER
    SERVICE --> DB
    SERVICE --> STORAGE
    ALG --> STORAGE
    STORAGE --> FS
    WORKER --> DB
    WORKER --> FS
```

---

## 2. Backend Architecture

### 2.1. Selected Architecture
The Backend adopts a Modular Monolith architecture built with FastAPI.

The entire Backend is deployed as a unified application divided into domain-specific business modules. Each module handles a distinct group of responsibilities.

This model fits the system scale because:
- It is simpler to deploy and manage than a Microservices architecture.
- Modules can share the same Database and system resources.
- Each business domain can be tested and maintained independently.
- Capabilities can be extended without overhauling the overall Backend structure.
- It integrates seamlessly with Python-based data mining and optimization algorithms.

### 2.2. Backend Directory Structure

```text
backend/
│
├── app/
│   ├── main.py
│   │
│   ├── core/
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── exceptions.py
│   │   └── logging.py
│   │
│   ├── shared/
│   │   ├── schemas/
│   │   │   ├── response.py
│   │   │   └── pagination.py
│   │   │
│   │   ├── dependencies/
│   │   │   └── common.py
│   │   │
│   │   └── utils/
│   │       ├── file_utils.py
│   │       └── validation.py
│   │
│   ├── modules/
│   │   ├── datasets/
│   │   ├── preprocessing/
│   │   ├── algorithm_documentation/
│   │   ├── experiments/
│   │   ├── elbow/
│   │   ├── evaluation/
│   │   ├── visualization/
│   │   ├── comparison/
│   │   ├── sensitivity/
│   │   ├── cluster_analysis/
│   │   ├── artifacts/
│   │   └── privacy/
│   │
│   ├── algorithms/
│   │   ├── __init__.py
│   │   ├── benchmark_data.py
│   │   ├── feature_selection.py
│   │   ├── elbow_dca.py
│   │   ├── evaluate_dca.py
│   │   ├── compare.py
│   │   └── model/
│   │       ├── __init__.py
│   │       ├── dca.py
│   │       ├── kmeans.py
│   │       └── fcm.py
│   │
│   ├── workers/
│   │   ├── job_manager.py
│   │   └── experiment_worker.py
│   │
│   └── storage/
│       ├── local_storage.py
│       └── artifact_storage.py
│
├── tests/
│
├── requirements.txt
└── .env
```

### 2.3. Component Responsibilities

| Component | Responsibility |
| :--- | :--- |
| `main.py` | Initializes the FastAPI application and registers API Routers |
| `core/` | Contains system configuration, Database connection, Exception handling, and Logging |
| `shared/` | Contains cross-module schemas, dependencies, and utilities |
| `modules/` | Contains the business modules of the system |
| `algorithms/` | Contains implementations of data mining and clustering algorithms |
| `workers/` | Manages and executes background computational tasks |
| `storage/` | Manages reading, writing, and storing physical data files |
| `tests/` | Contains unit and integration tests for the Backend |

### 2.4. Internal Structure of a Business Module
Each module is organized by processing responsibility. Example for the `datasets` module:

```text
modules/
└── datasets/
    ├── __init__.py
    ├── router.py
    ├── schemas.py
    ├── models.py
    ├── service.py
    └── repository.py
```

| File | Responsibility |
| :--- | :--- |
| `router.py` | Defines API Endpoints and receives HTTP Requests |
| `schemas.py` | Defines Request and Response Schemas using Pydantic |
| `models.py` | Defines Database Models using SQLAlchemy |
| `service.py` | Implements business logic and orchestration for the module |
| `repository.py` | Executes database queries and persistence operations |

Not every module is required to include all files listed above. For modules with straightforward business logic, database queries may be executed directly within `service.py` to avoid unnecessary abstraction layers.

### 2.5. Business Module Breakdown

| Module | Primary Functionality |
| :--- | :--- |
| `datasets` | Upload, read, validate, and manage Datasets |
| `preprocessing` | Preprocess data, handle missing values, encode categorical features, and scale features |
| `algorithm_documentation` | Manage documentation, formulas, and parameter specifications of supported algorithms (`IP_DCA`, `KMEANS`, `FCM`) |
| `experiments` | Create, execute, and manage IP-DCA clustering experiments |
| `elbow` | Execute Elbow Search (`elbow_dca.py`) to determine optimal cluster counts |
| `evaluation` | Compute clustering quality evaluation metrics (`evaluate_dca.py`) |
| `visualization` | Generate PCA projections, cluster distributions, and visualization payloads |
| `comparison` | Compare clustering results across `IP_DCA`, `KMEANS`, and `FCM` (`compare.py`) |
| `sensitivity` | Perform sensitivity analysis on IP-DCA hyperparameters and initialization strategies |
| `cluster_analysis` | Analyze characteristics and interpret customer clusters |
| `artifacts` | Manage and export results, charts, and reports |
| `privacy` | Validate and handle sensitive customer data requirements |

> **Note:** The `modules/algorithm_documentation` module handles API operations and technical metadata documentation, whereas `app/algorithms/` contains the mathematical algorithm models (`model/dca.py`, `model/kmeans.py`, `model/fcm.py`) and reusable data-mining pipelines (`benchmark_data.py`, `feature_selection.py`, `elbow_dca.py`, `evaluate_dca.py`, `compare.py`). These two components serve distinct responsibilities.

### 2.6. Request Processing Flow
An incoming Frontend request is processed through the following flow:
1. The Router receives the HTTP Request and validates input payloads via Pydantic Schemas.
2. The Service executes business logic.
3. The Service calls the Repository to query or persist Database records when required.
4. The Service invokes Algorithm modules or Workers to perform computational tasks.
5. Results are aggregated and returned via Response Schemas.

```mermaid
flowchart TD
    A[HTTP Request] --> B[Router]
    B --> C[Schema Validation]
    C --> D[Service]
    D --> E{Operation Type}
    E -->|Database| F[Repository]
    E -->|Algorithm| G[Algorithm Module]
    E -->|Long-running Task| H[Worker]
    F --> I[Result]
    G --> I
    H --> I
    I --> J[Response Schema]
    J --> K[HTTP Response]
```

### 2.7. Background Task Execution
Tasks such as IP-DCA, Elbow Search, Algorithm Comparison, and Sensitivity Analysis can require substantial computation time.

Accordingly, the Backend uses a Background Worker mechanism to decouple algorithm execution from the HTTP Request lifecycle.

**Execution Flow:**
1. The Frontend submits a request to launch a task.
2. The Backend creates an Experiment or Job record with status `PENDING`.
3. The Backend submits the task to a Worker for execution.
4. The Worker updates execution status and progress throughout processing.
5. The Frontend periodically polls the status endpoint to monitor progress.
6. Upon completion, results are persisted and the status is updated.

**Task Statuses:**
- `PENDING`: Queued and waiting for execution.
- `RUNNING`: Currently executing.
- `COMPLETED`: Finished successfully.
- `FAILED`: Execution failed.
- `CANCELLED`: Cancelled by user request.

In the initial phase, `ProcessPoolExecutor` may be used to run computational tasks in isolated processes. Task cancellation must be designed to propagate cancellation signals directly into the running algorithm rather than merely updating the Database status.

---

## 3. Frontend Architecture

### 3.1. Selected Architecture
The Frontend adopts a Feature-based Architecture combined with Next.js App Router and TypeScript.

Source code is organized around business features rather than grouping all components, API calls, and business logic into global shared folders.

Each Feature encapsulates all elements required to implement a specific capability, including APIs, Components, Hooks, Types, Schemas, and Utilities.

**Benefits:**
- Easier code navigation and maintenance.
- Reduced coupling between independent features.
- Enables relatively independent development of individual features.
- Facilitates reuse of common UI components.
- Simplifies scaling as new features are added.

### 3.2. Frontend Directory Structure

```text
frontend/
│
├── src/
│   │
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   │
│   │   └── (dashboard)/
│   │       ├── layout.tsx
│   │       ├── datasets/
│   │       │   └── page.tsx
│   │       ├── preprocessing/
│   │       │   └── page.tsx
│   │       ├── algorithms/
│   │       │   └── page.tsx
│   │       ├── experiments/
│   │       │   └── page.tsx
│   │       ├── elbow/
│   │       │   └── page.tsx
│   │       ├── evaluation/
│   │       │   └── page.tsx
│   │       ├── visualization/
│   │       │   └── page.tsx
│   │       ├── comparison/
│   │       │   └── page.tsx
│   │       ├── sensitivity/
│   │       │   └── page.tsx
│   │       ├── cluster-analysis/
│   │       │   └── page.tsx
│   │       ├── artifacts/
│   │       │   └── page.tsx
│   │       └── privacy/
│   │           └── page.tsx
│   │
│   ├── features/
│   │   ├── datasets/
│   │   ├── preprocessing/
│   │   ├── algorithms/
│   │   ├── experiments/
│   │   ├── elbow/
│   │   ├── evaluation/
│   │   ├── visualization/
│   │   ├── comparison/
│   │   ├── sensitivity/
│   │   ├── cluster-analysis/
│   │   ├── artifacts/
│   │   └── privacy/
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── common/
│   │   ├── charts/
│   │   └── tables/
│   │
│   ├── lib/
│   │   ├── api/
│   │   │   ├── axios.ts
│   │   │   └── endpoints.ts
│   │   └── utils.ts
│   │
│   ├── stores/
│   ├── hooks/
│   ├── types/
│   └── constants/
│
├── public/
└── package.json
```

### 3.3. Component Responsibilities

| Component | Responsibility |
| :--- | :--- |
| `app/` | Manages routing, layouts, and application pages |
| `features/` | Contains domain-specific business features |
| `components/` | Contains reusable shared UI components |
| `lib/` | Contains configuration and third-party library integrations |
| `stores/` | Manages shared client-side UI state |
| `hooks/` | Contains shared custom React hooks |
| `types/` | Contains shared TypeScript types and interfaces |
| `constants/` | Contains shared application constants |

### 3.4. Internal Structure of a Feature
Example for the `experiments` feature:

```text
features/
└── experiments/
    ├── api/
    │   └── experiment.api.ts
    │
    ├── components/
    │   ├── ExperimentForm.tsx
    │   ├── ExperimentTable.tsx
    │   ├── ExperimentDetail.tsx
    │   └── ExperimentProgress.tsx
    │
    ├── hooks/
    │   ├── useExperiments.ts
    │   └── useExperimentProgress.ts
    │
    ├── types/
    │   └── experiment.types.ts
    │
    ├── schemas/
    │   └── experiment.schema.ts
    │
    └── utils/
        └── experiment.utils.ts
```

| Component | Responsibility |
| :--- | :--- |
| `api/` | Defines functions for invoking Backend APIs |
| `components/` | Contains UI components specific to the Feature |
| `hooks/` | Contains custom hooks and TanStack Query data-fetching logic |
| `types/` | Defines TypeScript data types |
| `schemas/` | Validates form inputs using Zod |
| `utils/` | Contains feature-specific utility functions |

### 3.5. Feature Breakdown

| Feature | Primary Functionality |
| :--- | :--- |
| `datasets` | UI for uploading and managing Datasets |
| `preprocessing` | Configuring and executing data preprocessing |
| `algorithms` | Displaying algorithm documentation and parameter configurations |
| `experiments` | Creating, running, and managing clustering experiments |
| `elbow` | UI for executing and inspecting Elbow Search |
| `evaluation` | Displaying clustering evaluation metrics |
| `visualization` | Rendering charts and clustering visualizations |
| `comparison` | Comparing results across multiple clustering algorithms |
| `sensitivity` | UI for hyperparameter sensitivity analysis |
| `cluster-analysis` | Profiling and interpreting customer clusters |
| `artifacts` | Managing and downloading output files and reports |
| `privacy` | UI for validating and anonymizing sensitive data |

### 3.6. Page and Component Organization Principles
Pages inside `app/` are primarily responsible for defining routes, connecting Layouts, and rendering the corresponding Feature entry component.

Full business logic, direct API calls, and data transformations should not be placed directly inside Page files.

Example:
```tsx
// app/(dashboard)/experiments/page.tsx

import { ExperimentPage } from "@/features/experiments/components/ExperimentPage";

export default function Page() {
  return <ExperimentPage/>;
}
```

Feature components handle UI rendering and user interactions, while API invocation and state caching are encapsulated within `api/` and `hooks/`.

---

## 4. Backend and Frontend Integration Rules

### 4.1. Communication Principles
The Backend and Frontend communicate via REST APIs:
- The Backend uses FastAPI to expose RESTful endpoints.
- The Frontend uses Axios to send HTTP Requests.
- Exchanged payloads use JSON format.
- APIs are organized around business resources.
- All endpoints use the `/api/ip-dca` prefix.

### 4.2. Module Mapping Between Backend and Frontend

| Business Domain | Backend Module | Frontend Feature |
| :--- | :--- | :--- |
| **Dataset Management** | `datasets` | `datasets` |
| **Preprocessing** | `preprocessing` | `preprocessing` |
| **Algorithm Management** | `algorithm_documentation` | `algorithms` |
| **Experiment Management** | `experiments` | `experiments` |
| **Elbow Search** | `elbow` | `elbow` |
| **Evaluation** | `evaluation` | `evaluation` |
| **Visualization** | `visualization` | `visualization` |
| **Algorithm Comparison** | `comparison` | `comparison` |
| **Sensitivity Analysis** | `sensitivity` | `sensitivity` |
| **Cluster Analysis** | `cluster_analysis` | `cluster-analysis` |
| **Artifact Management** | `artifacts` | `artifacts` |
| **Privacy Management** | `privacy` | `privacy` |

### 4.3. Sample Communication Flow
Example: A user creates an Experiment to run IP-DCA clustering.
1. The user enters algorithm parameters on the Next.js interface.
2. The Frontend validates form inputs using React Hook Form and Zod.
3. The Frontend sends the request via Axios.
4. FastAPI receives the Request and validates the payload using Pydantic.
5. The `experiments` module processes business rules and creates the Experiment record.
6. A Background Worker executes the IP-DCA algorithm.
7. The Backend updates execution status, progress, and final results.
8. The Frontend uses TanStack Query to poll progress and retrieve results.
9. The UI renders summary metrics and clustering visualizations.

---

## 5. Design and Maintenance Principles

### 5.1. Backend Principles
1. Each module is responsible for a specific business domain.
2. Keep complex business logic out of API Routers.
3. Decouple algorithm implementations from FastAPI and HTTP transport concerns.
4. Avoid direct access to internal structures of other modules unless necessary.
5. Place cross-cutting utilities and configurations in `core/` and `shared/`.
6. Execute long-running computational tasks using background workers.
7. Maintain targeted unit and integration tests for each module.

### 5.2. Frontend Principles
1. Each Feature is responsible for a cohesive business capability.
2. Avoid placing all processing logic inside Pages or presentational Components.
3. Centralize and reuse the configured API Client.
4. Use TanStack Query to manage server state fetched from the Backend.
5. Use Zustand strictly for client-side UI state shared across multiple components.
6. Place reusable generic UI components inside `components/`.
7. Keep domain-specific Types and Schemas inside their respective Feature folders.

### 5.3. Naming Conventions

| Element | Convention | Example |
| :--- | :--- | :--- |
| **Python file** | `snake_case` | `experiment_service.py` |
| **Python function** | `snake_case` | `create_experiment()` |
| **Python variable** | `snake_case` | `experiment_id` |
| **Python class** | `PascalCase` | `ExperimentService` |
| **Python constant** | `UPPER_SNAKE_CASE` | `MAX_ITERATIONS` |
| **React Component** | `PascalCase` | `ExperimentForm.tsx` |
| **TypeScript function** | `camelCase` | `createExperiment()` |
| **TypeScript variable** | `camelCase` | `experimentId` |
| **TypeScript type/interface** | `PascalCase` | `ExperimentResponse` |
| **Database table/column** | `snake_case` | `tbl_experiments`, `created_at` |
| **API endpoint** | `lowercase, plural nouns` | `/experiments` |

---

## 6. Implementation Roadmap
Implementation is structured in phased stages so that each stage can be completed and verified before moving to the next functional group.

| Stage | Scope |
| :---: | :--- |
| **1** | Initialize FastAPI Backend, Next.js Frontend, Database configuration, and API Client |
| **2** | Build Dataset Management |
| **3** | Build Preprocessing |
| **4** | Integrate IP-DCA and Experiment Management |
| **5** | Build Elbow Search |
| **6** | Build Evaluation and Visualization |
| **7** | Build Algorithm Comparison |
| **8** | Build Sensitivity Analysis |
| **9** | Build Cluster Analysis |
| **10** | Build Artifact Management and Privacy |

---

## 7. Conclusion
The system adopts a **Modular Monolith** architecture for the Backend and a **Feature-based Architecture** for the Frontend.

The Backend leverages FastAPI, organized into domain business modules that cleanly separate API routing, business orchestration, algorithm execution, and data storage.

The Frontend leverages Next.js and TypeScript, organized into Features aligned with the system's functional domains. Each Feature encapsulates its UI components, API clients, hooks, types, and validation schemas.

Both layers communicate over REST APIs, ensuring consistency throughout development.

Choosing these two architectures provides a clear structure that is easy to test, maintain, and scale with future capabilities without introducing the operational overhead of a complex Microservices deployment.