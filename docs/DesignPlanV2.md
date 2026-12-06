# Foliora — Development & Design Plan v2: First-Time Experience

This plan follows the [detailed development plan](DetailedDevelopmentPlan.md), whose Phases 1–8 are built. Phase 9 (hardening) and Phase 10 (build and distribution) are deferred, and v2 does not depend on them.

v2 shifts from features to feel. It adds two things:

1. **A welcome page**, shown the first time Foliora opens with no books.
2. **A Getting Started guide**, shown once when the user first reaches their shelves.

The aim is for Foliora to feel like a personal corner for someone who loves books, not a PDF manager.

**Status:** draft for review. Nothing here is implemented.

---

## 1. Design Direction

### 1.1. Mood

The mood is a reading corner on a quiet afternoon. It should feel warm, a little nostalgic, and unhurried. The welcome page should feel like an illustration from a well-loved book, not a product landing page.

Things to avoid:

- A hero banner, feature lists or icon grids.
- A bohemian design.
- Design inspirations:
  - https://www.behance.net/gallery/256330849/Boho-Inspired-Room-Design?tracking_source=search_projects|plants&l=23
  - https://www.behance.net/gallery/255399085/X-S-MIEN-MAN-JUN-PHM-BOOK-ILLUSTRATION?tracking_source=search_projects|books&l=74

### 1.2. Typography

| Use | Font | Notes |
|---|---|---|
| Welcome headline, guide titles | A warm serif such as **Fraunces** or **Lora** | Used only on these screens, at large sizes, for a printed, bookish feel. |
| Everything else | **Figtree** (current) | No change. |

Both fonts should be **bundled with the app** as `.woff2` files under `src/assets/fonts/`. They are currently loaded from Google Fonts at runtime, so a first launch without internet falls back to a system font. Bundling fixes that for the whole app.

### 1.3. Colour

The welcome page uses the existing theme variables from `App.scss`, such as `--bg`, `--surface`, `--heading` and `--accent`. It adds a small illustration palette in the same spirit as the decoration art:

| Role | Light | Dark (evening) |
|---|---|---|
| Wall | warm cream `#F9F3EE` | deep brown `#2A221C` |
| Wood | walnut `#6B4630` | walnut `#5A3B29` |
| Lamp light | soft yellow `#F9D56E`, faint | warm glow, stronger, so the scene reads as evening |
| Accents | terracotta, sage green, muted blue (book spines) | same, slightly darker |

In the dark theme the welcome scene becomes the same corner **in the evening**, lit by the lamp. This is a variant of the same picture, not a separate design.

### 1.4. The Illustration

The illustration is a custom **inline SVG drawn as a React component**, in the flat style of the six decoration pictures already in `src/modules/decorations/assets/`.

- **Contents:** a small wall bookshelf with spines in varied colours, one book leaning, and a short stack lying flat. Around it sit the existing plant, clock and globe pictures, plus new pieces: a reading lamp, the edge of an armchair, a side table with a mug, a window with soft light, and a rug.
- **Why inline SVG:** individual parts can animate (lamp glow, mug steam, a leaf moving), it scales sharply to any window size, it follows the theme, and it needs no image files or downloads.
- **Reuse:** it reuses the existing decoration SVGs where they fit, so the welcome scene and the real shelves look like the same world.

### 1.5. Draft Copy

These are two options to choose between or blend. The final wording will be decided during review.

**Option A, the longing**

> *A bookshelf of your own*
>
> Have you ever dreamed of a shelf that is truly yours? A little corner where every book has its place, every spine tells a story, and your collection slowly starts to feel like home.
>
> Foliora is that corner, here on your computer.
>
> **[ Enter My Bookshelf ]**
>
> *Your books stay on this computer. Nothing is uploaded.*

**Option B, the memory**

> *Every reader remembers their first shelf*
>
> The books you couldn't put down. The ones you meant to read. The one someone gave you that you still keep. They deserve a place of their own.
>
> Foliora gives them that place: a personal bookshelf you can arrange, decorate and return to.
>
> **[ Enter My Bookshelf ]**

The small line under the button in Option A is true today, since the library is local SQLite and files. It quietly reassures without sounding like a feature list.

---

## 2. User Flow

```mermaid
flowchart TD
    Start([App opens]) --> Load[Load shelves and settings]
    Load --> HasBooks{Any books?}
    HasBooks -- yes --> Shelf[Bookshelf]
    HasBooks -- no --> Seen{Welcome already completed?}
    Seen -- no --> Welcome[Welcome page]
    Seen -- yes --> Shelf
    Welcome -- "Enter My Bookshelf" --> MarkWelcome[(welcome_completed = true)]
    MarkWelcome --> Transition[Transition into the shelf]
    Transition --> Shelf
    Shelf --> Guide{Guide completed?}
    Guide -- "no, and no books" --> Modal[Getting Started modal]
    Guide -- "yes, or has books" --> Done([Use Foliora])
    Modal -- "Skip / Done / Esc" --> MarkGuide[(guide_completed = true)]
    Modal -- "Add my first book" --> MarkGuide2[(guide_completed = true)] --> AddBook[Add Book panel]
    MarkGuide --> Done
    Help["Side menu: Getting Started (?)"] --> Modal
```

| Situation | What the user sees |
|---|---|
| Brand-new install | Welcome page, then the empty shelves, then the guide. |
| Closed the app on the welcome page | Welcome page again: it was not completed. |
| Entered, then closed the app before finishing the guide | Shelves and the guide again: the guide was not completed and there are still no books. |
| Finished the guide, still no books | Shelves only. The guide can be reopened from the side menu. |
| Existing user who updates to v2 (has books) | Shelves only. No welcome and no guide pop-up; the guide is still in the side menu. |
| Removed every book later | Shelves only. The welcome is a first-time experience, not an empty state. |
| Restored a backup | Whatever the backup's flags say, since they are part of settings. |

---

## 3. Determining a First-Time User

### 3.1. Rule

```
showWelcome = bookCount == 0 && !welcomeCompleted
showGuide   = stage == "shelf" && bookCount == 0 && !guideCompleted
```

`bookCount == 0` matches the brief. The `welcomeCompleted` flag stops the welcome from coming back when someone later removes all their books. It also means an existing user who updates never sees it, because they have books.

### 3.2. Where the Flags Live

The flags reuse the **existing settings mechanism** (`app_settings` table, `settings.rs`, `SettingsContext`) rather than adding new storage:

| Key | Values | Default |
|---|---|---|
| `welcome_completed` | `true` / `false` | `false` |
| `guide_completed` | `true` / `false` | `false` |

- **Backend:** two more entries in the `SETTINGS` table in `src-tauri/src/settings.rs`, and two fields on `Settings`. `get_settings` and `set_setting` already validate and store them, and backup and restore already carry them.
- **Book count:** derived on the frontend from the shelf list it already loads (`shelves.some(s => s.items.some(i => i.book))`). No new command is needed.
- **Why not localStorage:** settings survive a webview data reset, travel with a backup, and are already loaded at start-up.

### 3.3. Avoiding a Flash of the Wrong Screen

Today `SettingsContext` starts with defaults and loads in the background. If the stage were decided before settings loaded, an existing user could briefly see the welcome page.

`SettingsContext` will therefore expose `isLoaded`. `GlobalLayout` keeps showing its current loading state until **both** the shelves and the settings have loaded, then picks the stage once.

---

## 4. Components and Responsibilities

### 4.1. New

| Component | Location | Responsibility |
|---|---|---|
| `WelcomePage` | `src/modules/onboarding/WelcomePage.tsx` | Full-window welcome: illustration plus copy plus the **Enter My Bookshelf** button. Calls `onEnter`. Plays its own entrance animation. |
| `WelcomeIllustration` | `src/modules/onboarding/WelcomeIllustration.tsx` | The inline SVG reading corner. Light and evening variants come from the theme. Animated parts are marked with classes so CSS can move them. |
| `GettingStartedModal` | `src/modules/onboarding/GettingStartedModal.tsx` | The three-step guide (section 5). Reports `onClose(reason)` and `onAction(step)`, for example "open Add Book". |
| `BookStylePreview` | `src/modules/onboarding/BookStylePreview.tsx` | A small live preview for step 3. It **reuses the existing `Book` component** so the user can try the three cover styles, a few colours and both orientations. Nothing is saved. |
| `Modal` | `src/modules/global/components/modal/Modal.tsx` | A reusable centred dialog: backdrop, focus trap, Esc, return focus to the opener, `aria-modal`. There is none today; `SidePanel` is a drawer. It can later replace ad-hoc confirmations, such as the restore confirmation. |
| `useOnboarding` | `src/modules/onboarding/useOnboarding.ts` | Works out the stage from shelves plus settings and exposes `stage`, `isGuideOpen`, `enterBookshelf()`, `openGuide()` and `closeGuide()`. |
| `onboardingStage()` | `src/modules/onboarding/stage.ts` | The pure rule from section 3.1, unit-tested. |

### 4.2. Reused As-Is

| Existing piece | Used for |
|---|---|
| `Book` component and cover styles | The step 3 preview, and the spines in the guide's illustrations. |
| Decoration SVGs | Pictures in the welcome scene and in guide step 2. |
| `AddBookPanel`, `ElementsPanel`, `EditBookPanel` | The guide's buttons open the **real** panels rather than copies. |
| `useActivePanel` | Opening those panels from the guide. |
| Theme variables, `prefers-reduced-motion` handling | All new styles. |

### 4.3. Changed

| File | Change |
|---|---|
| `src-tauri/src/settings.rs` | Two new keys and their fields (section 3.2), with tests. |
| `src/api/settings.ts` | Two new fields on `Settings` and two keys on `SettingKey`. |
| `SettingsContext.tsx` | Add `isLoaded`. |
| `GlobalLayout.tsx` | Render `WelcomePage` instead of the layout when `stage === "welcome"`. Mount `GettingStartedModal`. Wire guide actions to `openPanel(...)`. This is the only place that knows about onboarding. |
| `SideMenu.tsx` | A **Getting Started** (?) button that reopens the guide. |
| `SettingsView.tsx` | Optional: "Show the welcome again", which resets both flags. Useful for demos and for testing. |
| `index.html` | Bundle fonts locally (section 1.2) and fix the page title (still "Tauri + React + Typescript"). |

---

## 5. Getting Started Guide

### 5.1. Structure

The guide is a centred `Modal`, about 720×480, warm paper background, with three steps and a dot indicator. Each step has a small illustration, a short title and two or three sentences. Back and Next move between steps; **Skip** is always available.

| Step | Title (draft) | Illustration | Interaction | Step button |
|---|---|---|---|---|
| 1 | **Bring in your books** | A book sliding onto a shelf | Explains COPY and LINK in one sentence each | **Add my first book**: closes the guide and opens the Add Book panel |
| 2 | **Make it feel like yours** | Plant, clock and globe on a shelf | Shows that decorations take shelf space and can be dragged like books | **Browse decorations**: closes the guide and opens the Decorations panel |
| 3 | **Give every book its own look** | `BookStylePreview`: a live spine | The user clicks cover styles, colour swatches and standing or lying down, and the spine updates | **Start organizing**: closes the guide |

Step 3 also says where to find this later: *right-click a book, then Edit*.

### 5.2. Interactivity

The guide is "interactive" in two ways, without becoming a tutorial that blocks the app:

1. Step 3's preview is a real `Book` the user can restyle.
2. Each step's button takes the user straight into the real action.

There is no spotlight overlay tour. It would need positioning logic tied to layout details, and the shelves are empty at this point anyway.

### 5.3. Visibility Rules

- **Opens automatically:** once, when the shelf is shown with `!guideCompleted && bookCount == 0`, after the entrance transition has settled (about 400 ms).
- **Counts as finished:** Skip, Esc, the close button, the backdrop, the last step's button, or any step's action button all set `guide_completed = true`. Any way out counts, so it never nags.
- **Reopening:** always available from the side menu's **Getting Started** button.
- **Reopening when there are already books:** the same three steps, but step 1 reads "Add another book".

### 5.4. A Note on EPUB

The brief mentions importing **PDF or EPUB**. Foliora currently reads **PDF only**. Import uses `lopdf`, the reader uses pdf.js, and placement uses page counts.

EPUB is reflowable and has no fixed pages. Supporting it means a new import path, a format column in the schema, a different reader, and a different way to size books on the shelf. That is a project of its own.

This plan writes the guide copy as **"Import a PDF"**, and it changes in one place if EPUB arrives later. See question 1 in section 10.

---

## 6. Animations and Transitions

All motion uses **2D `transform` and `opacity` only**. Foliora runs in WebKitGTK, which drops CSS 3D without a GPU, so no `preserve-3d` is used, matching the reader's approach. Everything has a reduced-motion version: an instant change, or a short cross-fade.

### 6.1. Welcome Entrance (about 1.2 s, once)

1. The wall and window fade in (0–300 ms).
2. The shelf board appears, then the books slide down onto it one after another, 40 ms apart (200–800 ms).
3. The plant, lamp and mug fade up (600–900 ms).
4. The headline, then the text, then the button rise 8 px and fade in (700–1200 ms).

Small idle motion follows: the lamp glow breathes slowly and steam drifts from the mug. Both pause when the window is hidden and are off with reduced motion.

### 6.2. Welcome to Shelf (about 700 ms)

This is a single "walk into the shelf" motion:

1. The text fades out, and the illustration scales up slightly toward its bookshelf (0–350 ms).
2. The welcome cross-fades into the app layout (250–550 ms).
3. The side menu slides in from the left, and the empty shelf boards draw in from left to right, staggered (350–700 ms).
4. The guide opens after the transition settles.

### 6.3. Guide

- **Open:** the backdrop fades to `--overlay`, and the card rises 12 px and fades in (220 ms).
- **Step change:** content slides 24 px in the direction of travel and cross-fades (180 ms).
- **Close by an action:** the card fades and the requested panel slides in as usual.

### 6.4. Implementation Notes

- CSS transitions and keyframes driven by a `data-stage` attribute on the layout root. No animation library.
- The welcome-to-shelf sequence needs both views on screen at once for the cross-fade. `GlobalLayout` keeps `WelcomePage` mounted with a leaving state for the length of the transition, then unmounts it. This is the same pattern as the reader's single-page view.

---

## 7. State Management

No new global store is needed. The existing pieces already cover it:

```
SettingsProvider (existing) ─ settings + isLoaded (new) + update()
└─ GlobalLayout (existing)
   ├─ useShelves() (existing)            → shelves, status
   ├─ useOnboarding(shelves, settings)   → stage: "loading" | "welcome" | "shelf"
   │                                        isGuideOpen, enterBookshelf(), openGuide(), closeGuide()
   ├─ stage === "welcome" → <WelcomePage onEnter={enterBookshelf} />
   └─ stage === "shelf"   → existing layout
                            + <GettingStartedModal open={isGuideOpen} … />
```

- `enterBookshelf()` saves `welcome_completed = true` and starts the transition. If the save fails, the user still enters, and the welcome simply shows again next launch.
- `closeGuide()` saves `guide_completed = true`. A guide action button also calls `openPanel(...)` through the existing `useActivePanel`.
- `stage` is computed, not stored. Adding the first book or restoring a backup updates it naturally.

---

## 8. Delivery Steps

Each step ends working and reviewable. I'll verify visual work in Chrome **and** WebKitGTK, as for the reader.

| Step | Work | Done when |
|---|---|---|
| **v2-1 Foundations** | Settings flags (Rust and TS) and tests; `isLoaded`; `onboardingStage()` and tests; `Modal` component; bundled fonts; page title | Flags persist across restart; no flash of the wrong screen; `Modal` traps focus and closes on Esc |
| **v2-2 Welcome page** | `WelcomeIllustration` (light and evening); `WelcomePage` layout and copy; entrance animation | Approved look in both themes; reduced motion respected; 16:9 window at common sizes |
| **v2-3 Into the shelf** | Welcome-to-shelf transition; staggered shelf boards; side menu slide-in | One continuous motion; existing users see no change at start-up |
| **v2-4 Getting Started** | `GettingStartedModal` with three steps; `BookStylePreview`; actions open the real panels; side-menu button; visibility rules | Every row of the table in section 2 behaves as described |
| **v2-5 Polish** | Copy pass; keyboard and screen-reader pass; optional "Show the welcome again" in Settings; WebKitGTK performance check | Whole flow works by keyboard only; smooth in the Docker app |

### Tests

- **Rust:** new settings keys and their defaults (extends the existing `settings.rs` tests).
- **Vitest:** `onboardingStage()` for every row of the section 2 table; the guide's step navigation and close reasons.
- **Visual:** screenshots of each stage in both themes, in Chrome and WebKitGTK.

---

## 9. Out of Scope for v2

- EPUB support (section 5.4).
- A spotlight or coach-mark tour.
- Sample or demo books on the first shelf.
- Phase 9 hardening and Phase 10 packaging from the original plan, plus these known loose ends:
  - Phase 6's large-PDF check;
  - cleaning up old `before-restore-…` folders;
  - Phase 8, which is not committed yet.

---

## 10. Questions for Review

1. **EPUB:** keep the guide to "Import a PDF" for now, and plan EPUB as its own project later? *Recommended: yes.*
2. **Copy:** Option A, Option B, or a blend (section 1.5)?
3. **Headline font:** Fraunces (softer, more character) or Lora (calmer, classic)?
4. **Welcome layout:** full window with no side menu, so it feels like arriving somewhere? *Recommended: yes.*
5. **Welcome on an empty library later:** show it only on first run (as in this plan), or whenever there are no books, as the brief literally says?
6. **"Show the welcome again" in Settings:** include it, or leave it out?
