// One static id per browser. It is made on the first visit and kept in
// localStorage, so the same browser always maps to the same models.
const STORAGE_KEY = "model-studio-user-id";

// A full UUID is 36 characters ("8-4-4-4-12"), so keep the dashes.
const ID_PATTERN = /^[a-z0-9-]{8,64}$/i;

function makeId() {
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return id.toLowerCase();
}

export function getUserId() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    // Older visits saved 32 hex characters without dashes. Keep that id,
    // so the models made with it still show.
    if (saved && ID_PATTERN.test(saved)) return saved;

    const id = makeId();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // Private mode or storage blocked. The user gets a fixed shared id.
    return "storageunavailable0";
  }
}

// Short form for the UI.
export function shortUserId(id = getUserId()) {
  return id.slice(0, 8);
}
