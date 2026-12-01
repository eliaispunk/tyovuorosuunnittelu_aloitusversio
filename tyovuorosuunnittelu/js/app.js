const STORAGE_KEY = "tyovuorosuunnittelu_v4";
const savedData =
  JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") ||
  JSON.parse(localStorage.getItem("tyovuorosuunnittelu_v3") || "null") ||
  JSON.parse(localStorage.getItem("tyovuorosuunnittelu_v2") || "null");
const data = savedData
  ? { ...structuredClone(INITIAL_DATA), ...savedData }
  : {
      ...structuredClone(INITIAL_DATA),
      assignments: [],
      projects: [],
    };
data.absences ||= [];
data.projects ||= [];
data.assignments ||= [];
if (!data.departments.some((d) => d.id === "shared"))
  data.departments.push({
    id: "shared",
    name: "Yhteiset tehtävät",
    minimumStaff: 0,
  });
for (const [id, role] of [
  [12, "Pomo"],
  [13, "Tiiminvetäjä"],
  [14, "Tiiminvetäjä"],
]) {
  const e = data.employees.find((x) => x.id === id);
  if (e) {
    e.role = role;
    e.homeDepartment = "shared";
    e.departments = [...new Set([...e.departments, "shared"])];
  }
}
const legacyDaysOff = data.assignments.filter((a) => a.code === "D");
data.assignments = data.assignments
  .filter((a) => a.code !== "D")
  .map((a) => ({
    ...a,
    segments: Array.isArray(a.segments)
      ? a.segments
      : a.departmentId
        ? [{ departmentId: a.departmentId, start: "08:00", end: "16:00" }]
        : [],
  }));
for (const a of legacyDaysOff)
  if (
    !data.absences.some(
      (x) =>
        x.employeeId === a.employeeId && a.date >= x.start && a.date <= x.end,
    )
  )
    data.absences.push({
      id: a.id,
      employeeId: a.employeeId,
      start: a.date,
      end: a.date,
      kind: "dayOff",
    });
let aiDraft = null;
let editorSegments = [];
const $ = (id) => document.getElementById(id),
  dateInput = $("startDate");
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (v, n) => {
  const d = new Date(v + "T12:00:00");
  d.setDate(d.getDate() + n);
  return iso(d);
};
const dates = () =>
  Array.from({ length: 21 }, (_, i) => addDays(dateInput.value, i));
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
const employee = (id) => data.employees.find((e) => e.id === Number(id));
const department = (id) => data.departments.find((d) => d.id === id);
const dateLabel = (v) =>
  new Date(v + "T12:00:00").toLocaleDateString("fi-FI", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });
const inRange = (v, a, b) => v >= a && v <= b;
const isWeekday = (v) => ![0, 6].includes(new Date(v + "T12:00:00").getDay());
const absenceFor = (id, day) =>
  data.absences.find(
    (a) => a.employeeId === id && inRange(day, a.start, a.end),
  );
const projectFor = (id, day) =>
  data.projects.find(
    (p) => p.employeeId === id && inRange(day, p.start, p.end),
  );
const assignmentFor = (id, day) =>
  data.assignments.find((a) => a.employeeId === id && a.date === day);
const typeNames = { sick: "Sairauspoissaolo", dayOff: "Vapaapäivä" };
function defaultDepartment(e) {
  return (
    e.homeDepartment ||
    (e.departments.includes("shared") ? "shared" : e.departments[0])
  );
}
function ensureDefaultAssignments() {
  let changed = false;
  for (const day of dates()) {
    if (!isWeekday(day)) continue;
    for (const e of data.employees) {
      const existing = assignmentFor(e.id, day),
        unavailable = absenceFor(e.id, day) || projectFor(e.id, day);
      if (unavailable) {
        if (existing) {
          data.assignments = data.assignments.filter((a) => a !== existing);
          changed = true;
        }
        continue;
      }
      const segments = e.role
        ? [{ departmentId: "shared", start: "08:00", end: "16:00" }]
        : [
            {
              departmentId: defaultDepartment(e),
              start: "08:00",
              end: "16:00",
            },
          ];
      if (existing) {
        if (
          e.role &&
          (existing.segments.length !== 1 ||
            existing.segments[0].departmentId !== "shared" ||
            existing.segments[0].start !== "08:00" ||
            existing.segments[0].end !== "16:00")
        ) {
          existing.segments = segments;
          changed = true;
        }
        continue;
      }
      data.assignments.push({
        id: Date.now() + e.id + Number(day.slice(-2)) + data.assignments.length,
        employeeId: e.id,
        date: day,
        segments,
      });
      changed = true;
    }
  }
  if (changed) save();
}
function init() {
  dateInput.value = "2026-12-01";
  for (const id of ["employeeSelect", "absenceEmployee"])
    $(id).innerHTML = data.employees
      .map((e) => `<option value="${e.id}">${e.name}</option>`)
      .join("");
  $("projectEmployeeList").innerHTML = data.employees
    .map(
      (e) =>
        `<label class="project-employee-option"><input type="checkbox" value="${e.id}" /><span>${escapeHtml(e.name)}</span></label>`,
    )
    .join("");
  $("people").innerHTML = data.employees
    .map(
      (e) =>
        `<div class="person"><strong>${e.name}</strong><span>${e.role ? `${e.role} · ` : ""}${e.departments.map((id) => department(id)?.name || id).join(", ")}</span></div>`,
    )
    .join("");
  dateInput.addEventListener("change", () => {
    ensureDefaultAssignments();
    render();
    loadEditor();
  });
  $("employeeSelect").addEventListener("change", loadEditor);
  $("shiftDate").addEventListener("change", loadEditor);
  $("shiftForm").addEventListener("submit", saveDayRecord);
  $("dayStatus").addEventListener("change", toggleDayEditor);
  $("absenceForm").addEventListener("submit", saveAbsence);
  $("closeShiftDialog").addEventListener("click", () =>
    $("shiftDialog").close(),
  );
  $("cancelShiftDialog").addEventListener("click", () =>
    $("shiftDialog").close(),
  );
  $("addSegmentBtn").addEventListener("click", addSegment);
  $("projectForm").addEventListener("submit", saveProject);
  $("openProjectDialog").addEventListener("click", () => {
    $("projectMessage").textContent = "";
    $("projectDialog").showModal();
    $("projectName").focus();
  });
  $("closeProjectDialog").addEventListener("click", () =>
    $("projectDialog").close(),
  );
  $("cancelProjectDialog").addEventListener("click", () =>
    $("projectDialog").close(),
  );
  $("validateBtn").addEventListener("click", validateAndShow);
  $("aiBtn").addEventListener("click", openAiDialog);
  $("closeAiBtn").addEventListener("click", () => $("aiDialog").close());
  $("applyAiBtn").addEventListener("click", applyAiDraft);
  $("shiftDate").value = dateInput.value;
  $("projectStart").value = dateInput.value;
  $("projectEnd").value = addDays(dateInput.value, 20);
  ensureDefaultAssignments();
  render();
  loadEditor();
}
function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
}
function render() {
  const days = dates(),
    header = `<thead><tr><th>Työntekijä</th>${days.map((d) => `<th title="${d}">${dateLabel(d)}</th>`).join("")}</tr></thead>`,
    rows = [];
  for (const dep of data.departments) {
    const people = data.employees.filter(
      (e) => defaultDepartment(e) === dep.id,
    );
    if (!people.length) continue;
    rows.push(
      `<tr><th colspan="22" class="department-row">${dep.name}</th></tr>`,
    );
    for (const e of people) {
      const cells = days
        .map((day) => {
          const a = assignmentFor(e.id, day),
            absence = absenceFor(e.id, day),
            project = projectFor(e.id, day);
          let label = "",
            title = "",
            classes = "empty-day";
          if (absence) {
            label = absence.kind === "sick" ? "SAIRAS" : "VAPAA";
            title = `${typeNames[absence.kind] || "Poissaolo"} · klikkaa muokataksesi`;
            classes = absence.kind;
          } else if (project) {
            label = "PROJEKTI";
            title = `${project.name} · klikkaa muokataksesi`;
            classes = "project";
          } else if (a) {
            label = a.segments
              .map(
                (s) =>
                  `${s.start}–${s.end} ${department(s.departmentId)?.name || s.departmentId}`,
              )
              .join("\\n");
            title = "Klikkaa muokataksesi päivän työjaksoja";
            classes = a.segments.map((s) => `dep-${s.departmentId}`).join(" ");
          } else {
            label = "Ei merkintää";
            title = "Klikkaa lisätäksesi päivän työjakson";
          }
          return `<td><button class="calendar-entry ${classes}" data-edit="${e.id}|${day}" title="${title}">${label}</button></td>`;
        })
        .join("");
      rows.push(
        `<tr><td>${e.name}${e.role ? `<small class="role">${e.role}</small>` : ""}</td>${cells}</tr>`,
      );
    }
  }
  $("scheduleTable").innerHTML = header + `<tbody>${rows.join("")}</tbody>`;
  $("scheduleTable")
    .querySelectorAll("[data-edit]")
    .forEach((b) =>
      b.addEventListener("click", () => {
        const [id, day] = b.dataset.edit.split("|");
        $("employeeSelect").value = id;
        $("shiftDate").value = day;
        loadEditor();
        $("shiftDialog").showModal();
      }),
    );
  $("stats").innerHTML =
    `<div class="stat"><strong>${data.employees.length}</strong><span>Työntekijää</span></div><div class="stat"><strong>${data.assignments.length}</strong><span>Työpäivää aikataulussa</span></div><div class="stat"><strong>21</strong><span>Päivää · 08:00–16:00</span></div>`;
  $("projectsList").innerHTML = data.projects.length
    ? data.projects
        .map(
          (p) =>
            `<li class="project-item"><span><strong>${escapeHtml(p.name)}</strong><br>${escapeHtml(employee(p.employeeId)?.name || "?")} · ${p.start}–${p.end} (kokopäiväinen)</span><span class="project-actions"><button type="button" class="button secondary" data-edit-project="${p.id}">Muokkaa</button><button type="button" class="button danger" data-remove-project="${p.id}">Poista työntekijä</button></span></li>`,
        )
        .join("")
    : `<li class="empty">Ei projektivarauksia.</li>`;
  $("projectsList")
    .querySelectorAll("[data-remove-project]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        const p = data.projects.find(
          (x) => x.id === Number(button.dataset.removeProject),
        );
        if (
          !p ||
          !confirm(
            `Poistetaanko ${employee(p.employeeId)?.name || "työntekijä"} projektista "${p.name}"?`,
          )
        )
          return;
        data.projects = data.projects.filter((x) => x.id !== p.id);
        save();
        ensureDefaultAssignments();
        render();
        loadEditor();
      }),
    );
  $("projectsList")
    .querySelectorAll("[data-edit-project]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        const p = data.projects.find(
          (x) => x.id === Number(button.dataset.editProject),
        );
        if (!p) return;
        const name = prompt("Projektin nimi:", p.name);
        if (name === null) return;
        const start = prompt("Projektin aloituspäivä (VVVV-KK-PP):", p.start);
        if (start === null) return;
        const end = prompt("Projektin päättymispäivä (VVVV-KK-PP):", p.end);
        if (end === null) return;
        if (
          !name.trim() ||
          !/^\\d{4}-\\d{2}-\\d{2}$/.test(start) ||
          !/^\\d{4}-\\d{2}-\\d{2}$/.test(end) ||
          end < start
        ) {
          alert("Tarkista projektin nimi ja päivämäärät.");
          return;
        }
        p.name = name.trim();
        p.start = start;
        p.end = end;
        save();
        ensureDefaultAssignments();
        render();
        loadEditor();
      }),
    );
}
function loadEditor() {
  const id = Number($("employeeSelect").value);
  const day = $("shiftDate").value;
  const a = assignmentFor(id, day);
  const absent = absenceFor(id, day);
  const project = projectFor(id, day);

  editorSegments = (a?.segments || []).map((segment) => ({ ...segment }));
  $("dayStatus").value = absent ? absent.kind : "work";
  $("shiftDialogTitle").textContent =
    `${employee(id)?.name || "Työntekijä"} · ${day}`;

  $("editorNotice").textContent = project
    ? `Tälle päivälle on projektivaraus: ${project.name}. Poista projektivaraus projektiosiosta ennen työpäivän lisäämistä.`
    : absent
      ? `Tälle päivälle on kirjattu ${typeNames[absent.kind] || "poissaolo"}. Voit vaihtaa merkinnän tyypin tästä ikkunasta.`
      : "Valitse työpäivä, sairauspoissaolo tai vapaapäivä.";

  $("formMessage").textContent = "Normaali työpäivä on 08:00–16:00.";
  renderSegments();
  toggleDayEditor();
}

function toggleDayEditor() {
  const isWork = $("dayStatus").value === "work";
  $("workEditorFields").hidden = !isWork;
  $("addSegmentBtn").hidden =
    !isWork || Boolean(employee($("employeeSelect").value)?.role);
}

function renderSegments() {
  const person = employee($("employeeSelect").value);
  const isLeader = Boolean(person?.role);
  $("addSegmentBtn").hidden = isLeader;
  if (isLeader) {
    $("segmentEditor").innerHTML =
      '<p class="muted leadership-note">Koko päivä merkitään Yhteisiin tehtäviin (08:00–16:00). Päivän sisäistä ajankäyttöä tai osastovaihtoja ei kirjata tähän kalenteriin.</p>';
    return;
  }
  const options = data.departments
    .filter((d) => person?.departments.includes(d.id))
    .map((d) => `<option value="${d.id}">${d.name}</option>`)
    .join("");
  $("segmentEditor").innerHTML = editorSegments.length
    ? editorSegments
        .map(
          (s, i) =>
            `<div class="segment-row"><select data-department="${i}" aria-label="Osasto">${options}</select><label>Alkaa<input type="time" value="${s.start}" data-start="${i}" min="08:00" max="16:00" required></label><label>Päättyy<input type="time" value="${s.end}" data-end="${i}" min="08:00" max="16:00" required></label><button type="button" class="button secondary remove-segment" data-remove="${i}" aria-label="Poista jakso">Poista</button></div>`,
        )
        .join("")
    : `<p class="muted">Ei työjaksoja. Lisää jakso palauttaaksesi päivän työajan.</p>`;
  editorSegments.forEach((s, i) => {
    const select = $("segmentEditor").querySelector(`[data-department="${i}"]`);
    if (select) select.value = s.departmentId;
  });
  $("segmentEditor")
    .querySelectorAll("[data-remove]")
    .forEach((b) =>
      b.addEventListener("click", () => {
        readSegmentsFromEditor();
        editorSegments.splice(Number(b.dataset.remove), 1);
        renderSegments();
      }),
    );
}
function readSegmentsFromEditor() {
  editorSegments = editorSegments.map((s, i) => ({
    departmentId:
      $("segmentEditor").querySelector(`[data-department="${i}"]`)?.value ||
      s.departmentId,
    start:
      $("segmentEditor").querySelector(`[data-start="${i}"]`)?.value || s.start,
    end: $("segmentEditor").querySelector(`[data-end="${i}"]`)?.value || s.end,
  }));
}
function addSegment() {
  if (employee($("employeeSelect").value)?.role) return;
  readSegmentsFromEditor();
  if (!editorSegments.length) {
    editorSegments = [
      {
        departmentId: defaultDepartment(employee($("employeeSelect").value)),
        start: "08:00",
        end: "16:00",
      },
    ];
    renderSegments();
    return;
  }
  const idx = editorSegments
    .map((s, i) => ({ i, length: toMinutes(s.end) - toMinutes(s.start) }))
    .sort((a, b) => b.length - a.length)[0];
  if (!idx || idx.length < 120) {
    $("formMessage").textContent =
      "Jakson jakaminen vaatii vähintään kahden tunnin vapaan työjakson.";
    return;
  }
  const current = editorSegments[idx.i],
    mid = fromMinutes(
      toMinutes(current.start) + Math.floor(idx.length / 120) * 60,
    );
  const next = {
    departmentId: current.departmentId,
    start: mid,
    end: current.end,
  };
  current.end = mid;
  editorSegments.push(next);
  renderSegments();
}
function toMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function fromMinutes(n) {
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}
function validateSegments(person, segments) {
  const problems = [],
    sorted = [...segments].sort((a, b) => a.start.localeCompare(b.start));
  if (person.role) {
    if (
      segments.length !== 1 ||
      segments[0].departmentId !== "shared" ||
      segments[0].start !== "08:00" ||
      segments[0].end !== "16:00"
    )
      problems.push(
        `${person.name}: päivä merkitään kokonaan Yhteisiin tehtäviin (08:00–16:00); päivänsisäisiä osastotunteja ei seurata.`,
      );
    return problems;
  }
  for (const s of sorted) {
    if (!person.departments.includes(s.departmentId))
      problems.push(
        `${person.name}: ei kelpoisuutta osastolle ${department(s.departmentId)?.name || s.departmentId}.`,
      );
    if (
      !/^\d\d:\d\d$/.test(s.start) ||
      !/^\d\d:\d\d$/.test(s.end) ||
      toMinutes(s.start) < 480 ||
      toMinutes(s.end) > 960 ||
      toMinutes(s.end) <= toMinutes(s.start)
    )
      problems.push(
        `${person.name}: työjakson pitää olla 08:00–16:00 välissä ja kestää vähintään hetken.`,
      );
  }
  for (let i = 1; i < sorted.length; i++)
    if (sorted[i].start < sorted[i - 1].end)
      problems.push(`${person.name}: osastojaksot menevät päällekkäin.`);
  const total = segments.reduce(
    (n, s) => n + Math.max(0, toMinutes(s.end) - toMinutes(s.start)),
    0,
  );
  if (total !== 480)
    problems.push(
      `${person.name}: työpäivän jaksojen pitää olla yhteensä 8 tuntia (nyt ${total / 60} h).`,
    );
  return problems;
}
function removeAbsenceForDay(employeeId, day) {
  const remaining = [];

  for (const absence of data.absences) {
    if (
      absence.employeeId !== employeeId ||
      !inRange(day, absence.start, absence.end)
    ) {
      remaining.push(absence);
      continue;
    }

    if (absence.start < day) {
      const before = {
        ...absence,
        id: Date.now() + remaining.length,
        end: addDays(day, -1),
      };
      remaining.push(before);
    }

    if (day < absence.end) {
      const after = {
        ...absence,
        id: Date.now() + remaining.length + 1,
        start: addDays(day, 1),
      };
      remaining.push(after);
    }
  }

  data.absences = remaining;
}

function saveDayRecord(ev) {
  ev.preventDefault();

  const id = Number($("employeeSelect").value);
  const day = $("shiftDate").value;
  const person = employee(id);
  const status = $("dayStatus").value;
  const existingProject = projectFor(id, day);

  if (!day || !person) {
    return message("formMessage", "Valitse työntekijä ja päivämäärä.");
  }

  if (existingProject) {
    return message(
      "formMessage",
      "Työntekijällä on tälle päivälle projektivaraus. Poista projektivaraus ensin projektiosiosta.",
    );
  }

  if (status === "sick" || status === "dayOff") {
    const absence = {
      id: Date.now(),
      employeeId: id,
      start: day,
      end: day,
      kind: status,
    };

    removeAbsenceForDay(id, day);
    data.absences.push(absence);
    data.assignments = data.assignments.filter(
      (assignment) =>
        !(assignment.employeeId === id && assignment.date === day),
    );

    save();
    render();
    $("shiftDialog").close();
    return;
  }

  if (!isWeekday(day)) {
    return message(
      "formMessage",
      "Normaalityö kirjataan arkipäiville (ma–pe).",
    );
  }

  readSegmentsFromEditor();

  const segments = person.role
    ? [{ departmentId: "shared", start: "08:00", end: "16:00" }]
    : editorSegments;

  const problems = validateSegments(person, segments);
  if (problems.length) {
    return message("formMessage", problems.join(" "));
  }

  removeAbsenceForDay(id, day);

  const old = assignmentFor(id, day);
  if (old) {
    old.segments = segments;
  } else {
    data.assignments.push({
      id: Date.now(),
      employeeId: id,
      date: day,
      segments,
    });
  }

  save();
  render();
  $("shiftDialog").close();
}

function message(id, text) {
  $(id).textContent = text;
}
function saveAbsence(ev) {
  ev.preventDefault();
  const a = {
    id: Date.now(),
    employeeId: Number($("absenceEmployee").value),
    start: $("absenceStart").value,
    end: $("absenceEnd").value,
    kind: $("absenceType").value,
  };
  if (a.end < a.start)
    return message(
      "absenceMessage",
      "Päättymispäivä ei voi olla ennen alkupäivää.",
    );
  data.absences.push(a);
  data.assignments = data.assignments.filter(
    (x) => x.employeeId !== a.employeeId || !inRange(x.date, a.start, a.end),
  );
  save();
  ensureDefaultAssignments();
  render();
  message(
    "absenceMessage",
    a.kind === "dayOff" ? "Vapaapäivä tallennettu." : "Poissaolo tallennettu.",
  );
}
function saveProject(ev) {
  ev.preventDefault();
  const name = $("projectName").value.trim(),
    start = $("projectStart").value,
    end = $("projectEnd").value,
    employeeIds = Array.from(
      $("projectEmployeeList").querySelectorAll(
        'input[type="checkbox"]:checked',
      ),
      (input) => Number(input.value),
    );
  if (!name || !start || !end || end < start)
    return message("projectMessage", "Anna nimi ja kelvollinen aikaväli.");
  if (!employeeIds.length)
    return message(
      "projectMessage",
      "Valitse vähintään yksi projektiin osallistuva henkilö.",
    );
  const nextId = Math.max(
    Date.now(),
    ...data.projects.map((p) => Number(p.id) || 0).map((id) => id + 1),
  );
  const projects = employeeIds.map((employeeId, index) => {
    const projectDepartmentId =
      employee(employeeId)?.departments.find((id) => id !== "shared") ||
      "shared";
    return {
      id: nextId + index,
      name,
      employeeId,
      departmentId: projectDepartmentId,
      start,
      end,
    };
  });
  data.projects.push(...projects);
  data.assignments = data.assignments.filter(
    (a) => !employeeIds.includes(a.employeeId) || !inRange(a.date, start, end),
  );
  save();
  ensureDefaultAssignments();
  render();
  $("projectName").value = "";
  $("projectEmployeeList")
    .querySelectorAll('input[type="checkbox"]')
    .forEach((input) => {
      input.checked = false;
    });
  message(
    "projectMessage",
    `Projektivaraus tallennettu ${employeeIds.length} henkilölle. Voit luoda samasta ikkunasta seuraavan projektin.`,
  );
  $("projectName").focus();
}
function validate() {
  const issues = [],
    period = dates();
  for (const day of period) {
    if (!isWeekday(day)) continue;
    for (const e of data.employees) {
      if (absenceFor(e.id, day) || projectFor(e.id, day)) continue;
      const a = assignmentFor(e.id, day);
      if (!a) {
        issues.push({
          type: "error",
          text: `${e.name}: työpäivä puuttuu (${day}).`,
        });
        continue;
      }
      for (const text of validateSegments(e, a.segments))
        issues.push({ type: "error", text: `${day}: ${text}` });
    }
    const boundaries = new Set([480, 960]);
    for (const a of data.assignments.filter((x) => x.date === day))
      for (const s of a.segments) {
        boundaries.add(toMinutes(s.start));
        boundaries.add(toMinutes(s.end));
      }
    const points = [...boundaries].sort((a, b) => a - b);
    for (let i = 0; i < points.length - 1; i++) {
      const minute = (points[i] + points[i + 1]) / 2;
      for (const dep of data.departments) {
        if (!dep.minimumStaff) continue;
        let count = 0;
        for (const a of data.assignments.filter((x) => x.date === day)) {
          const person = employee(a.employeeId);
          if (
            !person?.departments.includes(dep.id) ||
            absenceFor(a.employeeId, day) ||
            projectFor(a.employeeId, day)
          )
            continue;
          if (
            a.segments.some(
              (s) =>
                s.departmentId === dep.id &&
                toMinutes(s.start) <= minute &&
                minute < toMinutes(s.end),
            )
          )
            count++;
        }
        if (count < dep.minimumStaff)
          issues.push({
            type: "warning",
            text: `${day} ${fromMinutes(points[i])}–${fromMinutes(points[i + 1])}: ${dep.name}, samanaikaisesti ${count}/${dep.minimumStaff}.`,
          });
      }
    }
  }
  for (const a of data.assignments) {
    const e = employee(a.employeeId);
    if (!e)
      issues.push({
        type: "error",
        text: `Tuntematon työntekijä (${a.date}).`,
      });
    else if (
      absenceFor(a.employeeId, a.date) ||
      projectFor(a.employeeId, a.date)
    )
      issues.push({
        type: "error",
        text: `${e.name}: työjakso osuu poissaoloon tai projektivaraukseen (${a.date}).`,
      });
  }
  for (let i = 0; i < data.projects.length; i++) {
    const p = data.projects[i],
      e = employee(p.employeeId);
    if (p.end < p.start)
      issues.push({
        type: "error",
        text: `${p.name}: virheellinen projektiaika.`,
      });
    for (const other of data.projects.slice(i + 1))
      if (
        other.employeeId === p.employeeId &&
        p.start <= other.end &&
        other.start <= p.end
      )
        issues.push({
          type: "error",
          text: `${e?.name || "Työntekijä"}: päällekkäiset projektivaraukset (${p.name}, ${other.name}).`,
        });
    for (const a of data.absences)
      if (a.employeeId === p.employeeId && p.start <= a.end && a.start <= p.end)
        issues.push({
          type: "error",
          text: `${e?.name || "Työntekijä"}: projekti ${p.name} osuu poissaoloon.`,
        });
  }
  return issues;
}
function validateAndShow() {
  const issues = validate();
  $("issueCount").textContent = issues.length
    ? `${issues.length} havaintoa`
    : "Ei havaintoja";
  $("issues").innerHTML = issues.length
    ? issues.map((i) => `<li class="issue-${i.type}">${i.text}</li>`).join("")
    : `<li class="empty">Tarkistus valmis: ongelmia ei löytynyt.</li>`;
}
async function openAiDialog() {
  $("aiDialog").showModal();
  $("aiStatus").textContent = "Muodostetaan kokonaista työpäiväsuunnitelmaa...";
  $("aiOutput").textContent = "Odota hetki.";
  $("applyAiBtn").disabled = true;
  aiDraft = null;
  try {
    const response = await fetch("api/generate.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dates: dates(),
        departments: data.departments,
        employees: data.employees,
        absences: data.absences,
        projects: data.projects,
        existingAssignments: data.assignments,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "API-pyyntö epäonnistui.");
    if (!Array.isArray(result.assignments))
      throw Error("AI-vastaus ei sisältänyt ehdotusta.");
    aiDraft = result;
    const unfilled = Array.isArray(result.unfilled) ? result.unfilled : [];
    const counts = {};
    result.assignments.forEach((a) =>
      [...new Set((a.segments || []).map((s) => s.departmentId))].forEach(
        (id) => (counts[id] = (counts[id] || 0) + 1),
      ),
    );
    $("aiStatus").textContent =
      `Ehdotus valmis: ${result.assignments.length} työntekijäpäivää. Tarkista muutokset ennen hyväksymistä.`;
    $("aiSummary").innerHTML =
      `<div class="ai-metrics"><div class="ai-metric"><strong>${result.assignments.length}</strong><span>Työntekijäpäivää</span></div><div class="ai-metric"><strong>${unfilled.length}</strong><span>Täyttämätöntä tarvetta</span></div></div><h3>Ehdotetut sijoitukset</h3><ul class="ai-departments">${
        Object.entries(counts)
          .map(
            ([id, count]) =>
              `<li><i class="department-dot dep-dot-${escapeHtml(id)}"></i>${escapeHtml(department(id)?.name || id)}<strong>${count}</strong></li>`,
          )
          .join("") || "<li>Ei uusia sijoituksia.</li>"
      }</ul>${unfilled.length ? `<div class="ai-warning"><strong>Täyttämättömät tarpeet</strong><ul>${unfilled.map((x) => `<li>${escapeHtml(typeof x === "string" ? x : JSON.stringify(x))}</li>`).join("")}</ul></div>` : ""}${Array.isArray(result.notes) && result.notes.length ? `<div class="ai-notes"><strong>AI:n perustelut</strong><ul>${result.notes.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul></div>` : ""}<p class="ai-footnote">Ehdotusta ei ole vielä tallennettu. Hyväksyminen suorittaa sovelluksen omat tarkistukset.</p>`;
    $("aiOutput").textContent = "";
    $("applyAiBtn").disabled = false;
  } catch (e) {
    $("aiStatus").textContent = "Ehdotuksen muodostaminen epäonnistui.";
    $("aiSummary").innerHTML =
      `<div class="ai-warning">${escapeHtml(e.message)}<br><small>Tarkista PHP-palvelin ja OPENAI_API_KEY.</small></div>`;
    $("aiOutput").textContent = "";
  }
}
function applyAiDraft() {
  if (!aiDraft) return;
  const period = new Set(dates()),
    next = data.assignments.filter((a) => !period.has(a.date)),
    seen = new Set(),
    errors = [];
  for (const a of aiDraft.assignments) {
    const id = Number(a.employeeId),
      e = employee(id),
      key = `${id}|${a.date}`;
    if (
      !e ||
      !period.has(a.date) ||
      !isWeekday(a.date) ||
      seen.has(key) ||
      !Array.isArray(a.segments)
    ) {
      errors.push(`Virheellinen tai kahdentunut työntekijäpäivä: ${key}`);
      continue;
    }
    seen.add(key);
    for (const text of validateSegments(e, a.segments))
      errors.push(`${a.date}: ${text}`);
    next.push({
      id: Date.now() + next.length,
      employeeId: id,
      date: a.date,
      segments: a.segments,
    });
  }
  for (const day of period)
    if (isWeekday(day))
      for (const e of data.employees)
        if (
          !absenceFor(e.id, day) &&
          !projectFor(e.id, day) &&
          !seen.has(`${e.id}|${day}`)
        )
          errors.push(`${e.name}: ehdotuksesta puuttuu työpäivä ${day}.`);
  if (errors.length) {
    $("aiStatus").textContent = "Ehdotus ei läpäissyt tarkistusta.";
    $("aiSummary").innerHTML =
      `<div class="ai-warning"><strong>Ehdotus ei kelpaa</strong><ul>${errors.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul></div>`;
    $("aiOutput").textContent = "";
    return;
  }
  const prev = data.assignments;
  data.assignments = next;
  const issues = validate();
  if (issues.length) {
    data.assignments = prev;
    $("aiStatus").textContent =
      "Ehdotus hylättiin deterministisessä validoinnissa.";
    $("aiSummary").innerHTML =
      `<div class="ai-warning"><strong>Ehdotus hylättiin tarkistuksessa</strong><ul>${issues.map((i) => `<li>${escapeHtml(i.text)}</li>`).join("")}</ul></div>`;
    $("aiOutput").textContent = "";
    return;
  }
  save();
  render();
  loadEditor();
  $("aiStatus").textContent = "Koko ehdotus hyväksyttiin ja tallennettiin.";
  $("applyAiBtn").disabled = true;
}
init();
