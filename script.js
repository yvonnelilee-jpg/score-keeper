/**
 * CozyBoard — setup (session + player count → Next), then per-player identity (Save / Edit),
 * score centered with −1 / +1 at bottom, submit & rankings.
 */

const COZYBOARD_STORAGE_KEY = "cozyboard_session";
const PLAYER_COUNT = 6;

const AVATAR_VALUES = ["butterfly", "unicorn", "fairy", "genie-female", "genie-male", "elf"];
const DEFAULT_AVATAR_VALUE = "butterfly";
/** Maps old persisted avatar keys to the new set */
const LEGACY_AVATAR_MAP = {
  dice: "butterfly",
  pawn: "unicorn",
  star: "fairy",
  heart: "genie-female",
  leaf: "genie-male",
  moon: "elf",
};

function normalizeAvatarValue(raw) {
  const s = String(raw ?? "");
  if (LEGACY_AVATAR_MAP[s]) return LEGACY_AVATAR_MAP[s];
  if (AVATAR_VALUES.includes(s)) return s;
  return DEFAULT_AVATAR_VALUE;
}

function shuffleInPlace(arr) {
  const a = arr;
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function primeAllAvatarSelectLastKnown() {
  for (let i = 0; i < PLAYER_COUNT; i++) {
    const sel = document.getElementById(`player-${i + 1}-avatar`);
    if (sel) sel.dataset.lastAvatar = normalizeAvatarValue(sel.value);
  }
}

/** One distinct random avatar per active player (6 avatars, max 6 players). */
function assignRandomUniqueAvatarsForActivePlayers() {
  const pool = shuffleInPlace([...AVATAR_VALUES]);
  for (let i = 0; i < activePlayerCount; i++) {
    const sel = document.getElementById(`player-${i + 1}-avatar`);
    if (sel) {
      const v = pool[i];
      sel.value = v;
      sel.dataset.lastAvatar = v;
    }
  }
}

/** Fix duplicate avatars among active players (e.g. after loading old saves). */
function dedupeActivePlayerAvatars() {
  if (activePlayerCount < 2) {
    primeAllAvatarSelectLastKnown();
    return;
  }
  const assignments = [];
  for (let i = 0; i < activePlayerCount; i++) {
    const sel = document.getElementById(`player-${i + 1}-avatar`);
    assignments.push(sel ? normalizeAvatarValue(sel.value) : DEFAULT_AVATAR_VALUE);
  }
  const seen = new Set();
  const duplicateIndices = [];
  for (let i = 0; i < activePlayerCount; i++) {
    const v = assignments[i];
    if (!seen.has(v)) {
      seen.add(v);
    } else {
      duplicateIndices.push(i);
    }
  }
  const available = shuffleInPlace(AVATAR_VALUES.filter((a) => !seen.has(a)));
  for (const i of duplicateIndices) {
    const next = available.shift();
    if (!next) break;
    const sel = document.getElementById(`player-${i + 1}-avatar`);
    if (sel) {
      sel.value = next;
      seen.add(next);
    }
  }
  primeAllAvatarSelectLastKnown();
}

function activeAvatarsAmongPlayersUnique() {
  const seen = new Set();
  for (let i = 0; i < activePlayerCount; i++) {
    const sel = document.getElementById(`player-${i + 1}-avatar`);
    const v = sel ? normalizeAvatarValue(sel.value) : DEFAULT_AVATAR_VALUE;
    if (seen.has(v)) return false;
    seen.add(v);
  }
  return true;
}

/** When picking another player's avatar, they receive your previous one (swap). */
function handleAvatarSelectFocus(playerIndex) {
  const sel = document.getElementById(`player-${playerIndex + 1}-avatar`);
  if (sel) sel.dataset.lastAvatar = normalizeAvatarValue(sel.value);
}

function handleAvatarSelectChange(playerIndex) {
  const sel = document.getElementById(`player-${playerIndex + 1}-avatar`);
  if (!sel) return;
  const newVal = normalizeAvatarValue(sel.value);
  const oldVal = normalizeAvatarValue(sel.dataset.lastAvatar ?? newVal);
  for (let j = 0; j < activePlayerCount; j++) {
    if (j === playerIndex) continue;
    const other = document.getElementById(`player-${j + 1}-avatar`);
    if (!other) continue;
    if (normalizeAvatarValue(other.value) === newVal) {
      other.value = oldVal;
      other.dataset.lastAvatar = oldVal;
      syncIdentityDisplay(j);
      break;
    }
  }
  sel.dataset.lastAvatar = newVal;
  syncIdentityDisplay(playerIndex);
  savePersistedState();
}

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
const rankingsSection = document.getElementById("rankings-section");
const rankingsResetScoresButton = document.getElementById("rankings-reset-scores");
const backToSetupButton = document.getElementById("back-to-setup");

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
    avatars: Array(PLAYER_COUNT).fill(DEFAULT_AVATAR_VALUE),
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
      for (let i = 0; i < PLAYER_COUNT; i++) {
        avatars[i] = normalizeAvatarValue(parsed.avatars[i]);
      }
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
    avatars.push(avatarSelect ? normalizeAvatarValue(avatarSelect.value) : DEFAULT_AVATAR_VALUE);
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

function updateScoreButtonLabels(playerIndex) {
  const n = playerIndex + 1;
  const inc = document.getElementById(`player-${n}-increment`);
  const dec = document.getElementById(`player-${n}-decrement`);
  const label = displayNameForIndex(playerIndex);
  if (inc) inc.setAttribute("aria-label", `Add 1 point for ${label}`);
  if (dec) dec.setAttribute("aria-label", `Subtract 1 point from ${label}`);
}

function setCardIdentityMode(playerIndex, editing) {
  const { card, form, view, scoreBlock, editBtn } = getCardElements(playerIndex);
  if (!card || !form || !view || !scoreBlock || !editBtn) return;
  const n = playerIndex + 1;
  if (editing) {
    form.hidden = false;
    form.removeAttribute("aria-hidden");
    view.hidden = true;
    scoreBlock.hidden = true;
    editBtn.hidden = true;
    card.setAttribute("aria-labelledby", `player-${n}-title`);
  } else {
    form.hidden = true;
    form.setAttribute("aria-hidden", "true");
    view.hidden = false;
    scoreBlock.hidden = false;
    editBtn.hidden = false;
    syncIdentityDisplay(playerIndex);
    card.setAttribute("aria-labelledby", `player-${n}-name-display`);
    updateScoreButtonLabels(playerIndex);
    updatePlayerScoreDisplay(playerIndex);
  }
}

function updatePlayerScoreDisplay(playerIndex) {
  const el = document.getElementById(`player-${playerIndex + 1}-score`);
  if (!el) return;
  const v = String(playerScores[playerIndex]);
  el.textContent = v;
  const name = displayNameForIndex(playerIndex);
  el.setAttribute("aria-label", `Score for ${name}, ${v}`);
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
    if (nameInput) nameInput.value = "";
  }
  assignRandomUniqueAvatarsForActivePlayers();
  rankingsList.innerHTML = "";
  hideRankingsSection();
  if (setupStep) setupStep.hidden = true;
  if (gameStep) gameStep.hidden = false;
  updateGameHeadings();
  updateVisibleCards();
  savePersistedState();
  updateSubmitButtonState();
}

function hideRankingsSection() {
  if (!rankingsSection) return;
  rankingsSection.hidden = true;
  rankingsSection.setAttribute("aria-hidden", "true");
}

function showRankingsSection() {
  if (!rankingsSection) return;
  rankingsSection.hidden = false;
  rankingsSection.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => {
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rankingsSection.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "start" });
  });
}

function focusFirstActivePlayerIncrement() {
  for (let i = 0; i < activePlayerCount; i++) {
    if (!identitySaved[i]) continue;
    const inc = document.getElementById(`player-${i + 1}-increment`);
    if (inc) {
      inc.focus();
      return;
    }
  }
}

function resetAllScoresFromRankings() {
  for (let i = 0; i < PLAYER_COUNT; i++) {
    playerScores[i] = 0;
  }
  if (rankingsList) rankingsList.innerHTML = "";
  hideRankingsSection();
  for (let i = 0; i < activePlayerCount; i++) {
    updatePlayerScoreDisplay(i);
  }
  savePersistedState();
  updateSubmitButtonState();
  focusFirstActivePlayerIncrement();
}

function returnToSetup() {
  if (setupStep) setupStep.hidden = false;
  if (gameStep) gameStep.hidden = true;
  showSetupError("");
  if (playerCountInput) playerCountInput.value = String(activePlayerCount);
  if (rankingsList) rankingsList.innerHTML = "";
  hideRankingsSection();
  savePersistedState();
  updateSubmitButtonState();
  if (sessionNameInput) {
    sessionNameInput.focus();
  }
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
  if (!activeAvatarsAmongPlayersUnique()) {
    dedupeActivePlayerAvatars();
  }
  nameInput.setCustomValidity("");
  identitySaved[playerIndex] = true;
  setCardIdentityMode(playerIndex, false);
  const inc = document.getElementById(`player-${playerIndex + 1}-increment`);
  if (inc) inc.focus();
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
  entries.forEach((entry, i) => {
    const li = document.createElement("li");
    li.className = "rankings-list__item";
    if (i === 0) {
      li.classList.add("rankings-list__item--winner");
      li.setAttribute("aria-label", `Winner: ${entry.label} — ${entry.score}`);
    }
    li.textContent = `${entry.label} — ${entry.score}`;
    rankingsList.appendChild(li);
  });
  showRankingsSection();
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
    if (avatarSelect) avatarSelect.value = normalizeAvatarValue(state.avatars[i]);
    updatePlayerScoreDisplay(i);
  }

  dedupeActivePlayerAvatars();

  if (state.gameStarted) {
    if (setupStep) setupStep.hidden = true;
    if (gameStep) gameStep.hidden = false;
    hideRankingsSection();
    updateGameHeadings();
    updateVisibleCards();
  } else {
    if (setupStep) setupStep.hidden = false;
    if (gameStep) gameStep.hidden = true;
    if (rankingsList) rankingsList.innerHTML = "";
    hideRankingsSection();
  }
  updateSubmitButtonState();
}

const persisted = loadPersistedState();
applyLoadedState(persisted);

setupNextButton.addEventListener("click", enterGameFromSetup);

if (backToSetupButton) {
  backToSetupButton.addEventListener("click", returnToSetup);
}

if (rankingsResetScoresButton) {
  rankingsResetScoresButton.addEventListener("click", resetAllScoresFromRankings);
}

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
    avatarSelect.addEventListener("focus", () => handleAvatarSelectFocus(i));
    avatarSelect.addEventListener("change", () => handleAvatarSelectChange(i));
  }
}

submitScoresButton.addEventListener("click", submitRankings);

/* ——— Display & audio (glass strength + background music) ——— */

const COZYBOARD_UI_KEY = "cozyboard_ui";

/** Local DMCA-free chill lofi mix (bundled asset) */
const BACKGROUND_MUSIC = {
  title: "currently playing 🎧",
  url: "assets/chill-lofi-dmca-free.mp3",
};

const GLASS_VAR_NAMES = [
  "--glass-a0",
  "--glass-a1",
  "--glass-a2",
  "--glass-p0",
  "--glass-p1",
  "--glass-p2",
  "--glass-shine-w",
  "--glass-shine-m",
  "--glass-shine-warm",
  "--glass-blur",
];

function getUiSettings() {
  try {
    const raw = localStorage.getItem(COZYBOARD_UI_KEY);
    if (!raw) return { cardBgVisibility: 80, musicVolume: 0.35 };
    const p = JSON.parse(raw);
    return {
      cardBgVisibility: typeof p.cardBgVisibility === "number" ? p.cardBgVisibility : 80,
      musicVolume: typeof p.musicVolume === "number" ? p.musicVolume : 0.35,
    };
  } catch {
    return { cardBgVisibility: 80, musicVolume: 0.35 };
  }
}

function saveUiSettings(partial) {
  const cur = getUiSettings();
  const next = { ...cur, ...partial };
  localStorage.setItem(COZYBOARD_UI_KEY, JSON.stringify(next));
}

function removeGlassVarsFromRoot() {
  const s = document.documentElement.style;
  for (const name of GLASS_VAR_NAMES) s.removeProperty(name);
}

function prefersReducedTransparency() {
  return window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

/**
 * @param {number} percent 0 = milkiest cards, 100 = most background visible through glass
 */
function applyCardBgVisibility(percent) {
  if (prefersReducedTransparency()) {
    removeGlassVarsFromRoot();
    return;
  }
  const t = Math.max(0, Math.min(100, percent)) / 100;
  const milk = 1 - t;
  const r = document.documentElement.style;
  r.setProperty("--glass-a0", String(0.52 * milk + 0.07));
  r.setProperty("--glass-a1", String(0.38 * milk + 0.05));
  r.setProperty("--glass-a2", String(0.3 * milk + 0.04));
  r.setProperty("--glass-p0", String(0.48 * milk + 0.06));
  r.setProperty("--glass-p1", String(0.35 * milk + 0.05));
  r.setProperty("--glass-p2", String(0.28 * milk + 0.04));
  r.setProperty("--glass-shine-w", String(0.42 * milk + 0.06));
  r.setProperty("--glass-shine-m", String(0.07 * milk + 0.02));
  r.setProperty("--glass-shine-warm", String(0.14 * milk + 0.03));
  const blur = Math.round(6 + milk * 16);
  r.setProperty("--glass-blur", `${blur}px`);
}

const musicPlayerToggle = document.getElementById("music-player-toggle");
const musicPlayerPanel = document.getElementById("music-player-panel");
const musicPlayerBackdrop = document.getElementById("music-player-backdrop");
const musicPlayerClose = document.getElementById("music-player-close");
const cardBgVisibilityInput = document.getElementById("card-bg-visibility");
const cardBgVisibilityValue = document.getElementById("card-bg-visibility-value");
const bgMusic = document.getElementById("bg-music");
const musicPlayPause = document.getElementById("music-play-pause");
const musicVolume = document.getElementById("music-volume");
const musicTrackNameEl = document.getElementById("music-track-name");
const recordFabVinyl = document.getElementById("record-player-fab-vinyl");
const musicVinylVisual = document.getElementById("music-vinyl-visual");

let musicPanelLastFocus = null;

function isMusicPanelOpen() {
  return musicPlayerPanel && musicPlayerPanel.classList.contains("is-open");
}

function setVinylSpinning(playing) {
  const on = Boolean(playing);
  [recordFabVinyl, musicVinylVisual].forEach((el) => {
    if (el) el.classList.toggle("is-spinning", on);
  });
}

function openMusicPanel() {
  if (!musicPlayerPanel || !musicPlayerBackdrop || !musicPlayerToggle) return;
  musicPanelLastFocus = document.activeElement;
  document.body.classList.add("control-panel-open");
  musicPlayerPanel.classList.add("is-open");
  musicPlayerBackdrop.classList.add("is-visible");
  musicPlayerPanel.setAttribute("aria-hidden", "false");
  musicPlayerBackdrop.setAttribute("aria-hidden", "false");
  musicPlayerToggle.setAttribute("aria-expanded", "true");
  if (musicPlayPause) musicPlayPause.focus();
}

function closeMusicPanel() {
  if (!musicPlayerPanel || !musicPlayerBackdrop || !musicPlayerToggle) return;
  document.body.classList.remove("control-panel-open");
  musicPlayerPanel.classList.remove("is-open");
  musicPlayerBackdrop.classList.remove("is-visible");
  musicPlayerPanel.setAttribute("aria-hidden", "true");
  musicPlayerBackdrop.setAttribute("aria-hidden", "true");
  musicPlayerToggle.setAttribute("aria-expanded", "false");
  if (musicPanelLastFocus && typeof musicPanelLastFocus.focus === "function") {
    musicPanelLastFocus.focus();
  } else {
    musicPlayerToggle.focus();
  }
}

function syncMusicPlayLabel() {
  if (!bgMusic || !musicPlayPause) return;
  musicPlayPause.textContent = bgMusic.paused ? "Play" : "Pause";
}

function updateTrackNameDisplay() {
  if (musicTrackNameEl) {
    musicTrackNameEl.textContent = BACKGROUND_MUSIC.title;
  }
}

function initMusicPlayer() {
  const ui = getUiSettings();

  if (cardBgVisibilityInput) {
    cardBgVisibilityInput.value = String(ui.cardBgVisibility);
    if (cardBgVisibilityValue) cardBgVisibilityValue.textContent = String(ui.cardBgVisibility);
  }

  if (prefersReducedTransparency()) {
    removeGlassVarsFromRoot();
  } else {
    applyCardBgVisibility(ui.cardBgVisibility);
  }

  if (bgMusic) {
    bgMusic.src = BACKGROUND_MUSIC.url;
    bgMusic.loop = true;
    bgMusic.volume = ui.musicVolume;
    bgMusic.load();
  }
  if (musicVolume) musicVolume.value = String(ui.musicVolume);

  updateTrackNameDisplay();
  syncMusicPlayLabel();
  setVinylSpinning(bgMusic && !bgMusic.paused);

  if (bgMusic) {
    bgMusic.addEventListener("play", () => {
      syncMusicPlayLabel();
      setVinylSpinning(true);
    });
    bgMusic.addEventListener("pause", () => {
      syncMusicPlayLabel();
      setVinylSpinning(false);
    });
    bgMusic.play().catch(() => {});
  }

  if (cardBgVisibilityInput) {
    cardBgVisibilityInput.addEventListener("input", () => {
      const v = Number.parseInt(cardBgVisibilityInput.value, 10);
      const n = Number.isFinite(v) ? v : 80;
      if (cardBgVisibilityValue) cardBgVisibilityValue.textContent = String(n);
      applyCardBgVisibility(n);
      saveUiSettings({ cardBgVisibility: n });
    });
  }

  if (musicVolume) {
    musicVolume.addEventListener("input", () => {
      const v = Number.parseFloat(musicVolume.value);
      if (bgMusic) bgMusic.volume = v;
      saveUiSettings({ musicVolume: v });
    });
  }

  if (musicPlayPause && bgMusic) {
    musicPlayPause.addEventListener("click", () => {
      if (bgMusic.paused) {
        bgMusic.play().catch(() => {});
      } else {
        bgMusic.pause();
      }
      syncMusicPlayLabel();
    });
  }

  if (musicPlayerToggle) {
    musicPlayerToggle.addEventListener("click", () => {
      if (isMusicPanelOpen()) closeMusicPanel();
      else openMusicPanel();
    });
  }

  if (musicPlayerClose) {
    musicPlayerClose.addEventListener("click", () => closeMusicPanel());
  }

  if (musicPlayerBackdrop) {
    musicPlayerBackdrop.addEventListener("click", () => closeMusicPanel());
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isMusicPanelOpen()) {
      e.preventDefault();
      closeMusicPanel();
    }
  });

  window.matchMedia("(prefers-reduced-transparency: reduce)").addEventListener("change", (mq) => {
    if (mq.matches) removeGlassVarsFromRoot();
    else applyCardBgVisibility(Number.parseInt(cardBgVisibilityInput?.value ?? "80", 10) || 80);
  });
}

initMusicPlayer();
