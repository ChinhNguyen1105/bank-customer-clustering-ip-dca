from copy import deepcopy
from app.core.exceptions import ResourceNotFoundError

# Values are maintained alongside app/algorithms/ip_dca/dca.py. Do not list
# algorithms that are only mentioned in the specification but not executable.
IP_DCA = {
    "algorithm_code": "IP_DCA",
    "name": "Improved Proximal Difference-of-Convex Algorithm",
    "category": "PARTITIONAL_CLUSTERING",
    "description": (
        "An implementation of the proximal Difference-of-Convex Algorithm for "
        "Minimum Sum-of-Squares Clustering. The implementation performs multiple "
        "k-means++ initializations, optionally applies VNS initialization, and "
        "selects the run with the lowest penalized objective."
    ),
    "documentation": {
        "algorithm_code": "IP_DCA",
        "algorithm_name": "Improved Proximal Difference-of-Convex Algorithm",
        "description": (
            "IP-DCA optimizes a fuzzy membership matrix and cluster-centre matrix "
            "for the Minimum Sum-of-Squares Clustering problem. The implementation "
            "uses a proximal DCA update, simplex projection for memberships, and "
            "ball projection for centres. It repeats the procedure for n_init "
            "initializations and retains the smallest penalized objective."
        ),
        "objective_function": "F1(U, V) = F(U, V) + t * p(U)",
        "references": [],
        "implementation_notes": (
            "No academic citation/version identifier is configured in this source "
            "package. Add the team's selected paper/reference before claiming a "
            "specific publication alignment."
        ),
    },
    "objective_function": {
        "algorithm_code": "IP_DCA",
        "name": "Penalized MSSC objective",
        "formula": "F1(U, V) = F(U, V) + t * p(U)",
        "components": [
            {"symbol": "F(U, V)", "formula": "sum_k sum_i u_ik^2 * ||x_k - v_i||^2", "meaning": "Soft minimum-sum-of-squares clustering objective."},
            {"symbol": "p(U)", "formula": "sum_i sum_k u_ik * (1 - u_ik)", "meaning": "Membership penalty; it is zero for hard 0/1 memberships."},
            {"symbol": "t", "formula": "t > 0", "meaning": "Penalty weight supplied as an algorithm parameter."},
            {"symbol": "U", "formula": "u_ik >= 0; sum_i u_ik = 1", "meaning": "Membership matrix; each sample's memberships lie on the probability simplex."},
            {"symbol": "V", "formula": "cluster-centre matrix", "meaning": "Rows of V are cluster centres."},
        ],
        "additional_metrics": [
            {"name": "hard_mssc", "formula": "MSSC computed from argmax(U) labels and arithmetic-mean centres", "meaning": "Hard-label MSSC reported separately from the optimized soft MSSC."},
            {"name": "normalized_penalty", "formula": "p(U) / (n * (1 - 1/c))", "meaning": "Penalty normalized by its maximum over the column simplex."},
        ],
    },
    "update_process": {
        "algorithm_code": "IP_DCA",
        "steps": [
            "Validate the finite two-dimensional input matrix, cluster count, and algorithm parameters.",
            "Generate k-means++ initial centres; optionally refine the centres using VNS initialization.",
            "Construct a hard initial membership matrix by assigning each sample to its nearest centre.",
            "Compute a safe initial proximal parameter rho and attempt controlled rho reduction.",
            "Apply the proximal DCA update to membership and centre variables.",
            "Project membership columns onto the probability simplex and centre rows onto the prescribed Euclidean ball.",
            "Evaluate the penalized objective and stop an iteration sequence when the update change is within tol, the objective increases, or max_iter is reached.",
            "Repeat for n_init starts and retain the result with the smallest penalized objective.",
            "Convert memberships to hard labels using argmax and report soft MSSC, hard MSSC, penalty, and penalized objective.",
        ],
        "stopping_criteria": [
            "The norm of the change in membership and centre variables is less than or equal to tol.",
            "The penalized objective increases beyond the numerical rounding tolerance.",
            "The configured iteration limit max_iter is reached.",
        ],
    },
    "parameters": [
        {"name": "n_clusters", "type": "integer", "required": True, "default_value": None, "min_value": 2, "max_value": None, "description": "Number of clusters; must not exceed the number of samples."},
        {"name": "t", "type": "number", "required": False, "default_value": 10.0, "min_value": 0, "exclusive_minimum": True, "description": "Positive weight of the membership penalty."},
        {"name": "max_iter", "type": "integer", "required": False, "default_value": 1000, "min_value": 1, "description": "Maximum DCA iterations per initialization."},
        {"name": "tol", "type": "number", "required": False, "default_value": 1e-6, "min_value": 0, "exclusive_minimum": True, "description": "Positive tolerance for the norm of the variable update."},
        {"name": "random_state", "type": "integer", "required": False, "default_value": 42, "description": "Seed used to make initialization reproducible."},
        {"name": "n_init", "type": "integer", "required": False, "default_value": 10, "min_value": 1, "description": "Number of independent initializations; the best penalized objective is retained."},
        {"name": "vns_init", "type": "boolean", "required": False, "default_value": True, "description": "Whether to apply Variable Neighborhood Search initialization after k-means++."},
    ],
}

class AlgorithmDocumentationService:
    def list_algorithms(self):
        kmeans = {
            "algorithm_code": "KMEANS", "name": "K-Means", "category": "PARTITIONAL_CLUSTERING",
            "description": "Centroid-based clustering algorithm available in the algorithm-comparison workflow.",
            "documentation": {"algorithm_code": "KMEANS", "algorithm_name": "K-Means", "description": "The comparison workflow executes scikit-learn KMeans on the selected numeric feature matrix.", "objective_function": "sum_j ||x_j - mu_{label(j)}||^2", "references": [], "implementation_notes": "Runtime behavior and defaults are delegated to the installed scikit-learn KMeans implementation."},
            "objective_function": {"algorithm_code": "KMEANS", "name": "Within-cluster sum of squares", "formula": "sum_j ||x_j - mu_{label(j)}||^2", "components": [{"symbol": "mu_i", "formula": "mean of samples assigned to cluster i", "meaning": "Centroid of cluster i."}], "additional_metrics": []},
            "update_process": {"algorithm_code": "KMEANS", "steps": ["Initialize cluster centroids using the configured scikit-learn initialization behavior.", "Assign each sample to its nearest centroid.", "Recompute each centroid as the arithmetic mean of its assigned samples.", "Repeat assignment and centroid updates until the estimator stopping condition is met."], "stopping_criteria": ["The estimator reaches its configured maximum iteration count or its centroid movement tolerance."]},
            "parameters": [
                {"name": "n_clusters", "type": "integer", "required": True, "default_value": None, "min_value": 1, "description": "Number of clusters; supplied by the comparison request."},
                {"name": "random_state", "type": "integer", "required": False, "default_value": 42, "description": "Seed used by the comparison service when none is supplied."},
                {"name": "n_init", "type": "integer|string", "required": False, "default_value": None, "description": "Optional scikit-learn KMeans initialization count; omitted to use the installed library default."},
                {"name": "max_iter", "type": "integer", "required": False, "default_value": None, "description": "Optional maximum number of iterations; omitted to use the installed library default."},
                {"name": "tol", "type": "number", "required": False, "default_value": None, "description": "Optional convergence tolerance; omitted to use the installed library default."},
            ],
        }
        self._catalog = {"IP_DCA": IP_DCA, "KMEANS": kmeans}
        return [{k: deepcopy(item[k]) for k in ("algorithm_code", "name", "category", "description")} for item in self._catalog.values()]

    def _get(self, algorithm_code: str):
        # The IP-DCA and K-Means entries correspond to executable implementations
        # in the core and comparison modules. FCM/HIERARCHICAL are not listed.
        if not hasattr(self, "_catalog"):
            self.list_algorithms()
        code = algorithm_code.strip().upper()
        if code not in self._catalog: raise ResourceNotFoundError("Algorithm", algorithm_code)
        return self._catalog[code]

    def documentation(self, algorithm_code: str): return deepcopy(self._get(algorithm_code)["documentation"])
    def objective_function(self, algorithm_code: str): return deepcopy(self._get(algorithm_code)["objective_function"])
    def update_process(self, algorithm_code: str): return deepcopy(self._get(algorithm_code)["update_process"])
    def parameters(self, algorithm_code: str):
        item = self._get(algorithm_code)
        return {"algorithm_code": item["algorithm_code"], "parameters": deepcopy(item["parameters"])}
