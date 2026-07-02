from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import database, models, schemas
from ..auth import get_current_user

router = APIRouter(prefix="/follow", tags=["Follow"])


def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/{user_id}")
def follow_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user_id: int = Depends(get_current_user),
):
    if user_id == current_user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot follow yourself")

    target_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    existing = (
        db.query(models.Follow)
        .filter(models.Follow.follower_id == current_user_id, models.Follow.following_id == user_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"message": "Unfollowed user"}

    new_follow = models.Follow(follower_id=current_user_id, following_id=user_id)
    db.add(new_follow)
    db.commit()
    return {"message": "Followed user"}
