
const boardEl = document.getElementById("board");
const turnEl = document.getElementById("turn");
const messageEl = document.getElementById("message");

let board = [];
let turn = "white";
let selected = null;
let legalMoves = [];
let history = [];
let gameOver = false;
let aiTimer = null;

const directions = [
  [-1, -1], [-1, 1],
  [1, -1], [1, 1]
];

// AI menyusini avtomatik yaratish
const aiStyle = document.createElement("style");
aiStyle.textContent = `
.mode-selector {
  display:flex;
  align-items:center;
  justify-content:center;
  gap:12px;
  margin:0 auto 18px;
  color:#e8c66d;
  font-size:12px;
  letter-spacing:1px;
}
.mode-selector select {
  background:#17140d;
  color:#f2d17a;
  border:1px solid #a77d2d;
  padding:10px 14px;
  border-radius:8px;
  font-weight:bold;
}
`;
document.head.appendChild(aiStyle);

const modeBox = document.createElement("div");
modeBox.className = "mode-selector";
modeBox.innerHTML = `
  <label for="ai-level">AI DIFFICULTY</label>
  <select id="ai-level">
    <option value="easy">EASY</option>
    <option value="medium" selected>MEDIUM</option>
    <option value="hard">HARD</option>
  </select>
`;
turnEl.parentNode.insertBefore(modeBox, turnEl);

const aiLevel = document.getElementById("ai-level");

function inside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function copyBoard(b) {
  return b.map(row =>
    row.map(p => p ? {...p} : null)
  );
}

// Yangi o'yin
function startGame() {
  clearTimeout(aiTimer);

  board = Array.from({length: 8}, () =>
    Array(8).fill(null)
  );

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        board[r][c] = {
          color: "black",
          king: false
        };
      }
    }
  }

  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        board[r][c] = {
          color: "white",
          king: false
        };
      }
    }
  }

  turn = "white";
  selected = null;
  legalMoves = [];
  history = [];
  gameOver = false;

  messageEl.textContent = "Your turn! Select a piece.";
  render();
}

// Urish imkoniyatlari
function getCaptures(b, r, c, piece) {
  const moves = [];

  if (!piece.king) {
    for (const [dr, dc] of directions) {
      const mr = r + dr;
      const mc = c + dc;
      const tr = r + dr * 2;
      const tc = c + dc * 2;

      if (
        inside(tr, tc) &&
        b[mr][mc] &&
        b[mr][mc].color !== piece.color &&
        !b[tr][tc]
      ) {
        moves.push({
          r: tr,
          c: tc,
          captured: [mr, mc]
        });
      }
    }
  } else {
    for (const [dr, dc] of directions) {
      let nr = r + dr;
      let nc = c + dc;
      let enemy = null;

      while (inside(nr, nc)) {
        const target = b[nr][nc];

        if (target) {
          if (target.color === piece.color || enemy) {
            break;
          }

          enemy = [nr, nc];
        } else if (enemy) {
          moves.push({
            r: nr,
            c: nc,
            captured: enemy
          });
        }

        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

// Ketma-ket urish yo'llari
function getCapturePaths(b, r, c, piece, captured = []) {
  const options = getCaptures(b, r, c, piece);

  if (!options.length) {
    return captured.length
      ? [{path: [], captured}]
      : [];
  }

  let results = [];

  for (const move of options) {
    const next = copyBoard(b);
    const moving = {...next[r][c]};

    next[r][c] = null;
    next[move.captured[0]][move.captured[1]] = null;

    if (
      (moving.color === "white" && move.r === 0) ||
      (moving.color === "black" && move.r === 7)
    ) {
      moving.king = true;
    }

    next[move.r][move.c] = moving;

    const found = getCapturePaths(
      next,
      move.r,
      move.c,
      moving,
      [...captured, move.captured]
    );

    for (const result of found) {
      results.push({
        path: [
          {r: move.r, c: move.c},
          ...result.path
        ],
        captured: result.captured
      });
    }
  }

  return results;
}

// Oddiy yurishlar
function getSimpleMoves(b, r, c, piece) {
  const moves = [];

  if (piece.king) {
    for (const [dr, dc] of directions) {
      let nr = r + dr;
      let nc = c + dc;

      while (inside(nr, nc) && !b[nr][nc]) {
        moves.push({
          path: [{r: nr, c: nc}],
          captured: []
        });

        nr += dr;
        nc += dc;
      }
    }
  } else {
    const dr = piece.color === "white" ? -1 : 1;

    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;

      if (inside(nr, nc) && !b[nr][nc]) {
        moves.push({
          path: [{r: nr, c: nc}],
          captured: []
        });
      }
    }
  }

  return moves;
}

// Barcha qonuniy yurishlar
function getAllMoves(color, b = board) {
  let captures = [];
  let normal = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];

      if (!p || p.color !== color) continue;

      captures.push(
        ...getCapturePaths(b, r, c, p)
          .map(move => ({...move, from: {r, c}}))
      );

      normal.push(
        ...getSimpleMoves(b, r, c, p)
          .map(move => ({...move, from: {r, c}}))
      );
    }
  }

  // Urish majburiy
  return captures.length ? captures : normal;
}

// Yurishni simulyatsiya qilish
function simulateMove(b, move) {
  const next = copyBoard(b);
  const piece = {...next[move.from.r][move.from.c]};

  next[move.from.r][move.from.c] = null;

  for (const [r, c] of move.captured) {
    next[r][c] = null;
  }

  const last = move.path[move.path.length - 1];

  if (
    (piece.color === "white" && last.r === 0) ||
    (piece.color === "black" && last.r === 7)
  ) {
    piece.king = true;
  }

  next[last.r][last.c] = piece;

  return next;
}

// AI holatini baholash
function evaluateBoard(b) {
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];

      if (!p) continue;

      const value = p.king ? 180 : 100;

      if (p.color === "black") {
        score += value;
        if (!p.king) score += r * 3;
      } else {
        score -= value;
        if (!p.king) score -= (7 - r) * 3;
      }

      if (r >= 2 && r <= 5 && c >= 2 && c <= 5) {
        score += p.color === "black" ? 5 : -5;
      }
    }
  }

  return score;
}

// AI qarori
function chooseAIMove(moves) {
  const level = aiLevel.value;

  if (level === "easy") {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const scored = moves.map(move => {
    const next = simulateMove(board, move);
    let score = evaluateBoard(next);

    score += move.captured.length * 80;

    if (level === "medium") {
      score += Math.random() * 35;
    } else {
      // Hard: raqibning javob yurishlarini hisobga olish
      const replies = getAllMoves("white", next);

      if (replies.length) {
        let worst = Infinity;

        for (const reply of replies) {
          const afterReply = simulateMove(next, reply);
          worst = Math.min(worst, evaluateBoard(afterReply));
        }

        score = score * 0.3 + worst * 0.7;
      }

      score += Math.random() * 2;
    }

    return {move, score};
  });

  scored.sort((a, b) => b.score - a.score);

  if (level === "medium") {
    const top = scored.slice(0, Math.min(3, scored.length));
    return top[Math.floor(Math.random() * top.length)].move;
  }

  return scored[0].move;
}

// Taxtani chizish
function render() {
  boardEl.innerHTML = "";

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = document.createElement("div");

      cell.className =
        "cell " + ((r + c) % 2 ? "dark" : "light");

      if (selected && selected.r === r && selected.c === c) {
        cell.classList.add("selected");
      }

      const destination = legalMoves.some(move => {
        const last = move.path[move.path.length - 1];
        return last.r === r && last.c === c;
      });

      if (destination) cell.classList.add("legal");

      const p = board[r][c];

      if (p) {
        const piece = document.createElement("div");

        piece.className =
          "checker " + p.color + (p.king ? " king" : "");

        cell.appendChild(piece);
      }

      cell.addEventListener("click", () => handleClick(r, c));
      boardEl.appendChild(cell);
    }
  }

  const whiteCount = board.flat().filter(
    p => p && p.color === "white"
  ).length;

  const blackCount = board.flat().filter(
    p => p && p.color === "black"
  ).length;

  document.getElementById("white-count").textContent =
    whiteCount + " pieces";

  document.getElementById("black-count").textContent =
    blackCount + " pieces";

  turnEl.textContent = gameOver
    ? "GAME OVER"
    : turn.toUpperCase() + "'S TURN";
}

// Dona tanlash
function handleClick(r, c) {
  if (gameOver || turn !== "white") return;

  const piece = board[r][c];

  if (selected) {
    const matching = legalMoves.filter(move => {
      const last = move.path[move.path.length - 1];
      return last.r === r && last.c === c;
    });

    if (matching.length) {
      makeMove(matching[0]);
      return;
    }
  }

  if (piece && piece.color === turn) {
    const available = getAllMoves(turn).filter(
      move => move.from.r === r && move.from.c === c
    );

    if (!available.length) {
      messageEl.textContent = "No legal moves for this piece.";
      return;
    }

    selected = {r, c};
    legalMoves = available;

    messageEl.textContent = "Choose a highlighted square.";
    render();
  } else {
    selected = null;
    legalMoves = [];
    render();
  }
}

// Yurishni bajarish
function makeMove(move) {
  history.push({
    board: copyBoard(board),
    turn,
    gameOver
  });

  board = simulateMove(board, move);

  selected = null;
  legalMoves = [];

  turn = turn === "white" ? "black" : "white";

  checkWinner();
  render();

  if (!gameOver && turn === "black") {
    messageEl.textContent = "AI IS THINKING...";
    aiTimer = setTimeout(runAI, 700);
  } else if (!gameOver) {
    messageEl.textContent = "YOUR TURN!";
  }
}

// AI yurishi
function runAI() {
  if (gameOver || turn !== "black") return;

  const moves = getAllMoves("black");

  if (!moves.length) {
    checkWinner();
    render();
    return;
  }

  const chosen = chooseAIMove(moves);

  makeMove(chosen);
}

// G'olibni aniqlash
function checkWinner() {
  const white = board.flat().filter(
    p => p && p.color === "white"
  ).length;

  const black = board.flat().filter(
    p => p && p.color === "black"
  ).length;

  const possible = getAllMoves(turn);

  if (!white || !black || !possible.length) {
    gameOver = true;
    clearTimeout(aiTimer);

    const winner = !white ? "BLACK" : "WHITE";

    messageEl.textContent =
      winner === "WHITE"
        ? "🏆 YOU WIN! Congratulations!"
        : "🤖 AI WINS! Try again!";
  }
}

// Yangi o'yin
document.getElementById("new-game").addEventListener(
  "click", startGame
);

// Ortga qaytarish
document.getElementById("undo").addEventListener(
  "click", () => {
    clearTimeout(aiTimer);

    if (!history.length) return;

    // AI rejimida ikkala yurishni qaytarish
    const steps = turn === "white" && history.length >= 2
      ? 2
      : 1;

    let previous;

    for (let i = 0; i < steps; i++) {
      previous = history.pop();
    }

    board = previous.board;
    turn = previous.turn;
    gameOver = previous.gameOver;

    selected = null;
    legalMoves = [];

    messageEl.textContent = "Move restored.";
    render();

    if (turn === "black" && !gameOver) {
      aiTimer = setTimeout(runAI, 700);
    }
  }
);

// Boshlash
startGame();
