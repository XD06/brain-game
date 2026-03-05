import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Clues, GameMode } from "../utils/skyscraperLogic";
import { Eye, EyeOff } from "lucide-react";

interface GameGridProps {
  size: number;
  clues: Clues;
  initialBoard: number[][];
  currentBoard: number[][];
  onBoardChange: (newBoard: number[][]) => void;
  isGameActive: boolean;
  fixedCells?: boolean[][];
  pencilMarks: Set<number>[][]; // Add pencil marks state
  onPencilMarkChange: (r: number, c: number, num: number) => void; // Handler for pencil marks
  isPencilMode: boolean; // Toggle state
  onCellClear: (r: number, c: number) => void; // Handler for clearing cell
  highlightedNum: number | null;
  onHighlightNum: (num: number | null) => void;
  gameMode: GameMode;
}

export const GameGrid: React.FC<GameGridProps> = ({
  size,
  clues,
  initialBoard,
  currentBoard,
  onBoardChange,
  isGameActive,
  fixedCells,
  pencilMarks,
  onPencilMarkChange,
  isPencilMode,
  onCellClear,
  highlightedNum,
  onHighlightNum,
  gameMode,
}) => {
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);
  const [cluesVisible, setCluesVisible] = useState(true);
  const [hoveredClue, setHoveredClue] = useState<{ side: 'top' | 'bottom' | 'left' | 'right', index: number } | null>(null);

  // Fog Mode Logic
  useEffect(() => {
    if (gameMode === 'fog' && isGameActive) {
      setCluesVisible(true);
      const timer = setTimeout(() => {
        setCluesVisible(false);
      }, 5000); // Hide clues after 5 seconds
      return () => clearTimeout(timer);
    } else {
      setCluesVisible(true);
    }
  }, [gameMode, isGameActive, initialBoard]); // Reset on new game

  useEffect(() => {
    setSelectedCell(null);
  }, [initialBoard]);

  const handleCellClick = (r: number, c: number) => {
    if (!isGameActive) return;
    if (fixedCells && fixedCells[r][c]) {
        // If fixed cell, highlight its number
        onHighlightNum(currentBoard[r][c]);
        return;
    }
    setSelectedCell({ r, c });
    // If cell has a number, highlight it
    if (currentBoard[r][c] !== 0) {
        onHighlightNum(currentBoard[r][c]);
    } else {
        onHighlightNum(null);
    }
  };

  const handleNumberInput = (num: number) => {
    if (!isGameActive) return;
    
    // Highlight the number being input
    onHighlightNum(num);

    if (!selectedCell) return;
    const { r, c } = selectedCell;
    if (fixedCells && fixedCells[r][c]) return;

    if (isPencilMode) {
        // Toggle pencil mark
        onPencilMarkChange(r, c, num);
    } else {
        // Normal input
        const newBoard = currentBoard.map((row) => [...row]);
        // Toggle: if clicking the same number, clear it
        if (newBoard[r][c] === num) {
            newBoard[r][c] = 0;
            onHighlightNum(null);
        } else {
            newBoard[r][c] = num;
        }
        onBoardChange(newBoard);
    }
  };

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isGameActive) return;

      // Number keys
      if (e.key >= "1" && e.key <= size.toString()) {
        if (selectedCell) {
          handleNumberInput(parseInt(e.key));
        }
      }
      
      // Backspace/Delete to clear
      if (e.key === "Backspace" || e.key === "Delete") {
        if (selectedCell) {
             const { r, c } = selectedCell;
             if (fixedCells && fixedCells[r][c]) return;
             onCellClear(r, c);
        }
      }

      // Arrow keys navigation
      if (selectedCell) {
        const { r, c } = selectedCell;
        if (e.key === "ArrowUp") setSelectedCell({ r: Math.max(0, r - 1), c });
        if (e.key === "ArrowDown") setSelectedCell({ r: Math.min(size - 1, r + 1), c });
        if (e.key === "ArrowLeft") setSelectedCell({ r, c: Math.max(0, c - 1) });
        if (e.key === "ArrowRight") setSelectedCell({ r, c: Math.min(size - 1, c + 1) });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedCell, isGameActive, currentBoard, size, fixedCells, isPencilMode, onPencilMarkChange, onCellClear]);

  // Dynamic grid style based on size
  // Mobile first approach
  const getGridSizes = () => {
      if (size >= 6) {
          return {
              cell: "w-8 h-8 text-base sm:w-12 sm:h-12 sm:text-xl",
              clue: "w-8 h-8 text-xs sm:w-12 sm:h-12 sm:text-base"
          };
      } else if (size === 5) {
          return {
              cell: "w-9 h-9 text-lg sm:w-14 sm:h-14 sm:text-2xl",
              clue: "w-9 h-9 text-sm sm:w-14 sm:h-14 sm:text-lg"
          };
      } else {
          // Size 4
          return {
              cell: "w-10 h-10 text-xl sm:w-16 sm:h-16 sm:text-3xl",
              clue: "w-10 h-10 text-base sm:w-16 sm:h-16 sm:text-xl"
          };
      }
  };

  const { cell: cellSize, clue: clueSize } = getGridSizes();

  const toRoman = (num: number): string => {
    const map: Record<number, string> = {
        1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX'
    };
    return map[num] || num.toString();
  };

  const renderClue = (value: number, side: 'top' | 'bottom' | 'left' | 'right', index: number) => {
    const isFogged = gameMode === 'fog' && !cluesVisible;
    const isHovered = hoveredClue?.side === side && hoveredClue?.index === index;
    const showValue = !isFogged || isHovered;
    const displayValue = gameMode === 'architect' ? toRoman(value) : value;
    const isInverse = gameMode === 'inverse';

    let className = `${clueSize} flex items-center justify-center font-bold transition-all duration-200 cursor-help `;

    if (isFogged && !showValue) {
        className += gameMode === 'architect' ? 'bg-blue-900/50 rounded-md text-transparent' : 'bg-slate-200 rounded-md text-transparent';
    } else if (isHovered) {
        className += gameMode === 'architect' ? 'scale-110 text-white bg-blue-800 rounded-md shadow-sm' : 'scale-110 text-indigo-600 bg-indigo-50 rounded-md shadow-sm';
    } else {
        if (gameMode === 'architect') {
            className += 'text-blue-200 font-mono';
        } else if (isInverse) {
            className += 'bg-slate-700 text-white rounded-md shadow-sm border border-slate-600';
        } else {
            className += 'text-slate-500';
        }
    }

    return (
        <div
            className={className}
            onMouseEnter={() => setHoveredClue({ side, index })}
            onMouseLeave={() => setHoveredClue(null)}
        >
            {showValue ? displayValue : '?'}
        </div>
    );
  };

  const isArchitect = gameMode === 'architect';

  return (
    <div className={`flex flex-col items-center select-none w-full max-w-full ${isArchitect ? 'bg-slate-900 p-4 rounded-xl shadow-2xl border border-slate-700' : ''}`}>
      {/* Top Clues */}
      <div className="flex mb-1 sm:mb-2">
        <div className={`${clueSize} mr-1 sm:mr-2`} /> {/* Corner spacer */}
        {clues.top.map((clue, i) => (
          <div key={`top-${i}`}>
            {renderClue(clue, 'top', i)}
          </div>
        ))}
        <div className={`${clueSize} ml-1 sm:ml-2`} /> {/* Corner spacer */}
      </div>

      <div className="flex">
        {/* Left Clues */}
        <div className="flex flex-col mr-1 sm:mr-2">
          {clues.left.map((clue, i) => (
            <div key={`left-${i}`} className="mb-1">
               {renderClue(clue, 'left', i)}
            </div>
          ))}
        </div>

        {/* The Grid */}
        <div
          className={`grid gap-1 p-1 rounded-lg shadow-inner ${isArchitect ? 'bg-blue-950 border-2 border-blue-500/30' : 'bg-slate-300'}`}
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {currentBoard.map((row, r) =>
            row.map((val, c) => {
              const isFixed = fixedCells ? fixedCells[r][c] : false;
              const marks = pencilMarks[r][c];
              const isHighlighted = highlightedNum !== null && val === highlightedNum;
              
              return (
                <motion.div
                  key={`${r}-${c}`}
                  whileTap={!isFixed ? { scale: 0.95 } : {}}
                  onClick={() => handleCellClick(r, c)}
                  className={`
                    ${cellSize} flex items-center justify-center rounded cursor-pointer font-bold transition-colors relative
                    ${isArchitect ? 'font-mono' : ''}
                    ${
                      selectedCell?.r === r && selectedCell?.c === c
                        ? (isArchitect ? "bg-blue-800 ring-2 ring-blue-400 text-white" : "bg-indigo-100 ring-2 ring-indigo-500 text-indigo-700")
                        : isHighlighted
                        ? (isArchitect ? "bg-blue-900 text-blue-200 border border-blue-500" : "bg-indigo-200 text-indigo-800")
                        : isFixed
                        ? (isArchitect ? "bg-slate-800 text-slate-400 cursor-default border border-slate-700" : "bg-slate-200 text-slate-900 cursor-default")
                        : val !== 0
                        ? (isArchitect ? "bg-blue-600 text-white shadow-sm border border-blue-400" : "bg-white text-indigo-600 shadow-sm")
                        : (isArchitect ? "bg-slate-900/50 text-transparent hover:bg-slate-800 border border-slate-800" : "bg-slate-50 text-transparent hover:bg-slate-100")
                    }
                  `}
                >
                  {val !== 0 ? (
                    isArchitect ? toRoman(val) : val
                  ) : (
                    // Render pencil marks if cell is empty
                    marks && marks.size > 0 && (
                        <div className={`grid ${size <= 4 ? 'grid-cols-2' : 'grid-cols-3'} gap-0 w-full h-full p-0.5 pointer-events-none`}>
                            {Array.from({ length: size }).map((_, i) => {
                                const num = i + 1;
                                return (
                                    <div key={i} className={`flex items-center justify-center ${size <= 4 ? 'text-[10px] sm:text-xs' : 'text-[8px] sm:text-[10px]'} leading-none font-bold ${isArchitect ? 'text-blue-300/70' : 'text-slate-600'}`}>
                                        {marks.has(num) ? (isArchitect ? toRoman(num) : num) : ''}
                                    </div>
                                );
                            })}
                        </div>
                    )
                  )}
                </motion.div>
              );
            })
          )}
        </div>

        {/* Right Clues */}
        <div className="flex flex-col ml-1 sm:ml-2">
          {clues.right.map((clue, i) => (
            <div key={`right-${i}`} className="mb-1">
              {renderClue(clue, 'right', i)}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Clues */}
      <div className="flex mt-1 sm:mt-2">
        <div className={`${clueSize} mr-1 sm:mr-2`} /> {/* Corner spacer */}
        {clues.bottom.map((clue, i) => (
          <div key={`bottom-${i}`}>
            {renderClue(clue, 'bottom', i)}
          </div>
        ))}
        <div className={`${clueSize} ml-1 sm:ml-2`} /> {/* Corner spacer */}
      </div>

      {/* Number Controls */}
      {isGameActive && (
        <div className="mt-6 sm:mt-8 flex gap-1.5 sm:gap-2 flex-wrap justify-center max-w-md w-full px-2">
          {Array.from({ length: size }, (_, i) => i + 1).map((num) => (
            <button
              key={num}
              onClick={() => handleNumberInput(num)}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 font-bold text-lg sm:text-xl shadow-sm transition-all
                ${isArchitect ? 'font-mono' : ''}
                ${isPencilMode 
                    ? (isArchitect ? "bg-slate-800 border-slate-600 text-slate-400 hover:border-slate-500" : "bg-slate-50 border-slate-300 text-slate-500 hover:border-slate-400")
                    : (isArchitect 
                        ? "bg-blue-900 border-blue-700 text-blue-100 hover:border-blue-400 hover:text-white active:bg-blue-800"
                        : "bg-white border-slate-200 text-slate-700 hover:border-indigo-500 hover:text-indigo-600 active:bg-indigo-50")
                }
              `}
            >
              {isArchitect ? toRoman(num) : num}
            </button>
          ))}
          <button
            onClick={() => {
                if(selectedCell) {
                    const {r,c} = selectedCell;
                    if (fixedCells && fixedCells[r][c]) return;
                    onCellClear(r, c);
                }
            }}
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 font-bold text-sm shadow-sm transition-all flex items-center justify-center
                ${isArchitect 
                    ? "bg-slate-800 border-slate-700 text-slate-500 hover:bg-slate-700 hover:text-slate-300"
                    : "bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200"
                }
            `}
            title="Clear Cell"
          >
            X
          </button>
        </div>
      )}
    </div>
  );
};
