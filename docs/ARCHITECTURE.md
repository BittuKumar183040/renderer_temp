# Architecture design — Model Studio

This document shows how the app is built, how the parts talk, and why the
important choices were made. Diagrams use Mermaid, so they draw on GitHub,
GitLab and VS Code preview.

Related documents: `docs/API.md` (routes and data), `docs/TECHNICAL.md`
(decisions and deployment), `docs/REVIEW.md` (assignment checklist).

## 1. What the app does

Model Studio is a web app to view 3D models in the browser.

1. A user uploads a `.glb` file.
2. The API saves the file on disk and saves a record in MongoDB.
3. The viewer loads the file from its URL and shows it with orbit controls.
4. The viewer look (background, material, wireframe, lighting) is saved in
   MongoDB and restored on the next visit.

## 2. System context

```mermaid
flowchart LR
    user["User<br/>(browser)"]
    fe["Frontend<br/>React + Three.js<br/>port 5173"]
    be["Backend API<br/>Express<br/>port 3000"]
    disk[("Local disk<br/>Backend/uploads")]
    db[("MongoDB Atlas<br/>model-studio")]

    user -->|"opens the page"| fe
    fe -->|"JSON: /api/models, /api/settings"| be
    fe -->|"binary: /uploads/file.glb"| be
    be -->|"read / write files"| disk
    be -->|"Mongoose: models, settings"| db
```

The frontend and the backend are two separate programs. They share no code,
only the HTTP contract in `docs/API.md`.

## 3. Layers inside each program

```mermaid
flowchart TB
    subgraph Frontend["Frontend (Vite + React)"]
        direction TB
        ui["UI components<br/>Header · ModelLibrary<br/>SettingsPanel · Viewport"]
        state["App.jsx<br/>state + handlers"]
        api["api.js<br/>one function per route"]
        state --> ui
        state --> api
    end

    subgraph Backend["Backend (Express)"]
        direction TB
        route["routes/<br/>models.js · settings.js"]
        mw["middleware<br/>requireDB · upload (Multer)"]
        model["models/<br/>Model.js · Setting.js"]
        cfg["config<br/>db.js · upload.js"]
        route --> mw
        route --> model
        model --> cfg
    end

    api -->|"HTTP / JSON"| route
```

Rules kept in the code:

- `api.js` holds every `fetch` and `XHR`. No component calls the network.
- `App.jsx` holds the shared state. Components are presentational and receive
  props. No global store, because the tree is one level deep.
- A route file does one resource. A Mongoose model does one collection.
- One error handler in `app.js` turns Multer, JSON and route errors into JSON
  responses with the right status code.

## 4. Module map

```mermaid
flowchart LR
    App["App.jsx"] --> Header
    App --> ModelLibrary
    App --> SettingsPanel
    App --> Viewport
    Viewport --> Model["Model.jsx<br/>load · scale · paint"]
    Viewport --> Rig["CameraRig.jsx<br/>frame · zoom limits"]
    App --> Api["api.js"]
    Viewport --> Api
    Viewport --> Constants["constants.js"]
    ModelLibrary --> Constants
    SettingsPanel --> Constants
    Header --> Constants
```

### Backend call graph

```mermaid
flowchart TD
    server["server.js"] --> env["dotenv/config"]
    server --> app["app.js"]
    server --> connect["config/db.js"]
    connect --> ready["isDBReady()<br/>readyState check"]
    connect --> mongoose["mongoose.connect<br/>dbName: model-studio"]
    app --> cors["cors: CLIENT_ORIGIN"]
    app --> json["express.json"]
    app --> health["GET /api/health"]
    app --> models["routes/models.js"]
    app --> settings["routes/settings.js"]
    app --> static["express.static /uploads"]
    app --> errors["error handler<br/>Multer · bad JSON · 500"]
    models --> upload["config/upload.js<br/>Multer disk storage"]
    models --> ModelSchema["models/Model.js"]
    settings --> requireDB["middleware/requireDB.js"]
    settings --> SettingSchema["models/Setting.js"]
```

## 5. One user, one library

The app has no login. A static id in the browser stands in for a user.

```mermaid
sequenceDiagram
    participant B as Browser 1
    participant S as Browser 2
    participant A as API
    participant D as MongoDB

    B->>B: first visit: make id, save in localStorage
    B->>A: GET /api/models (X-User-Id: 3f3c…)
    A->>D: Model.find({ owner: "3f3c…" })
    D-->>A: only that user's models
    A-->>B: { models: [...] }

    S->>S: first visit: make a different id
    S->>A: GET /api/models (X-User-Id: 9ab1…)
    A->>D: Model.find({ owner: "9ab1…" })
    D-->>A: empty list
    A-->>S: { models: [] }
```

The id is made once with `crypto.randomUUID()` and kept in `localStorage`,
exactly as the browser returns it: a full UUID with dashes, for example
`e5477939-9cf4-4993-9650-b7db680a525c`. The server accepts 8 to 64 letters,
digits or dashes, so the older 32-character ids without dashes still work.
Model and Setting documents carry it as `owner`. Every read adds
`owner: req.userId`, so one user never sees another user's rows.

| Action | Check on the server |
| ------ | ------------------- |
| List models | `find({ owner })` |
| Upload | `owner` is set from the header |
| Delete a model | `findOne({ _id, owner })`, so a foreign id gives `404` |
| Save settings | upsert on `{ owner }`, so one document per user |
| Load settings | `findOne({ owner })` |
| Download a model file | record `owner` must equal `?u=` |

The file route cannot use a header, because the model loader in the browser
cannot send one. So the frontend puts the id in the query:
`/uploads/<file>.glb?u=<id>`. The route compares it with the stored `owner` and
answers `403` when they differ.

The id is **not** a login. It does not stop a person who copies an id. It keeps
normal visitors apart, which is enough for a demo. Real accounts need a password,
a session and a user table.

## 6. Data model

```mermaid
erDiagram
    MODEL {
        ObjectId _id PK
        string owner
        string name
        string fileName
        number size
        date createdAt
        date updatedAt
    }
    SETTING {
        ObjectId _id PK
        string owner
        string backgroundColor
        string materialColor
        boolean wireframe
        boolean autoRotate
        string environment
        number metalness
        number roughness
        date createdAt
        date updatedAt
    }
```

| Collection | One record per | Read by | Grows |
| ---------- | -------------- | ------- | ----- |
| `models` | uploaded file | `GET /api/models`, filtered by `owner` | one row per upload, removed on delete |
| `settings` | user | `GET /api/settings`, filtered by `owner` | one row per user, replaced on save |

The file itself is **not** in MongoDB. MongoDB keeps the name, the file name on
disk, the size and the timestamps. The API builds the public URL, so the client
never needs to know the disk layout:

```mermaid
flowchart LR
    rec["Model record<br/>fileName: 1797…-ambulance.glb"] --> url["toJSON adds<br/>url: /uploads/1797…-ambulance.glb"]
    url --> client["Viewer uses the URL<br/>in useGLTF"]
    rec --> disk[("Backend/uploads/<br/>1797…-ambulance.glb")]
```

If a record has no file on disk, `GET /api/models` hides it. The app never
shows a broken model. This also cleans up after a restart on a host with
ephemeral disk.

## 7. Frontend view tree

```mermaid
flowchart TB
    root["App (h-full flex column)"] --> h["Header<br/>name · user badge · last save time"]
    root --> main["main<br/>3 columns on lg, stacked on small"]
    main --> lib["ModelLibrary<br/>upload · list · delete"]
    main --> view["Viewport<br/>Canvas · toolbar · overlays"]
    view --> m["Model<br/>one model, scaled and painted"]
    view --> rig["CameraRig<br/>camera and zoom limits"]
    main --> set["SettingsPanel<br/>background · material · lighting · toggles"]
    root --> toast["Toast<br/>auto-hides in 3.5 s"]
```

### State in `App.jsx`

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Ready: models + latest settings loaded
    Loading --> Ready: request fails (defaults and toast)
    Ready --> Uploading: file chosen
    Uploading --> Ready: 201 + model added and selected
    Uploading --> Ready: error toast
    Ready --> Saving: Save pressed
    Saving --> Ready: 200 + savedAt updated
    Saving --> Ready: error toast
    Ready --> Deleting: trash pressed
    Deleting --> Ready: model + file removed, next one selected
```

State fields: `models`, `activeModel`, `settings`, `savedAt`, `saving`,
`uploading`, `progress`, `notice`. All of it is local React state.

## 8. The viewer and the camera

The viewer is the part with real work. It uses a fixed pipeline:

```mermaid
flowchart TB
    url["model.url"] --> gltf["useGLTF(url)<br/>download + parse"]
    gltf --> cache["Drei caches the parsed scene"]
    cache --> clone["scene.clone(true)<br/>one copy per mount"]
    clone --> fit["Fit step<br/>reset scale, measure Box3"]
    fit --> scale["scale = 2.8 / longest side<br/>move center to origin"]
    scale --> radius["Bounding sphere radius"]
    radius --> rig["CameraRig"]
    rig --> cam["Place camera on a fixed diagonal<br/>near · far · minDistance · maxDistance"]
    rig --> ctr["controls.target = 0,0,0"]
```

### Why the clone

`useGLTF` caches the parsed scene. When the user picks the same model a second
time, React mounts a new `Model` with the **same** scene object. Writing scale
and position into it twice is unsafe and drew an empty view. The clone gives
each visit a clean copy.

### Camera formulas

| Value | Formula | Meaning |
| ----- | ------- | ------- |
| `scale` | `2.8 / longestSide` | every model becomes about 2.8 units wide |
| `distance` | `radius / sin(fov/2) * 1.15` | the whole sphere fits, with a small margin |
| `camera.near` | `radius / 100` | no clipping on small models |
| `camera.far` | `distance * 12` | no clipping when zoomed out |
| `minDistance` | `radius * 0.45` | you can get close, not inside the mesh |
| `maxDistance` | `distance * 3` | you can zoom out to 3× the start distance |

Camera direction is the fixed vector `(1, 0.72, 1.28)`, normalised. So every
model is seen from the same angle. The limits and the framing are computed from
the loaded model, so a small gear and a large building both look right. When
the model changes, `radius` is cleared and the rig runs again.

```mermaid
sequenceDiagram
    participant U as User
    participant L as ModelLibrary
    participant A as App
    participant V as Viewport
    participant C as CameraRig
    participant O as OrbitControls

    U->>L: click another model
    L->>A: onSelect(model)
    A->>V: model prop changes
    V->>V: clear radius and old error
    V->>V: load + clone + measure the new model
    V->>C: onFit(radius)
    C->>C: compute distance, near, far
    C->>O: minDistance, maxDistance, target
    O->>U: model is framed and zoom is limited to its size
```

### Render tree inside the canvas

```mermaid
flowchart LR
    canvas["Canvas<br/>shadows · dpr 1-2 · fov 45"] --> amb["ambientLight 0.55"]
    canvas --> dir["directionalLight 2.4<br/>castShadow · 2048 map"]
    canvas --> fill["directionalLight 0.65<br/>fill"]
    canvas --> env["Environment (optional)<br/>local .hdr preset"]
    canvas --> model["Model<br/>wrapped in error boundary"]
    canvas --> rig["CameraRig"]
    canvas --> shadow["ShadowFloor<br/>shadowMaterial 0.24"]
    canvas --> grid["Grid"]
    canvas --> orbit["OrbitControls<br/>makeDefault · damping"]
    canvas --> gizmo["GizmoHelper<br/>axis viewport"]
```

### Viewer chrome and layout

The canvas is a card with three zones:

- **Top left, on the canvas:** three buttons — Rotate (auto rotate), Wireframe
  and Axes (the axis gizmo). They change `settings` at once, so the panel and
the viewer always show the same state.
- **Top right:** the model name and its size.
- **Bottom right:** the axis gizmo (`GizmoHelper` + `GizmoViewport`), which the
  Axes button hides.

The header only holds the name, the user badge and the last saved time. Saving
is in the Appearance panel, next to the controls it saves.

Layout breakpoints:

| Width | Layout |
| ----- | ------ |
| under 640 px | one column: viewer, library, appearance. The page scrolls. |
| 640 to 1023 px | viewer across the top, library and appearance side by side |
| 1024 px and more | library, viewer and appearance in three columns. Panels scroll by themselves. |

The canvas keeps a fixed share of the screen on small devices and fills the
middle column on wide screens. `100dvh` keeps the phone layout correct while
the browser toolbar shows and hides.

Two error boundaries keep the app usable:

- `ModelErrorBoundary` — a corrupt or incomplete file shows a message instead
  of a blank canvas.
- `EnvironmentBoundary` — a missing `.hdr` file leaves the plain lights on.

## 9. Request path in development and production

```mermaid
flowchart LR
    subgraph Dev["Development"]
        b1["browser :5173"] --> v1["Vite dev server<br/>proxy /api, /uploads"]
        v1 --> e1["Express :3000"]
    end
    subgraph Prod["Production"]
        b2["browser (static host)"] --> e2["Express (public URL)"]
        b2 -.->|"CORS: CLIENT_ORIGIN"| e2
    end
```

In development the browser only talks to port 5173. Vite forwards `/api` and
`/uploads` to port 3000, so the same relative paths work in both modes. In
production `VITE_API_URL` points at the API host, and `CLIENT_ORIGIN` lists the
allowed frontend origins.

## 10. Failure design

| Failure | What the user sees | What the code does |
| ------- | ------------------ | ------------------ |
| MongoDB down | app works, defaults, save shows 503 message | server starts anyway, `requireDB` returns 503 |
| SRV lookup refused | app works, settings stay unsaved | one log line; use a direct `mongodb://` URI |
| File larger than 50 MB | "File is larger than 50 MB." | Multer `LIMIT_FILE_SIZE`, status 413 |
| Wrong file type | client message, or 400 from the API | extension check on both sides |
| Record without a file | model is not listed | `GET /api/models` filters by `readdir` |
| Broken `.glb` | red message in the viewport | `ModelErrorBoundary` |
| Missing `.hdr` | model keeps plain lights | `EnvironmentBoundary` |
| Backend not running | error toast | `fetch` rejects, `api.js` throws with a clear text |
| Request without a user id | error toast | middleware answers `400` |
| File of another user | red message in the viewport | file route answers `403` |
| Browser storage blocked | fixed fallback id | `getUserId()` catches the error |

## 11. Folder structure

```
Backend
├── config/db.js           MongoDB connect + isDBReady()
├── config/upload.js       Multer storage, limits, type filter
├── middleware/requireDB.js
├── middleware/identifyUser.js  reads X-User-Id or ?u=
├── models/Model.js        uploaded model record
├── models/Setting.js      viewer settings
├── routes/models.js       list, upload, delete
├── routes/settings.js     read and save the one settings record
├── app.js                 express app, CORS, static files, errors
├── server.js              start point
└── uploads/               model files (git-ignored)

Frontend
├── public/hdri/           10 local .hdr presets
├── src/components/        Header, ModelLibrary, SettingsPanel,
│                          Viewport, Model, CameraRig
├── src/api.js             every API call
├── src/user.js            static browser user id
├── src/constants.js       defaults, presets, format helpers
├── src/App.jsx            state and layout
└── vite.config.js         port 5173, proxy to 3000
```

## 12. Why these choices

| Choice | Reason | Cost |
| ------ | ------ | ---- |
| Files on disk, metadata in MongoDB | simple, no extra service, files are large | files are lost on an ephemeral host |
| Fixed scale to 2.8 units | any model size looks right | true scale between models is lost |
| Camera limits from model radius | zoom feels right for each model | limits change when a new model loads |
| One settings document per user | small collection, simple read | no history of past looks |
| Local `.hdr` files | works offline, no CDN key | 16 MB in the repo |
| JavaScript, no TypeScript | small app, fast start | no type safety, no autocomplete contract |
| No global state library | the tree is one level deep | more prop passing as it grows |
| Static id in `localStorage` | users stay apart with no login screen | no sync across devices, no real security |

## 13. Limits and next steps

- The browser id is not auth. A copied id gives access to that library.
- No rate limit, no virus or content check on uploads.
- `.gltf` with side files fails. Support zip or folder upload.
- Cloud storage (for example S3) for durable files.
- Hotspots or annotations on the model.
- Add tests: API route tests with a temporary database, one viewer smoke test.
- Add TypeScript and ESLint to catch prop mistakes.
