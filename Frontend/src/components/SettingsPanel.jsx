import { Check, RotateCcw, Save, SlidersHorizontal, Sun } from "lucide-react";
import { BACKGROUND_SWATCHES, ENVIRONMENT_PRESETS } from "../constants.js";

function ColorField({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] uppercase text-slate-400">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-label={label}
          className="h-7 w-8 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
        />
      </div>
    </div>
  );
}

function SliderField({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs font-medium text-slate-600">
        {label}
        <span className="font-mono text-[11px] font-normal text-slate-400">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1.5 h-1.5 w-full cursor-pointer accent-indigo-600"
      />
    </label>
  );
}

// One card per HDRI. The small picture shows what the sky looks like,
// so the user can compare without loading each file.
function EnvironmentCard({ preset, active, onSelect }) {
  const image = preset.preview ? `${import.meta.env.BASE_URL}hdri/${preset.preview}` : null;

  return (
    <button
      type="button"
      onClick={onSelect}
      title={preset.label}
      aria-pressed={active}
      className={`group overflow-hidden rounded-lg border text-left transition ${
        active
          ? "border-indigo-500 ring-2 ring-indigo-200"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <span className="relative block h-12 w-full overflow-hidden bg-slate-100">
        {image ? (
          <img
            src={image}
            alt={`${preset.label} preview`}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-300 text-slate-400">
            <Sun size={16} />
          </span>
        )}
        {active && (
          <span className="absolute right-1 top-1 rounded-full bg-white/95 p-0.5 text-indigo-600 shadow-sm">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="block truncate px-1.5 py-1 text-[11px] font-medium text-slate-600">
        {preset.label}
      </span>
    </button>
  );
}

function Section({ title, children }) {
  return (
    <div className="border-b border-slate-100 px-3 py-3 last:border-none sm:px-4">
      <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

export default function SettingsPanel({ settings, onChange, onSave, onReset, saving }) {
  return (
    <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:h-full lg:min-h-0">
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5 sm:px-4 sm:py-3">
        <SlidersHorizontal size={15} className="text-slate-500" />
        <h2 className="truncate text-sm font-semibold text-slate-900">Appearance</h2>
      </div>

      {/* Phone: the panel grows with the page. Wide screen: it scrolls by itself. */}
      <div className="thin-scroll lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <Section title="Background">
          <div className="flex flex-wrap gap-1.5">
            {BACKGROUND_SWATCHES.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => onChange("backgroundColor", color)}
                title={color}
                className={`h-6 w-6 rounded-full border transition ${
                  settings.backgroundColor === color
                    ? "border-indigo-500 ring-2 ring-indigo-100"
                    : "border-slate-200 hover:scale-105"
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <ColorField
            label="Custom color"
            value={settings.backgroundColor}
            onChange={(value) => onChange("backgroundColor", value)}
          />
        </Section>

        <Section title="Material">
          <ColorField
            label="Color"
            value={settings.materialColor}
            onChange={(value) => onChange("materialColor", value)}
          />
          <SliderField
            label="Metalness"
            value={settings.metalness}
            onChange={(value) => onChange("metalness", value)}
          />
          <SliderField
            label="Roughness"
            value={settings.roughness}
            onChange={(value) => onChange("roughness", value)}
          />
        </Section>

        <Section title="HDRI environment">
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-3">
            {ENVIRONMENT_PRESETS.map((preset) => (
              <EnvironmentCard
                key={preset.value}
                preset={preset}
                active={settings.environment === preset.value}
                onSelect={() => onChange("environment", preset.value)}
              />
            ))}
          </div>
          <p className="text-[11px] leading-4 text-slate-400">
            Adds image light and reflections. “None” keeps the plain lights only.
          </p>
        </Section>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3 sm:grid-cols-[1fr_auto]">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
        >
          <Save size={14} />
          {saving ? "Saving…" : "Save settings"}
        </button>
        <button
          type="button"
          onClick={onReset}
          className="col-span-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 sm:col-span-1 sm:w-auto"
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
    </aside>
  );
}
