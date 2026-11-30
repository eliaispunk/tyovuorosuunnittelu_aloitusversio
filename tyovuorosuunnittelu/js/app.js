const STORAGE_KEY = "tyovuorosuunnittelu_v3";
const savedData =
  JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") ||
  JSON.parse(localStorage.getItem("tyovuorosuunnittelu_v2") || "null");
const data = savedData
  ? { ...structuredClone(INITIAL_DATA), ...savedData }
  : {
      ...structuredClone(INITIAL_DATA),
      assignments: [],
      projects: [],
      overtime: [],
    };
data.absences ||= [];
data.projects ||= [];
data.overtime ||= [];
data.assignments ||= [];
// Muunna vanhat A/B/C-merkinnät normaalityöksi ja D-merkintä vapaapäiväksi.
const legacyDaysOff = data.assignments.filter((a) => a.code === "D");
data.assignments = data.assignments
  .filter((a) => a.code !== "D")
  .map((a) => ({ ...a, type: a.type || "work", code: undefined }));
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
      hoursUsed: 8,
    });
let aiDraft = null;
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
const inRange = (date, start, end) => date >= start && date <= end;
const kindLabel = {
  work: "Osastotyö",
  project: "Projekti",
  sick: "Sairauspoissaolo",
  dayOff: "Vapaapäivä",
};
function init() {
  dateInput.value = "2026-12-01";
  $("employeeSelect").innerHTML = data.employees
    .map((e) => `<option value="${e.id}">${e.name}</option>`)
    .join("");
  $("departmentSelect").innerHTML = data.departments
    .map((d) => `<option value="${d.id}">${d.name}</option>`)
    .join("");
  $("absenceEmployee").innerHTML = data.employees
    .map((e) => `<option value="${e.id}">${e.name}</option>`)
    .join("");
  $("projectEmployee").innerHTML = data.employees
    .map((e) => `<option value="${e.id}">${e.name}</option>`)
    .join("");
  $("overtimeEmployee").innerHTML = data.employees
    .map((e) => `<option value="${e.id}">${e.name}</option>`)
    .join("");
  $("projectDepartment").innerHTML = data.departments
    .map((d) => `<option value="${d.id}">${d.name}</option>`)
    .join("");
  $("people").innerHTML = data.employees
    .map(
      (e) =>
        `<div class="person"><strong>${e.name}</strong><span>${e.departments.map((id) => department(id).name).join(", ")}</span></div>`,
    )
    .join("");
  dateInput.addEventListener("change", render);
  $("shiftForm").addEventListener("submit", saveAssignment);
  $("absenceForm").addEventListener("submit", saveAbsence);
  $("projectForm").addEventListener("submit", saveProject);
  $("overtimeForm").addEventListener("submit", saveOvertime);
  $("validateBtn").addEventListener("click", validateAndShow);
  $("aiBtn").addEventListener("click", openAiDialog);
  $("closeAiBtn").addEventListener("click", () => $("aiDialog").close());
  $("applyAiBtn").addEventListener("click", applyAiDraft);
  $("shiftDate").value = dateInput.value;
  $("absenceStart").value = dateInput.value;
  $("absenceEnd").value = dateInput.value;
  $("projectStart").value = dateInput.value;
  $("projectEnd").value = addDays(dateInput.value, 20);
  render();
}
function recordFor(emp, day) {
  return (
    data.assignments.find((a) => a.employeeId === emp && a.date === day) ||
    data.absences.find(
      (a) => a.employeeId === emp && inRange(day, a.start, a.end),
    )
  );
}
function render() {
  const days = dates();
  const header = `<thead><tr><th>Työntekijä</th>${days.map((d) => `<th title="${d}">${dateLabel(d)}</th>`).join("")}</tr></thead>`;
  const rows = [];
  for (const dep of data.departments) {
    rows.push(
      `<tr><th colspan="22" class="department-row">${dep.name}</th></tr>`,
    );
    for (const e of data.employees.filter((x) =>
      x.departments.includes(dep.id),
    )) {
      const cells = days
        .map((day) => {
          const a = recordFor(e.id, day);
          if (!a)
            return `<td><button data-add="${e.id}|${day}|${dep.id}" title="Lisää osastotyö">＋</button></td>`;
          const type = a.type || a.kind;
          const label =
            type === "work"
              ? "08–16"
              : type === "project"
                ? "PROJ"
                : type === "sick"
                  ? "SAIRAS"
                  : "VAPAA";
          return `<td><span class="${type}" title="${kindLabel[type] || ""}">${label}</span></td>`;
        })
        .join("");
      rows.push(`<tr><td>${e.name}</td>${cells}</tr>`);
    }
  }
  $("scheduleTable").innerHTML = header + `<tbody>${rows.join("")}</tbody>`;
  $("scheduleTable")
    .querySelectorAll("[data-add]")
    .forEach((b) =>
      b.addEventListener("click", () => {
        const [emp, day, dep] = b.dataset.add.split("|");
        $("employeeSelect").value = emp;
        $("shiftDate").value = day;
        $("departmentSelect").value = dep;
      }),
    );
  $("stats").innerHTML =
    `<div class="stat"><strong>${data.employees.length}</strong><span>Työntekijää</span></div><div class="stat"><strong>${data.assignments.length + data.absences.length}</strong><span>Aikataulumerkintää</span></div><div class="stat"><strong>21</strong><span>Päivää · 08:00–16:00</span></div>`;
  $("projectsList").innerHTML = data.projects.length
    ? data.projects
        .map(
          (p) =>
            `<li>${p.name}: ${employee(p.employeeId)?.name || "?"} · ${p.start}–${p.end} (kokopäiväinen)</li>`,
        )
        .join("")
    : `<li class="empty">Ei projektivarauksia.</li>`;
  $("overtimeList").innerHTML = data.employees
    .map((e) => {
      const earned = data.overtime
        .filter((x) => x.employeeId === e.id)
        .reduce((sum, x) => sum + x.hours, 0);
      return `<li>${e.name}: ${earned} h vapaata</li>`;
    })
    .join("");
}
function showMessage(id, text) {
  $(id).textContent = text;
}
function saveAssignment(ev) {
  ev.preventDefault();
  const employeeId = Number($("employeeSelect").value),
    date = $("shiftDate").value,
    departmentId = $("departmentSelect").value;
  if ([0, 6].includes(new Date(date + "T12:00:00").getDay())) {
    showMessage(
      "formMessage",
      "Normaalityö kirjataan arkipäiville (ma–pe).",
      "formMessage",
    );
    return;
  }
  if (!employee(employeeId)?.departments.includes(departmentId)) {
    showMessage(
      "formMessage",
      "Virhe: työntekijä ei voi työskennellä tällä osastolla.",
    );
    return;
  }
  const old = data.assignments.find(
    (a) => a.employeeId === employeeId && a.date === date,
  );
  if (old) {
    old.departmentId = departmentId;
    old.type = "work";
  } else
    data.assignments.push({
      id: Date.now(),
      employeeId,
      departmentId,
      date,
      type: "work",
    });
  save();
  render();
  showMessage(
    "formMessage",
    "Työpäivä tallennettu (08:00–16:00).",
    "formMessage",
  );
}
function saveAbsence(ev) {
  ev.preventDefault();
  const absence = {
    id: Date.now(),
    employeeId: Number($("absenceEmployee").value),
    start: $("absenceStart").value,
    end: $("absenceEnd").value,
    kind: $("absenceType").value,
  };
  if (absence.end < absence.start)
    return showMessage(
      "absenceMessage",
      "Päättymispäivä ei voi olla ennen alkupäivää.",
    );
  if (absence.kind === "dayOff") {
    let used = 0;
    for (let d = absence.start; d <= absence.end; d = addDays(d, 1))
      if (![0, 6].includes(new Date(d + "T12:00:00").getDay())) used += 8;
    absence.hoursUsed = used;
  }
  data.absences.push(absence);
  save();
  render();
  showMessage(
    "absenceMessage",
    absence.hoursUsed
      ? `Vapaapäivä tallennettu; saldoa käytettiin ${absence.hoursUsed} h.`
      : "Poissaolo tallennettu.",
  );
}
function saveProject(ev) {
  ev.preventDefault();
  const p = {
    id: Date.now(),
    name: $("projectName").value.trim(),
    employeeId: Number($("projectEmployee").value),
    departmentId: $("projectDepartment").value,
    start: $("projectStart").value,
    end: $("projectEnd").value,
  };
  if (!p.name || p.end < p.start)
    return showMessage("projectMessage", "Anna nimi ja kelvollinen aikaväli.");
  data.projects.push(p);
  for (const day of dates().filter((d) => inRange(d, p.start, p.end)))
    data.assignments = data.assignments.filter(
      (a) => !(a.employeeId === p.employeeId && a.date === day),
    );
  save();
  render();
  showMessage("projectMessage", "Kokopäiväinen projektivaraus tallennettu.");
}
function saveOvertime(ev) {
  ev.preventDefault();
  const hours = Number($("overtimeHours").value);
  if (!Number.isFinite(hours) || hours <= 0)
    return showMessage("overtimeMessage", "Anna positiivinen tuntimäärä.");
  data.overtime.push({
    id: Date.now(),
    employeeId: Number($("overtimeEmployee").value),
    date: $("overtimeDate").value,
    hours,
  });
  save();
  render();
  showMessage(
    "overtimeMessage",
    `${hours} ylityötuntia kirjattu 1:1 vapaatunneiksi.`,
  );
}
function validate() {
  const issues = [],
    period = dates();
  for (const a of data.assignments) {
    const p = employee(a.employeeId);
    if (!p) {
      issues.push({
        type: "error",
        text: `Tuntematon työntekijä (${a.date}).`,
      });
      continue;
    }
    if (!p.departments.includes(a.departmentId))
      issues.push({
        type: "error",
        text: `${p.name}: ei kelpoisuutta osastolle ${department(a.departmentId)?.name || a.departmentId} (${a.date}).`,
      });
    const abs = data.absences.find(
      (x) => x.employeeId === a.employeeId && inRange(a.date, x.start, x.end),
    );
    if (abs)
      issues.push({
        type: "error",
        text: `${p.name}: työ ja poissaolo osuvat samalle päivälle (${a.date}).`,
      });
    const project = data.projects.find(
      (x) => x.employeeId === a.employeeId && inRange(a.date, x.start, x.end),
    );
    if (project)
      issues.push({
        type: "error",
        text: `${p.name}: osastotyö ja projektivaraus menevät päällekkäin (${a.date}).`,
      });
  }
  for (const a of data.absences)
    if (a.end < a.start)
      issues.push({
        type: "error",
        text: `Virheellinen poissaoloaika: ${a.start}–${a.end}.`,
      });
  for (const e of data.employees) {
    const earned = data.overtime
      .filter((x) => x.employeeId === e.id)
      .reduce((sum, x) => sum + Number(x.hours || 0), 0);
    const used = data.absences
      .filter((x) => x.employeeId === e.id && x.kind === "dayOff")
      .reduce((sum, x) => sum + Number(x.hoursUsed || 0), 0);
    if (used > earned)
      issues.push({
        type: "error",
        text: `${e.name}: vapaasaldo alittaa nollan (${earned} h kertynyt, ${used} h käytetty).`,
      });
  }
  for (let i = 0; i < data.projects.length; i++) {
    const p = data.projects[i];
    if (p.end < p.start)
      issues.push({
        type: "error",
        text: `${p.name}: virheellinen projektiaika.`,
      });
    const emp = employee(p.employeeId);
    if (!emp?.departments.includes(p.departmentId))
      issues.push({
        type: "error",
        text: `${p.name}: työntekijä ei ole kelpoinen projektiosastolle.`,
      });
    for (const other of data.projects.slice(i + 1))
      if (
        other.employeeId === p.employeeId &&
        p.start <= other.end &&
        other.start <= p.end
      )
        issues.push({
          type: "error",
          text: `${emp?.name || "Työntekijä"}: päällekkäiset projektivaraukset (${p.name}, ${other.name}).`,
        });
    for (const a of data.absences)
      if (a.employeeId === p.employeeId && p.start <= a.end && a.start <= p.end)
        issues.push({
          type: "error",
          text: `${emp?.name || "Työntekijä"}: projekti ${p.name} osuu poissaoloon.`,
        });
  }
  for (const day of period) {
    if ([0, 6].includes(new Date(day + "T12:00:00").getDay())) continue;
    for (const dep of data.departments) {
      let count = 0;
      for (const e of data.employees.filter((e) =>
        e.departments.includes(dep.id),
      )) {
        const project = data.projects.some(
          (p) => p.employeeId === e.id && inRange(day, p.start, p.end),
        );
        const absent = data.absences.some(
          (a) => a.employeeId === e.id && inRange(day, a.start, a.end),
        );
        const work = data.assignments.some(
          (a) =>
            a.employeeId === e.id &&
            a.date === day &&
            a.departmentId === dep.id &&
            a.type === "work",
        );
        if (!project && !absent && work) count++;
      }
      if (count < Number(dep.minimumStaff || 4))
        issues.push({
          type: "warning",
          text: `${day}: ${dep.name}, samanaikaisesti ${count}/${dep.minimumStaff || 4} työntekijää (08:00–16:00).`,
        });
    }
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
  $("aiStatus").textContent = "Muodostetaan ehdotusta...";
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
        overtime: data.overtime,
        existingAssignments: data.assignments,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || "API-pyyntö epäonnistui.");
    if (!Array.isArray(result.assignments))
      throw Error("AI-vastaus ei sisältänyt ehdotusta.");
    aiDraft = result;
    $("aiStatus").textContent =
      `Ehdotus: ${result.assignments.length} työpäivää. Tarkista ja hyväksy erikseen.`;
    $("aiOutput").textContent = JSON.stringify(result, null, 2);
    $("applyAiBtn").disabled = false;
  } catch (e) {
    $("aiStatus").textContent = "Ehdotuksen muodostaminen epäonnistui.";
    $("aiOutput").textContent =
      e.message + "\n\nTarkista Apache/PHP ja OPENAI_API_KEY.";
  }
}
function applyAiDraft() {
  if (!aiDraft) return;
  const period = new Set(dates()),
    draft = [],
    errors = [];
  for (const a of aiDraft.assignments) {
    const id = Number(a.employeeId),
      p = employee(id),
      dep = department(a.departmentId);
    if (
      !p ||
      !dep ||
      !period.has(a.date) ||
      [0, 6].includes(new Date(a.date + "T12:00:00").getDay()) ||
      !p.departments.includes(a.departmentId)
    ) {
      errors.push(
        `Virheellinen työntekijä, osasto tai päivä: ${JSON.stringify(a)}`,
      );
      continue;
    }
    if (
      data.absences.some(
        (x) => x.employeeId === id && inRange(a.date, x.start, x.end),
      ) ||
      data.projects.some(
        (x) => x.employeeId === id && inRange(a.date, x.start, x.end),
      )
    ) {
      errors.push(`${p.name} ei ole käytettävissä ${a.date}.`);
      continue;
    }
    if (
      draft.some((x) => x.employeeId === id && x.date === a.date) ||
      data.assignments.some((x) => x.employeeId === id && x.date === a.date)
    ) {
      errors.push(
        `${p.name}: työ on jo tallennettu samalle päivälle (${a.date}).`,
      );
      continue;
    }
    draft.push({
      employeeId: id,
      departmentId: a.departmentId,
      date: a.date,
      type: "work",
    });
  }
  if (errors.length) {
    $("aiStatus").textContent =
      "Ehdotus hylättiin deterministisessä tarkistuksessa.";
    $("aiOutput").textContent =
      errors.join("\n") + "\n\nTarkista ehdotus ja luo uusi.";
    return;
  }
  const prev = data.assignments;
  data.assignments = prev.concat(
    draft.map((a, i) => ({ ...a, id: Date.now() + i })),
  );
  const hard = validate().filter((i) => i.type === "error");
  if (hard.length) {
    data.assignments = prev;
    $("aiStatus").textContent =
      "Ehdotus hylättiin: validointi havaitsi sääntörikkomuksia.";
    $("aiOutput").textContent = hard.map((i) => i.text).join("\n");
    return;
  }
  save();
  render();
  validateAndShow();
  $("aiStatus").textContent =
    `Ehdotus hyväksyttiin ja tallennettiin (${draft.length} työpäivää).`;
  $("applyAiBtn").disabled = true;
}
init();
