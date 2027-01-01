# Migration Workflow

## Adding a new column or table

1. Modify the SQLAlchemy model in `backend/app/modules/*/models.py`
2. Generate the migration (from backend/ with venv active):
   ```bash
   alembic revision --autogenerate -m "short_description"
   ```
3. Review the generated file — verify it uses explicit `op.add_column()` / `op.create_table()`, NOT `Base.metadata.create_all()`
4. Test: `docker compose down -v && docker compose up --build`
5. Commit model change + migration file together in the same commit

## Rules — never break these

- NEVER call `Base.metadata.create_all()` in a migration upgrade function
- ALWAYS commit migration file with the model change — never separately
- NEVER edit a migration file after it has been pushed

## If startup says "Can't locate revision"

DB has a revision that no longer exists (common after migration squash). Fixed automatically by `start.sh`. Manual fix:
```bash
docker compose exec backend alembic stamp head
docker compose restart backend
```

## If startup says "Multiple Alembic heads detected"

Two migrations share the same `down_revision`. Fix on dev machine:
```bash
alembic merge heads -m "merge_heads"
git add migrations/versions/ && git commit && git push
```
