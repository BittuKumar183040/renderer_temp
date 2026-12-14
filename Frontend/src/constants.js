export const DEFAULT_SETTINGS = {
  backgroundColor: "#eef1f6",
  materialColor: "#ffffff",
  wireframe: false,
  autoRotate: true,
  metalness: 0.1,
  roughness: 0.45,
  environment: "none",
};

// HDRI presets. The .hdr files are in public/hdri, so no CDN is needed.
// "preview" is a small WebP picture made by scripts/make-hdri-previews.py,
// so the picker can show the sky before the file is loaded.
export const ENVIRONMENT_PRESETS = [
  { value: "none", label: "None", file: null, preview: null },
  {
    value: "studio",
    label: "Studio",
    file: "studio_small_03_1k.hdr",
    preview: "previews/studio_small_03_1k.webp",
  },
  {
    value: "city",
    label: "City",
    file: "potsdamer_platz_1k.hdr",
    preview: "previews/potsdamer_platz_1k.webp",
  },
  {
    value: "dawn",
    label: "Dawn",
    file: "kiara_1_dawn_1k.hdr",
    preview: "previews/kiara_1_dawn_1k.webp",
  },
  {
    value: "sunset",
    label: "Sunset",
    file: "venice_sunset_1k.hdr",
    preview: "previews/venice_sunset_1k.webp",
  },
  {
    value: "warehouse",
    label: "Warehouse",
    file: "empty_warehouse_01_1k.hdr",
    preview: "previews/empty_warehouse_01_1k.webp",
  },
  {
    value: "forest",
    label: "Forest",
    file: "forest_slope_1k.hdr",
    preview: "previews/forest_slope_1k.webp",
  },
  {
    value: "park",
    label: "Park",
    file: "roitou_park_1k.hdr",
    preview: "previews/park_1k.webp",
  },
  {
    value: "lobby",
    label: "Lobby",
    file: "st_fagans_interior_1k.hdr",
    preview: "previews/st_fagans_interior_1k.webp",
  },
  {
    value: "apartment",
    label: "Apartment",
    file: "lebombo_1k.hdr",
    preview: "previews/lebombo_1k.webp",
  },
  {
    value: "night",
    label: "Night",
    file: "dikhololo_night_1k.hdr",
    preview: "previews/dikhololo_night_1k.webp",
  },
];

export function getEnvironmentFile(value) {
  return ENVIRONMENT_PRESETS.find((preset) => preset.value === value)?.file || null;
}

export const BACKGROUND_SWATCHES = ["#eef1f6", "#ffffff", "#f5ede3", "#dfe9f5", "#1e293b", "#0f172a"];

export function formatBytes(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTime(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
