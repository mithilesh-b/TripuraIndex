"""Create or update an admin account with an email/password sign-in.

Run with the same DATABASE_URL as the API. For the local SQLite database:

    cd backend
    $env:DATABASE_URL = "sqlite:///./tripura_index.db"
    ..\\.venv\\Scripts\\python.exe scripts\\set_admin_password.py --email admin@example.com

The password is prompted for unless --password is supplied, hashed with
PBKDF2-HMAC-SHA256 before storage, and never written to the repository.
"""
import argparse
import getpass
import sys
from pathlib import Path

from sqlalchemy import func

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import models as M  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.utils.auth import hash_pw  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--email", required=True, help="Admin sign-in email")
    parser.add_argument("--name", default="Tripura Index Admin", help="Display name for a new account")
    parser.add_argument("--password", help="Password (omit to enter it securely)")
    args = parser.parse_args()

    email = args.email.strip().lower()
    password = args.password if args.password is not None else getpass.getpass("Admin password: ")
    if len(password) < 8:
        parser.error("Password must be at least 8 characters.")

    with SessionLocal() as db:
        user = db.query(M.User).filter(func.lower(M.User.email) == email).first()
        if user:
            user.email = email
            user.password_hash = hash_pw(password)
            user.role = "admin"
            user.email_verified = True
            if not user.auth_provider:
                user.auth_provider = "local"
            action = "updated"
        else:
            user = M.User(
                email=email,
                name=args.name,
                password_hash=hash_pw(password),
                auth_provider="local",
                email_verified=True,
                role="admin",
            )
            db.add(user)
            action = "created"
        db.commit()
        print(f"Admin {action}: {user.email} (role={user.role})")


if __name__ == "__main__":
    main()
