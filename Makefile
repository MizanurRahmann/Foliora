# Run Foliora with nothing installed but Docker and make. Everything else (Node, Rust, the Tauri
# libraries) lives inside the Docker image. The window needs an X11 display, so `make run` is for Linux.
#
#   make              build, then start the app
#   make build        build the image and compile the app
#   make migration    bring the database up to date
#   make seed         fill an empty library with sample books and decorations
#   make logs         follow the app's log
#   make stop         stop the app

COMPOSE := docker compose -f docker/docker-compose.yml
TOOLS   := $(COMPOSE) run --rm tools sh -c

# The same steps the app container takes first. The frontend is built only when it is missing.
SETUP := pnpm install --frozen-lockfile --store-dir /home/node/.pnpm-store && { [ -f dist/index.html ] || pnpm build; }
DB    := cargo run --quiet --manifest-path src-tauri/Cargo.toml --bin foliora-db --

.DEFAULT_GOAL := all
.PHONY: all build run migration seed logs stop help

all: build run ## Build, then start the app

build: ## Build the image and compile the app
	$(COMPOSE) build app
	$(TOOLS) "pnpm install --frozen-lockfile --store-dir /home/node/.pnpm-store && pnpm build && cargo build --manifest-path src-tauri/Cargo.toml"

run: ## Start the app in the background
	@xhost +local:docker >/dev/null 2>&1 || echo "Note: xhost not found. If no window opens, run 'xhost +local:docker' on the host."
	$(COMPOSE) up -d app
	@echo "Started. Follow it with 'make logs'."

migration: ## Bring the database up to date
	$(TOOLS) "$(SETUP) && $(DB) migrate"

seed: ## Add sample books and decorations to an empty library
	$(TOOLS) "$(SETUP) && $(DB) seed"

logs: ## Follow the app's log (Ctrl+C leaves it running)
	$(COMPOSE) logs -f app

stop: ## Stop the app
	$(COMPOSE) down

help: ## List the commands
	@grep -E '^[a-z]+:.*## ' $(MAKEFILE_LIST) | sed -E 's/^([a-z]+):.*## (.*)/  make \1\t\2/'
