# Review against the assignment

This document maps the app to the assignment requirements, shows the user and
request flows, and gives an honest score. The score is my own review, not the
client's. The weight of each part is my choice, because the assignment file with
its own point values is not in this project folder.

## 1. Assignment checklist

| Requirement | Status | Where |
| ----------- | ------ | ----- |
| 3D viewer in the browser | Done | `frontend/src/components/Viewport.jsx` |
| Rotate, zoom, pan | Done | `OrbitControls` with damping, distance limits |
| Ambient light | Done | `ambientLight` intensity 0.6 |
| Directional light | Done | main light with shadows + fill light |
| Load GLB / GLTF file | Done | `useGLTF` from the uploaded URL |
| Upload a model to the backend | Done | `POST /api/models`, Multer disk storage |
| Local storage, return a URL | Done | `backend/uploads/`, `url: "/uploads/<file>"` |
| Background color picker | Done | swatches + custom color input |
| Wireframe toggle | Done | `material.wireframe` on every mesh |
| Save settings to MongoDB | Done | `POST /api/settings` |
| Save background, wireframe, timestamp | Done | `Setting` schema + `timestamps` |
| Fetch saved settings | Done | `GET /api/settings/latest`, loaded on start |
| Material / texture change (optional) | Partial | color tint, metalness, roughness. No texture upload |
| HDRI environment (optional) | Done | card picker with preview pictures in the Appearance panel, plain lights by default |
| Hotspots (optional) | Not done | not implemented |
| Separate frontend and backend | Done | ports 5173 and 3000, HTTP + CORS |
| Tailwind, Lucide icons | Done | used across the UI |
| README / technical doc | Done | `README.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/TECHNICAL.md` |

## 2. User flow

```
Open the app
  │
  ├─ GET /api/models            → show the library
  ├─ GET /api/settings/latest   → apply the last saved look
  │
  ├─ Upload a .glb
  │    ├─ client checks the extension
  │    ├─ XHR sends multipart "model" with a progress bar
  │    ├─ API saves the file and a Model record
  │    └─ UI adds it to the list and selects it
  │
  ├─ Select a model → viewer loads /uploads/<file> and frames it
  │
  ├─ Change look (background, color, metalness, roughness, wireframe,
  │  auto rotate) → lives in React state only
  │
  ├─ Save → POST /api/settings → new document with createdAt
  │
  └─ Reload → newest settings come back, plus the model list
```

Delete flow: trash button → `DELETE /api/models/:id` → API removes the file and
the record → UI drops the row and picks the next model.

## 3. Request flow

```
Browser (5173)
  │  fetch /api/models, /api/settings, /uploads/<file>
  ▼
Vite proxy in development (same paths)
  ▼
Express (3000)
  ├─ /api/models    Multer → disk, Mongoose → Model
  ├─ /api/settings  Mongoose → Setting
  └─ /uploads       express.static
```

In production `VITE_API_URL` points the frontend straight at the API, and
`CLIENT_ORIGIN` controls CORS.

## 4. State and data

Frontend state (`App.jsx`): `models`, `activeModel`, `settings`, `savedAt`,
`saving`, `uploading`, `progress`, `notice`. No global store; props go down one
level. This is enough at this size.

`models` collection: `name`, `fileName`, `size`, `createdAt`, `updatedAt`.
`settings` collection: `backgroundColor`, `materialColor`, `wireframe`,
`autoRotate`, `metalness`, `roughness`, `createdAt`, `updatedAt`.

Every save is a new document, so the collection is also a short history. The
viewer always reads the newest one.

## 5. Score

Total: **86 / 100**. This is a self-review. It is not an official grade.

| Area | Points | Score | Why |
| ---- | ------ | ----- | --- |
| Code quality and structure | 20 | 16 | Clear folders, one job per file, short functions, comments explain the "why". No TypeScript, no linter, no tests, no CI. |
| GLB / GLTF viewer | 25 | 21 | Orbit controls, lights, shadows, grid, auto framing, loading bar, friendly error for broken files, optional HDRI presets. No hotspots, no texture upload, `.gltf` with side files fails. |
| Upload and API | 20 | 17 | Disk storage, safe file names, 50 MB limit, extension filter, delete removes the file, one error handler, 503 when the DB is down. No auth, no rate limit, extension check only (no content check), one file per request, ephemeral disk on free hosts. |
| Settings and MongoDB | 15 | 15 | Saves the required fields with a timestamp, latest wins, history kept, colors validated, DB outage handled. |
| UI and UX | 10 | 9 | Calm layout, clear labels, progress bar, toasts, drag and drop, works on small screens. Delete has no confirm step. |
| Docs and delivery | 10 | 8 | README with setup and API table, architecture doc, API doc, technical doc, env examples, deploy steps. Not deployed. |

### What holds the score down

1. No tests of any kind. I checked the app by hand against Atlas; nothing is automatic.
2. No TypeScript and no ESLint/Prettier config.
3. Optional items (hotspots, texture upload) are missing.
4. Upload type check uses the file name only.
5. Files live on the API disk, so a free host loses them on restart.
6. No delete confirmation, no upload cancel, no paging for a long library.
7. Nothing is deployed, so there is no live link for the reviewer.

### What is above a basic level

- The app still starts and shows the UI when MongoDB is down.
- A broken model shows a clear message and does not crash the viewer.
- Every model is framed to the same size, so scale differences do not matter.
- Material color is a tint, so the model's own colors and textures are kept.
- Upload progress, drag and drop, and save history are small but real extras.

## 6. Documents

| File | Content |
| ---- | ------- |
| `README.md` | Setup, run, features, short API table, deploy |
| `docs/ARCHITECTURE.md` | System, layers, data model, viewer camera pipeline, failure design |
| `docs/API.md` | Every route, request and response, status codes, limits |
| `docs/TECHNICAL.md` | Decisions, folder map, deployment, next steps |

## 7. How to get the exact rubric score

The assignment's own point values are not in the repo. If the reviewer sends
the file or the point table, map it to section 5 and recalculate. Do not change
the code to chase a number; fix the gaps in section "What holds the score down"
first. Tests and TypeScript would raise the score most.
