from __future__ import annotations

from typing import Annotated, Literal

from fastapi import (
    APIRouter,
    Depends,
    Form,
    Request,
    UploadFile,
    status,
)
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.limiter import limiter
from app.core.storage import save_upload
from app.modules.feedback.models import Feedback
from app.modules.users.models import User

MAX_IMAGES = 3
Category = Literal['Báo lỗi', 'Vấn đề thanh toán', 'Góp ý tính năng', 'Khác']
Message = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]


class FeedbackForm(BaseModel):
    """What the feedback form sends."""

    category: Category
    message: Message
    images: list[UploadFile] = Field(default=[], max_length=MAX_IMAGES)


router = APIRouter(prefix='/feedback', tags=['feedback'])


@router.post('', status_code=status.HTTP_201_CREATED)
@limiter.limit('5/minute')
async def post_feedback(
    request: Request,
    form: Annotated[FeedbackForm, Form()],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Stores a feedback message with up to three pictures."""
    urls = [
        await save_upload(image, category='feedback', owner_id=current_user.id)
        for image in form.images
    ]
    feedback = Feedback(
        user_id=current_user.id,
        category=form.category,
        message=form.message,
        image_urls=urls,
    )
    db.add(feedback)
    db.commit()
    return {'id': feedback.id}
