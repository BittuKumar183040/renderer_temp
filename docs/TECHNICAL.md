# Technical document — Model Studio

## 1. What it does

A web app to view GLB / GLTF models in the browser. A user uploads a model
file, the API stores it on disk, and the viewer shows it with orbit controls.
The viewer look (background, wireframe, material, auto rotate) is saved in
MongoDB and restored on the next visit.

Documents in this folder:

| File | Content |
| ---- | ------- |
| `ARCHITECTURE.md` | System and layer diagrams, data model, viewer and camera pipeline, failure design |
| `API.md` | Full route contract: inputs, outputs, status codes, limits |
| `TECHNICAL.md` | This file: decisions, deployment, next steps |
| `REVIEW.md` | Assignment checklist and self-score |

## 2. Architecture

```
 Browser (React app, port 5173)
   │  fetch /api/models, /api/settings, /uploads/<file>
   ▼
 Express API (port 3000)
   ├── Multer  ──► Backend/uploads/<timestamp>-<name>.glb
   ├── Mongoose ─► MongoDB: models, settings
   └── express.static /uploads
```

Full diagrams: `docs/ARCHITECTURE.md`. Full API contract: `docs/API.md`.

The two apps run as separate processes. During development Vite proxies
`/api` and `/uploads` to port 3000. In production the frontend sends requests
to the URL in `VITE_API_URL`, and the API allows the frontend origin with CORS.

## 3. Tech stack

| Part     | Tools |
| -------- | ----- |
| Frontend | React 18, Vite, React Three Fiber, Drei, Three.js, Tailwind CSS, Lucide icons |
| Backend  | Node.js, Express, Multer, Mongoose |
| Database | MongoDB |

## 4. Important decisions

- **Files on disk, metadata in MongoDB.** Multer writes the file to
  `backend/uploads`; the `Model` document keeps name, file name, size and
  timestamps. Delete removes both.
- **`.glb` is the main format.** A `.gltf` file that points to external `.bin`
  or texture files cannot find them after upload. The UI shows a clear message
  when a model fails to load. Accepting `.gltf` still works for files with
  embedded data.
- **Downloaded model, not a local blob.** The viewer loads the uploaded file
  from `/uploads/...`, so the same URL works after a page reload.
- **One settings document per user.** The first save makes the document and
  every later save replaces its values. The collection stays small and the
  viewer always reads the current look.
- **Model framing.** Each model is measured with a bounding box and scaled to
  a fixed size, so a chair and a building both fill the view. The scale is
  `2.8 / longest side`, and the model center moves to the origin.
- **Camera follows the model.** After the fit, `Model` reports the radius of
  the model's bounding sphere. `CameraRig` places the camera at
  `radius / sin(fov/2) * 1.15` on a fixed diagonal, sets `near` and `far` from
  that radius, and sets `minDistance = radius * 0.45` and
  `maxDistance = distance * 3`. So the starting view and the zoom limits change
  with each model. The radius is cleared when `model.url` changes, which makes
  the rig run again.
- **Clone the cached scene.** `useGLTF` caches the parsed file. A second visit
  of the same model gets the same scene object, so the viewer draws
  `scene.clone(true)`. Without the clone the second visit showed an empty view.
- **Material color is a tint.** It multiplies the model's own color, so
  textures and material colors stay visible until the user changes the tint.
- **Plain lights by default.** The viewer uses ambient and directional lights.
  An HDRI preset adds image light and reflections only when the user picks one
  in the settings panel. If the HDRI file cannot load, the plain lights and the
  model stay in place. Older saved settings have no `environment` field and
  load as `"none"`.
- **HDRI files are local.** The ten 1k `.hdr` files are in
  `frontend/public/hdri` (16 MB total, Poly Haven CC0). The viewer loads them
  from the frontend origin, so presets work without internet and need no CDN.
- **HDRI thumbnails are WebP files.** A browser cannot draw a `.hdr` file, so
  `Frontend/scripts/make-hdri-previews.py` reads each Radiance file, tone maps
  it and writes a 320x160 WebP into `public/hdri/previews`. The picker shows
  these pictures, so the user can compare the skies before choosing one. The
  script needs `numpy` and `pillow`. Run it again after you add an HDRI.
- **Shadows are real, not painted.** The canvas uses `shadows`, the key
  directional light casts a 2048 shadow map, every mesh sets `castShadow` and
  `receiveShadow`, and a `ShadowFloor` circle with `shadowMaterial` (opacity
  0.24) shows the shadow under the model. The floor is invisible; only the
  shadow is drawn.
- **Viewer buttons sit on the canvas.** Rotate, Wireframe and Axes are in a
  small bar at the top left of the canvas. They change the same `settings`
  object as the Appearance panel, so a change in one place shows in the other.
  The Save button is only in the panel now.
- **One layout for three screen sizes.** Under 640 px the app is one column
  with the viewer first. From 640 px the viewer spans the top and the panels sit
  side by side. From 1024 px the three columns are fixed and each panel scrolls
  inside itself. `100dvh` is used so the phone layout does not jump when the
  browser toolbar shows.
- **One static id per browser.** The frontend makes a random id on the first
  visit and keeps it in `localStorage`. Every call sends it in the `X-User-Id`
  header, and the API adds `owner: req.userId` to each query. So each browser
  has its own models and settings. The file route takes the id in `?u=`, because
  the browser model loader cannot send a header, and it answers `403` for a
  file of another user. This is not a login: a copied id gives access.
- **No database, no crash.** The server starts without MongoDB; settings
  routes answer `503` with a clear message, and the UI still shows defaults.
- **One plain database connection.** `config/db.js` calls
  `mongoose.connect()` with the URI from `.env` and has no DNS helpers. A
  `mongodb+srv://` URI needs an SRV lookup by the machine resolver. If the
  resolver refuses it (`querySrv ECONNREFUSED`, common behind a VPN), use the
  direct `mongodb://host1,host2,host3/…` string from Atlas.
- **Hide missing files.** `GET /api/models` compares the records with the
  files in `uploads/` and returns only the records that still have a file, so a
  restart on an ephemeral host does not show broken entries.
- **Old records have no owner.** Records made before the id change have no
  `owner` field, so no browser lists them. Delete them in Atlas if they are not
  needed.

## 5. Folder structure

```
Backend
├── config/db.js           MongoDB connection, isDBReady()
├── config/upload.js       Multer disk storage, type and size limits
├── middleware/requireDB.js
├── middleware/identifyUser.js  reads the user id
├── models/Model.js        uploaded model record (has owner)
├── models/Setting.js      viewer settings
├── routes/models.js       list, upload, delete
├── routes/settings.js     read and save the one settings record
├── app.js                 express app, CORS, static files
├── server.js              start point
└── uploads/               model files, git-ignored

Frontend
├── public/hdri/           10 local .hdr presets
├── src
│   ├── components/Header.jsx
│   ├── components/ModelLibrary.jsx
│   ├── components/SettingsPanel.jsx
│   ├── components/Viewport.jsx     canvas, toolbar, overlays
│   ├── components/Model.jsx        load, scale and paint one model
│   ├── components/CameraRig.jsx    frame the model, set zoom limits
│   ├── api.js             every API call, adds X-User-Id
│   ├── user.js            static browser user id
│   ├── constants.js       defaults, helpers
│   └── App.jsx            state and layout
└── vite.config.js         port 5173, proxy to 3000
```

## 6. API

| Method | Route                  | Body / result |
| ------ | ---------------------- | ------------- |
| GET    | `/api/health`          | `{ status: "ok" }` |
| GET    | `/api/models`          | `{ models: [...] }` |
| POST   | `/api/models`          | multipart field `model` → `{ model }` |
| DELETE | `/api/models/:id`      | `{ message }` |
| GET    | `/api/settings`        | `{ setting }` or `null` |
| POST   | `/api/settings`        | colors, wireframe, autoRotate, metalness, roughness, environment → `{ setting }` |
| GET    | `/uploads/:file`       | binary model file         |

Limits: 50 MB, `.glb` and `.gltf` only. Colors must be `#rrggbb`.
The data routes need `X-User-Id`, and `/uploads/:file` needs `?u=<id>`.
Inputs, outputs and status codes for every route: `docs/API.md`.

## 7. Deployment

1. MongoDB Atlas: create a cluster, copy the connection string, and add the
   server IP (or `0.0.0.0/0`) to the allow list.
2. Backend on Render or Railway: root `Backend`, build `npm install`,
   start `npm start`. Set `MONGODB_URI`, `MONGODB_DB` and
   `CLIENT_ORIGIN=https://<frontend-domain>`. Add a persistent disk for
   `uploads` because free instances use an ephemeral disk.
3. Frontend on Vercel or Netlify: root `Frontend`, build `npm run build`,
   output `dist`. Set `VITE_API_URL=https://<api-domain>`.
4. Open the frontend, upload a `.glb`, change the background and wireframe,
   press **Save settings**, reload, and check that the view is restored.

## 8. Possible next steps

- Support `.gltf` bundles (upload a folder or zip).
- Cloud storage (S3) for durable uploads.
- Hotspots / annotations on the model.
- Authentication, so only the owner can upload or delete.
- Tests: API routes with a temporary database, one viewer smoke test.
- TypeScript and ESLint for safer props and a typed API contract.
