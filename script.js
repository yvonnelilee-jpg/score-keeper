/**
 * CozyBoard — setup (session + player count → Next), then per-player identity (Save / Edit),
 * score centered with −1 / +1 at bottom, submit & rankings.
 */

const COZYBOARD_STORAGE_KEY = "cozyboard_session";
const PLAYER_COUNT = 6;

const setupStep = document.getElementById("setup-step");
const gameStep = document.getElementById("game-step");
const sessionNameInput = document.getElementById("session-name");
const playerCountInput = document.getElementById("player-count");
const setupNextButton = document.getElementById("setup-next");
const setupErrorEl = document.getElementById("setup-error");
const gameSessionHeading = document.getElementById("game-session-heading");
const gamePlayersSummary = document.getElementById("game-players-summary");
const submitScoresButton = document.getElementById("submit-scores");
const rankingsList = document.getElementById("rankings-list");

/** @type {number} */
let activePlayerCount = 2;
/** @type {number[]} */
let playerScores = Array(PLAYER_COUNT).fill(0);
/** @type {boolean[]} */
let identitySaved = Array(PLAYER_COUNT).fill(false);

function defaultPersistedState() {
  return {
    sessionName: "",
    playerCount: 2,
    gameStarted: false,
    scores: Array(PLAYER_COUNT).fill(0),
    names: Array(PLAYER_COUNT).fill(""),
    avatars: Array(PLAYER_COUNT).fill("dice"),
    identitySaved: Array(PLAYER_COUNT).fill(false),
  };
}

function loadPersistedState() {
  const raw = localStorage.getItem(COZYBOARD_STORAGE_KEY);
  if (!raw) return defaultPersistedState();
  try {
    const parsed = JSON.parse(raw);
    const base = defaultPersistedState();
    const scores = [...base.scores];
    const names = [...base.names];
    const avatars = [...base.avatars];
    const idSaved = [...base.identitySaved];
    if (Array.isArray(parsed.scores)) {
      for (let i = 0; i < PLAYER_COUNT; i++) scores[i] = Number(parsed.scores[i]) || 0;
    }
    if (Array.isArray(parsed.names)) {
      for (let i = 0; i < PLAYER_COUNT; i++) names[i] = String(parsed.names[i] ?? "");
    }
    if (Array.isArray(parsed.avatars)) {
      for (let i = 0; i < PLAYER_COUNT; i++) avatars[i] = String(parsed.avatars[i] ?? "dice");
    }
    if (Array.isArray(parsed.identitySaved)) {
      for (let i = 0; i < PLAYER_COUNT; i++) idSaved[i] = Boolean(parsed.identitySaved[i]);
    }
    let playerCount = Number(parsed.playerCount);
    if (!Number.isFinite(playerCount) || playerCount < 1 || playerCount > 6) {
      playerCount = base.playerCount;
    }
    return {
      sessionName: typeof parsed.sessionName === "string" ? parsed.sessionName : base.sessionName,
      playerCount,
      gameStarted: Boolean(parsed.gameStarted),
      scores,
      names,
      avatars,
      identitySaved: idSaved,
    };
  } catch {
    return defaultPersistedState();
  }
}

function savePersistedState() {
  const names = [];
  const avatars = [];
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const nameInput = document.getElementById(`player-${i + 1}-name`);
    const avatarSelect = document.getElementById(`player-${i + 1}-avatar`);
    names.push(nameInput ? nameInput.value.trim() : "");
    avatars.push(avatarSelect ? avatarSelect.value : "dice");
  }
  const payload = {
    sessionName: sessionNameInput ? sessionNameInput.value.trim() : "",
    playerCount: activePlayerCount,
    gameStarted: gameStep && !gameStep.hidden,
    scores: [...playerScores],
    names,
    avatars,
    identitySaved: [...identitySaved],
  };
  localStorage.setItem(COZYBOARD_STORAGE_KEY, JSON.stringify(payload));
}

function getAvatarEmoji(avatarSelect) {
  const opt = avatarSelect.selectedOptions[0];
  return opt ? opt.textContent.trim() : "";
}

function displayNameForIndex(playerIndex) {
  const n = playerIndex + 1;
  const nameInput = document.getElementById(`player-${n}-name`);
  const raw = nameInput ? nameInput.value.trim() : "";
  return raw || `Player ${n}`;
}

function getCardElements(playerIndex) {
  const n = playerIndex + 1;
  return {
    card: document.getElementById(`player-card-${n}`),
    form: document.getElementById(`player-${n}-identity-form`),
    view: document.getElementById(`player-${n}-identity-view`),
    scoreBlock: document.getElementById(`player-${n}-score-block`),
    avatarDisplay: document.getElementById(`player-${n}-avatar-display`),
    nameDisplay: document.getElementById(`player-${n}-name-display`),
    editBtn: document.getElementById(`player-${n}-edit`),
    nameInput: document.getElementById(`player-${n}-name`),
    avatarSelect: document.getElementById(`player-${n}-avatar`),
  };
}

function syncIdentityDisplay(playerIndex) {
  const { avatarDisplay, nameDisplay } = getCardElements(playerIndex);
  const n = playerIndex + 1;
  const avatarSelect = document.getElementById(`player-${n}-avatar`);
  if (!avatarDisplay || !nameDisplay || !avatarSelect) return;
  avatarDisplay.textContent = getAvatarEmoji(avatarSelect);
  nameDisplay.textContent = displayNameForIndex(playerIndex);
}

function setCardIdentityMode(playerIndex, editing) {
  const { form, view, scoreBlock, editBtn } = getCardElements(playerIndex);
  if (!form || !view || !scoreBlock || !editBtn) return;
  if (editing) {
    form.hidden = false;
    view.hidden = true;
    scoreBlock.hidden = true;
    editBtn.hidden = true;
  } else {
    form.hidden = true;
    view.hidden = false;
    scoreBlock.hidden = false;
    editBtn.hidden = false;
    syncIdentityDisplay(playerIndex);
  }
}

function updatePlayerScoreDisplay(playerIndex) {
  const el = document.getElementById(`player-${playerIndex + 1}-score`);
  if (el) el.textContent = String(playerScores[playerIndex]);
}

function updateVisibleCards() {
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const { card } = getCardElements(i);
    if (!card) continue;
    const show = i < activePlayerCount;
    card.hidden = !show;
    if (show) {
      if (identitySaved[i]) {
        setCardIdentityMode(i, false);
      } else {
        setCardIdentityMode(i, true);
      }
      updatePlayerScoreDisplay(i);
    }
  }
}

function updateGameHeadings() {
  const name = sessionNameInput ? sessionNameInput.value.trim() : "";
  gameSessionHeading.textContent = name || "Game session";
  gamePlayersSummary.textContent = `${activePlayerCount} player${activePlayerCount === 1 ? "" : "s"}`;
}

function validateSetup() {
  const session = sessionNameInput ? sessionNameInput.value.trim() : "";
  const countRaw = playerCountInput ? playerCountInput.value : "2";
  const count = Number.parseInt(countRaw, 10);
  if (!session) {
    return "Enter a session name.";
  }
  if (!Number.isFinite(count) || count < 1 || count > 6) {
    return "Choose between 1 and 6 players.";
  }
  return null;
}

function showSetupError(message) {
  if (!setupErrorEl) return;
  if (message) {
    setupErrorEl.textContent = message;
    setupErrorEl.hidden = false;
  } else {
    setupErrorEl.textContent = "";
    setupErrorEl.hidden = true;
  }
}

function enterGameFromSetup() {
  const err = validateSetup();
  if (err) {
    showSetupError(err);
    return;
  }
  showSetupError("");
  activePlayerCount = Number.parseInt(playerCountInput.value, 10);
  playerScores = Array(PLAYER_COUNT).fill(0);
  identitySaved = Array(PLAYER_COUNT).fill(false);
  for (let i = 0; i < activePlayerCount; i++) {
    const nameInput = document.getElementById(`player-${i + 1}-name`);
    const avatarSelect = document.getElementById(`player-${i + 1}-avatar`);
    if (nameInput) nameInput.value = "";
    if (avatarSelect) avatarSelect.value = "dice";
  }
  rankingsList.innerHTML = "";
  if (setupStep) setupStep.hidden = true;
  if (gameStep) gameStep.hidden = false;
  updateGameHeadings();
  updateVisibleCards();
  savePersistedState();
  updateSubmitButtonState();
}

function allActiveIdentitiesSaved() {
  for (let i = 0; i < activePlayerCount; i++) {
    if (!identitySaved[i]) return false;
  }
  return true;
}

function hasAnyScoreAmongActive() {
  for (let i = 0; i < activePlayerCount; i++) {
    if (playerScores[i] !== 0) return true;
  }
  return false;
}

function updateSubmitButtonState() {
  const active = allActiveIdentitiesSaved() && hasAnyScoreAmongActive();
  submitScoresButton.disabled = !active;
  submitScoresButton.setAttribute("aria-disabled", active ? "false" : "true");
}

function savePlayerIdentity(playerIndex) {
  const { nameInput } = getCardElements(playerIndex);
  if (!nameInput) return;
  if (!nameInput.value.trim()) {
    nameInput.focus();
    nameInput.setCustomValidity("Enter a name");
    nameInput.reportValidity();
    return;
  }
  nameInput.setCustomValidity("");
  identitySaved[playerIndex] = true;
  setCardIdentityMode(playerIndex, false);
  savePersistedState();
  updateSubmitButtonState();
}

function editPlayerIdentity(playerIndex) {
  identitySaved[playerIndex] = false;
  setCardIdentityMode(playerIndex, true);
  savePersistedState();
  updateSubmitButtonState();
}

function incrementPlayerScore(playerIndex) {
  playerScores[playerIndex] += 1;
  updatePlayerScoreDisplay(playerIndex);
  savePersistedState();
  updateSubmitButtonState();
}

function decrementPlayerScore(playerIndex) {
  playerScores[playerIndex] -= 1;
  updatePlayerScoreDisplay(playerIndex);
  savePersistedState();
  updateSubmitButtonState();
}

function displayLabelForPlayer(playerIndex) {
  const n = playerIndex + 1;
  const nameInput = document.getElementById(`player-${n}-name`);
  const avatarSelect = document.getElementById(`player-${n}-avatar`);
  const emoji = avatarSelect ? getAvatarEmoji(avatarSelect) : "";
  const name = nameInput ? nameInput.value.trim() : "";
  const label = name || `Player ${n}`;
  return `${emoji} ${label}`.trim();
}

function submitRankings() {
  const entries = [];
  for (let i = 0; i < activePlayerCount; i++) {
    if (!identitySaved[i]) continue;
    entries.push({
      playerIndex: i,
      score: playerScores[i],
      label: displayLabelForPlayer(i),
    });
  }
  entries.sort((a, b) => b.score - a.score);
  rankingsList.innerHTML = "";
  for (const entry of entries) {
    const li = document.createElement("li");
    li.textContent = `${entry.label} — ${entry.score}`;
    rankingsList.appendChild(li);
  }
}

function applyLoadedState(state) {
  if (sessionNameInput) sessionNameInput.value = state.sessionName;
  if (playerCountInput) playerCountInput.value = String(state.playerCount);
  activePlayerCount = state.playerCount;
  for (let i = 0; i < PLAYER_COUNT; i++) {
    playerScores[i] = state.scores[i] ?? 0;
    identitySaved[i] = state.identitySaved[i] ?? false;
    const nameInput = document.getElementById(`player-${i + 1}-name`);
    const avatarSelect = document.getElementById(`player-${i + 1}-avatar`);
    if (nameInput) nameInput.value = state.names[i] ?? "";
    if (avatarSelect) avatarSelect.value = state.avatars[i] ?? "dice";
    updatePlayerScoreDisplay(i);
  }

  if (state.gameStarted) {
    if (setupStep) setupStep.hidden = true;
    if (gameStep) gameStep.hidden = false;
    updateGameHeadings();
    updateVisibleCards();
  } else {
    if (setupStep) setupStep.hidden = false;
    if (gameStep) gameStep.hidden = true;
  }
  updateSubmitButtonState();
}

const persisted = loadPersistedState();
applyLoadedState(persisted);

setupNextButton.addEventListener("click", enterGameFromSetup);

if (sessionNameInput) {
  sessionNameInput.addEventListener("input", () => {
    savePersistedState();
  });
}

if (playerCountInput) {
  playerCountInput.addEventListener("input", () => {
    let v = Number.parseInt(playerCountInput.value, 10);
    if (Number.isFinite(v)) {
      v = Math.min(6, Math.max(1, v));
      playerCountInput.value = String(v);
    }
    savePersistedState();
  });
}

for (let i = 0; i < PLAYER_COUNT; i++) {
  const n = i + 1;

  document.getElementById(`player-${n}-save-identity`).addEventListener("click", () => savePlayerIdentity(i));

  document.getElementById(`player-${n}-edit`).addEventListener("click", () => editPlayerIdentity(i));

  document.getElementById(`player-${n}-increment`).addEventListener("click", () => incrementPlayerScore(i));
  document.getElementById(`player-${n}-decrement`).addEventListener("click", () => decrementPlayerScore(i));

  const nameInput = document.getElementById(`player-${n}-name`);
  if (nameInput) {
    nameInput.addEventListener("input", () => {
      nameInput.setCustomValidity("");
      savePersistedState();
    });
  }
  const avatarSelect = document.getElementById(`player-${n}-avatar`);
  if (avatarSelect) {
    avatarSelect.addEventListener("change", () => {
      savePersistedState();
    });
  }
}

submitScoresButton.addEventListener("click", submitRankings);
