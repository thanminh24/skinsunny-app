from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class IngredientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    inci_name: str | None = None
    vietnamese_name: str | None = None
    category: str | None = None
    function_tags: list[str] = []
    safety_level: str | None = None
    ewg_score: int | None = None
    comedogenic_rating: int | None = None
    description: str | None = None
    benefits: list[str] = []
    side_effects: list[str] = []
    suitable_for: list[str] = []
    avoid_if: list[str] = []
    created_at: datetime
    updated_at: datetime


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    barcode: str | None = None
    name: str
    brand: str | None = None
    category: str | None = None
    image_url: str | None = None
    volume_ml: int | None = None
    price_vnd: int | None = None
    country_of_origin: str | None = None
    safety_score: int | None = None
    ewg_score: int | None = None
    comedogenic_rating: int | None = None
    suitable_for: list[str] = []
    not_suitable_for: list[str] = []
    skin_concerns_help: list[str] = []
    description: str | None = None
    is_verified: bool
    drug_form: str | None = None
    created_at: datetime
    updated_at: datetime


class ProductIngredientItem(BaseModel):
    ingredient: IngredientResponse
    concentration_pct: float | None = None
    dosage_text: str | None = None
    position_in_list: int | None = None
    is_key_ingredient: bool


class ProductDetailResponse(BaseModel):
    product: ProductResponse
    ingredients: list[ProductIngredientItem]
    is_favorite: bool


class ConflictProductRef(BaseModel):
    id: str
    name: str


class ProductConflictResponse(BaseModel):
    ingredient_a: IngredientResponse
    ingredient_b: IngredientResponse
    products_a: list[ConflictProductRef] = []
    products_b: list[ConflictProductRef] = []
    conflict_type: str | None = None
    severity: str | None = None
    reason: str | None = None
    alternative_tip: str | None = None
    source_reference: str | None = None


class ProductScanRequest(BaseModel):
    barcode: str | None = None
    name: str | None = None
    scan_method: str = 'barcode'


class OCRIngredientItem(BaseModel):
    name: str
    dosage: str | None = None


class ProductCreateRequest(BaseModel):
    barcode: str | None = None
    name: str
    brand: str | None = None
    category: str | None = None
    drug_form: str | None = None
    ingredients_text: str | None = None
    structured_ingredients: list[OCRIngredientItem] | None = None
    scan_method: str = 'manual'




class ProductOCRRequest(BaseModel):
    image_url: str | None = None
    raw_text: str | None = None
    scan_method: str = 'vlm_ocr'


class ProductOCRResponse(BaseModel):
    provider: str
    brand: str | None = None
    product_name: str | None = None
    drug_form: str | None = None
    category: str | None = None
    is_dermatology_relevant: bool = True
    inci_text: str | None = None
    ingredients: list[OCRIngredientItem] = []
    matched_product_id: str | None = None


class ProductFavoriteResponse(BaseModel):
    message: str
    product_id: str
