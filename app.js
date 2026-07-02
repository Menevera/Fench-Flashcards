const DEFAULT_CHUNKS = Array.isArray(window.CHUNKS) ? window.CHUNKS : [];
const STORAGE_KEYS = {
  progress: "fr_chunks_progress_v1",
  imported: "fr_chunks_imported_v1",
  settings: "fr_chunks_settings_v1",
};

let chunks = loadImportedChunks() || DEFAULT_CHUNKS;
let progress = loadJson(STORAGE_KEYS.progress, {});
let settings = {
  section: "Todos",
  category: "Todos",
  direction: "mixed",
  sessionSize: "20",
  reviewOnly: false,
  ...loadJson(STORAGE_KEYS.settings, {}),
};
let session = [];
let cardIndex = 0;
let currentCard = null;
let answered = false;

const els = {
  sectionFilter: document.querySelector("#sectionFilter"),
  categoryFilter: document.querySelector("#categoryFilter"),
  sessionSize: document.querySelector("#sessionSize"),
  reviewOnly: document.querySelector("#reviewOnly"),
  newSession: document.querySelector("#newSession"),
  resetProgress: document.querySelector("#resetProgress"),
  exportProgress: document.querySelector("#exportProgress"),
  importChunks: document.querySelector("#importChunks"),
  currentIndex: document.querySelector("#currentIndex"),
  sessionTotal: document.querySelector("#sessionTotal"),
  accuracy: document.querySelector("#accuracy"),
  masteredCount: document.querySelector("#masteredCount"),
  dueCount: document.querySelector("#dueCount"),
  cardSection: document.querySelector("#cardSection"),
  cardUsage: document.querySelector("#cardUsage"),
  frontLanguage: document.querySelector("#frontLanguage"),
  frontText: document.querySelector("#frontText"),
  answerLabel: document.querySelector("#answerLabel"),
  answerText: document.querySelector("#answerText"),
  choiceGrid: document.querySelector("#choiceGrid"),
  flipCard: document.querySelector("#flipCard"),
  nextCard: document.querySelector("#nextCard"),
  choiceTemplate: document.querySelector("#choiceTemplate"),
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadImportedChunks() {
  const imported = loadJson(STORAGE_KEYS.imported, null);
  return Array.isArray(imported) && imported.length ? imported : null;
}

function normalizeChunk(item, index) {
  return {
    id: Number(item.id) || index + 1,
    section: item.section || "Personal",
    category: item.category || "General",
    fr: String(item.fr || item.french || "").trim(),
    es: String(item.es || item.spanish || "").trim(),
    usage: item.usage || item.use || "",
    difficulty: item.difficulty || "base",
  };
}

function validChunks(items) {
  return items.map(normalizeChunk).filter((item) => item.fr && item.es);
}

function progressFor(id) {
  if (!progress[id]) {
    progress[id] = {
      seen: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      mastered: false,
      lastSeen: null,
    };
  }
  return progress[id];
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function populateFilters() {
  const sections = ["Todos", ...new Set(chunks.map((item) => item.section))];
  fillSelect(els.sectionFilter, sections, settings.section);
  populateCategories();
  els.sessionSize.value = settings.sessionSize;
  els.reviewOnly.checked = settings.reviewOnly;
  document.querySelectorAll(".segment").forEach((button) => {
    button.classList.toggle("active", button.dataset.direction === settings.direction);
  });
}

function populateCategories() {
  const available = filteredBySection();
  const categories = ["Todos", ...new Set(available.map((item) => item.category))];
  if (!categories.includes(settings.category)) settings.category = "Todos";
  fillSelect(els.categoryFilter, categories, settings.category);
}

function fillSelect(select, options, value) {
  select.innerHTML = "";
  options.forEach((option) => {
    const el = document.createElement("option");
    el.value = option;
    el.textContent = option;
    select.appendChild(el);
  });
  select.value = options.includes(value) ? value : options[0];
}

function filteredBySection() {
  if (settings.section === "Todos") return chunks;
  return chunks.filter((item) => item.section === settings.section);
}

function filteredChunks() {
  let pool = filteredBySection();
  if (settings.category !== "Todos") {
    pool = pool.filter((item) => item.category === settings.category);
  }
  if (settings.reviewOnly) {
    pool = pool.filter((item) => {
      const state = progress[item.id];
      return state && state.wrong > 0 && !state.mastered;
    });
  }
  return pool;
}

function weightedPool(pool) {
  return pool
    .map((item) => {
      const state = progressFor(item.id);
      const weight = state.mastered ? 1 : 6 + state.wrong * 3 - state.correct;
      return { item, weight: Math.max(1, weight) };
    })
    .sort((a, b) => b.weight - a.weight || Math.random() - 0.5)
    .map((entry) => entry.item);
}

function buildSession() {
  let pool = filteredChunks();
  if (!pool.length) pool = filteredBySection();
  if (!pool.length) return [];
  const weighted = weightedPool(pool);
  const size = settings.sessionSize === "all" ? weighted.length : Number(settings.sessionSize);
  return shuffle(weighted).slice(0, Math.min(size, weighted.length));
}

function directionForCard() {
  if (settings.direction !== "mixed") return settings.direction;
  return Math.random() > 0.5 ? "fr-es" : "es-fr";
}

function startSession() {
  session = buildSession();
  cardIndex = 0;
  currentCard = null;
  answered = false;
  saveSettings();
  renderCard();
  renderStats();
}

function renderCard() {
  if (!session.length) {
    els.frontLanguage.textContent = "Sin tarjetas";
    els.frontText.textContent = "No hay chunks para este filtro.";
    els.answerText.textContent = "";
    els.answerText.classList.add("hidden");
    els.choiceGrid.classList.add("hidden");
    els.flipCard.classList.add("hidden");
    els.nextCard.classList.add("hidden");
    els.cardSection.textContent = "Colección";
    els.cardUsage.textContent = "Ajusta los filtros";
    return;
  }

  const chunk = session[cardIndex];
  const direction = directionForCard();
  currentCard = { chunk, direction };
  answered = false;

  const front = direction === "fr-es" ? chunk.fr : chunk.es;
  const answer = direction === "fr-es" ? chunk.es : chunk.fr;
  const frontLanguage = direction === "fr-es" ? "Francés" : "Español";

  els.currentIndex.textContent = String(cardIndex + 1);
  els.sessionTotal.textContent = String(session.length);
  els.cardSection.textContent = chunk.section;
  els.cardUsage.textContent = chunk.usage || chunk.category;
  els.frontLanguage.textContent = frontLanguage;
  els.frontText.textContent = front;
  els.answerText.textContent = answer;
  els.answerText.classList.add("hidden");
  els.answerLabel.classList.add("hidden");
  els.flipCard.classList.remove("hidden");
  els.flipCard.disabled = false;
  els.nextCard.classList.add("hidden");
  renderChoices(chunk, direction);
}

function renderChoices(chunk, direction) {
  const answerKey = direction === "fr-es" ? "es" : "fr";
  const correct = chunk[answerKey];
  const sameContext = chunks.filter(
    (item) =>
      item.id !== chunk.id &&
      item[answerKey] &&
      (item.category === chunk.category || item.section === chunk.section),
  );
  const broadContext = chunks.filter((item) => item.id !== chunk.id && item[answerKey]);
  const distractors = shuffle([...sameContext, ...broadContext])
    .map((item) => item[answerKey])
    .filter((value, index, arr) => value !== correct && arr.indexOf(value) === index)
    .slice(0, 3);
  const options = shuffle([correct, ...distractors]);

  els.choiceGrid.innerHTML = "";
  options.forEach((option) => {
    const node = els.choiceTemplate.content.firstElementChild.cloneNode(true);
    node.textContent = option;
    node.dataset.correct = String(option === correct);
    node.addEventListener("click", () => chooseAnswer(node, option === correct));
    els.choiceGrid.appendChild(node);
  });
  els.choiceGrid.classList.remove("hidden");
}

function chooseAnswer(button, isCorrect) {
  if (answered || !currentCard) return;
  answered = true;

  const state = progressFor(currentCard.chunk.id);
  state.seen += 1;
  state.lastSeen = new Date().toISOString();
  if (isCorrect) {
    state.correct += 1;
    state.streak += 1;
  } else {
    state.wrong += 1;
    state.streak = 0;
  }
  state.mastered = state.correct >= 3 && state.streak >= 2;
  saveJson(STORAGE_KEYS.progress, progress);

  [...els.choiceGrid.children].forEach((choice) => {
    choice.disabled = true;
    if (choice.dataset.correct === "true") choice.classList.add("correct");
  });
  if (!isCorrect) button.classList.add("wrong");

  revealAnswer();
  renderStats();
}

function revealAnswer() {
  els.answerLabel.classList.remove("hidden");
  els.answerText.classList.remove("hidden");
  els.flipCard.disabled = true;
  els.nextCard.classList.remove("hidden");
}

function nextCard() {
  if (!session.length) return;
  cardIndex = (cardIndex + 1) % session.length;
  renderCard();
  renderStats();
}

function renderStats() {
  const states = chunks.map((item) => progress[item.id]).filter(Boolean);
  const correct = states.reduce((sum, item) => sum + (item.correct || 0), 0);
  const wrong = states.reduce((sum, item) => sum + (item.wrong || 0), 0);
  const total = correct + wrong;
  const mastered = states.filter((item) => item.mastered).length;
  const due = states.filter((item) => (item.wrong || 0) > 0 && !item.mastered).length;

  els.accuracy.textContent = total ? `${Math.round((correct / total) * 100)}%` : "0%";
  els.masteredCount.textContent = String(mastered);
  els.dueCount.textContent = String(due);
  els.sessionTotal.textContent = String(session.length || 0);
  els.currentIndex.textContent = String(session.length ? cardIndex + 1 : 0);
}

function saveSettings() {
  saveJson(STORAGE_KEYS.settings, settings);
}

function download(filename, text) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  els.sectionFilter.addEventListener("change", () => {
    settings.section = els.sectionFilter.value;
    settings.category = "Todos";
    populateCategories();
    startSession();
  });

  els.categoryFilter.addEventListener("change", () => {
    settings.category = els.categoryFilter.value;
    startSession();
  });

  els.sessionSize.addEventListener("change", () => {
    settings.sessionSize = els.sessionSize.value;
    startSession();
  });

  els.reviewOnly.addEventListener("change", () => {
    settings.reviewOnly = els.reviewOnly.checked;
    startSession();
  });

  document.querySelectorAll(".segment").forEach((button) => {
    button.addEventListener("click", () => {
      settings.direction = button.dataset.direction;
      document.querySelectorAll(".segment").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      startSession();
    });
  });

  els.newSession.addEventListener("click", startSession);
  els.flipCard.addEventListener("click", revealAnswer);
  els.nextCard.addEventListener("click", nextCard);

  els.resetProgress.addEventListener("click", () => {
    const confirmed = window.confirm("¿Reiniciar todo el progreso guardado?");
    if (!confirmed) return;
    progress = {};
    saveJson(STORAGE_KEYS.progress, progress);
    startSession();
  });

  els.exportProgress.addEventListener("click", () => {
    download(
      `progreso-chunks-frances-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), progress }, null, 2),
    );
  });

  els.importChunks.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = validChunks(JSON.parse(await file.text()));
      if (!imported.length) throw new Error("No chunks");
      chunks = imported;
      localStorage.setItem(STORAGE_KEYS.imported, JSON.stringify(chunks));
      settings.section = "Todos";
      settings.category = "Todos";
      populateFilters();
      startSession();
    } catch {
      window.alert("No pude importar ese archivo. Debe ser un JSON con campos fr y es.");
    } finally {
      event.target.value = "";
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === " " && !answered) {
      event.preventDefault();
      revealAnswer();
    }
    if (event.key === "Enter" && !els.nextCard.classList.contains("hidden")) {
      nextCard();
    }
  });
}

function init() {
  chunks = validChunks(chunks);
  populateFilters();
  bindEvents();
  startSession();
}

init();
