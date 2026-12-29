import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAccessMessage, setAccessMessage } from "./auth-access.js";

const firebaseConfig = {
  apiKey: "AIzaSyCeXDgWy4p1qQO6UI22uu1p38STXOG2UzE",
  authDomain: "healthtracker-b7c01.firebaseapp.com",
  projectId: "healthtracker-b7c01",
  storageBucket: "healthtracker-b7c01.firebasestorage.app",
  messagingSenderId: "907017911490",
  appId: "1:907017911490:web:0692513b3ac12491368f5b"
};
const SCHEDULES_COLLECTION = "pd_schedules";
const MAX_EXCHANGES = 6;
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const scheduleForm = document.getElementById("schedule-form");
const effectiveFromInput = document.getElementById("effective-from");
const effectiveToInput = document.getElementById("effective-to");
const exchangeRows = document.getElementById("exchange-rows");
const exchangeTemplate = document.getElementById("exchange-template");
const scheduleNoteInput = document.getElementById("schedule-note");
const addExchangeButton = document.getElementById("add-exchange-btn");
const saveScheduleButton = document.getElementById("save-schedule-btn");
const cancelEditButton = document.getElementById("cancel-edit-btn");
const scheduleStatus = document.getElementById("schedule-status");
const scheduleList = document.getElementById("schedule-list");
const scheduleCount = document.getElementById("schedule-count");
let schedules = [];
let editingId = null;
let unsubscribeSchedules = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function todayKey() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function formatDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12).toLocaleDateString(window.healthTrackerI18n.locale);
}

function formatDwell(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (!hours) return `${remainingMinutes} min`;
  if (!remainingMinutes) return `${hours} godz.`;
  return `${hours} godz. ${remainingMinutes} min`;
}

function minutesSinceMidnight(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function escapeCalendarText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldCalendarLine(line) {
  const encoder = new TextEncoder();
  const folded = [];
  let current = "";
  let byteLength = 0;
  for (const character of line) {
    const characterLength = encoder.encode(character).length;
    if (byteLength + characterLength > 75) {
      folded.push(current);
      current = " ";
      byteLength = 1;
    }
    current += character;
    byteLength += characterLength;
  }
  folded.push(current);
  return folded.join("\r\n");
}

function calendarDateTime(date, time) {
  return `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
}

function inclusiveDayCount(startDate, endDate) {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Math.round((end - start) / 86400000) + 1;
}

function downloadScheduleCalendar(schedule) {
  const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const timezone = [
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Warsaw",
    "X-LIC-LOCATION:Europe/Warsaw",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE"
  ];
  const events = [...schedule.exchanges]
    .sort((a, b) => minutesSinceMidnight(a.time) - minutesSinceMidnight(b.time))
    .map((exchange, index) => {
      const description = [
        `Płyn: ${exchange.solution}`,
        `Objętość: ${exchange.volume_ml} ml`,
        `Czas zalegania: ${formatDwell(exchange.dwell_minutes)}`,
        schedule.note ? `Uwagi: ${schedule.note}` : ""
      ].filter(Boolean).join("\n");
      const recurrence = schedule.effective_to
        ? `FREQ=DAILY;COUNT=${inclusiveDayCount(schedule.effective_from, schedule.effective_to)}`
        : "FREQ=DAILY";
      return [
        "BEGIN:VEVENT",
        `UID:${schedule.id}-exchange-${index + 1}@healthtracker`,
        `DTSTAMP:${timestamp}`,
        `DTSTART;TZID=Europe/Warsaw:${calendarDateTime(schedule.effective_from, exchange.time)}`,
        `RRULE:${recurrence}`,
        `SUMMARY:${escapeCalendarText(`Wymiana CAPD ${index + 1}`)}`,
        `DESCRIPTION:${escapeCalendarText(description)}`,
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Przypomnienie o zaplanowanej wymianie CAPD",
        "TRIGGER:-PT10M",
        "END:VALARM",
        "END:VEVENT"
      ];
    }).flat();
  const calendar = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HealthTracker//Harmonogram CAPD//PL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Harmonogram CAPD",
    "X-WR-TIMEZONE:Europe/Warsaw",
    ...timezone,
    ...events,
    "END:VCALENDAR"
  ].map(foldCalendarLine).join("\r\n");
  const blob = new Blob([calendar], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `harmonogram-capd-${schedule.effective_from}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateExchangeControls() {
  const rows = [...exchangeRows.querySelectorAll(".exchange-row")];
  rows.forEach((row, index) => {
    row.querySelector(".exchange-number").textContent = `Wymiana ${index + 1}`;
    row.querySelector('[data-action="remove-exchange"]').disabled = rows.length <= 1;
    row.querySelector('[data-action="remove-exchange"]').classList.toggle("opacity-40", rows.length <= 1);
  });
  addExchangeButton.disabled = rows.length >= MAX_EXCHANGES;
  addExchangeButton.classList.toggle("opacity-40", rows.length >= MAX_EXCHANGES);
}

function addExchangeRow(exchange = {}) {
  const row = exchangeTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector('[data-field="time"]').value = exchange.time ?? "";
  row.querySelector('[data-field="volume_ml"]').value = exchange.volume_ml ?? "";
  row.querySelector('[data-field="solution"]').value = exchange.solution ?? "";
  row.querySelector('[data-field="dwell_minutes"]').value = exchange.dwell_minutes ?? "";
  exchangeRows.append(row);
  updateExchangeControls();
}

function getExchangeValues() {
  const rows = [...exchangeRows.querySelectorAll(".exchange-row")];
  if (!rows.length || rows.length > MAX_EXCHANGES) {
    throw new Error(`Dodaj od 1 do ${MAX_EXCHANGES} wymian.`);
  }
  return rows.map((row, index) => {
    const time = row.querySelector('[data-field="time"]').value;
    const volumeMl = Number(row.querySelector('[data-field="volume_ml"]').value);
    const solution = row.querySelector('[data-field="solution"]').value.trim();
    const dwellMinutes = Number(row.querySelector('[data-field="dwell_minutes"]').value);
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
      || !Number.isInteger(volumeMl) || volumeMl < 1 || volumeMl > 5000
      || !solution || solution.length > 120
      || !Number.isInteger(dwellMinutes) || dwellMinutes < 1 || dwellMinutes > 1440) {
      throw new Error(`Uzupełnij prawidłowo wszystkie pola wymiany ${index + 1}.`);
    }
    return { time, volume_ml: volumeMl, solution, dwell_minutes: dwellMinutes };
  });
}

function renderSchedules() {
  const canWrite = window.healthTrackerPermissions?.canWriteData("pd_schedule") === true;
  const today = todayKey();
  const countLabel = schedules.length === 1
    ? "harmonogram"
    : schedules.length >= 2 && schedules.length <= 4 ? "harmonogramy" : "harmonogramów";
  scheduleCount.textContent = `${schedules.length} ${countLabel}`;
  if (!schedules.length) {
    scheduleList.innerHTML = `<p class="text-sm text-slate-500">Nie dodano jeszcze harmonogramu.</p>`;
    return;
  }

  scheduleList.innerHTML = schedules.map(schedule => {
    const orderedExchanges = [...schedule.exchanges].sort(
      (a, b) => minutesSinceMidnight(a.time) - minutesSinceMidnight(b.time)
    );
    const isCurrent = schedule.effective_from <= today
      && (!schedule.effective_to || schedule.effective_to >= today);
    const dateRange = schedule.effective_to
      ? `${formatDate(schedule.effective_from)} – ${formatDate(schedule.effective_to)}`
      : `od ${formatDate(schedule.effective_from)}`;
    const exchanges = orderedExchanges.map((exchange, index) => `
      <li class="rounded-lg bg-slate-900/80 px-3 py-2">
        <span class="font-medium text-slate-200">${index + 1}. ${escapeHtml(exchange.time)}</span>
        <span class="text-slate-300"> · ${escapeHtml(exchange.volume_ml)} ml · ${escapeHtml(exchange.solution)} · zaleganie ${escapeHtml(formatDwell(exchange.dwell_minutes))}</span>
      </li>
    `).join("");
    const note = schedule.note
      ? `<p class="mt-3 whitespace-pre-wrap text-xs text-slate-400">${escapeHtml(schedule.note)}</p>`
      : "";
    const actions = `
      <div class="flex shrink-0 flex-wrap gap-2">
        <button type="button" data-action="calendar" data-id="${escapeHtml(schedule.id)}" class="rounded bg-emerald-950/70 hover:bg-emerald-900 px-2.5 py-1 text-xs text-emerald-300">Pobierz do kalendarza (.ics)</button>
        ${canWrite ? `
          <button type="button" data-action="edit" data-id="${escapeHtml(schedule.id)}" class="rounded bg-sky-900/70 hover:bg-sky-800 px-2.5 py-1 text-xs text-sky-200">Edytuj</button>
          <button type="button" data-action="delete" data-id="${escapeHtml(schedule.id)}" class="rounded bg-rose-950/70 hover:bg-rose-900 px-2.5 py-1 text-xs text-rose-300">Usuń</button>
        ` : ""}
      </div>
    `;
    return `
      <article class="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-sm font-semibold text-white">CAPD · ${escapeHtml(dateRange)}</p>
              <span class="rounded-full ${isCurrent ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"} px-2 py-0.5 text-[10px]">${isCurrent ? "Obowiązujący" : "Historyczny"}</span>
            </div>
            <ol class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">${exchanges}</ol>
            ${note}
          </div>
          ${actions}
        </div>
      </article>
    `;
  }).join("");
}

function listenForSchedules() {
  if (unsubscribeSchedules) unsubscribeSchedules();
  unsubscribeSchedules = onSnapshot(collection(db, SCHEDULES_COLLECTION), snapshot => {
    schedules = snapshot.docs.map(document => ({ id: document.id, ...document.data() }))
      .filter(schedule =>
        typeof schedule.effective_from === "string"
        && Array.isArray(schedule.exchanges)
        && schedule.exchanges.length > 0
      )
      .sort((a, b) => b.effective_from.localeCompare(a.effective_from));
    renderSchedules();
  }, error => {
    scheduleStatus.textContent = `Błąd odczytu harmonogramów: ${error.message}`;
    scheduleList.innerHTML = `<p class="text-sm text-rose-400">Nie udało się odczytać harmonogramów.</p>`;
  });
}

function resetForm() {
  editingId = null;
  scheduleForm.reset();
  exchangeRows.replaceChildren();
  addExchangeRow();
  saveScheduleButton.textContent = "Dodaj harmonogram";
  cancelEditButton.classList.add("hidden");
  scheduleStatus.textContent = "";
}

function editSchedule(schedule) {
  editingId = schedule.id;
  effectiveFromInput.value = schedule.effective_from;
  effectiveToInput.value = schedule.effective_to ?? "";
  scheduleNoteInput.value = schedule.note ?? "";
  exchangeRows.replaceChildren();
  [...schedule.exchanges]
    .sort((a, b) => minutesSinceMidnight(a.time) - minutesSinceMidnight(b.time))
    .forEach(addExchangeRow);
  saveScheduleButton.textContent = "Zapisz zmiany";
  cancelEditButton.classList.remove("hidden");
  scheduleStatus.textContent = `Edycja harmonogramu od ${formatDate(schedule.effective_from)}.`;
  scheduleForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

addExchangeRow();

addExchangeButton.addEventListener("click", () => {
  if (exchangeRows.children.length < MAX_EXCHANGES) addExchangeRow();
});

exchangeRows.addEventListener("click", event => {
  const button = event.target.closest('button[data-action="remove-exchange"]');
  if (!button || exchangeRows.children.length <= 1) return;
  button.closest(".exchange-row").remove();
  updateExchangeControls();
});

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  loginError.classList.add("hidden");
  try {
    await signInWithEmailAndPassword(
      auth,
      document.getElementById("email-input").value.trim(),
      document.getElementById("password-input").value
    );
  } catch (error) {
    loginError.textContent = `Błąd logowania: ${error.message}`;
    loginError.classList.remove("hidden");
  }
});

scheduleForm.addEventListener("submit", async event => {
  event.preventDefault();
  const effectiveFrom = effectiveFromInput.value;
  const effectiveTo = effectiveToInput.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)
    || (effectiveTo && (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveTo) || effectiveTo < effectiveFrom))) {
    scheduleStatus.textContent = "Wybierz prawidłowy okres obowiązywania harmonogramu.";
    return;
  }

  let exchanges;
  try {
    exchanges = getExchangeValues().sort(
      (a, b) => minutesSinceMidnight(a.time) - minutesSinceMidnight(b.time)
    );
  } catch (error) {
    scheduleStatus.textContent = error.message;
    return;
  }

  saveScheduleButton.disabled = true;
  const wasEditing = Boolean(editingId);
  scheduleStatus.textContent = wasEditing ? "Zapisywanie zmian..." : "Zapisywanie harmonogramu...";
  try {
    const now = Timestamp.now();
    const scheduleData = {
      modality: "CAPD",
      effective_from: effectiveFrom,
      effective_to: effectiveTo,
      exchanges,
      note: scheduleNoteInput.value.trim(),
      updated_at: now
    };
    if (editingId) {
      await updateDoc(doc(db, SCHEDULES_COLLECTION, editingId), scheduleData);
    } else {
      await addDoc(collection(db, SCHEDULES_COLLECTION), {
        ...scheduleData,
        created_at: now,
        created_by: auth.currentUser.uid
      });
    }
    resetForm();
    scheduleStatus.textContent = wasEditing ? "Zapisano zmiany." : "Dodano harmonogram.";
  } catch (error) {
    scheduleStatus.textContent = `Nie udało się zapisać harmonogramu: ${error.message}`;
  } finally {
    saveScheduleButton.disabled = false;
  }
});

scheduleList.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action][data-id]");
  if (!button) return;
  const schedule = schedules.find(item => item.id === button.dataset.id);
  if (!schedule) return;
  if (button.dataset.action === "calendar") {
    try {
      downloadScheduleCalendar(schedule);
      scheduleStatus.textContent = "Pobrano plik harmonogramu do kalendarza.";
    } catch (error) {
      scheduleStatus.textContent = `Nie udało się wygenerować pliku kalendarza: ${error.message}`;
    }
    return;
  }
  if (!window.healthTrackerPermissions?.canWriteData("pd_schedule")) return;
  if (button.dataset.action === "edit") {
    editSchedule(schedule);
    return;
  }
  if (button.dataset.action !== "delete"
    || !window.confirm(`Usunąć harmonogram od ${formatDate(schedule.effective_from)}?`)) return;
  button.disabled = true;
  try {
    await deleteDoc(doc(db, SCHEDULES_COLLECTION, schedule.id));
    if (editingId === schedule.id) resetForm();
    scheduleStatus.textContent = "Usunięto harmonogram.";
  } catch (error) {
    scheduleStatus.textContent = `Nie udało się usunąć harmonogramu: ${error.message}`;
    button.disabled = false;
  }
});

cancelEditButton.addEventListener("click", resetForm);
document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  if (unsubscribeSchedules) {
    unsubscribeSchedules();
    unsubscribeSchedules = null;
  }
  if (!user) {
    loginSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");
    return;
  }
  const accessMessage = await getAccessMessage(user, db);
  if (auth.currentUser?.uid !== user.uid) return;
  if (accessMessage) {
    setAccessMessage(accessMessage);
    await signOut(auth);
    return;
  }
  setAccessMessage("");
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  const canWrite = window.healthTrackerPermissions.canWriteData("pd_schedule");
  scheduleForm.classList.toggle("hidden", !canWrite);
  document.getElementById("read-only-note").classList.toggle("hidden", canWrite);
  listenForSchedules();
});
