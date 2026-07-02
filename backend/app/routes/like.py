from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import database, models, schemas
from ..auth import get_current_user

router = APIRouter(prefix="/likes", tags=["Likes"])


def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/")
def like_post(
    like: schemas.LikeCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    existing = (
        db.query(models.Like)
        .filter(models.Like.user_id == user_id, models.Like.post_id == like.post_id)
        .first()
    )

    if existing:
        db.delete(existing)
        db.commit()
        return {"message": "Post unliked"}

    new_like = models.Like(user_id=user_id, post_id=like.post_id)
    db.add(new_like)
    db.commit()
    return {"message": "Post liked"}