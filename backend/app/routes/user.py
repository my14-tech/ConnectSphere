import shutil
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from .. import database, models, schemas
from ..auth import create_access_token, get_current_user, get_password_hash, verify_password

router = APIRouter(prefix="/users", tags=["Users"])


def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/register", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED)
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing_user = (
        db.query(models.User)
        .filter((models.User.email == user.email) | (models.User.username == user.username))
        .first()
    )
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User already exists")

    new_user = models.User(
        username=user.username,
        email=str(user.email).lower(),
        password=get_password_hash(user.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=schemas.Token)
def login(user_credentials: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == str(user_credentials.email).lower()).first()
    if not user or not verify_password(user_credentials.password, user.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    token = create_access_token({"user_id": user.id})
    return {"access_token": token, "token_type": "bearer"}


@router.get("/me", response_model=schemas.UserOut)
def get_current_user_profile(db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


@router.put("/me", response_model=schemas.UserOut)
def update_current_user_profile(
    profile: schemas.UserUpdate,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if profile.full_name is not None:
        user.full_name = profile.full_name.strip() or None
    if profile.bio is not None:
        user.bio = profile.bio.strip() or None

    db.commit()
    db.refresh(user)
    return user


@router.post("/me/profile-picture", response_model=schemas.UserOut)
def upload_profile_picture(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    allowed_extensions = {".png", ".jpg", ".jpeg", ".gif"}
    suffix = Path(file.filename).suffix.lower() if file.filename else ""
    if suffix not in allowed_extensions:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only image files are allowed")

    upload_dir = Path(__file__).resolve().parent.parent / "static" / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    file_name = f"{user_id}{suffix}"
    file_path = upload_dir / file_name
    with file_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.profile_picture = f"/uploads/{file_name}"
    db.commit()
    db.refresh(user)
    return user


@router.get("/search", response_model=list[schemas.UserOut])
def search_users(query: str, db: Session = Depends(get_db)):
    term = f"%{query.lower()}%"
    return db.query(models.User).filter(models.User.username.ilike(term)).order_by(models.User.username).all()


@router.get("/{user_id}", response_model=schemas.UserOut)
def get_user_profile(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


@router.get("/", response_model=list[schemas.UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.query(models.User).order_by(models.User.created_at.desc()).all()