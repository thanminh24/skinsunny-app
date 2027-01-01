.PHONY: help build up down fresh logs logs-backend logs-ai logs-db \
        shell-backend shell-db migrate check test

help:
	@echo ""
	@echo "SkinSunny — available commands:"
	@echo "  make up              Start the full stack"
	@echo "  make build           Rebuild all Docker images"
	@echo "  make fresh           Wipe volumes + rebuild + start (clean slate)"
	@echo "  make down            Stop all containers"
	@echo "  make logs            Stream all service logs"
	@echo "  make logs-backend    Stream backend logs only"
	@echo "  make logs-ai         Stream AI service logs"
	@echo "  make logs-db         Stream database logs"
	@echo "  make shell-backend   Open a shell in the backend container"
	@echo "  make shell-db        Open psql in the database container"
	@echo "  make migrate         Run alembic upgrade head manually"
	@echo "  make check           Run alembic check (model drift detection)"
	@echo "  make test            Run backend pytest suite"
	@echo ""

up:
	docker compose up

build:
	docker compose build

fresh:
	docker compose down -v
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

logs-backend:
	docker compose logs -f backend

logs-ai:
	docker compose logs -f ai-service

logs-db:
	docker compose logs -f db

shell-backend:
	docker compose exec backend bash

shell-db:
	docker compose exec db psql -U skinsunny -d skinsunny

migrate:
	docker compose exec backend alembic upgrade head

check:
	docker compose exec backend alembic check

test:
	cd backend && python -m pytest -q
