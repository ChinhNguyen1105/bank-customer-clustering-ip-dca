# SYSTEM USE CASE SPECIFICATION

---

## Table of Contents
- [1. Overview of Functional Groups](#1-overview-of-functional-groups)
- [2. Detailed Use Case List](#2-detailed-use-case-list)
  - [Group 1. Dataset Management](#group-1-dataset-management)
  - [Group 2. Preprocessing and Feature Selection](#group-2-preprocessing-and-feature-selection)
  - [Group 3. Algorithm Documentation and Principles](#group-3-algorithm-documentation-and-principles)
  - [Group 4. IP-DCA Configuration and Execution](#group-4-ip-dca-configuration-and-execution)
  - [Group 5. Cluster Count Search via Elbow Method](#group-5-cluster-count-search-via-elbow-method)
  - [Group 6. Clustering Algorithm Comparison](#group-6-clustering-algorithm-comparison)
  - [Group 7. Parameter Sensitivity and Initialization Analysis](#group-7-parameter-sensitivity-and-initialization-analysis)
  - [Group 8. Clustering Quality Evaluation](#group-8-clustering-quality-evaluation)
  - [Group 9. Clustering Result Visualization](#group-9-clustering-result-visualization)
  - [Group 10. Cluster Interpretation and Application Recommendations](#group-10-cluster-interpretation-and-application-recommendations)
  - [Group 11. Experiment Management and Result Export](#group-11-experiment-management-and-result-export)
  - [Group 12. Financial Data Security and Governance](#group-12-financial-data-security-and-governance)

---

## 1. Overview of Functional Groups

| No. | Functional Group | Use Cases | Count |
| :---: | :--- | :--- | :---: |
| 1 | Dataset Management | `UC01–UC06` | 6 |
| 2 | Preprocessing and Feature Selection | `UC37–UC43` | 7 |
| 3 | Algorithm Documentation and Principles | `UC33–UC36` | 4 |
| 4 | IP-DCA Configuration and Execution | `UC07–UC12` | 6 |
| 5 | Cluster Count Search via Elbow Method | `UC13–UC16` | 4 |
| 6 | Clustering Algorithm Comparison | `UC44–UC47` | 4 |
| 7 | Parameter Sensitivity and Initialization Analysis | `UC49–UC53` | 5 |
| 8 | Clustering Quality Evaluation | `UC17–UC21`, `UC48` | 6 |
| 9 | Result Visualization | `UC22–UC26` | 5 |
| 10 | Cluster Interpretation and Application Recommendations | `UC54–UC58` | 5 |
| 11 | Experiment Management and Result Export | `UC27–UC32` | 6 |
| 12 | Financial Data Security and Governance | `UC59–UC61` | 3 |
| | **Total** | | **61** |

---

## 2. Detailed Use Case List

### Group 1. Dataset Management

> **Objective:** Ingest, manage, and validate datasets used throughout the clustering workflow.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC01` | **Upload Dataset** | Upload a CSV-formatted dataset to the system. The system ingests the file, performs preliminary format checks, and saves it to storage. |
| `UC02` | **View Dataset** | View the list of uploaded datasets, including file name, file size, sample count, attribute count, and upload timestamp. |
| `UC03` | **Preview Dataset** | Preview the data in tabular form, displaying column headers and the first several records. |
| `UC04` | **Validate Dataset** | Validate dataset integrity: missing values, incompatible data types, duplicate records, invalid entries, and other basic data quality issues. |
| `UC05` | **Configure Dataset** | Configure the dataset by specifying the ground-truth label column (if any), selecting or excluding unused columns, and specifying whether ground-truth labels are used during evaluation. |
| `UC06` | **Delete Dataset** | Delete a dataset from the system. The system must check for experiments referencing the dataset and handle dependent data according to defined deletion policies. |

---

### Group 2. Preprocessing and Feature Selection

> **Objective:** Prepare banking customer data into a feature set suitable for clustering algorithms.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC37` | **Select Customer Features** | Select customer attributes for clustering—such as transaction frequency, average balance, transaction value, number or category of products used, and tenure with the bank—optionally assisted by variance-weighted PCA feature contribution ranking (e.g., retaining top features covering 95% cumulative importance). |
| `UC38` | **Handle Missing Values** | Detect and handle missing values using an appropriate method, such as dropping records or imputing statistical values. |
| `UC39` | **Handle Outliers** | Detect and handle outliers in numerical features using a chosen method. |
| `UC40` | **Encode Categorical Features** | Encode categorical features into numerical representations suitable for the algorithm and data semantics. |
| `UC41` | **Normalize Features** | Normalize or scale features to mitigate distortions caused by differing units and magnitudes. |
| `UC42` | **Preview Processed Dataset** | Preview the dataset after feature selection and preprocessing; allows verifying structure and values before running the algorithm. |
| `UC43` | **Save Preprocessing Configuration** | Save the preprocessing configuration—including selected features and applied transformations—to enable reuse and experiment reproducibility. |

> **Business Notes:**
> - Feature selection must be guided by business semantics and data quality rather than defaulting to all columns.
> - Direct customer identifiers should not be used as clustering features.
> - Preprocessing configurations must be linked to experiments to guarantee result reproducibility.

---

### Group 3. Algorithm Documentation and Principles

> **Objective:** Provide theoretical background and specifications for the deployed IP-DCA variant alongside supported baseline algorithms (`K-Means` and `Fuzzy C-Means`).

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC33` | **View Algorithm Documentation** | View documentation describing DCA/IP-DCA and baseline clustering principles (`IP-DCA`, `K-Means`, `Fuzzy C-Means`) aligned with the exact implementations in `app/algorithms/model/`. |
| `UC34` | **View Objective Function** | View the objective function of the selected algorithm (`IP-DCA`, `K-Means`, or `Fuzzy C-Means`), including its mathematical components and meanings. |
| `UC35` | **View Algorithm Update Process** | View the solution update procedure, primary iterative steps, and stopping criteria according to the deployed source code and academic reference. |
| `UC36` | **View Algorithm Parameters** | View the list of algorithm parameters, their meanings, default values, and valid value ranges for the implemented version. |

> **Business Note:** Displayed content must strictly match the actual source code in `app/algorithms/model/` (`dca.py`, `kmeans.py`, `fcm.py`). Do not mix equations, update steps, or parameters from other variants into the documentation of the deployed version.

---

### Group 4. IP-DCA Configuration and Execution

> **Objective:** Allow users to configure and execute the IP-DCA algorithm on prepared datasets.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC07` | **Configure IP-DCA** | Configure parameters of the selected IP-DCA version, including algorithm hyperparameters, stopping criteria, and related settings supported by the codebase. |
| `UC08` | **Select Cluster Count** | Specify the number of clusters $K$ manually or adopt the $K$ value recommended by Elbow Search. |
| `UC09` | **Configure Initialization** | Select and configure a supported initialization method, such as K-Means++ or VNS, along with the number of initializations if supported. |
| `UC10` | **Execute IP-DCA** | Launch the IP-DCA algorithm on the chosen dataset and configuration to produce clustering results. |
| `UC11` | **Monitor Execution** | Track execution status, progress (where determinable), runtime, and operational telemetry of the algorithm. |
| `UC12` | **Cancel Execution** | Submit a cancellation request for an active execution task and update its status once safely stopped or terminated. |

---

### Group 5. Cluster Count Search via Elbow Method

> **Objective:** Evaluate a range of $K$ values to support selecting an appropriate cluster count for IP-DCA.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC13` | **Configure Elbow Search** | Configure the candidate range of $K$ values to explore, including minimum $K$, maximum $K$, and related execution settings. |
| `UC14` | **Execute Elbow Search** | Run IP-DCA across multiple $K$ values within the configured range and record the objective function or metric values used for the Elbow method. |
| `UC15` | **View Elbow Chart** | Display the Elbow chart illustrating the relationship between cluster count $K$ and the corresponding evaluation metric. |
| `UC16` | **Select Estimated K** | Select or confirm the recommended $K$ value from the Elbow chart for subsequent clustering runs. |

---

### Group 6. Clustering Algorithm Comparison

> **Objective:** Compare IP-DCA against K-Means and at least one other clustering algorithm on the same dataset.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC44` | **Select Clustering Algorithms** | Select algorithms to benchmark from the supported core suite (`IP-DCA`, `K-Means`, and `Fuzzy C-Means`), with extensibility for future baselines. |
| `UC45` | **Configure Comparison Algorithms** | Configure required hyperparameters for each selected algorithm (e.g., `t` and `vns_init` for IP-DCA, `fuzziness` for Fuzzy C-Means, `n_init`, `max_iter`, `tol`, and `random_state`), ensuring each method's setup is explicitly recorded. |
| `UC46` | **Execute Algorithm Comparison** | Execute the selected algorithms on the exact same dataset and preprocessed feature set via unified multi-initialization runners to generate comparative outputs. |
| `UC47` | **View Algorithm Comparison Results** | View comparative tables or charts evaluating algorithms across quality metrics (`Hard MSSC`, `Silhouette Score`, `Davies-Bouldin Index`, and `ARI` when ground-truth labels exist), iterations, runtimes, and experimental metadata. |

> **Fair Comparison Principles:**
> - Use the exact same dataset and preprocessed feature set.
> - Hold the cluster count $K$ identical when directly comparing clustering quality.
> - Record configurations, run counts, and experimental conditions for every algorithm.
> - Never conclude one algorithm is superior based on a single metric alone.

---

### Group 7. Parameter Sensitivity and Initialization Analysis

> **Objective:** Evaluate the impact of hyperparameters and initialization strategies on clustering quality, stability, and runtime.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC49` | **Configure Parameter Sensitivity Test** | Select target parameters to test, candidate value ranges or sets, repetition counts, and experimental conditions. |
| `UC50` | **Execute Parameter Sensitivity Test** | Execute multiple clustering runs across varying parameter configurations and persist the corresponding outputs. |
| `UC51` | **Compare Initialization Methods** | Compare clustering outcomes across supported initialization strategies, such as K-Means++ and VNS. |
| `UC52` | **Analyze Parameter Sensitivity** | Analyze the influence of each parameter and initialization strategy on clustering quality, stability, and execution time. |
| `UC53` | **View Sensitivity Analysis Chart** | Display charts illustrating how evaluation metrics vary across parameter values or initialization methods. |

> **Note:** Test only parameters that actually exist in the deployed IP-DCA version. Multiple random seeds may be evaluated to assess solution stability.

---

### Group 8. Clustering Quality Evaluation

> **Objective:** Compute and present evaluation metrics for clustering outputs.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC17` | **Evaluate Clustering** | Perform an overall quality evaluation of clustering results using metrics suited to the dataset and algorithm. |
| `UC18` | **Calculate Silhouette Score** | Compute the Silhouette Score to assess intra-cluster cohesion and inter-cluster separation. |
| `UC19` | **Calculate ARI** | Compute the Adjusted Rand Index (ARI) when ground-truth labels exist to compare predicted clusters against reference labels. |
| `UC20` | **Calculate MSSC** | Compute the Minimum Sum-of-Squares Clustering (MSSC) objective according to the definition aligned with the evaluated algorithm. |
| `UC21` | **View Evaluation Report** | View an evaluation report containing computed metrics, experimental configuration, runtime, and contextual metadata needed to interpret results. |
| `UC48` | **Calculate Davies-Bouldin Index** | Compute the Davies-Bouldin Index to measure inter-cluster similarity; lower values generally indicate better clustering separation under this metric. |

> **Evaluation Notes:**
> - Silhouette Score and Davies-Bouldin Index are internal validation metrics usable without ground-truth labels.
> - ARI is an external validation metric computed only when valid reference labels are present.
> - MSSC depends on data representation and objective function definitions; clarify these explicitly when comparing different algorithms.
> - Do not use MSSC alone to compare clustering quality across solutions with different cluster counts $K$.

---

### Group 9. Clustering Result Visualization

> **Objective:** Facilitate visual inspection of cluster structures and post-clustering data distributions.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC22` | **Visualize Clusters** | Display data points grouped by cluster using appropriate plots in either the original feature space or a dimensionality-reduced space. |
| `UC23` | **Visualize PCA** | Apply Principal Component Analysis (PCA) to reduce dimensionality and project data points into 2D or 3D space. |
| `UC24` | **View Cluster Distribution** | Display the sample count and percentage share belonging to each cluster. |
| `UC25` | **Compare Predicted and True Labels** | Cross-reference predicted cluster labels against ground-truth labels when reference labels exist in the dataset. |
| `UC26` | **View Cluster Centers** | Display cluster center or representative coordinates according to the definition used by the algorithm. |

> **Note:** PCA is primarily intended for visualization and does not replace original input features during metric evaluation unless an experiment is explicitly configured to cluster in reduced space.

---

### Group 10. Cluster Interpretation and Application Recommendations

> **Objective:** Translate clustering results into interpretable customer profiles based on banking attributes and propose suitable business applications.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC54` | **Generate Cluster Profiles** | Aggregate descriptive statistics for each cluster across utilized features, such as mean, median, distribution, and proportions. |
| `UC55` | **View Cluster Profiles** | Display individual cluster profiles, including cluster size and standout characteristics. |
| `UC56` | **Interpret Cluster Characteristics** | Analyze and interpret inter-cluster differences grounded in data statistics while avoiding unsupported claims. |
| `UC57` | **Generate Business Recommendations** | Propose application directions or customer care, retention, and product development strategies tailored to observed cluster traits. |
| `UC58` | **Export Cluster Analysis Report** | Export a comprehensive cluster analysis report covering cluster profiles, key traits, clustering methodology, and business recommendations. |

> **Interpretation Principles:**
> - Base interpretations strictly on features present in the dataset and computed statistical outcomes.
> - Never infer income, repayment capacity, creditworthiness, or sensitive attributes unless directly supported by the data.
> - Recommendations serve strictly as analytical decision-support suggestions, never automated financial decisions targeting individual customers.

---

### Group 11. Experiment Management and Result Export

> **Objective:** Store, query, compare, and export experiment runs to ensure full traceability and reproducibility.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC27` | **Save Experiment** | Persist experiment metadata, including dataset, preprocessing configuration, algorithm, hyperparameters, and results. |
| `UC28` | **View Experiment History** | View the history of executed experiments along with timestamps, datasets, algorithms, and execution statuses. |
| `UC29` | **View Experiment Details** | Inspect detailed records of an experiment, including configuration, execution logs, evaluation metrics, and associated output files. |
| `UC30` | **Compare Experiments** | Compare outcomes across multiple experiments by algorithm, dataset, cluster count, configuration, and evaluation metrics. |
| `UC31` | **Delete Experiment** | Delete an experiment record and its associated result artifacts in accordance with retention policies. |
| `UC32` | **Export Results** | Export clustering outputs, cluster labels, centroids, evaluation metrics, charts, or reports in supported formats such as CSV, JSON, PNG, or PDF. |

---

### Group 12. Financial Data Security and Governance

> **Objective:** Mitigate customer data exposure risks and ensure data is utilized strictly within authorized analytical boundaries.

| ID | Use Case | Description |
| :--- | :--- | :--- |
| `UC59` | **Anonymize Customer Data** | Anonymize or strip direct customer identifiers prior to storage or analysis in compliance with applicable data governance policies. |
| `UC60` | **Configure Data Retention** | Define or enforce retention and deletion policies for datasets and experiment outputs based on retention periods or governance rules. |
| `UC61` | **Validate Sensitive Features** | Inspect and flag sensitive or inappropriate fields for use as clustering features; assist in excluding unnecessary attributes. |

> **Security Principles:**
> - Prioritize anonymized or synthetic datasets during demonstrations and testing.
> - Exclude direct customer identifiers from charts, reports, or exported files unless strictly necessary.
> - Never infer or use sensitive attributes to draw conclusions about individuals.
> - Data retention and deletion must comply with regulatory and legal requirements governing financial data.