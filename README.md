![Foliora banner](docs/images/banner.png)

## What is Foliora?

Foliora is a desktop app that gives you an experience of **digital bookshelf** for your books.

- Your books stand on shelves, like real books.
- You can drag them around and put them in the order you like.
- You can add small decorations, like plants and photo frames.
- Click a book to read it.
- Everything stays on your computer. Nothing is uploaded.

## Motivation

Since I was a child, I've dreamed of having a library of my own. A big bookshelf filled with books. But a regular PDF folder is just a list of filenames. It never feels like a real library. I wanted something different: a place where I could see my books on actual shelves, move them around, arrange things, and make the space feel like my own. So, I built Foliora as a little passion project in my free time. Though Foliora is still in its very early stage, I see it as a small step toward bringing that childhood dream to life.

## How to run on your machine

The easiest way is **Docker**. You do not need Node, Rust or the Tauri tools. They are all inside the Docker image.

### Prerequisites

You only need these two things:
1. [Docker](https://docs.docker.com/get-docker/) with Docker Compose
2. `make` (already on most Linux and macOS machines)

### Commands

```bash
git clone https://github.com/MizanurRahmann/Foliora.git
cd Foliora

make             # build and run the app
```

| Command | What it does |
|---|---|
| `make` | Build, then run the app |
| `make build` | Build the Docker image and compile the app |
| `make migration` | Bring the database up to date |
| `make seed` | Add sample books and decorations (only if the library is empty) |
| `make logs` | Follow the app's log. Press `Ctrl+C` to stop following |
| `make stop` | Stop the app |

The first `make` takes a few minutes, because it downloads and builds everything. The next ones are fast.

If no window opens, run `xhost +local:docker` once and try again.

### Without Docker

Install these first:

- [Node.js](https://nodejs.org) 22 or newer
- [pnpm](https://pnpm.io) 10 (`npm install -g pnpm`)
- [Rust](https://rustup.rs) (latest stable)
- The Tauri system tools for your OS. See the [Tauri setup guide](https://tauri.app/start/prerequisites/).

Then:

```bash
pnpm install
pnpm tauri dev      # opens the desktop window
```

| Command | What it does |
|---|---|
| `pnpm tauri build` | Builds the installer for your OS |
| `pnpm test` | Runs the frontend tests |
| `cargo test` | Runs the backend tests (inside `src-tauri`) |
| `pnpm dev` | Runs only the web part, in the browser |

### Database

Foliora uses **SQLite**. You do not need to install anything.

- The database file is called `foliora.db`.
- It is created the first time you open the app.
- Updates to the database run by themselves when the app starts. `make migration` does the same without opening the app.
- A backup copy (`foliora.db.bak`) is made before an update.
- `make seed` adds 8 sample books and 4 decorations, so you can try the app. It does nothing if you already have books.

Your data lives in the app data folder:

| System | Folder |
|---|---|
| Linux | `~/.local/share/com.mizanur.foliora/` |
| macOS | `~/Library/Application Support/com.mizanur.foliora/` |
| Windows | `%APPDATA%\com.mizanur.foliora\` |

When you use Docker, the data is kept in a Docker volume instead (`foliora_app-data`). It stays after `make stop`. To see it, run `docker volume inspect foliora_app-data`.

Books you copy into Foliora are saved in the `books` folder next to the database.

To move to a new computer, use **Settings → Backup and Restore**.

## How to download

Download the file for your system from the [Releases page](https://github.com/MizanurRahmann/Foliora/releases).

| System | File to download |
|---|---|
| Windows | `.msi` or `.exe` installer |
| macOS | `.dmg` |
| Linux (Debian, Ubuntu) | `.deb` |
| Linux (Fedora) | `.rpm` |
| Linux (any) | `.AppImage` |

All links: [github.com/MizanurRahmann/Foliora/releases](https://github.com/MizanurRahmann/Foliora/releases)
