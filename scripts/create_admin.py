import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from getpass import getpass
from backend.app.db.session import Base, engine, SessionLocal
from backend.app.models.user import User, UserRole
from backend.app.core.security import hash_password

Base.metadata.create_all(bind=engine)

name = input("Admin full name: ").strip()
email = input("Admin email: ").strip().lower()
password = getpass("Admin password (minimum 12 characters): ")

if len(name) < 2 or len(password) < 12:
    raise SystemExit("Name or password does not meet minimum requirements.")

db = SessionLocal()
try:
    if db.query(User).filter(User.email == email).first():
        raise SystemExit("This email already exists.")

    user = User(
        full_name=name,
        email=email,
        password_hash=hash_password(password),
        role=UserRole.ADMIN
    )
    db.add(user)
    db.commit()
    print("Admin account created successfully.")
finally:
    db.close()
