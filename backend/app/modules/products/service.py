from __future__ import annotations

import re

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.modules.products.conflict_rules import (
    SAME_PRODUCT_TIP,
    find_rule_conflicts,
)
from app.modules.products.models import (
    Ingredient,
    Product,
    ProductIngredient,
    ProductScanLog,
    UserProductFavorite,
)
from app.modules.products.vlm_ocr import OCRIngredient, VLMIngredientExtractor
from app.modules.users.models import User

_SCALAR_ENRICH_FIELDS = (
    'brand',
    'category',
    'drug_form',
    'description',
    'volume_ml',
    'country_of_origin',
    'safety_score',
    'ewg_score',
    'comedogenic_rating',
)
_JSON_ENRICH_FIELDS = ('suitable_for', 'not_suitable_for', 'skin_concerns_help')


KEY_INGREDIENTS = 3


def _normalize_text(value: str | None) -> str:
    return (value or '').strip().lower()


def _is_empty(value: object) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        return not value.strip()
    if isinstance(value, list):
        return len(value) == 0
    return False


def _find_owned_product(
    db: Session,
    user: User,
    *,
    barcode: str | None = None,
    name: str | None = None,
    brand: str | None = None,
    drug_form: str | None = None,
) -> Product | None:
    query = db.query(Product).filter(Product.owner_user_id == user.id)
    if barcode and barcode.strip():
        return query.filter(Product.barcode == barcode.strip()).first()

    norm_name = _normalize_text(name)
    norm_brand = _normalize_text(brand)
    norm_form = _normalize_text(drug_form)
    for candidate in query.filter(Product.barcode.is_(None)).all():
        if (
            _normalize_text(candidate.name) == norm_name
            and _normalize_text(candidate.brand) == norm_brand
            and _normalize_text(candidate.drug_form) == norm_form
        ):
            return candidate
    return None


def _normalized_sql(column):
    return func.lower(func.trim(func.coalesce(column, '')))


def _find_enrichment_peer(db: Session, product: Product) -> Product | None:
    if product.barcode:
        return (
            db.query(Product)
            .filter(
                Product.barcode == product.barcode, Product.id != product.id
            )
            .order_by(Product.updated_at.desc())
            .first()
        )

    return (
        db.query(Product)
        .filter(
            Product.barcode.is_(None),
            Product.id != product.id,
            _normalized_sql(Product.name) == _normalize_text(product.name),
            _normalized_sql(Product.brand) == _normalize_text(product.brand),
            _normalized_sql(Product.drug_form)
            == _normalize_text(product.drug_form),
        )
        .order_by(Product.updated_at.desc())
        .first()
    )


def _gap_fill_scalars(target: Product, source: Product) -> bool:
    changed = False
    for field in _SCALAR_ENRICH_FIELDS:
        if _is_empty(getattr(target, field)) and not _is_empty(
            getattr(source, field)
        ):
            setattr(target, field, getattr(source, field))
            changed = True
    for field in _JSON_ENRICH_FIELDS:
        if _is_empty(getattr(target, field)) and not _is_empty(
            getattr(source, field)
        ):
            setattr(target, field, list(getattr(source, field)))
            changed = True
    return changed


def _merge_ingredients(db: Session, target: Product, source: Product) -> bool:
    target_links = (
        db.query(ProductIngredient)
        .filter(ProductIngredient.product_id == target.id)
        .all()
    )
    existing_ids = {row.ingredient_id for row in target_links}
    source_links = (
        db.query(ProductIngredient)
        .filter(ProductIngredient.product_id == source.id)
        .all()
    )
    changed = False
    max_position = max(
        (row.position_in_list or 0 for row in target_links), default=0
    )
    for link in source_links:
        if link.ingredient_id in existing_ids:
            continue
        max_position += 1
        db.add(
            ProductIngredient(
                product_id=target.id,
                ingredient_id=link.ingredient_id,
                position_in_list=link.position_in_list or max_position,
                is_key_ingredient=link.is_key_ingredient,
                dosage_text=link.dosage_text,
            )
        )
        existing_ids.add(link.ingredient_id)
        changed = True
    return changed


def _enrich_product_from_peers(db: Session, product: Product) -> None:
    peer = _find_enrichment_peer(db, product)
    if not peer:
        return

    _gap_fill_scalars(product, peer)
    _merge_ingredients(db, product, peer)

    reverse_scalar_changed = _gap_fill_scalars(peer, product)
    reverse_ingredient_changed = _merge_ingredients(db, peer, product)
    if reverse_scalar_changed or reverse_ingredient_changed:
        db.flush()


def list_products(
    db: Session,
    user: User,
    search: str | None = None,
    category: str | None = None,
) -> list[Product]:
    query = db.query(Product).filter(Product.owner_user_id == user.id)
    if search:
        like_pattern = f'%{search.strip()}%'
        query = query.filter(
            or_(
                Product.name.ilike(like_pattern),
                Product.brand.ilike(like_pattern),
            )
        )
    if category:
        query = query.filter(Product.category == category)
    return query.order_by(Product.created_at.desc()).limit(50).all()


def get_product(db: Session, product_id: str, user: User) -> Product:
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.owner_user_id == user.id)
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='Product not found'
        )
    return product


def scan_product(
    db: Session,
    user: User,
    barcode: str | None,
    name: str | None,
    scan_method: str,
) -> Product:
    product = _find_owned_product(db, user, barcode=barcode, name=name)
    if not product:
        product = Product(
            owner_user_id=user.id,
            barcode=barcode,
            name=name or f'Uncatalogued product {barcode or "manual"}',
            brand=None,
            category='unknown',
            is_verified=False,
            suitable_for=[],
            not_suitable_for=[],
            skin_concerns_help=[],
            description='Sản phẩm được tạo tạm từ flow scan thủ công. Cần enrich thêm catalog.',
        )
        db.add(product)
        db.flush()
    log = ProductScanLog(
        user_id=user.id,
        product_id=product.id,
        barcode=barcode,
        query_text=name,
        scan_method=scan_method,
    )
    db.add(log)
    db.flush()
    _enrich_product_from_peers(db, product)
    db.commit()
    db.refresh(product)
    return product


def _add_product(
    db: Session, user: User, name: str, details: dict[str, str | None]
) -> Product:
    """Creates a product owned by the user; blank details become empty."""
    clean = {key: (value or '').strip() for key, value in details.items()}
    product = Product(
        owner_user_id=user.id,
        barcode=clean['barcode'] or None,
        name=name,
        brand=clean['brand'] or None,
        category=clean['category'] or 'unknown',
        drug_form=clean['drug_form'] or None,
        is_verified=False,
        suitable_for=[],
        not_suitable_for=[],
        skin_concerns_help=[],
        description=None,
    )
    db.add(product)
    db.flush()
    return product


def _find_or_add_ingredient(db: Session, name: str) -> Ingredient:
    ingredient = (
        db.query(Ingredient).filter(Ingredient.name.ilike(name)).first()
    )
    if not ingredient:
        ingredient = Ingredient(name=name, inci_name=name)
        db.add(ingredient)
        db.flush()
    return ingredient


def _link_ingredients(
    db: Session, product: Product, items: list[OCRIngredient]
) -> None:
    """Adds the ingredients that the product does not list yet."""
    for position, item in enumerate(items, start=1):
        ingredient = _find_or_add_ingredient(db, item.name)
        exists = (
            db.query(ProductIngredient)
            .filter(
                ProductIngredient.product_id == product.id,
                ProductIngredient.ingredient_id == ingredient.id,
            )
            .first()
        )
        if not exists:
            db.add(
                ProductIngredient(
                    product_id=product.id,
                    ingredient_id=ingredient.id,
                    position_in_list=position,
                    is_key_ingredient=position <= KEY_INGREDIENTS,
                    dosage_text=item.dosage,
                )
            )


def _scanned_items(
    structured: list[OCRIngredient] | None, text: str | None
) -> list[OCRIngredient]:
    if structured:
        return structured
    return [OCRIngredient(name=name) for name in _parse_ingredient_names(text)]


def create_product_from_scan(
    db: Session,
    user: User,
    *,
    name: str,
    brand: str | None = None,
    barcode: str | None = None,
    category: str | None = None,
    drug_form: str | None = None,
    ingredients_text: str | None = None,
    structured_ingredients: list[OCRIngredient] | None = None,
    scan_method: str = 'manual',
) -> Product:
    """Saves a scanned product, or adds to the one the user already has."""
    name = name.strip()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail='Product name is required',
        )
    barcode = barcode.strip() if barcode else None
    details = {'barcode': barcode, 'brand': brand, 'drug_form': drug_form}
    product = _find_owned_product(db, user, name=name, **details)
    if not product:
        details['category'] = category
        product = _add_product(db, user, name, details)
    elif drug_form:
        product.drug_form = drug_form.strip()
    items = _scanned_items(structured_ingredients, ingredients_text)
    _link_ingredients(db, product, items)
    db.add(
        ProductScanLog(
            user_id=user.id,
            product_id=product.id,
            barcode=barcode,
            query_text=name,
            scan_method=scan_method,
        )
    )
    db.flush()
    _enrich_product_from_peers(db, product)
    db.commit()
    db.refresh(product)
    return product


def _parse_ingredient_names(text: str | None) -> list[str]:
    if not text:
        return []
    normalized = re.sub(r'[\n;]+', ',', text)
    seen: set[str] = set()
    names: list[str] = []
    for raw_part in normalized.split(','):
        name = raw_part.strip(' .:-')
        if not name:
            continue
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        names.append(name)
    return names


def recent_scans(db: Session, user: User) -> list[ProductScanLog]:
    return (
        db.query(ProductScanLog)
        .filter(ProductScanLog.user_id == user.id)
        .order_by(ProductScanLog.created_at.desc())
        .limit(20)
        .all()
    )


def get_ingredient(db: Session, ingredient_id: str) -> Ingredient:
    ingredient = db.get(Ingredient, ingredient_id)
    if not ingredient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail='Ingredient not found'
        )
    return ingredient


def is_favorite(db: Session, user_id: str, product_id: str) -> bool:
    return (
        db.query(UserProductFavorite)
        .filter(
            UserProductFavorite.user_id == user_id,
            UserProductFavorite.product_id == product_id,
        )
        .first()
        is not None
    )


def add_favorite(db: Session, user: User, product_id: str) -> None:
    get_product(db, product_id, user)
    favorite = (
        db.query(UserProductFavorite)
        .filter(
            UserProductFavorite.user_id == user.id,
            UserProductFavorite.product_id == product_id,
        )
        .first()
    )
    if favorite:
        return
    db.add(UserProductFavorite(user_id=user.id, product_id=product_id))
    db.commit()


def remove_favorite(db: Session, user: User, product_id: str) -> None:
    get_product(db, product_id, user)
    favorite = (
        db.query(UserProductFavorite)
        .filter(
            UserProductFavorite.user_id == user.id,
            UserProductFavorite.product_id == product_id,
        )
        .first()
    )
    if favorite:
        db.delete(favorite)
        db.commit()


def list_favorites(db: Session, user: User) -> list[Product]:
    favorites = (
        db.query(Product)
        .join(UserProductFavorite, UserProductFavorite.product_id == Product.id)
        .filter(
            UserProductFavorite.user_id == user.id,
            Product.owner_user_id == user.id,
        )
        .order_by(UserProductFavorite.created_at.desc())
        .all()
    )
    return favorites


def product_detail(db: Session, user: User, product_id: str) -> dict:
    product = get_product(db, product_id, user)
    ingredients_links = (
        db.query(ProductIngredient, Ingredient)
        .join(Ingredient, Ingredient.id == ProductIngredient.ingredient_id)
        .filter(ProductIngredient.product_id == product.id)
        .order_by(ProductIngredient.position_in_list.asc())
        .all()
    )
    ingredients = [
        {
            'ingredient': ingredient,
            'concentration_pct': link.concentration_pct,
            'dosage_text': link.dosage_text,
            'position_in_list': link.position_in_list,
            'is_key_ingredient': link.is_key_ingredient,
        }
        for link, ingredient in ingredients_links
    ]
    return {
        'product': product,
        'ingredients': ingredients,
        'is_favorite': is_favorite(db, user.id, product.id),
    }


def _ingredient_product_map(
    db: Session, product_ids: list[str]
) -> dict[str, list[dict]]:
    """Map ingredient_id -> [{id, name}] of the given products that contain it."""
    if not product_ids:
        return {}
    rows = (
        db.query(ProductIngredient.ingredient_id, Product.id, Product.name)
        .join(Product, Product.id == ProductIngredient.product_id)
        .filter(ProductIngredient.product_id.in_(product_ids))
        .all()
    )
    mapping: dict[str, list[dict]] = {}
    for ingredient_id, product_id, product_name in rows:
        mapping.setdefault(ingredient_id, []).append(
            {'id': product_id, 'name': product_name}
        )
    return mapping


def _conflicts_among(
    db: Session, ingredient_ids: list[str], product_ids: list[str]
) -> list[dict]:
    """Return rule conflicts between ingredients, with their products."""
    ingredients = (
        db.query(Ingredient)
        .filter(Ingredient.id.in_(ingredient_ids))
        .order_by(Ingredient.name)
        .all()
    )
    products = _ingredient_product_map(db, product_ids)
    conflicts = find_rule_conflicts(ingredients)
    for conflict in conflicts:
        in_a = products.get(conflict['ingredient_a'].id, [])
        in_b = products.get(conflict['ingredient_b'].id, [])
        conflict.update(products_a=in_a, products_b=in_b)
        ids = {product['id'] for product in [*in_a, *in_b]}
        if len(ids) == 1:
            conflict['conflict_type'] = 'same_product'
            conflict['alternative_tip'] = SAME_PRODUCT_TIP
    return conflicts


def ingredient_conflicts_for_product(
    db: Session, user: User, product_id: str
) -> list[dict]:
    get_product(db, product_id, user)
    ingredient_ids = [
        row.ingredient_id
        for row in db.query(ProductIngredient)
        .filter(ProductIngredient.product_id == product_id)
        .all()
    ]
    return _conflicts_among(db, ingredient_ids, [product_id])


def user_ingredient_conflicts(db: Session, user: User) -> list[dict]:
    """Return all ingredient conflicts across the user's scanned products."""
    product_ids = [
        row.product_id
        for row in db.query(ProductScanLog.product_id)
        .join(Product, Product.id == ProductScanLog.product_id)
        .filter(
            ProductScanLog.user_id == user.id, Product.owner_user_id == user.id
        )
        .distinct()
        .all()
    ]
    if not product_ids:
        return []
    ingredient_ids = list(
        {
            row.ingredient_id
            for row in db.query(ProductIngredient.ingredient_id)
            .filter(ProductIngredient.product_id.in_(product_ids))
            .all()
        }
    )
    return _conflicts_among(db, ingredient_ids, product_ids)


def delete_product(db: Session, user: User, product_id: str) -> None:
    """Delete an owned product and its ingredient links, favorites, and scan logs."""
    product = get_product(db, product_id, user)  # 404 if not owned
    db.query(ProductIngredient).filter(
        ProductIngredient.product_id == product.id
    ).delete(synchronize_session=False)
    db.query(UserProductFavorite).filter(
        UserProductFavorite.product_id == product.id
    ).delete(synchronize_session=False)
    db.query(ProductScanLog).filter(
        ProductScanLog.product_id == product.id
    ).delete(synchronize_session=False)
    db.delete(product)
    db.commit()


def get_user_scanned_products(db: Session, user: User) -> list[Product]:
    subq = (
        db.query(ProductScanLog.product_id)
        .filter(ProductScanLog.user_id == user.id)
        .distinct()
        .subquery()
    )
    return (
        db.query(Product)
        .filter(Product.id.in_(subq), Product.owner_user_id == user.id)
        .order_by(Product.created_at.desc())
        .all()
    )


def scan_product_with_vlm(
    db: Session,
    user: User,
    image_url: str | None,
    raw_text: str | None,
    scan_method: str = 'vlm_ocr',
    image_bytes: bytes | None = None,
    mime_type: str | None = None,
) -> dict:
    """Run VLM OCR extraction only — product is NOT persisted here.
    Product creation happens when the user explicitly saves via POST /products.
    This prevents duplicate products from the scan → review → save flow.
    """
    extractor = VLMIngredientExtractor()
    try:
        ocr = extractor.extract(
            image_url=image_url,
            raw_text=raw_text,
            image_bytes=image_bytes,
            mime_type=mime_type,
        )
    except RuntimeError as exc:
        message = str(exc)
        status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
        if 'OPENROUTER_API_KEY' in message or 'OpenRouter' in message:
            status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        raise HTTPException(status_code=status_code, detail=message) from exc

    has_name = bool(ocr.product_name and ocr.product_name.strip())
    has_ingredients = bool(ocr.ingredients)
    if not has_name and not has_ingredients:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail='Không đọc được nhãn thuốc từ ảnh. Vui lòng chụp ảnh nhãn thuốc/sản phẩm dược mỹ phẩm rõ hơn.',
        )

    if not ocr.is_dermatology_relevant:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail='Thuốc này không thuộc lĩnh vực da liễu. Hệ thống chỉ hỗ trợ sản phẩm dùng cho da, '
            'mỹ phẩm, và các thuốc liên quan đến điều trị da (kháng sinh, thuốc gan, kháng nấm...). '
            'Vui lòng chụp lại sản phẩm phù hợp.',
        )

    return {
        'provider': ocr.provider,
        'brand': ocr.brand,
        'product_name': ocr.product_name,
        'drug_form': ocr.drug_form,
        'category': ocr.category,
        'is_dermatology_relevant': ocr.is_dermatology_relevant,
        'inci_text': ocr.inci_text,
        'ingredients': [
            {'name': i.name, 'dosage': i.dosage} for i in ocr.ingredients
        ],
        'matched_product_id': None,
    }
