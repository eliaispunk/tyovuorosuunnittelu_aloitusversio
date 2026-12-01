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
data.departments ||= [];
data.employees ||= [];
const legacyProjectGroups = new Map();
for (const project of data.projects) {
  if (
    project.groupId !== undefined &&
    project.groupId !== null &&
    project.groupId !== ""
  )
    continue;
  const key = JSON.stringify([project.name, project.start, project.end]);
  if (!legacyProjectGroups.has(key))
    legacyProjectGroups.set(key, `legacy-${project.id}`);
  project.groupId = legacyProjectGroups.get(key);
}
for (const defaultDepartment of INITIAL_DATA.departments) {
  const department = data.departments.find(
    (item) => item.id === defaultDepartment.id,
  );
  if (!department) {
    data.departments.push(structuredClone(defaultDepartment));
    continue;
  }
  department.minimumStaff = defaultDepartment.minimumStaff;
}
for (const defaultEmployee of INITIAL_DATA.employees) {
  const existing = data.employees.find(
    (person) => Number(person.id) === defaultEmployee.id,
  );
  if (!existing) {
    data.employees.push(structuredClone(defaultEmployee));
    continue;
  }
  existing.departments ||= [];
  existing.skills = [
    ...new Set([
      ...(Array.isArray(existing.skills) ? existing.skills : []),
      ...(defaultEmployee.skills || []),
    ]),
  ];
}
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
let projectProposalSignature = null;
let projectReasons = new Map();
let projectRequestPending = false;
let projectRequestId = 0;
const PROJECT_STAFFING_FLOORS = { internal: 4, ecommerce: 4 };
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
const projectDateLabel = (v) =>
  new Date(v + "T12:00:00").toLocaleDateString("fi-FI", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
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
      if (existing) continue;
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
  $("people").innerHTML = data.employees
    .map(
      (e) =>
        `<div class="person"><strong>${escapeHtml(e.name)}</strong><span>${e.role ? `${escapeHtml(e.role)} · ` : ""}${e.departments.map((id) => escapeHtml(department(id)?.name || id)).join(", ")}</span>${e.skills?.length ? `<small>Erikoisosaaminen: ${e.skills.map(escapeHtml).join(", ")}</small>` : ""}</div>`,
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
  $("requestProjectTeamButton").addEventListener("click", requestProjectTeam);
  $("openProjectDialog").addEventListener("click", () => showProjectDialog());
  $("closeProjectDialog").addEventListener("click", () =>
    $("projectDialog").close(),
  );
  $("cancelProjectDialog").addEventListener("click", () =>
    $("projectDialog").close(),
  );
  $("projectDialog").addEventListener("close", () => {
    projectRequestId++;
    projectRequestPending = false;
    $("requestProjectTeamButton").disabled = false;
  });
  for (const id of [
    "projectName",
    "projectDescription",
    "projectStart",
    "projectEnd",
  ]) {
    $(id).addEventListener("input", updateProjectValidation);
    $(id).addEventListener("change", updateProjectValidation);
  }
  $("scheduleTabButton").addEventListener("click", () =>
    setActiveTab("schedule"),
  );
  $("projectsTabButton").addEventListener("click", () =>
    setActiveTab("projects"),
  );
  $("scheduleTabButton").addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight") return;
    event.preventDefault();
    $("projectsTabButton").focus();
    setActiveTab("projects");
  });
  $("projectsTabButton").addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft") return;
    event.preventDefault();
    $("scheduleTabButton").focus();
    setActiveTab("schedule");
  });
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
function setActiveTab(tab) {
  for (const [name, panelId, buttonId] of [
    ["schedule", "scheduleTab", "scheduleTabButton"],
    ["projects", "projectsTab", "projectsTabButton"],
  ]) {
    const active = name === tab;
    $(panelId).hidden = !active;
    $(buttonId).setAttribute("aria-selected", String(active));
    $(buttonId).tabIndex = active ? 0 : -1;
  }
}
function showProjectDialog(project = null) {
  const isEditing = Boolean(project);
  projectRequestId++;
  projectProposalSignature = null;
  projectReasons = new Map();
  projectRequestPending = false;
  $("projectGroupId").value = project?.groupId || "";
  $("projectDialogTitle").textContent = isEditing
    ? "Muokkaa projektia"
    : "Uusi projekti";
  $("projectSubmitButton").textContent = isEditing
    ? "Tallenna muutokset"
    : "Hyväksy ja tallenna projekti";
  $("projectName").value = project?.name || "";
  $("projectDescription").value = project?.description || "";
  $("projectStart").value = project?.start || dateInput.value;
  $("projectEnd").value = project?.end || addDays(dateInput.value, 20);
  $("projectMessage").textContent = "";
  $("projectParticipants").hidden = !isEditing;
  $("projectProposalNotes").hidden = true;
  $("projectProposalNotes").innerHTML = "";
  $("projectValidationMessage").hidden = true;
  $("projectValidationMessage").textContent = "";
  $("requestProjectTeamButton").hidden = isEditing;
  $("requestProjectTeamButton").disabled = false;
  $("requestProjectTeamButton").textContent = "Ehdota tiimiä AI:lla";
  $("projectSubmitButton").hidden = !isEditing;
  $("projectSubmitButton").disabled = isEditing;
  renderProjectParticipants(project?.employeeIds || [], projectReasons);
  if (isEditing) updateProjectValidation();
  $("projectDialog").showModal();
  $("projectName").focus();
}
function projectDetailsSignature() {
  return JSON.stringify([
    $("projectName").value.trim(),
    $("projectDescription").value.trim(),
    $("projectStart").value,
    $("projectEnd").value,
  ]);
}
function renderProjectParticipants(selectedIds, reasons) {
  const selected = new Set(selectedIds.map(Number));
  $("projectEmployeeList").innerHTML = data.employees
    .map((person) => {
      const reason = reasons.get(person.id);
      const qualifications = person.departments
        .map((id) => department(id)?.name || id)
        .join(", ");
      const expertise =
        Array.isArray(person.skills) && person.skills.length
          ? `Erikoisosaaminen: ${person.skills.join(", ")}`
          : "Ei kirjattuja erikoistumisia";
      const details = reason
        ? `AI:n perustelu: ${reason} · ${expertise}`
        : `${expertise} · Osastokelpoisuus: ${qualifications}`;
      return `<label class="project-employee-option"><input type="checkbox" value="${person.id}" ${selected.has(person.id) ? "checked" : ""} /><span class="project-employee-copy"><strong>${escapeHtml(person.name)}</strong><small class="${reason ? "project-employee-reason" : ""}">${escapeHtml(details)}</small></span></label>`;
    })
    .join("");
  $("projectEmployeeList")
    .querySelectorAll('input[type="checkbox"]')
    .forEach((input) =>
      input.addEventListener("change", updateProjectValidation),
    );
}
function selectedProjectEmployeeIds() {
  return Array.from(
    $("projectEmployeeList").querySelectorAll('input[type="checkbox"]:checked'),
    (input) => Number(input.value),
  );
}
function validateProjectTeam(employeeIds, start, end, excludeGroupId = "") {
  const issues = [],
    selected = new Set(employeeIds);
  if (!start || !end || end < start)
    return ["Anna kelvollinen projektin aikaväli."];
  if (!selected.size)
    issues.push("Valitse vähintään yksi projektiin osallistuva.");

  for (const id of selected) {
    const person = employee(id);
    if (!person) {
      issues.push("Tiimissä on tuntematon työntekijä.");
      continue;
    }
    if (
      data.absences.some(
        (absence) =>
          absence.employeeId === id &&
          start <= absence.end &&
          absence.start <= end,
      )
    )
      issues.push(`${person.name}: projektiaika osuu työntekijän poissaoloon.`);
    if (
      data.projects.some(
        (project) =>
          project.employeeId === id &&
          String(project.groupId) !== excludeGroupId &&
          start <= project.end &&
          project.start <= end,
      )
    )
      issues.push(
        `${person.name}: projektiaika osuu toiseen projektivaraukseen.`,
      );
  }

  const scheduledDays = new Set(dates()),
    releasedFromCurrentProject = new Set(
      data.projects
        .filter((project) => String(project.groupId) === excludeGroupId)
        .map((project) => Number(project.employeeId)),
    ),
    requiredDepartments = data.departments
      .map((department) => ({
        department,
        minimum: Math.max(
          Number(department.minimumStaff) || 0,
          PROJECT_STAFFING_FLOORS[department.id] || 0,
        ),
      }))
      .filter((item) => item.minimum > 0);

  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (!isWeekday(day)) continue;
    const available = [];
    for (const person of data.employees) {
      if (selected.has(person.id) || absenceFor(person.id, day)) continue;
      if (
        data.projects.some(
          (project) =>
            project.employeeId === person.id &&
            String(project.groupId) !== excludeGroupId &&
            inRange(day, project.start, project.end),
        )
      )
        continue;
      const assignment = assignmentFor(person.id, day);
      const segments = assignment
        ? assignment.segments
        : !scheduledDays.has(day) || releasedFromCurrentProject.has(person.id)
          ? [
              {
                departmentId: defaultDepartment(person),
                start: "08:00",
                end: "16:00",
              },
            ]
          : [];
      available.push({
        person,
        segments: Array.isArray(segments) ? segments : [],
      });
    }

    for (const { department, minimum } of requiredDepartments) {
      const boundaries = new Set([480, 960]);
      for (const { segments } of available)
        for (const segment of segments)
          if (
            /^\d\d:\d\d$/.test(segment.start) &&
            /^\d\d:\d\d$/.test(segment.end)
          ) {
            const startMinute = toMinutes(segment.start);
            const endMinute = toMinutes(segment.end);
            if (
              startMinute >= 480 &&
              endMinute <= 960 &&
              endMinute > startMinute
            ) {
              boundaries.add(startMinute);
              boundaries.add(endMinute);
            }
          }
      const points = [...boundaries].sort((a, b) => a - b);
      let lowest = Infinity,
        lowestInterval = null;
      for (let index = 0; index < points.length - 1; index++) {
        const minute = (points[index] + points[index + 1]) / 2;
        const count = available.filter(
          ({ person, segments }) =>
            person.departments.includes(department.id) &&
            segments.some(
              (segment) =>
                segment.departmentId === department.id &&
                /^\d\d:\d\d$/.test(segment.start) &&
                /^\d\d:\d\d$/.test(segment.end) &&
                toMinutes(segment.start) <= minute &&
                minute < toMinutes(segment.end),
            ),
        ).length;
        if (count < lowest) {
          lowest = count;
          lowestInterval = `${fromMinutes(points[index])}–${fromMinutes(points[index + 1])}`;
        }
      }
      if (lowest < minimum)
        issues.push(
          `${dateLabel(day)} ${lowestInterval}: ${department.name} ${lowest}/${minimum} työntekijää (vaaditaan vähintään ${minimum}).`,
        );
    }
  }
  if (issues.length > 12)
    return [
      ...issues.slice(0, 12),
      `Lisäksi ${issues.length - 12} muuta saatavuus- tai miehitysongelmaa.`,
    ];
  return issues;
}
function updateProjectValidation() {
  const groupId = $("projectGroupId").value,
    isEditing = Boolean(groupId),
    validationMessage = $("projectValidationMessage"),
    submitButton = $("projectSubmitButton");
  if (!isEditing && $("projectParticipants").hidden) return;
  validationMessage.hidden = false;
  if (projectRequestPending) {
    validationMessage.dataset.state = "invalid";
    validationMessage.textContent = "Tiimiehdotusta haetaan.";
    submitButton.disabled = true;
    return;
  }
  if (!isEditing && !projectProposalSignature) {
    validationMessage.dataset.state = "invalid";
    validationMessage.textContent = "Hae ensin AI:n tiimiehdotus.";
    submitButton.disabled = true;
    return;
  }
  if (!isEditing && projectProposalSignature !== projectDetailsSignature()) {
    validationMessage.dataset.state = "invalid";
    validationMessage.textContent =
      "Projektin tiedot muuttuivat. Hae päivitetty tiimiehdotus.";
    submitButton.disabled = true;
    return;
  }
  const issues = validateProjectTeam(
    selectedProjectEmployeeIds(),
    $("projectStart").value,
    $("projectEnd").value,
    groupId,
  );
  if (issues.length) {
    validationMessage.dataset.state = "invalid";
    validationMessage.innerHTML = `<strong>Tiimi ei täytä ehtoja.</strong><ul>${issues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join("")}</ul>`;
    submitButton.disabled = true;
    return;
  }
  validationMessage.dataset.state = "valid";
  validationMessage.textContent =
    "Tiimi on saatavilla ja säilyttää osastojen vähimmäismiehityksen.";
  submitButton.disabled = false;
}
async function requestProjectTeam() {
  if (
    !$("projectName").value.trim() ||
    !$("projectDescription").value.trim() ||
    !$("projectStart").value ||
    !$("projectEnd").value
  ) {
    $("projectMessage").textContent =
      "Täytä projektin nimi, kuvaus ja päivämäärät ennen tiimiehdotuksen hakemista.";
    return;
  }
  if (!$("projectForm").reportValidity()) return;
  if ($("projectEnd").value < $("projectStart").value) {
    $("projectMessage").textContent =
      "Päättymispäivä ei voi olla ennen alkamispäivää.";
    return;
  }
  const signature = projectDetailsSignature();
  const requestId = ++projectRequestId;
  projectRequestPending = true;
  $("projectMessage").textContent = "";
  $("requestProjectTeamButton").disabled = true;
  $("requestProjectTeamButton").textContent = "Haetaan tiimiehdotusta...";
  $("projectParticipants").hidden = true;
  $("projectProposalNotes").hidden = true;
  $("projectValidationMessage").hidden = true;
  $("projectSubmitButton").hidden = true;
  $("projectSubmitButton").disabled = true;
  try {
    const response = await fetch("api/generate.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "project-team",
        project: {
          name: $("projectName").value.trim(),
          description: $("projectDescription").value.trim(),
          start: $("projectStart").value,
          end: $("projectEnd").value,
        },
        scheduleRange: { start: dates()[0], end: dates()[20] },
        departments: data.departments,
        employees: data.employees,
        absences: data.absences,
        projects: data.projects,
        existingAssignments: data.assignments,
      }),
    });
    const result = await response.json();
    if (requestId !== projectRequestId) return;
    if (!response.ok)
      throw Error(result.error || "Tiimiehdotuksen hakeminen epäonnistui.");
    if (!Array.isArray(result.team))
      throw Error("AI ei palauttanut kelvollista tiimiehdotusta.");
    const selectedIds = [],
      reasons = new Map();
    for (const member of result.team) {
      const id = Number(member?.employeeId);
      if (!employee(id))
        throw Error("AI ehdotti työntekijää, jota ei löydy henkilöstöstä.");
      if (reasons.has(id))
        throw Error("AI palautti saman työntekijän ehdotuksessa useasti.");
      const reason =
        typeof member.reason === "string" && member.reason.trim()
          ? member.reason.trim()
          : "AI arvioi henkilön sopivaksi projektin kuvaukseen.";
      selectedIds.push(id);
      reasons.set(id, reason);
    }
    projectProposalSignature = signature;
    projectReasons = reasons;
    renderProjectParticipants(selectedIds, projectReasons);
    $("projectParticipants").hidden = false;
    const notes = Array.isArray(result.notes)
      ? result.notes
          .map(formatAiNote)
          .filter(Boolean)
          .map((note) => `<li>${escapeHtml(note)}</li>`)
          .join("")
      : "";
    $("projectProposalNotes").innerHTML = notes
      ? `<strong>AI:n huomiot</strong><ul>${notes}</ul>`
      : "";
    $("projectProposalNotes").hidden = !notes;
    $("projectSubmitButton").textContent = "Hyväksy ja tallenna projekti";
    $("projectSubmitButton").hidden = false;
    updateProjectValidation();
  } catch (error) {
    if (requestId !== projectRequestId) return;
    $("projectMessage").textContent =
      error instanceof Error
        ? error.message
        : "Tiimiehdotuksen hakeminen epäonnistui.";
  } finally {
    if (requestId === projectRequestId) {
      projectRequestPending = false;
      $("requestProjectTeamButton").disabled = false;
      $("requestProjectTeamButton").textContent = "Hae AI-tiimiehdotus";
      updateProjectValidation();
    }
  }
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
  const stats = $("stats");
  if (stats)
    stats.innerHTML = `<div class="stat"><strong>${data.employees.length}</strong><span>Työntekijää</span></div><div class="stat"><strong>${data.assignments.length}</strong><span>Työpäivää aikataulussa</span></div><div class="stat"><strong>21</strong><span>Päivää · 08:00–16:00</span></div>`;
  renderProjects();
}
function getProjectGroups() {
  const groups = new Map();
  for (const project of data.projects) {
    const groupId = String(project.groupId ?? project.id);
    if (!groups.has(groupId)) {
      groups.set(groupId, {
        groupId,
        name: project.name,
        description: project.description || "",
        start: project.start,
        end: project.end,
        employeeIds: [],
      });
    }
    const group = groups.get(groupId);
    if (!group.employeeIds.includes(project.employeeId))
      group.employeeIds.push(project.employeeId);
  }
  return Array.from(groups.values());
}
function renderProjects() {
  const today = iso(new Date()),
    projects = getProjectGroups()
      .filter((project) => project.end >= today)
      .sort((a, b) => a.start.localeCompare(b.start));
  $("projectsList").innerHTML = projects.length
    ? projects
        .map((project) => {
          const participants = project.employeeIds
            .map((id) => employee(id)?.name || "?")
            .map(escapeHtml)
            .join(", ");
          const status = project.start <= today ? "Käynnissä" : "Tulossa";
          return `<article class="project-item"><div class="project-item-info"><div class="project-item-heading"><h3>${escapeHtml(project.name)}</h3><span class="project-status">${status}</span></div><p class="muted">${escapeHtml(projectDateLabel(project.start))} – ${escapeHtml(projectDateLabel(project.end))} · Kokopäiväinen</p>${project.description ? `<p>${escapeHtml(project.description)}</p>` : ""}<p><strong>Osallistujat:</strong> ${participants}</p></div><div class="project-actions"><button type="button" class="button secondary" data-edit-project="${escapeHtml(project.groupId)}">Muokkaa</button><button type="button" class="button danger" data-remove-project="${escapeHtml(project.groupId)}">Poista</button></div></article>`;
        })
        .join("")
    : `<p class="project-list-empty">Ei käynnissä olevia tai tulevia projekteja.</p>`;
  $("projectsList")
    .querySelectorAll("[data-edit-project]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        const project = projects.find(
          (item) => item.groupId === button.dataset.editProject,
        );
        if (project) showProjectDialog(project);
      }),
    );
  $("projectsList")
    .querySelectorAll("[data-remove-project]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        const project = projects.find(
          (item) => item.groupId === button.dataset.removeProject,
        );
        if (!project || !confirm(`Poistetaanko projekti "${project.name}"?`))
          return;
        data.projects = data.projects.filter(
          (item) => String(item.groupId) !== project.groupId,
        );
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
    const options = data.departments
      .filter((department) => person.departments.includes(department.id))
      .map(
        (department) =>
          `<option value="${department.id}">${department.name}</option>`,
      )
      .join("");
    const selectedDepartment =
      editorSegments[0]?.departmentId || defaultDepartment(person);
    $("segmentEditor").innerHTML =
      `<label class="leader-department-field">Osasto koko päiväksi<select data-leader-department>${options}</select></label><p class="muted leadership-note">Oletuksena Yhteiset tehtävät. Tarvittaessa voit sijoittaa koko työpäiväksi osastolle, jossa tarvitaan lisämiehitystä.</p>`;
    $("segmentEditor").querySelector("[data-leader-department]").value =
      selectedDepartment;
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
  const person = employee($("employeeSelect").value);
  if (person?.role) {
    editorSegments = [
      {
        departmentId:
          $("segmentEditor").querySelector("[data-leader-department]")?.value ||
          defaultDepartment(person),
        start: "08:00",
        end: "16:00",
      },
    ];
    return;
  }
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
      segments[0].start !== "08:00" ||
      segments[0].end !== "16:00"
    )
      problems.push(
        `${person.name}: päivä pitää merkitä yhtenä 08:00–16:00 työjaksona.`,
      );
    else if (!person.departments.includes(segments[0].departmentId))
      problems.push(
        `${person.name}: ei kelpoisuutta osastolle ${department(segments[0].departmentId)?.name || segments[0].departmentId}.`,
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

  const segments = editorSegments;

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
  const groupId = $("projectGroupId").value,
    name = $("projectName").value.trim(),
    description = $("projectDescription").value.trim(),
    start = $("projectStart").value,
    end = $("projectEnd").value,
    employeeIds = selectedProjectEmployeeIds();
  if (!name || !start || !end || end < start)
    return message("projectMessage", "Anna nimi ja kelvollinen aikaväli.");
  if (!groupId && !description)
    return message(
      "projectMessage",
      "Kirjoita projektin kuvaus ja hae AI:n tiimiehdotus ennen tallentamista.",
    );
  if (
    !groupId &&
    (!projectProposalSignature ||
      projectProposalSignature !== projectDetailsSignature())
  )
    return message(
      "projectMessage",
      "Projektin tiedot muuttuivat. Hae päivitetty tiimiehdotus ennen tallentamista.",
    );
  const existingProjects = data.projects.filter(
    (project) => String(project.groupId) === groupId,
  );
  if (groupId && !existingProjects.length)
    return message("projectMessage", "Projektia ei löytynyt. Päivitä sivu.");
  const validationIssues = validateProjectTeam(
    employeeIds,
    start,
    end,
    groupId,
  );
  if (validationIssues.length) {
    $("projectValidationMessage").hidden = false;
    $("projectValidationMessage").dataset.state = "invalid";
    $("projectValidationMessage").innerHTML =
      `<strong>Tiimi ei täytä ehtoja.</strong><ul>${validationIssues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join("")}</ul>`;
    $("projectSubmitButton").disabled = true;
    return;
  }
  const nextId = Math.max(
    Date.now(),
    ...data.projects.map((p) => Number(p.id) || 0).map((id) => id + 1),
  );
  const projectGroupId = groupId || `project-${nextId}`;
  const existingByEmployee = new Map(
    existingProjects.map((project) => [Number(project.employeeId), project]),
  );
  const projects = employeeIds.map((employeeId, index) => {
    const existing = existingByEmployee.get(employeeId);
    const departmentId =
      existing?.departmentId ||
      employee(employeeId)?.departments.find((id) => id !== "shared") ||
      "shared";
    return {
      id: existing?.id ?? nextId + index,
      groupId: projectGroupId,
      name,
      description,
      employeeId,
      departmentId,
      start,
      end,
    };
  });
  if (groupId)
    data.projects = data.projects.filter(
      (project) => String(project.groupId) !== groupId,
    );
  data.projects.push(...projects);
  data.assignments = data.assignments.filter(
    (a) => !employeeIds.includes(a.employeeId) || !inRange(a.date, start, end),
  );
  save();
  ensureDefaultAssignments();
  render();
  loadEditor();
  if (groupId) {
    $("projectDialog").close();
    return;
  }
  $("projectName").value = "";
  $("projectDescription").value = "";
  $("projectGroupId").value = "";
  projectProposalSignature = null;
  projectReasons = new Map();
  $("projectParticipants").hidden = true;
  $("projectProposalNotes").hidden = true;
  $("projectProposalNotes").innerHTML = "";
  $("projectValidationMessage").hidden = true;
  $("projectSubmitButton").hidden = true;
  $("requestProjectTeamButton").hidden = false;
  $("requestProjectTeamButton").textContent = "Ehdota tiimiä AI:lla";
  renderProjectParticipants([], projectReasons);
  message(
    "projectMessage",
    `Projekti tallennettu ${employeeIds.length} henkilölle. Voit aloittaa seuraavan projektin tässä ikkunassa.`,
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
function formatAiDetail(item) {
  if (typeof item === "string" || typeof item === "number") return String(item);
  if (!item || typeof item !== "object") return "Tietoa ei voitu näyttää.";
  const details = [];
  if (item.departmentId)
    details.push(
      `Osasto: ${department(item.departmentId)?.name || item.departmentId}`,
    );
  if (item.date) details.push(`Päivä: ${dateLabel(item.date)}`);
  if (item.start || item.end)
    details.push([item.start, item.end].filter(Boolean).join("–"));
  if (item.missing !== undefined)
    details.push(`Puuttuu ${item.missing} henkilöä`);
  if (item.reason) details.push(String(item.reason));
  if (item.message) details.push(String(item.message));
  if (item.text) details.push(String(item.text));
  if (!details.length)
    details.push(
      ...Object.values(item).filter(
        (value) => typeof value === "string" || typeof value === "number",
      ),
    );
  return details.join(" · ") || "Täyttämätön henkilöstötarve.";
}
function formatAiNote(note) {
  if (typeof note === "string" || typeof note === "number") return String(note);
  if (!note || typeof note !== "object") return "";
  const details = [note.message, note.text, note.reason].filter(
    (value) => typeof value === "string",
  );
  if (!details.length)
    details.push(
      ...Object.values(note).filter(
        (value) => typeof value === "string" || typeof value === "number",
      ),
    );
  return details.join(" · ") || "Lisähuomio AI-ehdotuksesta.";
}
async function openAiDialog() {
  $("aiDialog").showModal();
  $("aiStatus").textContent = "Muodostetaan työvuoroihin sopivaa ehdotusta...";
  $("aiSummary").innerHTML =
    `<p class="muted">Ehdotusta laaditaan henkilöstötarpeiden ja poissaolojen perusteella.</p>`;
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
      "Ehdotus on valmis. Tarkista miehitys ja huomioitavat puutteet ennen hyväksymistä.";
    $("aiSummary").innerHTML =
      `<div class="ai-metrics"><div class="ai-metric"><strong>${result.assignments.length}</strong><span>Työntekijäpäivää</span></div><div class="ai-metric"><strong>${unfilled.length}</strong><span>Miehitysvajausta</span></div></div><h3>Työntekijäpäivät osastoittain</h3><ul class="ai-departments">${
        Object.entries(counts)
          .map(
            ([id, count]) =>
              `<li><i class="department-dot dep-dot-${escapeHtml(id)}"></i>${escapeHtml(department(id)?.name || id)}<strong>${count}</strong></li>`,
          )
          .join("") || "<li>Ei uusia sijoituksia.</li>"
      }</ul>${unfilled.length ? `<div class="ai-warning"><strong>Miehitysvajaukset</strong><ul>${unfilled.map((item) => `<li>${escapeHtml(formatAiDetail(item))}</li>`).join("")}</ul></div>` : `<p class="ai-success">Ehdotus kattaa ilmoitetut vähimmäismiehitykset.</p>`}${Array.isArray(result.notes) && result.notes.length ? `<div class="ai-notes"><strong>Suunnittelun huomiot</strong><ul>${result.notes.map((item) => `<li>${escapeHtml(formatAiNote(item))}</li>`).join("")}</ul></div>` : ""}<p class="ai-footnote">Ehdotusta ei tallenneta ennen kuin hyväksyt sen. Hyväksyntä tarkistaa ehdotuksen vielä sovelluksen säännöillä.</p>`;
    $("applyAiBtn").disabled = false;
  } catch (e) {
    $("aiStatus").textContent = "Ehdotuksen muodostaminen epäonnistui.";
    $("aiSummary").innerHTML =
      `<div class="ai-warning">${escapeHtml(e.message)}<br><small>Tarkista PHP-palvelin ja OPENAI_API_KEY.</small></div>`;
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
    return;
  }
  save();
  render();
  loadEditor();
  $("aiStatus").textContent = "Koko ehdotus hyväksyttiin ja tallennettiin.";
  $("applyAiBtn").disabled = true;
}
init();
