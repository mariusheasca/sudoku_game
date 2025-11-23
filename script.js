const boardEl = document.getElementById("board");
const messageEl = document.getElementById("message");
const difficultyEl = document.getElementById("difficulty");
const newBtn = document.getElementById("new");
const checkBtn = document.getElementById("check");
const solveBtn = document.getElementById("solve");
const clearBtn = document.getElementById("clear");
const timerEl = document.getElementById("timer");
const fireworksCanvas = document.getElementById("fireworks");
const fireworksCtx = fireworksCanvas?.getContext("2d");
const playerSelect = document.getElementById("player");
const addPlayerBtn = document.getElementById("add-player");
const currentPlayerPill = document.getElementById("current-player");
const hallList = document.getElementById("hall-list");
const themeSelect = document.getElementById("theme");
const playerModal = document.getElementById("player-modal");
const playerInput = document.getElementById("player-input");
const playerSaveBtn = document.getElementById("player-save");
const playerCancelBtn = document.getElementById("player-cancel");
const scrollLockBtn = document.getElementById("scroll-lock");

let puzzle = createEmptyBoard();
let solution = createEmptyBoard();
let hasWon = false;
let dragSource = null;
let selectedInput = null;
let longPressTimer = null;
let touchDragSource = null;
let scrollLocked = false;

let startTime = null;
let elapsedMs = 0;
let timerInterval = null;

let fireworksParticles = [];
let fireworksRaf = null;
let fireworksSpawner = null;

const STORAGE_KEYS = {
  players: "sudokuPlayers",
  currentPlayer: "sudokuCurrentPlayer",
  hall: "sudokuHallOfFame",
  theme: "sudokuTheme"
};

const themes = {
  sunset: {
    accent: "#ff7a1f",
    accent2: "#22d3ee",
    highlight: "rgba(255, 122, 31, 0.4)"
  },
  neon: {
    accent: "#12ff6e",
    accent2: "#8bffb0",
    highlight: "rgba(18, 255, 110, 0.45)"
  },
  ocean: {
    accent: "#34d1ff",
    accent2: "#5ce1ff",
    highlight: "rgba(52, 209, 255, 0.42)"
  },
  candy: {
    accent: "#ff2ebd",
    accent2: "#9c6bff",
    highlight: "rgba(255, 46, 189, 0.45)"
  }
};

function createEmptyBoard() {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function findEmpty(board) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) return [r, c];
    }
  }
  return null;
}

function isSafe(board, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num || board[i][col] === num) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (board[r][c] === num) return false;
    }
  }
  return true;
}

function solveBoard(board) {
  const empty = findEmpty(board);
  if (!empty) return true;
  const [row, col] = empty;
  for (const num of shuffle([1,2,3,4,5,6,7,8,9])) {
    if (isSafe(board, row, col, num)) {
      board[row][col] = num;
      if (solveBoard(board)) return true;
      board[row][col] = 0;
    }
  }
  return false;
}

function countSolutions(board, limit = 2) {
  const empty = findEmpty(board);
  if (!empty) return 1;
  const [row, col] = empty;
  let count = 0;
  for (const num of [1,2,3,4,5,6,7,8,9]) {
    if (isSafe(board, row, col, num)) {
      board[row][col] = num;
      count += countSolutions(board, limit);
      if (count >= limit) break;
      board[row][col] = 0;
    }
  }
  board[row][col] = 0;
  return count;
}

function hasUniqueSolution(board) {
  const copy = cloneBoard(board);
  return countSolutions(copy, 2) === 1;
}

function generateFullBoard() {
  const board = createEmptyBoard();
  solveBoard(board);
  return board;
}

function removeCells(fullBoard, clues) {
  const puzzleBoard = cloneBoard(fullBoard);
  const cells = shuffle(Array.from({ length: 81 }, (_, i) => i));
  let remaining = 81;
  for (const idx of cells) {
    if (remaining <= clues) break;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const backup = puzzleBoard[r][c];
    puzzleBoard[r][c] = 0;
    if (!hasUniqueSolution(puzzleBoard)) {
      puzzleBoard[r][c] = backup;
    } else {
      remaining--;
    }
  }
  return puzzleBoard;
}

function cloneBoard(board) {
  return board.map(row => [...row]);
}

function makePuzzle(level = "medium") {
  const cluesMap = { easy: 40, medium: 32, hard: 26 };
  const clues = cluesMap[level] ?? cluesMap.medium;
  const full = generateFullBoard();
  const puzzleBoard = removeCells(full, clues);
  return { puzzle: puzzleBoard, solution: full };
}

function renderBoard(board) {
  boardEl.innerHTML = "";
  clearSelected();
  boardEl.addEventListener("contextmenu", e => e.preventDefault(), { once: true });
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      if (r % 3 === 0) cell.classList.add("top");
      if (c % 3 === 0) cell.classList.add("left");
      if (r === 8) cell.classList.add("bottom");
      if (c === 8) cell.classList.add("right");
      const shade = (Math.floor(r / 3) + Math.floor(c / 3)) % 2 === 0;
      if (shade) cell.classList.add("shade");

      const input = document.createElement("input");
      input.setAttribute("inputmode", "numeric");
      input.setAttribute("aria-label", `Row ${r + 1} Column ${c + 1}`);
      input.maxLength = 1;
      input.dataset.row = r;
      input.dataset.col = c;
      if (board[r][c] !== 0) {
        input.value = board[r][c];
        input.readOnly = true;
      }

      input.draggable = !input.readOnly;
      input.addEventListener("input", handleInput);
      input.addEventListener("focus", () => input.select());
      input.addEventListener("dragstart", handleDragStart);
      input.addEventListener("dragover", handleDragOver);
      input.addEventListener("dragleave", handleDragLeave);
      input.addEventListener("drop", handleDrop);
      input.addEventListener("dragend", handleDragEnd);
      input.addEventListener("touchstart", handleTouchStart, { passive: true });
      input.addEventListener("touchmove", handleTouchMove, { passive: false });
      input.addEventListener("touchend", handleTouchEnd);

      cell.appendChild(input);
      boardEl.appendChild(cell);
    }
  }
}

function handleInput(e) {
  const value = e.target.value.replace(/[^1-9]/g, "");
  e.target.value = value;
  updateLiveStatus();
}

function updateLiveStatus() {
  const board = readBoardFromInputs();
  const conflicts = findConflicts(board);
  applyHighlights(conflicts);
  const hasEntries = board.some(row => row.some(v => v !== 0));
  if (!hasEntries) {
    setMessage("Good luck!", "muted");
    return;
  }
  setMessage(conflicts.length ? "There are conflicts in the grid." : "Looking good so far.", conflicts.length ? "invalid" : "valid");
}

function setMessage(text, tone = "muted") {
  const colors = { muted: "var(--muted)", invalid: "var(--invalid)", valid: "var(--valid)" };
  messageEl.textContent = text;
  messageEl.style.color = colors[tone] || colors.muted;
}

function readBoardFromInputs() {
  const board = createEmptyBoard();
  const inputs = boardEl.querySelectorAll("input");
  inputs.forEach(input => {
    const r = Number(input.dataset.row);
    const c = Number(input.dataset.col);
    const v = Number(input.value);
    board[r][c] = Number.isInteger(v) && v >= 1 && v <= 9 ? v : 0;
  });
  return board;
}

function applyHighlights(conflicts) {
  clearHighlights();
  const cells = boardEl.querySelectorAll(".cell");
  conflicts.forEach(([r, c]) => {
    const idx = r * 9 + c;
    cells[idx].classList.add("invalid");
  });
}

function clearHighlights() {
  boardEl.querySelectorAll(".cell").forEach(cell => cell.classList.remove("invalid", "valid"));
}

function findConflicts(board) {
  const conflicts = [];
  for (let i = 0; i < 9; i++) {
    const rowSeen = new Map();
    const colSeen = new Map();
    for (let j = 0; j < 9; j++) {
      const rowVal = board[i][j];
      const colVal = board[j][i];
      if (rowVal) {
        if (rowSeen.has(rowVal)) {
          conflicts.push([i, j], [i, rowSeen.get(rowVal)]);
        } else rowSeen.set(rowVal, j);
      }
      if (colVal) {
        if (colSeen.has(colVal)) {
          conflicts.push([j, i], [colSeen.get(colVal), i]);
        } else colSeen.set(colVal, j);
      }
    }
  }
  for (let boxRow = 0; boxRow < 3; boxRow++) {
    for (let boxCol = 0; boxCol < 3; boxCol++) {
      const seen = new Map();
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const row = boxRow * 3 + r;
          const col = boxCol * 3 + c;
          const val = board[row][col];
          if (val) {
            const key = `${val}`;
            if (seen.has(key)) {
              const [pr, pc] = seen.get(key);
              conflicts.push([row, col], [pr, pc]);
            } else {
              seen.set(key, [row, col]);
            }
          }
        }
      }
    }
  }
  return conflicts.filter((pos, idx) => conflicts.findIndex(p => p[0] === pos[0] && p[1] === pos[1]) === idx);
}

function checkBoard() {
  const current = readBoardFromInputs();
  const conflicts = findConflicts(current);
  applyHighlights(conflicts);
  if (conflicts.length) {
    setMessage("Conflicts detected. Fix duplicates in rows, columns, or boxes.", "invalid");
    return;
  }
  const isComplete = current.every(row => row.every(v => v !== 0));
  if (!isComplete) {
    setMessage("No conflicts so far. Keep going!", "valid");
    return;
  }
  const matchesSolution = current.every((row, r) => row.every((v, c) => v === solution[r][c]));
  if (matchesSolution) {
    handleWin("Solved! Nicely done.");
  } else {
    setMessage("This solution is not correct yet.", "invalid");
  }
}

function handleWin(message = "Solved! Nicely done.") {
  if (hasWon) return;
  hasWon = true;
  markCompleted();
  stopTimer();
  const timeText = formatTime(getElapsedMs());
  setMessage(`${message} Time: ${timeText}.`, "valid");
  recordHallOfFame(getElapsedMs());
  renderHallOfFame();
  startFireworks();
}

function markCompleted() {
  boardEl.querySelectorAll(".cell").forEach(cell => cell.classList.add("valid"));
}

function fillSolution() {
  const cells = boardEl.querySelectorAll("input");
  cells.forEach(input => {
    const r = Number(input.dataset.row);
    const c = Number(input.dataset.col);
    input.value = solution[r][c] || "";
  });
  clearHighlights();
  handleWin("Filled with the solution.");
}

function clearEditable() {
  const inputs = boardEl.querySelectorAll("input");
  inputs.forEach(input => {
    if (!input.readOnly) input.value = "";
  });
  clearHighlights();
  clearSelected();
  clearTouchDrag();
  hasWon = false;
  setMessage("Board cleared. Enter your own numbers or start a new puzzle.");
}

function loadNewPuzzle() {
  hasWon = false;
  dragSource = null;
  clearSelected();
  clearTouchDrag();
  stopFireworks();
  setMessage("Building a new puzzle...", "muted");
  boardEl.style.pointerEvents = "none";
  setTimeout(() => {
    const { puzzle: p, solution: s } = makePuzzle(difficultyEl.value);
    puzzle = p;
    solution = s;
    renderBoard(puzzle);
    resetAndStartTimer();
    setMessage("New puzzle ready. Have fun!", "valid");
    boardEl.style.pointerEvents = "auto";
    renderHallOfFame();
  }, 50);
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getElapsedMs() {
  return startTime ? elapsedMs + (Date.now() - startTime) : elapsedMs;
}

function updateTimerDisplay() {
  if (!timerEl) return;
  timerEl.textContent = formatTime(getElapsedMs());
}

function resetAndStartTimer() {
  elapsedMs = 0;
  startTime = Date.now();
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(updateTimerDisplay, 1000);
  updateTimerDisplay();
}

function stopTimer() {
  if (startTime) {
    elapsedMs += Date.now() - startTime;
    startTime = null;
  }
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  updateTimerDisplay();
}

function handleDragStart(e) {
  const input = e.target;
  if (input.readOnly || !input.value) {
    e.preventDefault();
    dragSource = null;
    return;
  }
  dragSource = input;
  input.parentElement.classList.add("dragging");
}

function handleDragOver(e) {
  if (!dragSource) return;
  const target = e.currentTarget;
  if (target.readOnly) return;
  e.preventDefault();
  target.parentElement.classList.add("drop-target");
}

function handleDragLeave(e) {
  e.currentTarget.parentElement.classList.remove("drop-target");
}

function handleDrop(e) {
  if (!dragSource) return;
  e.preventDefault();
  const target = e.currentTarget;
  target.parentElement.classList.remove("drop-target");
  if (target.readOnly || dragSource.readOnly || dragSource === target) return;
  const temp = dragSource.value;
  dragSource.value = target.value;
  target.value = temp;
  updateLiveStatus();
}

function handleDragEnd(e) {
  e.target.parentElement.classList.remove("dragging");
  boardEl.querySelectorAll(".drop-target").forEach(cell => cell.classList.remove("drop-target"));
  dragSource = null;
}

function handleTouchStart(e) {
  const input = e.currentTarget;
  if (input.readOnly || !input.value) return;
  longPressTimer = setTimeout(() => {
    touchDragSource = input;
    input.parentElement.classList.add("dragging");
  }, 200);
}

function handleTouchMove(e) {
  if (!touchDragSource) return;
  e.preventDefault();
  const touch = e.touches[0];
  const target = document.elementFromPoint(touch.clientX, touch.clientY);
  highlightDropTarget(target);
}

function handleTouchEnd(e) {
  clearTimeout(longPressTimer);
  if (!touchDragSource) return;
  const touch = e.changedTouches[0];
  const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
  const targetInput = targetEl?.closest(".cell")?.querySelector("input");
  if (targetInput && !targetInput.readOnly && targetInput !== touchDragSource) {
    const temp = touchDragSource.value;
    touchDragSource.value = targetInput.value;
    targetInput.value = temp;
    updateLiveStatus();
  }
  clearTouchDrag();
}

function highlightDropTarget(target) {
  boardEl.querySelectorAll(".drop-target").forEach(cell => cell.classList.remove("drop-target"));
  const input = target?.closest?.(".cell")?.querySelector?.("input");
  if (input && !input.readOnly && touchDragSource) {
    input.parentElement.classList.add("drop-target");
  }
}

function clearTouchDrag() {
  boardEl.querySelectorAll(".drop-target").forEach(cell => cell.classList.remove("drop-target"));
  if (touchDragSource?.parentElement) {
    touchDragSource.parentElement.classList.remove("dragging");
  }
  touchDragSource = null;
}

function selectInput(input) {
  clearSelected();
  selectedInput = input;
  input.parentElement.classList.add("selected");
}

function clearSelected() {
  if (selectedInput && selectedInput.parentElement) {
    selectedInput.parentElement.classList.remove("selected");
  }
  selectedInput = null;
}

function startFireworks(duration = 6000) {
  if (!fireworksCanvas || !fireworksCtx) return;
  stopFireworks();
  fireworksCanvas.classList.add("show");
  resizeFireworks();
  const spawn = () => spawnBurst();
  spawn();
  fireworksSpawner = setInterval(spawn, 280);
  const animate = () => {
    fireworksCtx.clearRect(0, 0, fireworksCanvas.width, fireworksCanvas.height);
    fireworksParticles = fireworksParticles.filter(p => p.alpha > 0.05);
    fireworksParticles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.02;
      p.alpha *= p.decay;
      fireworksCtx.globalAlpha = p.alpha;
      fireworksCtx.fillStyle = p.color;
      fireworksCtx.shadowColor = p.color;
      fireworksCtx.shadowBlur = 12;
      fireworksCtx.beginPath();
      fireworksCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      fireworksCtx.fill();
    });
    fireworksCtx.globalAlpha = 1;
    fireworksCtx.shadowBlur = 0;
    fireworksRaf = requestAnimationFrame(animate);
  };
  fireworksRaf = requestAnimationFrame(animate);
  setTimeout(stopFireworks, duration);
}

function spawnBurst() {
  const colors = ["#f97316", "#38bdf8", "#a78bfa", "#facc15", "#22c55e", "#ef4444", "#ec4899"];
  const x = Math.random() * fireworksCanvas.width;
  const y = Math.random() * fireworksCanvas.height * 0.55 + 60;
  const count = 36 + Math.floor(Math.random() * 12);
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.15;
    const speed = 2 + Math.random() * 3.5;
    fireworksParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + Math.random() * 3.5,
      alpha: 1,
      decay: 0.94 + Math.random() * 0.04,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

function stopFireworks() {
  if (!fireworksCanvas || !fireworksCtx) return;
  fireworksCanvas.classList.remove("show");
  if (fireworksRaf) cancelAnimationFrame(fireworksRaf);
  if (fireworksSpawner) clearInterval(fireworksSpawner);
  fireworksRaf = null;
  fireworksSpawner = null;
  fireworksParticles = [];
  fireworksCtx.clearRect(0, 0, fireworksCanvas.width, fireworksCanvas.height);
}

function resizeFireworks() {
  if (!fireworksCanvas) return;
  fireworksCanvas.width = window.innerWidth;
  fireworksCanvas.height = window.innerHeight;
}

function loadPlayers() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.players)) || [];
  } catch {
    return [];
  }
}

function savePlayers(list) {
  localStorage.setItem(STORAGE_KEYS.players, JSON.stringify(list));
}

function getCurrentPlayer() {
  return localStorage.getItem(STORAGE_KEYS.currentPlayer) || "";
}

function setCurrentPlayer(name) {
  if (!name) return;
  localStorage.setItem(STORAGE_KEYS.currentPlayer, name);
  if (playerSelect) playerSelect.value = name;
  if (currentPlayerPill) currentPlayerPill.textContent = name;
}

function promptForPlayer(defaultName = "") {
  const name = (prompt("Enter player name:", defaultName) || "").trim();
  return name || null;
}

function ensurePlayer() {
  let players = loadPlayers();
  let current = getCurrentPlayer();
  if (!players.length) {
    openPlayerModal("");
    return;
  } else if (!current || !players.includes(current)) {
    current = players[0];
    setCurrentPlayer(current);
  }
  updatePlayerSelect(players);
  if (currentPlayerPill) currentPlayerPill.textContent = getCurrentPlayer() || "—";
  if (!getCurrentPlayer()) openPlayerModal("");
}

function updatePlayerSelect(players = loadPlayers()) {
  if (!playerSelect) return;
  playerSelect.innerHTML = "";
  players.forEach(name => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    playerSelect.appendChild(option);
  });
  const current = getCurrentPlayer();
  if (current) playerSelect.value = current;
}

function addPlayer(name) {
  if (!name) return;
  const players = loadPlayers();
  if (!players.includes(name)) {
    players.push(name);
    savePlayers(players);
  }
  setCurrentPlayer(name);
  updatePlayerSelect(players);
  renderHallOfFame();
}

function handleAddPlayer() {
  openPlayerModal(getCurrentPlayer() || "");
}

function recordHallOfFame(timeMs) {
  const entry = {
    name: getCurrentPlayer() || "Player",
    ms: timeMs,
    difficulty: difficultyEl.value,
    date: new Date().toISOString()
  };
  let data = [];
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEYS.hall)) || [];
  } catch {
    data = [];
  }
  data.push(entry);
  localStorage.setItem(STORAGE_KEYS.hall, JSON.stringify(data));
}

function formatDate(iso) {
  try {
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}

function renderHallOfFame() {
  if (!hallList) return;
  let data = [];
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEYS.hall)) || [];
  } catch {
    data = [];
  }
  const filtered = data
    .filter(entry => entry.difficulty === difficultyEl.value)
    .sort((a, b) => a.ms - b.ms)
    .slice(0, 7);
  hallList.innerHTML = "";
  if (!filtered.length) {
    const li = document.createElement("li");
    li.textContent = "No records yet. Be the first!";
    li.style.color = "var(--muted)";
    hallList.appendChild(li);
    return;
  }
  filtered.forEach((entry, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <div>
        <strong>${entry.name}</strong>
        <div class="meta-line">${formatDate(entry.date)} • ${entry.difficulty}</div>
      </div>
      <div><span class="pill">${formatTime(entry.ms)}</span>${idx === 0 ? " 🏆" : ""}</div>
    `;
    hallList.appendChild(li);
  });
}

function applyTheme(themeName) {
  const theme = themes[themeName] || themes.sunset;
  const root = document.documentElement;
  root.style.setProperty("--accent", theme.accent);
  root.style.setProperty("--accent-2", theme.accent2);
  root.style.setProperty("--subgrid-highlight", theme.highlight);
  localStorage.setItem(STORAGE_KEYS.theme, themeName);
}

function restoreTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.theme) || "sunset";
  applyTheme(saved);
  if (themeSelect) themeSelect.value = saved;
}

function openPlayerModal(defaultName = "") {
  if (!playerModal) return;
  playerModal.classList.remove("hidden");
  playerInput.value = defaultName;
  setTimeout(() => playerInput?.focus(), 50);
}

function closePlayerModal() {
  playerModal?.classList.add("hidden");
  playerInput.blur();
}

function setScrollLock(on) {
  scrollLocked = on;
  document.body.classList.toggle("scroll-locked", on);
  if (scrollLockBtn) scrollLockBtn.textContent = on ? "Unlock scroll" : "Lock scroll";
}

function init() {
  renderBoard(puzzle);
  restoreTheme();
  ensurePlayer();
  loadNewPuzzle();
  newBtn.addEventListener("click", loadNewPuzzle);
  checkBtn.addEventListener("click", checkBoard);
  solveBtn.addEventListener("click", fillSolution);
  clearBtn.addEventListener("click", clearEditable);
  window.addEventListener("resize", resizeFireworks);
  playerSelect.addEventListener("change", e => {
    setCurrentPlayer(e.target.value);
    renderHallOfFame();
  });
  addPlayerBtn.addEventListener("click", handleAddPlayer);
  difficultyEl.addEventListener("change", renderHallOfFame);
  themeSelect.addEventListener("change", e => applyTheme(e.target.value));
  scrollLockBtn.addEventListener("click", () => setScrollLock(!scrollLocked));
  playerSaveBtn.addEventListener("click", () => {
    const name = (playerInput.value || "").trim();
    if (name) {
      addPlayer(name);
      closePlayerModal();
    }
  });
  playerCancelBtn.addEventListener("click", closePlayerModal);
  playerInput.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      playerSaveBtn.click();
    } else if (e.key === "Escape") {
      closePlayerModal();
    }
  });
  document.addEventListener("contextmenu", e => {
    if (e.target.closest(".board")) e.preventDefault();
  });
}

init();
