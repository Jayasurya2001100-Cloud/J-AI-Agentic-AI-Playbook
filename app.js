const content = window.AGENTIC_PLAYBOOK_DATA;
if (!content || !Array.isArray(content.lessons) || !content.lessons.length) {
  throw new Error("Agentic AI lesson content could not be loaded.");
}

const STORAGE_KEYS = {
  bookmarks: "j-ai-agentic-bookmarks-v1",
  lastLesson: "j-ai-agentic-last-lesson-v1"
};
const state = {
  view: "home",
  activeIndex: loadLastLesson(),
  difficulty: "all",
  search: "",
  interviewBand: "all",
  interviewSearch: "",
  glossarySearch: ""
};
let toastTimer;
let modelRuntime = null;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function loadBookmarks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.bookmarks) || "[]");
    return Array.isArray(saved) ? saved.filter((id) => content.lessons.some((lesson) => lesson.id === id)) : [];
  } catch (error) {
    console.warn("Could not read Agentic AI bookmarks.", error);
    return [];
  }
}

function saveBookmarks(bookmarks) {
  try {
    localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
  } catch (error) {
    console.warn("Could not save Agentic AI bookmarks.", error);
    showToast("Bookmarks could not be saved in this browser.");
  }
}

function loadLastLesson() {
  try {
    const id = localStorage.getItem(STORAGE_KEYS.lastLesson);
    const index = content.lessons.findIndex((lesson) => lesson.id === id);
    return Math.max(0, index);
  } catch (error) {
    console.warn("Could not read the last Agentic AI lesson.", error);
    return 0;
  }
}

function saveLastLesson(lesson) {
  try {
    localStorage.setItem(STORAGE_KEYS.lastLesson, lesson.id);
  } catch (error) {
    console.warn("Could not save the last Agentic AI lesson.", error);
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function setView(view) {
  const names = {
    home: "Overview",
    curriculum: "Learning path",
    lesson: "Lesson",
    interviews: "Interview practice",
    glossary: "Agentic AI glossary",
    references: "Further study"
  };
  if (!Object.hasOwn(names, view)) throw new Error(`Unknown Agentic AI view: ${view}`);
  state.view = view;
  document.querySelectorAll(".app-view").forEach((section) => {
    section.classList.toggle("active", section.id === `${view}-view`);
  });
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  document.getElementById("breadcrumb-current").textContent = names[view];
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderLessonNavigation() {
  const bookmarks = loadBookmarks();
  document.getElementById("lesson-navigation").innerHTML = content.lessons.map((lesson, index) => `
    <button class="${index === state.activeIndex && state.view === "lesson" ? "active" : ""}" type="button" data-lesson="${index}">
      <span>${String(index + 1).padStart(2, "0")}</span><span>${escapeHTML(lesson.title)}</span>
    </button>`).join("");
  const bookmarkList = document.getElementById("bookmark-list");
  const saved = content.lessons.map((lesson, index) => ({ lesson, index })).filter(({ lesson }) => bookmarks.includes(lesson.id));
  bookmarkList.innerHTML = saved.length
    ? saved.map(({ lesson, index }) => `<button type="button" data-lesson="${index}">★ ${escapeHTML(lesson.title)}</button>`).join("")
    : `<p class="bookmark-empty">Bookmark a lesson to return to it later.</p>`;
}

function matchesLevel(lesson, level) {
  const normalized = lesson.level.toLowerCase();
  if (level === "all") return true;
  if (level === "beginner") return normalized.includes("beginner");
  if (level === "intermediate") return normalized.includes("intermediate") || normalized.includes("advanced") || normalized.includes("capstone");
  if (level === "advanced") return normalized.includes("advanced") || normalized.includes("capstone");
  return true;
}

function lessonSearchText(lesson) {
  return JSON.stringify(lesson).toLowerCase();
}

function renderHome() {
  document.getElementById("home-roadmap").innerHTML = content.lessons.map((lesson, index) => `
    <button class="roadmap-card" type="button" data-lesson="${index}">
      <span class="roadmap-card-top"><span>LESSON ${String(index + 1).padStart(2, "0")}</span><span>↗</span></span>
      <h3>${escapeHTML(lesson.title)}</h3>
      <p>${escapeHTML(lesson.summary)}</p>
      <small>${escapeHTML(lesson.level)} · ${escapeHTML(lesson.duration)}</small>
    </button>`).join("");
  document.getElementById("lesson-count").textContent = String(content.lessons.length);
  const resumeButton = document.getElementById("start-learning");
  resumeButton.innerHTML = state.activeIndex === 0
    ? `Start with lesson 1 <span aria-hidden="true">→</span>`
    : `Resume: ${escapeHTML(content.lessons[state.activeIndex].title)} <span aria-hidden="true">→</span>`;
}

function renderCurriculum() {
  const query = state.search.toLowerCase();
  const lessons = content.lessons.map((lesson, index) => ({ lesson, index })).filter(({ lesson }) =>
    matchesLevel(lesson, state.difficulty) && (!query || lessonSearchText(lesson).includes(query))
  );
  document.getElementById("curriculum-count").textContent = `${lessons.length} of ${content.lessons.length} lessons shown`;
  document.getElementById("course-list").innerHTML = lessons.length
    ? lessons.map(({ lesson, index }) => `
      <button class="course-row" type="button" data-lesson="${index}">
        <span class="course-number">${String(index + 1).padStart(2, "0")}</span>
        <span><strong>${escapeHTML(lesson.title)}</strong><p>${escapeHTML(lesson.summary)}</p></span>
        <span class="course-level">${escapeHTML(lesson.level)}</span>
        <span class="course-duration">${escapeHTML(lesson.duration)}</span>
        <span class="course-arrow" aria-hidden="true">›</span>
      </button>`).join("")
    : `<div class="empty-state">No lessons match those filters. Try another level or search term.</div>`;
}

function getVisualDescription(lesson) {
  const diagrams = {
    "agentic-foundations": "Goal → Observe → Decide → Act → Verify → stop or continue.",
    "agentic-tools": "Model proposes a typed call → application validates → authorization check → bounded execution → audit.",
    "agentic-orchestration": "A state machine advances through explicit steps until completion, failure, or a call budget.",
    "agentic-memory": "Current context is assembled from instructions, conversation, and authorized retrieved passages.",
    "agentic-multi-agent": "Independent reviews run in parallel; a coordinator checks evidence and reconciles results.",
    "agentic-safety": "Risk and policy checks route low-impact work to automation and consequential actions to review.",
    "agentic-evaluation": "Request → traced steps → outcome checks → failure analysis → monitored release.",
    "agentic-trust-boundaries": "Untrusted content → provenance label → policy gate → trusted authorization → limited action.",
    "agentic-production": "API gateway → durable orchestrator → model gateway → scoped services → approval and observability.",
    "agentic-cost-latency": "Measure trajectory → set budget → route by task → stop at evidence threshold → monitor p95.",
    "agentic-patterns": "Known steps → workflow; changing evidence → bounded loop; consequential writes → approval gate.",
    "agentic-capstone": "Authenticate → retrieve → decide → validate → answer or request approval → audit."
  };
  return diagrams[lesson.id] || lesson.next;
}

function visualMarkup(lesson) {
  if (lesson.id !== "agentic-foundations") {
    const steps = getVisualDescription(lesson).split(" → ");
    return `<section class="lesson-content-block lesson-visual" id="visual">
      <h2>Visual model</h2>
      <p class="visual-caption">Follow the parts in order. Each arrow represents a handoff that can be inspected and tested.</p>
      <div class="diagram-flow" role="img" tabindex="0" aria-label="${escapeHTML(getVisualDescription(lesson))}">${steps.map((step, index) => `${index ? '<span class="diagram-arrow" aria-hidden="true">→</span>' : ""}<span class="diagram-node">${escapeHTML(step)}</span>`).join("")}</div>
      <p class="visual-alt"><strong>Text alternative:</strong> ${escapeHTML(getVisualDescription(lesson))}</p>
    </section>`;
  }
  return `<section class="lesson-content-block lesson-visual" id="visual">
    <h2>Explore the agent loop in interactive 3D</h2>
    <p class="visual-caption">Rotate by dragging, zoom with the controls or mouse wheel, and change the allowed tool-call budget. The node colors and cost calculation update together.</p>
    <div class="model-stage" id="agent-model-stage">
      <canvas class="model-canvas" id="agent-model-canvas" tabindex="0" role="img" aria-label="Interactive three-dimensional agent loop: goal, observe, decide, act, verify"></canvas>
      <div class="model-controls" aria-label="3D model controls">
        <button type="button" data-model-action="rotate-left" aria-label="Rotate left">↶</button>
        <button type="button" data-model-action="rotate-right" aria-label="Rotate right">↷</button>
        <button type="button" data-model-action="zoom-in" aria-label="Zoom in">+</button>
        <button type="button" data-model-action="zoom-out" aria-label="Zoom out">−</button>
        <button type="button" data-model-action="reset" aria-label="Reset model view">Reset</button>
      </div>
      <span class="model-status" id="model-status" aria-live="polite"></span>
    </div>
    <div class="model-legend"><span>● Goal</span><span>● Observe</span><span>● Decide</span><span>● Act</span><span>● Verify</span></div>
    <div class="model-axes"><span>X: step order · 0–4</span><span>Y: agent stage · −2 to 2</span><span>Z: schematic priority · illustrative</span></div>
    <div class="model-control-panel">
      <label for="model-action-budget"><span>Maximum tool-call budget for the example task</span><output id="model-budget-output" for="model-action-budget"></output></label>
      <input id="model-action-budget" type="range" min="0" max="5" step="1" value="3" />
      <p class="model-result" id="model-result" aria-live="polite"></p>
    </div>
    <p class="visual-alt"><strong>2D/text alternative:</strong> Goal → Observe → Decide → Act → Verify → stop or continue. The loop is a process model, not a claim that the system thinks like a person.</p>
  </section>`;
}

function deepDiveMarkup(deepDive) {
  return `<section class="lesson-content-block deep-dive" id="detailed-concepts">
    <h2>Detailed concepts</h2>
    ${deepDive.sections.map((section) => `
      <article class="deep-dive-section">
        <h3>${escapeHTML(section.title)}</h3>
        <p>${escapeHTML(section.body)}</p>
        <ul>${section.points.map((point) => `<li>${escapeHTML(point)}</li>`).join("")}</ul>
      </article>`).join("")}
    <details class="advanced-details">
      <summary>${escapeHTML(deepDive.advanced.title)}</summary>
      <div class="details-content">
        <p>${escapeHTML(deepDive.advanced.body)}</p>
        <ul>${deepDive.advanced.points.map((point) => `<li>${escapeHTML(point)}</li>`).join("")}</ul>
      </div>
    </details>
  </section>`;
}

function architectureMarkup(architecture) {
  return `<section class="lesson-content-block architecture-section" id="architecture">
    <h2>Architecture diagram: ${escapeHTML(architecture.title)}</h2>
    <p class="visual-caption">${escapeHTML(architecture.description)}</p>
    <p class="architecture-scroll-hint">Scroll horizontally to follow the flow →</p>
    <div class="architecture-diagram" role="group" tabindex="0" aria-label="${escapeHTML(architecture.title)}">
      <div class="architecture-track">
      ${architecture.layers.map((layer, index) => `
        <section class="architecture-layer" aria-label="Layer ${index + 1}: ${escapeHTML(layer.name)}">
          <div class="architecture-layer-heading"><span>Layer ${String(index + 1).padStart(2, "0")}</span><h3>${escapeHTML(layer.name)}</h3></div>
          <div class="architecture-components">
            ${layer.components.map((component) => `
              <article class="architecture-component">
                <h4>${escapeHTML(component.title)}</h4>
                <p>${escapeHTML(component.detail)}</p>
              </article>`).join("")}
          </div>
        </section>
        <div class="architecture-handoff" aria-label="Handoff: ${escapeHTML(layer.handoff)}">
        <span aria-hidden="true">→</span><p><strong>Handoff:</strong> ${escapeHTML(layer.handoff)}</p>
        </div>`).join("")}
      </div>
    </div>
    <p class="visual-alt"><strong>How to read it:</strong> Follow the layers from left to right. Each handoff states what information moves to the next boundary; each component is a responsibility, not necessarily a separate server.</p>
  </section>`;
}

function renderLesson() {
  const lesson = content.lessons[state.activeIndex];
  disposeAgentModel();
  const previous = state.activeIndex > 0;
  const next = state.activeIndex < content.lessons.length - 1;
  const references = lesson.references.map((reference) =>
    `<a href="${escapeHTML(reference.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(reference.author)} · ${escapeHTML(reference.title)} ↗</a>`
  ).join("");
  const toc = [
    ["goals", "Learning goals"], ["idea", "The big idea"], ["detailed-concepts", "Detailed concepts"],
    ["scenario", "Scenario"], ["math", "Mathematical lens"], ["worked", "Worked example"],
    ["visual", "Visual model"], ["architecture", "Architecture diagram"],
    ["code", "Code example"], ["misconception", "Common misconception"], ["practice", "Practice"]
  ];
  document.getElementById("lesson-position").textContent = `LESSON ${String(state.activeIndex + 1).padStart(2, "0")} / ${String(content.lessons.length).padStart(2, "0")}`;
  document.getElementById("lesson-toc").innerHTML = `<span class="section-kicker">IN THIS LESSON</span>${toc.map(([id, title], index) => `<a href="#${id}">${escapeHTML(title)}<span>${String(index + 1).padStart(2, "0")}</span></a>`).join("")}`;

  const bookmarks = loadBookmarks();
  const isBookmarked = bookmarks.includes(lesson.id);
  document.getElementById("lesson-content").innerHTML = `
    <header class="lesson-header">
      <span class="section-kicker">AGENTIC AI · LESSON ${String(state.activeIndex + 1).padStart(2, "0")}</span>
      <h1>${escapeHTML(lesson.title)}</h1>
      <p>${escapeHTML(lesson.why)}</p>
      <div class="lesson-tags"><span>${escapeHTML(lesson.level)}</span><span>${escapeHTML(lesson.duration)}</span><span>Prerequisite: ${escapeHTML(lesson.prerequisites)}</span></div>
    </header>
    <section class="lesson-content-block" id="goals">
      <h2>Learning goals</h2>
      <ul class="goal-list">${lesson.goals.map((goal) => `<li>${escapeHTML(goal)}</li>`).join("")}</ul>
    </section>
    <section class="lesson-content-block" id="idea">
      <h2>The big idea</h2>
      <p>${escapeHTML(lesson.analogy)}</p>
    </section>
    ${deepDiveMarkup(lesson.deepDive)}
    <section class="lesson-content-block scenario-card" id="scenario">
      <h2>Realistic scenario</h2>
      <p>${escapeHTML(lesson.scenario)}</p>
    </section>
    <section class="lesson-content-block formal-card" id="math">
      <h2>Formal model and mathematical lens</h2>
      <div class="equation"><code>${escapeHTML(lesson.formula)}</code></div>
      <p>${escapeHTML(lesson.symbols)}</p>
    </section>
    <section class="lesson-content-block" id="worked">
      <h2>Numerical worked example</h2>
      <details class="worked-details" open>
        <summary>${escapeHTML(lesson.worked.context)}</summary>
        <div class="details-content">
          <ol>${lesson.worked.steps.map((step) => `<li>${escapeHTML(step)}</li>`).join("")}</ol>
          <p class="result-note"><strong>Interpretation and limitation:</strong> ${escapeHTML(lesson.worked.result)}</p>
        </div>
      </details>
    </section>
    ${visualMarkup(lesson)}
    ${architectureMarkup(lesson.architecture)}
    <section class="lesson-content-block" id="code">
      <div class="code-toolbar"><h2>Readable Python example</h2><button type="button" data-copy-code>Copy code</button></div>
      <pre class="code-block"><code>${escapeHTML(lesson.code)}</code></pre>
      <div class="expected-output"><strong>Expected output</strong><pre>${escapeHTML(lesson.output)}</pre></div>
    </section>
    <section class="lesson-content-block misconception" id="misconception">
      <h2>Common misconception</h2>
      <p>${escapeHTML(lesson.misconception)}</p>
    </section>
    <section class="lesson-content-block" id="practice">
      <h2>Check your understanding</h2>
      <details class="answer-details"><summary>Knowledge check: ${escapeHTML(lesson.check.question)}</summary><div class="details-content"><p>${escapeHTML(lesson.check.answer)}</p></div></details>
      <details class="answer-details"><summary>Practice challenge and worked solution</summary><div class="details-content"><p><strong>Challenge:</strong> ${escapeHTML(lesson.challenge.question)}</p><p><strong>Worked solution:</strong> ${escapeHTML(lesson.challenge.solution)}</p></div></details>
    </section>
    <section class="lesson-content-block" id="further-reading">
      <h2>Further reading</h2>
      <p>These are references for extending the original explanation in this lesson.</p>
      <div class="reference-links">${references}</div>
    </section>
    <nav class="lesson-navigation" aria-label="Lesson navigation">
      <button class="button button-outline" type="button" data-lesson-delta="-1" ${previous ? "" : "disabled"}>← Previous</button>
      <button class="button button-outline bookmark-button ${isBookmarked ? "saved" : ""}" type="button" data-bookmark>${isBookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
      <span>Lesson ${state.activeIndex + 1} of ${content.lessons.length}</span>
      <button class="button button-blue" type="button" data-lesson-delta="1" ${next ? "" : "disabled"}>${next ? "Next lesson →" : "End of learning path"}</button>
    </nav>`;

  renderLessonNavigation();
  if (lesson.id === "agentic-foundations") {
    initializeAgentModel();
  }
}

function openLesson(index) {
  if (!Number.isInteger(index) || index < 0 || index >= content.lessons.length) return;
  state.activeIndex = index;
  saveLastLesson(content.lessons[index]);
  renderHome();
  setView("lesson");
  renderLesson();
}

function renderInterviews() {
  const bands = [...new Set(content.interviews.map((item) => item.band))];
  document.getElementById("interview-count").textContent = String(content.interviews.length);
  const select = document.getElementById("experience-filter");
  const currentValue = state.interviewBand;
  select.innerHTML = `<option value="all">All experience levels</option>${bands.map((band) => `<option value="${escapeHTML(band)}">${escapeHTML(band)}</option>`).join("")}`;
  select.value = bands.includes(currentValue) ? currentValue : "all";
  state.interviewBand = select.value;
  const query = state.interviewSearch.trim().toLowerCase();
  const matches = content.interviews.filter((item) =>
    (state.interviewBand === "all" || item.band === state.interviewBand) &&
    (!query || JSON.stringify(item).toLowerCase().includes(query))
  );
  document.getElementById("interview-results").textContent = `${matches.length} scenario questions`;
  document.getElementById("interview-list").innerHTML = matches.length
    ? matches.map((item) => `<details class="interview-item">
      <summary><span class="interview-band">${escapeHTML(item.band)} · ${escapeHTML(item.topic)}</span>${escapeHTML(item.question)}</summary>
      <div class="interview-body">
        <p><strong>Scenario:</strong> ${escapeHTML(item.scenario)}</p>
        <p><strong>Example answer:</strong> ${escapeHTML(item.sample)}</p>
        <p><strong>How to answer:</strong> ${escapeHTML(item.tip)}</p>
        <p><strong>Likely follow-up:</strong> ${escapeHTML(item.followUp)}</p>
      </div>
    </details>`).join("")
    : `<div class="empty-state">No questions match those filters.</div>`;
}

function renderGlossary() {
  const query = state.glossarySearch.trim().toLowerCase();
  const terms = content.glossary.filter(([term, definition]) => !query || `${term} ${definition}`.toLowerCase().includes(query));
  document.getElementById("glossary-grid").innerHTML = terms.length
    ? terms.map(([term, definition]) => `<article class="glossary-item"><h2>${escapeHTML(term)}</h2><p>${escapeHTML(definition)}</p></article>`).join("")
    : `<div class="empty-state">No matching terms. Try another search.</div>`;
}

function renderReferences() {
  document.getElementById("reference-list").innerHTML = content.references.map((reference) => `
    <article class="reference-card">
      <span class="section-kicker">FURTHER READING</span>
      <h2>${escapeHTML(reference.title)}</h2>
      <p class="reference-author">${escapeHTML(reference.author)}</p>
      <a href="${escapeHTML(reference.url)}" target="_blank" rel="noopener noreferrer">Open source ↗</a>
    </article>`).join("");
}

function disposeAgentModel() {
  if (!modelRuntime) return;
  cancelAnimationFrame(modelRuntime.frame);
  modelRuntime.resizeObserver?.disconnect();
  modelRuntime.renderer.dispose();
  modelRuntime = null;
}

function updateModelBudget(value) {
  const budget = Number(value);
  const requiredCalls = 3;
  const output = document.getElementById("model-budget-output");
  const result = document.getElementById("model-result");
  const status = document.getElementById("model-status");
  if (!output || !result || !status) return;

  const ceiling = (budget * 0.02).toFixed(2);
  output.textContent = `${budget} calls`;
  result.textContent = `Cost ceiling = ${budget} allowed calls × $0.02 per call = $${ceiling}. The example needs ${requiredCalls} read-only tool calls. ${
    budget >= requiredCalls
      ? `${budget - requiredCalls} call${budget - requiredCalls === 1 ? "" : "s"} remain; the system still stops once it has enough evidence.`
      : "This budget is too small to finish the example; stop and explain that evidence is incomplete rather than guessing."
  }`;
  status.textContent = `Tool budget ${budget} / ${requiredCalls} required`;

  if (modelRuntime) {
    modelRuntime.nodes.forEach(({ mesh, actionNode }, index) => {
      const active = !actionNode || budget >= requiredCalls;
      mesh.material.color.set(active ? (actionNode ? "#30a37b" : "#2182bd") : "#a8b7c5");
      mesh.scale.setScalar(index === 2 ? 1.16 : 1);
    });
    modelRuntime.renderer.render(modelRuntime.scene, modelRuntime.camera);
  }
}

async function initializeAgentModel() {
  const stage = document.getElementById("agent-model-stage");
  const canvas = document.getElementById("agent-model-canvas");
  if (!stage || !canvas) return;
  try {
    const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js");
    if (!document.getElementById("agent-model-canvas")) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 7.4);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    renderer.setClearColor(0x000000, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.3));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2);
    keyLight.position.set(2, 4, 5);
    scene.add(keyLight);
    const group = new THREE.Group();
    scene.add(group);
    const positions = [
      [-2.05, 0.85, 0.1],
      [-1.0, 1.18, 0.62],
      [0.25, 0.48, -0.5],
      [1.45, -0.36, 0.45],
      [0.35, -1.45, -0.15]
    ];
    const labels = ["Goal", "Observe", "Decide", "Act", "Verify"];
    const nodes = positions.map((position, index) => {
      const material = new THREE.MeshStandardMaterial({ color: index >= 3 ? "#30a37b" : "#2182bd", roughness: 0.34, metalness: 0.06 });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(index === 2 ? 0.3 : 0.24, 28, 20), material);
      mesh.position.set(...position);
      group.add(mesh);
      return { mesh, actionNode: index >= 3, label: labels[index] };
    });
    const path = [...positions, positions[1]].map((position) => new THREE.Vector3(...position));
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(path);
    const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: "#7fa7c5", transparent: true, opacity: 0.88 }));
    group.add(line);
    const axes = new THREE.AxesHelper(1.7);
    axes.position.set(-2.2, -1.65, -0.5);
    group.add(axes);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    canvas.addEventListener("pointerdown", (event) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!dragging || !modelRuntime) return;
      group.rotation.y += (event.clientX - lastX) * 0.008;
      group.rotation.x += (event.clientY - lastY) * 0.006;
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.render(scene, camera);
    });
    canvas.addEventListener("pointerup", () => { dragging = false; });
    canvas.addEventListener("pointercancel", () => { dragging = false; });
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      camera.position.z = Math.max(4.5, Math.min(10, camera.position.z + event.deltaY * 0.006));
      renderer.render(scene, camera);
    }, { passive: false });
    canvas.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") group.rotation.y -= 0.15;
      else if (event.key === "ArrowRight") group.rotation.y += 0.15;
      else if (event.key === "ArrowUp") group.rotation.x -= 0.12;
      else if (event.key === "ArrowDown") group.rotation.x += 0.12;
      else if (event.key === "+" || event.key === "=") camera.position.z = Math.max(4.5, camera.position.z - 0.35);
      else if (event.key === "-") camera.position.z = Math.min(10, camera.position.z + 0.35);
      else if (event.key.toLowerCase() === "r") resetModelView(group, camera);
      else return;
      event.preventDefault();
      renderer.render(scene, camera);
    });
    stage.querySelectorAll("[data-model-action]").forEach((button) => button.addEventListener("click", () => {
      const action = button.dataset.modelAction;
      if (action === "rotate-left") group.rotation.y -= 0.2;
      else if (action === "rotate-right") group.rotation.y += 0.2;
      else if (action === "zoom-in") camera.position.z = Math.max(4.5, camera.position.z - 0.5);
      else if (action === "zoom-out") camera.position.z = Math.min(10, camera.position.z + 0.5);
      else if (action === "reset") resetModelView(group, camera);
      renderer.render(scene, camera);
    }));

    const resizeObserver = new ResizeObserver(() => {
      if (!modelRuntime) return;
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(stage);
    modelRuntime = { scene, camera, renderer, group, nodes, resizeObserver, frame: 0 };
    updateModelBudget(document.getElementById("model-action-budget").value);
  } catch (error) {
    console.error("Could not initialize the Agentic AI 3D model.", error);
    stage.innerHTML = `<p class="model-error">The 3D model could not start in this browser. Use the labeled text alternative below; the lesson content remains available.</p>`;
  }
}

function resetModelView(group, camera) {
  group.rotation.set(0, 0, 0);
  camera.position.set(0, 0, 7.4);
}

document.addEventListener("click", async (event) => {
  const viewLink = event.target.closest("[data-view]");
  if (viewLink) {
    setView(viewLink.dataset.view);
    if (viewLink.dataset.view === "curriculum") renderCurriculum();
    if (viewLink.dataset.view === "interviews") renderInterviews();
    if (viewLink.dataset.view === "glossary") renderGlossary();
    return;
  }
  if (event.target.closest("#start-learning")) {
    openLesson(state.activeIndex);
    return;
  }
  const lessonLink = event.target.closest("[data-lesson]");
  if (lessonLink) {
    openLesson(Number(lessonLink.dataset.lesson));
    return;
  }
  const deltaButton = event.target.closest("[data-lesson-delta]");
  if (deltaButton) {
    const nextIndex = state.activeIndex + Number(deltaButton.dataset.lessonDelta);
    if (nextIndex >= 0 && nextIndex < content.lessons.length) openLesson(nextIndex);
    return;
  }
  if (event.target.closest("[data-bookmark]")) {
    const lesson = content.lessons[state.activeIndex];
    const bookmarks = loadBookmarks();
    const updated = bookmarks.includes(lesson.id)
      ? bookmarks.filter((id) => id !== lesson.id)
      : [...bookmarks, lesson.id];
    saveBookmarks(updated);
    renderLesson();
    showToast(updated.includes(lesson.id) ? "Lesson bookmarked." : "Bookmark removed.");
    return;
  }
  if (event.target.closest("[data-copy-code]")) {
    try {
      const code = document.querySelector(".code-block code").textContent;
      await navigator.clipboard.writeText(code);
      showToast("Lesson code copied to clipboard.");
    } catch (error) {
      console.warn("Could not copy the lesson code.", error);
      showToast("Clipboard access is unavailable in this browser.");
    }
    return;
  }
  const levelButton = event.target.closest("[data-level]");
  if (levelButton) {
    state.difficulty = levelButton.dataset.level;
    document.querySelectorAll("[data-level]").forEach((button) => {
      const active = button === levelButton;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderCurriculum();
  }
});

document.getElementById("global-search").addEventListener("input", (event) => {
  const query = event.target.value.trim();
  state.search = query;
  if (!query) {
    if (state.view === "curriculum") renderCurriculum();
    return;
  }
  const lessonMatches = content.lessons.some((lesson) => lessonSearchText(lesson).includes(query.toLowerCase()));
  if (lessonMatches) {
    state.difficulty = "all";
    document.querySelectorAll("[data-level]").forEach((button) => {
      const active = button.dataset.level === "all";
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    setView("curriculum");
    renderCurriculum();
    return;
  }
  const glossaryMatches = content.glossary.some(([term, definition]) => `${term} ${definition}`.toLowerCase().includes(query.toLowerCase()));
  if (glossaryMatches) {
    state.glossarySearch = query;
    setView("glossary");
    renderGlossary();
    document.getElementById("glossary-search").value = query;
    return;
  }
  const interviewMatches = content.interviews.some((item) => JSON.stringify(item).toLowerCase().includes(query.toLowerCase()));
  if (interviewMatches) {
    state.interviewSearch = query;
    state.interviewBand = "all";
    document.querySelector("#experience-filter").value = "all";
    setView("interviews");
    renderInterviews();
    document.getElementById("interview-search").value = query;
    return;
  }
  setView("curriculum");
  document.getElementById("curriculum-count").textContent = "0 matching lessons";
  document.getElementById("course-list").innerHTML = `<div class="empty-state">No matching Agentic AI lessons. Try “tool”, “memory”, “risk”, or “evaluation”.</div>`;
});

document.getElementById("experience-filter").addEventListener("change", (event) => {
  state.interviewBand = event.target.value;
  renderInterviews();
});
document.getElementById("interview-search").addEventListener("input", (event) => {
  state.interviewSearch = event.target.value;
  renderInterviews();
});
document.getElementById("glossary-search").addEventListener("input", (event) => {
  state.glossarySearch = event.target.value;
  renderGlossary();
});
document.addEventListener("input", (event) => {
  if (event.target.id === "model-action-budget") updateModelBudget(event.target.value);
});
document.getElementById("menu-button").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("sidebar-close").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.getElementById("global-search").focus();
  }
  if (event.key === "Escape") document.getElementById("sidebar").classList.remove("open");
});

renderLessonNavigation();
renderHome();
renderCurriculum();
renderInterviews();
renderGlossary();
renderReferences();
