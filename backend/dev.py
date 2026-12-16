"""Local dev server: in-memory DynamoDB (moto), data resets on restart. Run: python dev.py"""
import os

os.environ.setdefault("JWT_SECRET", "dev-only-secret-dev-only-secret-dev-only")
os.environ.setdefault("ADMIN_EMAILS", "admin@example.test")
os.environ.setdefault("AWS_DEFAULT_REGION", "eu-north-1")
os.environ.setdefault("AWS_ACCESS_KEY_ID", "dev")
os.environ.setdefault("AWS_SECRET_ACCESS_KEY", "dev")

import uvicorn  # noqa: E402
from moto import mock_aws  # noqa: E402

from app import db  # noqa: E402
from app.main import app  # noqa: E402

if __name__ == "__main__":
    with mock_aws():
        db.create_table_if_missing()
        uvicorn.run(app, host="127.0.0.1", port=8000)
