import hashlib
import hmac
import os
import secrets
import time

import jwt

from . import db

ACCESS_TTL = 15 * 60  # 15 minutes
REFRESH_TTL = 30 * 24 * 3600  # 30 days, renewed on every refresh (sliding)
REUSE_GRACE = 30  # seconds a just-rotated token still works (two tabs refreshing at once)


def _secret() -> str:
    s = os.environ.get("JWT_SECRET", "")
    if len(s) < 32:
        raise RuntimeError("JWT_SECRET must be set (32+ chars)")
    return s


# --- passwords (stdlib scrypt, no native deps for Lambda) ---

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt, digest = stored.split("$")
    except ValueError:
        return False
    test = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1, dklen=32)
    return hmac.compare_digest(test.hex(), digest)


# --- access tokens ---

def issue_access(user_id: str) -> str:
    now = int(time.time())
    return jwt.encode({"sub": user_id, "iat": now, "exp": now + ACCESS_TTL, "typ": "access"}, _secret(), algorithm="HS256")


def read_access(token: str) -> str | None:
    try:
        claims = jwt.decode(token, _secret(), algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    return claims["sub"] if claims.get("typ") == "access" else None


# --- refresh tokens (opaque, stored hashed, rotated on every use) ---

def _h(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_refresh(user_id: str, family: str | None = None) -> str:
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    family = family or secrets.token_hex(8)
    db.put({"pk": f"REFRESH#{_h(token)}", "sk": "TOKEN", "user_id": user_id, "family": family,
            "expires": now + REFRESH_TTL, "ttl": now + REFRESH_TTL + 86400})
    return token


def rotate_refresh(token: str) -> tuple[str, str] | None:
    """Returns (user_id, new_refresh_token) or None when the token is unusable."""
    rec = db.get(f"REFRESH#{_h(token)}", "TOKEN")
    now = int(time.time())
    if not rec or rec["expires"] < now:
        return None
    fam = db.get(f"FAMILY#{rec['family']}", "STATE")
    if fam and fam.get("revoked"):
        return None
    rotated_at = rec.get("rotated_at")
    if rotated_at and now - int(rotated_at) > REUSE_GRACE:
        child = rec.get("next") and db.get(f"REFRESH#{rec['next']}", "TOKEN")
        if not child or child.get("rotated_at"):
            # An old token came back after its successor was used: likely stolen. Kill the whole login.
            revoke_family(rec["family"])
            return None
        # The successor was never used, so the reply carrying it was lost (app suspended mid-request).
        # Retire the unused successor and hand out a fresh one instead of logging the learner out.
        child["expires"] = 0
        db.put(child)
    new = issue_refresh(rec["user_id"], rec["family"])
    rec.update(rotated_at=now, next=_h(new))
    db.put(rec)
    return rec["user_id"], new


def revoke_family(family: str):
    db.put({"pk": f"FAMILY#{family}", "sk": "STATE", "revoked": True, "ttl": int(time.time()) + REFRESH_TTL + 86400})


def revoke(token: str):
    rec = db.get(f"REFRESH#{_h(token)}", "TOKEN")
    if rec:
        revoke_family(rec["family"])
