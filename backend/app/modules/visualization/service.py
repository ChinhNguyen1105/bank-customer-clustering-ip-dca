import numpy as np
from sklearn.decomposition import PCA
from sqlalchemy.orm import Session
from app.core.exceptions import ResourceConflictError, ResourceNotFoundError
from app.modules.experiments.models import Experiment
from app.modules.evaluation.data import load_experiment_data, load_labels

class VisualizationService:
    def __init__(self, session: Session): self.session=session

    def _load(self, experiment_id):
        raw=str(experiment_id).removeprefix("exp_")
        if not raw.isdigit() or int(raw)<1: raise ResourceNotFoundError("Experiment", experiment_id)
        exp=self.session.get(Experiment,int(raw))
        if exp is None: raise ResourceNotFoundError("Experiment", experiment_id)
        X,names,true_labels,target=load_experiment_data(self.session,exp)
        labels=load_labels(exp)
        if len(labels)!=len(X): raise ResourceConflictError("Stored labels do not match the experiment input sample count.", error_code="RESULT_SHAPE_MISMATCH")
        return exp,X,names,labels,true_labels,target

    @staticmethod
    def _indices(labels, sample_size, random_state):
        n=len(labels)
        if sample_size is None or sample_size>=n: return np.arange(n)
        unique=np.unique(labels)
        if len(unique)>sample_size: raise ResourceConflictError("sample_size must be at least the number of clusters.", error_code="INVALID_SAMPLE_SIZE")
        rng=np.random.default_rng(random_state)
        chosen=[int(rng.choice(np.flatnonzero(labels==c))) for c in unique]
        rest=np.setdiff1d(np.arange(n),np.asarray(chosen,dtype=int))
        return np.concatenate([chosen,rng.choice(rest,size=sample_size-len(chosen),replace=False)]).astype(int)

    def pca(self, experiment_id, dimensions=2, sample_size=5000, random_state=42):
        if dimensions not in (2,3): raise ResourceConflictError("dimensions must be 2 or 3.", error_code="INVALID_DIMENSIONS")
        exp,X,names,labels,true_labels,target=self._load(experiment_id)
        idx=self._indices(labels,sample_size,random_state)
        n_components=min(dimensions,X.shape[1],len(idx))
        pca=PCA(n_components=n_components,random_state=random_state)
        projected=pca.fit_transform(X[idx])
        if n_components<dimensions: projected=np.column_stack([projected,np.zeros((len(idx),dimensions-n_components))])
        points=[]
        for row,pos in zip(projected,idx):
            point={"x":float(row[0]),"y":float(row[1]),"cluster":int(labels[pos])}
            if dimensions==3: point["z"]=float(row[2])
            if true_labels is not None: point["true_label"]=str(true_labels[pos])
            points.append(point)
        centers=[]
        center_data=exp.result.centers_data or []
        if center_data:
            center_projected=pca.transform(np.asarray(center_data,dtype=float))
            for i,row in enumerate(center_projected):
                coords={"x":float(row[0]),"y":float(row[1]),"cluster":i}
                if dimensions==3: coords["z"]=float(row[2]) if len(row)>2 else 0.0
                centers.append(coords)
        return {"experiment_id":f"exp_{exp.id}","method":"PCA","dimensions":dimensions,
                "explained_variance_ratio":[float(v) for v in pca.explained_variance_ratio_],
                "points":points,"centers":centers,"evaluated_samples":len(idx),
                "feature_space":"preprocessed" if exp.preprocessing_run_id else "dataset_features"}

    def clusters(self, experiment_id, method="PCA", dimensions=2, sample_size=5000, random_state=42):
        if method.upper() != "PCA": raise ResourceConflictError("Only PCA projection is currently supported.", error_code="UNSUPPORTED_PROJECTION")
        return self.pca(experiment_id,dimensions,sample_size,random_state)

    def distribution(self, experiment_id):
        exp,X,names,labels,true_labels,target=self._load(experiment_id)
        unique,counts=np.unique(labels,return_counts=True); total=len(labels)
        return {"experiment_id":f"exp_{exp.id}","total_samples":total,"clusters":[{"cluster_label":int(c),"sample_count":int(n),"percentage":float(n*100/total)} for c,n in zip(unique,counts)]}

    def label_comparison(self, experiment_id, target_column=None):
        exp,X,names,labels,true_labels,target=self._load(experiment_id)
        if true_labels is None: raise ResourceConflictError("Dataset has no ground-truth labels.", error_code="GROUND_TRUTH_NOT_FOUND")
        if target_column and target_column != target: raise ResourceConflictError("Requested target column is not the experiment ground-truth column.", error_code="TARGET_LABELS_NOT_FOUND")
        pairs,counts=np.unique(np.asarray([(str(p),str(t)) for p,t in zip(labels,true_labels)],dtype=str),axis=0,return_counts=True)
        return {"experiment_id":f"exp_{exp.id}","target_column":target,"labels":[{"predicted_cluster":int(p),"true_label":str(t),"count":int(n)} for (p,t),n in zip(pairs,counts)]}

    def cluster_centers(self, experiment_id):
        exp,X,names,labels,true_labels,target=self._load(experiment_id)
        centers=np.asarray(exp.result.centers_data,dtype=float)
        if centers.ndim!=2 or centers.shape[1]!=len(names): raise ResourceConflictError("Stored cluster centers do not match the experiment feature dimensions.", error_code="CENTER_SHAPE_MISMATCH")
        return {"experiment_id":f"exp_{exp.id}","coordinate_space":"preprocessed" if exp.preprocessing_run_id else "dataset_features","feature_names":names,
                "centers":[{"cluster_label":i,"center":{name:float(value) for name,value in zip(names,row)}} for i,row in enumerate(centers)]}
