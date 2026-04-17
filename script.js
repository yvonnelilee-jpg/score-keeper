let teamAScore = 0;
let teamBScore = 0;

const teamAScoreDisplay = document.getElementById("team-a-score");
const teamBScoreDisplay = document.getElementById("team-b-score");

function saveScores() {
  localStorage.setItem("teamAScore", String(teamAScore));
  localStorage.setItem("teamBScore", String(teamBScore));
}

function loadScores() {
  const savedTeamAScore = localStorage.getItem("teamAScore");
  const savedTeamBScore = localStorage.getItem("teamBScore");

  if (savedTeamAScore !== null) {
    teamAScore = Number(savedTeamAScore);
  }

  if (savedTeamBScore !== null) {
    teamBScore = Number(savedTeamBScore);
  }
}

function updateTeamAScoreDisplay() {
  teamAScoreDisplay.textContent = teamAScore;
}

function updateTeamBScoreDisplay() {
  teamBScoreDisplay.textContent = teamBScore;
}

function incrementTeamA() {
  teamAScore += 1;
  updateTeamAScoreDisplay();
  saveScores();
}

function decrementTeamA() {
  teamAScore -= 1;
  updateTeamAScoreDisplay();
  saveScores();
}

function incrementTeamB() {
  teamBScore += 1;
  updateTeamBScoreDisplay();
  saveScores();
}

function decrementTeamB() {
  teamBScore -= 1;
  updateTeamBScoreDisplay();
  saveScores();
}

loadScores();
updateTeamAScoreDisplay();
updateTeamBScoreDisplay();

document.getElementById("team-a-increment").addEventListener("click", incrementTeamA);
document.getElementById("team-a-decrement").addEventListener("click", decrementTeamA);
document.getElementById("team-b-increment").addEventListener("click", incrementTeamB);
document.getElementById("team-b-decrement").addEventListener("click", decrementTeamB);
