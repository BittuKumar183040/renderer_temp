import { Box } from "lucide-react";
import { formatTime } from "../constants.js";
import { getUserId, shortUserId } from "../user.js";

// No save button here: saving lives in the settings panel, next to the controls.
export default function Header({ savedAt }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5 sm:py-3">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white sm:h-9 sm:w-9">
          <Box size={17} strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-[14px] font-semibold leading-5 text-slate-900 sm:text-[15px]">
            Model Studio
          </h1>
          <p className="hidden truncate text-xs leading-4 text-slate-500 sm:block">
            Viewer for GLB and GLTF models
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <span
          title={`Your user id: ${getUserId()}`}
          className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 md:block"
        >
          User {shortUserId()}
        </span>
        <span className="hidden max-w-[160px] truncate text-xs text-slate-500 sm:block">
          {savedAt ? `Saved ${formatTime(savedAt)}` : "Settings not saved"}
        </span>
      </div>
    </header>
  );
}
