SHELL := /bin/zsh

.PHONY: help install dev lint typecheck test build clean \
	db-generate db-migrate db-seed \
	services-up services-down services-status \
	restart-ports

help:
	@echo "Available targets:"
	@echo "  make install         - Install dependencies"
	@echo "  make dev             - Run API, worker, and web in dev mode"
	@echo "  make lint            - Run lint across workspaces"
	@echo "  make typecheck       - Run TypeScript checks"
	@echo "  make test            - Run tests"
	@echo "  make build           - Build all packages/apps"
	@echo "  make clean           - Remove build caches"
	@echo "  make db-generate     - Generate Prisma client"
	@echo "  make db-migrate      - Apply Prisma migrations"
	@echo "  make db-seed         - Seed demo data"
	@echo "  make services-up     - Start local Postgres+Redis via Homebrew"
	@echo "  make services-down   - Stop local Postgres+Redis via Homebrew"
	@echo "  make services-status - Show Homebrew service status"
	@echo "  make restart-ports   - Kill processes on 3000/4000"

install:
	pnpm install

dev:
	pnpm dev

lint:
	pnpm lint

typecheck:
	pnpm typecheck

test:
	pnpm test

build:
	pnpm build

clean:
	rm -rf apps/web/.next apps/api/dist workers/checker/dist packages/shared/dist packages/config/dist .turbo

db-generate:
	pnpm db:generate

db-migrate:
	pnpm db:migrate

db-seed:
	pnpm db:seed

services-up:
	brew services start postgresql@16 || true
	brew services start redis || true

services-down:
	brew services stop postgresql@16 || true
	brew services stop redis || true

services-status:
	brew services list | rg 'postgresql@16|redis' || true

restart-ports:
	for p in 3000 4000; do lsof -ti tcp:$$p | xargs kill -9 2>/dev/null || true; done
