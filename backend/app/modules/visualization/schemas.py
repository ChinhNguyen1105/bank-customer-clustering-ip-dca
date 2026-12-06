from pydantic import BaseModel

class VisualizationPoint(BaseModel):
    x: float
    y: float
    z: float | None = None
    cluster: int
    true_label: str | None = None
