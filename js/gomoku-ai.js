// Computer opponent for the Gomoku demo board.
//
// This is a JavaScript port of the Minimax player from my C++ Gomoku
// engine (search_algorithms/MinMax.cpp). Same ideas, same numbers:
//   - Shapes: every row, column and diagonal is matched against patterns
//     (five, open four, four, open three, three, open two, two).
//   - Evaluation: whose turn it is decides some positions outright
//     (a four on your move wins, an open four on the other side loses...),
//     otherwise my shapes minus the opponent's shapes.
//   - Search: Minimax with alpha-beta pruning, looking DEPTH moves ahead.
//     Moves are sorted so the promising ones are searched first.
// The C++ engine also has MCTS and a CNN; those are not part of this demo.
//
// Everything is wrapped in a function so these names don't clash with the
// other scripts on the page. Only GomokuAI.chooseMove is made public.

const GomokuAI = (() => {
  const SIZE = 15;
  const CELLS = SIZE * SIZE;
  const EMPTY = 0;
  const BLACK = 1;
  const WHITE = 2;

  // How many moves ahead to search (1 move by one player = 1).
  const DEPTH = 5;
  // Only empty points with a stone within RADIUS are tried (a square around them).
  const RADIUS = 2;

  const WIN_SCORE = 10000000;
  const SURE_WIN = 1000000; // smaller than WIN_SCORE, so a real five ranks higher
  const INF = 2 * WIN_SCORE;

  // ---------- Shapes ----------

  const FIVE = 0;
  const OPEN_FOUR = 1;
  const FOUR = 2;
  const OPEN_THREE = 3;
  const THREE = 4;
  const OPEN_TWO = 5;
  const TWO = 6;
  const NUM_SHAPES = 7;

  // Score of one shape of each kind, same order as above.
  // FIVE is 0 here because scoreShapes handles it separately (the game is over).
  const SHAPE_SCORE = [0, 100000, 10000, 8000, 500, 200, 50];

  // '1' = own stone, '0' = empty, '2' = blocked (opponent stone or board edge).
  // In the comments: X = own stone, _ = empty, O = blocked.
  // Strongest first: countLine gives each stone to the strongest shape it is part of.
  const PATTERNS = [
    ["11111", FIVE], // XXXXX

    ["011110", OPEN_FOUR], // _XXXX_

    ["211110", FOUR], ["011112", FOUR], // OXXXX_  _XXXXO
    ["11101", FOUR], ["10111", FOUR], ["11011", FOUR], // XXX_X  X_XXX  XX_XX

    ["011100", OPEN_THREE], ["001110", OPEN_THREE], // _XXX__  __XXX_
    ["011010", OPEN_THREE], ["010110", OPEN_THREE], // _XX_X_  _X_XX_

    ["211100", THREE], ["001112", THREE], // OXXX__  __XXXO
    ["211010", THREE], ["010112", THREE], // OXX_X_  _X_XXO
    ["210110", THREE], ["011012", THREE], // OX_XX_  _XX_XO
    ["2011102", THREE], // O_XXX_O
    ["11001", THREE], ["10011", THREE], ["10101", THREE], // XX__X  X__XX  X_X_X

    ["001100", OPEN_TWO], ["011000", OPEN_TWO], ["000110", OPEN_TWO],
    ["001010", OPEN_TWO], ["010100", OPEN_TWO], ["010010", OPEN_TWO],

    ["211000", TWO], ["000112", TWO],
    ["210100", TWO], ["001012", TWO],
    ["210010", TWO], ["010012", TWO],
    ["10001", TWO], // X___X
  ];

  // Find the shapes in one line (a string of '0', '1', '2') and add them to counts.
  // Each stone is counted in at most one shape per line, the strongest one.
  function countLine(line, counts) {
    const used = new Array(line.length).fill(false);
    for (const [text, shape] of PATTERNS) {
      for (let start = 0; start + text.length <= line.length; start++) {
        if (!line.startsWith(text, start)) continue;
        let overlaps = false;
        for (let k = 0; k < text.length; k++) {
          if (text[k] === "1" && used[start + k]) overlaps = true;
        }
        if (overlaps) continue;
        for (let k = 0; k < text.length; k++) {
          if (text[k] === "1") used[start + k] = true;
        }
        counts[shape]++;
      }
    }
  }

  // A blocker splits a line into pieces, and no shape crosses a blocker.
  // A piece of `len` cells is just a number: bit k = 1 if cell k is an own stone.
  // The C++ engine builds a table of every piece at start-up; here each piece
  // is worked out the first time it is needed and then remembered.
  const pieceCache = new Map();

  function pieceShapes(len, bits) {
    const key = len * 65536 + bits;
    let counts = pieceCache.get(key);
    if (!counts) {
      let piece = "2";
      for (let k = 0; k < len; k++) piece += (bits >> k) & 1 ? "1" : "0";
      piece += "2";
      counts = new Array(NUM_SHAPES).fill(0);
      countLine(piece, counts);
      pieceCache.set(key, counts);
    }
    return counts;
  }

  // ---------- Lines ----------

  // The 4 line directions: right, down, down-right, down-left.
  const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function onBoard(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
  }

  // Every line has an id from 0 to 87:
  // 0-14 rows, 15-29 columns, 30-58 down-right diagonals, 59-87 down-left diagonals.
  function lineId(row, col, dir) {
    if (dir === 0) return row;
    if (dir === 1) return 15 + col;
    if (dir === 2) return 30 + row - col + 14;
    return 59 + row + col;
  }

  const NUM_LINES = 88;
  const LINES = []; // LINES[id] = the cells (as row * SIZE + col) along that line, in order
  const LINE_OF = []; // LINE_OF[cell][dir] = id of the line through cell in that direction

  for (let cell = 0; cell < CELLS; cell++) LINE_OF.push([0, 0, 0, 0]);
  DIRECTIONS.forEach(([dr, dc], dir) => {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (onBoard(r - dr, c - dc)) continue; // a line starts where the cell before it is off the board
        const id = lineId(r, c, dir);
        LINES[id] = [];
        for (let i = r, j = c; onBoard(i, j); i += dr, j += dc) {
          LINES[id].push(i * SIZE + j);
          LINE_OF[i * SIZE + j][dir] = id;
        }
      }
    }
  });

  // Add the shapes of `color` on one line to counts, piece by piece.
  function countLineByPieces(board, id, color, counts) {
    let len = 0;
    let bits = 0;
    const endPiece = () => {
      if (len >= 5 && bits !== 0) {
        const piece = pieceShapes(len, bits);
        for (let s = 0; s < NUM_SHAPES; s++) counts[s] += piece[s];
      }
      len = 0;
      bits = 0;
    };
    for (const cell of LINES[id]) {
      const stone = board[cell];
      if (stone === color) {
        bits |= 1 << len;
        len++;
      } else if (stone === EMPTY) {
        len++;
      } else {
        endPiece(); // opponent stone: a blocker
      }
    }
    endPiece(); // the board edge is a blocker too
  }

  // ---------- Evaluation ----------

  // Turn the shape counts into a score from "me"'s point of view.
  function scoreShapes(mine, theirs, myTurn) {
    if (mine[FIVE] > 0) return SURE_WIN;
    if (theirs[FIVE] > 0) return -SURE_WIN;

    const mover = myTurn ? mine : theirs;
    const waiter = myTurn ? theirs : mine;
    const moverSign = myTurn ? 1 : -1;

    // 1. The mover has a four: it plays the fifth stone and wins.
    if (mover[OPEN_FOUR] + mover[FOUR] > 0) return moverSign * SURE_WIN;
    // 2. The waiter has an open four: only one end can be blocked.
    if (waiter[OPEN_FOUR] > 0) return -moverSign * SURE_WIN;
    // 3. The mover has an open three and the waiter has no four to answer with.
    if (mover[OPEN_THREE] > 0 && waiter[FOUR] === 0) return moverSign * SURE_WIN;

    let score = 0;
    for (let s = OPEN_FOUR; s < NUM_SHAPES; s++) {
      score += SHAPE_SCORE[s] * (mine[s] - theirs[s]);
    }
    return score;
  }

  // Keeps the shape totals up to date as moves are played and undone,
  // so only the 4 lines through a move are counted again.
  // Index 0 = black, 1 = white (color - 1).
  const lineCounts = [];
  const totals = [new Array(NUM_SHAPES).fill(0), new Array(NUM_SHAPES).fill(0)];
  const saved = []; // [lineId, oldCounts] for undo

  function rescanLine(board, id) {
    for (let ci = 0; ci < 2; ci++) {
      const old = lineCounts[id][ci];
      const fresh = new Array(NUM_SHAPES).fill(0);
      countLineByPieces(board, id, ci + 1, fresh);
      for (let s = 0; s < NUM_SHAPES; s++) totals[ci][s] += fresh[s] - old[s];
      lineCounts[id][ci] = fresh;
    }
  }

  function evaluatorReset(board) {
    for (let ci = 0; ci < 2; ci++) totals[ci].fill(0);
    saved.length = 0;
    for (let id = 0; id < NUM_LINES; id++) {
      lineCounts[id] = [new Array(NUM_SHAPES).fill(0), new Array(NUM_SHAPES).fill(0)];
      rescanLine(board, id);
    }
  }

  function evaluatorPlay(board, cell) {
    for (let dir = 0; dir < 4; dir++) {
      const id = LINE_OF[cell][dir];
      saved.push([id, lineCounts[id]]);
      rescanLine(board, id);
    }
  }

  function evaluatorUndo() {
    for (let k = 0; k < 4; k++) {
      const [id, old] = saved.pop();
      const current = lineCounts[id];
      for (let ci = 0; ci < 2; ci++) {
        for (let s = 0; s < NUM_SHAPES; s++) totals[ci][s] += old[ci][s] - current[ci][s];
      }
      lineCounts[id] = old;
    }
  }

  // ---------- Candidate moves ----------

  // nearCount[cell] = how many stones are within RADIUS of that point.
  const nearCount = new Int16Array(CELLS);

  function nearAdd(cell, delta) {
    const row = Math.floor(cell / SIZE);
    const col = cell % SIZE;
    for (let r = row - RADIUS; r <= row + RADIUS; r++) {
      for (let c = col - RADIUS; c <= col + RADIUS; c++) {
        if (onBoard(r, c)) nearCount[r * SIZE + c] += delta;
      }
    }
  }

  function candidateMoves(board) {
    const moves = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (board[cell] === EMPTY && nearCount[cell] > 0) moves.push(cell);
    }
    return moves;
  }

  // A quick guess of how good a move is for the side to move, from the
  // stones touching it. Only used to SORT moves (alpha-beta prunes much more
  // when good moves come first); the search decides which move is played.
  const MY_RUN = [0, 2, 20, 200, 100000];
  const THEIR_RUN = [0, 1, 10, 100, 50000];

  function movePriority(board, cell, mover) {
    const row = Math.floor(cell / SIZE);
    const col = cell % SIZE;
    let priority = 0;
    for (const [dr, dc] of DIRECTIONS) {
      let mine = 0;
      let theirs = 0;
      for (const side of [-1, 1]) {
        let r = row + side * dr;
        let c = col + side * dc;
        if (!onBoard(r, c) || board[r * SIZE + c] === EMPTY) continue;
        const runColor = board[r * SIZE + c];
        let run = 0;
        while (onBoard(r, c) && board[r * SIZE + c] === runColor) {
          run++;
          r += side * dr;
          c += side * dc;
        }
        if (runColor === mover) mine += run;
        else theirs += run;
      }
      priority += MY_RUN[Math.min(mine, 4)] + THEIR_RUN[Math.min(theirs, 4)];
    }
    return priority;
  }

  function orderMoves(board, moves, mover) {
    const scored = moves.map((cell) => [movePriority(board, cell, mover), cell]);
    scored.sort((a, b) => b[0] - a[0]); // higher priority first (the sort is stable)
    return scored.map((pair) => pair[1]);
  }

  // ---------- Search ----------

  // Did the stone just placed at cell make five (or more) in a row?
  function makesFive(board, cell) {
    const color = board[cell];
    const row = Math.floor(cell / SIZE);
    const col = cell % SIZE;
    for (const [dr, dc] of DIRECTIONS) {
      let count = 1;
      for (const side of [-1, 1]) {
        let r = row + side * dr;
        let c = col + side * dc;
        while (onBoard(r, c) && board[r * SIZE + c] === color) {
          count++;
          r += side * dr;
          c += side * dc;
        }
      }
      if (count >= 5) return true;
    }
    return false;
  }

  let myColor = WHITE;

  // Score of the position for myColor, searching depthLeft more moves.
  // maximizing: true if it is myColor's turn.
  // alpha: what myColor is already guaranteed elsewhere; beta: same for the opponent.
  // Once alpha >= beta, the remaining moves here can be skipped (pruned).
  function minimax(board, toMove, depthLeft, alpha, beta, maximizing) {
    if (depthLeft <= 0) {
      return scoreShapes(totals[myColor - 1], totals[2 - myColor], toMove === myColor);
    }
    const moves = orderMoves(board, candidateMoves(board), toMove);
    if (moves.length === 0) return 0; // board full: tie

    const next = toMove === BLACK ? WHITE : BLACK;
    let best = maximizing ? -INF : INF;
    for (const cell of moves) {
      board[cell] = toMove;
      let score;
      if (makesFive(board, cell)) {
        // A faster win scores higher: quick wins and slow losses are preferred.
        score = maximizing ? WIN_SCORE + depthLeft : -(WIN_SCORE + depthLeft);
      } else {
        evaluatorPlay(board, cell);
        nearAdd(cell, 1);
        score = minimax(board, next, depthLeft - 1, alpha, beta, !maximizing);
        nearAdd(cell, -1);
        evaluatorUndo();
      }
      board[cell] = EMPTY;

      if (maximizing) {
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
      } else {
        best = Math.min(best, score);
        beta = Math.min(beta, best);
      }
      if (alpha >= beta) break; // prune
    }
    return best;
  }

  // grid: the game board as grid[row][col] (EMPTY, BLACK or WHITE).
  // color: the side to move. depth: moves to look ahead (DEPTH if left out).
  // Returns [row, col].
  function chooseMove(grid, color, depth = DEPTH) {
    const board = new Int8Array(CELLS);
    nearCount.fill(0);
    let stones = 0;
    let firstStone = -1;
    for (let cell = 0; cell < CELLS; cell++) {
      board[cell] = grid[Math.floor(cell / SIZE)][cell % SIZE];
      if (board[cell] !== EMPTY) {
        nearAdd(cell, 1);
        stones++;
        firstStone = cell;
      }
    }
    if (stones === 0) return [7, 7];

    // Opening: with only the visitor's first stone on the board, answer on
    // one of the 8 points right next to it, picked at random. This makes
    // every game start a little differently.
    if (stones === 1) {
      const row = Math.floor(firstStone / SIZE);
      const col = firstStone % SIZE;
      const neighbours = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if ((dr !== 0 || dc !== 0) && onBoard(row + dr, col + dc)) {
            neighbours.push([row + dr, col + dc]);
          }
        }
      }
      return neighbours[Math.floor(Math.random() * neighbours.length)];
    }

    myColor = color;
    evaluatorReset(board);
    const moves = orderMoves(board, candidateMoves(board), color);
    const next = color === BLACK ? WHITE : BLACK;

    let bestMove = moves[0];
    let alpha = -INF;
    for (const cell of moves) {
      board[cell] = color;
      let score;
      if (makesFive(board, cell)) {
        score = WIN_SCORE + depth; // winning right now: nothing can be better
      } else {
        evaluatorPlay(board, cell);
        nearAdd(cell, 1);
        score = minimax(board, next, depth - 1, alpha, INF, false);
        nearAdd(cell, -1);
        evaluatorUndo();
      }
      board[cell] = EMPTY;
      if (score > alpha) {
        alpha = score;
        bestMove = cell;
      }
      if (score >= WIN_SCORE + depth) break;
    }
    return [Math.floor(bestMove / SIZE), bestMove % SIZE];
  }

  return { chooseMove };
})();

// Lets the test script load this file in Node.js too (ignored in the browser).
if (typeof module !== "undefined") module.exports = GomokuAI;
