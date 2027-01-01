(function () {
  // --- 1. Live Interactive Hero Preview ---
  const state = {
    running: false,
    count: 0,
    mode: "mouse",
    mouseBtn: "ЛКМ",
    kbKey: "Space",
    value: 100,
    unit: "ms",
    timer: null,
  };

  const UNIT_MS = { ms: 1, s: 1000, m: 60000, h: 3600000 };
  const UNIT_LABEL = { ms: "мс", s: "сек", m: "мин", h: "ч" };

  const elDot = document.getElementById("demo-dot");
  const elStatus = document.getElementById("demo-status");
  const elTarget = document.getElementById("demo-target");
  const elRate = document.getElementById("demo-rate");
  const elCount = document.getElementById("demo-count");
  const elToggle = document.getElementById("demo-toggle");
  const elToggleLabel = document.getElementById("demo-toggle-label");
  const elHotkeyCap = document.getElementById("demo-hotkey-cap");
  const elTick = document.getElementById("demo-tick");
  const elVal = document.getElementById("demo-val");
  const elMouseRow = document.getElementById("demo-mouse-row");
  const elKbRow = document.getElementById("demo-kb-row");

  const elTrayTile = document.getElementById("tray-tile");
  const elTraySub = document.getElementById("tray-sub");
  const elTrayCount = document.getElementById("tray-count");
  const elTrayRate = document.getElementById("tray-rate");
  const trayNotches = Array.from(document.querySelectorAll("#tray-meter .tp-notch"));

  function effectiveMs() {
    return Math.max(1, state.value * UNIT_MS[state.unit]);
  }

  function formatRate(ms) {
    const cps = 1000 / ms;
    if (cps >= 10) return `${Math.round(cps)} клик/с`;
    if (cps >= 1) return `${cps.toFixed(1)} клик/с`;
    const cpm = 60000 / ms;
    if (cpm >= 1) return `${cpm >= 10 ? Math.round(cpm) : cpm.toFixed(1)} клик/мин`;
    const cph = 3600000 / ms;
    return `${cph >= 10 ? Math.round(cph) : cph.toFixed(1)} клик/ч`;
  }

  function renderDemo() {
    const ms = effectiveMs();
    const rate = formatRate(ms);
    const targetName = state.mode === "mouse" ? state.mouseBtn : state.kbKey;
    const modeLabel = state.mode === "mouse" ? "Мышь" : "Клавиатура";

    if (elVal) elVal.textContent = String(state.value);
    if (elRate) elRate.textContent = rate;
    if (elTrayRate) elTrayRate.textContent = rate;
    if (elTarget) elTarget.textContent = `${modeLabel} ${targetName}`;
    if (elTraySub) elTraySub.textContent = `${targetName} · ${state.value} ${UNIT_LABEL[state.unit]}`;
    if (elCount) elCount.textContent = state.count.toLocaleString("ru-RU");
    if (elTrayCount) elTrayCount.textContent = state.count.toLocaleString("ru-RU");

    if (elDot) elDot.classList.toggle("is-running", state.running);
    if (elTrayTile) elTrayTile.classList.toggle("is-running", state.running);
    if (elStatus) elStatus.textContent = state.running ? "Выполняется" : "Готов к работе";
    if (elToggle) elToggle.classList.toggle("is-running", state.running);
    if (elToggleLabel) elToggleLabel.textContent = state.running ? "Остановить" : "Запустить";
    if (elHotkeyCap) {
      elHotkeyCap.className = state.running ? "keycap keycap-danger" : "keycap keycap-light";
    }

    if (elMouseRow) elMouseRow.style.display = state.mode === "mouse" ? "grid" : "none";
    if (elKbRow) elKbRow.style.display = state.mode === "keyboard" ? "grid" : "none";

    const activeIdx = state.running ? state.count % trayNotches.length : -1;
    trayNotches.forEach((n, idx) => {
      const lit = state.running && idx === activeIdx;
      const trail =
        state.running &&
        (idx === (activeIdx + trayNotches.length - 1) % trayNotches.length ||
          idx === (activeIdx + trayNotches.length - 2) % trayNotches.length);
      n.classList.toggle("is-lit", lit);
      n.classList.toggle("is-trail", trail);
    });
  }

  function pulseTick() {
    if (!elTick) return;
    elTick.style.transition = "none";
    elTick.style.transform = "scaleX(1)";
    requestAnimationFrame(() => {
      elTick.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
      elTick.style.transform = "scaleX(0.2)";
    });
  }

  function restartDemoTimer() {
    if (state.timer !== null) {
      window.clearInterval(state.timer);
      state.timer = null;
    }
    if (!state.running) return;
    const stepMs = Math.max(85, Math.min(effectiveMs(), 1500));
    state.timer = window.setInterval(() => {
      state.count += 1;
      renderDemo();
      pulseTick();
    }, stepMs);
  }

  elToggle?.addEventListener("click", () => {
    state.running = !state.running;
    if (state.running) {
      state.count += 1;
      pulseTick();
    } else if (elTick) {
      elTick.style.transform = "scaleX(0)";
    }
    renderDemo();
    restartDemoTimer();
  });

  document.querySelectorAll("[data-demo-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.getAttribute("data-demo-mode") || "mouse";
      document.querySelectorAll("[data-demo-mode]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      renderDemo();
    });
  });

  document.querySelectorAll("[data-demo-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mouseBtn = btn.getAttribute("data-demo-btn") || "ЛКМ";
      document.querySelectorAll("[data-demo-btn]").forEach((b) => {
        b.classList.toggle("is-accent", b === btn);
      });
      renderDemo();
    });
  });

  document.querySelectorAll("[data-demo-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.kbKey = btn.getAttribute("data-demo-key") || "Space";
      document.querySelectorAll("[data-demo-key]").forEach((b) => {
        b.classList.toggle("is-accent", b === btn);
      });
      renderDemo();
    });
  });

  document.querySelectorAll("[data-demo-unit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.unit = btn.getAttribute("data-demo-unit") || "ms";
      document.querySelectorAll("[data-demo-unit]").forEach((b) => {
        b.classList.toggle("is-accent", b === btn);
      });
      renderDemo();
      restartDemoTimer();
    });
  });

  document.getElementById("demo-dec")?.addEventListener("click", () => {
    const step = state.unit === "ms" && state.value > 50 ? 50 : state.unit === "ms" ? 10 : 1;
    state.value = Math.max(1, state.value - step);
    renderDemo();
    restartDemoTimer();
  });

  document.getElementById("demo-inc")?.addEventListener("click", () => {
    const step = state.unit === "ms" && state.value >= 100 ? 50 : state.unit === "ms" ? 10 : 1;
    state.value = Math.min(999, state.value + step);
    renderDemo();
    restartDemoTimer();
  });

  renderDemo();

  // --- 2. Live Latest Release Sync from GitHub Releases API ---
  function formatMb(bytes) {
    if (!bytes || bytes <= 0) return "";
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  }

  async function syncLatestRelease() {
    try {
      const res = await fetch(
        "https://api.github.com/repos/mozrg/ClickerFox/releases/latest",
        { headers: { Accept: "application/vnd.github+json" } },
      );
      if (!res.ok) return;
      const rel = await res.json();
      const tag = rel.tag_name;
      if (tag) {
        document.querySelectorAll("[data-release-version]").forEach((el) => {
          el.textContent = tag.startsWith("v") ? tag : `v${tag}`;
        });
      }

      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const installer =
        assets.find((a) => /x64-setup\.exe$/i.test(a.name)) ||
        assets.find((a) => /setup\.exe$/i.test(a.name));
      const portable = assets.find((a) => /portable\.exe$/i.test(a.name));

      if (installer) {
        document.querySelectorAll("[data-download-installer]").forEach((a) => {
          a.setAttribute("href", installer.browser_download_url);
        });
        document.querySelectorAll("[data-installer-filename]").forEach((el) => {
          el.textContent = installer.name;
        });
        const sz = formatMb(installer.size);
        if (sz) {
          document.querySelectorAll("[data-installer-size]").forEach((el) => {
            el.textContent = sz;
          });
        }
      }

      if (portable) {
        document.querySelectorAll("[data-download-portable]").forEach((a) => {
          a.setAttribute("href", portable.browser_download_url);
        });
        document.querySelectorAll("[data-portable-filename]").forEach((el) => {
          el.textContent = portable.name;
        });
        const sz = formatMb(portable.size);
        if (sz) {
          document.querySelectorAll("[data-portable-size]").forEach((el) => {
            el.textContent = sz;
          });
        }
      }
    } catch {
      // Fallback static URLs already point to the published v1.0.0 release assets
    }
  }

  // --- 3. One-click SHA-256 clipboard copy ---
  document.querySelectorAll(".dl-sha-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const sha = btn.getAttribute("data-sha");
      if (!sha) return;
      try {
        await navigator.clipboard.writeText(sha);
        const orig = btn.innerHTML;
        btn.textContent = "SHA-256 скопирован";
        window.setTimeout(() => {
          btn.innerHTML = orig;
        }, 1600);
      } catch {
        // Clipboard API unavailable in non-HTTPS preview
      }
    });
  });

  void syncLatestRelease();
})();
