import { ArrowDownToLine, Download, Minus, X } from "lucide-react";
import { FoxMark } from "./FoxMark";
import {
  closeMainWindow,
  hideToTray,
  minimizeWindow,
  startWindowDrag,
} from "@/lib/tauri";
import type { EngineStatus } from "@/lib/types";
import type { UpdaterState } from "@/hooks/useUpdater";
import { cn } from "@/lib/utils";

interface TitleBarProps {
  status: EngineStatus;
  appVersion: string;
  updater: UpdaterState;
  onOpenUpdates: () => void;
}

export function TitleBar({
  status,
  appVersion,
  updater,
  onOpenUpdates,
}: TitleBarProps) {
  const isActive = status !== "idle";
  const hasUpdate = updater.status === "available";

  return (
    <header
      className="flex h-10 shrink-0 items-center justify-between border-b border-[#ededed]/[0.08] bg-[#0f0f10] px-3 select-none"
      data-tauri-drag-region
    >
      {/* Left: Brand & drag handle */}
      <div
        className="flex flex-1 items-center gap-2.5 h-full cursor-default"
        data-tauri-drag-region
        onMouseDown={(e) => {
          if (e.button === 0 && e.detail === 1) {
            void startWindowDrag();
          }
        }}
      >
        <FoxMark
          active={isActive}
          className={cn(
            "h-[18px] w-[18px] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isActive && "scale-105",
          )}
        />
        <span className="text-[14px] font-medium tracking-normal text-[#ededed]">
          ClickerFox
        </span>
        <span className="font-mono text-[11px] text-[#85858b] tabular-nums">
          v{appVersion}
        </span>
      </div>

      {/* Right: Clean window actions */}
      <div className="flex items-center gap-1">
        {hasUpdate && (
          <button
            type="button"
            onClick={onOpenUpdates}
            className="cf-tap cf-panel-swap mr-1 inline-flex h-7 items-center gap-1.5 rounded-md border border-[#f07838]/35 bg-[#f07838]/12 px-2 text-[11.5px] font-medium text-[#f49b6a] hover:bg-[#f07838]/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
            title="Доступно обновление ClickerFox"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="font-mono tabular-nums">v{updater.availableVersion}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void hideToTray()}
          aria-label="Свернуть в системный трей"
          title="Свернуть в трей"
          className="cf-tap inline-flex h-7 w-7 items-center justify-center rounded-md text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
        >
          <ArrowDownToLine className="h-4 w-4" strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={() => void minimizeWindow()}
          aria-label="Свернуть окно"
          title="Свернуть"
          className="cf-tap inline-flex h-7 w-7 items-center justify-center rounded-md text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
        >
          <Minus className="h-4 w-4" strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={() => void closeMainWindow()}
          aria-label="Закрыть окно"
          title="Закрыть"
          className="cf-tap inline-flex h-7 w-7 items-center justify-center rounded-md text-[#85858b] hover:bg-[#c9363b]/20 hover:text-[#e5484d] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
}
