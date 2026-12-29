import { collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export function subscribeHealthEvents(db, onEvents, onError) {
  return onSnapshot(collection(db, "health_events"), snapshot => {
    const events = snapshot.docs.map(document => {
      const data = document.data();
      return {
        id: document.id,
        startDate: data.start_date,
        endDate: data.end_date,
        note: data.note
      };
    }).filter(event =>
      typeof event.startDate === "string"
      && typeof event.endDate === "string"
      && typeof event.note === "string"
      && /^\d{4}-\d{2}-\d{2}$/.test(event.startDate)
      && /^\d{4}-\d{2}-\d{2}$/.test(event.endDate)
      && event.endDate >= event.startDate
    ).sort((a, b) => b.startDate.localeCompare(a.startDate) || b.endDate.localeCompare(a.endDate));
    onEvents(events);
  }, onError);
}

export function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function getEventRange(rangeValue) {
  if (rangeValue === "all") return { startDate: null, endDate: null };
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setDate(start.getDate() - Number(rangeValue) + 1);
  return { startDate: dateKey(start), endDate: dateKey(end) };
}

export function renderHealthEventList(element, events, startDate = null, endDate = null) {
  const visibleEvents = events.filter(event =>
    (!startDate || event.endDate >= startDate)
    && (!endDate || event.startDate <= endDate)
  );
  if (!visibleEvents.length) {
    element.innerHTML = `<p class="text-sm text-slate-500">Brak zdarzeń w wybranym zakresie.</p>`;
    return;
  }

  element.innerHTML = visibleEvents.map(event => `
    <article class="rounded-lg border border-amber-700/40 bg-amber-950/30 px-3 py-2">
      <p class="text-xs font-medium text-amber-200">${escapeHtml(formatEventRange(event.startDate, event.endDate))}</p>
      <p class="mt-1 text-sm text-slate-200 whitespace-pre-wrap">${escapeHtml(event.note)}</p>
    </article>
  `).join("");
}

export function formatEventRange(startDate, endDate) {
  const options = { day: "numeric", month: "short", year: "numeric" };
  const format = key => {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day, 12).toLocaleDateString(window.healthTrackerI18n.locale, options);
  };
  return startDate === endDate ? format(startDate) : `${format(startDate)} – ${format(endDate)}`;
}

export function createHealthEventBandPlugin(getDayKeys, getEvents) {
  return {
    id: "healthEventBands",
    beforeDatasetsDraw(chart) {
      const dayKeys = getDayKeys();
      const events = getEvents();
      const xScale = chart.scales.x;
      if (!dayKeys.length || !events.length || !xScale || !chart.chartArea) return;

      const { left, right, top, bottom } = chart.chartArea;
      const step = dayKeys.length > 1
        ? Math.abs(xScale.getPixelForValue(1) - xScale.getPixelForValue(0))
        : right - left;
      const context = chart.ctx;
      context.save();
      context.beginPath();
      context.rect(left, top, right - left, bottom - top);
      context.clip();
      context.fillStyle = "rgba(251, 146, 60, 0.13)";

      events.forEach(event => {
        const indexes = dayKeys.flatMap((day, index) =>
          day >= event.startDate && day <= event.endDate ? [index] : []
        );
        if (!indexes.length) return;
        const firstCenter = xScale.getPixelForValue(indexes[0]);
        const lastCenter = xScale.getPixelForValue(indexes[indexes.length - 1]);
        const bandLeft = Math.max(left, firstCenter - step / 2);
        const bandRight = Math.min(right, lastCenter + step / 2);
        context.fillRect(bandLeft, top, bandRight - bandLeft, bottom - top);
      });

      context.restore();
    }
  };
}
