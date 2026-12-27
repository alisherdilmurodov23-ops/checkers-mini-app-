
const boardEl = document.getElementById("board");
const turnEl = document.getElementById("turn");
const messageEl = document.getElementById("message");

let board = [];
let turn = "white";
let selected = null;
let legalMoves = [];
let history = [];
let gameOver = false;

const directions = [
  [-1, -1], [-1, 1],
  [1, -1], [1, 1]
];

function inside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function copyBoard(b) {
  return b.map(row =>
    row.map(p => p ? {...p} : null)
  );
}

function startGame() {
  board = Array.from({length: 8}, () =>
    Array(8).fill(null)
  );

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        board[r][c] = {color: "black", king: false};
      }
    }
  }

  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        board[r][c] = {color: "white", king: false};
      }
    }
  }

  turn = "white";
  selected = null;
  legalMoves = [];
  history = [];
  gameOver = false;

  messageEl.textContent = "Select a piece to play.";
  render();
}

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
          if (target.color === piece.color || enemy) break;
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

function getCapturePaths(b, r, c, piece, captured = []) {
  const options = getCaptures(b, r, c, piece);

  if (!options.length) {
    return captured.length
      ? [{path: [{r, c}], captured}]
      : [];
  }

  let results = [];

  for (const move of options) {
    const next = copyBoard(b);
    const moving = {...next[r][c]};

    next[r][c] = null;
    next[move.captured[0]][move.captured[1]] = null;

    moving.king =
      moving.king ||
      (moving.color === "white" && move.r === 0) ||
      (moving.color === "black" && move.r === 7);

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

function getAllMoves(color) {
  let captures = [];
  let normal = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];

      if (!p || p.color !== color) continue;

      captures.push(
        ...getCapturePaths(board, r, c, p)
          .map(move => ({...move, from: {r, c}}))
      );

      normal.push(
        ...getSimpleMoves(board, r, c, p)
          .map(move => ({...move, from: {r, c}}))
      );
    }
  }

  return captures.length ? captures : normal;
}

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

function handleClick(r, c) {
  if (gameOver) return;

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
    const all = getAllMoves(turn);
    const available = all.filter(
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

function makeMove(move) {
  history.push({
    board: copyBoard(board),
    turn,
    gameOver
  });

  const {r, c} = move.from;
  const piece = {...board[r][c]};

  board[r][c] = null;

  for (const [cr, cc] of move.captured) {
    board[cr][cc] = null;
  }

  const last = move.path[move.path.length - 1];

  if (
    (piece.color === "white" && last.r === 0) ||
    (piece.color === "black" && last.r === 7)
  ) {
    piece.king = true;
  }

  board[last.r][last.c] = piece;

  selected = null;
  legalMoves = [];

  turn = turn === "white" ? "black" : "white";

  checkWinner();
  render();
}

function checkWinner() {
  const white = board.flat().filter(
    p => p && p.color === "white"
  ).length;

  const black = board.flat().filter(
    p => p && p.color === "black"
  ).length;

  if (!white || !black || !getAllMoves(turn).length) {
    gameOver = true;

    const winner = !white ? "BLACK" : "WHITE";

    messageEl.textContent =
      "🏆 " + winner + " WINS! Congratulations!";
  } else {
    messageEl.textContent =
      turn.toUpperCase() + "'S TURN";
  }
}

document.getElementById("new-game").addEventListener(
  "click", startGame
);

document.getElementById("undo").addEventListener(
  "click", () => {
    if (!history.length) return;

    const previous = history.pop();

    board = previous.board;
    turn = previous.turn;
    gameOver = previous.gameOver;

    selected = null;
    legalMoves = [];

    messageEl.textContent = "Previous move restored.";
    render();
  }
);

startGame();

let aiTimer = null;
let aiToken = 0;

const originalMakeMove = makeMove;
const originalStartGame = startGame;
const originalHandleClick = handleClick;

function chooseAIMove(moves) {
  const level = document.getElementById("ai-level").value;

  if (level === "easy") {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const scored = moves.map(move => {
    const piece = board[move.from.r][move.from.c];
    const last = move.path[move.path.length - 1];

    let score = move.captured.length * 100;
    
    if (!piece.king && last.r === 7) {
      score += 80;
    }

    if (piece.king) score += 15;

    // Markaziy kataklarga yurish
    if (last.c >= 2 && last.c <= 5) {
      score += 8;
    }

    // Qora donalarni oldinga siljitish
    score += last.r * 2;

    if (level === "hard") {
      score += move.path.length * 12;
      score += Math.random() * 3;
    } else {
      score += Math.random() * 35;
    }

    return {move, score};
  });

  scored.sort((a, b) => b.score - a.score);

  if (level === "medium") {
    const top = scored.slice(
      0, Math.min(3, scored.length)
    );
    return top[Math.floor(Math.random() * top.length)].move;
  }

  return scored[0].move;
}

function runAI(token) {
  if (token !== aiToken || gameOver || turn !== "black") {
    return;
  }

  const moves = getAllMoves("black");

  if (!moves.length) {
    checkWinner();
    render();
    return;
  }

  const chosen = chooseAIMove(moves);

  originalMakeMove(chosen);

  if (!gameOver) {
    messageEl.textContent = "YOUR TURN!";
  }
}

makeMove = function(move) {
  if (turn !== "white" || gameOver) return;

  originalMakeMove(move);

  if (!gameOver && turn === "black") {
    messageEl.textContent = "AI IS THINKING...";

    const token = aiToken;

    aiTimer = setTimeout(() => {
      runAI(token);
    }, 800);
  }
};

handleClick = function(r, c) {
  if (turn === "black" || gameOver) return;
  originalHandleClick(r, c);
};

startGame = function() {
  aiToken++;

  if (aiTimer) clearTimeout(aiTimer);

  originalStartGame();
};

document.getElementById("ai-level").addEventListener(
  "change", () => {
    messageEl.textContent = "AI difficulty updated.";
  }
);

startGame();
