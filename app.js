const STORAGE_KEY = "statePulse.pulses.v1";
const CUSTOM_INPUTS_KEY = "statePulse.customInputs.v1";

const STATE_OPTIONS = [
  "Clear",
  "Focused",
  "Neutral",
  "Irritated",
  "Overloaded",
  "Drained"
];

const BASE_INPUT_OPTIONS = [
  "Haven’t eaten",
  "Haven’t exercised",
  "Poor sleep",
  "Physical pain",
  "Financial stress",
  "Relationship friction",
  "Work pressure",
  "Unknown"
];

const CONTEXT_OPTIONS = [
  "Alone",
  "With others",
  "Transitioning",
  "Working",
  "Resting"
];

const DECISION_OPTIONS = [
  "Continue",
  "Pause",
  "Eat",
  "Move",
  "Delay conversation",
  "Engage",
  "Exit",
  "Reset"
];

const elements = {
  form: document.getElementById("pulseForm"),
  pulseId: document.getElementById("pulseId"),
  date: document.getElementById("date"),
  time: document.getElementById("time"),
  note: document.getElementById("note"),
  stateOptions: document.getElementById("stateOptions"),
  inputOptions: document.getElementById("inputOptions"),
  contextOptions: document.getElementById("contextOptions"),
  decisionOptions: document.getElementById("decisionOptions"),
  customInput: document.getElementById("customInput"),
  addCustomInputBtn: document.getElementById("addCustomInputBtn"),
  clearBtn: document.getElementById("clearBtn"),
  resetFormBtn: document.getElementById("resetFormBtn"),
  formTitle: document.getElementById("formTitle"),
  pulseList: document.getElementById("pulseList"),
  emptyState: document.getElementById("emptyState"),
  resultsMeta: document.getElementById("resultsMeta"),
  filterDate: document.getElementById("filterDate"),
  filterState: document.getElementById("filterState"),
  filterInput: document.getElementById("filterInput"),
  filterContext: document.getElementById("filterContext"),
  filterDecision: document.getElementById("filterDecision"),
  clearFiltersBtn: document.getElementById("clearFiltersBtn"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  importJsonInput: document.getElementById("importJsonInput"),
  todayOnlyBtn: document.getElementById("todayOnlyBtn"),
  fabBtn: document.getElementById("fabBtn"),
  saveBtn: document.getElementById("saveBtn"),
  summaryPulsesToday: document.getElementById("summaryPulsesToday"),
  summaryLatestState: document.getElementById("summaryLatestState"),
  summaryLatestDecision: document.getElementById("summaryLatestDecision"),
  summaryTopInput: document.getElementById("summaryTopInput"),
  summaryTopDecision: document.getElementById("summaryTopDecision"),
  summaryWeekDecision: document.getElementById("summaryWeekDecision"),
  pulseCardTemplate: document.getElementById("pulseCardTemplate")
};

let pulses = loadPulses();
let customInputs = loadCustomInputs();
let todayOnly = false;

const selectionState = {
  state: "",
  inputs: [],
  context: "",
  decision: ""
};

init();

function init() {
  renderChoiceGroup(elements.stateOptions, STATE_OPTIONS, "state", false);
  renderChoiceGroup(elements.inputOptions, getAllInputOptions(), "inputs", true);
  renderChoiceGroup(elements.contextOptions, CONTEXT_OPTIONS, "context", false);
  renderChoiceGroup(elements.decisionOptions, DECISION_OPTIONS, "decision", false);

  populateFilterSelects();
  attachEvents();
  resetForm();
  renderAll();
  registerServiceWorker();
}

function attachEvents() {
  elements.form.addEventListener("submit", handleSavePulse);
  elements.clearBtn.addEventListener("click", resetForm);
  elements.resetFormBtn.addEventListener("click", resetForm);

  elements.addCustomInputBtn.addEventListener("click", handleAddCustomInput);
  elements.customInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddCustomInput();
    }
  });

  [
    elements.filterDate,
    elements.filterState,
    elements.filterInput,
    elements.filterContext,
    elements.filterDecision
  ].forEach((node) => {
    node.addEventListener("input", renderAll);
    node.addEventListener("change", renderAll);
  });

  elements.clearFiltersBtn.addEventListener("click", () => {
    elements.filterDate.value = "";
    elements.filterState.value = "";
    elements.filterInput.value = "";
    elements.filterContext.value = "";
    elements.filterDecision.value = "";
    todayOnly = false;
    elements.todayOnlyBtn.setAttribute("aria-pressed", "false");
    renderAll();
  });

  elements.exportJsonBtn.addEventListener("click", exportJson);
  elements.importJsonInput.addEventListener("change", importJson);

  elements.todayOnlyBtn.addEventListener("click", () => {
    todayOnly = !todayOnly;
    elements.todayOnlyBtn.setAttribute("aria-pressed", String(todayOnly));
    renderAll();
  });

  elements.fabBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    elements.note.focus();
  });
}

function handleSavePulse(event) {
  event.preventDefault();

  const date = elements.date.value;
  const time = elements.time.value;
  const note = elements.note.value.trim();

  if (!date || !time) {
    alert("Please enter date and time.");
    return;
  }

  if (!selectionState.state) {
    alert("Select a current state.");
    return;
  }

  if (!selectionState.context) {
    alert("Select a context.");
    return;
  }

  if (!selectionState.decision) {
    alert("Select a decision.");
    return;
  }

  const entry = {
    id: elements.pulseId.value || createId(),
    date,
    time,
    state: selectionState.state,
    inputs: [...selectionState.inputs],
    context: selectionState.context,
    decision: selectionState.decision,
    note,
    updatedAt: new Date().toISOString()
  };

  const existingIndex = pulses.findIndex((pulse) => pulse.id === entry.id);

  if (existingIndex >= 0) {
    pulses[existingIndex] = entry;
  } else {
    pulses.unshift(entry);
  }

  sortPulses();
  savePulses();
  populateFilterSelects();
  renderAll();
  resetForm();
}

function handleAddCustomInput() {
  const value = sanitizeText(elements.customInput.value);
  if (!value) return;

  if (!customInputs.includes(value) && !BASE_INPUT_OPTIONS.includes(value)) {
    customInputs.push(value);
    customInputs.sort((a, b) => a.localeCompare(b));
    saveCustomInputs();
    renderChoiceGroup(elements.inputOptions, getAllInputOptions(), "inputs", true);
    populateFilterSelects();
  }

  if (!selectionState.inputs.includes(value)) {
    selectionState.inputs.push(value);
    syncChipSelection("inputs");
  }

  elements.customInput.value = "";
}

function editPulse(id) {
  const pulse = pulses.find((item) => item.id === id);
  if (!pulse) return;

  elements.pulseId.value = pulse.id;
  elements.date.value = pulse.date;
  elements.time.value = pulse.time;
  elements.note.value = pulse.note || "";

  selectionState.state = pulse.state;
  selectionState.inputs = [...(pulse.inputs || [])];
  selectionState.context = pulse.context;
  selectionState.decision = pulse.decision;

  syncChipSelection("state");
  syncChipSelection("inputs");
  syncChipSelection("context");
  syncChipSelection("decision");

  elements.formTitle.textContent = "Edit Pulse";
  elements.resetFormBtn.classList.remove("hidden");
  elements.saveBtn.textContent = "Update Pulse";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deletePulse(id) {
  const pulse = pulses.find((item) => item.id === id);
  if (!pulse) return;

  const confirmed = window.confirm(`Delete pulse from ${pulse.date} ${pulse.time}?`);
  if (!confirmed) return;

  pulses = pulses.filter((item) => item.id !== id);
  savePulses();
  renderAll();

  if (elements.pulseId.value === id) {
    resetForm();
  }
}

function resetForm() {
  const now = new Date();
  elements.pulseId.value = "";
  elements.date.value = formatDateInput(now);
  elements.time.value = formatTimeInput(now);
  elements.note.value = "";

  selectionState.state = "";
  selectionState.inputs = [];
  selectionState.context = "";
  selectionState.decision = "";

  syncChipSelection("state");
  syncChipSelection("inputs");
  syncChipSelection("context");
  syncChipSelection("decision");

  elements.formTitle.textContent = "Quick Add Pulse";
  elements.resetFormBtn.classList.add("hidden");
  elements.saveBtn.textContent = "Save Pulse";
}

function renderAll() {
  renderSummary();
  renderPulseList();
}

function renderSummary() {
  const today = getTodayString();
  const todayPulses = pulses.filter((pulse) => pulse.date === today);
  const latest = pulses[0] || null;

  elements.summaryPulsesToday.textContent = String(todayPulses.length);
  elements.summaryLatestState.textContent = latest ? latest.state : "—";
  elements.summaryLatestDecision.textContent = latest ? latest.decision : "—";
  elements.summaryTopInput.textContent = getTopInput(todayPulses) || "—";
  elements.summaryTopDecision.textContent = getMostCommonValue(todayPulses.map((p) => p.decision)) || "—";

  const weekPulses = getThisWeekPulses();
  elements.summaryWeekDecision.textContent =
    getMostCommonValue(weekPulses.map((p) => p.decision)) || "—";
}

function renderPulseList() {
  const filtered = getFilteredPulses();
  elements.pulseList.innerHTML = "";

  elements.resultsMeta.textContent = `${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}`;
  elements.emptyState.classList.toggle("hidden", filtered.length > 0);

  const fragment = document.createDocumentFragment();

  filtered.forEach((pulse) => {
    const node = elements.pulseCardTemplate.content.cloneNode(true);

    const card = node.querySelector(".pulse-card");
    const time = node.querySelector(".pulse-time");
    const date = node.querySelector(".pulse-date");
    const stateBadge = node.querySelector(".pulse-state-badge");
    const inputs = node.querySelector(".pulse-inputs");
    const context = node.querySelector(".pulse-context");
    const decision = node.querySelector(".pulse-decision");
    const noteRow = node.querySelector(".pulse-note-row");
    const note = node.querySelector(".pulse-note");
    const editBtn = node.querySelector(".edit-btn");
    const deleteBtn = node.querySelector(".delete-btn");

    time.textContent = pulse.time;
    date.textContent = formatDateDisplay(pulse.date);
    stateBadge.textContent = pulse.state;
    stateBadge.classList.add(`state-${pulse.state}`);

    const pulseInputs = pulse.inputs && pulse.inputs.length ? pulse.inputs : ["None noted"];
    pulseInputs.forEach((item) => {
      const chip = document.createElement("span");
      chip.className = "pulse-chip";
      chip.textContent = item;
      inputs.appendChild(chip);
    });

    context.textContent = pulse.context;
    decision.textContent = pulse.decision;

    if (pulse.note) {
      note.textContent = pulse.note;
      noteRow.classList.remove("hidden");
    }

    editBtn.addEventListener("click", () => editPulse(pulse.id));
    deleteBtn.addEventListener("click", () => deletePulse(pulse.id));

    card.dataset.id = pulse.id;
    fragment.appendChild(node);
  });

  elements.pulseList.appendChild(fragment);
}

function getFilteredPulses() {
  return pulses.filter((pulse) => {
    if (todayOnly && pulse.date !== getTodayString()) return false;

    if (elements.filterDate.value && pulse.date !== elements.filterDate.value) return false;
    if (elements.filterState.value && pulse.state !== elements.filterState.value) return false;
    if (elements.filterContext.value && pulse.context !== elements.filterContext.value) return false;
    if (elements.filterDecision.value && pulse.decision !== elements.filterDecision.value) return false;

    const inputFilter = elements.filterInput.value;
    if (inputFilter && !(pulse.inputs || []).includes(inputFilter)) return false;

    return true;
  });
}

function renderChoiceGroup(container, options, key, multi) {
  container.innerHTML = "";

  options.forEach((option) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-chip";
    button.textContent = option;
    button.dataset.value = option;

    if (multi) {
      if (selectionState[key].includes(option)) {
        button.classList.add("active");
      }
    } else if (selectionState[key] === option) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => {
      if (multi) {
        const index = selectionState[key].indexOf(option);
        if (index >= 0) {
          selectionState[key].splice(index, 1);
        } else {
          selectionState[key].push(option);
        }
      } else {
        selectionState[key] = selectionState[key] === option ? "" : option;
      }

      syncChipSelection(key);
    });

    container.appendChild(button);
  });
}

function syncChipSelection(key) {
  const containerMap = {
    state: elements.stateOptions,
    inputs: elements.inputOptions,
    context: elements.contextOptions,
    decision: elements.decisionOptions
  };

  const container = containerMap[key];
  if (!container) return;

  [...container.querySelectorAll(".choice-chip")].forEach((chip) => {
    const value = chip.dataset.value;

    if (Array.isArray(selectionState[key])) {
      chip.classList.toggle("active", selectionState[key].includes(value));
    } else {
      chip.classList.toggle("active", selectionState[key] === value);
    }
  });
}

function populateFilterSelects() {
  setSelectOptions(elements.filterState, STATE_OPTIONS);
  setSelectOptions(elements.filterInput, getAllInputOptions());
  setSelectOptions(elements.filterContext, CONTEXT_OPTIONS);
  setSelectOptions(elements.filterDecision, DECISION_OPTIONS);
}

function setSelectOptions(select, values) {
  const current = select.value;
  const firstOption = select.querySelector("option")?.outerHTML || '<option value="">All</option>';
  select.innerHTML = firstOption;

  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });

  select.value = values.includes(current) ? current : "";
}

function exportJson() {
  const payload = {
    app: "State Pulse",
    version: 1,
    exportedAt: new Date().toISOString(),
    customInputs,
    pulses
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `state-pulse-export-${getTodayString()}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function importJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const importedPulses = Array.isArray(parsed.pulses) ? parsed.pulses : [];
      const importedCustomInputs = Array.isArray(parsed.customInputs) ? parsed.customInputs : [];

      pulses = importedPulses
        .map(normalizePulse)
        .filter(Boolean);

      customInputs = importedCustomInputs
        .map((item) => sanitizeText(item))
        .filter(Boolean);

      sortPulses();
      savePulses();
      saveCustomInputs();

      renderChoiceGroup(elements.inputOptions, getAllInputOptions(), "inputs", true);
      populateFilterSelects();
      renderAll();
      resetForm();
      alert("Import complete.");
    } catch (error) {
      console.error(error);
      alert("Could not import JSON file.");
    } finally {
      elements.importJsonInput.value = "";
    }
  };

  reader.readAsText(file);
}

function normalizePulse(item) {
  if (!item || typeof item !== "object") return null;
  if (!item.date || !item.time || !item.state || !item.context || !item.decision) return null;

  return {
    id: item.id || createId(),
    date: String(item.date),
    time: String(item.time),
    state: String(item.state),
    inputs: Array.isArray(item.inputs)
      ? item.inputs.map((value) => sanitizeText(value)).filter(Boolean)
      : [],
    context: String(item.context),
    decision: String(item.decision),
    note: sanitizeText(item.note || "", 90),
    updatedAt: item.updatedAt || new Date().toISOString()
  };
}

function loadPulses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const normalized = Array.isArray(parsed)
      ? parsed.map(normalizePulse).filter(Boolean)
      : [];
    normalized.sort(comparePulsesDesc);
    return normalized;
  } catch (error) {
    console.error("Failed to load pulses:", error);
    return [];
  }
}

function savePulses() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pulses));
}

function loadCustomInputs() {
  try {
    const raw = localStorage.getItem(CUSTOM_INPUTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.map((item) => sanitizeText(item)).filter(Boolean)
      : [];
  } catch (error) {
    console.error("Failed to load custom inputs:", error);
    return [];
  }
}

function saveCustomInputs() {
  localStorage.setItem(CUSTOM_INPUTS_KEY, JSON.stringify(customInputs));
}

function getAllInputOptions() {
  const all = [...BASE_INPUT_OPTIONS, ...customInputs];
  return [...new Set(all)].sort((a, b) => a.localeCompare(b));
}

function sortPulses() {
  pulses.sort(comparePulsesDesc);
}

function comparePulsesDesc(a, b) {
  const aKey = `${a.date}T${a.time}`;
  const bKey = `${b.date}T${b.time}`;
  return bKey.localeCompare(aKey);
}

function getTopInput(entries) {
  const flattened = entries.flatMap((entry) => entry.inputs || []);
  return getMostCommonValue(flattened);
}

function getMostCommonValue(values) {
  if (!values.length) return "";

  const counts = new Map();

  values.forEach((value) => {
    if (!value) return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });

  let topValue = "";
  let topCount = 0;

  counts.forEach((count, value) => {
    if (count > topCount) {
      topValue = value;
      topCount = count;
    }
  });

  return topValue;
}

function getThisWeekPulses() {
  const today = new Date();
  const dayOfWeek = (today.getDay() + 6) % 7;
  const monday = new Date(today);
  monday.setDate(today.getDate() - dayOfWeek);

  const weekStart = formatDateInput(monday);
  const weekEnd = formatDateInput(today);

  return pulses.filter((pulse) => pulse.date >= weekStart && pulse.date <= weekEnd);
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeText(value, maxLength = 30) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTimeInput(date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function formatDateDisplay(dateString) {
  const [year, month, day] = dateString.split("-");
  return `${year}-${month}-${day}`;
}

function getTodayString() {
  return formatDateInput(new Date());
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch((error) => {
        console.error("Service worker registration failed:", error);
      });
    });
  }
}