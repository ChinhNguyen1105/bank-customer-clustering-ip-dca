from copy import deepcopy
from app.core.exceptions import ResourceNotFoundError

# Values are maintained alongside app/algorithms/model/{dca,kmeans,fcm}.py and
# app/algorithms/compare.py. Only executable algorithms in app/algorithms are listed.
IP_DCA = {
    "algorithm_code": "IP_DCA",
    "name": "Improved Proximal Difference-of-Convex Algorithm",
    "category": "PARTITIONAL_CLUSTERING",
    "description": (
        "An implementation of the Improved Proximal Difference-of-Convex Algorithm for "
        "Minimum Sum-of-Squares Clustering (MSSC). It performs multiple k-means++ "
        "initializations, refines starts with Variable Neighborhood Search (VNS) by "
        "default, and retains the solution with the lowest penalized objective."
    ),
    "documentation": {
        "algorithm_code": "IP_DCA",
        "algorithm_name": "Improved Proximal Difference-of-Convex Algorithm",
        "description": (
            "IP-DCA optimizes a soft column-simplex membership matrix U and cluster-center "
            "matrix V for the penalized Minimum Sum-of-Squares Clustering objective "
            "F1(U, V) = F(U, V) + t * p(U). It starts from a convexity-guaranteeing proximal "
            "bound rho, performs up to 20 controlled rho-reduction steps (0.9x), projects "
            "memberships onto the probability simplex and centers onto a Euclidean ball of "
            "radius r = sqrt(sum ||x_k||^2), and repeats across n_init starts."
        ),
        "key_properties": [
            "Monotonic descent of the penalized MSSC objective F1(U, V) with automatic fallback to rho_bound if an update increases F1.",
            "Concave membership penalty t * sum u_ik(1 - u_ik) drives soft simplex memberships toward 0/1 hard partitions.",
            "Multi-start k-means++ initialization paired with bounded Hamming-neighborhood VNS local search.",
        ],
        "objective_function": "F1(U, V) = F(U, V) + t * p(U)",
        "references": [],
        "implementation_notes": (
            "Aligned directly with app/algorithms/model/dca.py. Reports both soft MSSC "
            "F(U, V) and arithmetic-mean hard MSSC computed from argmax(U) cluster labels."
        ),
    },
    "objective_function": {
        "algorithm_code": "IP_DCA",
        "name": "Penalized MSSC objective",
        "formula": "F1(U, V) = F(U, V) + t * p(U)",
        "components": [
            {"symbol": "F(U, V)", "formula": "sum_k sum_i u_ik^2 * ||x_k - v_i||^2", "meaning": "Soft minimum-sum-of-squares clustering objective."},
            {"symbol": "p(U)", "formula": "sum_i sum_k u_ik * (1 - u_ik)", "meaning": "Membership penalty; equals zero when U is a hard 0/1 assignment matrix."},
            {"symbol": "t", "formula": "t > 0", "meaning": "Penalty weight parameter controlling binary membership enforcement (default 10.0)."},
            {"symbol": "U", "formula": "u_ik >= 0; sum_i u_ik = 1", "meaning": "Membership matrix of shape (c, n); each sample column lies on the probability simplex."},
            {"symbol": "V", "formula": "||v_i||_2 <= r, r = ||X||_F", "meaning": "Cluster-center matrix of shape (c, d) constrained within the Euclidean ball containing optimal centroids."},
        ],
        "additional_metrics": [
            {"name": "hard_mssc", "formula": "sum_k ||x_k - mu_{argmax_i u_ik}||^2", "meaning": "Hard-label MSSC recomputed from argmax(U) labels and arithmetic-mean centers."},
            {"name": "normalized_penalty", "formula": "p(U) / (n * (1 - 1/c))", "meaning": "Penalty normalized by its maximum value over column-simplex memberships."},
            {"name": "rho", "formula": "n[(alpha^2/n + 1) + sqrt((alpha^2/n + 1)^2 + 16 alpha^2/n)]", "meaning": "Convexity bound proximal parameter, adaptively reduced by 0.9x up to 20 steps while descent holds."},
        ],
    },
    "update_process": {
        "algorithm_code": "IP_DCA",
        "steps": [
            "Validate finite 2D feature matrix X, cluster count 2 <= c <= n, and positive parameters.",
            "Generate k-means++ initial centers; when vns_init=True, refine centers with bounded Hamming-neighborhood VNS.",
            "Construct hard initial membership matrix U (0/1) by assigning each sample to its nearest initial center.",
            "Compute ball radius r = ||X||_F and safe proximal bound rho_bound, then attempt up to 20 controlled rho *= 0.9 reduction steps.",
            "Compute proximal DC Dual/Gradient step: Y = rho*U - 2*U*D + 2*t*U - t and Z = rho*V - 2*(V * sum_k(U^2) - U^2 @ X).",
            "Project Y / rho column-wise onto the probability simplex and Z / rho row-wise onto the Euclidean ball B(0, r).",
            "Restore rho = rho_bound if F1 increases when rho < rho_bound; stop iteration when ||(U, V)^{l+1} - (U, V)^l||_F <= tol, F1 increases, or max_iter is reached.",
            "Repeat across n_init independent starts and retain the run with the smallest penalized objective F1(U, V).",
            "Extract hard cluster labels via argmax(U, axis=0) and report soft MSSC, hard MSSC, penalty, normalized penalty, and rho diagnostics.",
        ],
        "stopping_criteria": [
            "Frobenius norm of variable update sqrt(||U^{l+1} - U^l||_F^2 + ||V^{l+1} - V^l||_F^2) <= tol.",
            "Penalized objective F1(U, V) increases beyond floating-point rounding tolerance.",
            "Iteration count reaches max_iter.",
        ],
    },
    "parameters": [
        {"name": "n_clusters", "type": "integer", "required": True, "default_value": None, "min_value": 2, "max_value": None, "constraints": "2 <= n_clusters <= n_samples", "description": "Number of clusters c; must be between 2 and the number of samples."},
        {"name": "t", "type": "number", "required": False, "default_value": 10.0, "min_value": 0, "exclusive_minimum": True, "constraints": "t > 0", "description": "Positive penalty weight for p(U) in F1(U, V) = F(U, V) + t * p(U)."},
        {"name": "max_iter", "type": "integer", "required": False, "default_value": 1000, "min_value": 1, "constraints": "max_iter >= 1", "description": "Maximum DCA iterations per initialization."},
        {"name": "tol", "type": "number", "required": False, "default_value": 1e-6, "min_value": 0, "exclusive_minimum": False, "constraints": "tol >= 0 (experiments require tol > 0)", "description": "Convergence tolerance for the joint Frobenius norm of (U, V) updates."},
        {"name": "n_init", "type": "integer", "required": False, "default_value": 10, "min_value": 1, "constraints": "n_init >= 1", "description": "Number of independent k-means++ / VNS initializations; lowest penalized objective is retained."},
        {"name": "vns_init", "type": "boolean", "required": False, "default_value": True, "constraints": "true | false", "description": "Whether to refine k-means++ initial centers with Variable Neighborhood Search (VNS)."},
        {"name": "random_state", "type": "integer", "required": False, "default_value": 42, "constraints": "integer seed", "description": "Deterministic seed used for reproducible initialization."},
    ],
}

KMEANS = {
    "algorithm_code": "KMEANS",
    "name": "K-Means",
    "category": "PARTITIONAL_CLUSTERING",
    "description": (
        "Traditional centroid-based hard partitional clustering implemented in "
        "app/algorithms/model/kmeans.py and benchmarked with multi-start selection in "
        "app/algorithms/compare.py."
    ),
    "documentation": {
        "algorithm_code": "KMEANS",
        "algorithm_name": "Traditional K-Means",
        "description": (
            "Implements classical K-Means clustering directly in NumPy following the "
            "reference paper baseline. Each run samples k distinct data points as initial "
            "centers, alternates nearest-center Euclidean assignment and arithmetic-mean "
            "centroid updates until centers stabilize, and retains the lowest-inertia run "
            "across n_init independent seeds."
        ),
        "key_properties": [
            "Direct NumPy implementation (app/algorithms/model/kmeans.py) rather than external black-box estimators.",
            "Exact centroid stationarity check (np.array_equal) bounded by max_iter.",
            "Multi-start execution across n_init deterministic seeds (random_state + i) retaining minimum inertia (MSSC).",
        ],
        "objective_function": "J(C, V) = sum_{i=1}^N ||x_i - v_{label(i)}||^2",
        "references": [],
        "implementation_notes": (
            "Aligned directly with app/algorithms/model/kmeans.py and run_kmeans_multi_init() "
            "in app/algorithms/compare.py."
        ),
    },
    "objective_function": {
        "algorithm_code": "KMEANS",
        "name": "Within-cluster sum of squares (Inertia / Hard MSSC)",
        "formula": "J(C, V) = sum_{i=1}^N ||x_i - v_{label(i)}||^2",
        "components": [
            {"symbol": "x_i", "formula": "x_i in R^d", "meaning": "Feature vector of sample i."},
            {"symbol": "v_j", "formula": "(1 / |C_j|) * sum_{x in C_j} x", "meaning": "Arithmetic-mean centroid of non-empty cluster j."},
            {"symbol": "label(i)", "formula": "argmin_j ||x_i - v_j||^2", "meaning": "Hard nearest-centroid cluster assignment."},
        ],
        "additional_metrics": [],
    },
    "update_process": {
        "algorithm_code": "KMEANS",
        "steps": [
            "Validate finite 2D feature matrix X and cluster count k.",
            "Sample k distinct rows from X without replacement using random_state + init_index.",
            "Compute squared Euclidean distances from every sample to all k centers.",
            "Assign each sample to the cluster center with minimum squared distance.",
            "Update each non-empty cluster center as the arithmetic mean of its assigned samples.",
            "Stop when cluster centers no longer change (exact equality) or max_iter is reached, then recompute final labels and inertia.",
            "Across n_init starts, retain the clustering solution with the smallest inertia.",
        ],
        "stopping_criteria": [
            "Cluster centers remain identical between consecutive iterations.",
            "The configured maximum iteration count max_iter is reached.",
        ],
    },
    "parameters": [
        {"name": "n_clusters", "type": "integer", "required": True, "default_value": None, "min_value": 2, "constraints": "2 <= n_clusters <= n_samples", "description": "Number of clusters k."},
        {"name": "n_init", "type": "integer", "required": False, "default_value": 10, "min_value": 1, "constraints": "n_init >= 1", "description": "Number of random restarts; lowest inertia solution is retained."},
        {"name": "max_iter", "type": "integer", "required": False, "default_value": 1000, "min_value": 1, "constraints": "max_iter >= 1", "description": "Maximum number of Lloyd iterations per initialization (300 standalone default, 1000 in comparison benchmark)."},
        {"name": "random_state", "type": "integer", "required": False, "default_value": 42, "constraints": "integer seed", "description": "Base random seed incremented per initialization."},
    ],
}

FCM = {
    "algorithm_code": "FCM",
    "name": "Fuzzy C-Means",
    "category": "FUZZY_PARTITIONAL_CLUSTERING",
    "description": (
        "Soft fuzzy partitional clustering algorithm implemented in "
        "app/algorithms/model/fcm.py and benchmarked with multi-start selection in "
        "app/algorithms/compare.py."
    ),
    "documentation": {
        "algorithm_code": "FCM",
        "algorithm_name": "Fuzzy C-Means (FCM)",
        "description": (
            "Fuzzy C-Means assigns each sample fractional memberships across all clusters "
            "controlled by fuzzifier m (fuzziness > 1). The implementation uses chunked "
            "origin-shifted squared distance computation to prevent numerical overflow, "
            "log-space softmax weighting for membership updates, and exact zero-distance "
            "handling. Multi-start comparison runs n_init initializations and evaluates "
            "hard MSSC on argmax(U) labels for fair cross-algorithm comparison."
        ),
        "key_properties": [
            "Numerically stable log-space membership updates with exact zero-distance tie splitting.",
            "Chunked origin-centered squared Euclidean distance evaluation matching IP-DCA's memory efficiency.",
            "Multi-start selection by fuzzy objective J_m(U, V), paired with hard-label MSSC evaluation for fair benchmarking against IP-DCA and K-Means.",
        ],
        "objective_function": "J_m(U, V) = sum_{k=1}^N sum_{i=1}^c u_{ik}^m * ||x_k - v_i||^2",
        "references": [],
        "implementation_notes": (
            "Aligned directly with app/algorithms/model/fcm.py and run_fcm_multi_init() "
            "in app/algorithms/compare.py."
        ),
    },
    "objective_function": {
        "algorithm_code": "FCM",
        "name": "Fuzzy C-Means weighted squared-error objective",
        "formula": "J_m(U, V) = sum_{k=1}^N sum_{i=1}^c u_{ik}^m * ||x_k - v_i||^2",
        "components": [
            {"symbol": "u_ik", "formula": "u_ik in [0, 1]; sum_i u_ik = 1", "meaning": "Fuzzy membership degree of sample k in cluster i."},
            {"symbol": "m", "formula": "fuzziness > 1.0", "meaning": "Fuzzifier exponent controlling membership softness (default 2.0)."},
            {"symbol": "v_i", "formula": "(sum_k u_ik^m x_k) / (sum_k u_ik^m)", "meaning": "Fuzzy-weighted cluster center i."},
        ],
        "additional_metrics": [
            {"name": "hard_mssc", "formula": "hard_mssc_objective(X, argmax_i u_ik)", "meaning": "Hard-partition MSSC reported in comparisons so IP-DCA, K-Means, and FCM are evaluated on the exact same MSSC scale."},
        ],
    },
    "update_process": {
        "algorithm_code": "FCM",
        "steps": [
            "Validate finite 2D feature matrix X, cluster count 2 <= c <= n, and fuzzifier m > 1.",
            "Initialize random column-simplex membership matrix U of shape (c, n) and compute initial weighted centers V.",
            "Compute chunked squared Euclidean distances D[i, k] = ||x_k - v_i||^2.",
            "Update memberships U using exact tie-splitting when distance is zero and log-normalized weights -ln(D) / (m - 1) otherwise.",
            "Recompute fuzzy centers V = (U^m @ X) / sum_k(U^m) while preserving previous centers if weight sum is zero.",
            "Stop when Frobenius norm ||U^{l+1} - U^l||_F <= tol or max_iter is reached.",
            "Across n_init starts, retain the solution with lowest fuzzy objective J_m(U, V) and derive hard labels via argmax(U, axis=0).",
        ],
        "stopping_criteria": [
            "Frobenius norm of membership change ||U^{l+1} - U^l||_F <= tol.",
            "Iteration count reaches max_iter.",
        ],
    },
    "parameters": [
        {"name": "n_clusters", "type": "integer", "required": True, "default_value": None, "min_value": 2, "constraints": "2 <= n_clusters <= n_samples", "description": "Number of fuzzy clusters c."},
        {"name": "fuzziness", "type": "number", "required": False, "default_value": 2.0, "min_value": 1.0, "exclusive_minimum": True, "constraints": "fuzziness > 1.0", "description": "Fuzzifier exponent m controlling cluster overlap."},
        {"name": "n_init", "type": "integer", "required": False, "default_value": 10, "min_value": 1, "constraints": "n_init >= 1", "description": "Number of random membership initializations in comparative runs."},
        {"name": "max_iter", "type": "integer", "required": False, "default_value": 1000, "min_value": 1, "constraints": "max_iter >= 1", "description": "Maximum FCM iterations per initialization."},
        {"name": "tol", "type": "number", "required": False, "default_value": 1e-6, "min_value": 0, "exclusive_minimum": False, "constraints": "tol >= 0", "description": "Frobenius norm tolerance on membership matrix updates."},
        {"name": "random_state", "type": "integer", "required": False, "default_value": 42, "constraints": "integer seed", "description": "Base random seed incremented per initialization."},
    ],
}


class AlgorithmDocumentationService:
    def __init__(self):
        self._catalog = {
            "IP_DCA": IP_DCA,
            "KMEANS": KMEANS,
            "FCM": FCM,
        }

    def list_algorithms(self):
        return [
            {
                k: deepcopy(item[k])
                for k in ("algorithm_code", "name", "category", "description")
            }
            for item in self._catalog.values()
        ]

    def _get(self, algorithm_code: str):
        code = algorithm_code.strip().upper().replace("-", "_")
        if code == "DCA":
            code = "IP_DCA"
        if code not in self._catalog:
            raise ResourceNotFoundError("Algorithm", algorithm_code)
        return self._catalog[code]

    def documentation(self, algorithm_code: str):
        return deepcopy(self._get(algorithm_code)["documentation"])

    def objective_function(self, algorithm_code: str):
        return deepcopy(self._get(algorithm_code)["objective_function"])

    def update_process(self, algorithm_code: str):
        return deepcopy(self._get(algorithm_code)["update_process"])

    def parameters(self, algorithm_code: str):
        item = self._get(algorithm_code)
        return {
            "algorithm_code": item["algorithm_code"],
            "parameters": deepcopy(item["parameters"]),
        }
