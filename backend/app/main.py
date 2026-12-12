import re
import time
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from botocore.exceptions import ClientError
from fastapi import Cookie, Depends, FastAPI, Header, HTTPException, Response
from mangum import Mangum
from pydantic import BaseModel, Field, field_validator

from . import auth, db, learning

app = FastAPI(title="Kana Path API", docs_url="/api/docs", openapi_url="/api/openapi.json")

COOKIE = "kp_refresh"
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
ID_RE = r"^[a-z0-9][a-z0-9._:-]{0,63}$"
MAX_FAILS, FAIL_WINDOW = 10, 15 * 60  # wrong passwords allowed per email per window


def dec(v):
    """DynamoDB wants Decimal, never float."""
    if isinstance(v, float):
        return Decimal(str(v))
    if isinstance(v, dict):
        return {k: dec(x) for k, x in v.items()}
    return v


def plain(v):
    if isinstance(v, Decimal):
        return int(v) if v == v.to_integral_value() else float(v)
    if isinstance(v, dict):
        return {k: plain(x) for k, x in v.items()}
    if isinstance(v, list):
        return [plain(x) for x in v]
    return v


# ---------- auth ----------

class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def norm_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Enter a valid email address")
        return v


class Register(Credentials):
    name: str = Field(min_length=1, max_length=40)


def _login_response(response: Response, user_id: str, refresh: str) -> dict:
    response.set_cookie(COOKIE, refresh, max_age=auth.REFRESH_TTL, httponly=True, secure=True,
                        samesite="strict", path="/api/auth")
    return {"access_token": auth.issue_access(user_id), "expires_in": auth.ACCESS_TTL}


@app.post("/api/auth/register")
def register(body: Register, response: Response):
    user_id = uuid.uuid4().hex
    # Profile first, email link last: if the link write fails, the email stays free to retry.
    # A profile nobody links to is harmless.
    db.put({"pk": f"USER#{user_id}", "sk": "PROFILE", "email": body.email, "name": body.name.strip(),
            "password": auth.hash_password(body.password), "created": int(time.time()),
            "xp": 0, "streak": 0, "best_streak": 0, "settings": {}})
    try:
        db.put({"pk": f"EMAIL#{body.email}", "sk": "USER", "user_id": user_id},
               ConditionExpression="attribute_not_exists(pk)")
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise HTTPException(409, "That email already has an account. Try logging in.")
        raise
    return _login_response(response, user_id, auth.issue_refresh(user_id))


@app.post("/api/auth/login")
def login(body: Credentials, response: Response):
    now = int(time.time())
    fail_pk = f"LOGINFAIL#{body.email}"
    fails = db.get(fail_pk, "COUNT")
    active = fails and fails["until"] > now  # TTL deletion can lag for hours, so check the window here
    if active and fails["n"] >= MAX_FAILS:
        raise HTTPException(429, "Too many wrong passwords. Wait 15 minutes, then try again.")
    link = db.get(f"EMAIL#{body.email}", "USER")
    user = link and db.get(f"USER#{link['user_id']}", "PROFILE")
    # Same message either way so the endpoint doesn't reveal which emails exist.
    # Hash even for unknown emails so response time doesn't leak which accounts exist.
    if not auth.verify_password(body.password, user["password"] if user else "scrypt$00$00"):
        if active:
            db.update(fail_pk, "COUNT", "ADD n :one", {":one": 1})
        else:
            db.put({"pk": fail_pk, "sk": "COUNT", "n": 1, "until": now + FAIL_WINDOW, "ttl": now + FAIL_WINDOW})
        raise HTTPException(401, "Email or password is wrong.")
    return _login_response(response, link["user_id"], auth.issue_refresh(link["user_id"]))


@app.post("/api/auth/refresh")
def refresh(response: Response, kp_refresh: str | None = Cookie(default=None)):
    rotated = kp_refresh and auth.rotate_refresh(kp_refresh)
    if not rotated:
        response.delete_cookie(COOKIE, path="/api/auth")
        raise HTTPException(401, "Please log in again.")
    user_id, new_token = rotated
    return _login_response(response, user_id, new_token)


@app.post("/api/auth/logout")
def logout(response: Response, kp_refresh: str | None = Cookie(default=None)):
    if kp_refresh:
        auth.revoke(kp_refresh)
    response.delete_cookie(COOKIE, path="/api/auth")
    return {"ok": True}


def current_user(authorization: str | None = Header(default=None)) -> str:
    token = authorization[7:] if authorization and authorization.startswith("Bearer ") else None
    user_id = token and auth.read_access(token)
    if not user_id:
        raise HTTPException(401, "Not logged in")
    return user_id


# ---------- learner data ----------

def _profile(user_id: str) -> dict:
    p = db.get(f"USER#{user_id}", "PROFILE")
    if not p:
        raise HTTPException(401, "Account not found")
    return p


@app.get("/api/me")
def me(user_id: str = Depends(current_user)):
    p = _profile(user_id)
    return plain({k: p.get(k) for k in ("email", "name", "xp", "streak", "best_streak", "last_day", "settings")})


@app.get("/api/progress")
def progress(user_id: str = Depends(current_user)):
    lessons = db.query_prefix(f"USER#{user_id}", "LESSON#")
    hist = db.query_prefix(f"USER#{user_id}", "HIST#", newest=200)
    srs = db.query_prefix(f"USER#{user_id}", "SRS#")
    now = datetime.now(timezone.utc).isoformat()
    return plain({
        "lessons": {l["sk"][7:]: {"best": l["best"], "last": l["last"], "attempts": l["attempts"]} for l in lessons},
        "history": [{"at": h["sk"][5:], **{k: h[k] for k in ("lesson", "kind", "grade", "correct", "total", "seconds")}} for h in hist],
        "srs": {s["sk"][4:]: {"due": s["due"], "reps": s["reps"], "lapses": s.get("lapses", 0)} for s in srs},
        "due": sorted(s["sk"][4:] for s in srs if s["due"] <= now),
    })


class ItemResult(BaseModel):
    id: str = Field(pattern=ID_RE)
    correct: bool


class SessionResult(BaseModel):
    lesson: str = Field(pattern=ID_RE)
    kind: str = Field(pattern=r"^(lesson|chapter_test|review|speaking)$")
    correct: int = Field(ge=0, le=500)
    total: int = Field(ge=1, le=500)
    seconds: int = Field(ge=0, le=7200)
    local_day: str
    items: list[ItemResult] = Field(default_factory=list, max_length=50)  # real sessions send 20 or fewer
    id: str | None = Field(default=None, pattern=ID_RE)  # set by the app, so a retried save counts once

    @field_validator("local_day")
    @classmethod
    def check_day(cls, v):
        if not DATE_RE.match(v):
            raise ValueError("local_day must be YYYY-MM-DD")
        return v


@app.post("/api/sessions")
def finish_session(body: SessionResult, user_id: str = Depends(current_user)):
    """shortcut: scores are reported by the client, fine for a self-study app; move grading server-side if it ever gets leaderboards."""
    if body.correct > body.total:
        raise HTTPException(422, "correct cannot exceed total")
    pk = f"USER#{user_id}"
    if body.id and (done := db.get(pk, f"DONE#{body.id}")):
        return plain(done["result"])
    g = learning.grade(body.correct, body.total)
    now = datetime.now(timezone.utc)

    rec = db.get(pk, f"LESSON#{body.lesson}") or {"pk": pk, "sk": f"LESSON#{body.lesson}", "best": 0, "attempts": 0}
    rec.update(best=max(int(rec["best"]), g), last=g, attempts=int(rec["attempts"]) + 1)
    db.put(rec)

    for it in body.items:
        old = db.get(pk, f"SRS#{it.id}")
        state = learning.srs_update(plain(old) if old else None, it.correct, now)
        db.put(dec({"pk": pk, "sk": f"SRS#{it.id}", **{k: v for k, v in state.items() if k not in ("pk", "sk")}}))

    db.put({"pk": pk, "sk": f"HIST#{now.isoformat()}", "lesson": body.lesson, "kind": body.kind, "grade": g,
            "correct": body.correct, "total": body.total, "seconds": body.seconds})

    p = _profile(user_id)
    streak = learning.streak_update(p.get("last_day"), int(p.get("streak", 0)), body.local_day)
    xp = learning.xp_for(g, body.kind)
    p = db.update(pk, "PROFILE", "SET streak = :s, best_streak = :b, last_day = :d ADD xp :x",
                  {":s": streak, ":b": max(streak, int(p.get("best_streak", 0))), ":d": body.local_day, ":x": xp})
    result = {"grade": g, "xp": xp, "total_xp": int(p["xp"]), "streak": streak, "best": rec["best"],
              "passed": g >= learning.PASS_GRADE}
    if body.id:
        db.put({"pk": pk, "sk": f"DONE#{body.id}", "result": result, "ttl": int(now.timestamp()) + 86400})
    return result


class Settings(BaseModel):
    settings: dict = Field(max_length=40)


@app.put("/api/settings")
def save_settings(body: Settings, user_id: str = Depends(current_user)):
    _profile(user_id)
    db.update(f"USER#{user_id}", "PROFILE", "SET settings = :s", {":s": dec(body.settings)})
    return {"ok": True}


@app.get("/api/health")
def health():
    return {"ok": True}


handler = Mangum(app, lifespan="off")
