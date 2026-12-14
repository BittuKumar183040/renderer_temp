# API design — Model Studio

The API is a small REST service on Express. It gives JSON and one binary route.
This document is the contract between the frontend and the backend.

- Base URL in development: `http://localhost:3000` (the frontend calls
  `/api/...` and Vite proxies it)
- Base URL in production: the value of `VITE_API_URL`
- Data format: JSON, `Content-Type: application/json`, except the upload route
  (`multipart/form-data`) and `/uploads/:file` (binary)
- **User id:** every data route needs `X-User-Id: <id>`. The frontend makes one
  random id on the first visit and keeps it in `localStorage`. Models and
  settings belong to that id, so each browser has its own data.

Related documents: `docs/ARCHITECTURE.md`, `docs/TECHNICAL.md`.

## 1. Route map

```mermaid
flowchart LR
    api["/api"] --> health["GET /health"]
    api --> models["/models"]
    api --> settings["/settings"]
    models --> l["GET /<br/>list"]
    models --> p["POST /<br/>upload"]
    models --> d["DELETE /:id"]
    settings --> s["GET /<br/>read one"]
    settings --> sp["POST /<br/>save"]
    root[""] --> files["GET /uploads/:file<br/>static binary"]
```

| Method | Route | Input | Success | User id |
| ------ | ----- | ----- | ------- | ------- |
| GET | `/api/health` | — | `200 { status }` | no |
| GET | `/api/models` | — | `200 { models[] }` | yes |
| POST | `/api/models` | multipart, field `model` | `201 { model }` | yes |
| DELETE | `/api/models/:id` | path id | `200 { message }` | yes |
| GET | `/api/settings` | — | `200 { setting \| null }` | yes |
| POST | `/api/settings` | JSON body | `200 { setting }` | yes |
| GET | `/uploads/:file?u=<id>` | path file, query id | `200` binary | yes, in `?u=` |

The id must match `8` to `64` letters and digits, for example
`3f3c2a1b9d8e4f60a1b2c3d4e5f60718`. Without a valid id the API answers `400`.

```bash
curl -H "X-User-Id: $USER_ID" http://localhost:3000/api/models
```

## 2. Objects

### Model

```json
{
  "id": "66e1c0d4f2a5b3e4c5d60718",
  "name": "Ambulance Chevy",
  "fileName": "1797229627814-ambulancechevy.glb",
  "size": 2177332,
  "url": "/uploads/1797229627814-ambulancechevy.glb",
  "createdAt": "2026-12-14T09:12:03.114Z",
  "updatedAt": "2026-12-14T09:12:03.114Z"
}
```

- `id` replaces `_id`, so the client does not depend on MongoDB internals.
- `url` is built from `fileName`. The client joins it with `API_URL`.
- `size` is in bytes.
- `fileName` is the name on disk: `Date.now()-safe-name.ext`.
- `owner` is stored but never returned. The server reads it from the header.

### Setting

```json
{
  "id": "66e1c1a7f2a5b3e4c5d60720",
  "backgroundColor": "#eef1f6",
  "materialColor": "#ffffff",
  "wireframe": false,
  "autoRotate": true,
  "environment": "none",
  "metalness": 0.1,
  "roughness": 0.45,
  "createdAt": "2026-12-14T09:20:41.882Z",
  "updatedAt": "2026-12-14T09:20:41.882Z"
}
```

One user has **one** settings document. A save replaces the values, so there is
no list to grow and nothing to prune.

### Error shape

Every error is JSON with one field:

```json
{ "message": "Only .glb and .gltf files are allowed." }
```

## 3. GET /api/health

Checks that the process is alive. It does not check MongoDB.

```bash
curl http://localhost:3000/api/health
```

```json
{ "status": "ok" }
```

## 4. GET /api/models

Returns every model of the caller, newest first.

```bash
curl -H "X-User-Id: $USER_ID" http://localhost:3000/api/models
```

```json
{ "models": [ { "id": "…", "name": "…", "url": "/uploads/…" } ] }
```

Rules:

- Only records with `owner === req.userId` are returned. Another user's models
  never appear in the list.
- If MongoDB is not connected, the answer is `{ "models": [] }` with status
  `200`. The app still starts and shows an empty library.
- Records whose file is missing from `Backend/uploads` are **not** returned.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as GET /api/models
    participant D as MongoDB
    participant F as uploads/

    C->>R: GET /api/models
    R->>R: readyState === 1 ?
    alt not connected
        R-->>C: 200 { models: [] }
    else connected
        R->>D: Model.find({ owner: userId }).sort(createdAt desc)
        D-->>R: this user's records
        R->>F: fs.readdir(uploadDir)
        F-->>R: file names on disk
        R->>R: keep only records with a file
        R-->>C: 200 { models: [...] }
    end
```

## 5. POST /api/models

Uploads one file with `multipart/form-data`. The field name must be `model`.

```bash
curl -H "X-User-Id: $USER_ID" -F "model=@chair.glb" http://localhost:3000/api/models
```

Optional text field `name` sets a display name. Without it the original file
name is used. The new record takes the caller's id as `owner`.

Files from two users get different names, because `Date.now()` goes in front
and the id is different for each upload.

```json
{
  "model": {
    "id": "66e1c0d4f2a5b3e4c5d60718",
    "name": "chair.glb",
    "fileName": "1797229612415-chair.glb",
    "size": 9820504,
    "url": "/uploads/1797229612415-chair.glb",
    "createdAt": "…",
    "updatedAt": "…"
  }
}
```

Validation:

| Check | Rule | Result on fail |
| ----- | ---- | -------------- |
| Field present | `req.file` set | `400` "No file received…" |
| Extension | `.glb` or `.gltf`, case-insensitive | `400` "Only .glb and .gltf files are allowed." |
| Size | 50 MB or less | `413` "File is larger than 50 MB." |
| Database | connected | `503` "Database is not connected…" |

On a database failure the saved file is deleted again, so a retry does not
leave orphans.

```mermaid
sequenceDiagram
    participant B as Browser (XHR)
    participant M as Multer
    participant R as route
    participant D as MongoDB

    B->>M: POST /api/models (multipart "model")
    M->>M: check extension and size, write to uploads/
    alt bad type or too large
        M-->>B: 400 / 413 JSON message
    else file saved
        M->>R: req.file
        alt DB not connected
            R->>R: unlink the file
            R-->>B: 503 message
        else DB connected
            R->>D: Model.create(owner, name, fileName, size)
            D-->>R: document
            R-->>B: 201 { model }
        end
    end
```

File name safety: the base name is lower-cased, spaces and symbols become `-`,
the result is cut to 60 characters, and `Date.now()` goes in front. Two users
can upload `chair.glb` and nothing is overwritten.

## 6. DELETE /api/models/:id

Removes the record and the file.

```bash
curl -X DELETE -H "X-User-Id: $USER_ID" \
  http://localhost:3000/api/models/66e1c0d4f2a5b3e4c5d60718
```

```json
{ "message": "Model deleted." }
```

- `404` when the id is unknown, not a valid id, or belongs to another user:
  `{ "message": "Model not found." }`. A user cannot delete another user's
  model.
- A missing file on disk is ignored. The record is still removed.
- The frontend then selects the next model in the list, or none.

## 7. Settings routes

### GET /api/settings

The caller's settings, or `null` when nothing is saved yet.

```json
{ "setting": { "backgroundColor": "#eef1f6", "wireframe": false, "…": "…" } }
```

The frontend calls this on start and applies the values. A save from before the
HDRI presets has no `environment` field, so the client falls back to `"none"`.

### POST /api/settings

Saves the current look for the caller. The user has one document, so this route
updates it when it exists and makes it on the first save (`findOneAndUpdate`
with `upsert`).

```bash
curl -X POST http://localhost:3000/api/settings \
  -H "X-User-Id: $USER_ID" \
  -H "Content-Type: application/json" \
  -d '{"backgroundColor":"#eef1f6","materialColor":"#ffffff","wireframe":true,"autoRotate":false,"metalness":0.2,"roughness":0.4,"environment":"studio"}'
```

```json
{ "setting": { "id": "…", "wireframe": true, "updatedAt": "…" } }
```

Body fields:

| Field | Type | Rule | Default |
| ----- | ---- | ---- | ------- |
| `backgroundColor` | string | `/^#[0-9a-f]{6}$/i`, required | — |
| `materialColor` | string | `/^#[0-9a-f]{6}$/i`, required | — |
| `wireframe` | boolean | `Boolean(value)` | `false` |
| `autoRotate` | boolean | `Boolean(value)` | `true` |
| `environment` | string | one of the 11 presets, else `none` | `"none"` |
| `metalness` | number | `Number(value) \|\| 0` | `0.1` |
| `roughness` | number | `Number(value) \|\| 0` | `0.45` |

Presets: `none`, `studio`, `city`, `dawn`, `sunset`, `warehouse`, `forest`,
`park`, `lobby`, `apartment`, `night`.

Errors:

| Case | Status | Message |
| ---- | ------ | ------- |
| Missing or bad user id | `400` | "Missing or invalid user id. Send it in the X-User-Id header." |
| Bad color | `400` | "Colors must be hex values, for example #eef1f6." |
| Database down | `503` | "Database is not connected. Set MONGODB_URI…" |
| Not valid JSON | `400` | "Request body is not valid JSON." |

Both settings routes pass through `requireDB`, so a down database is a clear
`503` and not a crash.

## 8. GET /uploads/:file?u=<user id>

Serves a stored file to its owner only. The route finds the `Model` record with
that `fileName` and compares `owner` with the id in `?u=`.

The id goes in the query string, because the model loader in the browser cannot
send a request header. `resolveFileUrl()` adds it in the frontend.

```bash
curl -o out.glb "http://localhost:3000/uploads/1797…-chair.glb?u=$USER_ID"
```

| Case | Status |
| ---- | ------ |
| File and owner match | `200` binary |
| Another user's file | `403` "This file belongs to another user." |
| No `u=` value, or a bad one | `400` |
| No record with this file name | `404` |
| No database | `503` |

The file name is passed through `path.basename()`, so `../` tricks cannot read
other files.

## 9. Status codes

```mermaid
flowchart TB
    s2xx["2xx success"] --> ok["200 read or delete"]
    s2xx --> created["201 created: upload"]
    s4xx["4xx client"] --> bad["400 bad field, bad extension, bad JSON, missing user id"]
    s4xx --> nf["404 unknown route, unknown id, unknown file"]
    s4xx --> forbidden["403 file of another user"]
    s4xx --> big["413 file larger than 50 MB"]
    s5xx["5xx server"] --> db["503 database not connected"]
    s5xx --> err["500 unexpected"]
```

## 10. Frontend mapping

Each function in `Frontend/src/api.js` owns one route. Components never call
`fetch` directly.

| Function | Route | Notes |
| -------- | ----- | ----- |
| `getModels()` | `GET /api/models` | on start |
| `uploadModel(file, onProgress)` | `POST /api/models` | `XMLHttpRequest` for the progress bar |
| `deleteModel(id)` | `DELETE /api/models/:id` | |
| `getSettings()` | `GET /api/settings` | on start |
| `saveSettings(settings)` | `POST /api/settings` | panel Save button |
| `resolveFileUrl(url)` | — | joins `url` with `API_URL` and adds `?u=<id>` |

`request()` throws `new Error(data.message)` on a non-2xx answer, so the UI can
show the API text in a toast without extra mapping.

`Frontend/src/user.js` owns the id:

| Function | Job |
| -------- | --- |
| `getUserId()` | read the id from `localStorage`, or make one and save it. The id is a full UUID, for example `e5477939-9cf4-4993-9650-b7db680a525c` |
| `shortUserId()` | first 8 characters, for the header badge |

The header shows `User <8 chars>` and the full id in the tooltip. Two browsers,
or two profiles, get two different ids and two separate libraries.

## 11. Environment variables

| Name | Default | Used by |
| ---- | ------- | ------- |
| `PORT` | `3000` | `server.js` |
| `MONGODB_URI` | — (no DB) | `config/db.js` |
| `MONGODB_DB` | `model-studio` | `config/db.js` |

`config/db.js` calls `mongoose.connect()` once and nothing else. It has no DNS
helpers, so the URI works exactly as written. A `mongodb+srv://` URI needs an
SRV lookup by your resolver. If that lookup fails (`querySrv ECONNREFUSED`, for
example behind some VPN clients), copy the direct `mongodb://host1,host2,host3/…`
string from Atlas instead.
| `CLIENT_ORIGIN` | `http://localhost:5173` | `app.js` CORS, comma-separated |
| `VITE_API_URL` | `""` (use proxy) | `Frontend/src/api.js` |

## 12. Known API limits

- The user id is not a login. Anyone who copies an id can use it. It only keeps
  normal users apart, with no password or account. A full UUID has 122 random
  bits, so a guess is not practical. Use real accounts for strong privacy.
- Clearing the browser storage makes a new id. The old models are then gone from
  that browser. Add real accounts to keep data across devices.
- No rate limit or request size limit on JSON routes.
- One file per upload request.
- The type check reads the file name, not the file content.
- No paging on `GET /api/models`. Fine for hundreds of rows, not millions.
- Delete is permanent: no soft delete, no bin.
