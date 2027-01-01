from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.modules.products.schemas import (
    IngredientResponse,
    ProductConflictResponse,
    ProductCreateRequest,
    ProductDetailResponse,
    ProductFavoriteResponse,
    ProductOCRResponse,
    ProductResponse,
    ProductScanRequest,
)
from app.modules.products.service import (
    add_favorite,
    create_product_from_scan,
    delete_product,
    get_ingredient,
    get_user_scanned_products,
    ingredient_conflicts_for_product,
    list_favorites,
    list_products,
    product_detail,
    recent_scans,
    remove_favorite,
    scan_product,
    scan_product_with_vlm,
    user_ingredient_conflicts,
)
from app.modules.products.vlm_ocr import OCRIngredient
from app.modules.users.models import User

router = APIRouter(prefix='/products', tags=['products'])


@router.get('', response_model=list[ProductResponse])
def get_products(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProductResponse]:
    return list_products(db, current_user, search=search, category=category)


@router.post('/scan', response_model=ProductResponse)
def post_scan_product(
    payload: ProductScanRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductResponse:
    return scan_product(
        db,
        current_user,
        barcode=payload.barcode,
        name=payload.name,
        scan_method=payload.scan_method,
    )


@router.post('', response_model=ProductResponse)
def post_product(
    payload: ProductCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductResponse:
    structured: list[OCRIngredient] | None = None
    if payload.structured_ingredients:
        structured = [
            OCRIngredient(name=i.name, dosage=i.dosage)
            for i in payload.structured_ingredients
        ]
    return create_product_from_scan(
        db,
        current_user,
        name=payload.name,
        brand=payload.brand,
        barcode=payload.barcode,
        category=payload.category,
        drug_form=payload.drug_form,
        ingredients_text=payload.ingredients_text,
        structured_ingredients=structured,
        scan_method=payload.scan_method,
    )


SCAN_OCR_MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10MB


@router.post('/scan-ocr', response_model=ProductOCRResponse)
async def post_scan_product_ocr(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductOCRResponse:
    content_type = request.headers.get('content-type', '').lower()
    image_url = None
    raw_text = None
    scan_method = 'vlm_ocr'
    image_bytes = None
    mime_type = None

    if 'multipart/form-data' in content_type:
        form = await request.form()
        file = form.get('file')
        raw_text_value = form.get('raw_text')
        scan_method_value = form.get('scan_method')

        raw_text = str(raw_text_value) if raw_text_value is not None else None
        scan_method = (
            str(scan_method_value)
            if scan_method_value is not None
            else scan_method
        )

        if file is not None and hasattr(file, 'read'):
            chunks: list[bytes] = []
            total = 0
            while True:
                chunk = await file.read(65536)
                if not chunk:
                    break
                total += len(chunk)
                if total > SCAN_OCR_MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f'Upload exceeds {SCAN_OCR_MAX_UPLOAD_BYTES // (1024 * 1024)}MB limit',
                    )
                chunks.append(chunk)
            image_bytes = b''.join(chunks)
            mime_type = getattr(file, 'content_type', None)
    else:
        try:
            payload = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail='Invalid JSON body')
        image_url = payload.get('image_url')
        raw_text = payload.get('raw_text')
        scan_method = payload.get('scan_method') or scan_method

    return ProductOCRResponse(
        **scan_product_with_vlm(
            db,
            current_user,
            image_url=image_url,
            raw_text=raw_text,
            scan_method=scan_method,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    )


@router.get('/recent-scans', response_model=list[dict])
def get_recent_scans(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    rows = recent_scans(db, current_user)
    return [
        {
            'id': row.id,
            'product_id': row.product_id,
            'barcode': row.barcode,
            'query_text': row.query_text,
            'scan_method': row.scan_method,
            'created_at': row.created_at,
        }
        for row in rows
    ]


@router.get('/favorites', response_model=list[ProductResponse])
def get_favorites(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProductResponse]:
    return list_favorites(db, current_user)


@router.post('/{product_id}/favorite', response_model=ProductFavoriteResponse)
def post_favorite(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductFavoriteResponse:
    add_favorite(db, current_user, product_id)
    return ProductFavoriteResponse(
        message='Added to favorites.', product_id=product_id
    )


@router.delete('/{product_id}/favorite', response_model=ProductFavoriteResponse)
def delete_favorite(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductFavoriteResponse:
    remove_favorite(db, current_user, product_id)
    return ProductFavoriteResponse(
        message='Removed from favorites.', product_id=product_id
    )


@router.get('/library', response_model=list[ProductResponse])
def get_user_library(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProductResponse]:
    return get_user_scanned_products(db, current_user)


@router.get('/conflicts', response_model=list[ProductConflictResponse])
def get_user_conflicts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProductConflictResponse]:
    return user_ingredient_conflicts(db, current_user)


@router.get('/ingredients/{ingredient_id}', response_model=IngredientResponse)
def read_ingredient(
    ingredient_id: str, db: Session = Depends(get_db)
) -> IngredientResponse:
    # Ingredients are shared catalog entities; this endpoint stays public by design.
    return get_ingredient(db, ingredient_id)


@router.get(
    '/{product_id}/conflicts', response_model=list[ProductConflictResponse]
)
def get_product_conflicts(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProductConflictResponse]:
    return ingredient_conflicts_for_product(db, current_user, product_id)


@router.get('/{product_id}', response_model=ProductDetailResponse)
def read_product_detail(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductDetailResponse:
    return ProductDetailResponse(**product_detail(db, current_user, product_id))


@router.delete('/{product_id}', response_model=ProductFavoriteResponse)
def delete_user_product(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProductFavoriteResponse:
    delete_product(db, current_user, product_id)
    return ProductFavoriteResponse(
        message='Đã xóa sản phẩm khỏi thư viện của bạn.', product_id=product_id
    )
