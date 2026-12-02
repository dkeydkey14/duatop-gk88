const config = window.APP_CONFIG || {};
const API_BASE = config.apiBase || "";
const LIMIT = config.leaderboardLimit || 100;
const REFRESH = config.refreshIntervalMs || 60_000;
const MAINTENANCE_MODE = config.maintenanceMode === true;
const EVENT_ENDED = config.allPhasesEnded === true;
const PHASE_START_AT = [
  config.leaderboardOpensAt || "2026-07-01T11:00:00+07:00",
  config.phase2StartsAt || "2026-07-16T11:00:00+07:00",
  config.phase3StartsAt || "2026-08-01T11:00:00+07:00",
  config.phase4StartsAt || "2026-08-16T11:00:00+07:00",
  config.phase5StartsAt || "2026-09-01T11:00:00+07:00",
  config.phase6StartsAt || "2026-09-16T11:00:00+07:00",
  config.phase7StartsAt || "2026-10-01T11:00:00+07:00",
  config.phase8StartsAt || "2026-10-16T11:00:00+07:00",
  config.phase9StartsAt || "2026-11-01T11:00:00+07:00",
  config.phase10StartsAt || "2026-11-16T11:00:00+07:00",
  config.phase11StartsAt || "2026-12-01T11:00:00+07:00",
];
const PHASE_COUNT = PHASE_START_AT.length;
const MEDALS = ["img/medal-rank-1.png", "img/medal-rank-2.png", "img/medal-rank-3.png"];

function getPhaseStartTime(phaseIndex) {
  return new Date(PHASE_START_AT[phaseIndex]);
}

function getLeaderboardOpenTime() {
  return getPhaseStartTime(0);
}

function isLeaderboardOpen() {
  return Date.now() >= getPhaseStartTime(0).getTime();
}

/** Số giai đoạn đang diễn ra (1–8), hoặc 0 nếu BXH chưa mở */
function getActivePhaseNumber() {
  if (!isLeaderboardOpen()) return 0;
  let active = 1;
  for (let i = 1; i < PHASE_COUNT; i++) {
    if (Date.now() >= getPhaseStartTime(i).getTime()) active = i + 1;
    else break;
  }
  return active;
}

function maintenanceNoticeHtml() {
  return `
    <div class="lb-state lb-notice">
      <p>Hệ thống đang nâng cấp, vui lòng thử lại sau nhé!</p>
      <p>GK88 đang cố gắng hết sức để quay lại sớm thôi.</p>
    </div>`;
}

function renderMaintenanceNotice() {
  document.querySelectorAll(".lb-tbody").forEach((el) => {
    stopAutoScroll(el);
    el.innerHTML = maintenanceNoticeHtml();
  });
}

function initEndedModal() {
  const modal = $("ended-modal");
  if (!modal || !EVENT_ENDED || MAINTENANCE_MODE) return;
  modal.classList.remove("hidden");
  document.body.classList.add("maint-open");
}

function initMaintenanceModal() {
  const modal = $("maint-modal");
  if (!modal || !MAINTENANCE_MODE) return;

  const open = () => {
    modal.classList.remove("hidden");
    document.body.classList.add("maint-open");
  };

  const close = () => {
    modal.classList.add("hidden");
    document.body.classList.remove("maint-open");
  };

  $("maint-ok")?.addEventListener("click", close);
  $("maint-backdrop")?.addEventListener("click", close);

  open();
}

function isMaintenanceMode() {
  return MAINTENANCE_MODE;
}

function leaderboardNoticeHtml() {
  return `
    <div class="lb-state lb-notice">
      <p>Danh sách xếp hạng mở từ 11:00 ngày 01/07/2026 (giờ Việt Nam).</p>
      <p>Vui lòng quay lại sau thời điểm này.</p>
    </div>`;
}

function renderLeaderboardNotice() {
  document.querySelectorAll(".lb-tbody").forEach((el) => {
    stopAutoScroll(el);
    el.innerHTML = leaderboardNoticeHtml();
  });
}

function setBadge(el, text, className) {
  el.textContent = text;
  el.className = className;
}

function updatePhaseBadges() {
  const active = config.allPhasesEnded === true
    ? PHASE_COUNT + 1
    : getActivePhaseNumber();

  for (let n = 1; n <= PHASE_COUNT; n++) {
    document.querySelectorAll(`[data-phase-badge='${n}']`).forEach((el) => {
      if (active === 0) {
        if (n === 1) setBadge(el, "CHUẨN BỊ DIỄN RA", "badge-pending");
        else setBadge(el, "CHƯA BẮT ĐẦU", "badge-pending");
      } else if (n < active) {
        setBadge(el, "Đã kết thúc", "badge-pending");
      } else if (n === active) {
        setBadge(el, "Đang diễn ra", "badge-live");
      } else if (n === active + 1) {
        setBadge(el, "Sắp bắt đầu", "badge-soon");
      } else {
        setBadge(el, "Chưa bắt đầu", "badge-pending");
      }
    });
  }
}

function scheduleAt(targetMs, fn) {
  const waitMs = targetMs - Date.now();
  if (waitMs <= 0) return;
  setTimeout(fn, waitMs + 500);
}

function scheduleLeaderboardOpen() {
  updatePhaseBadges();

  if (!isLeaderboardOpen()) {
    scheduleAt(getLeaderboardOpenTime().getTime(), () => {
      updatePhaseBadges();
      loadBoard();
    });
  }

  for (let i = 1; i < PHASE_COUNT; i++) {
    const startMs = getPhaseStartTime(i).getTime();
    if (Date.now() < startMs) {
      scheduleAt(startMs, () => updatePhaseBadges());
    }
  }
}

function $(id) {
  return document.getElementById(id);
}

function fmt(n) {
  return (Number(n) || 0).toLocaleString("vi-VN");
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderRankCard(data) {
  const beat = Math.min(Math.max(Number(data.beatPercent) || 0, 0), 100);
  const beatHtml =
    data.beatPercent != null
      ? `
    <div class="rank-beat">
      <div class="rank-beat-bar">
        <div class="rank-beat-fill" style="width:${beat}%"></div>
      </div>
      <p class="rank-beat-text">
        Vượt <strong>${beat}%</strong> TRONG TẤT CẢ THÀNH VIÊN
      </p>
    </div>`
      : "";

  return `
    <div class="rank-card">
      <div class="rank-card-account">${esc(data.account)}</div>
      <div class="rank-stats">
        <div class="rank-stat">
          <span class="rank-stat-label">Thứ hạng</span>
          <span class="rank-stat-value highlight">#${fmt(data.rank)}</span>
        </div>
        <div class="rank-stat">
          <span class="rank-stat-label">Tổng nạp</span>
          <span class="rank-stat-value">${fmt(data.onlineDepositTotal)}</span>
        </div>
      </div>
      ${beatHtml}
    </div>`;
}

function buildRowsHtml(rows) {
  return rows
    .map((r) => {
      const top3 = r.rank <= 3;
      const rank = top3
        ? `<img src="${MEDALS[r.rank - 1]}" alt="${r.rank}" width="72" height="96" />`
        : `<span>${r.rank}</span>`;
      return `
        <div class="lb-row${top3 ? " top3" : ""}">
          <div class="rank">${rank}</div>
          <div class="account">${esc(r.account)}</div>
          <div class="points">${fmt(r.onlineDepositTotal)}</div>
        </div>`;
    })
    .join("");
}

const SCROLL_SPEED = 28;
const USER_PAUSE_MS = 4000;
const scrollControllers = new WeakMap();
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let lastBoardRows = null;

function isLbVisible(el) {
  return el.getClientRects().length > 0 && el.clientHeight > 0;
}

function stopAutoScroll(el) {
  const ctrl = scrollControllers.get(el);
  if (!ctrl) return;

  if (ctrl.resumeTimer) clearTimeout(ctrl.resumeTimer);
  el.removeEventListener("wheel", ctrl.onInteract);
  el.removeEventListener("touchstart", ctrl.onInteract);
  el.removeEventListener("touchmove", ctrl.onInteract);
  el.removeEventListener("pointerdown", ctrl.onInteract);
  scrollControllers.delete(el);
  el.classList.remove("lb-auto-scroll", "lb-user-scroll");
  el.style.removeProperty("--scroll-duration");
  el.querySelector(".lb-scroll-track")?.style.removeProperty("animation-play-state");
}

function startAutoScroll(el, track) {
  stopAutoScroll(el);

  const loopAt = track.offsetHeight / 2;
  if (loopAt <= el.clientHeight) return;

  el.classList.add("lb-auto-scroll");
  el.style.setProperty("--scroll-duration", `${loopAt / SCROLL_SPEED}s`);

  const onInteract = () => {
    el.classList.add("lb-user-scroll");
    const trackEl = el.querySelector(".lb-scroll-track");
    if (trackEl) trackEl.style.animationPlayState = "paused";

    if (ctrl.resumeTimer) clearTimeout(ctrl.resumeTimer);
    ctrl.resumeTimer = setTimeout(() => {
      el.classList.remove("lb-user-scroll");
      el.scrollTop = 0;
      if (trackEl) trackEl.style.animationPlayState = "running";
    }, USER_PAUSE_MS);
  };

  const ctrl = { onInteract, resumeTimer: 0 };
  scrollControllers.set(el, ctrl);

  el.addEventListener("wheel", onInteract, { passive: true });
  el.addEventListener("touchstart", onInteract, { passive: true });
  el.addEventListener("touchmove", onInteract, { passive: true });
  el.addEventListener("pointerdown", onInteract, { passive: true });
}

function mountScrollTrack(el, rowsHtml) {
  el.innerHTML = `<div class="lb-scroll-track">${rowsHtml}${rowsHtml}</div>`;
  return el.querySelector(".lb-scroll-track");
}

function setupAutoScroll(el, rowsHtml) {
  stopAutoScroll(el);

  if (prefersReducedMotion.matches) {
    el.innerHTML = rowsHtml;
    return;
  }

  const track = mountScrollTrack(el, rowsHtml);
  const imgs = track.querySelectorAll("img");
  let started = false;

  const tryStart = () => {
    if (started) return;
    started = true;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!isLbVisible(el)) return;

        if (track.offsetHeight / 2 <= el.clientHeight) {
          el.innerHTML = rowsHtml;
          return;
        }

        startAutoScroll(el, track);
      });
    });
  };

  if (!imgs.length) {
    tryStart();
    return;
  }

  let pending = imgs.length;
  const done = () => {
    pending -= 1;
    if (pending === 0) tryStart();
  };

  imgs.forEach((img) => {
    if (img.complete) done();
    else {
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    }
  });
}

function renderRows(rows) {
  lastBoardRows = rows;

  if (!rows.length) {
    document.querySelectorAll(".lb-tbody").forEach((el) => {
      stopAutoScroll(el);
      el.innerHTML = '<div class="lb-state">Chưa có dữ liệu.</div>';
    });
    return;
  }

  const rowsHtml = buildRowsHtml(rows);
  document.querySelectorAll(".lb-tbody").forEach((el) => {
    setupAutoScroll(el, rowsHtml);
  });
}

function refreshAutoScroll() {
  if (lastBoardRows) renderRows(lastBoardRows);
}

function renderEventEndedNotice() {
  document.querySelectorAll(".lb-tbody").forEach((el) => {
    stopAutoScroll(el);
    el.innerHTML = '<div class="lb-state">Sự kiện đã kết thúc.</div>';
  });
}

async function loadBoard() {
  if (EVENT_ENDED) {
    renderEventEndedNotice();
    return;
  }

  if (isMaintenanceMode()) {
    renderMaintenanceNotice();
    return;
  }

  if (!isLeaderboardOpen()) {
    renderLeaderboardNotice();
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/leaderboard/top?limit=${LIMIT}`);
    if (!res.ok) throw new Error("fail");
    const data = await res.json();
    renderRows(data.rows || []);
  } catch {
    const err = '<div class="lb-state err">Không tải được BXH. Kiểm tra API.</div>';
    document.querySelectorAll(".lb-tbody").forEach((el) => {
      stopAutoScroll(el);
      el.innerHTML = err;
    });
  }
}

function initModal() {
  const modal = $("rank-modal");
  const input = $("rank-input");
  const result = $("rank-result");
  const closeBtn = $("modal-close");
  const cancelBtn = $("modal-cancel");
  const backdrop = $("modal-backdrop");
  const submitBtn = $("modal-submit");

  if (!modal || !input || !result || !closeBtn || !cancelBtn || !backdrop || !submitBtn) {
    console.warn("Rank modal: thiếu phần tử DOM, bỏ qua khởi tạo.");
    return;
  }

  const clearResult = () => {
    result.textContent = "";
    result.className = "modal-result";
    result.innerHTML = "";
  };

  const open = () => {
    modal.classList.remove("hidden");
    input.value = "";
    clearResult();
    input.focus();
  };

  const close = () => modal.classList.add("hidden");

  document.querySelectorAll(".btn-check-rank").forEach((btn) => {
    btn.addEventListener("click", open);
  });
  closeBtn.addEventListener("click", close);
  cancelBtn.addEventListener("click", close);
  backdrop.addEventListener("click", close);

  submitBtn.addEventListener("click", async () => {
    const account = input.value.trim();
    if (!account) {
      result.textContent = "Vui lòng nhập tài khoản.";
      result.className = "modal-result err";
      return;
    }
    if (!isLeaderboardOpen()) {
      result.innerHTML =
        "Danh sách xếp hạng mở từ 11:00 ngày 01/07/2026 (giờ Việt Nam).<br>Vui lòng quay lại sau thời điểm này.";
      result.className = "modal-result err";
      return;
    }
    if (isMaintenanceMode()) {
      result.innerHTML =
        "Hệ thống đang nâng cấp, bạn vui lòng thử lại sau nhé!<br>GK88 đang cố gắng quay lại sớm thôi.";
      result.className = "modal-result err";
      return;
    }
    if (EVENT_ENDED) {
      result.textContent = "Sự kiện đã kết thúc.";
      result.className = "modal-result err";
      return;
    }
    result.textContent = "Đang tra cứu...";
    result.className = "modal-result loading";
    try {
      const res = await fetch(
        `${API_BASE}/api/leaderboard/rank/${encodeURIComponent(account)}`
      );
      if (!res.ok) throw new Error("fail");
      const data = await res.json();
      if (!data.found) {
        result.textContent = `Không tìm thấy tài khoản "${account}".`;
        result.className = "modal-result err";
        return;
      }
      result.innerHTML = renderRankCard(data);
      result.className = "modal-result ok";
    } catch {
      result.textContent = "Không tra cứu được. Thử lại sau.";
      result.className = "modal-result err";
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitBtn.click();
    if (e.key === "Escape") close();
  });
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-phase-badge].btn-detail");
  if (!btn) return;
  btn.closest(".canvas")?.querySelector(".tab[data-tab='content']")?.click();
});

initEndedModal();
initMaintenanceModal();
initModal();
loadBoard();
scheduleLeaderboardOpen();
if (!isMaintenanceMode() && !EVENT_ENDED) {
  setInterval(loadBoard, REFRESH);
}

let resizeScrollTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeScrollTimer);
  resizeScrollTimer = setTimeout(refreshAutoScroll, 120);
});
window.addEventListener("viewport-fit", () => {
  clearTimeout(resizeScrollTimer);
  resizeScrollTimer = setTimeout(refreshAutoScroll, 120);
});
