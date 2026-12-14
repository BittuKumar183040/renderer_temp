import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Header from "./components/Header.jsx";
import ModelLibrary from "./components/ModelLibrary.jsx";
import SettingsPanel from "./components/SettingsPanel.jsx";
import Viewport from "./components/Viewport.jsx";
import { deleteModel, getModels, getSettings, saveSettings, uploadModel } from "./api.js";
import { DEFAULT_SETTINGS } from "./constants.js";

export default function App() {
  const [models, setModels] = useState([]);
  const [activeModel, setActiveModel] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState(null);

  function showNotice(text, type = "success") {
    setNotice({ text, type });
  }

  // Load the library and the saved look once, on start.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const { models: list } = await getModels();
        if (cancelled) return;
        setModels(list);
        setActiveModel(list[0] || null);
      } catch (error) {
        if (!cancelled) showNotice(error.message, "error");
      }

      try {
        const { setting } = await getSettings();
        if (cancelled || !setting) return;
        setSettings({
          ...DEFAULT_SETTINGS,
          backgroundColor: setting.backgroundColor,
          materialColor: setting.materialColor,
          wireframe: setting.wireframe,
          autoRotate: setting.autoRotate,
          metalness: setting.metalness,
          roughness: setting.roughness,
          // Saves from before the HDRI presets have no environment field.
          environment: setting.environment || DEFAULT_SETTINGS.environment,
        });
        setSavedAt(setting.updatedAt);
      } catch {
        // No database or nothing saved yet. The defaults are fine.
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Hide the small message after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function handleUpload(file) {
    const name = file.name.toLowerCase();
    if (!name.endsWith(".glb") && !name.endsWith(".gltf")) {
      showNotice("Please choose a .glb or .gltf file.", "error");
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const { model } = await uploadModel(file, setProgress);
      setModels((current) => [model, ...current]);
      setActiveModel(model);
      showNotice("Model uploaded.");
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  async function handleDelete(model) {
    try {
      await deleteModel(model.id);
      const remaining = models.filter((item) => item.id !== model.id);
      setModels(remaining);
      if (activeModel?.id === model.id) setActiveModel(remaining[0] || null);
      showNotice("Model deleted.");
    } catch (error) {
      showNotice(error.message, "error");
    }
  }

  // The user has one settings record, so a save replaces the last one.
  async function handleSave() {
    setSaving(true);
    try {
      const { setting } = await saveSettings(settings);
      setSavedAt(setting.updatedAt);
      showNotice("Viewer settings saved.");
    } catch (error) {
      showNotice(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setSettings(DEFAULT_SETTINGS);
    showNotice("Controls reset. Save to keep them.");
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-100">
      <Header savedAt={savedAt} />

      {/* Phone: one column, viewer first. Tablet: viewer, then two panels.
          Wide screen: library, viewer and settings side by side. */}
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-2 lg:grid-cols-[280px_minmax(0,1fr)_320px] lg:overflow-hidden lg:p-4">
        <div className="h-[340px] shrink-0 sm:h-[440px] md:col-span-2 md:h-[520px] lg:order-2 lg:col-span-1 lg:h-auto lg:min-h-0">
          <Viewport model={activeModel} settings={settings} onChange={updateSetting} />
        </div>

        <div className="flex flex-col lg:order-1 lg:min-h-0">
          <ModelLibrary
            models={models}
            activeId={activeModel?.id}
            uploading={uploading}
            progress={progress}
            onUpload={handleUpload}
            onSelect={setActiveModel}
            onDelete={handleDelete}
          />
        </div>

        <div className="flex flex-col lg:order-3 lg:min-h-0">
          <SettingsPanel
            settings={settings}
            onChange={updateSetting}
            onSave={handleSave}
            onReset={handleReset}
            saving={saving}
          />
        </div>
      </main>

      {notice && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2">
          <div
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium shadow-lg ring-1 ${
              notice.type === "error"
                ? "bg-red-50 text-red-700 ring-red-200"
                : "bg-white text-slate-700 ring-slate-200"
            }`}
          >
            {notice.type === "error" ? (
              <AlertTriangle size={14} className="shrink-0" />
            ) : (
              <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
            )}
            {notice.text}
          </div>
        </div>
      )}
    </div>
  );
}
