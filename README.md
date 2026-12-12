# さくらみち · Kana Path

Learn Japanese from zero to everyday conversation, in hiragana and katakana only (no kanji). It works on an iPhone (installable web app), a Mac (DMG), Windows, and any big screen.

- **16 chapters, 160 lessons.** Each lesson takes about 5 minutes and ends with a short test graded 1 to 10. Each chapter ends with a bigger test, and a 7 or more opens the next chapter. If you already know the material, you can test out.
- **The path:** all hiragana, then katakana, then greetings, です sentences, verbs (present, past, negative), the future and plans (つもり, よてい), adjectives, "have" (あります, もっています, and "I had" vs "I did have"), the て-form, たい, たことがある, the potential form, and casual speech.
- **Research-led** (see [docs/RESEARCH.md](docs/RESEARCH.md)): retrieval practice, FSRS spaced review, look-alike kana mixed on purpose, production by typing and speaking, missed items repeated within the lesson, and forgiving streaks.
- **Typing:** use your phone's Japanese keyboard, or type romaji on a laptop and it turns into kana as you go.
- **Speaking:** 14 role-play scenes (cafe, station, hotel, doctor and more) plus speaking drills inside lessons, checked by the browser's speech recognition. Where recognition isn't available, you practise by shadowing.
- **Tracking:** every result is stored. You get grades over time, a streak, XP, minutes learned and a kana memory map.
- **Login:** a 15 minute access token and a 30 day refresh cookie that renews every time you use the app, so you stay logged in.

## Layout

| Path | What |
|---|---|
| `backend/` | Python (FastAPI on AWS Lambda): auth, progress, FSRS review, grading |
| `frontend/` | The web app (React + Vite, PWA) and all lesson content (`src/content/`) |
| `desktop/` | Electron shell for the Mac DMG and the Windows installer |
| `infra/` | Terraform: CloudFront + S3, API Gateway + Lambda, DynamoDB. `infra/bootstrap/` holds the one-time state bucket and GitHub OIDC role |
| `.github/workflows/ci.yml` | Tests on every PR. On `main`: deploy, then build and publish the installers |

## Run it locally

```powershell
cd backend; python -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt; .venv\Scripts\python dev.py
```

```powershell
cd frontend; npm install; npm run dev
```

Open http://localhost:5173. The local database lives in memory and resets when the backend restarts.

Tests: `backend\.venv\Scripts\python -m pytest backend` and `npm --prefix frontend test`.

## Deploy (one time)

1. Give the AWS CLI working admin credentials (`aws configure`), then create the state bucket and the deploy role:

   ```powershell
   cd infra/bootstrap; terraform init; terraform apply -var github_repo=Lamo2real/japanese-learning
   ```

2. In GitHub, under Settings > Secrets and variables > Actions > **Variables**, add:
   - `AWS_ROLE_ARN`: the `deploy_role_arn` output
   - `TF_STATE_BUCKET`: the `state_bucket` output

3. Push to `main`, or re-run the latest CI/CD run. The pipeline deploys everything and prints the CloudFront URL in the "Terraform apply" step. It then builds `KanaPath.dmg` and `KanaPath-Setup.exe` and publishes them under `/downloads/`. The site offers the right one for your OS and stops asking once you have it.

**iPhone:** open the CloudFront URL in Safari, tap Share, then Add to Home Screen.
**Mac:** the DMG is unsigned, so the first time, right-click the app and choose Open.
