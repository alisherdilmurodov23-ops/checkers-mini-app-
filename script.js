
const boardEl = document.getElementById("board");
const messageEl = document.getElementById("message");
const turnEl = document.getElementById("turn");

let board = [];
let turn = "w";
let selected = null;
let legalMoves = [];
let history = [];
let roomId = null;
let myColor = null;
let roomRef = null;
let roomListener = null;
let gameOver = false;
let online = false;
let busy = false;

const directions = [
  [-1, -1], [-1, 1],
  [1, -1], [1, 1]
];

function initialBoard() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) b[r][c] = "b";
    }
  }

  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) b[r][c] = "w";
    }
  }

  return b;
}

function inside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function colorOf(piece) {
  return piece ? piece.toLowerCase() : null;
}

function isKing(piece) {
  return piece === "W" || piece === "B";
}

function cloneBoard(b) {
  return b.map(row => [...row]);
}

function getCaptures(b, r, c, piece, captured = []) {
  const color = colorOf(piece);
  const results = [];
  const king = isKing(piece);

  for (const [dr, dc] of directions) {
    let nr = r + dr;
    let nc = c + dc;

    if (king) {
      while (inside(nr, nc) && !b[nr][nc]) {
        nr += dr;
        nc += dc;
      }

      if (!inside(nr, nc)) continue;

      const target = b[nr][nc];

      if (!target || colorOf(target) === color ||
          captured.some(x => x[0] === nr && x[1] === nc)) continue;

      let lr = nr + dr;
      let lc = nc + dc;

      while (inside(lr, lc) && !b[lr][lc]) {
        const next = cloneBoard(b);
        next[r][c] = null;
        next[nr][nc] = null;
        next[lr][lc] = piece;

        const further = getCaptures(
          next, lr, lc, piece,
          [...captured, [nr, nc]]
        );

        if (further.length) {
          results.push(...further);
        } else {
          results.push({
            path: [[r, c], [lr, lc]],
            board: next
          });
        }

        lr += dr;
        lc += dc;
      }
    } else {
      if (!inside(nr, nc)) continue;

      const target = b[nr][nc];

      if (!target || colorOf(target) === color ||
          captured.some(x => x[0] === nr && x[1] === nc)) continue;

      const lr = nr + dr;
      const lc = nc + dc;

      if (!inside(lr, lc) || b[lr][lc]) continue;

      const next = cloneBoard(b);
      next[r][c] = null;
      next[nr][nc] = null;

      let newPiece = piece;

      if (color === "w" && lr === 0) newPiece = "W";
      if (color === "b" && lr === 7) newPiece = "B";

      next[lr][lc] = newPiece;

      const further = getCaptures(
        next, lr, lc, newPiece,
        [...captured, [nr, nc]]
      );

      if (further.length) {
        results.push(...further);
      } else {
        results.push({
          path: [[r, c], [lr, lc]],
          board: next
        });
      }
    }
  }

  return results;
}

function getSimpleMoves(b, r, c, piece) {
  const moves = [];
  const color = colorOf(piece);

  if (isKing(piece)) {
    for (const [dr, dc] of directions) {
      let nr = r + dr;
      let nc = c + dc;

      while (inside(nr, nc) && !b[nr][nc]) {
        moves.push({
          path: [[r, c], [nr, nc]],
          board: moveBoard(b, r, c, nr, nc, piece)
        });

        nr += dr;
        nc += dc;
      }
    }
  } else {
    const dr = color === "w" ? -1 : 1;

    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;

      if (inside(nr, nc) && !b[nr][nc]) {
        moves.push({
          path: [[r, c], [nr, nc]],
          board: moveBoard(b, r, c, nr, nc, piece)
        });
      }
    }
  }

  return moves;
}

function moveBoard(b, r, c, nr, nc, piece) {
  const next = cloneBoard(b);
  next[r][c] = null;

  if (colorOf(piece) === "w" && nr === 0) piece = "W";
  if (colorOf(piece) === "b" && nr === 7) piece = "B";

  next[nr][nc] = piece;
  return next;
}

function allMoves(b, color) {
  let captures = [];
  let normal = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = b[r][c];

      if (!piece || colorOf(piece) !== color) continue;

      captures.push(...getCaptures(b, r, c, piece));
      normal.push(...getSimpleMoves(b, r, c, piece));
    }
  }

  return captures.length ? captures : normal;
}

function countPieces(color) {
  let count = 0;

  board.forEach(row => row.forEach(piece => {
    if (piece && colorOf(piece) === color) count++;
  }));

  return count;
}

function render() {
  boardEl.innerHTML = "";

  let whiteMoves = allMoves(board, "w");
  let blackMoves = allMoves(board, "b");

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = document.createElement("div");
      cell.className = "cell " + ((r + c) % 2 ? "dark" : "light");

      if (selected && selected[0] === r && selected[1] === c) {
        cell.classList.add("selected");
      }

      const isDestination = legalMoves.some(m => {
        const end = m.path[m.path.length - 1];
        return end[0] === r && end[1] === c;
      });

      if (isDestination) cell.classList.add("legal");

      const piece = board[r][c];

      if (piece) {
        const checker = document.createElement("div");
        checker.className = "checker " +
          (colorOf(piece) === "w" ? "white" : "black");

        checker.textContent = isKing(piece) ? "♛" : "";
        cell.appendChild(checker);
      }

      cell.addEventListener("click", () => clickCell(r, c));
      boardEl.appendChild(cell);
    }
  }

  document.getElementById("white-count").textContent =
    countPieces("w") + " pieces";

  document.getElementById("black-count").textContent =
    countPieces("b") + " pieces";

  turnEl.textContent = turn === "w" ? "WHITE'S TURN" : "BLACK'S TURN";

  if (!gameOver) {
    const moves = turn === "w" ? whiteMoves : blackMoves;

    if (!moves.length) {
      gameOver = true;
      messageEl.textContent =
        (turn === "w" ? "BLACK" : "WHITE") + " WINS!";
      turnEl.textContent = "GAME OVER";
    }
  }
}

function clickCell(r, c) {
  if (busy || gameOver) return;
  if (online && turn !== myColor) return;

  const piece = board[r][c];

  if (selected) {
    const matching = legalMoves.filter(m => {
      const end = m.path[m.path.length - 1];
      return end[0] === r && end[1] === c;
    });

    if (matching.length) {
      playMove(matching[0]);
      return;
    }
  }

  if (piece && colorOf(piece) === turn) {
    const all = allMoves(board, turn);
    const captures = all.filter(m => m.path.length > 2);

    selected = [r, c];

    legalMoves = all.filter(m =>
      m.path[0][0] === r && m.path[0][1] === c
    );

    messageEl.textContent = captures.length
      ? "Capture is mandatory!"
      : "Choose your move.";

    render();
  } else {
    selected = null;
    legalMoves = [];
    render();
  }
}

async function playMove(move) {
  if (busy) return;

  busy = true;

  if (!online) {
    history.push({
      board: cloneBoard(board),
      turn,
      gameOver
    });
  }

  board = cloneBoard(move.board);
  turn = turn === "w" ? "b" : "w";
  selected = null;
  legalMoves = [];
  gameOver = false;

  render();

  if (online && roomRef) {
    try {
      await roomRef.child("game").set({
        board,
        turn,
        gameOver,
        updatedAt: Date.now()
      });
    } catch (error) {
      messageEl.textContent = "Move failed: " + error.message;
    }
  }

  busy = false;
}

function newGame() {
  if (online && roomRef) {
    messageEl.textContent =
      "Start a new online game by creating a new room.";
    return;
  }

  board = initialBoard();
  turn = "w";
  selected = null;
  legalMoves = [];
  history = [];
  gameOver = false;

  messageEl.textContent = "Select a piece to play.";
  render();
}

function undoMove() {
  if (online) {
    messageEl.textContent = "Undo is disabled online.";
    return;
  }

  if (!history.length) return;

  const previous = history.pop();

  board = previous.board;
  turn = previous.turn;
  gameOver = previous.gameOver;
  selected = null;
  legalMoves = [];

  messageEl.textContent = "Move undone.";
  render();
}

document.getElementById("new-game").onclick = newGame;
document.getElementById("undo").onclick = undoMove;

function makeRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

async function createRoom() {
  try {
    await window.firebaseReady;

    const user = window.auth.currentUser;
    if (!user) throw new Error("Authentication required");

    const code = makeRoomCode();
    const ref = window.db.ref("rooms/" + code);

    const roomData = {
      players: {
        white: user.uid,
        black: null
      },
      game: {
        board: initialBoard(),
        turn: "w",
        gameOver: false,
        updatedAt: Date.now()
      }
    };

    await ref.set(roomData);

    roomId = code;
    myColor = "w";
    online = true;
    roomRef = ref;

    document.getElementById("room-info").textContent =
      "ROOM CODE: " + code;

    document.getElementById("online-status").textContent =
      "Waiting for your opponent...";

    listenRoom();
  } catch (error) {
    document.getElementById("online-status").textContent =
      "Error: " + error.message;
  }
}

async function joinRoom() {
  try {
    await window.firebaseReady;

    const code = document.getElementById("room-code")
      .value.trim().toUpperCase();

    if (!/^[A-Z0-9]{6}$/.test(code)) {
      throw new Error("Enter a valid 6-character room code.");
    }

    const user = window.auth.currentUser;
    if (!user) throw new Error("Authentication required");

    const ref = window.db.ref("rooms/" + code);
    const snapshot = await ref.once("value");

    if (!snapshot.exists()) throw new Error("Room not found.");

    const data = snapshot.val();

    if (data.players.white === user.uid) {
      throw new Error("You created this room.");
    }

    if (data.players.black) {
      throw new Error("Room is already full.");
    }

    await ref.child("players/black").set(user.uid);

    roomId = code;
    myColor = "b";
    online = true;
    roomRef = ref;

    document.getElementById("room-info").textContent =
      "ROOM CODE: " + code;

    document.getElementById("online-status").textContent =
      "Joined as BLACK!";

    listenRoom();
  } catch (error) {
    document.getElementById("online-status").textContent =
      "Error: " + error.message;
  }
}

function listenRoom() {
  if (roomListener && roomRef) {
    roomRef.off("value", roomListener);
  }

  roomListener = snapshot => {
    if (!snapshot.exists()) {
      messageEl.textContent = "Room no longer exists.";
      return;
    }

    const data = snapshot.val();

    if (!data.players.black) {
      document.getElementById("online-status").textContent =
        "Waiting for opponent...";
    } else {
      document.getElementById("online-status").textContent =
        "Opponent connected!";
    }

    if (data.game) {
      board = data.game.board;
      turn = data.game.turn;
      gameOver = !!data.game.gameOver;

      selected = null;
      legalMoves = [];

      render();

      if (online && turn !== myColor && !gameOver) {
        messageEl.textContent = "Opponent's turn.";
      } else if (online && turn === myColor && !gameOver) {
        messageEl.textContent = "Your turn!";
      }
    }
  };

  roomRef.on("value", roomListener);
}

document.getElementById("create-room").onclick = createRoom;
document.getElementById("join-room").onclick = joinRoom;

board = initialBoard();
render();
messageEl.textContent = "Select a piece to play.";
