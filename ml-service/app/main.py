"""Sales prediction service for the VINT Wine Business Manager module.

The Express API sends monthly sales here and receives estimates back. This
service has no database and no accounts. It must only be reachable by the API,
never directly from the internet.
"""
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator

from .model import NotEnoughData, train

app = FastAPI(title="VINT Wine sales prediction", docs_url="/docs", redoc_url=None)


class ProductSales(BaseModel):
    id: int
    # One value per month. None means "no records for that month".
    sales: list[float | None]


class TrainRequest(BaseModel):
    months: list[str] = Field(min_length=1, max_length=240)
    products: list[ProductSales] = Field(min_length=1, max_length=500)
    horizon: int = Field(ge=1, le=6)
    holdout: int = Field(ge=1, le=6)

    @model_validator(mode="after")
    def same_length(self):
        if any(len(product.sales) != len(self.months) for product in self.products):
            raise ValueError("Every product needs one value per month.")
        return self


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/train")
def train_model(request: TrainRequest):
    try:
        return train(
            request.months,
            {product.id: product.sales for product in request.products},
            request.horizon,
            request.holdout,
        )
    except NotEnoughData as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
