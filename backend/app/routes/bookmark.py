from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import database, models, schemas
from ..auth import get_current_user

router = APIRouter(prefix="/bookmarks", tags=["Bookmarks"])


def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/{post_id}")
def toggle_bookmark(
    post_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    post = db.query(models.Post).filter(models.Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    existing = (
        db.query(models.Bookmark)
        .filter(models.Bookmark.user_id == user_id, models.Bookmark.post_id == post_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"message": "Bookmark removed"}

    new_bookmark = models.Bookmark(user_id=user_id, post_id=post_id)
    db.add(new_bookmark)
    db.commit()
    return {"message": "Bookmark added"}


@router.get("/", response_model=list[schemas.PostOut])
def get_bookmarks(db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    bookmarked_posts = (
        db.query(models.Post)
        .join(models.Bookmark, models.Bookmark.post_id == models.Post.id)
        .filter(models.Bookmark.user_id == user_id)
        .order_by(models.Post.created_at.desc())
        .all()
    )
    return bookmarked_posts
