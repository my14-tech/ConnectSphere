from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BASE_DIR / "connectsphere.db"
DATABASE_URL = f"sqlite:///{DB_PATH.as_posix()}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def ensure_schema() -> None:
    Base.metadata.create_all(bind=engine)

    with engine.begin() as conn:
        inspector = inspect(conn)
        tables = set(inspector.get_table_names())

        if "users" in tables:
            user_columns = {column["name"] for column in inspector.get_columns("users")}
            if "full_name" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN full_name VARCHAR(100)"))
            if "bio" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN bio TEXT"))
            if "profile_picture" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN profile_picture VARCHAR(255)"))
            if "created_at" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP"))

        if "posts" in tables:
            post_columns = {column["name"] for column in inspector.get_columns("posts")}
            if "created_at" not in post_columns:
                conn.execute(text("ALTER TABLE posts ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP"))
            if "user_id" not in post_columns:
                conn.execute(text("ALTER TABLE posts ADD COLUMN user_id INTEGER NOT NULL"))

        if "comments" in tables:
            comment_columns = {column["name"] for column in inspector.get_columns("comments")}
            if "created_at" not in comment_columns:
                conn.execute(text("ALTER TABLE comments ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP"))


ensure_schema()