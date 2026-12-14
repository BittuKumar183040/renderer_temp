// Every call to the backend lives here. VITE_API_URL is empty in development,
// so Vite's proxy sends /api and /uploads to http://localhost:3000.
import { getUserId } from "./user.js";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// Each call carries the browser id, so the API answers with this user's data.
async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...options.headers, "X-User-Id": getUserId() },
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

export function getModels() {
  return request("/api/models");
}

export function getSettings() {
  return request("/api/settings");
}

export function saveSettings(settings) {
  return request("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
}

export function deleteModel(id) {
  return request(`/api/models/${id}`, { method: "DELETE" });
}

// Upload with progress, so the user sees a bar while the file is sent.
export function uploadModel(file, onProgress) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("model", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/api/models`);
    xhr.setRequestHeader("X-User-Id", getUserId());

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Not JSON. The status text below is enough.
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new Error(data.message || `Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error("Could not reach the server."));
    xhr.send(formData);
  });
}

// The API returns "/uploads/file.glb". The id goes in the query, because the
// model loader in the browser cannot send a header.
export function resolveFileUrl(url) {
  if (!url) return "";

  const full = url.startsWith("http") ? url : `${API_URL}${url}`;
  const separator = full.includes("?") ? "&" : "?";
  return `${full}${separator}u=${encodeURIComponent(getUserId())}`;
}
