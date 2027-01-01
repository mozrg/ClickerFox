import {
  AlertCircle,
  AppWindow,
  ArrowDownToLine,
  CheckCircle2,
  Download,
  Loader2,
  PanelBottomOpen,
  RefreshCw,
} from "lucide-react";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { hideToTray, openTrayWindow } from "@/lib/tauri";
import type { ClickerConfig } from "@/lib/types";
import type { UpdaterState } from "@/hooks/useUpdater";

interface SystemTabPanelProps {
  appVersion: string;
  config: ClickerConfig;
  updater: UpdaterState;
  onPatch: (patch: Partial<ClickerConfig>) => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 МБ";
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function SystemTabPanel({
  appVersion,
  config,
  updater,
  onPatch,
  onCheckUpdates,
  onInstallUpdate,
}: SystemTabPanelProps) {
  const isBusy =
    updater.status === "checking" ||
    updater.status === "downloading" ||
    updater.status === "installing";

  return (
    <div className="cf-panel-swap flex flex-col gap-3">
      {/* Window, Autostart & Tray section */}
      <section
        aria-labelledby="tray-settings-heading"
        className="cf-card flex flex-col gap-2.5 rounded-xl p-3.5"
      >
        <div className="flex items-center gap-2">
          <AppWindow className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
          <h2
            id="tray-settings-heading"
            className="text-[13.5px] font-medium text-[#ededed]"
          >
            Окно и система
          </h2>
        </div>

        <div className="flex flex-col divide-y divide-[#ededed]/[0.07]">
          <label className="flex items-center justify-between gap-3 pb-2 cursor-pointer">
            <div className="flex flex-col">
              <span className="text-[13px] font-medium text-[#ededed] leading-snug">
                Запускать вместе с Windows
              </span>
              <span className="text-[11.5px] text-[#85858b] leading-snug">
                Автозагрузка при входе в систему
              </span>
            </div>
            <Switch
              checked={config.launchOnStartup}
              onCheckedChange={(checked) => onPatch({ launchOnStartup: checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
            <div className="flex flex-col">
              <span className="text-[13px] font-medium text-[#ededed] leading-snug">
                Сворачивать в трей при закрытии
              </span>
              <span className="text-[11.5px] text-[#85858b] leading-snug">
                Кликер продолжает работу в фоне
              </span>
            </div>
            <Switch
              checked={config.minimizeToTray}
              onCheckedChange={(checked) => onPatch({ minimizeToTray: checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
            <div className="flex flex-col">
              <span className="text-[13px] font-medium text-[#ededed] leading-snug">
                Поверх всех окон
              </span>
              <span className="text-[11.5px] text-[#85858b] leading-snug">
                Закрепить окно над играми и программами
              </span>
            </div>
            <Switch
              checked={config.alwaysOnTop}
              onCheckedChange={(checked) => onPatch({ alwaysOnTop: checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
            <div className="flex flex-col">
              <span className="text-[13px] font-medium text-[#ededed] leading-snug">
                Автопроверка обновлений
              </span>
              <span className="text-[11.5px] text-[#85858b] leading-snug">
                Проверять новые релизы при запуске
              </span>
            </div>
            <Switch
              checked={config.autoCheckUpdates}
              onCheckedChange={(checked) => onPatch({ autoCheckUpdates: checked })}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[#ededed]/[0.08] pt-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void hideToTray()}
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            <span>В трей</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void openTrayWindow()}
          >
            <PanelBottomOpen className="h-3.5 w-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            <span>Окно трея</span>
          </Button>
        </div>
      </section>

      {/* Auto-Updater section */}
      <section
        aria-labelledby="updates-heading"
        className="cf-card flex flex-col gap-2.5 rounded-xl p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="updates-heading" className="text-[13.5px] font-medium text-[#ededed]">
            Автообновления
          </h2>
          <span className="font-mono text-[11.5px] text-[#85858b] tabular-nums">
            v{appVersion} · mozrg/ClickerFox
          </span>
        </div>

        {updater.message && (
          <div
            role="status"
            aria-live="polite"
            className="cf-panel-swap flex items-start gap-2 rounded-lg bg-[#0f0f10] border border-[#ededed]/[0.07] px-3 py-2 text-[12px]"
          >
            {updater.status === "up-to-date" && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4cc38a] mt-0.5" strokeWidth={1.5} />
            )}
            {updater.status === "available" && (
              <Download className="h-4 w-4 shrink-0 text-[#f07838] mt-0.5" strokeWidth={1.5} />
            )}
            {updater.status === "error" && (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#e5484d] mt-0.5" strokeWidth={1.5} />
            )}
            {(updater.status === "downloading" || updater.status === "installing") && (
              <Loader2 className="h-4 w-4 shrink-0 text-[#f07838] mt-0.5 animate-spin" strokeWidth={1.5} />
            )}
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[#ededed]">{updater.message}</span>
              {updater.releaseNotes && updater.status === "available" && (
                <p className="text-[#85858b] text-[11.5px] leading-snug line-clamp-2">
                  {updater.releaseNotes}
                </p>
              )}
            </div>
          </div>
        )}

        {(updater.status === "downloading" || updater.status === "installing") && (
          <div className="flex flex-col gap-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0f0f10]">
              <div
                className="h-full bg-[#f07838] transition-[width] duration-180 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${updater.progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-[#85858b] tabular-nums">
              <span>{updater.progressPercent}%</span>
              {updater.totalBytes > 0 && (
                <span>
                  {formatBytes(updater.downloadedBytes)} / {formatBytes(updater.totalBytes)}
                </span>
              )}
            </div>
          </div>
        )}

        {updater.status === "available" ? (
          <Button
            variant="accent"
            size="sm"
            onClick={onInstallUpdate}
            className="w-full"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>Установить v{updater.availableVersion}</span>
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={onCheckUpdates}
            className="w-full"
          >
            {updater.status === "checking" ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>
              {updater.status === "checking"
                ? "Проверка релизов…"
                : "Проверить обновления"}
            </span>
          </Button>
        )}
      </section>
    </div>
  );
}
