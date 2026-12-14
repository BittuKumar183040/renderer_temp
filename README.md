# Model Studio — 3D Model Viewer

A small full stack app to view GLB / GLTF models in the browser.

- **Frontend** — React, React Three Fiber, Drei, Tailwind CSS, Lucide icons. Port `5173`.
- **Backend** — Node.js, Express, MongoDB (Mongoose), Multer local uploads. Port `3000`.

## Folder structure

```
.
├── Backend
│   ├── config        db connection, multer upload setup
│   ├── middleware    requireDB check
│   ├── models        Model, Setting schemas
│   ├── routes        /api/models, /api/settings
│   ├── uploads       uploaded files live here
│   ├── app.js        express app
│   └── server.js     start point
├── Frontend
│   ├── public/hdri   10 local HDRI presets
│   │   └── previews  small WebP pictures for the HDRI picker
│   ├── scripts       make-hdri-previews.py (new pictures after an HDRI change)
│   └── src
│       ├── components  Header, ModelLibrary, SettingsPanel, Viewport, Model, CameraRig
│       ├── api.js      all backend calls
│       ├── constants.js
│       └── App.jsx
└── docs              design and review documents
```

## Documentation

| File | Content |
| ---- | ------- |
| `docs/ARCHITECTURE.md` | System design, layers, data model, viewer and camera, failure design. Diagrams with Mermaid. |
| `docs/API.md` | Every route, request and response, status codes, limits. Sequence diagrams. |
| `docs/TECHNICAL.md` | Why decisions were made, deployment steps, next steps. |
| `docs/REVIEW.md` | Assignment checklist and honest self-score. |

The Mermaid diagrams draw on GitHub, GitLab, and in VS Code with a Mermaid
preview extension.

## Run locally

### 1. Backend

```bash
cd Backend
npm install
cp .env.example .env      # set MONGODB_URI
npm run dev               # http://localhost:3000
```

`.env`:

```
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/model-studio
CLIENT_ORIGIN=http://localhost:5173
```

Use a local MongoDB or a MongoDB Atlas cluster. Without a database the server
still starts, but uploads and the settings routes answer with `503`.

`MONGODB_DB` sets the database name inside the cluster (default `model-studio`).

If your machine refuses `SRV` DNS lookups (some VPN clients, for example
Cloudflare WARP, answer `querySrv ECONNREFUSED`), use the direct connection
string from Atlas instead: `mongodb://host1,host2,host3/model-studio`. The code
has no DNS workaround; it calls `mongoose.connect()` with the string you give.

### 2. Frontend

```bash
cd Frontend
npm install
npm run dev               # http://localhost:5173
```

Vite proxies `/api` and `/uploads` to `http://localhost:3000`, so no extra
configuration is needed. For a deployed backend, set `VITE_API_URL` in
`Frontend/.env` (for example `VITE_API_URL=https://your-api.onrender.com`).

## API

Full contract: `docs/API.md`. The data routes need the header
`X-User-Id: <id>`, and `/uploads/:file` needs `?u=<id>`.

| Method | Route                 | Purpose                                        |
| ------ | --------------------- | ---------------------------------------------- |
| GET    | `/api/health`         | Health check                                   |
| GET    | `/api/models`         | List uploaded models                           |
| POST   | `/api/models`         | Upload `multipart/form-data`, field `model`    |
| DELETE | `/api/models/:id`     | Delete a model and its file                    |
| GET    | `/api/settings`       | Saved viewer settings (one record per user)    |
| POST   | `/api/settings`       | Save or update the viewer settings             |
| GET    | `/uploads/:file`      | The stored model file                          |

Upload example:

```bash
curl -F "model=@chair.glb" http://localhost:3000/api/models
```

## Features

- Each browser has its own library and its own saved look. A random id in
  `localStorage` identifies the user. The header shows it as `User xxxxxxxx`.
- Orbit controls: rotate, zoom, pan. Ambient, directional and fill light.
- The camera fits each model on load. Zoom limits come from the model size, so
  the wheel stops near the surface and near 3× the starting distance.
- Upload a local GLB/GLTF file to the server, then view it from its URL.
- Background color picker with swatches.
- Wireframe toggle.
- Material color, metalness, roughness (bonus: change material).
- Optional HDRI environment presets for extra light and reflections. Off by default.
  The 10 `.hdr` files are in `Frontend/public/hdri`, so no internet is needed.
- Auto rotate toggle, plus a wireframe and axes button on the canvas.
- The viewer look is saved in MongoDB as one record per user, and replaced on
  the next save.
- Models are scaled to a fixed frame, so any model size looks right.

## Review and score

`docs/REVIEW.md` maps the app to the assignment requirements, shows the user
and request flows, and gives an honest score with its weak points.

## Notes

- Use **.glb** files. A `.gltf` file that points to external `.bin` or texture
  files cannot find those files after upload. Pack them into a `.glb`.
- Files are limited to 50 MB and `.glb` / `.gltf` only.
- Models and settings belong to a browser id, not to a person. Clear the site
  data and the browser gets a new empty library. The id is not a login.
- On a host with an ephemeral disk (free Render), uploads are lost on restart.
  Add a persistent disk or cloud storage for production.

## Deploy

1. **Backend** (Render / Railway): root `Backend`, build `npm install`,
   start `npm start`. Add `MONGODB_URI` and `CLIENT_ORIGIN=https://your-frontend`.
2. **Frontend** (Vercel / Netlify): root `Frontend`, build `npm run build`,
   output `dist`. Add `VITE_API_URL=https://your-api`.
