import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  AlertCircle,
  ArrowRight,
  Check,
  FolderOpen,
  Minus,
  Play,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { FoxMark } from "./FoxMark";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { cn } from "@/lib/utils";

interface InstallerInfo {
  version: string;
  defaultDir: string;
  existingDir: string | null;
  existingVersion: string | null;
  payloadSizeBytes: number;
  isUninstallMode: boolean;
  isUpdateMode: boolean;
  shouldRelaunch: boolean;
}

interface ProgressEvent {
  stepIndex: number;
  percent: number;
  label: string;
}

type Stage =
  | "config"
  | "installing"
  | "done"
  | "updating"
  | "updated"
  | "update-error"
  | "uninstall"
  | "uninstalling"
  | "uninstalled";

const INSTALL_STEPS = [
  "Подготовка папки установки",
  "Распаковка ClickerFox.exe",
  "Создание ярлыков",
  "Регистрация в Windows",
];

const UNINSTALL_STEPS = [
  "Остановка ClickerFox",
  "Удаление ярлыков и записей реестра",
  "Удаление файлов программы",
];

const METER_SLOTS = Array.from({ length: 12 }, (_, i) => i);

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function InstallerApp() {
  const previewMode = new URLSearchParams(window.location.search).get("mode");

  const [info, setInfo] = useState<InstallerInfo>({
    version: "1.0.2",
    defaultDir: "C:\\Users\\User\\AppData\\Local\\ClickerFox",
    existingDir: previewMode === "update" ? "C:\\Users\\User\\AppData\\Local\\ClickerFox" : null,
    existingVersion: previewMode === "update" ? "1.0.1" : null,
    payloadSizeBytes: 7_832_576,
    isUninstallMode: previewMode === "uninstall",
    isUpdateMode: previewMode === "update",
    shouldRelaunch: true,
  });

  const [installDir, setInstallDir] = useState(info.defaultDir);
  const [desktopShortcut, setDesktopShortcut] = useState(true);
  const [startMenuShortcut, setStartMenuShortcut] = useState(true);
  const [launchOnStartup, setLaunchOnStartup] = useState(false);

  const [stage, setStage] = useState<Stage>(() => {
    if (previewMode === "update") return "updating";
    if (previewMode === "uninstall") return "uninstall";
    return "config";
  });
  const [progress, setProgress] = useState<ProgressEvent>(() =>
    previewMode === "update"
      ? { stepIndex: 1, percent: 64, label: "Обновление ClickerFox до v1.0.2" }
      : { stepIndex: 0, percent: 0, label: INSTALL_STEPS[0] },
  );
  const [installedExePath, setInstalledExePath] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const autoUpdateStartedRef = useRef(false);

  const triggerAutoUpdate = async (shouldRelaunch: boolean) => {
    setErrorMsg(null);
    setStage("updating");
    setProgress({ stepIndex: 0, percent: 8, label: "Закрытие предыдущей версии" });

    if (!isTauri()) return;

    try {
      const exePath = await invoke<string>("installer_run_auto_update");
      setInstalledExePath(exePath);
      setProgress({ stepIndex: 4, percent: 100, label: "Готово — запуск ClickerFox" });
      setStage("updated");
      window.setTimeout(() => {
        if (shouldRelaunch) {
          void invoke("installer_launch_and_exit", { exePath });
        } else {
          void invoke("installer_exit");
        }
      }, 550);
    } catch (err) {
      setErrorMsg(typeof err === "string" ? err : "Не удалось обновить ClickerFox");
      setStage("update-error");
    }
  };

  useEffect(() => {
    let mounted = true;
    let unlisten: (() => void) | null = null;

    async function init() {
      let launchUpdate = false;
      let relaunchFlag = true;

      if (isTauri()) {
        try {
          const data = await invoke<InstallerInfo>("installer_get_info");
          if (!mounted) return;
          setInfo(data);
          setInstallDir(data.defaultDir);
          relaunchFlag = data.shouldRelaunch;

          if (data.isUpdateMode) {
            setStage("updating");
            launchUpdate = true;
          } else if (data.isUninstallMode) {
            setStage("uninstall");
          }
        } catch {
          // fallback defaults
        }

        unlisten = await listen<ProgressEvent>("installer://progress", (ev) => {
          if (mounted) setProgress(ev.payload);
        });
      }

      const splashDelay = launchUpdate ? 120 : 320;
      window.setTimeout(() => {
        const splash = document.getElementById("cf-inst-splash");
        if (splash) {
          splash.classList.add("is-leaving");
          window.setTimeout(() => splash.remove(), 240);
        }
        if (mounted) {
          setReady(true);
          if (launchUpdate && !autoUpdateStartedRef.current) {
            autoUpdateStartedRef.current = true;
            void triggerAutoUpdate(relaunchFlag);
          }
        }
      }, splashDelay);
    }

    void init();

    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  const handleDrag = () => {
    if (isTauri()) void getCurrentWindow().startDragging();
  };

  const handleMinimize = () => {
    if (isTauri()) void getCurrentWindow().minimize();
  };

  const handleClose = () => {
    if (stage === "installing" || stage === "uninstalling" || stage === "updating") return;
    if (isTauri()) void invoke("installer_exit");
  };

  const handleBrowse = async () => {
    if (!isTauri()) return;
    const picked = await invoke<string | null>("installer_browse_folder", {
      current: installDir,
    });
    if (picked) {
      const normalized = picked.replace(/[\\/]+$/, "");
      const finalPath = normalized.toLowerCase().endsWith("\\clickerfox")
        ? normalized
        : `${normalized}\\ClickerFox`;
      setInstallDir(finalPath);
      setErrorMsg(null);
    }
  };

  const handleStartInstall = async () => {
    setErrorMsg(null);
    if (!installDir.trim()) {
      setErrorMsg("Выберите папку установки");
      return;
    }

    setStage("installing");
    setProgress({ stepIndex: 0, percent: 6, label: INSTALL_STEPS[0] });

    if (!isTauri()) {
      let p = 10;
      const t = window.setInterval(() => {
        p = Math.min(100, p + 18);
        const stepIdx = p < 25 ? 0 : p < 78 ? 1 : p < 92 ? 2 : p < 100 ? 3 : 4;
        setProgress({
          stepIndex: stepIdx,
          percent: p,
          label: INSTALL_STEPS[Math.min(stepIdx, 3)],
        });
        if (p >= 100) {
          window.clearInterval(t);
          setInstalledExePath(`${installDir}\\ClickerFox.exe`);
          window.setTimeout(() => setStage("done"), 260);
        }
      }, 240);
      return;
    }

    try {
      const exePath = await invoke<string>("installer_start", {
        options: {
          installDir,
          createDesktopShortcut: desktopShortcut,
          createStartMenuShortcut: startMenuShortcut,
          launchOnStartup,
        },
      });
      setInstalledExePath(exePath);
      window.setTimeout(() => setStage("done"), 320);
    } catch (err) {
      setErrorMsg(typeof err === "string" ? err : "Не удалось выполнить установку");
      setStage("config");
    }
  };

  const handleStartUninstall = async () => {
    setErrorMsg(null);
    setStage("uninstalling");
    setProgress({ stepIndex: 0, percent: 15, label: UNINSTALL_STEPS[0] });

    if (!isTauri()) {
      window.setTimeout(() => setStage("uninstalled"), 600);
      return;
    }

    try {
      await invoke("installer_uninstall");
      window.setTimeout(() => setStage("uninstalled"), 300);
    } catch (err) {
      setErrorMsg(typeof err === "string" ? err : "Не удалось удалить ClickerFox");
      setStage("uninstall");
    }
  };

  const handleLaunchApp = async () => {
    if (!isTauri()) return;
    try {
      await invoke("installer_launch_and_exit", { exePath: installedExePath });
    } catch (err) {
      setErrorMsg(typeof err === "string" ? err : "Не удалось запустить приложение");
    }
  };

  const isBusy =
    stage === "installing" || stage === "uninstalling" || stage === "updating";
  const filledNotches = Math.round((progress.percent / 100) * METER_SLOTS.length);

  // =========================================================================
  // DEDICATED COMPACT UPDATER («ОБНОВЛЯТОР») VIEW — 380 × 224
  // =========================================================================
  if (stage === "updating" || stage === "updated" || stage === "update-error") {
    return (
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#141415] text-[#ededed]">
        <header
          className="flex h-9 shrink-0 items-center justify-between border-b border-[#ededed]/[0.08] bg-[#0f0f10] px-3 select-none"
          data-tauri-drag-region
        >
          <div
            className="flex flex-1 items-center gap-2 h-full cursor-default"
            data-tauri-drag-region
            onMouseDown={(e) => {
              if (e.button === 0 && e.detail === 1) handleDrag();
            }}
          >
            <FoxMark active={stage === "updating"} className="h-4 w-4" />
            <span className="text-[13px] font-medium text-[#ededed]">
              Обновление ClickerFox
            </span>
          </div>

          {stage === "update-error" && (
            <button
              type="button"
              onClick={handleClose}
              aria-label="Закрыть"
              className="cf-tap inline-flex h-6 w-6 items-center justify-center rounded-md text-[#85858b] hover:bg-[#c9363b]/20 hover:text-[#e5484d] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </header>

        <main className="flex flex-1 flex-col justify-between p-4">
          {stage === "updating" && (
            <div className="cf-panel-swap flex flex-1 flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[12px] text-[#a1a1a6] tabular-nums">
                    {info.existingVersion ? (
                      <>
                        <span>v{info.existingVersion}</span>
                        <span className="text-[#85858b]">→</span>
                        <span className="text-[#f49b6a]">v{info.version}</span>
                      </>
                    ) : (
                      <span className="text-[#f49b6a]">Версия v{info.version}</span>
                    )}
                  </div>
                  <p className="text-[13.5px] font-medium text-[#ededed] truncate">
                    {progress.label}
                  </p>
                </div>

                <span className="font-mono text-[22px] font-medium leading-none text-[#f49b6a] tabular-nums">
                  {progress.percent}%
                </span>
              </div>

              <div className="cf-card rounded-xl p-3 flex flex-col gap-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0f0f10]">
                  <div
                    className="h-full bg-[#f07838] transition-[width] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <div className="grid grid-cols-12 gap-1">
                  {METER_SLOTS.map((slot) => (
                    <span
                      key={slot}
                      className={cn(
                        "h-1.5 rounded-[2px] transition-colors duration-200",
                        slot < filledNotches ? "bg-[#f07838]" : "bg-[#232325]",
                      )}
                    />
                  ))}
                </div>
              </div>

              <span className="text-[11.5px] text-[#85858b]">
                После завершения ClickerFox откроется автоматически
              </span>
            </div>
          )}

          {stage === "updated" && (
            <div className="cf-panel-swap flex flex-1 flex-col items-center justify-center gap-2.5 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]">
                <Check className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[15px] font-medium text-[#ededed]">
                  Обновлено до v{info.version}
                </span>
                <span className="text-[12px] text-[#85858b]">
                  Запуск приложения…
                </span>
              </div>
            </div>
          )}

          {stage === "update-error" && (
            <div className="cf-panel-swap flex flex-1 flex-col justify-between gap-3">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 px-3 py-2.5 text-[12.5px] text-[#f28b8e]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{errorMsg ?? "Не удалось установить обновление"}</span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={handleClose}>
                  <span>Закрыть</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void triggerAutoUpdate(info.shouldRelaunch)}
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Повторить</span>
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // =========================================================================
  // FULL INSTALLER & UNINSTALLER VIEWS
  // =========================================================================
  const stepProgressIndex =
    stage === "config" || stage === "uninstall"
      ? 0
      : stage === "installing" || stage === "uninstalling"
        ? 1
        : 2;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#141415] text-[#ededed]">
      <header
        className="flex h-10 shrink-0 items-center justify-between border-b border-[#ededed]/[0.08] bg-[#0f0f10] px-3 select-none"
        data-tauri-drag-region
      >
        <div
          className="flex flex-1 items-center gap-2 h-full cursor-default"
          data-tauri-drag-region
          onMouseDown={(e) => {
            if (e.button === 0 && e.detail === 1) handleDrag();
          }}
        >
          <FoxMark active={isBusy} className="h-[18px] w-[18px]" />
          <span className="text-[13.5px] font-medium text-[#ededed]">
            {info.isUninstallMode ? "Удаление ClickerFox" : "Установка ClickerFox"}
          </span>
          <span className="font-mono text-[11px] text-[#85858b] tabular-nums">
            v{info.version}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleMinimize}
            aria-label="Свернуть"
            className="cf-tap inline-flex h-7 w-7 items-center justify-center rounded-md text-[#85858b] hover:bg-[#232325] hover:text-[#ededed] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
          >
            <Minus className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleClose}
            aria-label="Закрыть"
            className="cf-tap inline-flex h-7 w-7 items-center justify-center rounded-md text-[#85858b] hover:bg-[#c9363b]/20 hover:text-[#e5484d] cursor-pointer disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f07838]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-1.5 px-5 pt-4 pb-1 shrink-0" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-[3px] rounded-full bg-[#232325] overflow-hidden"
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                idx < stepProgressIndex
                  ? "w-full bg-[#4cc38a]"
                  : idx === stepProgressIndex
                    ? "w-full bg-[#f07838]"
                    : "w-0 bg-[#f07838]",
              )}
            />
          </div>
        ))}
      </div>

      <main className="flex flex-1 flex-col justify-between px-5 pt-3 pb-5 overflow-hidden">
        {stage === "config" && (
          <div
            key="stage-config"
            className="cf-stagger flex flex-1 flex-col justify-between gap-4"
            data-ready={ready}
          >
            <div className="flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h1 className="text-[20px] font-medium leading-tight tracking-[-0.015em] text-[#ededed]">
                    Установить ClickerFox
                  </h1>
                  <p className="text-[13px] text-[#a1a1a6]">
                    Автокликер мыши и клавиатуры на Rust · {formatMb(info.payloadSizeBytes)} на диске
                  </p>
                </div>

                {info.existingDir && (
                  <span className="shrink-0 rounded-md border border-[#f07838]/35 bg-[#261d18] px-2 py-0.5 text-[11.5px] font-medium text-[#f49b6a]">
                    Обновление
                  </span>
                )}
              </div>

              <section className="cf-card rounded-xl p-4 flex flex-col gap-2.5">
                <label
                  htmlFor="install-path"
                  className="text-[13px] font-medium text-[#ededed]"
                >
                  Папка установки
                </label>

                <div className="flex items-center gap-2">
                  <input
                    id="install-path"
                    type="text"
                    value={installDir}
                    onChange={(e) => {
                      setInstallDir(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="h-9 flex-1 min-w-0 rounded-lg border border-[#ededed]/[0.1] bg-[#0f0f10] px-3 font-mono text-[12px] text-[#ededed] focus:border-[#f07838]/60 focus:outline-none transition-colors duration-150"
                  />
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => void handleBrowse()}
                    className="shrink-0 px-3"
                  >
                    <FolderOpen className="h-4 w-4 text-[#a1a1a6]" strokeWidth={1.5} />
                    <span>Обзор</span>
                  </Button>
                </div>
              </section>

              <section className="cf-card rounded-xl p-4 flex flex-col divide-y divide-[#ededed]/[0.07]">
                <label className="flex items-center justify-between gap-3 pb-3 cursor-pointer">
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-[#ededed]">
                      Ярлык на Рабочем столе
                    </span>
                    <span className="text-[12px] text-[#85858b]">
                      Быстрый запуск прямо с рабочего стола
                    </span>
                  </div>
                  <Switch
                    checked={desktopShortcut}
                    onCheckedChange={setDesktopShortcut}
                  />
                </label>

                <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-[#ededed]">
                      Ярлык в меню «Пуск»
                    </span>
                    <span className="text-[12px] text-[#85858b]">
                      Отображение в поиске и списке программ Windows
                    </span>
                  </div>
                  <Switch
                    checked={startMenuShortcut}
                    onCheckedChange={setStartMenuShortcut}
                  />
                </label>

                <label className="flex items-center justify-between gap-3 pt-3 cursor-pointer">
                  <div className="flex flex-col">
                    <span className="text-[13px] font-medium text-[#ededed]">
                      Запускать вместе с Windows
                    </span>
                    <span className="text-[12px] text-[#85858b]">
                      Автоматический старт при входе в систему
                    </span>
                  </div>
                  <Switch
                    checked={launchOnStartup}
                    onCheckedChange={setLaunchOnStartup}
                  />
                </label>
              </section>

              {errorMsg && (
                <div
                  role="alert"
                  className="cf-panel-swap flex items-center gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 px-3 py-2 text-[12px] text-[#f28b8e]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[12px] text-[#85858b]">
                Установка для текущего пользователя
              </span>
              <Button
                variant="primary"
                size="lg"
                onClick={() => void handleStartInstall()}
                className="min-w-[164px]"
              >
                <span>Установить</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        )}

        {stage === "installing" && (
          <div
            key="stage-installing"
            className="cf-panel-swap flex flex-1 flex-col justify-between gap-4 py-2"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <div className="flex flex-col gap-1">
                  <h1 className="text-[20px] font-medium text-[#ededed]">
                    Идёт установка
                  </h1>
                  <p className="text-[13px] text-[#a1a1a6]">{progress.label}</p>
                </div>
                <span className="font-mono text-[26px] font-medium text-[#f49b6a] tabular-nums">
                  {progress.percent}%
                </span>
              </div>

              <div className="cf-card rounded-xl p-3.5 flex flex-col gap-2.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0f0f10]">
                  <div
                    className="h-full bg-[#f07838] transition-[width] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <div className="grid grid-cols-12 gap-1.5">
                  {METER_SLOTS.map((slot) => (
                    <span
                      key={slot}
                      className={cn(
                        "h-1.5 rounded-[2px] transition-colors duration-200",
                        slot < filledNotches ? "bg-[#f07838]" : "bg-[#232325]",
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="cf-card rounded-xl p-4 flex flex-col gap-3">
                {INSTALL_STEPS.map((label, idx) => {
                  const done = progress.stepIndex > idx;
                  const current = progress.stepIndex === idx;
                  return (
                    <div key={label} className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
                          done
                            ? "border-[#4cc38a]/50 bg-[#4cc38a]/15 text-[#4cc38a]"
                            : current
                              ? "border-[#f07838]/60 bg-[#261d18] text-[#f49b6a]"
                              : "border-[#ededed]/[0.1] bg-[#0f0f10] text-transparent",
                        )}
                      >
                        {done ? (
                          <Check className="h-3 w-3" strokeWidth={2} />
                        ) : current ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#f07838]" />
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "text-[13px] transition-colors duration-200",
                          done
                            ? "text-[#a1a1a6]"
                            : current
                              ? "text-[#ededed] font-medium"
                              : "text-[#636369]",
                        )}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <span className="font-mono text-[11.5px] text-[#85858b] truncate">
              {installDir}
            </span>
          </div>
        )}

        {stage === "done" && (
          <div
            key="stage-done"
            className="cf-panel-swap flex flex-1 flex-col justify-between gap-4 py-2"
          >
            <div className="flex flex-1 flex-col items-center justify-center text-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]">
                <Check className="h-7 w-7" strokeWidth={1.75} />
              </div>

              <div className="flex flex-col gap-1.5">
                <h1 className="text-[22px] font-medium tracking-[-0.015em] text-[#ededed]">
                  ClickerFox установлен
                </h1>
                <p className="text-[13.5px] text-[#a1a1a6]">
                  Готов к работе — ярлыки и автообновления настроены
                </p>
              </div>

              <div className="w-full rounded-xl border border-[#ededed]/[0.08] bg-[#19191b] px-4 py-3 text-left flex flex-col gap-1">
                <span className="text-[11.5px] text-[#85858b]">Путь установки</span>
                <span className="font-mono text-[12px] text-[#ededed] truncate">
                  {installDir}
                </span>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="w-full flex items-center gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 px-3 py-2 text-[12px] text-[#f28b8e]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <Button variant="secondary" size="lg" onClick={handleClose}>
                <span>Закрыть</span>
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={() => void handleLaunchApp()}
                className="flex-1"
              >
                <Play className="h-4 w-4 fill-current" strokeWidth={1.5} />
                <span>Запустить ClickerFox</span>
              </Button>
            </div>
          </div>
        )}

        {stage === "uninstall" && (
          <div
            key="stage-uninstall"
            className="cf-stagger flex flex-1 flex-col justify-between gap-4 py-2"
            data-ready={ready}
          >
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h1 className="text-[20px] font-medium text-[#ededed]">
                  Удалить ClickerFox
                </h1>
                <p className="text-[13px] text-[#a1a1a6]">
                  Программа, ярлыки и запись в автозагрузке будут полностью удалены с компьютера.
                </p>
              </div>

              <div className="cf-card rounded-xl p-4 flex flex-col gap-1.5">
                <span className="text-[12px] text-[#85858b]">Папка программы</span>
                <span className="font-mono text-[12.5px] text-[#ededed] truncate">
                  {installDir}
                </span>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-[#e5484d]/30 bg-[#e5484d]/10 px-3 py-2 text-[12px] text-[#f28b8e]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <Button variant="secondary" size="lg" onClick={handleClose}>
                <span>Отмена</span>
              </Button>
              <Button
                variant="danger"
                size="lg"
                onClick={() => void handleStartUninstall()}
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                <span>Удалить</span>
              </Button>
            </div>
          </div>
        )}

        {stage === "uninstalling" && (
          <div
            key="stage-uninstalling"
            className="cf-panel-swap flex flex-1 flex-col justify-center gap-4"
          >
            <div className="flex items-baseline justify-between">
              <h1 className="text-[18px] font-medium text-[#ededed]">
                {progress.label}
              </h1>
              <span className="font-mono text-[20px] font-medium text-[#f49b6a] tabular-nums">
                {progress.percent}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#232325]">
              <div
                className="h-full bg-[#f07838] transition-[width] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {stage === "uninstalled" && (
          <div
            key="stage-uninstalled"
            className="cf-panel-swap flex flex-1 flex-col justify-between gap-4 py-2"
          >
            <div className="flex flex-1 flex-col items-center justify-center text-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#4cc38a]/35 bg-[#4cc38a]/12 text-[#4cc38a]">
                <Check className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <h1 className="text-[20px] font-medium text-[#ededed]">
                ClickerFox удалён
              </h1>
              <p className="text-[13px] text-[#a1a1a6]">
                Все файлы и ярлыки успешно очищены
              </p>
            </div>

            <Button variant="primary" size="lg" onClick={handleClose} className="w-full">
              <span>Готово</span>
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
