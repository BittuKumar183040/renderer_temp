import { Component, useCallback, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  Environment,
  GizmoHelper,
  GizmoViewport,
  Grid,
  OrbitControls,
  useProgress,
} from "@react-three/drei";
import { AlertTriangle, Box, Compass, Frame, Loader2, MousePointer2, RotateCw } from "lucide-react";
import CameraRig from "./CameraRig.jsx";
import Model from "./Model.jsx";
import { resolveFileUrl } from "../api.js";
import { formatBytes, getEnvironmentFile } from "../constants.js";

// The scene is built in a 2.8 unit box, so the floor sits just under it.
const FLOOR_Y = -1.4;

// A broken model or a missing HDRI must not crash the viewer.
class Boundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    this.props.onError?.(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Floor that draws only the shadow, so the model looks like it stands on a surface.
function ShadowFloor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]} receiveShadow>
      <circleGeometry args={[9, 64]} />
      <shadowMaterial transparent opacity={0.24} depthWrite={false} />
    </mesh>
  );
}

function LoadingLabel() {
  const { active, progress } = useProgress();

  if (!active) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
      <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200">
        <Loader2 size={13} className="animate-spin" />
        Loading model {Math.round(progress)}%
      </span>
    </div>
  );
}

function ToolButton({ active, label, title, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
        active
          ? "bg-slate-900 text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function EmptyState() {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-slate-500">
      <Box size={28} className="text-slate-400" />
      <p className="text-sm font-medium text-slate-600">No model selected</p>
      <p className="text-xs">Upload a GLB file, or pick one from the library.</p>
    </div>
  );
}

export default function Viewport({ model, settings, onChange }) {
  const [loadError, setLoadError] = useState(null);
  // Size of the loaded model. The camera uses it to frame the model.
  const [radius, setRadius] = useState(null);
  const [showGizmo, setShowGizmo] = useState(true);

  const environmentFile = getEnvironmentFile(settings.environment);

  // A new model clears the old error and the old size.
  useEffect(() => {
    setLoadError(null);
    setRadius(null);
  }, [model?.url]);

  const handleFit = useCallback((value) => {
    setRadius((current) => (current !== null && Math.abs(current - value) < 1e-4 ? current : value));
  }, []);

  return (
    <section className="relative h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
      <div className="absolute inset-0" style={{ backgroundColor: settings.backgroundColor }}>
        <Canvas shadows dpr={[1, 2]} camera={{ position: [3.4, 2.6, 4.4], fov: 45 }} gl={{ antialias: true }}>
          <ambientLight intensity={0.55} />
          <directionalLight
            position={[4, 7, 4]}
            intensity={2.4}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0005}
            shadow-normalBias={0.02}
            shadow-camera-left={-5}
            shadow-camera-right={5}
            shadow-camera-top={5}
            shadow-camera-bottom={-5}
            shadow-camera-near={0.1}
            shadow-camera-far={25}
          />
          <directionalLight position={[-5, 3, -3]} intensity={0.65} />

          {environmentFile && (
            <Boundary>
              <Environment files={`${import.meta.env.BASE_URL}hdri/${environmentFile}`} />
            </Boundary>
          )}

          {model && (
            <Boundary key={model.url} onError={() => setLoadError(model.name)}>
              <Model
                url={resolveFileUrl(model.url)}
                wireframe={settings.wireframe}
                materialColor={settings.materialColor}
                metalness={settings.metalness}
                roughness={settings.roughness}
                onFit={handleFit}
              />
            </Boundary>
          )}

          <CameraRig radius={radius} />
          <ShadowFloor />
          <Grid
            position={[0, FLOOR_Y + 0.002, 0]}
            args={[10, 10]}
            cellSize={0.5}
            cellThickness={0.5}
            cellColor="#d3dbe6"
            sectionSize={2.5}
            sectionThickness={0.9}
            sectionColor="#a9b6c7"
            fadeDistance={16}
            fadeStrength={1}
            infiniteGrid
          />

          <OrbitControls
            makeDefault
            enableDamping
            autoRotate={settings.autoRotate}
            autoRotateSpeed={0.9}
          />

          {showGizmo && (
            <GizmoHelper alignment="bottom-right" margin={[64, 64]}>
              <GizmoViewport
                axisColors={["#e2554f", "#3fa34d", "#3b6fd4"]}
                labelColor="#ffffff"
                hideNegativeAxes={false}
              />
            </GizmoHelper>
          )}
        </Canvas>
      </div>

      {/* Viewer tools, top left of the canvas. */}
      <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-xl border border-white/70 bg-white/90 p-1 shadow-sm backdrop-blur">
        <ToolButton
          active={settings.autoRotate}
          label="Rotate"
          title="Auto rotate the model"
          onClick={() => onChange("autoRotate", !settings.autoRotate)}
        >
          <RotateCw size={14} />
        </ToolButton>
        <ToolButton
          active={settings.wireframe}
          label="Wireframe"
          title="Show the mesh edges"
          onClick={() => onChange("wireframe", !settings.wireframe)}
        >
          <Frame size={14} />
        </ToolButton>
        <ToolButton
          active={showGizmo}
          label="Axes"
          title="Show the axis gizmo"
          onClick={() => setShowGizmo((value) => !value)}
        >
          <Compass size={14} />
        </ToolButton>
      </div>

      {model ? (
        <div className="pointer-events-none absolute right-3 top-3 z-10 hidden max-w-[45%] rounded-xl bg-white/85 px-2.5 py-1.5 shadow-sm ring-1 ring-slate-200 backdrop-blur sm:block">
          <p className="truncate text-xs font-semibold text-slate-800">{model.name}</p>
          <p className="text-[11px] text-slate-500">{formatBytes(model.size)}</p>
        </div>
      ) : (
        <EmptyState />
      )}

      {model && !loadError && (
        <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-1.5 rounded-full bg-white/75 px-2 py-1 text-[11px] text-slate-600 backdrop-blur md:flex">
          <MousePointer2 size={12} />
          Drag to rotate · Scroll to zoom · Right-drag to pan
        </div>
      )}

      {loadError && (
        <div className="absolute inset-x-3 top-14 z-10 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-xs text-red-700 ring-1 ring-red-200 sm:left-3 sm:right-auto sm:top-3 sm:max-w-sm">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <p>
            Could not load <span className="font-medium">{loadError}</span>. A .gltf file needs its
            .bin and texture files next to it. Use a single .glb file instead.
          </p>
        </div>
      )}

      <LoadingLabel />
    </section>
  );
}
