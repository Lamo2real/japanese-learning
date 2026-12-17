import json
import os
import re
import unicodedata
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
    if isinstance(v, list):
        return [dec(x) for x in v]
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
        if not EMAIL_RE.match(v) or not all("!" <= ch <= "~" for ch in v):
            raise ValueError("Enter a valid email address")
        return v


def clean_name(v):
    if not isinstance(v, str):
        return v
    v = v.strip()
    if any(unicodedata.category(ch) in ("Cc", "Cf") for ch in v):  # Cf covers invisible bidi overrides
        raise ValueError("Name has characters that can't be shown")
    return v


class Register(Credentials):
    name: str = Field(min_length=1, max_length=40)

    _clean_name = field_validator("name", mode="before")(clean_name)


def is_admin(email: str) -> bool:
    return email in {e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()}


def create_user(email: str, name: str, password: str) -> str:
    user_id = uuid.uuid4().hex
    # Profile first, email link last: if the link write fails, the email stays free to retry.
    db.put({"pk": f"USER#{user_id}", "sk": "PROFILE", "email": email, "name": name,
            "password": auth.hash_password(password), "created": int(time.time()),
            "xp": 0, "streak": 0, "best_streak": 0, "settings": {}})
    try:
        db.put({"pk": f"EMAIL#{email}", "sk": "USER", "user_id": user_id},
               ConditionExpression="attribute_not_exists(pk)")
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            db.delete(f"USER#{user_id}", "PROFILE")  # admin_list scans profiles, so don't leave this one behind
            raise HTTPException(409, "That email already has an account.")
        raise
    return user_id


def _login_response(response: Response, user_id: str, refresh: str) -> dict:
    response.set_cookie(COOKIE, refresh, max_age=auth.REFRESH_TTL, httponly=True, secure=True,
                        samesite="strict", path="/api/auth")
    return {"access_token": auth.issue_access(user_id), "expires_in": auth.ACCESS_TTL}


@app.post("/api/auth/register")
def register(body: Register, response: Response):
    if is_admin(body.email):  # the owner already has an account; open sign-up must not let anyone claim it
        raise HTTPException(403, "This email can't be used to sign up. Log in instead.")
    user_id = create_user(body.email, body.name, body.password)
    return _login_response(response, user_id, auth.issue_refresh(user_id))


@app.post("/api/auth/login")
def login(body: Credentials, response: Response):
    now = int(time.time())
    fail_pk = f"LOGINFAIL#{body.email}"
    try:  # TTL deletion can lag for hours, so start a fresh window here once the old one ends
        db.put({"pk": fail_pk, "sk": "COUNT", "n": 0, "until": now + FAIL_WINDOW, "ttl": now + FAIL_WINDOW},
               ConditionExpression="attribute_not_exists(#u) OR #u <= :now",  # an ADD after TTL deletion leaves no until
               ExpressionAttributeNames={"#u": "until"}, ExpressionAttributeValues={":now": now})
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
    # Count the attempt before checking the password, so parallel guesses can't all read the same old count.
    if db.update(fail_pk, "COUNT", "ADD n :one", {":one": 1})["n"] > MAX_FAILS:
        raise HTTPException(429, "Too many wrong passwords. Wait 15 minutes, then try again.")
    link = db.get(f"EMAIL#{body.email}", "USER")
    user = link and db.get(f"USER#{link['user_id']}", "PROFILE")
    # Same message and the same hashing work for unknown emails, so neither reveals which accounts exist.
    if not auth.verify_password(body.password, user["password"] if user else "scrypt$00$00"):
        raise HTTPException(401, "Email or password is wrong.")
    db.update(fail_pk, "COUNT", "ADD n :minus", {":minus": -1})  # a right password isn't a failure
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
    return plain({**{k: p.get(k) for k in ("email", "name", "xp", "streak", "best_streak", "last_day", "settings")},
                  "admin": is_admin(p["email"])})


@app.get("/api/progress")
def progress(user_id: str = Depends(current_user)):
    return progress_of(user_id)


def progress_of(user_id: str) -> dict:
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
    if len(json.dumps(body.settings)) > 4096:
        raise HTTPException(413, "Settings are too large.")
    _profile(user_id)
    db.update(f"USER#{user_id}", "PROFILE", "SET settings = :s", {":s": dec(body.settings)})
    return {"ok": True}


# ---------- admin ----------

def current_admin(user_id: str = Depends(current_user)) -> str:
    if not is_admin(_profile(user_id)["email"]):
        raise HTTPException(403, "Admins only")
    return user_id


def _summary(p: dict) -> dict:
    return plain({"id": p["pk"][5:], "email": p["email"], "name": p["name"], "created": p.get("created"),
                  "xp": p.get("xp", 0), "streak": p.get("streak", 0), "last_day": p.get("last_day"),
                  "admin": is_admin(p["email"])})


class NewUser(Register):
    pass


class UserEdit(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=40)
    email: str | None = Field(default=None, max_length=254)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    xp: int | None = Field(default=None, ge=0, le=10_000_000)
    streak: int | None = Field(default=None, ge=0, le=100_000)

    _clean_name = field_validator("name", mode="before")(clean_name)

    @field_validator("email")
    @classmethod
    def norm_email(cls, v):
        return None if v is None else Credentials.norm_email(v)


@app.get("/api/admin/users")
def admin_list(_: str = Depends(current_admin)):
    return sorted((_summary(p) for p in db.profiles()), key=lambda u: u["email"])


@app.post("/api/admin/users", status_code=201)
def admin_create(body: NewUser, _: str = Depends(current_admin)):
    return _summary(_profile(create_user(body.email, body.name, body.password)))


@app.get("/api/admin/users/{user_id}")
def admin_get(user_id: str, _: str = Depends(current_admin)):
    return {**_summary(_user_or_404(user_id)), "progress": progress_of(user_id)}


@app.patch("/api/admin/users/{user_id}")
def admin_edit(user_id: str, body: UserEdit, admin_id: str = Depends(current_admin)):
    p = _user_or_404(user_id)
    if body.email and body.email != p["email"]:
        if user_id == admin_id:
            raise HTTPException(400, "Change your own email in the deploy settings, not here.")
        try:  # claim the new address before letting go of the old one
            db.put({"pk": f"EMAIL#{body.email}", "sk": "USER", "user_id": user_id}, ConditionExpression="attribute_not_exists(pk)")
        except ClientError as e:
            if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
                raise HTTPException(409, "That email already has an account.")
            raise
        db.delete_if(f"EMAIL#{p['email']}", "USER", "user_id", user_id)
    sets = {k: v for k, v in body.model_dump(exclude_none=True).items() if k != "password"}
    if body.password:
        sets["password"] = auth.hash_password(body.password)
    if sets:
        expr = "SET " + ", ".join(f"#{k} = :{k}" for k in sets)
        db.update(f"USER#{user_id}", "PROFILE", expr, {f":{k}": v for k, v in sets.items()},
                  ExpressionAttributeNames={f"#{k}": k for k in sets})
    return _summary(_user_or_404(user_id))


@app.delete("/api/admin/users/{user_id}/progress", status_code=204)
def admin_reset(user_id: str, _: str = Depends(current_admin)):
    _user_or_404(user_id)
    for prefix in ("LESSON#", "SRS#", "HIST#", "DONE#"):
        db.delete_all(f"USER#{user_id}", prefix)
    db.update(f"USER#{user_id}", "PROFILE", "SET xp = :z, streak = :z, best_streak = :z REMOVE last_day", {":z": 0})


@app.delete("/api/admin/users/{user_id}", status_code=204)
def admin_delete(user_id: str, admin_id: str = Depends(current_admin)):
    if user_id == admin_id:
        raise HTTPException(400, "You can't delete your own account.")
    p = _user_or_404(user_id)
    db.delete_if(f"EMAIL#{p['email']}", "USER", "user_id", user_id)  # first, so the address is free and nobody can log in
    db.delete_all(f"USER#{user_id}")  # open sessions end at their next refresh: /api/me finds no profile


def _user_or_404(user_id: str) -> dict:
    p = db.get(f"USER#{user_id}", "PROFILE") if re.fullmatch(r"[0-9a-f]{32}", user_id) else None
    if not p:
        raise HTTPException(404, "No such learner")
    return p


@app.get("/api/health")
def health():
    return {"ok": True}


handler = Mangum(app, lifespan="off")
