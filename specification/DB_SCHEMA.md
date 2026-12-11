# DATABASE DESIGN
**BANK CUSTOMER CLUSTERING SYSTEM USING IP-DCA**

| Information | Details |
| :--- | :--- |
| **Document Name** | Database Design |
| **Version** | 1.0 |
| **Database Management System** | MySQL 8.0 |
| **Storage Engine** | InnoDB |
| **Character Set** | utf8mb4 |
| **Architecture** | Relational Database |
| **Scope** | Dataset Management, Preprocessing, Clustering, Evaluation, Analysis, Experiment Management, Data Privacy |

---

## 1. INTRODUCTION

### 1.1. Purpose
This document presents the database design for the bank customer clustering system using the IP-DCA algorithm.

The database is designed to store and manage information supporting the entire data analysis process, including:
- Managing datasets uploaded to the system.
- Managing column metadata and data features.
- Storing data preprocessing configurations and history.
- Managing clustering experiments.
- Storing configurations for the IP-DCA algorithm and comparison algorithms.
- Storing clustering results and evaluation metrics.
- Managing the search process for the number of clusters K using the Elbow method.
- Storing algorithm comparison results and sensitivity analyses.
- Managing profiles and characteristics of each customer cluster.
- Managing result files, charts, and reports.
- Managing data protection and retention policies.

The database design serves as the foundation for implementing Repositories, Services, and APIs within the system.

### 1.2. Design Basis
The Database Schema is built based on:
1. The set of 61 system Use Cases.
2. The Service Contract consisting of 12 business service groups.
3. The Core Algorithm Suite (`app/algorithms/model/dca.py`, `kmeans.py`, `fcm.py`).
4. The Preprocessing, Feature Selection, Elbow Search, Evaluation, and Comparison modules (`benchmark_data.py`, `feature_selection.py`, `elbow_dca.py`, `evaluate_dca.py`, `compare.py`).
5. The requirement to store datasets and results on the `D:` drive.

The core modules are used as the basis for determining input/output data structures and the information that needs to be stored. Functionalities without existing implementations in the inspected core scope are designed according to business requirements.

### 1.3. Design Scope
The database is divided into 6 business groups:

| No. | Group | Number of Tables |
| :---: | :--- | :---: |
| 1 | Dataset Management | 3 |
| 2 | Preprocessing | 2 |
| 3 | Experiment & Clustering | 4 |
| 4 | Algorithm Analysis | 6 |
| 5 | Cluster Analysis & Artifacts | 3 |
| 6 | Data Privacy | 3 |
| **Total** | | **21** |

In addition to the 21 main tables, the design extends with 2 additional tables:
- `experiment_initializations`: Stores the results of each IP-DCA initialization.
- `experiment_status_logs`: Stores the history of execution status changes.

Thus, the entire design comprises **23 tables**.

### 1.4. Technology Stack

| Component | Technology |
| :--- | :--- |
| **DBMS** | MySQL 8.0 |
| **Storage Engine** | InnoDB |
| **Character Set** | utf8mb4 |
| **Collation** | utf8mb4_unicode_ci |
| **Primary Key** | BIGINT AUTO_INCREMENT |
| **Foreign Key** | InnoDB Foreign Key |
| **JSON Data** | MySQL JSON |
| **Date and Time** | DATETIME |
| **File Storage** | Local File System (D: drive) |

---

## 2. DESIGN PRINCIPLES

### 2.1. Separation of Database and File Storage
Clustering data processing systems can generate large volumes of data such as datasets, membership matrices, labels, objective histories, and charts. All of these data should not be stored directly in the database.

Instead:
- **Database** stores metadata, configurations, statuses, and statistical results.
- **File Storage** stores datasets, intermediate data, array-formatted results, and exported report files.
- **Database** stores file paths pointing to the corresponding files for retrieval when needed.

| Data Type | Storage Method |
| :--- | :--- |
| Dataset metadata | Database |
| Original CSV dataset | File Storage |
| Dataset columns | Database |
| Preprocessing configuration | Database |
| Processed dataset | File Storage |
| Fitted preprocessing pipeline | File Storage |
| Experiment configuration | Database |
| Experiment status | Database |
| Evaluation metrics | Database |
| Cluster labels | File Storage |
| Membership matrix | File Storage |
| Cluster centers | Database |
| Objective history | File Storage |
| PCA data and charts | File Storage |
| Elbow chart | File Storage |
| Export reports | File Storage |

### 2.2. Separation of Configuration and Execution Results
Configurations and execution results must be stored separately. For instance, a single preprocessing configuration can be used across multiple execution runs. Similarly, Experiment metadata and Experiment results can also be managed independently.

This separation helps:
- Track execution history.
- Reuse configurations.
- Reproduce results.
- Manage states when errors occur.
- Easily extend analytical functionalities.

### 2.3. Avoid Creating One Table per Use Case
Use Cases describe the business objectives of the system, not the number of tables to create.
For example:
- UC18: Calculate Silhouette Score.
- UC19: Calculate ARI.
- UC20: Calculate MSSC.
- UC48: Calculate Davies-Bouldin Index.

These functionalities can be managed through a single `experiment_metrics` table, distinguished by `metric_code`. Similarly, IP-DCA parameters are stored in `experiment_configs`, eliminating the need for separate tables for each parameter.

### 2.4. Use JSON for Flexible Configuration Data
Certain data structures vary depending on the algorithm or processing method.
For example:
- IP-DCA parameters.
- Missing value handling configurations.
- Outlier handling configurations.
- List of selected features.
- Algorithm comparison configurations.
- Sensitivity analysis configurations.

These data can be stored using MySQL's `JSON` data type. However, fields that are frequently queried, filtered, or used to establish relationships should still be separated into dedicated columns.

### 2.5. Data Integrity Management
The database uses:
- **Primary Key** to identify records.
- **Foreign Key** to establish relationships between tables.
- **UNIQUE** to ensure uniqueness.
- **NOT NULL** for mandatory attributes.
- **CHECK** to validate data conditions.
- **INDEX** to optimize queries.

---

## 3. DATABASE SCHEMA OVERVIEW

### 3.1. List of Tables

#### Group 1: Dataset Management
| No. | Table | Function |
| :---: | :--- | :--- |
| 1 | `datasets` | Stores dataset metadata |
| 2 | `dataset_columns` | Stores metadata for each column |
| 3 | `dataset_validation_reports` | Stores dataset validation results |

#### Group 2: Preprocessing
| No. | Table | Function |
| :---: | :--- | :--- |
| 4 | `preprocessing_configs` | Stores preprocessing configurations |
| 5 | `preprocessing_runs` | Stores preprocessing execution history |

#### Group 3: Experiment & Clustering
| No. | Table | Function |
| :---: | :--- | :--- |
| 6 | `experiments` | Manages experiments |
| 7 | `experiment_configs` | Stores algorithm configurations |
| 8 | `experiment_results` | Stores clustering results |
| 9 | `experiment_metrics` | Stores evaluation metrics |

#### Group 4: Algorithm Analysis
| No. | Table | Function |
| :---: | :--- | :--- |
| 10 | `elbow_searches` | Stores Elbow Search configurations |
| 11 | `elbow_search_results` | Stores results per K |
| 12 | `algorithm_comparisons` | Stores algorithm comparison configurations |
| 13 | `comparison_runs` | Stores results per algorithm |
| 14 | `sensitivity_analyses` | Stores sensitivity analysis configurations |
| 15 | `sensitivity_runs` | Stores results per run |

#### Group 5: Cluster Analysis & Artifacts
| No. | Table | Function |
| :---: | :--- | :--- |
| 16 | `cluster_profiles` | Stores profiles for each cluster |
| 17 | `cluster_profile_features` | Stores feature statistics within each cluster |
| 18 | `artifacts` | Manages generated files |

#### Group 6: Data Privacy
| No. | Table | Function |
| :---: | :--- | :--- |
| 19 | `privacy_assessments` | Stores sensitive data inspection results |
| 20 | `anonymization_runs` | Stores data anonymization history |
| 21 | `data_retention_policies` | Stores retention policies |

#### Extension Tables
| No. | Table | Function |
| :---: | :--- | :--- |
| 22 | `experiment_initializations` | Stores results of each initialization |
| 23 | `experiment_status_logs` | Stores Experiment status history |

---

## 4. DETAILED TABLE DESIGN

### 4.1. DATASET MANAGEMENT GROUP

#### 4.1.1. Table `datasets`
- **Purpose:** Stores metadata of datasets uploaded to the system. This table is the central entity of the data management process. A single dataset can be used across multiple preprocessing runs, experiments, and analyses.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | Dataset ID |
| 2 | `name` | VARCHAR(255) | NOT NULL | Dataset name |
| 3 | `original_file_name` | VARCHAR(255) | NOT NULL | Original file name |
| 4 | `file_path` | VARCHAR(1000) | NOT NULL | File path |
| 5 | `file_format` | VARCHAR(20) | NOT NULL | File format |
| 6 | `file_size` | BIGINT | NOT NULL | File size (bytes) |
| 7 | `description` | TEXT | NULL | Dataset description |
| 8 | `delimiter` | VARCHAR(10) | NOT NULL, DEFAULT `,` | Field delimiter character in CSV file |
| 9 | `encoding` | VARCHAR(50) | NOT NULL, DEFAULT `utf-8` | Character encoding used to read CSV file |
| 10 | `row_count` | BIGINT | NULL | Number of data rows |
| 11 | `column_count` | INT | NULL | Number of columns |
| 12 | `has_header` | BOOLEAN | NOT NULL | Whether a header exists |
| 13 | `has_target` | BOOLEAN | NOT NULL | Whether ground-truth labels exist |
| 14 | `target_column` | VARCHAR(255) | NULL | Target column name |
| 15 | `status` | VARCHAR(30) | NOT NULL | Dataset status |
| 16 | `created_at` | DATETIME | NOT NULL | Creation time |
| 17 | `updated_at` | DATETIME | NULL | Update time |
| 18 | `deleted_at` | DATETIME | NULL | Soft deletion time |

- **Proposed Statuses:**
  - `UPLOADED`: Uploaded.
  - `VALIDATING`: Validating.
  - `READY`: Validated and ready for use.
  - `INVALID`: Invalid.
  - `DELETED`: Soft deleted.
- **Business Rules:**
  - Dataset must have a corresponding physical file.
  - `description` can be `NULL` if the user does not provide a description.
  - `delimiter` defaults to a comma (`,`) if not provided by the user.
  - `encoding` defaults to `utf-8` if not provided by the user.
  - `delimiter` and `encoding` are stored alongside metadata so that read, preview, and validation operations use them consistently.
  - Only datasets with `READY` status may be used for clustering.
  - Do not assume the last column is the ground-truth label by default.
  - If `has_target = false`, `target_column` must be `NULL`.
  - If a dataset is being used by an Experiment, hard deletion of the dataset is prohibited.
  - File path must reside within the configured storage directory.
- **Use Cases:** UC01, UC02, UC03, UC05, UC06.

#### 4.1.2. Table `dataset_columns`
- **Purpose:** Stores structural information and characteristics of each column in a dataset.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `column_name` | VARCHAR(255) | NOT NULL | Column name |
| 4 | `original_data_type` | VARCHAR(50) | NULL | Original data type |
| 5 | `detected_data_type` | VARCHAR(50) | NULL | Detected data type |
| 6 | `is_identifier` | BOOLEAN | DEFAULT FALSE | Whether it is an identifier |
| 7 | `is_target` | BOOLEAN | DEFAULT FALSE | Whether it is the target label |
| 8 | `is_selected` | BOOLEAN | DEFAULT TRUE | Whether it is selected |
| 9 | `missing_count` | BIGINT | DEFAULT 0 | Number of missing values |
| 10 | `unique_count` | BIGINT | NULL | Number of unique values |
| 11 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Constraint:** `UNIQUE (dataset_id, column_name)`
- **Example:**

| dataset_id | column_name | detected_data_type | is_identifier | is_selected |
| :---: | :--- | :--- | :---: | :---: |
| 1 | CustomerID | INTEGER | TRUE | FALSE |
| 1 | Age | NUMERIC | FALSE | TRUE |
| 1 | Balance | NUMERIC | FALSE | TRUE |
| 1 | TransactionCount | NUMERIC | FALSE | TRUE |
| 1 | Gender | CATEGORICAL | FALSE | TRUE |

- **Business Rules:**
  - Each column belongs to one dataset.
  - Two columns with the same name cannot exist within the same dataset.
  - `is_identifier = TRUE` indicates an identifier column.
  - `is_target = TRUE` indicates the ground-truth target column.
  - `is_selected` specifies whether the feature is selected for clustering.
- **Core Integration:** Identifier and numeric/missing-value detection reuses `_is_identifier_column()`, `_is_missing()`, and `_as_float()` from `app/algorithms/benchmark_data.py`.
- **Use Cases:** UC02, UC03, UC37, UC38, UC40, UC41, UC61.

#### 4.1.3. Table `dataset_validation_reports`
- **Purpose:** Stores historical validation results of a dataset.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `is_valid` | BOOLEAN | NOT NULL | Validation result |
| 4 | `error_count` | INT | DEFAULT 0 | Number of errors |
| 5 | `warning_count` | INT | DEFAULT 0 | Number of warnings |
| 6 | `validation_details` | JSON | NULL | Validation details |
| 7 | `created_at` | DATETIME | NOT NULL | Validation time |

- **Example `validation_details`:**
```json
{
  "checks": [
    {
      "name": "missing_values",
      "status": "WARNING",
      "affected_columns": ["Age", "Balance"]
    },
    {
      "name": "duplicate_rows",
      "status": "PASSED"
    },
    {
      "name": "numeric_features",
      "status": "PASSED"
    }
  ]
}
```
- **Business Rules:**
  - A dataset can undergo multiple validations.
  - Each validation check must be saved as a separate record.
  - `is_valid = TRUE` when there are no critical errors.
  - Warnings do not necessarily render a dataset invalid.
- **Use Cases:** UC04.

---

### 4.2. PREPROCESSING GROUP

#### 4.2.1. Table `preprocessing_configs`
- **Purpose:** Stores user-configured data preprocessing settings.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | Configuration ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `name` | VARCHAR(255) | NOT NULL | Configuration name |
| 4 | `selected_features` | JSON | NOT NULL | List of selected features |
| 5 | `excluded_features` | JSON | NULL | Excluded features |
| 6 | `missing_value_strategy` | JSON | NULL | Missing values configuration |
| 7 | `outlier_strategy` | JSON | NULL | Outliers configuration |
| 8 | `categorical_encoding` | VARCHAR(50) | NOT NULL | Encoding method |
| 9 | `normalization_method` | VARCHAR(50) | NOT NULL | Normalization method |
| 10 | `include_target` | BOOLEAN | DEFAULT FALSE | Whether target is included |
| 11 | `target_column` | VARCHAR(255) | NULL | Target column |
| 12 | `created_at` | DATETIME | NOT NULL | Creation time |
| 13 | `updated_at` | DATETIME | NULL | Update time |

- **Example configuration:**
```json
{
  "selected_features": [
    "Age",
    "Balance",
    "TransactionCount",
    "Tenure"
  ],
  "excluded_features": [
    "CustomerID"
  ],
  "missing_value_strategy": {
    "numeric": "median",
    "categorical": "most_frequent"
  },
  "outlier_strategy": {
    "method": "IQR",
    "action": "clip"
  },
  "categorical_encoding": "one_hot",
  "normalization_method": "min_max",
  "include_target": false
}
```
- **Business Rules:**
  - Configuration must belong to one dataset.
  - Selected features must exist in the dataset.
  - Target must not be used as a feature when performing unsupervised clustering.
  - Once a configuration has been used by a preprocessing run, it should remain immutable to ensure reproducibility.
  - If modifications are needed, a new version should be created rather than overwriting an already used configuration.
- **Core Integration:** Feature inspection and recommended subset ranking integrate `rank_features_by_pca()`, `rank_feature_groups_by_pca()`, and `apply_feature_subset()` from `app/algorithms/feature_selection.py`.
- **Use Cases:** UC37, UC38, UC39, UC40, UC41, UC43.

#### 4.2.2. Table `preprocessing_runs`
- **Purpose:** Stores information for each preprocessing execution. A preprocessing configuration can be executed multiple times; therefore, configurations and execution history must be separated.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | Run ID |
| 2 | `config_id` | BIGINT | FK, NOT NULL | Configuration |
| 3 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 4 | `status` | VARCHAR(30) | NOT NULL | Status |
| 5 | `input_file_path` | VARCHAR(1000) | NOT NULL | Input file |
| 6 | `output_file_path` | VARCHAR(1000) | NULL | Output file |
| 7 | `pipeline_file_path` | VARCHAR(1000) | NULL | Fitted pipeline |
| 8 | `rows_processed` | BIGINT | NULL | Number of rows processed |
| 9 | `features_processed` | INT | NULL | Number of features processed |
| 10 | `processing_summary` | JSON | NULL | Processing summary |
| 11 | `error_message` | TEXT | NULL | Error details |
| 12 | `started_at` | DATETIME | NULL | Start time |
| 13 | `completed_at` | DATETIME | NULL | Completion time |

- **Business Rules:**
  - Each preprocessing run must reference a configuration.
  - Only successful runs may be used as input for an Experiment.
  - The fitted pipeline must be persisted for reuse and reproducibility.
  - Input and output files must be managed via File Storage.
  - If execution fails, error information must be recorded.
- **Use Cases:** UC42, UC43.

---

### 4.3. EXPERIMENT & CLUSTERING GROUP

#### 4.3.1. Table `experiments`
- **Purpose:** Manages clustering experiments executed in the system. This is the central entity of the algorithm execution workflow. A single dataset can be used in multiple experiments with different configurations.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | Experiment ID |
| 2 | `name` | VARCHAR(255) | NULL | Experiment name |
| 3 | `description` | TEXT | NULL | Description |
| 4 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 5 | `preprocessing_run_id` | BIGINT | FK, NULL | Preprocessing run |
| 6 | `algorithm_code` | VARCHAR(50) | NOT NULL | Algorithm code |
| 7 | `status` | VARCHAR(30) | NOT NULL | Status |
| 8 | `progress_percentage` | DECIMAL(5,2) | DEFAULT 0 | Progress |
| 9 | `started_at` | DATETIME | NULL | Start time |
| 10 | `completed_at` | DATETIME | NULL | Completion time |
| 11 | `runtime_seconds` | DECIMAL(12,4) | NULL | Runtime |
| 12 | `error_message` | TEXT | NULL | Error details |
| 13 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Statuses:**
  - `PENDING`
  - `QUEUED`
  - `RUNNING`
  - `CANCELLING`
  - `CANCELLED`
  - `COMPLETED`
  - `FAILED`
- **Example:**

| id | dataset_id | algorithm_code | status | progress_percentage |
| :---: | :---: | :--- | :--- | :---: |
| 15 | 1 | IP_DCA | COMPLETED | 100 |
| 16 | 1 | IP_DCA | RUNNING | 65 |
| 17 | 1 | KMEANS | COMPLETED | 100 |

- **Business Rules:**
  - Each experiment must use one dataset.
  - An experiment may use either raw data or preprocessed data.
  - If preprocessing is used, it must reference the corresponding preprocessing run.
  - An experiment is only marked `COMPLETED` once results have been successfully saved.
  - Failed experiments must record error details.
  - Do not delete a dataset currently in use by an experiment.
  - `progress_percentage` must be between `0` and `100`.
- **Use Cases:** UC07–UC12, UC27–UC31.

#### 4.3.2. Table `experiment_configs`
- **Purpose:** Stores the algorithm configuration used in each experiment.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `experiment_id` | BIGINT | FK, UNIQUE | Experiment |
| 3 | `n_clusters` | INT | NULL | Number of clusters |
| 4 | `parameters` | JSON | NOT NULL | Hyperparameters |
| 5 | `random_state` | BIGINT | NULL | Random seed |
| 6 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Example:**
```json
{
  "t": 10.0,
  "max_iter": 1000,
  "tol": 0.000001,
  "n_init": 10,
  "vns_init": true,
  "random_state": 42
}
```
- **Business Rules:**
  - Each experiment has one algorithm configuration.
  - Parameters must be validated prior to execution.
  - `n_clusters >= 2`.
  - `max_iter >= 1`.
  - `n_init >= 1`.
  - `tol > 0`.
  - Configuration cannot be modified once the experiment has started running.
- **Core Integration:** Parameters correspond to `ip_dca()` in `app/algorithms/model/dca.py`:
  - `n_clusters`
  - `t`
  - `max_iter`
  - `tol`
  - `random_state`
  - `n_init`
  - `vns_init`
- **Use Cases:** UC07, UC08, UC09.

#### 4.3.3. Table `experiment_results`
- **Purpose:** Stores aggregated results upon completion of the clustering algorithm.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | Result ID |
| 2 | `experiment_id` | BIGINT | FK, UNIQUE | Experiment |
| 3 | `actual_cluster_count` | INT | NOT NULL | Actual number of clusters |
| 4 | `iterations` | INT | NULL | Number of iterations |
| 5 | `mssc` | DOUBLE | NULL | MSSC |
| 6 | `hard_mssc` | DOUBLE | NULL | Hard MSSC |
| 7 | `penalty` | DOUBLE | NULL | Penalty |
| 8 | `normalized_penalty` | DOUBLE | NULL | Normalized penalty |
| 9 | `penalized_objective` | DOUBLE | NULL | Penalized objective |
| 10 | `rho` | DOUBLE | NULL | Rho parameter |
| 11 | `rho_reduction_steps` | INT | NULL | Number of rho reduction steps |
| 12 | `objective_history_path` | VARCHAR(1000) | NULL | Path to objective history |
| 13 | `labels_path` | VARCHAR(1000) | NULL | Path to labels |
| 14 | `memberships_path` | VARCHAR(1000) | NULL | Path to memberships |
| 15 | `centers_data` | JSON | NULL | Cluster centers |
| 16 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Business Rules:**
  - An experiment has only one selected summary result record.
  - Results must correspond to the executed configuration.
  - Labels and memberships are stored as files.
  - Cluster centers can be stored as JSON because the number of clusters and feature dimensions are typically much smaller than the membership matrix.
  - Complete results are only persisted when execution succeeds.
- **Core Integration:** Data is extracted from the return values of `ip_dca()` in `app/algorithms/model/dca.py` (note that `memberships` has shape `(n_clusters, n_samples)`):
  - `labels`
  - `centers`
  - `memberships`
  - `objective_history`
  - `mssc`
  - `hard_mssc`
  - `penalty`
  - `normalized_penalty`
  - `penalized_objective`
  - `rho`
  - `rho_reduction_steps`
  - `iterations`
- **Use Cases:** UC10, UC22, UC24, UC26, UC32.

#### 4.3.4. Table `experiment_metrics`
- **Purpose:** Stores clustering quality evaluation metrics.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `experiment_id` | BIGINT | FK, NOT NULL | Experiment |
| 3 | `metric_code` | VARCHAR(50) | NOT NULL | Metric code |
| 4 | `metric_value` | DOUBLE | NULL | Value |
| 5 | `status` | VARCHAR(30) | NOT NULL | Status |
| 6 | `evaluated_samples` | BIGINT | NULL | Number of evaluated samples |
| 7 | `details` | JSON | NULL | Additional details |
| 8 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Constraint:** `UNIQUE (experiment_id, metric_code)`
- **Supported Metrics:**

| metric_code | Meaning |
| :--- | :--- |
| `SILHOUETTE` | Silhouette Score |
| `ARI` | Adjusted Rand Index |
| `MSSC` | Minimum Sum of Squared Clustering |
| `HARD_MSSC` | Hard MSSC |
| `DAVIES_BOULDIN` | Davies-Bouldin Index |

- **Business Rules:**
  - One experiment can have multiple metrics.
  - Metrics that cannot be computed must have an appropriate status and a `NULL` value.
  - ARI is only computed when true labels are available.
  - Silhouette is only computed when the number of clusters and samples meet required conditions.
  - The number of samples used must be recorded if the metric is calculated on a subset.
- **Core Integration:** Evaluation reuses `mssc_objective()` and `hard_mssc_objective()` from `app/algorithms/model/dca.py`, cluster-preserving subsampling (`sample_indices_preserving_clusters()`, default `2000` samples for Silhouette) from `app/algorithms/benchmark_data.py`, and full-dataset Davies-Bouldin (`davies_bouldin_score`) plus Adjusted Rand Index (`adjusted_rand_score`) as implemented in `app/algorithms/evaluate_dca.py` and `app/algorithms/compare.py`.
- **Use Cases:** UC17, UC18, UC19, UC20, UC21, UC48.

---

### 4.4. ALGORITHM ANALYSIS GROUP

#### 4.4.1. Table `elbow_searches`
- **Purpose:** Stores configuration and details of an Elbow Search execution.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `preprocessing_run_id` | BIGINT | FK, NULL | Preprocessing run |
| 4 | `min_k` | INT | NOT NULL | Minimum K |
| 5 | `max_k` | INT | NOT NULL | Maximum K |
| 6 | `n_init` | INT | NOT NULL | Number of initializations |
| 7 | `sample_size` | INT | NULL | Sample size |
| 8 | `random_state` | BIGINT | NULL | Random seed |
| 9 | `objective_type` | VARCHAR(50) | NOT NULL | Objective function |
| 10 | `estimated_k` | INT | NULL | Estimated K |
| 11 | `selected_k` | INT | NULL | User-selected K |
| 12 | `status` | VARCHAR(30) | NOT NULL | Status |
| 13 | `chart_path` | VARCHAR(1000) | NULL | Chart path |
| 14 | `created_at` | DATETIME | NOT NULL | Creation time |
| 15 | `completed_at` | DATETIME | NULL | Completion time |

- **Business Rules:**
  - `min_k < max_k`.
  - K must be valid relative to the sample count.
  - The dataset used must remain consistent across all K values.
  - `estimated_k` is the automatically suggested value.
  - `selected_k` is the value chosen by the user.
  - The objective function used during the Elbow search must be explicitly specified.
- **Use Cases:** UC13, UC14, UC15, UC16.

#### 4.4.2. Table `elbow_search_results`
- **Purpose:** Stores clustering results corresponding to each K value in an Elbow Search.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `elbow_search_id` | BIGINT | FK, NOT NULL | Elbow Search |
| 3 | `k` | INT | NOT NULL | Number of clusters |
| 4 | `mssc` | DOUBLE | NULL | MSSC |
| 5 | `soft_mssc` | DOUBLE | NULL | Soft MSSC |
| 6 | `hard_mssc` | DOUBLE | NULL | Hard MSSC |
| 7 | `penalty` | DOUBLE | NULL | Penalty |
| 8 | `normalized_penalty` | DOUBLE | NULL | Normalized penalty |
| 9 | `penalized_objective` | DOUBLE | NULL | Penalized objective |
| 10 | `clusters_found` | INT | NULL | Actual clusters found |
| 11 | `iterations` | INT | NULL | Number of iterations |
| 12 | `runtime_seconds` | DECIMAL(12,4) | NULL | Runtime |

- **Constraint:** `UNIQUE (elbow_search_id, k)`
- **Business Rules:**
  - One Elbow Search has multiple results.
  - Each K appears only once within the same Elbow Search.
  - Results must be persisted for chart generation and comparison.
  - Elbow K must not be treated as guaranteed optimal in all cases.
- **Core Integration (`app/algorithms/elbow_dca.py`):**
  - `run_elbow_search()`
  - `estimate_elbow_k()`
  - `save_elbow_plot()`
- **Use Cases:** UC14, UC15, UC16.

#### 4.4.3. Table `algorithm_comparisons`
- **Purpose:** Stores configuration information for comparing multiple clustering algorithms.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `preprocessing_run_id` | BIGINT | FK, NULL | Preprocessing run |
| 4 | `name` | VARCHAR(255) | NULL | Comparison name |
| 5 | `n_clusters` | INT | NOT NULL | Number of clusters |
| 6 | `metrics` | JSON | NOT NULL | List of metrics |
| 7 | `random_state` | BIGINT | NULL | Random seed |
| 8 | `status` | VARCHAR(30) | NOT NULL | Status |
| 9 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Business Rules:**
  - All algorithms must use the same dataset.
  - Input features must be consistent.
  - Number of clusters must be uniformly controlled when comparing at the same K.
  - Evaluation metrics must be consistent across runs.
  - Specific configurations for each algorithm are stored in `comparison_runs`.
- **Use Cases:** UC44, UC45, UC46, UC47.

#### 4.4.4. Table `comparison_runs`
- **Purpose:** Stores execution results for each algorithm within a comparison.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `comparison_id` | BIGINT | FK, NOT NULL | Comparison |
| 3 | `algorithm_code` | VARCHAR(50) | NOT NULL | Algorithm code |
| 4 | `parameters` | JSON | NULL | Algorithm configuration |
| 5 | `status` | VARCHAR(30) | NOT NULL | Status |
| 6 | `runtime_seconds` | DECIMAL(12,4) | NULL | Runtime |
| 7 | `metrics` | JSON | NULL | Metrics |
| 8 | `labels_path` | VARCHAR(1000) | NULL | Labels file |
| 9 | `centers_data` | JSON | NULL | Cluster centers |
| 10 | `error_message` | TEXT | NULL | Error details |

- **Example:**

| comparison_id | algorithm_code | status | runtime_seconds |
| :---: | :--- | :--- | :---: |
| 1 | IP_DCA | COMPLETED | 12.5 |
| 1 | KMEANS | COMPLETED | 1.2 |
| 1 | FCM | COMPLETED | 8.3 |

- **Business Rules:**
  - One comparison has multiple comparison runs.
  - Each run corresponds to one algorithm.
  - If an algorithm fails, error details must be logged.
  - Results must retain configurations to support reproducibility.
- **Core Integration (`app/algorithms/compare.py` & `app/algorithms/model/`):**
  - `ip_dca()` (`app/algorithms/model/dca.py`)
  - `run_kmeans_multi_init()` / `kmeans()` (`app/algorithms/model/kmeans.py`)
  - `run_fcm_multi_init()` / `fuzzy_c_means()` (`app/algorithms/model/fcm.py`)
  - `score_clustering()` (`app/algorithms/compare.py`) computing `Hard MSSC`, `Silhouette`, `Davies-Bouldin`, and `ARI` (when ground-truth labels exist).
- **Use Cases:** UC46, UC47.

#### 4.4.5. Table `sensitivity_analyses`
- **Purpose:** Stores configuration for a hyperparameter and initialization method sensitivity analysis.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `preprocessing_run_id` | BIGINT | FK, NULL | Preprocessing run |
| 4 | `n_clusters` | INT | NOT NULL | Number of clusters |
| 5 | `parameter_config` | JSON | NOT NULL | Evaluated parameter configuration |
| 6 | `initialization_methods` | JSON | NULL | Initialization methods |
| 7 | `n_runs` | INT | NOT NULL | Number of runs |
| 8 | `metrics` | JSON | NOT NULL | Evaluation metrics |
| 9 | `random_state` | BIGINT | NULL | Random seed |
| 10 | `status` | VARCHAR(30) | NOT NULL | Status |
| 11 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Example `parameter_config`:**
```json
{
  "parameters": [
    {
      "name": "t",
      "values": [0.1, 0.3, 0.5, 0.7]
    },
    {
      "name": "max_iter",
      "values": [100, 200, 300]
    }
  ]
}
```
- **Business Rules:**
  - Each analysis has a fixed configuration.
  - Evaluated parameters must be valid.
  - Number of runs must be greater than or equal to 1.
  - Random seeds must be controlled to ensure reproducibility.
  - Metrics used for evaluation must be recorded.
- **Use Cases:** UC49, UC50.

#### 4.4.6. Table `sensitivity_runs`
- **Purpose:** Stores execution results for each run corresponding to a specific parameter configuration.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `analysis_id` | BIGINT | FK, NOT NULL | Sensitivity Analysis |
| 3 | `run_number` | INT | NOT NULL | Run sequence number |
| 4 | `parameter_values` | JSON | NOT NULL | Parameter values |
| 5 | `initialization_method` | VARCHAR(50) | NULL | Initialization method |
| 6 | `metric_results` | JSON | NULL | Metric results |
| 7 | `runtime_seconds` | DECIMAL(12,4) | NULL | Runtime |
| 8 | `status` | VARCHAR(30) | NOT NULL | Status |

- **Example `parameter_values`:**
```json
{
  "t": 0.3,
  "max_iter": 300,
  "n_init": 10
}
```
- **Business Rules:**
  - One sensitivity analysis has multiple sensitivity runs.
  - Each run must record its corresponding parameter configuration.
  - Results must be aggregatable to compute mean and standard deviation.
  - Data must be sufficient to generate sensitivity analysis charts.
- **Use Cases:** UC50, UC51, UC52, UC53.

---

### 4.5. CLUSTER ANALYSIS & ARTIFACTS GROUP

#### 4.5.1. Table `cluster_profiles`
- **Purpose:** Stores summary information for each customer cluster after clustering.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `experiment_id` | BIGINT | FK, NOT NULL | Experiment |
| 3 | `cluster_label` | INT | NOT NULL | Cluster label |
| 4 | `sample_count` | BIGINT | NOT NULL | Sample count |
| 5 | `percentage` | DECIMAL(7,4) | NOT NULL | Percentage |
| 6 | `profile_summary` | TEXT | NULL | Cluster summary |
| 7 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Constraint:** `UNIQUE (experiment_id, cluster_label)`
- **Example:**

| experiment_id | cluster_label | sample_count | percentage |
| :---: | :---: | :---: | :---: |
| 15 | 0 | 2500 | 25.00 |
| 15 | 1 | 3000 | 30.00 |
| 15 | 2 | 2000 | 20.00 |
| 15 | 3 | 2500 | 25.00 |

- **Business Rules:**
  - Each cluster profile belongs to one experiment.
  - The sum of `sample_count` across clusters must equal the total number of clustered samples.
  - The sum of `percentage` should approximate 100%.
  - Cluster labels must match the labels in the clustering results.
- **Use Cases:** UC54, UC55.

#### 4.5.2. Table `cluster_profile_features`
- **Purpose:** Stores descriptive statistics for each feature within each cluster.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `cluster_profile_id` | BIGINT | FK, NOT NULL | Cluster profile |
| 3 | `feature_name` | VARCHAR(255) | NOT NULL | Feature name |
| 4 | `mean_value` | DOUBLE | NULL | Mean value |
| 5 | `median_value` | DOUBLE | NULL | Median value |
| 6 | `min_value` | DOUBLE | NULL | Minimum value |
| 7 | `max_value` | DOUBLE | NULL | Maximum value |
| 8 | `std_deviation` | DOUBLE | NULL | Standard deviation |
| 9 | `statistics` | JSON | NULL | Additional statistics |

- **Constraint:** `UNIQUE (cluster_profile_id, feature_name)`
- **Example:**

| cluster_label | feature_name | mean_value | median_value |
| :---: | :--- | :---: | :---: |
| 0 | Balance | 15000 | 14500 |
| 0 | Age | 28 | 27 |
| 1 | Balance | 85000 | 82000 |
| 1 | Age | 45 | 44 |

- **Business Rules:**
  - Each profile has multiple feature statistics.
  - Statistics must be computed from either raw or processed data according to an explicit convention.
  - Features used during analysis must be recorded.
  - Conclusions regarding customer characteristics must be grounded in actual numerical data.
- **Use Cases:** UC55, UC56, UC57.

#### 4.5.3. Table `artifacts`
- **Purpose:** Manages metadata of files generated during data processing and analysis.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NULL | Owning dataset |
| 3 | `preprocessing_run_id` | BIGINT | FK, NULL | Preprocessing run |
| 4 | `experiment_id` | BIGINT | FK, NULL | Experiment |
| 5 | `elbow_search_id` | BIGINT | FK, NULL | Elbow Search |
| 6 | `comparison_run_id` | BIGINT | FK, NULL | Comparison run |
| 7 | `sensitivity_run_id` | BIGINT | FK, NULL | Sensitivity run |
| 8 | `artifact_type` | VARCHAR(50) | NOT NULL | File type |
| 9 | `file_name` | VARCHAR(255) | NOT NULL | File name |
| 10 | `file_path` | VARCHAR(1000) | NOT NULL | File path |
| 11 | `file_format` | VARCHAR(30) | NOT NULL | Format |
| 12 | `file_size` | BIGINT | NULL | Size |
| 13 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Artifact Types:**
  - `DATASET`
  - `PROCESSED_DATASET`
  - `PREPROCESSING_PIPELINE`
  - `LABELS`
  - `MEMBERSHIPS`
  - `CLUSTER_CENTERS`
  - `OBJECTIVE_HISTORY`
  - `PCA_CHART`
  - `ELBOW_CHART`
  - `COMPARISON_CHART`
  - `SENSITIVITY_CHART`
  - `EXPORT_REPORT`
- **Business Rules:**
  - Each artifact must belong to exactly one business entity.
  - The file must exist at the persisted file path.
  - Files must not be accessed via arbitrary user-supplied paths.
  - Deleting an artifact must remove both metadata and the physical file.
  - File paths must reside within the configured data directory.
- **Relationship Note:** The table uses multiple nullable foreign keys to support different owner types. A `CHECK` constraint must ensure that exactly one owner foreign key is set.
- **Use Cases:** UC22, UC23, UC32, UC42, UC53, UC58.

---

### 4.6. DATA PRIVACY GROUP

#### 4.6.1. Table `privacy_assessments`
- **Purpose:** Stores inspection results for sensitive data fields in a dataset.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `detected_features` | JSON | NULL | Detected features |
| 4 | `warnings` | JSON | NULL | Warnings |
| 5 | `validation_status` | VARCHAR(30) | NOT NULL | Status |
| 6 | `created_at` | DATETIME | NOT NULL | Inspection time |

- **Business Rules:**
  - Each dataset can be inspected multiple times.
  - Results must identify columns at risk of containing sensitive information.
  - Detection is based on metadata and business rules.
  - Sensitive information must not be used as clustering features without proper justification.
- **Use Cases:** UC61.

#### 4.6.2. Table `anonymization_runs`
- **Purpose:** Stores records of data anonymization executions.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `dataset_id` | BIGINT | FK, NOT NULL | Dataset |
| 3 | `method` | VARCHAR(50) | NOT NULL | Method |
| 4 | `config` | JSON | NULL | Configuration |
| 5 | `input_file_path` | VARCHAR(1000) | NOT NULL | Input file |
| 6 | `output_file_path` | VARCHAR(1000) | NULL | Output file |
| 7 | `status` | VARCHAR(30) | NOT NULL | Status |
| 8 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Business Rules:**
  - Each anonymization run must be logged.
  - The input file must be preserved if reversibility/recovery is required.
  - Do not store direct identifier mapping data in standard log tables.
  - Anonymized output files must be validated before use.
- **Use Cases:** UC59.

#### 4.6.3. Table `data_retention_policies`
- **Purpose:** Manages retention periods for datasets and experiments.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `name` | VARCHAR(255) | NOT NULL | Policy name |
| 3 | `retention_period_days` | INT | NOT NULL | Retention period (days) |
| 4 | `auto_delete` | BOOLEAN | DEFAULT FALSE | Auto-delete |
| 5 | `apply_to_datasets` | BOOLEAN | DEFAULT TRUE | Apply to datasets |
| 6 | `apply_to_experiments` | BOOLEAN | DEFAULT TRUE | Apply to experiments |
| 7 | `is_active` | BOOLEAN | DEFAULT TRUE | Status |
| 8 | `created_at` | DATETIME | NOT NULL | Creation time |
| 9 | `updated_at` | DATETIME | NULL | Update time |

- **Business Rules:**
  - Retention period must be greater than 0.
  - Only active policies are enforced.
  - Do not delete data currently in use by a running experiment.
  - Both physical files and metadata must be handled when executing data deletion policies.
- **Use Cases:** UC60.

---

### 4.7. EXTENSION TABLES

#### 4.7.1. Table `experiment_initializations`
- **Purpose:** Stores results of each initialization during an IP-DCA run. Core IP-DCA supports multiple initializations via `n_init`. If only the best result is stored in `experiment_results`, the system cannot thoroughly analyze differences across initializations. Therefore, this table is added to support stability analysis and initialization method comparison.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `experiment_id` | BIGINT | FK, NOT NULL | Experiment |
| 3 | `initialization_index` | INT | NOT NULL | Initialization index |
| 4 | `initialization_method` | VARCHAR(50) | NULL | Initialization method |
| 5 | `objective_value` | DOUBLE | NULL | Objective value |
| 6 | `mssc` | DOUBLE | NULL | MSSC |
| 7 | `iterations` | INT | NULL | Number of iterations |
| 8 | `runtime_seconds` | DECIMAL(12,4) | NULL | Runtime |
| 9 | `is_selected` | BOOLEAN | DEFAULT FALSE | Whether selected |
| 10 | `result_path` | VARCHAR(1000) | NULL | Result path |
| 11 | `created_at` | DATETIME | NOT NULL | Creation time |

- **Constraint:** `UNIQUE (experiment_id, initialization_index)`
- **Business Rules:**
  - One experiment can have multiple initializations.
  - Each initialization has its own result.
  - Only one initialization may be marked as selected for a given experiment.
  - The selected result must be consistent with `experiment_results`.
- **Use Cases:** UC09, UC10, UC49, UC51, UC52.

#### 4.7.2. Table `experiment_status_logs`
- **Purpose:** Stores the status transition history of an Experiment. Instead of storing only the current status in `experiments`, this table allows tracking the entire execution lifecycle.

| No. | Attribute Name | Data Type | Constraints | Description |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `id` | BIGINT | PK, AI | ID |
| 2 | `experiment_id` | BIGINT | FK, NOT NULL | Experiment |
| 3 | `old_status` | VARCHAR(30) | NULL | Previous status |
| 4 | `new_status` | VARCHAR(30) | NOT NULL | New status |
| 5 | `message` | TEXT | NULL | Details |
| 6 | `created_at` | DATETIME | NOT NULL | Timestamp |

- **Example:**

| experiment_id | old_status | new_status | message |
| :---: | :--- | :--- | :--- |
| 15 | NULL | PENDING | Experiment created |
| 15 | PENDING | QUEUED | Task queued |
| 15 | QUEUED | RUNNING | Execution started |
| 15 | RUNNING | COMPLETED | Execution completed |

- **Business Rules:**
  - Every status change must be logged.
  - New status transitions must conform to the Experiment lifecycle.
  - Logs must not be arbitrarily modified after being recorded.
  - Current status in `experiments` must stay synchronized with the latest log entry.
- **Use Cases:** UC10, UC11, UC12, UC27, UC28, UC29.

---

## 5. ENTITY RELATIONSHIP DIAGRAM (ERD)

### 5.1. Overall ERD
The diagram below illustrates the primary relationships among entities in the system.

```mermaid
erDiagram
    DATASETS ||--o{ DATASET_COLUMNS : contains
    DATASETS ||--o{ DATASET_VALIDATION_REPORTS : validates
    DATASETS ||--o{ PREPROCESSING_CONFIGS : configures
    PREPROCESSING_CONFIGS ||--o{ PREPROCESSING_RUNS : executes
    DATASETS ||--o{ PREPROCESSING_RUNS : processes

    DATASETS ||--o{ EXPERIMENTS : used_by
    PREPROCESSING_RUNS ||--o{ EXPERIMENTS : provides

    EXPERIMENTS ||--|| EXPERIMENT_CONFIGS : configured_by
    EXPERIMENTS ||--o| EXPERIMENT_RESULTS : produces
    EXPERIMENTS ||--o{ EXPERIMENT_METRICS : evaluated_by
    EXPERIMENTS ||--o{ EXPERIMENT_INITIALIZATIONS : initializes
    EXPERIMENTS ||--o{ EXPERIMENT_STATUS_LOGS : tracks

    DATASETS ||--o{ ELBOW_SEARCHES : analyzed_by
    ELBOW_SEARCHES ||--|{ ELBOW_SEARCH_RESULTS : contains

    DATASETS ||--o{ ALGORITHM_COMPARISONS : compared_on
    ALGORITHM_COMPARISONS ||--|{ COMPARISON_RUNS : contains

    DATASETS ||--o{ SENSITIVITY_ANALYSES : analyzed_by
    SENSITIVITY_ANALYSES ||--|{ SENSITIVITY_RUNS : contains

    EXPERIMENTS ||--o{ CLUSTER_PROFILES : generates
    CLUSTER_PROFILES ||--o{ CLUSTER_PROFILE_FEATURES : describes

    DATASETS ||--o{ PRIVACY_ASSESSMENTS : assessed_by
    DATASETS ||--o{ ANONYMIZATION_RUNS : anonymized_by

    DATASETS ||--o{ ARTIFACTS : owns
    EXPERIMENTS ||--o{ ARTIFACTS : produces
```

### 5.2. Explanation of Key Relationships
- **Dataset – Dataset Columns: 1:N**
  A dataset contains multiple columns. Each record in `dataset_columns` belongs to one dataset.
- **Dataset – Preprocessing Configs: 1:N**
  A dataset can have multiple preprocessing configurations (e.g., normalizing the same dataset using MinMaxScaler or StandardScaler).
- **Preprocessing Config – Preprocessing Run: 1:N**
  A preprocessing configuration can be executed multiple times, with each run having its own status and output files.
- **Dataset – Experiment: 1:N**
  A dataset can be used across multiple experiments with different hyperparameters or algorithms.
- **Experiment – Experiment Config: 1:1**
  Each experiment has a dedicated algorithm configuration.
- **Experiment – Experiment Result: 1:0..1**
  A running or failed experiment may not yet have a complete result. Upon completion, an experiment has one selected summary result.
- **Experiment – Experiment Metrics: 1:N**
  An experiment has multiple evaluation metrics such as Silhouette, ARI, MSSC, and Davies-Bouldin.
- **Elbow Search – Elbow Search Results: 1:N**
  An Elbow Search produces multiple results corresponding to each evaluated K value.
- **Algorithm Comparison – Comparison Runs: 1:N**
  A comparison contains multiple execution runs corresponding to different algorithms.
- **Sensitivity Analysis – Sensitivity Runs: 1:N**
  A sensitivity analysis contains multiple execution runs corresponding to different parameter sets.
- **Cluster Profile – Cluster Profile Features: 1:N**
  A cluster has multiple descriptive feature statistics.

---

## 6. DATA INTEGRITY CONSTRAINTS

### 6.1. Primary Key
All tables use:
```sql
BIGINT AUTO_INCREMENT PRIMARY KEY
```
- **Purpose:**
  - Ensures every record has a unique identifier.
  - Supports large data volumes.
  - Simplifies cross-table referencing.

### 6.2. Foreign Key
Primary foreign keys:

| Table | Foreign Key | Referenced Table |
| :--- | :--- | :--- |
| `dataset_columns` | `dataset_id` | `datasets.id` |
| `dataset_validation_reports` | `dataset_id` | `datasets.id` |
| `preprocessing_configs` | `dataset_id` | `datasets.id` |
| `preprocessing_runs` | `config_id` | `preprocessing_configs.id` |
| `preprocessing_runs` | `dataset_id` | `datasets.id` |
| `experiments` | `dataset_id` | `datasets.id` |
| `experiments` | `preprocessing_run_id` | `preprocessing_runs.id` |
| `experiment_configs` | `experiment_id` | `experiments.id` |
| `experiment_results` | `experiment_id` | `experiments.id` |
| `experiment_metrics` | `experiment_id` | `experiments.id` |
| `experiment_initializations` | `experiment_id` | `experiments.id` |
| `experiment_status_logs` | `experiment_id` | `experiments.id` |
| `elbow_searches` | `dataset_id` | `datasets.id` |
| `elbow_search_results` | `elbow_search_id` | `elbow_searches.id` |
| `algorithm_comparisons` | `dataset_id` | `datasets.id` |
| `comparison_runs` | `comparison_id` | `algorithm_comparisons.id` |
| `sensitivity_analyses` | `dataset_id` | `datasets.id` |
| `sensitivity_runs` | `analysis_id` | `sensitivity_analyses.id` |
| `cluster_profiles` | `experiment_id` | `experiments.id` |
| `cluster_profile_features` | `cluster_profile_id` | `cluster_profiles.id` |
| `privacy_assessments` | `dataset_id` | `datasets.id` |
| `anonymization_runs` | `dataset_id` | `datasets.id` |

### 6.3. UNIQUE Constraints
Key UNIQUE constraints:
- `UNIQUE (dataset_id, column_name)`: Ensures a dataset cannot have duplicate column names.
- `UNIQUE (experiment_id)`: Applied to `experiment_configs` and `experiment_results` to enforce 1:1 relationships.
- `UNIQUE (experiment_id, metric_code)`: Ensures each metric has at most one record per experiment.
- `UNIQUE (elbow_search_id, k)`: Ensures each K value has at most one result per Elbow Search.
- `UNIQUE (experiment_id, cluster_label)`: Ensures each cluster label has at most one profile per experiment.

### 6.4. CHECK Constraints
Conditions to be validated:

| Table | Condition |
| :--- | :--- |
| `datasets` | `row_count >= 0` |
| `datasets` | `column_count >= 0` |
| `experiment_configs` | `n_clusters >= 2` if not `NULL` |
| `experiments` | `progress_percentage BETWEEN 0 AND 100` |
| `elbow_searches` | `min_k >= 2` |
| `elbow_searches` | `max_k > min_k` |
| `preprocessing_configs` | Target cannot simultaneously be a clustering feature |
| `sensitivity_analyses` | `n_runs >= 1` |
| `data_retention_policies` | `retention_period_days > 0` |
| `cluster_profiles` | `sample_count >= 0` |
| `cluster_profiles` | `percentage BETWEEN 0 AND 100` |

> For MySQL 8.0, a version that enforces CHECK constraints—specifically **MySQL 8.0.16** or later—must be used.

---

## 7. INDEXES AND QUERY OPTIMIZATION

Indexes are created based on anticipated frequent queries within the system.

| Table | Index | Purpose |
| :--- | :--- | :--- |
| `datasets` | `status` | Filter datasets by status |
| `dataset_columns` | `(dataset_id, column_name)` | Column lookup |
| `preprocessing_configs` | `dataset_id` | Find preprocessing configurations |
| `preprocessing_runs` | `(dataset_id, status)` | Track processing runs |
| `experiments` | `(dataset_id, created_at)` | Experiment history |
| `experiments` | `(status, created_at)` | Task monitoring |
| `experiments` | `algorithm_code` | Filter by algorithm |
| `experiment_metrics` | `(experiment_id, metric_code)` | Query metrics |
| `elbow_search_results` | `(elbow_search_id, k)` | Retrieve results by K |
| `comparison_runs` | `comparison_id` | Retrieve comparison results |
| `sensitivity_runs` | `analysis_id` | Retrieve sensitivity results |
| `cluster_profiles` | `(experiment_id, cluster_label)` | Retrieve cluster profiles |
| `experiment_status_logs` | `(experiment_id, created_at)` | Retrieve status history |

Primary keys, UNIQUE constraints, and Foreign Keys also automatically generate or require corresponding indexes in MySQL. Existing indexes should be inspected prior to adding supplemental ones to avoid unnecessary duplication.

---

## 8. FILE STORAGE DESIGN

### 8.1. Directory Structure
Files are stored on the `D:` drive following the structure:

```text
D:/ProjectData/
│
├── datasets/
│   └── {dataset_id}/
│       └── original.csv
│
├── processed/
│   └── {preprocessing_run_id}/
│       ├── processed.csv
│       └── preprocessing_pipeline.pkl
│
├── experiments/
│   └── {experiment_id}/
│       ├── labels.npy
│       ├── memberships.npy
│       ├── centers.npy
│       ├── objective_history.npy
│       └── pca.png
│
├── elbow/
│   └── {elbow_search_id}/
│       └── elbow_chart.png
│
├── comparisons/
│   └── {comparison_id}/
│       └── charts/
│
├── sensitivity/
│   └── {analysis_id}/
│       └── charts/
│
└── exports/
    └── {experiment_id}/
        ├── report.xlsx
        └── report.pdf
```

### 8.2. Storage Rules
- All file paths are stored as relative paths or controlled internal paths.
- The root directory is configured via environment variables.
- Users are not permitted to access files via arbitrary user-supplied paths.
- Directory names are generated from record IDs to prevent collisions.
- File existence must be verified before returning download metadata.
- Deleting a record must also clean up its associated physical files.
- Temporary files must be cleaned up when processing fails.

---

## 9. DATABASE MAPPING TO SERVICE CONTRACT

| Service | Tables Used |
| :--- | :--- |
| `DatasetService` | `datasets`, `dataset_columns`, `dataset_validation_reports` |
| `PreprocessingService` | `preprocessing_configs`, `preprocessing_runs` |
| `AlgorithmDocumentationService` | Algorithm documentation and metadata |
| `ClusteringService` | `experiments`, `experiment_configs`, `experiment_results`, `experiment_initializations`, `experiment_status_logs` |
| `ElbowSearchService` | `elbow_searches`, `elbow_search_results` |
| `EvaluationService` | `experiment_metrics`, `experiment_results` |
| `VisualizationService` | `experiment_results`, `artifacts`, `cluster_profiles` |
| `AlgorithmComparisonService` | `algorithm_comparisons`, `comparison_runs` |
| `SensitivityAnalysisService` | `sensitivity_analyses`, `sensitivity_runs` |
| `ClusterAnalysisService` | `cluster_profiles`, `cluster_profile_features`, `artifacts` |
| `ExperimentService` | `experiments`, `experiment_configs`, `experiment_results`, `experiment_metrics`, `artifacts` |
| `DataPrivacyService` | `privacy_assessments`, `anonymization_runs`, `data_retention_policies` |

A single table may be accessed by multiple Services. This is normal because Services represent business logic domains, whereas tables represent data persistence structures.

---

## 10. DATABASE MAPPING TO 61 USE CASES

| Group | Use Cases | Related Tables |
| :--- | :--- | :--- |
| **Dataset Management** | UC01–UC06 | `datasets`, `dataset_columns`, `dataset_validation_reports` |
| **Preprocessing** | UC37–UC43 | `preprocessing_configs`, `preprocessing_runs` |
| **Algorithm Documentation** | UC33–UC36 | Algorithm metadata/documentation |
| **IP-DCA** | UC07–UC12 | `experiments`, `experiment_configs`, `experiment_results`, `experiment_initializations`, `experiment_status_logs` |
| **Elbow Search** | UC13–UC16 | `elbow_searches`, `elbow_search_results` |
| **Algorithm Comparison** | UC44–UC47 | `algorithm_comparisons`, `comparison_runs` |
| **Sensitivity Analysis** | UC49–UC53 | `sensitivity_analyses`, `sensitivity_runs` |
| **Evaluation** | UC17–UC21, UC48 | `experiment_metrics`, `experiment_results` |
| **Visualization** | UC22–UC26 | `experiment_results`, `artifacts`, `cluster_profiles` |
| **Cluster Analysis** | UC54–UC58 | `cluster_profiles`, `cluster_profile_features`, `artifacts` |
| **Experiment Management** | UC27–UC32 | `experiments`, `experiment_configs`, `experiment_results`, `artifacts` |
| **Data Privacy** | UC59–UC61 | `privacy_assessments`, `anonymization_runs`, `data_retention_policies` |

### 10.1. Use Cases Not Requiring Dedicated Tables
Several Use Cases are implemented by querying or updating existing tables.

| Use Case | Implementation Approach |
| :--- | :--- |
| **UC11 Monitor Execution** | Query `experiments` and `experiment_status_logs` |
| **UC12 Cancel Execution** | Update `experiment` status and coordinate with task runner |
| **UC16 Select Estimated K** | Update `selected_k` in `elbow_searches` |
| **UC18 Calculate Silhouette** | Compute and persist in `experiment_metrics` |
| **UC19 Calculate ARI** | Compute and persist in `experiment_metrics` |
| **UC20 Calculate MSSC** | Compute and persist in `experiment_results` or `experiment_metrics` |
| **UC23 Visualize PCA** | Generate PCA artifact |
| **UC24 View Cluster Distribution** | Aggregate from `labels` and `cluster_profiles` |
| **UC25 Compare Predicted and True Labels** | Use predicted labels and original target |
| **UC26 View Cluster Centers** | Query `centers_data` |
| **UC32 Export Results** | Generate report artifact |
| **UC36 View Algorithm Parameters** | Retrieve algorithm metadata or default configurations |

> **Note:** For **UC25**, the system must preserve true labels and row-order mappings. Even if the target column is excluded from clustering features, the original target values must remain retrievable for ARI calculation and label comparison.

---

## 11. BUSINESS WORKFLOWS AND DATABASE ACCESS

### 11.1. Dataset Upload Workflow

```mermaid
flowchart TD
    A[User Upload CSV] --> B[DatasetService]
    B --> C[Save File to D Drive]
    C --> D[Create Dataset Record]
    D --> E[Read Dataset Structure]
    E --> F[Create Dataset Columns]
    F --> G[Validate Dataset]
    G --> H{Valid?}
    H -->|Yes| I[Update Status READY]
    H -->|No| J[Update Status INVALID]
    I --> K[Return Dataset Information]
    J --> K
```

- **Tables Used:**
  - `datasets`
  - `dataset_columns`
  - `dataset_validation_reports`

### 11.2. Preprocessing Workflow

```mermaid
flowchart TD
    A[Select Dataset] --> B[Configure Features]
    B --> C[Save Preprocessing Config]
    C --> D[Create Preprocessing Run]
    D --> E[Execute Preprocessing]
    E --> F[Save Processed Dataset]
    F --> G[Save Fitted Pipeline]
    G --> H[Update Run Status]
    H --> I[Return Processed Dataset]
```

- **Tables Used:**
  - `preprocessing_configs`
  - `preprocessing_runs`

### 11.3. IP-DCA Execution Workflow

```mermaid
flowchart TD
    A[Select Dataset] --> B[Select Preprocessing]
    B --> C[Create Experiment]
    C --> D[Save Algorithm Config]
    D --> E[Set Status QUEUED]
    E --> F[Execute IP-DCA]
    F --> G[Update Progress]
    G --> H{Execution Result}
    H -->|Success| I[Save Experiment Result]
    H -->|Failure| J[Save Error]
    I --> K[Save Evaluation Metrics]
    K --> L[Set COMPLETED]
    J --> M[Set FAILED]
```

- **Tables Used:**
  - `experiments`
  - `experiment_configs`
  - `experiment_results`
  - `experiment_metrics`
  - `experiment_initializations`
  - `experiment_status_logs`

### 11.4. Elbow Search Workflow

```mermaid
flowchart TD
    A[Select Dataset] --> B[Configure K Range]
    B --> C[Create Elbow Search]
    C --> D[Execute IP-DCA for Each K]
    D --> E[Save Results for Each K]
    E --> F[Estimate Elbow K]
    F --> G[Generate Elbow Chart]
    G --> H[Save Chart Artifact]
    H --> I[User Selects K]
    I --> J[Update Selected K]
```

- **Tables Used:**
  - `elbow_searches`
  - `elbow_search_results`
  - `artifacts`

---

## 12. TECHNICAL CONSIDERATIONS

### 12.1. Managing True Labels
Clustering is an unsupervised learning problem, and real-world datasets may lack labels. However, benchmark datasets may contain ground-truth labels for evaluation using ARI and label comparisons.

Therefore:
- Do not assume the last column is the target by default.
- Store `has_target` and `target_column` in `datasets`.
- Exclude the target column from clustering features.
- Maintain row-order mapping between the original dataset and the preprocessed dataset.
- When required, read true labels from the original dataset using the corresponding mapping.

### 12.2. Managing Multi-Initialization Results
IP-DCA can execute multiple initializations via `n_init`. The system must distinguish between:
- Results of each individual initialization.
- The best selected result.
- The summary result of the experiment.

`experiment_initializations` stores details of each run, while `experiment_results` stores the best selected result. Solution selection criteria must align with the algorithm implementation—such as selecting based on the penalized objective if that is the criterion used by the core module.

### 12.3. Managing Execution States
Clustering algorithms can take significant time to execute. Consequently, an HTTP request should not be held open for the entire execution duration.

The backend should:
1. Create the experiment.
2. Persist status as `PENDING`.
3. Enqueue the task.
4. Transition status to `RUNNING`.
5. Update progress periodically.
6. Persist results.
7. Transition status to `COMPLETED` or `FAILED`.

Task cancellation requires an actual cancellation mechanism in the execution layer; merely updating the status in the database does not terminate the running algorithm.

### 12.4. Managing Large Outputs
Large arrays should not be stored directly in the database, such as:
- Labels.
- Membership matrices.
- Objective histories.
- PCA coordinates for the entire dataset.

These outputs should be persisted as files, with the database storing only the corresponding file paths and metadata.

### 12.5. Experiment Reproducibility
To ensure reproducibility of results, the system must persist:
- The dataset used.
- Dataset version or checksum.
- Preprocessing configuration.
- Fitted preprocessing pipeline.
- Algorithm and implementation version.
- Algorithm hyperparameters.
- Random seed.
- Relevant library versions.
- Results of each initialization.

Storing only algorithm hyperparameters without preserving dataset versions and preprocessing artifacts may compromise exact reproducibility.

### 12.6. Data Protection
Bank customer datasets may contain personally identifiable information (PII) or sensitive attributes. The system must ensure:
- Unnecessary sensitive data is not persisted.
- File access permissions are restricted.
- Physical file paths are never directly exposed.
- Data anonymization mechanisms are provided.
- Data retention and deletion policies are enforced.
- Identifying information is excluded from exported reports unless strictly necessary.

---

## 13. DATABASE DEPLOYMENT ORDER

To prevent Foreign Key creation errors, tables should be created in dependency order.

**Phase 1: Dataset and Preprocessing**
1. `datasets`
2. `dataset_columns`
3. `dataset_validation_reports`
4. `preprocessing_configs`
5. `preprocessing_runs`

**Phase 2: Experiment and Clustering**
1. `experiments`
2. `experiment_configs`
3. `experiment_results`
4. `experiment_metrics`
5. `experiment_initializations`
6. `experiment_status_logs`

**Phase 3: Algorithm Analysis**
1. `elbow_searches`
2. `elbow_search_results`
3. `algorithm_comparisons`
4. `comparison_runs`
5. `sensitivity_analyses`
6. `sensitivity_runs`

**Phase 4: Cluster Analysis and Artifacts**
1. `cluster_profiles`
2. `cluster_profile_features`
3. `artifacts`

**Phase 5: Data Privacy**
1. `privacy_assessments`
2. `anonymization_runs`
3. `data_retention_policies`

> **Note:** `artifacts` references multiple tables and should therefore be created after its respective owner tables.

---

## 14. CONCLUSION

The Database Schema is designed based on the 12 Service Contract groups and 61 Use Cases of the bank customer clustering system using IP-DCA.

The design comprises **23 tables**, organized into 6 business groups:
1. Dataset Management.
2. Preprocessing.
3. Experiment & Clustering.
4. Algorithm Analysis.
5. Cluster Analysis & Artifacts.
6. Data Privacy.

The storage architecture combines MySQL 8.0 and File Storage on the `D:` drive, where the database manages metadata, configurations, execution states, and evaluation metrics, while File Storage handles datasets, intermediate artifacts, array outputs, and reports.

This design fulfills the following requirements:
- Dataset lifecycle management.
- Preprocessing configuration reuse.
- IP-DCA execution and progress tracking.
- Persistence of clustering results and evaluation metrics.
- Optimal cluster count $K$ search.
- Multi-algorithm comparison.
- Hyperparameter sensitivity analysis.
- Customer cluster profiling and interpretation.
- Management of experiments and output artifacts.
- Data privacy protection and retention lifecycle management.

The Database Schema serves as the baseline for implementing the SQL DDL, Repositories, Services, and API Contracts for the system.

---

- **Document:** Database Design v1.0
- **DBMS:** MySQL 8.0
- **Storage Engine:** InnoDB
- **Total Tables:** 23
- **Scope:** Core + Advanced