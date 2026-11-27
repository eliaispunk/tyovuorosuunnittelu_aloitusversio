const STORAGE_KEY = "tyovuorosuunnittelu_v1";
const data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
  ...structuredClone(INITIAL_DATA),
  assignments: [],
};
let editingId = null;

const $ = (id) => document.getElementById(id);
const dateInput = $("startDate");
const iso = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const addDays = (value, n) => {
  const d = new Date(value + "T12:00:00");
  d.setDate(d.getDate() + n);
  return iso(d);
};
const dates = () =>
  Array.from({ length: 21 }, (_, i) => addDays(dateInput.value, i));
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
const employee = (id) => data.employees.find((e) => e.id === Number(id));
const department = (id) => data.departments.find((d) => d.id === id);
const shift = (code) => data.shifts[code];
const dateLabel = (value) =>
  new Date(value + "T12:00:00").toLocaleDateString("fi-FI", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });

function init() {
  dateInput.value = "2026-12-01";
  $("employeeSelect").innerHTML = data.employees
    .map((e) => `<option value="${e.id}">${e.name}</option>`)
    .join("");
  $("departmentSelect").innerHTML = data.departments
    .map((d) => `<option value="${d.id}">${d.name}</option>`)
    .join("");
  $("shiftCodeSelect").innerHTML = Object.entries(data.shifts)
    .map(([code, s]) => `<option value="${code}">${code} – ${s.name}</option>`)
    .join("");
  $("legend").innerHTML = Object.entries(data.shifts)
    .map(([code, s]) => `<span class="pill ${code}">${code}: ${s.name}</span>`)
    .join("");
  $("people").innerHTML = data.employees
    .map(
      (e) =>
        `<div class="person"><strong>${e.name}</strong><span>${e.departments.map((id) => department(id).name).join(", ")}</span></div>`,
    )
    .join("");
  dateInput.addEventListener("change", render);
  $("shiftForm").addEventListener("submit", saveAssignment);
  $("clearFormBtn").addEventListener("click", clearForm);
  $("validateBtn").addEventListener("click", validateAndShow);
  $("aiBtn").addEventListener("click", openAiDialog);
  $("closeAiBtn").addEventListener("click", () => $("aiDialog").close());
  $("shiftDate").value = dateInput.value;
  render();
}

function render() {
  const days = dates();
  const html = [
    `<thead><tr><th>Työntekijä</th>${days.map((d) => `<th title="${d}">${dateLabel(d)}</th>`).join("")}</tr></thead>`,
    `<tbody>${data.departments
      .map((dep) => {
        const people = data.employees.filter((e) =>
          e.departments.includes(dep.id),
        );
        return (
          `<tr><th colspan="22" class="department-row">${dep.name}</th></tr>` +
          people
            .map(
              (e) =>
                `<tr><td>${e.name}</td>${days
                  .map((day) => {
                    const a = data.assignments.find(
                      (x) => x.employeeId === e.id && x.date === day,
                    );
                    return `<td>${a ? `<button class="${a.code}" data-assignment="${a.id}" title="${dep.name}">${a.code}</button>` : `<button data-add="${e.id}|${day}|${dep.id}" title="Lisää vuoro">＋</button>`}</td>`;
                  })
                  .join("")}</tr>`,
            )
            .join("")
        );
      })
      .join("")}</tbody>`,
  ].join("");
  $("scheduleTable").innerHTML = html;
  $("scheduleTable")
    .querySelectorAll("[data-add]")
    .forEach((btn) =>
      btn.addEventListener("click", () => {
        const [emp, day, dep] = btn.dataset.add.split("|");
        $("employeeSelect").value = emp;
        $("shiftDate").value = day;
        $("departmentSelect").value = dep;
        $("shiftCodeSelect").value = "A";
        $("formMessage").textContent = "Valitse vuorokoodi ja tallenna.";
      }),
    );
  $("scheduleTable")
    .querySelectorAll("[data-assignment]")
    .forEach((btn) =>
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.assignment);
        const a = data.assignments.find((x) => x.id === id);
        if (
          confirm(
            `${employee(a.employeeId).name}: ${a.date}, ${a.code}. Poistetaanko vuoro?`,
          )
        ) {
          data.assignments = data.assignments.filter((x) => x.id !== id);
          save();
          render();
        }
      }),
    );
  $("stats").innerHTML = `
    <div class="stat"><strong>${data.employees.length}</strong><span>Työntekijää</span></div>
    <div class="stat"><strong>${data.assignments.length}</strong><span>Työvuoromerkintää</span></div>
    <div class="stat"><strong>21</strong><span>Päivää suunnittelussa</span></div>`;
}

function saveAssignment(event) {
  event.preventDefault();
  const employeeId = Number($("employeeSelect").value);
  const date = $("shiftDate").value,
    departmentId = $("departmentSelect").value,
    code = $("shiftCodeSelect").value;
  const person = employee(employeeId);
  if (!person.departments.includes(departmentId)) {
    $("formMessage").textContent =
      "Virhe: työntekijä ei voi työskennellä tällä osastolla.";
    return;
  }
  const existing = data.assignments.find(
    (a) => a.employeeId === employeeId && a.date === date,
  );
  if (existing) {
    existing.departmentId = departmentId;
    existing.code = code;
  } else
    data.assignments.push({
      id: Date.now(),
      employeeId,
      departmentId,
      date,
      code,
    });
  save();
  render();
  $("formMessage").textContent = "Vuoro tallennettu.";
}

function clearForm() {
  $("shiftForm").reset();
  $("shiftDate").value = dateInput.value;
  $("formMessage").textContent = "Valitse tiedot ja tallenna vuoro.";
}

function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}
function intervalFor(a) {
  const s = shift(a.code);
  if (!s.start) return null;
  const start = new Date(`${a.date}T${s.start}:00`);
  const end = new Date(`${a.date}T${s.end}:00`);
  if (end <= start) end.setDate(end.getDate() + 1);
  return [start, end];
}

function validate() {
  const issues = [];
  for (const a of data.assignments) {
    const person = employee(a.employeeId),
      s = shift(a.code);
    if (!person.departments.includes(a.departmentId))
      issues.push({
        type: "error",
        text: `${person.name}: ei työskentelyoikeutta osastolle ${department(a.departmentId).name} (${a.date}).`,
      });
    if (
      data.absences.some(
        (x) =>
          x.employeeId === a.employeeId && a.date >= x.start && a.date <= x.end,
      )
    )
      issues.push({
        type: "error",
        text: `${person.name}: vuoro ${a.date} osuu poissaoloon.`,
      });
    if (s.start) {
      const [start, end] = intervalFor(a);
      for (const b of data.assignments) {
        if (
          b.id <= a.id ||
          b.employeeId !== a.employeeId ||
          !shift(b.code).start
        )
          continue;
        const [bStart, bEnd] = intervalFor(b);
        if (intervalsOverlap(start, end, bStart, bEnd))
          issues.push({
            type: "error",
            text: `${person.name}: päällekkäiset vuorot ${a.date} (${a.code}) ja ${b.date} (${b.code}).`,
          });
      }
    }
  }
  // Miehitys lasketaan vuoron aloituspäivän ja koodin perusteella.
  for (const day of dates())
    for (const dep of data.departments)
      for (const [code, needed] of Object.entries(dep.requirements)) {
        const actual = data.assignments.filter(
          (a) => a.date === day && a.departmentId === dep.id && a.code === code,
        ).length;
        if (actual < needed)
          issues.push({
            type: "warning",
            text: `${day}: ${dep.name}, ${code}-vuoroja ${actual}/${needed} (vaje ${needed - actual}).`,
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

function openAiDialog() {
  $("aiStatus").textContent =
    "API-yhteyttä ei ole vielä määritelty. Seuraavaksi lisätään palvelinpuolen API-välitys, jotta salainen API-avain ei paljastu selaimelle.";
  $("aiOutput").textContent =
    "Tämänhetkinen versio sisältää kalenterin ja sääntötarkistukset. AI-ehdotus toteutetaan seuraavassa vaiheessa.";
  $("aiDialog").showModal();
}

init();
