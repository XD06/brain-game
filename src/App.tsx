/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { GameGrid } from "./components/GameGrid";
import {
  generateGame,
  validateBoard,
  Board,
  Clues,
  Difficulty,
  GameMode,
} from "./utils/skyscraperLogic";
import { motion, AnimatePresence } from "motion/react";
import { Trophy, Timer, Brain, AlertCircle, Play, RotateCcw, ArrowRight, HelpCircle, X, Lightbulb, BarChart2, Edit3, Box } from "lucide-react";

import { CityView } from "./components/CityView";

// Game Constants
const HINT_PENALTY = 50;
const HINT_THRESHOLD_SECONDS = 30; // Show hint button after 30s of inactivity

type GameState = "intro" | "playing" | "won" | "lost";

interface ScoreEntry {
  date: string;
  score: number;
  time: number;
  difficulty: Difficulty;
  mode: GameMode;
  level: number;
  streak: number; // Added streak
}

export default function App() {
  // Game State
  const [gameState, setGameState] = useState<GameState>("intro");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [mode, setMode] = useState<GameMode>("classic");
  const [level, setLevel] = useState(1);
  const [gridSize, setGridSize] = useState(4);
  const [timer, setTimer] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [streak, setStreak] = useState(0); // Track current streak
  const [show3D, setShow3D] = useState(false); // 3D View State
  
  // Board State
  const [clues, setClues] = useState<Clues>({ top: [], bottom: [], left: [], right: [] });
  const [playerBoard, setPlayerBoard] = useState<Board>([]);
  const [solutionBoard, setSolutionBoard] = useState<Board>([]);
  const [fixedCells, setFixedCells] = useState<boolean[][]>([]);
  const [pencilMarks, setPencilMarks] = useState<Set<number>[][]>([]);
  const [isPencilMode, setIsPencilMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // New Features State
  const [history, setHistory] = useState<{ board: Board, marks: Set<number>[][] }[]>([]);
  const [highlightedNum, setHighlightedNum] = useState<number | null>(null);

  // Stats
  const [hintsUsed, setHintsUsed] = useState(0);
  const [lastActionTime, setLastActionTime] = useState(Date.now());
  const [leaderboard, setLeaderboard] = useState<ScoreEntry[]>([]);

  // Refs for timer
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load leaderboard on mount
  useEffect(() => {
    const saved = localStorage.getItem("skyscraper_scores");
    if (saved) {
      setLeaderboard(JSON.parse(saved));
    }
  }, []);

  // Initialize Level
  const startLevel = (diff: Difficulty, lvl: number, gameMode: GameMode = "classic", isNextLevel: boolean = false) => {
    const { clues, initialBoard, solutionBoard } = generateGame(diff, lvl, gameMode);
    
    setDifficulty(diff);
    setMode(gameMode);
    setLevel(lvl);
    setGridSize(initialBoard.length);
    setClues(clues);
    setPlayerBoard(initialBoard);
    setSolutionBoard(solutionBoard);
    
    // Calculate fixed cells (cells that are not 0 in initial board)
    const fixed = initialBoard.map(row => row.map(val => val !== 0));
    setFixedCells(fixed);

    // Initialize pencil marks
    const marks = Array.from({ length: initialBoard.length }, () => 
        Array.from({ length: initialBoard.length }, () => new Set<number>())
    );
    setPencilMarks(marks);
    setIsPencilMode(false);

    setTimer(0);
    setHintsUsed(0);
    setErrorMsg(null);
    setLastActionTime(Date.now());
    setGameState("playing");
    setHistory([]); // Reset history
    setHighlightedNum(null);

    if (!isNextLevel) {
        setStreak(0); // Reset streak if starting new game from menu
    }
  };

  // History Management
  const saveHistory = () => {
      setHistory(prev => {
          const newHistory = [...prev, {
              board: playerBoard.map(row => [...row]),
              marks: pencilMarks.map(row => row.map(set => new Set(set)))
          }];
          // Limit history size to 50
          if (newHistory.length > 50) return newHistory.slice(1);
          return newHistory;
      });
  };

  const undo = () => {
      if (history.length === 0) return;
      
      const lastState = history[history.length - 1];
      setPlayerBoard(lastState.board);
      setPencilMarks(lastState.marks);
      setHistory(prev => prev.slice(0, -1));
  };

  // Timer Logic
  useEffect(() => {
    if (gameState === "playing" && !showRules && !showLeaderboard) {
      timerRef.current = setInterval(() => {
        setTimer((t) => t + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, showRules, showLeaderboard]);

  // Handle Board Change
  const handleBoardChange = (newBoard: Board) => {
    saveHistory(); // Save state before change
    setPlayerBoard(newBoard);
    setLastActionTime(Date.now());

    // Smart Clear: Remove the placed number from marks in the same row and column
    const newPencilMarks = pencilMarks.map((row, r) => 
        row.map((marks, c) => {
            if (newBoard[r][c] !== 0) {
                return new Set<number>();
            }
            
            const newSet = new Set(marks);
            // Remove values present in row r
            for(let k=0; k<gridSize; k++) {
                if (newBoard[r][k] !== 0) newSet.delete(newBoard[r][k]);
            }
            // Remove values present in col c
            for(let k=0; k<gridSize; k++) {
                if (newBoard[k][c] !== 0) newSet.delete(newBoard[k][c]);
            }
            return newSet;
        })
    );
    setPencilMarks(newPencilMarks);
  };

  const handlePencilMarkChange = (r: number, c: number, num: number) => {
      saveHistory(); // Save state before change
      const newMarks = pencilMarks.map(row => row.map(set => new Set(set)));
      if (newMarks[r][c].has(num)) {
          newMarks[r][c].delete(num);
      } else {
          newMarks[r][c].add(num);
      }
      setPencilMarks(newMarks);
      setLastActionTime(Date.now());
  };

  const handleCellClear = (r: number, c: number) => {
      saveHistory(); // Save state before change
      if (playerBoard[r][c] !== 0) {
          const newBoard = playerBoard.map(row => [...row]);
          newBoard[r][c] = 0;
          // We call setPlayerBoard directly here to avoid double history save if we called handleBoardChange
          // But handleBoardChange does smart clear logic which we might want?
          // Actually clearing a cell might require re-adding pencil marks if we were super smart, but for now just clearing is fine.
          // Let's just manually update board and keep marks as is (or clear them as per previous logic).
          setPlayerBoard(newBoard);
          setLastActionTime(Date.now());
      } else {
          // Clear pencil marks
          const newMarks = pencilMarks.map(row => row.map(set => new Set(set)));
          newMarks[r][c].clear();
          setPencilMarks(newMarks);
          setLastActionTime(Date.now());
      }
  };

  // Hint Logic
  const useHint = () => {
    // Find an empty or incorrect cell
    const candidates: {r: number, c: number}[] = [];
    
    for(let r=0; r<gridSize; r++) {
        for(let c=0; c<gridSize; c++) {
            // If cell is not fixed and (empty OR wrong)
            if (!fixedCells[r][c] && playerBoard[r][c] !== solutionBoard[r][c]) {
                candidates.push({r, c});
            }
        }
    }

    if (candidates.length > 0) {
        // Pick random candidate
        const {r, c} = candidates[Math.floor(Math.random() * candidates.length)];
        
        // Update board
        const newBoard = playerBoard.map(row => [...row]);
        newBoard[r][c] = solutionBoard[r][c];
        setPlayerBoard(newBoard);
        
        // Mark as fixed so user can't change it (optional, but good for UX)
        const newFixed = fixedCells.map(row => [...row]);
        newFixed[r][c] = true;
        setFixedCells(newFixed);

        setHintsUsed(h => h + 1);
        setLastActionTime(Date.now());
    } else {
        setErrorMsg("看起来你已经填对了所有格子！试着提交看看？");
        setTimeout(() => setErrorMsg(null), 3000);
    }
  };

  // Check Solution
  const checkSolution = () => {
    const { isValid, errors } = validateBoard(playerBoard, clues, mode);
    if (isValid) {
      handleWin();
    } else {
      // Translate errors to Chinese
      const translatedError = errors[0]
        .replace("Grid is not full yet.", "格子还没填满哦。")
        .replace(/Row (\d+) has duplicate numbers./, "第 $1 行有重复数字。")
        .replace(/Column (\d+) has duplicate numbers./, "第 $1 列有重复数字。")
        .replace(/Top clue at column (\d+) is incorrect./, "第 $1 列上方提示不符。")
        .replace(/Bottom clue at column (\d+) is incorrect./, "第 $1 列下方提示不符。")
        .replace(/Left clue at row (\d+) is incorrect./, "第 $1 行左侧提示不符。")
        .replace(/Right clue at row (\d+) is incorrect./, "第 $1 行右侧提示不符。");
        
      setErrorMsg(translatedError);
      setTimeout(() => setErrorMsg(null), 3000);
    }
  };

  // Handle Win
  const handleWin = () => {
    setGameState("won");
    const currentStreak = streak + 1;
    setStreak(currentStreak);
    
    const score = calculateScore();
    
    // Save score
    const newEntry: ScoreEntry = {
        date: new Date().toISOString(),
        score,
        time: timer,
        difficulty,
        mode,
        level,
        streak: currentStreak
    };
    
    const newLeaderboard = [...leaderboard, newEntry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 10); // Keep top 10
        
    setLeaderboard(newLeaderboard);
    localStorage.setItem("skyscraper_scores", JSON.stringify(newLeaderboard));
  };

  // Format Time
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Calculate Score
  const calculateScore = () => {
    // Increased base score to prevent 0 scores
    const baseScore = gridSize * 200 * (difficulty === 'hard' ? 2 : difficulty === 'normal' ? 1.5 : 1);
    const timePenalty = timer * 1; // Reduced time penalty
    const hintPenalty = hintsUsed * HINT_PENALTY;
    return Math.floor(Math.max(0, baseScore - timePenalty - hintPenalty));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 relative">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 p-4 shadow-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setGameState("intro")}>
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Brain className="text-white w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight hidden sm:block">脑力数箱子</h1>
          </div>
          
          <div className="flex items-center gap-4">
            {gameState === "playing" && (
              <>
                <div className="flex items-center gap-2 text-slate-600 hidden sm:flex">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {mode === 'sum' ? '求和模式' : mode === 'fog' ? '迷雾模式' : mode === 'architect' ? '建筑师模式' : mode === 'inverse' ? '逆向模式' : '经典模式'}
                    </span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 hidden sm:flex">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {difficulty === 'easy' ? '简单' : difficulty === 'normal' ? '普通' : '困难'}
                    </span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">关卡</span>
                  <span className="font-mono font-bold text-lg">{level}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Timer className="w-4 h-4 text-slate-400" />
                  <span className="font-mono font-bold text-lg w-12">{formatTime(timer)}</span>
                </div>
              </>
            )}
            <div className="flex gap-1">
                <button 
                    onClick={() => setShowLeaderboard(true)}
                    className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                    title="排行榜"
                >
                    <BarChart2 className="w-6 h-6 text-slate-400 hover:text-indigo-600" />
                </button>
                <button 
                    onClick={() => setShowRules(true)}
                    className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                    title="规则说明"
                >
                    <HelpCircle className="w-6 h-6 text-slate-400 hover:text-indigo-600" />
                </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 flex flex-col items-center min-h-[calc(100vh-80px)] justify-center">
        
        <AnimatePresence mode="wait">
          {gameState === "intro" && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-center max-w-md w-full"
              key="intro"
            >
              <h2 className="text-4xl font-bold mb-2 text-slate-800">脑力数箱子挑战</h2>
              <p className="text-slate-500 mb-8">锻炼你的空间想象力与逻辑思维</p>
              
              <div className="flex justify-center gap-4 mb-6">
                  <button 
                    onClick={() => setMode("classic")}
                    className={`px-4 py-2 rounded-full font-bold transition-all ${mode === 'classic' ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    经典模式
                  </button>
                  <button 
                    onClick={() => setMode("sum")}
                    className={`px-4 py-2 rounded-full font-bold transition-all ${mode === 'sum' ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    求和模式
                  </button>
                  <button 
                    onClick={() => setMode("fog")}
                    className={`px-4 py-2 rounded-full font-bold transition-all ${mode === 'fog' ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    迷雾模式
                  </button>
                  <button 
                    onClick={() => setMode("architect")}
                    className={`px-4 py-2 rounded-full font-bold transition-all ${mode === 'architect' ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    建筑模式
                  </button>
                  <button 
                    onClick={() => setMode("inverse")}
                    className={`px-4 py-2 rounded-full font-bold transition-all ${mode === 'inverse' ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    逆向模式
                  </button>
              </div>

              <div className="grid gap-4 mb-8">
                  <button
                    onClick={() => startLevel("easy", 1, mode)}
                    className="bg-emerald-100 text-emerald-800 p-4 rounded-2xl font-bold text-lg hover:bg-emerald-200 transition-colors flex items-center justify-between group"
                  >
                    <div className="flex flex-col items-start">
                      <span>简单模式</span>
                      <span className="text-xs font-normal opacity-70">4x4网格 • 预填部分数字 • 适合新手</span>
                    </div>
                    <ArrowRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>

                  <button
                    onClick={() => startLevel("normal", 1, mode)}
                    className="bg-indigo-100 text-indigo-800 p-4 rounded-2xl font-bold text-lg hover:bg-indigo-200 transition-colors flex items-center justify-between group"
                  >
                    <div className="flex flex-col items-start">
                      <span>普通模式</span>
                      <span className="text-xs font-normal opacity-70">4x4 - 5x5网格 • 少量提示 • 挑战开始</span>
                    </div>
                    <ArrowRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>

                  <button
                    onClick={() => startLevel("hard", 1, mode)}
                    className="bg-rose-100 text-rose-800 p-4 rounded-2xl font-bold text-lg hover:bg-rose-200 transition-colors flex items-center justify-between group"
                  >
                    <div className="flex flex-col items-start">
                      <span>困难模式</span>
                      <span className="text-xs font-normal opacity-70">5x5 - 6x6网格 • 无提示 • 极限烧脑</span>
                    </div>
                    <ArrowRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
              </div>
            </motion.div>
          )}

          {gameState === "playing" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full flex flex-col items-center"
              key="playing"
            >
              <div className="bg-white p-4 sm:p-8 rounded-3xl shadow-xl border border-slate-100 mb-8 relative w-full max-w-full overflow-hidden">
                <GameGrid
                  size={gridSize}
                  clues={clues}
                  initialBoard={playerBoard}
                  currentBoard={playerBoard}
                  onBoardChange={handleBoardChange}
                  isGameActive={!showRules && !showLeaderboard}
                  fixedCells={fixedCells}
                  pencilMarks={pencilMarks}
                  onPencilMarkChange={handlePencilMarkChange}
                  isPencilMode={isPencilMode}
                  onCellClear={handleCellClear}
                  highlightedNum={highlightedNum}
                  onHighlightNum={setHighlightedNum}
                  gameMode={mode}
                />
              </div>

              <div className="flex gap-2 sm:gap-4 flex-wrap justify-center w-full px-2">
                <button
                  onClick={() => setShow3D(true)}
                  className="px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-semibold bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors flex items-center gap-1 sm:gap-2 text-sm sm:text-base shadow-sm"
                >
                  <Box className="w-4 h-4" />
                  3D视图
                </button>

                <button
                  onClick={() => setIsPencilMode(!isPencilMode)}
                  className={`px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-semibold transition-colors flex items-center gap-1 sm:gap-2 text-sm sm:text-base ${
                      isPencilMode 
                      ? "bg-slate-800 text-white shadow-md" 
                      : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Edit3 className="w-4 h-4" />
                  笔记
                </button>

                <button
                  onClick={undo}
                  disabled={history.length === 0}
                  className={`px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-semibold transition-colors flex items-center gap-1 sm:gap-2 text-sm sm:text-base ${
                      history.length === 0
                      ? "bg-slate-50 text-slate-300 cursor-not-allowed"
                      : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  撤销
                </button>

                <button
                  onClick={() => startLevel(difficulty, level, mode)} // Restart current level
                  className="px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-semibold text-slate-500 hover:bg-slate-100 transition-colors flex items-center gap-1 sm:gap-2 text-sm sm:text-base"
                >
                  <RotateCcw className="w-4 h-4" />
                  重置
                </button>
                
                <button
                  onClick={useHint}
                  className="px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-semibold text-amber-600 bg-amber-50 hover:bg-amber-100 transition-colors flex items-center gap-1 sm:gap-2 text-sm sm:text-base"
                >
                  <Lightbulb className="w-4 h-4" />
                  提示 (-{HINT_PENALTY})
                </button>

                <button
                  onClick={checkSolution}
                  className="bg-indigo-600 text-white px-6 py-2 sm:px-8 sm:py-3 rounded-xl font-bold shadow-md hover:bg-indigo-700 hover:shadow-lg transition-all active:scale-95 text-sm sm:text-base"
                >
                  提交
                </button>
              </div>

              {/* 3D View Modal */}
          <AnimatePresence>
            {show3D && (
              <CityView 
                board={playerBoard} 
                clues={clues} 
                onClose={() => setShow3D(false)} 
              />
            )}
          </AnimatePresence>

          {/* Error Toast */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="fixed bottom-8 bg-red-50 text-red-600 px-6 py-3 rounded-full shadow-lg border border-red-100 flex items-center gap-2 font-medium z-50"
                  >
                    <AlertCircle className="w-5 h-5" />
                    {errorMsg}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {gameState === "won" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center bg-white p-10 rounded-3xl shadow-2xl border border-slate-100 max-w-sm w-full"
              key="won"
            >
              <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trophy className="w-10 h-10 text-yellow-600" />
              </div>
              <h2 className="text-3xl font-bold text-slate-800 mb-2">挑战成功！</h2>
              <p className="text-slate-500 mb-6">你的空间想象力非常出色。</p>
              
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="bg-slate-50 p-4 rounded-2xl">
                  <div className="text-xs font-bold text-slate-400 uppercase mb-1">用时</div>
                  <div className="text-xl font-mono font-bold text-slate-700">{formatTime(timer)}</div>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl">
                  <div className="text-xs font-bold text-slate-400 uppercase mb-1">得分</div>
                  <div className="text-xl font-mono font-bold text-indigo-600">{calculateScore()}</div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                    onClick={() => startLevel(difficulty, level + 1, mode, true)}
                    className="w-full bg-indigo-600 text-white px-6 py-4 rounded-xl font-bold shadow-lg hover:bg-indigo-700 hover:shadow-xl transition-all flex items-center justify-center gap-2"
                >
                    下一关
                    <ArrowRight className="w-5 h-5" />
                </button>
                <button
                    onClick={() => setGameState("intro")}
                    className="w-full bg-slate-100 text-slate-600 px-6 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all"
                >
                    返回主菜单
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Rules Modal */}
      <AnimatePresence>
        {showRules && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <HelpCircle className="w-6 h-6 text-indigo-600" />
                  游戏规则
                </h3>
                <button 
                  onClick={() => setShowRules(false)}
                  className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-4 text-slate-600">
                <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                  <p className="font-bold text-indigo-900 mb-1">核心目标</p>
                  <p className="text-sm text-indigo-800">
                    根据边缘的数字提示，推断出每行每列的楼房高度排列。
                  </p>
                </div>
                
                <ul className="space-y-3 text-sm">
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center font-bold text-xs text-slate-500">1</span>
                    <span>网格内的数字代表楼房的高度（1 到 {gridSize}）。</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center font-bold text-xs text-slate-500">2</span>
                    <span>每一行、每一列的数字都不能重复。</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center font-bold text-xs text-slate-500">3</span>
                    <span>
                      {mode === 'classic' ? (
                        <>
                          边缘数字表示从该方向看过去，能看到几栋楼。
                          <br/>
                          <span className="text-slate-400 text-xs mt-1 block">
                            提示：高楼会挡住后面的矮楼。例如高度排列为 <span className="font-mono bg-slate-100 px-1 rounded">1-3-2-4</span>，从左边看能看到 1、3、4（共3栋），2被3挡住了。
                          </span>
                        </>
                      ) : mode === 'sum' ? (
                        <>
                          边缘数字表示从该方向看过去，能看到的楼房高度之和。
                          <br/>
                          <span className="text-slate-400 text-xs mt-1 block">
                            提示：高楼会挡住后面的矮楼。例如高度排列为 <span className="font-mono bg-slate-100 px-1 rounded">1-3-2-4</span>，从左边看能看到 1、3、4，高度和为 1+3+4=8。
                          </span>
                        </>
                      ) : mode === 'architect' ? (
                        <>
                          边缘数字表示从该方向看过去，能看到几栋楼（同经典模式）。
                          <br/>
                          <span className="text-slate-400 text-xs mt-1 block">
                            <strong className="text-indigo-600">建筑师挑战：</strong> 所有数字都变成了罗马数字！你需要进行“心理旋转”来适应这种抽象的表达。
                          </span>
                        </>
                      ) : mode === 'inverse' ? (
                        <>
                          边缘数字表示从该方向看过去，<strong className="text-rose-600">被挡住（看不见）</strong>的楼房数量。
                          <br/>
                          <span className="text-slate-400 text-xs mt-1 block">
                            <strong className="text-indigo-600">逆向挑战：</strong> 这是一个反直觉的模式！例如 <span className="font-mono bg-slate-100 px-1 rounded">1-2-3-4</span> 从左看，原本能看到4栋，所以被挡住的是 4-4=0 栋。
                          </span>
                        </>
                      ) : (
                        <>
                          边缘数字表示从该方向看过去，能看到几栋楼（同经典模式）。
                          <br/>
                          <span className="text-slate-400 text-xs mt-1 block">
                            <strong className="text-indigo-600">迷雾挑战：</strong> 线索会在游戏开始 5 秒后消失！请尽快记住它们。鼠标悬停在线索位置可以再次查看。
                          </span>
                        </>
                      )}
                    </span>
                  </li>
                </ul>

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={() => setShowRules(false)}
                    className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-bold text-sm hover:bg-indigo-700 transition-colors"
                  >
                    明白了，继续游戏
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Leaderboard Modal */}
      <AnimatePresence>
        {showLeaderboard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden max-h-[80vh] flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <BarChart2 className="w-6 h-6 text-indigo-600" />
                  排行榜
                </h3>
                <button 
                  onClick={() => setShowLeaderboard(false)}
                  className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-0 overflow-y-auto">
                {leaderboard.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        暂无记录，快去挑战吧！
                    </div>
                ) : (
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-100">
                            <tr>
                                <th className="px-4 py-3 whitespace-nowrap">模式</th>
                                <th className="px-4 py-3 whitespace-nowrap">类型</th>
                                <th className="px-4 py-3 whitespace-nowrap">关卡</th>
                                <th className="px-4 py-3 whitespace-nowrap">连胜</th>
                                <th className="px-4 py-3 whitespace-nowrap">得分</th>
                                <th className="px-4 py-3 whitespace-nowrap">时间</th>
                            </tr>
                        </thead>
                        <tbody>
                            {leaderboard.map((entry, i) => (
                                <tr key={i} className="border-b border-slate-50 hover:bg-slate-50/50">
                                    <td className="px-4 py-3">
                                        <span className={`
                                            text-xs px-2 py-1 rounded font-bold uppercase whitespace-nowrap
                                            ${entry.difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' : 
                                              entry.difficulty === 'normal' ? 'bg-indigo-100 text-indigo-700' : 
                                              'bg-rose-100 text-rose-700'}
                                        `}>
                                            {entry.difficulty === 'easy' ? '简单' : entry.difficulty === 'normal' ? '普通' : '困难'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="text-xs font-bold text-slate-500">
                                            {entry.mode === 'sum' ? '求和' : entry.mode === 'fog' ? '迷雾' : entry.mode === 'architect' ? '建筑师' : entry.mode === 'inverse' ? '逆向' : '经典'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 font-mono text-center">{entry.level}</td>
                                    <td className="px-4 py-3 font-mono text-center text-amber-600 font-bold">{entry.streak || 1}</td>
                                    <td className="px-4 py-3 font-bold text-indigo-600 text-right">{entry.score}</td>
                                    <td className="px-4 py-3 text-slate-500 text-right whitespace-nowrap">{formatTime(entry.time)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

