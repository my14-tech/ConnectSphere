from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from .. import database, models, schemas
from ..auth import get_current_user

router = APIRouter(prefix="/posts", tags=["Posts"])


def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/", response_model=schemas.PostOut, status_code=status.HTTP_201_CREATED)
def create_post(
    post: schemas.PostCreate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    new_post = models.Post(content=post.content, user_id=user_id)
    db.add(new_post)
    db.commit()
    db.refresh(new_post)
    return new_post


@router.get("/", response_model=list[schemas.PostOut])
def get_posts(db: Session = Depends(get_db)):
    return db.query(models.Post).order_by(models.Post.created_at.desc()).all()


@router.get("/feed", response_model=list[schemas.PostOut])
def get_feed(db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    follows = db.query(models.Follow).filter(models.Follow.follower_id == user_id).all()
    followed_ids = [user_id] + [follow.following_id for follow in follows]

    return (
        db.query(models.Post)
        .filter(models.Post.user_id.in_(followed_ids))
        .order_by(models.Post.created_at.desc())
        .all()
    )