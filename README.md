# SkinSunny

Take a selfie each day, and the app scores your skin, marks acne on the photo, and builds a routine from the result. It also checks your products for ingredients that should not be used together, and has a chat assistant. The app is in Vietnamese.

![A selfie is checked for a face, two models read the skin, and fixed rules give the score](figures/overview.png)

Built by [Than Tue Minh](https://thanminh24.github.io), daihenshin and Tuna3686 for a university startup course (EXE201).

- A photo without a face is refused. If the photo models are missing, the app says so and gives no score.
- Scores come from the models' probabilities by fixed rules in [`score_mapper.py`](backend/app/modules/captures/score_mapper.py).
- Routines come from a written table of skin conditions, not from a language model.
- Payment messages from PayOS are checked by signature, and each order is handled once.

## 1. Install

You need Docker and about 5 GB of free space.

```bash
git clone https://github.com/thanminh24/skinsunny-app.git
cd skinsunny-app
cp .env.example .env
cp backend/.env.example backend/.env
```

Two of the three photo models are not in this repo, because of their size. Without [both files](backend/models/README.md) the app runs, but photos cannot be scored.

## 2. Settings

| Setting | File | Meaning |
|---|---|---|
| `POSTGRES_PASSWORD` | first | Database password. Set it before you start |
| `SECRET_KEY` | second | Signs the logins. Set it before you start |
| `DEMO_ACCOUNTS_ENABLED`, `DEMO_PASSWORD` | second | `true` and a password of your own create `demo@skinsunny.app`, an admin. The server refuses to start with it in production |
| [OpenRouter](https://openrouter.ai) key | second | For chat and label reading. Without one, chat gives prepared answers |

## 3. Run

```bash
docker compose up --build
```

The app is at <http://localhost:5173> and the admin page at <http://localhost:5174>.

![The home page, with a made-up user](docs/images/home.png)

## 4. Tests

```bash
cd backend && pip install -r requirements-dev.txt && pytest -q
cd frontend && corepack enable && pnpm install && pnpm test && pnpm typecheck
```

The main path and every page were also checked in a real browser on 2027-01-01. Real payments, real e-mail delivery, and chat with a key were not tested.

## 5. Code layout

```text
frontend/             the web app: React, TypeScript, Vite, Tailwind
admin-portal/         usage, survey and payment numbers for the team
backend/app/          accounts, photos, routines, products, chat, payments: FastAPI, PostgreSQL
backend/ai_service/   finds the face, marks acne, names skin problems: PyTorch, fastai, OpenCV
```

More: [architecture](docs/system-architecture.md), [server tests](backend/TESTING.md), [deployment](docs/deployment-guide.md), [changes](docs/project-changelog.md).

## Known limits

- This is not medical advice, and no skin doctor has checked the scores. The conflict check knows only the pairs in its table, so "nothing found" does not mean safe.
- Photos have long random addresses, but anyone who has an address can open the photo without a login.
- Codes and links for password reset are stored as plain text. They expire after a few minutes.
- Only one routine is shown at a time. The single ingredient page and the comparison page are not finished.

## License

[MIT](LICENSE) for the code. The acne severity model is [skintelligent-acne](https://huggingface.co/imfarzanansari/skintelligent-acne), also MIT.
