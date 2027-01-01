# SkinSunny

Take a selfie each day, and the app scores your skin, marks acne on the photo, and builds a routine from the result. It also checks your products for ingredients that should not be used together, and has a chat assistant. The app is in Vietnamese.

Built by [Than Tue Minh](https://thanminh24.github.io), daihenshin and Tuna3686 for a university startup course (EXE201).

![The home page, with a made-up user](docs/images/home.png)

## How it works

| Part | What it does | Built with |
|---|---|---|
| `frontend/` | The web app | React, TypeScript, Vite, Tailwind |
| `admin-portal/` | Usage, survey and payment numbers for the team | React, TypeScript |
| `backend/app/` | Accounts, photos, routines, products, chat, payments | FastAPI, SQLAlchemy, PostgreSQL |
| `backend/ai_service/` | Finds the face, marks acne, names skin problems | PyTorch, fastai, Hugging Face, OpenCV |

- A photo without a face is refused. If the photo models are missing, the app says so and gives no score.
- Scores come from the models' probabilities by fixed rules in [`score_mapper.py`](backend/app/modules/captures/score_mapper.py). No skin doctor has checked them.
- Routines come from a written table of skin conditions, not from a language model.
- Payment messages from PayOS are checked by signature, and each order is handled once.

## Run it

You need Docker and about 5 GB of free space.

```bash
git clone https://github.com/thanminh24/skinsunny-app.git
cd skinsunny-app
cp .env.example .env
cp backend/.env.example backend/.env
docker compose up --build
```

Set `POSTGRES_PASSWORD` in the first settings file and `SECRET_KEY` in the second before you start. Then open <http://localhost:5173>. The admin page is at <http://localhost:5174>.

- For a ready-made login, set `DEMO_ACCOUNTS_ENABLED=true` and a `DEMO_PASSWORD` of your own in the second file. This creates `demo@skinsunny.app`, an admin. The server refuses to start with it in production.
- Two of the three photo models are not in this repo, because of their size. Without [both files](backend/models/README.md) the app runs, but photos cannot be scored.
- Chat and label reading need an [OpenRouter](https://openrouter.ai) key. Without one, chat gives prepared answers.

## Tests

```bash
cd backend && pip install -r requirements-dev.txt && pytest -q
cd frontend && corepack enable && pnpm install && pnpm test && pnpm typecheck
```

The main path and every page were also checked in a real browser on 2027-01-01. Real payments, real e-mail delivery, and chat with a key were not tested.

## Known limits

- This is not medical advice. The conflict check knows only the pairs in its table, so "nothing found" does not mean safe.
- Photos have long random addresses, but anyone who has an address can open the photo without a login.
- Codes and links for password reset are stored as plain text. They expire after a few minutes.
- Only one routine is shown at a time. The single ingredient page and the comparison page are not finished.

More: [architecture](docs/system-architecture.md), [server tests](backend/TESTING.md), [deployment](docs/deployment-guide.md), [changes](docs/project-changelog.md).

## License

The code is under the [MIT license](LICENSE). The acne severity model is [skintelligent-acne](https://huggingface.co/imfarzanansari/skintelligent-acne), also MIT.
