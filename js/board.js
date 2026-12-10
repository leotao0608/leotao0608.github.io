// Demo Gomoku board in the Gomoku AI project.
// The visitor plays black, the AI plays white.
// The AI's moves come from js/gomoku-ai.js (a JavaScript port of
// the Minimax search in my C++ engine). This file only runs the board.

const SIZE = 15;
const EMPTY = 0;
const BLACK = 1; // visitor
const WHITE = 2; // AI

// The four line directions: horizontal, vertical, and the two diagonals.
const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

let grid = [];      // grid[row][col] holds EMPTY, BLACK or WHITE
let cells = [];     // cells[row][col] holds the matching <button>
let gameOver = false;
let lastCell = null;
let focusRow = 7;   // the cell that is reachable with Tab (roving tabindex)
let focusCol = 7;

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("board-status");
const newGameButton = document.getElementById("new-game");

function inBounds(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

// ---------- Building the board ----------

function buildBoard() {
  boardEl.innerHTML = "";
  cells = [];
  for (let row = 0; row < SIZE; row++) {
    const rowEl = document.createElement("div");
    rowEl.setAttribute("role", "row");
    rowEl.style.display = "contents"; // rows exist for screen readers only
    cells.push([]);
    for (let col = 0; col < SIZE; col++) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cell";
      button.setAttribute("role", "gridcell");
      button.tabIndex = row === focusRow && col === focusCol ? 0 : -1;
      button.addEventListener("click", () => playerMove(row, col));
      button.addEventListener("keydown", (event) => moveFocus(event, row, col));
      rowEl.appendChild(button);
      cells[row].push(button);
    }
    boardEl.appendChild(rowEl);
  }
}

function newGame() {
  grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  gameOver = false;
  lastCell = null;
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      updateCell(row, col);
    }
  }
  setStatus("Your move. You play black.");
}

// Show the stone (if any) and an accessible label for one cell.
function updateCell(row, col) {
  const button = cells[row][col];
  const value = grid[row][col];
  button.classList.toggle("black", value === BLACK);
  button.classList.toggle("white", value === WHITE);
  button.classList.remove("last", "win");
  button.disabled = false;
  const stone = value === BLACK ? "black stone" : value === WHITE ? "white stone" : "empty";
  button.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}, ${stone}`);
}

function setStatus(text) {
  statusEl.textContent = text;
}

// ---------- Keyboard: arrow keys move between cells ----------

function moveFocus(event, row, col) {
  const moves = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const step = moves[event.key];
  if (!step) return;
  event.preventDefault();
  const newRow = row + step[0];
  const newCol = col + step[1];
  if (!inBounds(newRow, newCol)) return;
  cells[focusRow][focusCol].tabIndex = -1;
  focusRow = newRow;
  focusCol = newCol;
  cells[focusRow][focusCol].tabIndex = 0;
  cells[focusRow][focusCol].focus();
}

// ---------- Playing moves ----------

function placeStone(row, col, color) {
  grid[row][col] = color;
  updateCell(row, col);
  if (lastCell) lastCell.classList.remove("last");
  lastCell = cells[row][col];
  lastCell.classList.add("last");
}

function playerMove(row, col) {
  if (gameOver || grid[row][col] !== EMPTY) return;

  placeStone(row, col, BLACK);
  if (checkEnd(row, col, BLACK, "You win! Nice game.")) return;

  setStatus("AI is thinking...");
  // A short pause so the visitor sees their own stone first.
  setTimeout(() => {
    const [aiRow, aiCol] = GomokuAI.chooseMove(grid, WHITE);
    placeStone(aiRow, aiCol, WHITE);
    if (checkEnd(aiRow, aiCol, WHITE, "The AI wins. Try again?")) return;
    setStatus("Your move.");
  }, 250);
}

// Returns true if the game ended (a win or a full board).
function checkEnd(row, col, color, winText) {
  const line = findFive(row, col, color);
  if (line) {
    line.forEach(([r, c]) => cells[r][c].classList.add("win"));
    finish(winText);
    return true;
  }
  if (grid.every((r) => r.every((value) => value !== EMPTY))) {
    finish("The board is full. It's a draw.");
    return true;
  }
  return false;
}

function finish(text) {
  gameOver = true;
  setStatus(text);
  cells.flat().forEach((button) => {
    button.disabled = true;
  });
}

// Look for five (or more) in a row through (row, col).
// Returns the list of cells in that line, or null.
function findFive(row, col, color) {
  for (const [dr, dc] of DIRECTIONS) {
    const line = [[row, col]];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inBounds(r, c) && grid[r][c] === color) {
        line.push([r, c]);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= 5) return line;
  }
  return null;
}

// ---------- Start ----------

buildBoard();
newGame();
newGameButton.addEventListener("click", newGame);
