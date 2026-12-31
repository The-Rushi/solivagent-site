# SOLIVAGENT — 2027 travel experience

This is an incremental upgrade of the supplied site5 project. The original scroll-controlled film, its frame assets, destination data, journal, picture book, atlas and postcard implementation are retained.

## Added in this upgrade
- **Maharashtra Passport** tab with twelve destination stamps, visit progress and print view.
- **Build My Journey** tab with destination selection, month-ordered route draft, straight-line distance estimate, editable illustrative per-kilometre cost, copy and print actions.
- Passport and planner use the existing planned/visited state, so progress is shared with the picture book and destination features.
- Postcard preview timing now matches the GIF export's 2-second-per-photo timing.

## Important limitations
- The route distance is a straight-line estimate between destination coordinates, not road distance or a navigation route.
- The cost estimate is illustrative and does not include accommodation, meals, tolls or actual transport fares.
- Planned/visited state stays in `localStorage`; journal photographs are stored as Blobs in IndexedDB (`solivagent-journal`), with JSON export/import for backup. All data is device-local; clearing browser data removes it. Cloud sync and a public Journey Wall are not included.
- The existing film has 355 frames over 118.349 seconds (3 FPS source cadence). A decode benchmark of HD frames averaged ~46 ms/frame (warm cache faster), so higher playback FPS is technically feasible, but increasing cadence without adding frames would shorten the film or duplicate/interpolate frames. The original sequence and duration are preserved.
- The 88-byte `film.mp4` placeholder was removed because no project code references it. The scroll-controlled frame sequence remains intact.

## Run
Open `index.html` through a local static server (recommended), rather than `file://`, so browser asset loading behaves consistently.

For example:
```bash
python3 -m http.server 8000
```
Then open `http://localhost:8000`.

## QA performed
- JavaScript syntax checked with `node --check`.
- HTML IDs checked for duplicates.
- New feature controls are connected to existing planned/visited state.
- Real-browser QA covered desktop (1440×900) and short mobile (500×694), forward/reverse film progression and clock sync, all four tabs, passport completion, planner estimates, postcard preview, IndexedDB journal upload/caption/reload/delete and legacy localStorage migration, plus console errors (none).
- Outstanding: verified replacement photography for low-sharpness destination images (external Commons API was unreachable), destination budget/safety data, and a backend if cloud sync or a public Journey Wall is required.
