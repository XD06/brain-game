/**
 * Skyscraper Puzzle Logic
 */

// Types
export type Board = number[][];
export type Clues = {
  top: number[];
  bottom: number[];
  left: number[];
  right: number[];
};

export type Difficulty = "easy" | "normal" | "hard";
export type GameMode = "classic" | "sum" | "fog" | "architect" | "inverse";

export interface GameSetup {
  clues: Clues;
  initialBoard: Board; // The board player starts with (some cells revealed)
  solutionBoard: Board; // The full solution for validation/hints
  mode: GameMode;
}

// Calculate visibility for a single line (array of heights)
function calculateVisibility(line: number[], mode: GameMode = "classic"): number {
  let maxHeight = 0;
  let visibleCount = 0;
  let visibleSum = 0;

  for (const height of line) {
    if (height > maxHeight) {
      visibleCount++;
      visibleSum += height;
      maxHeight = height;
    }
  }

  if (mode === "sum") return visibleSum;
  if (mode === "inverse") return line.length - visibleCount;
  return visibleCount;
}

// Generate clues from a solved board
export function generateClues(board: Board, mode: GameMode = "classic"): Clues {
  const size = board.length;
  const clues: Clues = {
    top: [],
    bottom: [],
    left: [],
    right: [],
  };

  // Top & Bottom (Columns)
  for (let col = 0; col < size; col++) {
    const column = board.map((row) => row[col]);
    clues.top.push(calculateVisibility(column, mode));
    clues.bottom.push(calculateVisibility([...column].reverse(), mode));
  }

  // Left & Right (Rows)
  for (let row = 0; row < size; row++) {
    const line = board[row];
    clues.left.push(calculateVisibility(line, mode));
    clues.right.push(calculateVisibility([...line].reverse(), mode));
  }

  return clues;
}

// Check if a move is valid in a partial Latin Square (unique in row/col)
function isValidMove(board: Board, row: number, col: number, value: number): boolean {
  const size = board.length;

  // Check Row
  for (let c = 0; c < size; c++) {
    if (board[row][c] === value) return false;
  }

  // Check Column
  for (let r = 0; r < size; r++) {
    if (board[r][col] === value) return false;
  }

  return true;
}

// Generate a random Latin Square using backtracking
export function generateSolvedBoard(size: number): Board {
  const board: Board = Array.from({ length: size }, () => Array(size).fill(0));

  function solve(row: number, col: number): boolean {
    if (row === size) return true; // Solved

    const nextRow = col === size - 1 ? row + 1 : row;
    const nextCol = col === size - 1 ? 0 : col + 1;

    // Shuffle numbers 1..size for randomness
    const numbers = Array.from({ length: size }, (_, i) => i + 1).sort(
      () => Math.random() - 0.5
    );

    for (const num of numbers) {
      if (isValidMove(board, row, col, num)) {
        board[row][col] = num;
        if (solve(nextRow, nextCol)) return true;
        board[row][col] = 0; // Backtrack
      }
    }

    return false;
  }

  solve(0, 0);
  return board;
}

// Generate a new game based on difficulty
export function generateGame(difficulty: Difficulty, level: number, mode: GameMode = "classic"): GameSetup {
  let size = 4;
  let revealCount = 0;

  // Configure difficulty
  switch (difficulty) {
    case "easy":
      size = 4; // Always 4x4
      revealCount = 5; // Reveal ~30%
      break;
    case "normal":
      size = level > 3 ? 5 : 4; // Increase size after level 3
      revealCount = size === 4 ? 2 : 3; // Reveal fewer
      break;
    case "hard":
      size = level > 2 ? (level > 5 ? 6 : 5) : 4; // Scales up to 6x6
      revealCount = 0; // No reveals
      break;
  }

  const solutionBoard = generateSolvedBoard(size);
  // For 'fog' and 'architect' mode, we use the same clues as 'classic'
  const clues = generateClues(solutionBoard, (mode === 'fog' || mode === 'architect') ? 'classic' : mode);
  
  // Create initial board with some revealed cells
  const initialBoard: Board = Array.from({ length: size }, () => Array(size).fill(0));
  
  if (revealCount > 0) {
    let revealed = 0;
    const cells = [];
    for(let r=0; r<size; r++) {
        for(let c=0; c<size; c++) {
            cells.push({r, c});
        }
    }
    // Shuffle cells
    cells.sort(() => Math.random() - 0.5);
    
    for(let i=0; i<revealCount && i<cells.length; i++) {
        const {r, c} = cells[i];
        initialBoard[r][c] = solutionBoard[r][c];
    }
  }

  return { clues, initialBoard, solutionBoard, mode };
}

// Validate the player's board against the clues and uniqueness rules
export function validateBoard(
  playerBoard: Board,
  clues: Clues,
  mode: GameMode = "classic"
): { isValid: boolean; errors: string[] } {
  const size = playerBoard.length;
  const errors: string[] = [];

  // 1. Check for empty cells
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (playerBoard[r][c] === 0) {
        return { isValid: false, errors: ["Grid is not full yet."] };
      }
    }
  }

  // 2. Check Latin Square property (Unique rows/cols)
  for (let i = 0; i < size; i++) {
    const rowSet = new Set(playerBoard[i]);
    const colSet = new Set(playerBoard.map((r) => r[i]));
    if (rowSet.size !== size) errors.push(`Row ${i + 1} has duplicate numbers.`);
    if (colSet.size !== size) errors.push(`Column ${i + 1} has duplicate numbers.`);
  }

  if (errors.length > 0) return { isValid: false, errors };

  // 3. Check Clues
  const currentClues = generateClues(playerBoard, (mode === 'fog' || mode === 'architect') ? 'classic' : mode);

  // Compare Top
  for (let i = 0; i < size; i++) {
    if (currentClues.top[i] !== clues.top[i])
      errors.push(`Top clue at column ${i + 1} is incorrect.`);
  }
  // Compare Bottom
  for (let i = 0; i < size; i++) {
    if (currentClues.bottom[i] !== clues.bottom[i])
      errors.push(`Bottom clue at column ${i + 1} is incorrect.`);
  }
  // Compare Left
  for (let i = 0; i < size; i++) {
    if (currentClues.left[i] !== clues.left[i])
      errors.push(`Left clue at row ${i + 1} is incorrect.`);
  }
  // Compare Right
  for (let i = 0; i < size; i++) {
    if (currentClues.right[i] !== clues.right[i])
      errors.push(`Right clue at row ${i + 1} is incorrect.`);
  }

  return { isValid: errors.length === 0, errors };
}
