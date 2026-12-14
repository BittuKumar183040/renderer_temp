import { useRef, useState } from "react";
import { Box, Loader2, Trash2, UploadCloud } from "lucide-react";
import { formatBytes } from "../constants.js";

export default function ModelLibrary({ models, activeId, uploading, progress, onUpload, onSelect, onDelete }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(fileList) {
    const file = fileList?.[0];
    if (file) onUpload(file);
  }

  return (
    <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:h-full lg:min-h-0">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">Model library</h2>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {models.length}
        </span>
      </div>

      <div className="p-3">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFiles(event.dataTransfer.files);
          }}
          className={`rounded-xl border border-dashed px-3 py-5 text-center transition ${
            dragging ? "border-indigo-400 bg-indigo-50" : "border-slate-300 bg-slate-50"
          }`}
        >
          <UploadCloud size={22} className="mx-auto text-slate-400" />
          <p className="mt-2 text-xs text-slate-600">Drop a model here, or</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:opacity-60"
          >
            Choose a file
          </button>
          <p className="mt-2 text-[11px] text-slate-400">GLB or GLTF, up to 50 MB</p>

          <input
            ref={inputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(event) => {
              handleFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </div>

        {uploading && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 size={12} className="animate-spin" />
                Uploading
              </span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="thin-scroll max-h-[32vh] overflow-y-auto px-3 pb-3 lg:max-h-none lg:min-h-0 lg:flex-1">
        {models.length === 0 ? (
          <p className="px-1 py-6 text-center text-xs leading-5 text-slate-400">
            No models yet.
            <br />
            Upload a GLB file to start.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {models.map((model) => {
              const active = model.id === activeId;
              return (
                <li key={model.id}>
                  <div
                    className={`group flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition ${
                      active
                        ? "border-indigo-200 bg-indigo-50"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(model)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active ? "bg-white text-indigo-600" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <Box size={16} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-slate-800">
                          {model.name}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {formatBytes(model.size)}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(model)}
                      title="Delete model"
                      className="rounded-md p-1.5 text-slate-400 opacity-0 transition hover:bg-white hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

    </aside>
  );
}
