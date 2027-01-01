import { useCallback, useEffect, useRef, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { isTauriRuntime } from "@/lib/tauri";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "installing"
  | "error";

export interface UpdaterState {
  status: UpdateStatus;
  availableVersion: string | null;
  releaseNotes: string | null;
  releaseDate: string | null;
  progressPercent: number;
  downloadedBytes: number;
  totalBytes: number;
  message: string | null;
  lastCheckedAt: string | null;
}

function formatErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  if (lower.includes("404") || lower.includes("not found") || lower.includes("release")) {
    return "Опубликованные релизы на GitHub пока не найдены";
  }
  if (lower.includes("network") || lower.includes("dns") || lower.includes("connect") || lower.includes("fetch")) {
    return "Нет связи с сервером обновлений GitHub";
  }
  if (lower.includes("signature") || lower.includes("pubkey")) {
    return "Подпись релиза не совпадает с ключом приложения";
  }
  return "Не удалось проверить обновления";
}

function nowTimeString(): string {
  return new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function useUpdater(autoCheckEnabled: boolean, isLoaded: boolean) {
  const [updater, setUpdater] = useState<UpdaterState>({
    status: "idle",
    availableVersion: null,
    releaseNotes: null,
    releaseDate: null,
    progressPercent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    message: null,
    lastCheckedAt: null,
  });

  const pendingUpdateRef = useRef<Update | null>(null);
  const autoCheckedRef = useRef(false);

  const checkForUpdates = useCallback(async (silent = false) => {
    if (!isTauriRuntime()) {
      if (!silent) {
        setUpdater((prev) => ({
          ...prev,
          status: "up-to-date",
          message: "Режим предпросмотра — установлена актуальная версия",
          lastCheckedAt: nowTimeString(),
        }));
      }
      return;
    }

    setUpdater((prev) => ({
      ...prev,
      status: "checking",
      message: null,
    }));

    try {
      const update = await check();
      if (update) {
        pendingUpdateRef.current = update;
        setUpdater({
          status: "available",
          availableVersion: update.version,
          releaseNotes: update.body ?? null,
          releaseDate: update.date ?? null,
          progressPercent: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          message: `Доступна версия ${update.version}`,
          lastCheckedAt: nowTimeString(),
        });
      } else {
        pendingUpdateRef.current = null;
        setUpdater((prev) => ({
          ...prev,
          status: "up-to-date",
          availableVersion: null,
          releaseNotes: null,
          releaseDate: null,
          message: "Установлена актуальная версия",
          lastCheckedAt: nowTimeString(),
        }));
      }
    } catch (err) {
      setUpdater((prev) => ({
        ...prev,
        status: silent ? "idle" : "error",
        message: silent ? null : formatErrorMessage(err),
        lastCheckedAt: nowTimeString(),
      }));
    }
  }, []);

  const installUpdate = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update) return;

    let downloaded = 0;
    let total = 0;

    setUpdater((prev) => ({
      ...prev,
      status: "downloading",
      progressPercent: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      message: "Загрузка обновления",
    }));

    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? 0;
          setUpdater((prev) => ({
            ...prev,
            totalBytes: total,
          }));
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          const pct = total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0;
          setUpdater((prev) => ({
            ...prev,
            downloadedBytes: downloaded,
            totalBytes: total,
            progressPercent: pct,
          }));
        } else if (event.event === "Finished") {
          setUpdater((prev) => ({
            ...prev,
            status: "installing",
            progressPercent: 100,
            message: "Установка и перезапуск",
          }));
        }
      });

      await relaunch();
    } catch (err) {
      setUpdater((prev) => ({
        ...prev,
        status: "error",
        message: formatErrorMessage(err),
      }));
    }
  }, []);

  useEffect(() => {
    if (!isLoaded || !autoCheckEnabled || autoCheckedRef.current) return;
    autoCheckedRef.current = true;
    const timer = window.setTimeout(() => {
      void checkForUpdates(true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [autoCheckEnabled, isLoaded, checkForUpdates]);

  return {
    updater,
    checkForUpdates,
    installUpdate,
  };
}
