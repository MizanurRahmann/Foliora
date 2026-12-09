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

### Prerequisites

- [Node.js](https://nodejs.org) 22 or newer
- [pnpm](https://pnpm.io) 10 (`npm install -g pnpm`)
- [Rust](https://rustup.rs) (latest stable)
- Tauri system tools for your OS. See the [Tauri setup guide](https://tauri.app/start/prerequisites/).

On Linux you also need WebKitGTK and a few build packages. The guide above lists them.

### Commands

```bash
# 1. Get the code
git clone https://github.com/MizanurRahmann/Foliora.git
cd Foliora

# 2. Install the packages
pnpm install

# 3. Start the app (opens a desktop window)
pnpm tauri dev
```

Other useful commands:

| Command | What it does |
|---|---|
| `pnpm tauri build` | Builds the installer for your OS |
| `pnpm test` | Runs the frontend tests |
| `cargo test` | Runs the backend tests (inside `src-tauri`) |
| `pnpm dev` | Runs only the web part, in the browser |

You can also run everything inside Docker. See `docker/docker-compose.yml`.

### Database

Foliora uses **SQLite**. You do not need to install anything.

- The database file is called `foliora.db`.
- It is created the first time you open the app.
- Updates to the database run by themselves when the app starts.
- A backup copy (`foliora.db.bak`) is made before an update.

Your data lives in the app data folder:

| System | Folder |
|---|---|
| Linux | `~/.local/share/com.mizanur.foliora/` |
| macOS | `~/Library/Application Support/com.mizanur.foliora/` |
| Windows | `%APPDATA%\com.mizanur.foliora\` |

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
