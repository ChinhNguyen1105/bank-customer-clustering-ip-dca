# SERVICE CONTRACT – BANK CUSTOMER CLUSTERING SYSTEM USING IP-DCA

> **Version:** `1.0`  
> **Scope:** Backend Business Services and Core Algorithm Integration  
> **Design Basis:** 61 Use Cases, `app/algorithms/model/dca.py`, `app/algorithms/model/kmeans.py`, `app/algorithms/model/fcm.py`, `app/algorithms/benchmark_data.py`, `app/algorithms/feature_selection.py`, `app/algorithms/elbow_dca.py`, `app/algorithms/evaluate_dca.py`, `app/algorithms/compare.py`

---

## Table of Contents

- [1. Purpose](#1-purpose)
- [2. Design Principles](#2-design-principles)
- [3. Service Catalog](#3-service-catalog)
- [4. Service Contract Specifications](#4-service-contract-specifications)
  - [4.1. DatasetService](#41-datasetservice)
  - [4.2. PreprocessingService](#42-preprocessingservice)
  - [4.3. AlgorithmDocumentationService](#43-algorithmdocumentationservice)
  - [4.4. ClusteringService](#44-clusteringservice)
  - [4.5. ElbowSearchService](#45-elbowsearchservice)
  - [4.6. EvaluationService](#46-evaluationservice)
  - [4.7. VisualizationService](#47-visualizationservice)
  - [4.8. AlgorithmComparisonService](#48-algorithmcomparisonservice)
  - [4.9. SensitivityAnalysisService](#49-sensitivityanalysisservice)
  - [4.10. ClusterAnalysisService](#410-clusteranalysisservice)
  - [4.11. ExperimentService](#411-experimentservice)
  - [4.12. DataPrivacyService](#412-dataprivacyservice)
- [5. Common Contract](#5-common-contract)
  - [5.1. ValidationResult](#51-validationresult)
  - [5.2. ExecutionStatus](#52-executionstatus)
  - [5.3. ProcessingResult](#53-processingresult)
  - [5.4. ExportResult](#54-exportresult)
  - [5.5. Error Contract](#55-error-contract)
- [6. Inter-Service Relationships](#6-inter-service-relationships)
- [7. Service-to-Core Integration Conventions](#7-service-to-core-integration-conventions)
- [8. Data Storage Principles](#8-data-storage-principles)
- [9. Implementation Scope by Core Readiness](#9-implementation-scope-by-core-readiness)
- [10. Conclusion](#10-conclusion)

---

## 1. Purpose

This document defines the system Services, their business responsibilities, processing operations, input data, output data, and inter-service relationships.

The Service Contract serves as the foundation for:

- Designing the API Contract.
- Designing the database schema.
- Structuring the Backend architecture.
- Integrating clustering algorithms.
- Unit and integration testing each business domain independently.
- Ensuring all capabilities across the 61 Use Cases are implemented consistently.

---

## 2. Design Principles

1. Each Service is responsible for a cohesive group of related business operations.
2. Services do not directly handle HTTP Requests or HTTP Responses.
3. Core Algorithms handle mathematical computation only; Services handle business orchestration.
4. Services communicate using standardized, structured data contracts.
5. Large artifacts such as datasets, labels, membership matrices, and charts are stored as files where appropriate; the database stores metadata and file paths.
6. Long-running computational tasks execute asynchronously.
7. Services must validate data integrity before invoking Core Algorithms.
8. Customer datasets are never assumed to have ground-truth labels by default; labeled and unlabeled modes must be explicitly distinguished.

---

## 3. Service Catalog

| No. | Service | Primary Responsibility | Use Cases |
| :---: | :--- | :--- | :--- |
| `1` | `DatasetService` | Dataset management | `UC01–UC06` |
| `2` | `PreprocessingService` | Data preprocessing and feature selection | `UC37–UC43` |
| `3` | `AlgorithmDocumentationService` | Algorithm documentation and technical metadata | `UC33–UC36` |
| `4` | `ClusteringService` | IP-DCA algorithm execution | `UC07–UC12` |
| `5` | `ElbowSearchService` | Optimal cluster count (K) search | `UC13–UC16` |
| `6` | `EvaluationService` | Clustering quality evaluation | `UC17–UC21`, `UC48` |
| `7` | `VisualizationService` | Result visualization data | `UC22–UC26` |
| `8` | `AlgorithmComparisonService` | Cross-algorithm comparison | `UC44–UC47` |
| `9` | `SensitivityAnalysisService` | Parameter sensitivity and initialization analysis | `UC49–UC53` |
| `10` | `ClusterAnalysisService` | Cluster profiling and interpretation | `UC54–UC58` |
| `11` | `ExperimentService` | Experiment lifecycle management and result export | `UC27–UC32` |
| `12` | `DataPrivacyService` | Customer data privacy and retention management | `UC59–UC61` |

> **Note:** These represent logical business boundaries. Each Service does not necessarily correspond to a standalone microservice or separate deployment unit.

---

## 4. Service Contract Specifications

### 4.1. DatasetService

> **Purpose:** Manage datasets uploaded and used within the system.  
> **Use Cases:** `UC01–UC06`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `uploadDataset` | `File`, `metadata` | `Dataset` |
| `getDataset` | `datasetId` | `Dataset` |
| `getDatasetPreview` | `datasetId`, `limit` | `Preview` |
| `validateDataset` | `datasetId`, `validationOptions` | `ValidationReport` |
| `updateDataset` | `datasetId`, `metadata` | `Dataset` |
| `deleteDataset` | `datasetId` | `DeleteResult` |
| `listDatasets` | `filters`, `pagination` | `DatasetList` |

#### Input Contract

**`UploadDatasetRequest`**

- `file`: `File`
- `hasHeader`: `Boolean`
- `delimiter`: `String` *(Optional, default: `,`)*
- `encoding`: `String` *(Optional, default: `utf-8`)*
- `description`: `String` *(Optional)*
- `targetColumn`: `String` *(Optional)*
- `includeTarget`: `Boolean`
- `datasetName`: `String` *(Optional)*

#### Output Contract

**`Dataset`**

- `id`: `Integer`
- `name`: `String`
- `originalFileName`: `String`
- `filePath`: `String`
- `fileFormat`: `String`
- `fileSize`: `Integer`
- `description`: `String` *(Optional)*
- `delimiter`: `String`
- `encoding`: `String`
- `rowCount`: `Integer` *(Optional)*
- `columnCount`: `Integer` *(Optional)*
- `hasHeader`: `Boolean`
- `columns`: `Array`
- `hasTarget`: `Boolean`
- `targetColumn`: `String` *(Optional)*
- `status`: `String` (`UPLOADED`, `VALIDATING`, `READY`, `INVALID`, `DELETED`)
- `createdAt`: `DateTime`

#### Business Rules

- Accept only file formats supported by the system.
- Verify that the uploaded file is readable.
- Store datasets in the configured data directory on drive `D:`.
- Do not assume the last column is the target label by default.
- Default `delimiter` to `,` and `encoding` to `utf-8` when omitted.
- Only Datasets with `READY` status may be used for clustering.
- Prevent deletion of datasets referenced by active experiments until dependent relationships are resolved.
- Metadata deletion and physical file deletion must be synchronized or backed by rollback mechanisms on failure.

#### Core Integration

Uses (`app/algorithms/benchmark_data.py`):

- `load_csv_file()` / `load_csv_file_with_feature_names()`
- `_parse_csv_content()`
- `_is_identifier_column()`, `_is_missing()`, and `_as_float()` for column profiling and validation.

> **Status:** Core CSV parsing, identifier detection, and numeric/missing-value profiling in `benchmark_data.py` are directly reused by `DatasetService` alongside service-layer upload, preview, validation report persistence, and local storage management.

---

### 4.2. PreprocessingService

> **Purpose:** Prepare input data suitable for clustering algorithms.  
> **Use Cases:** `UC37–UC43`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `getAvailableFeatures` | `datasetId` | `FeatureList` |
| `rankFeaturesByPCA` | `datasetId`, `varianceThreshold` | `FeatureRankingReport` |
| `configurePreprocessing` | `datasetId`, `config` | `PreprocessingConfig` |
| `handleMissingValues` | `datasetId`, `strategy` | `ProcessingResult` |
| `handleOutliers` | `datasetId`, `strategy` | `ProcessingResult` |
| `encodeCategoricalFeatures` | `datasetId`, `config` | `ProcessingResult` |
| `normalizeFeatures` | `datasetId`, `method` | `ProcessingResult` |
| `previewProcessedDataset` | `datasetId`, `config` | `DatasetPreview` |
| `savePreprocessingConfig` | `datasetId`, `config` | `PreprocessingConfig` |
| `executePreprocessing` | `datasetId`, `config` | `ProcessedDataset` |

#### Input Contract

**`PreprocessingConfig`**

- `selectedFeatures`: `Array<String>`
- `excludedFeatures`: `Array<String>`
- `missingValueStrategy`: `Object`
- `outlierStrategy`: `Object`
- `categoricalEncoding`: `String`
- `normalizationMethod`: `String`
- `targetColumn`: `String` *(Optional)*
- `includeTarget`: `Boolean`

#### Output Contract

**`ProcessedDataset`**

- `datasetId`: `Integer`
- `preprocessingConfigId`: `Integer`
- `filePath`: `String`
- `rowCount`: `Integer`
- `featureCount`: `Integer`
- `featureNames`: `Array<String>`
- `processingSummary`: `Object`
- `status`: `String`

**`ProcessingSummary`**

- `missingValuesHandled`: `Integer`
- `outliersHandled`: `Integer`
- `categoricalFeaturesEncoded`: `Integer`
- `numericalFeaturesNormalized`: `Integer`
- `removedFeatures`: `Array<String>`
- `warnings`: `Array<String>`

#### Business Rules

- Include only features explicitly selected by the user.
- Exclude or process identifier columns according to configuration rather than relying solely on column names.
- Allow configurable missing value imputation strategies.
- Allow configurable outlier handling strategies.
- Encode categorical features prior to passing data into clustering algorithms.
- Scale numerical features using the chosen normalization method.
- Persist preprocessing configurations for reuse and reproducibility.
- Maintain mapping between original feature names and transformed feature names.

#### Core Integration

Uses (`app/algorithms/benchmark_data.py` & `app/algorithms/feature_selection.py`):

- `load_csv_file_with_feature_names()`
- `_is_identifier_column()`, `_is_missing()`, `_as_float()`
- `rank_features_by_pca()`, `rank_feature_groups_by_pca()`, `apply_feature_subset()`
- `ColumnTransformer`, `OneHotEncoder`, `SimpleImputer`, `MinMaxScaler`

> **Status:** Core missing-value detection, identifier detection, categorical encoding, `MinMaxScaler`, and variance-weighted PCA feature ranking (`feature_selection.py`) are integrated directly into `PreprocessingService`, complemented by service-layer IQR outlier handling, preview, row-mapping tracking, and `joblib` pipeline persistence.

---

### 4.3. AlgorithmDocumentationService

> **Purpose:** Provide technical documentation and mathematical metadata for IP-DCA and supported baseline clustering algorithms (`K-Means`, `Fuzzy C-Means`).  
> **Use Cases:** `UC33–UC36`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `getAlgorithmDocumentation` | `algorithmId` | `Documentation` |
| `getObjectiveFunction` | `algorithmId` | `ObjectiveFunction` |
| `getUpdateProcess` | `algorithmId` | `UpdateProcess` |
| `getAlgorithmParameters` | `algorithmId` | `ParameterList` |

#### Output Contract

**`AlgorithmDocumentation`**

- `algorithmId`: `String`
- `algorithmName`: `String`
- `description`: `String`
- `objectiveFunction`: `String`
- `updateProcess`: `Array`
- `parameters`: `Array`
- `references`: `Array`

**`AlgorithmParameter`**

- `name`: `String`
- `dataType`: `String`
- `defaultValue`: `Any`
- `minValue`: `Number` *(Optional)*
- `maxValue`: `Number` *(Optional)*
- `description`: `String`

#### Business Rules

- Algorithm documentation must stay aligned with the deployed IP-DCA implementation.
- Objective function formulas must accurately reflect the codebase.
- Parameters must include descriptions, data types, and valid ranges.
- Academic references must be clearly maintained.

#### Core Integration

Derives technical specifications from `app/algorithms/model/` and `app/algorithms/compare.py`:

- `app/algorithms/model/dca.py`: `ip_dca()`, `_ip_dca_single()`, `_step()`, `mssc_objective()`, `hard_mssc_objective()`, `penalty()`, `penalized_objective()`
- `app/algorithms/model/kmeans.py`: `kmeans()`, `kmeans_objective()`, `run_kmeans_multi_init()`
- `app/algorithms/model/fcm.py`: `fuzzy_c_means()`, `fcm_objective()`, `hard_mssc_objective()`, `run_fcm_multi_init()`

> **Status:** Synchronized across `IP_DCA`, `KMEANS`, and `FCM` with exact formulas, update procedures, and parameter defaults from `app/algorithms/model/`.

---

### 4.4. ClusteringService

> **Purpose:** Orchestrate execution of the IP-DCA algorithm on preprocessed datasets.  
> **Use Cases:** `UC07–UC12`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `validateClusteringConfig` | `config` | `ValidationResult` |
| `createClusteringTask` | `datasetId`, `config` | `ExperimentTask` |
| `executeClustering` | `taskId` | `ClusteringResult` |
| `getExecutionStatus` | `taskId` | `ExecutionStatus` |
| `cancelExecution` | `taskId` | `CancellationResult` |
| `getClusteringResult` | `taskId` | `ClusteringResult` |

#### Input Contract

**`ClusteringConfig`**

- `nClusters`: `Integer`
- `t`: `Number`
- `maxIter`: `Integer`
- `tol`: `Number`
- `randomState`: `Integer`
- `nInit`: `Integer`
- `vnsInit`: `Boolean`

**`ClusteringRequest`**

- `datasetId`: `Integer`
- `preprocessingConfigId`: `Integer` *(Optional)*
- `config`: `ClusteringConfig`

#### Output Contract

**`ClusteringResult`**

- `experimentId`: `Integer`
- `status`: `String`
- `nClusters`: `Integer`
- `labels`: `Array<Integer>`
- `centers`: `Array<Array<Number>>`
- `memberships`: `Array<Array<Number>>`
- `objectiveHistory`: `Array<Number>`
- `mssc`: `Number`
- `hardMssc`: `Number`
- `penalty`: `Number`
- `normalizedPenalty`: `Number`
- `penalizedObjective`: `Number`
- `rho`: `Number`
- `rhoReductionSteps`: `Integer`
- `iterations`: `Integer`
- `runtimeSeconds`: `Number`
- `vnsInit`: `Boolean`

#### Progress Contract

**`ExecutionProgress`**

- `taskId`: `Integer`
- `status`: `String`
- `completedInitializations`: `Integer`
- `totalInitializations`: `Integer`
- `progressPercentage`: `Number`
- `currentMessage`: `String`

#### Business Rules

- Dataset must exist and pass validation.
- Input features must be numeric and compatible with IP-DCA.
- `nClusters` must be valid relative to the sample count.
- `maxIter` and `nInit` must be positive integers.
- `tol` must be greater than `0`.
- `randomState` is used to guarantee reproducibility.
- Cancellation is allowed only for running tasks with active cancellation support.
- Execution states and outputs must be persisted.
- When multiple initializations are executed, the best solution selection criterion must be explicitly defined.

#### Core Integration

Calls (`app/algorithms/model/dca.py`):

- `ip_dca(X, n_clusters, t, max_iter, tol, random_state, n_init, vns_init, progress_callback, initialization_callback)`

Related core functions:

- `_ip_dca_single()`
- `_kmeans_plus_plus_init()`
- `_vns_initialization()`
- `_step()`

> **Status:** Core `model/dca.py` provides `ip_dca()` with progress and per-initialization callbacks; async worker orchestration, per-initialization persistence, state tracking, and cancellation are integrated at the Service layer.

---

### 4.5. ElbowSearchService

> **Purpose:** Determine the optimal number of clusters (K) using the Elbow method combined with IP-DCA.  
> **Use Cases:** `UC13–UC16`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `configureElbowSearch` | `config` | `ElbowConfig` |
| `executeElbowSearch` | `datasetId`, `config` | `ElbowSearchTask` |
| `getElbowSearchStatus` | `searchId` | `ExecutionStatus` |
| `getElbowSearchResult` | `searchId` | `ElbowSearchResult` |
| `selectEstimatedK` | `searchId`, `selectedK` | `SelectionResult` |

#### Input Contract

**`ElbowConfig`**

- `minK`: `Integer`
- `maxK`: `Integer`
- `t`: `Number` *(Optional, default: `10.0`)*
- `tol`: `Number` *(Optional, default: `1e-6`)*
- `maxIter`: `Integer` *(Optional, default: `1000`)*
- `nInit`: `Integer`
- `vnsInit`: `Boolean` *(Optional, default: `true`)*
- `sampleSize`: `Integer` *(Optional)*
- `randomState`: `Integer`

#### Output Contract

**`ElbowSearchResult`**

- `searchId`: `Integer`
- `status`: `String`
- `estimatedK`: `Integer`
- `selectedK`: `Integer` *(Optional)*
- `objectiveType`: `String`
- `results`: `Array<ElbowKResult>`

**`ElbowKResult`**

- `k`: `Integer`
- `mssc`: `Number`
- `softMssc`: `Number`
- `hardMssc`: `Number`
- `penalty`: `Number`
- `normalizedPenalty`: `Number`
- `penalizedObjective`: `Number`
- `clustersFound`: `Integer`
- `iterations`: `Integer`
- `runtimeSeconds`: `Number`

#### Business Rules

- `minK` must be strictly less than `maxK`.
- Every `K` must be evaluated on the exact same dataset or subsampled subset.
- `K` must be valid relative to the sample count.
- The objective metric used to construct the Elbow curve must be explicitly specified.
- Automatically estimated `K` is advisory only; users may override it with a custom `K`.
- Results for every evaluated `K` must be persisted for charting and comparison.

#### Core Integration

Uses (`app/algorithms/elbow_dca.py` & `app/algorithms/model/dca.py`):

- `run_elbow_search()`
- `estimate_elbow_k()`
- `save_elbow_plot()`
- `ip_dca()`

> **Status:** Core `elbow_dca.py` supports multi-K IP-DCA search, elbow estimation, and headless chart rendering (`save_elbow_plot()`), integrated with async job persistence and K-selection in `ElbowSearchService`.

---

### 4.6. EvaluationService

> **Purpose:** Evaluate clustering quality using internal and external validation metrics.  
> **Use Cases:** `UC17–UC21`, `UC48`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `evaluateClustering` | `experimentId` | `EvaluationReport` |
| `calculateSilhouette` | `features`, `labels` | `MetricResult` |
| `calculateARI` | `trueLabels`, `predictedLabels` | `MetricResult` |
| `calculateMSSC` | `features`, `labels`, `centers` | `MetricResult` |
| `calculateDaviesBouldin` | `features`, `labels` | `MetricResult` |
| `getEvaluationReport` | `experimentId` | `EvaluationReport` |

#### Input Contract

**`EvaluationRequest`**

- `experimentId`: `Integer`
- `metrics`: `Array<String>`
- `sampleSize`: `Integer` *(Optional)*
- `randomState`: `Integer` *(Optional)*

#### Output Contract

**`EvaluationReport`**

- `experimentId`: `Integer`
- `silhouetteScore`: `Number` *(Optional)*
- `ariScore`: `Number` *(Optional)*
- `mssc`: `Number` *(Optional)*
- `hardMssc`: `Number` *(Optional)*
- `daviesBouldinIndex`: `Number` *(Optional)*
- `evaluatedSamples`: `Integer`
- `warnings`: `Array<String>`
- `createdAt`: `DateTime`

#### Business Rules

- Cluster labels must match the sample count.
- Silhouette Score is computed only when cluster count and sample count meet metric preconditions.
- ARI is computed only when ground-truth labels exist.
- Never substitute predicted labels for ground-truth labels.
- Davies-Bouldin Index is evaluated over the full feature matrix `X`, while Silhouette Score uses cluster-preserving subsampling (`sample_indices_preserving_clusters()`, default `2000` samples).
- Each metric must report computation status and warnings if unavailable.
- Clearly distinguish metrics computed over the full dataset versus a subsampled subset.

#### Core Integration

Uses (`app/algorithms/evaluate_dca.py`, `app/algorithms/benchmark_data.py`, `app/algorithms/model/dca.py`):

- `silhouette_score` with `sample_indices_preserving_clusters()` (`evaluate_dca.py` / `benchmark_data.py`).
- `davies_bouldin_score` on full `X` (`evaluate_dca.py`).
- `adjusted_rand_score` (`evaluate_dca.py`).
- `mssc_objective()` and `hard_mssc_objective()` (`model/dca.py`).

> **Status:** Silhouette, Davies-Bouldin Index, ARI, and Soft/Hard MSSC are all implemented in core and integrated into `EvaluationService` with ground-truth label resolution across `row_mapping.json`.

---

### 4.7. VisualizationService

> **Purpose:** Provide structured visualization data for clustering results.  
> **Use Cases:** `UC22–UC26`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `getClusterVisualization` | `experimentId` | `ClusterVisualization` |
| `generatePCA` | `experimentId`, `config` | `PCAResult` |
| `getClusterDistribution` | `experimentId` | `ClusterDistribution` |
| `comparePredictedTrueLabels` | `experimentId` | `LabelComparison` |
| `getClusterCenters` | `experimentId` | `ClusterCenters` |

#### Output Contract

**`PCAResult`**

- `experimentId`: `Integer`
- `explainedVarianceRatio`: `Array<Number>`
- `points`: `Array<PCADataPoint>`
- `centers`: `Array<PCADataPoint>`

**`PCADataPoint`**

- `x`: `Number`
- `y`: `Number`
- `clusterLabel`: `Integer`
- `trueLabel`: `String` *(Optional)*

**`ClusterDistribution`**

- `totalSamples`: `Integer`
- `clusters`: `Array<ClusterDistributionItem>`

**`ClusterDistributionItem`**

- `clusterId`: `Integer`
- `sampleCount`: `Integer`
- `percentage`: `Number`

**`ClusterCenters`**

- `featureNames`: `Array<String>`
- `centers`: `Array<Array<Number>>`

#### Business Rules

- PCA must use the exact dataset and clustering results of the target experiment.
- Maintain accurate mapping between data points and cluster labels.
- Enable comparison against ground-truth labels when available.
- Display cluster centers alongside corresponding feature names.
- Clearly indicate when PCA is computed on scaled/normalized features.
- Note that cluster centers projected into PCA space do not necessarily equal centroids computed in the original feature space.

#### Core Integration

Uses (`app/algorithms/evaluate_dca.py`, `app/algorithms/benchmark_data.py`, `app/algorithms/model/dca.py`):

- `save_pca_plot()` and PCA projection logic in `evaluate_dca.py`.
- `sample_indices_preserving_clusters()` from `benchmark_data.py` for scatter payload sampling.
- `labels`, `centers`, `memberships` from `model/dca.py`.

> **Status:** Core PCA projection and cluster-preserving sampling are integrated into `VisualizationService` to serve interactive JSON scatter payloads, cluster distributions, label comparisons, and cluster centers.

---

### 4.8. AlgorithmComparisonService

> **Purpose:** Benchmark IP-DCA against alternative clustering algorithms on the same dataset.  
> **Use Cases:** `UC44–UC47`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `getAvailableAlgorithms` | `None` | `AlgorithmList` |
| `configureComparison` | `config` | `ComparisonConfig` |
| `executeComparison` | `datasetId`, `config` | `ComparisonTask` |
| `getComparisonStatus` | `comparisonId` | `ExecutionStatus` |
| `getComparisonResults` | `comparisonId` | `ComparisonResult` |

#### Input Contract

**`ComparisonConfig`**

- `algorithms`: `Array<AlgorithmConfig>`
- `nClusters`: `Integer`
- `metrics`: `Array<String>`
- `randomState`: `Integer`
- `preprocessingConfigId`: `Integer` *(Optional)*

**`AlgorithmConfig`**

- `algorithmId`: `String`
- `parameters`: `Object`

*Example algorithms:*

- IP-DCA
- K-Means
- FCM
- Hierarchical Clustering

#### Output Contract

**`ComparisonResult`**

- `comparisonId`: `Integer`
- `status`: `String`
- `datasetId`: `Integer`
- `nClusters`: `Integer`
- `results`: `Array<AlgorithmComparisonItem>`

**`AlgorithmComparisonItem`**

- `algorithmId`: `String`
- `algorithmName`: `String`
- `silhouetteScore`: `Number` *(Optional)*
- `daviesBouldinIndex`: `Number` *(Optional)*
- `mssc`: `Number` *(Optional)*
- `ariScore`: `Number` *(Optional)*
- `clustersFound`: `Integer` *(Optional)*
- `runtimeSeconds`: `Number`
- `iterations`: `Integer` *(Optional)*
- `labelsPath`: `String`
- `status`: `String`

#### Business Rules

- All compared algorithms must execute on the exact same dataset and feature set.
- Cluster counts must be held consistent for fair benchmarking.
- Evaluate all algorithms using the same standardized suite of applicable metrics.
- Persist each algorithm's specific hyperparameter configuration.
- Do not directly compare mathematically distinct objective functions without explicit explanation.
- Persist runtime and execution status per algorithm.

#### Core Integration

Uses (`app/algorithms/compare.py` and `app/algorithms/model/`):

- `ip_dca()` (`app/algorithms/model/dca.py`)
- `run_kmeans_multi_init()` / `kmeans()` (`app/algorithms/model/kmeans.py`)
- `run_fcm_multi_init()` / `fuzzy_c_means()` (`app/algorithms/model/fcm.py`)
- `score_clustering()` (`app/algorithms/compare.py`) for unified `Hard MSSC`, `Silhouette`, `Davies-Bouldin`, and `ARI` evaluation.

> **Status:** `IP_DCA`, `KMEANS`, and `FCM` are fully implemented in `app/algorithms/` and orchestrated asynchronously by `AlgorithmComparisonService`.

---

### 4.9. SensitivityAnalysisService

> **Purpose:** Analyze the impact of hyperparameters and initialization strategies on clustering outcomes.  
> **Use Cases:** `UC49–UC53`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `configureSensitivityTest` | `config` | `SensitivityConfig` |
| `executeParameterSensitivity` | `datasetId`, `config` | `SensitivityTask` |
| `compareInitializationMethods` | `datasetId`, `config` | `InitializationComparison` |
| `getSensitivityResults` | `analysisId` | `SensitivityResult` |
| `generateSensitivityChart` | `analysisId` | `SensitivityChart` |

#### Input Contract

**`SensitivityConfig`**

- `parameters`: `Array<ParameterVariation>`
- `initializationMethods`: `Array<String>`
- `nClusters`: `Integer`
- `nRuns`: `Integer`
- `metrics`: `Array<String>`
- `randomState`: `Integer`

**`ParameterVariation`**

- `parameterName`: `String`
- `values`: `Array<Number>`

#### Output Contract

**`SensitivityResult`**

- `analysisId`: `Integer`
- `status`: `String`
- `parameterResults`: `Array<ParameterResult>`
- `initializationResults`: `Array<InitializationResult>`
- `summary`: `Object`

**`ParameterResult`**

- `parameterName`: `String`
- `parameterValue`: `Number`
- `meanMetric`: `Number`
- `standardDeviation`: `Number`
- `runtimeSeconds`: `Number`

#### Business Rules

- Explicitly identify which parameter is varied.
- Execute a deterministic number of trials per configuration.
- Record random seeds to ensure reproducibility.
- Hold all other hyperparameters constant when comparing initialization methods.
- Evaluate both clustering quality and solution stability across runs.
- Persist underlying numerical series for chart generation.

#### Core Integration

Can leverage (`app/algorithms/model/dca.py` & `app/algorithms/compare.py`):

- `ip_dca()` (`n_init`, `t`, `tol`, `max_iter`, `random_state`, `vns_init`)
- `score_clustering()` (`Hard MSSC`, `Silhouette`, `Davies-Bouldin`, `ARI`)
- `objective_history` and `penalized_objective`

> **Status:** Core `ip_dca()` and `score_clustering()` power `SensitivityAnalysisService` across parameter sweeps and initialization method comparisons (`KMEANS_PLUS_PLUS` vs `VNS`).

---

### 4.10. ClusterAnalysisService

> **Purpose:** Profile customer clusters and generate interpretable insights for banking operations.  
> **Use Cases:** `UC54–UC58`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `generateClusterProfiles` | `experimentId` | `ClusterProfileList` |
| `getClusterProfiles` | `experimentId` | `ClusterProfileList` |
| `interpretClusterCharacteristics` | `experimentId`, `clusterId` | `ClusterInterpretation` |
| `generateBusinessRecommendations` | `experimentId` | `RecommendationList` |
| `exportClusterAnalysisReport` | `experimentId`, `format` | `ExportResult` |

#### Input Contract

**`ClusterAnalysisRequest`**

- `experimentId`: `Integer`
- `features`: `Array<String>` *(Optional)*
- `aggregationMethods`: `Array<String>` *(Optional)*

#### Output Contract

**`ClusterProfile`**

- `clusterId`: `Integer`
- `sampleCount`: `Integer`
- `percentage`: `Number`
- `featureStatistics`: `Array<FeatureStatistic>`
- `characteristics`: `Array<String>`

**`FeatureStatistic`**

- `featureName`: `String`
- `mean`: `Number`
- `median`: `Number` *(Optional)*
- `min`: `Number` *(Optional)*
- `max`: `Number` *(Optional)*
- `standardDeviation`: `Number` *(Optional)*

**`ClusterInterpretation`**

- `clusterId`: `Integer`
- `title`: `String`
- `summary`: `String`
- `characteristics`: `Array<String>`
- `supportingStatistics`: `Array<FeatureStatistic>`

#### Business Rules

- Base all analysis strictly on observed dataset features and statistics.
- Never infer sensitive customer attributes.
- Back every analytical statement with supporting quantitative metrics.
- Clearly distinguish descriptive statistics, interpretations, and business recommendations.
- Business recommendations serve solely as decision-support suggestions, never automated customer actions.
- Clarify whether feature statistics are computed on raw unscaled values or preprocessed values.

#### Core Integration

No cluster profiling module was identified in the inspected core files.

This Service must combine:

- Original Dataset.
- Processed Dataset.
- Predicted Labels.
- Cluster Centers.
- Descriptive statistical aggregations.

> **Status:** Requires new implementation.

---

### 4.11. ExperimentService

> **Purpose:** Manage the lifecycle, execution history, and artifacts of clustering experiments.  
> **Use Cases:** `UC27–UC32`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `createExperiment` | `experimentConfig` | `Experiment` |
| `saveExperiment` | `experimentId` | `SaveResult` |
| `getExperimentHistory` | `filters`, `pagination` | `ExperimentList` |
| `getExperimentDetails` | `experimentId` | `ExperimentDetails` |
| `compareExperiments` | `experimentIds` | `ExperimentComparison` |
| `deleteExperiment` | `experimentId` | `DeleteResult` |
| `exportExperimentResults` | `experimentId`, `format` | `ExportResult` |

#### Input Contract

**`ExperimentConfig`**

- `datasetId`: `Integer`
- `preprocessingConfigId`: `Integer` *(Optional)*
- `algorithmId`: `String`
- `algorithmConfig`: `Object`
- `description`: `String` *(Optional)*

#### Output Contract

**`Experiment`**

- `id`: `Integer`
- `name`: `String`
- `datasetId`: `Integer`
- `algorithmId`: `String`
- `status`: `String`
- `config`: `Object`
- `resultPath`: `String` *(Optional)*
- `createdAt`: `DateTime`
- `completedAt`: `DateTime` *(Optional)*

**`Experiment Status`**

- `PENDING`
- `QUEUED`
- `RUNNING`
- `COMPLETED`
- `FAILED`
- `CANCELLING`
- `CANCELLED`

#### Business Rules

- Every experiment must reference a valid dataset.
- Persist both algorithm hyperparameters and preprocessing configurations.
- Completed experiments must link to persisted results.
- Failed experiments must record diagnostic error details.
- Prevent deletion of source datasets while dependent experiments exist.
- Verify dataset, feature, and configuration compatibility when comparing experiments.
- Maintain file paths and metadata for all generated result artifacts.

#### Core Integration

Coordinates outputs from `app/algorithms/`:

- `model/dca.py`
- `elbow_dca.py`
- `evaluate_dca.py`
- `compare.py`

> **Status:** Full experiment lifecycle management, telemetry callbacks, cross-experiment comparison (`score_clustering`), and export builders are implemented at the Backend Service layer.

---

### 4.12. DataPrivacyService

> **Purpose:** Enforce data privacy, anonymization, and retention policies for banking customer datasets.  
> **Use Cases:** `UC59–UC61`

#### Operations

| Operation | Input | Output |
| :--- | :--- | :--- |
| `anonymizeDataset` | `datasetId`, `config` | `AnonymizationResult` |
| `configureDataRetention` | `config` | `RetentionConfig` |
| `validateSensitiveFeatures` | `datasetId`, `features` | `SensitiveFeatureReport` |
| `applyRetentionPolicy` | `datasetId` | `RetentionResult` |

#### Input Contract

**`AnonymizationConfig`**

- `columnsToAnonymize`: `Array<String>`
- `method`: `String`
- `preserveMapping`: `Boolean`

**`RetentionConfig`**

- `retentionPeriodDays`: `Integer`
- `autoDelete`: `Boolean`
- `applyToDatasets`: `Boolean`
- `applyToExperiments`: `Boolean`

#### Output Contract

**`SensitiveFeatureReport`**

- `datasetId`: `Integer`
- `detectedFeatures`: `Array<String>`
- `warnings`: `Array<String>`
- `validationStatus`: `String`

#### Business Rules

- Detect direct identifiers and sensitive attributes.
- Allow anonymization or exclusion of unnecessary sensitive fields.
- Prohibit using direct identifiers as clustering features without valid business justification.
- Enforce clear data retention periods.
- Prevent automatic deletion of datasets or artifacts currently referenced by active tasks.
- Never use sensitive attributes to infer unsubstantiated customer traits or recommendations.

#### Core Integration

No privacy logic was identified in the inspected core modules.

> **Status:** Requires new implementation at the Backend and Data Processing layers.

---

## 5. Common Contract

Services must share standardized data structures to prevent duplicate definitions.

### 5.1. `ValidationResult`

- `isValid`: `Boolean`
- `errors`: `Array<ValidationError>`
- `warnings`: `Array<String>`

**`ValidationError`**

- `field`: `String`
- `code`: `String`
- `message`: `String`

### 5.2. `ExecutionStatus`

- `taskId`: `Integer`
- `status`: `String`
- `progressPercentage`: `Number`
- `startedAt`: `DateTime` *(Optional)*
- `completedAt`: `DateTime` *(Optional)*
- `error`: `Object` *(Optional)*

### 5.3. `ProcessingResult`

- `status`: `String`
- `inputFilePath`: `String`
- `outputFilePath`: `String`
- `rowsProcessed`: `Integer`
- `warnings`: `Array<String>`

### 5.4. `ExportResult`

- `fileName`: `String`
- `filePath`: `String`
- `fileFormat`: `String`
- `fileSize`: `Integer`
- `status`: `String`

### 5.5. Error Contract

Recommended business error codes:

| Error Code | Meaning |
| :--- | :--- |
| `DATASET_NOT_FOUND` | Dataset not found |
| `DATASET_INVALID` | Dataset is invalid |
| `UNSUPPORTED_FILE_FORMAT` | Unsupported file format |
| `INVALID_PREPROCESSING_CONFIG` | Invalid preprocessing configuration |
| `INVALID_ALGORITHM_CONFIG` | Invalid algorithm configuration |
| `INVALID_CLUSTER_COUNT` | Invalid number of clusters |
| `EXPERIMENT_NOT_FOUND` | Experiment not found |
| `TASK_ALREADY_COMPLETED` | Task has already completed |
| `TASK_CANNOT_BE_CANCELLED` | Task cannot be cancelled in its current state |
| `ALGORITHM_EXECUTION_FAILED` | Algorithm execution failed |
| `EVALUATION_FAILED` | Clustering evaluation failed |
| `RESULT_NOT_FOUND` | Result not found |
| `FILE_OPERATION_FAILED` | File operation failed |

---

## 6. Inter-Service Relationships

### Primary Business Workflow

1. `DatasetService` ingests and manages the dataset.
2. `DataPrivacyService` inspects columns and enforces privacy requirements.
3. `PreprocessingService` transforms and prepares features.
4. `ExperimentService` initializes the experiment and persists configurations.
5. `ClusteringService` executes IP-DCA or the selected clustering algorithm.
6. `EvaluationService` computes quality metrics on the clustering output.
7. `VisualizationService` prepares projection and distribution data.
8. `ClusterAnalysisService` profiles and interprets customer segments.
9. `ExperimentService` persists and manages all final results and artifacts.

### Auxiliary Workflows

- `ElbowSearchService` delegates to `ClusteringService` or a shared IP-DCA execution runner across multiple values of K.
- `AlgorithmComparisonService` coordinates multiple algorithm runners alongside `EvaluationService`.
- `SensitivityAnalysisService` runs parameter/initialization sweeps and aggregates results via `EvaluationService`.
- `AlgorithmDocumentationService` serves static and code-derived algorithm specifications without invoking computation tasks.

---

## 7. Service-to-Core Integration Conventions

| Layer | Responsibility |
| :--- | :--- |
| **Controller** | Receives HTTP Requests and returns HTTP Responses |
| **Service** | Handles business rules, validation, and workflow orchestration |
| **Core Adapter** | Translates data structures between Services and Core modules |
| **Core Algorithm** | Performs numerical and mathematical computation |
| **Repository** | Queries and persists metadata in the database |
| **File Storage** | Stores datasets, large result arrays, and visual artifacts |

### Example IP-DCA Execution Flow

```
ClusteringController
        |
        v
ClusteringService
        |
        +---- DatasetService
        |
        +---- PreprocessingService
        |
        +---- ExperimentService
        |
        v
DCAAdapter
        |
        v
ip_dca()
        |
        v
ClusteringResult
        |
        +---- EvaluationService
        |
        +---- VisualizationService
        |
        v
ExperimentService
```

---

## 8. Data Storage Principles

- **Relational Database (MySQL 8.0):** Stores structured metadata, hyperparameter configurations, execution statuses, scalar evaluation metrics, cluster summaries, audit logs, and relative artifact paths.
- **Local File Storage (Drive `D:`):** Stores large binary or tabular assets—including raw uploaded CSV files, preprocessed datasets, full cluster label arrays, soft membership matrices, PCA coordinate sets, generated charts, and exported reports—avoiding database bloat and keeping query performance predictable.
- **Path Encapsulation:** Physical storage paths on drive `D:` are resolved internally by Services and Repositories and are never exposed directly to external API clients.

---

## 9. Implementation Scope by Core Readiness

| Service | Existing Core Capabilities (`app/algorithms/`) | Service & Backend Logic |
| :--- | :--- | :--- |
| `DatasetService` | CSV loading/parsing (`load_csv_file`, `load_csv_file_with_feature_names`, `_parse_csv_content`), identifier & missing-value profiling (`_is_identifier_column`, `_is_missing`, `_as_float`) | Upload handling, validation reports, preview pagination, metadata CRUD, safe storage management |
| `PreprocessingService` | Imputation (`SimpleImputer`), encoding (`OneHotEncoder`), scaling (`MinMaxScaler`), variance-weighted PCA feature ranking (`feature_selection.py`) | Dynamic feature selection, IQR outlier handling, row-mapping persistence, fitted pipeline serialization, post-run preview |
| `AlgorithmDocumentationService` | Objective, penalty, update steps, and parameter defaults in `model/dca.py`, `model/kmeans.py`, and `model/fcm.py` | Structured parameter schemas, formatted mathematical equations, academic references for `IP_DCA`, `KMEANS`, and `FCM` |
| `ClusteringService` | `ip_dca()` (`model/dca.py`), K-Means++, VNS initialization, progress & initialization callbacks, MSSC/penalty outputs | Async task execution, cancellation propagation, per-initialization history persistence |
| `ElbowSearchService` | `run_elbow_search()`, `estimate_elbow_k()`, `save_elbow_plot()` (`elbow_dca.py`) | Async job tracking, cancellation, K-selection persistence, chart artifact registration |
| `EvaluationService` | Full-dataset Davies-Bouldin Index, cluster-preserving sampled Silhouette Score, ARI, soft/hard MSSC (`evaluate_dca.py`, `model/dca.py`) | Ground-truth label resolution via `row_mapping.json`, metric persistence, unified evaluation reports |
| `VisualizationService` | PCA projection, `save_pca_plot()`, `sample_indices_preserving_clusters()` (`evaluate_dca.py`, `benchmark_data.py`) | Structured JSON scatter coordinates, cluster distribution breakdowns, label comparison matrices, center mapping |
| `AlgorithmComparisonService` | Custom NumPy `kmeans()` (`model/kmeans.py`), `fuzzy_c_means()` (`model/fcm.py`), multi-init runners and `score_clustering()` (`compare.py`) | Async comparison orchestration, per-algorithm run persistence, dataset-scoped history & result APIs |
| `SensitivityAnalysisService` | Parameter/seed/VNS controls in `ip_dca()` and metric scoring via `score_clustering()` | Multi-run sweep scheduler, initialization comparison (`KMEANS_PLUS_PLUS` vs `VNS`), sensitivity curve generation |
| `ClusterAnalysisService` | Consumes `labels.npy`, `centers`, and dataset feature tables | Descriptive cluster profiling, data-grounded feature interpretation, business recommendations |
| `ExperimentService` | Coordinates `model/dca.py`, `evaluate_dca.py`, and `compare.py` | Experiment lifecycle CRUD, run history filtering, cross-experiment comparison, CSV/JSON/report export builders |
| `DataPrivacyService` | Complements `_is_identifier_column()` (`benchmark_data.py`) | Sensitive column detection, dataset anonymization pipelines, retention enforcement, audit logging |

---

## 10. Conclusion

This Service Contract establishes 12 cohesive business Services covering all 61 Use Cases of the Bank Customer Clustering System using IP-DCA.

Key architectural guarantees:
1. Clear separation between HTTP transport, business orchestration, and mathematical core execution.
2. Standardized input, output, progress, and error contracts across all Services.
3. Explicit alignment between the core Python package (`app/algorithms/`: `model/dca.py`, `model/kmeans.py`, `model/fcm.py`, `benchmark_data.py`, `feature_selection.py`, `elbow_dca.py`, `evaluate_dca.py`, `compare.py`) and Backend Services.
4. Full traceability and reproducibility through persisted configurations, random seeds, and decoupled artifact storage on drive `D:`.