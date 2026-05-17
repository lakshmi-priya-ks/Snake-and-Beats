/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Music, 
  Trophy, 
  Volume2, 
  VolumeX, 
  Gamepad2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useEffect, useRef, useState, useCallback, useMemo, type ReactNode } from 'react';

// --- Constants ---
const GRID_SIZE = 20;
const INITIAL_SPEED = 150;
const SPEED_INCREMENT = 2;
const MIN_SPEED = 60;

type Point = { x: number; y: number };
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const COLORS = {
  bg: '#0a0a0c',
  grid: '#1a1a24',
  snakeHead: '#00ffcc',
  snakeBody: '#00ccff',
  food: '#ff0077',
  glow: '#00ffcc',
};

// --- Main App Component ---
export default function App() {
  // Game State
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Point>({ x: 15, y: 15 });
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [nextDirection, setNextDirection] = useState<Direction>('RIGHT');
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);
  
  // Music State
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number | null>(null);
  const lastUpdateTimeRef = useRef<number>(0);

  // --- Audio Setup ---
  useEffect(() => {
    // Royalty-free Lo-Fi loop (Public Domain/Creative Commons)
    const audio = new Audio('https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3');
    audio.loop = true;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlayingMusic && !isMuted) {
        audioRef.current.play().catch(e => console.log('Audio play blocked:', e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlayingMusic, isMuted]);

  // --- Game Persistence ---
  useEffect(() => {
    const saved = localStorage.getItem('snakeHighscore');
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('snakeHighscore', score.toString());
    }
  }, [score, highScore]);

  // --- Game Logic ---
  const generateFood = useCallback((currentSnake: Point[]): Point => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // Check if food spawned on snake
      if (!currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y)) {
        break;
      }
    }
    return newFood;
  }, []);

  const moveSnake = useCallback(() => {
    if (isGameOver || isPaused) return;

    setSnake((prevSnake) => {
      const head = prevSnake[0];
      const newHead = { ...head };

      // Update direction safely
      setDirection(nextDirection);
      switch (nextDirection) {
        case 'UP': newHead.y -= 1; break;
        case 'DOWN': newHead.y += 1; break;
        case 'LEFT': newHead.x -= 1; break;
        case 'RIGHT': newHead.x += 1; break;
      }

      // Check Wall Collisions
      if (
        newHead.x < 0 || 
        newHead.x >= GRID_SIZE || 
        newHead.y < 0 || 
        newHead.y >= GRID_SIZE
      ) {
        setIsGameOver(true);
        return prevSnake;
      }

      // Check Self Collision
      if (prevSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
        setIsGameOver(true);
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      // Check Food Collision
      if (newHead.x === food.x && newHead.y === food.y) {
        setScore(s => s + 10);
        setFood(generateFood(newSnake));
        setSpeed(prev => Math.max(MIN_SPEED, prev - SPEED_INCREMENT));
        // Add rhythmic vibration effect
        if ('vibrate' in navigator) navigator.vibrate(50);
      } else {
        newSnake.pop();
      }

      return newSnake;
    });
  }, [food, isGameOver, isPaused, nextDirection, generateFood]);

  // Game Loop
  useEffect(() => {
    const loop = (time: number) => {
      if (time - lastUpdateTimeRef.current > speed) {
        moveSnake();
        lastUpdateTimeRef.current = time;
      }
      gameLoopRef.current = requestAnimationFrame(loop);
    };

    if (!isPaused && !isGameOver) {
      gameLoopRef.current = requestAnimationFrame(loop);
    }

    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [moveSnake, speed, isPaused, isGameOver]);

  // Drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellSize = canvas.width / GRID_SIZE;

    // Clear background
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Grid
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0);
      ctx.lineTo(i * cellSize, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cellSize);
      ctx.lineTo(canvas.width, i * cellSize);
      ctx.stroke();
    }

    // Draw Food
    ctx.shadowBlur = 15;
    ctx.shadowColor = COLORS.food;
    ctx.fillStyle = COLORS.food;
    ctx.beginPath();
    ctx.arc(
      food.x * cellSize + cellSize / 2,
      food.y * cellSize + cellSize / 2,
      cellSize / 2.5,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Draw Snake
    snake.forEach((segment, i) => {
      const isHead = i === 0;
      ctx.shadowBlur = isHead ? 20 : 10;
      ctx.shadowColor = isHead ? COLORS.snakeHead : COLORS.snakeBody;
      ctx.fillStyle = isHead ? COLORS.snakeHead : COLORS.snakeBody;
      
      const x = segment.x * cellSize + 2;
      const y = segment.y * cellSize + 2;
      const w = cellSize - 4;
      const h = cellSize - 4;
      
      // Rounded rectangles for segments
      const radius = isHead ? 6 : 4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();

      // Eye details for head
      if (isHead) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = COLORS.bg;
        const eyeSize = 2;
        // Directional eyes
        if (direction === 'RIGHT' || direction === 'LEFT') {
          ctx.fillRect(x + w * 0.7, y + h * 0.2, eyeSize, eyeSize);
          ctx.fillRect(x + w * 0.7, y + h * 0.7, eyeSize, eyeSize);
        } else {
          ctx.fillRect(x + w * 0.2, y + h * 0.7, eyeSize, eyeSize);
          ctx.fillRect(x + w * 0.7, y + h * 0.7, eyeSize, eyeSize);
        }
      }
    });

    // Reset shadow
    ctx.shadowBlur = 0;
  }, [snake, food, direction]);

  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isGameOver) return;
      
      switch (e.key) {
        case 'ArrowUp': if (direction !== 'DOWN') setNextDirection('UP'); break;
        case 'ArrowDown': if (direction !== 'UP') setNextDirection('DOWN'); break;
        case 'ArrowLeft': if (direction !== 'RIGHT') setNextDirection('LEFT'); break;
        case 'ArrowRight': if (direction !== 'LEFT') setNextDirection('RIGHT'); break;
        case ' ': // Space to pause
          setIsPaused(prev => !prev);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [direction, isGameOver]);

  const resetGame = () => {
    setSnake([{ x: 10, y: 10 }]);
    setFood({ x: 15, y: 15 });
    setDirection('RIGHT');
    setNextDirection('RIGHT');
    setIsGameOver(false);
    setIsPaused(false);
    setScore(0);
    setSpeed(INITIAL_SPEED);
  };

  const handleMobileControl = (dir: Direction) => {
    if (isGameOver || isPaused) return;
    switch (dir) {
      case 'UP': if (direction !== 'DOWN') setNextDirection('UP'); break;
      case 'DOWN': if (direction !== 'UP') setNextDirection('DOWN'); break;
      case 'LEFT': if (direction !== 'RIGHT') setNextDirection('LEFT'); break;
      case 'RIGHT': if (direction !== 'LEFT') setNextDirection('RIGHT'); break;
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-[#f0f0f0] font-sans flex flex-col items-center justify-center p-4 selection:bg-[#00ffcc] selection:text-black" id="main-container">
      
      {/* --- Header --- */}
      <motion.div 
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="text-center mb-8"
        id="app-header"
      >
        <h1 className="text-5xl md:text-7xl font-black tracking-tighter uppercase italic bg-clip-text text-transparent bg-gradient-to-r from-[#00ffcc] to-[#ff0077] drop-shadow-[0_0_15px_rgba(0,255,204,0.3)]">
          Snake & Beats
        </h1>
        <p className="text-[#8E9299] font-mono text-xs tracking-widest mt-2 uppercase">
          Retro rhythm engine // ver 2026.5
        </p>
      </motion.div>

      <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* --- Stats Sidebar --- */}
        <div className="lg:col-span-3 space-y-4 order-2 lg:order-1" id="stats-sidebar">
          <StatCard label="Live Score" value={score.toString()} icon={<Gamepad2 size={16} />} color="#00ffcc" />
          <StatCard label="High Record" value={highScore.toString()} icon={<Trophy size={16} />} color="#ff0077" />
          
          {/* Music Player Widget */}
          <div className="bg-[#151619] rounded-2xl p-5 border border-[#1a1a24] shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-3 opacity-20 group-hover:opacity-40 transition-opacity">
              <Music size={40} className="text-[#00ffcc]" />
            </div>
            <h3 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8E9299] mb-4 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00ffcc] animate-pulse"></span>
              Audio Terminal
            </h3>
            
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <p className="text-sm font-bold truncate">Lo-Fi Void Loop</p>
                <div className="flex gap-1 mt-1.5">
                  {[...Array(5)].map((_, i) => (
                    <div 
                      key={i} 
                      className="w-1 h-3 bg-[#00ffcc]/30 rounded-full overflow-hidden relative"
                    >
                      {isPlayingMusic && (
                        <motion.div 
                          animate={{ height: ['20%', '80%', '40%', '100%', '20%'] }}
                          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.1 }}
                          className="absolute bottom-0 w-full bg-[#00ffcc]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsMuted(prev => !prev)}
                  className="p-2.5 rounded-xl bg-[#1a1a24] hover:bg-[#25252d] transition-colors border border-[#2a2a35]"
                >
                  {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
                <button 
                  onClick={() => setIsPlayingMusic(prev => !prev)}
                  className={`p-2.5 rounded-xl transition-all border ${isPlayingMusic ? 'bg-[#00ffcc] text-black border-[#00ffcc]' : 'bg-[#1a1a24] text-white border-[#2a2a35] hover:bg-[#25252d]'}`}
                >
                  {isPlayingMusic ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* --- Game Container --- */}
        <div className="lg:col-span-6 flex flex-col items-center order-1 lg:order-2" id="game-main">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#00ffcc] to-[#ff0077] rounded-[24px] blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
            <div className="relative bg-[#0a0a0c] p-2 rounded-[24px] border border-[#1a1a24] shadow-2xl">
              <canvas 
                ref={canvasRef}
                width={400}
                height={400}
                className="rounded-2xl w-full max-w-[400px] aspect-square"
              />
              
              {/* Overlays */}
              <AnimatePresence>
                {(isGameOver) && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-6 text-center"
                  >
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.1 }}
                    >
                      <h2 className="text-4xl font-black italic tracking-tighter text-[#ff0077] mb-2 uppercase">System Failed</h2>
                      <p className="text-[#8E9299] mb-8 font-mono text-sm uppercase">Score: {score} // Speed: {Math.round(1000/speed)}hz</p>
                      <button 
                        onClick={resetGame}
                        className="group relative px-8 py-3 bg-[#00ffcc] text-black font-bold uppercase tracking-widest rounded-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                      >
                        <RotateCcw size={20} className="group-hover:rotate-180 transition-transform duration-500" />
                        Re-Initialize
                      </button>
                    </motion.div>
                  </motion.div>
                )}

                {isPaused && !isGameOver && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-20 bg-black/40 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center"
                  >
                    <button 
                      onClick={() => setIsPaused(false)}
                      className="group p-8 rounded-full bg-[#00ffcc]/10 border-2 border-[#00ffcc] text-[#00ffcc] hover:bg-[#00ffcc] hover:text-black transition-all"
                    >
                      <Play size={48} fill="currentColor" className="ml-2" />
                    </button>
                    <p className="mt-4 text-[#00ffcc] font-mono text-xs uppercase tracking-[0.4em] animate-pulse">Standby... Hit Space to Resume</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Mobile Controls */}
          <div className="mt-10 lg:hidden grid grid-cols-3 gap-3" id="mobile-controls">
            <div />
            <ControlButton icon={<ChevronUp />} onClick={() => handleMobileControl('UP')} active={direction === 'UP'} />
            <div />
            <ControlButton icon={<ChevronLeft />} onClick={() => handleMobileControl('LEFT')} active={direction === 'LEFT'} />
            <ControlButton icon={<RotateCcw size={16} />} onClick={resetGame} color="#ff0077" />
            <ControlButton icon={<ChevronRight />} onClick={() => handleMobileControl('RIGHT')} active={direction === 'RIGHT'} />
            <div />
            <ControlButton icon={<ChevronDown />} onClick={() => handleMobileControl('DOWN')} active={direction === 'DOWN'} />
            <div />
          </div>
        </div>

        {/* --- Info/Action Sidebar --- */}
        <div className="lg:col-span-3 space-y-6 order-3" id="info-sidebar">
          <div className="bg-[#151619]/50 border border-[#1a1a24] rounded-2xl p-6">
            <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8E9299] mb-4">Input Mapping</h4>
            <div className="space-y-3 font-mono text-xs">
              <div className="flex justify-between items-center text-[#8E9299]">
                <span>WASD / ARROWS</span>
                <span className="text-white bg-[#1a1a24] px-1.5 py-0.5 rounded border border-white/10 text-[9px]">MOVE</span>
              </div>
              <div className="flex justify-between items-center text-[#8E9299]">
                <span>SPACEBAR</span>
                <span className="text-white bg-[#1a1a24] px-1.5 py-0.5 rounded border border-white/10 text-[9px]">PAUSE</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#1a1a24] to-[#0a0a0c] border border-[#2a2a35] relative overflow-hidden">
            <div className="absolute -bottom-4 -right-4 text-[#1a1a24] opacity-40">
              <Gamepad2 size={120} />
            </div>
            <p className="relative text-[#8E9299] text-xs leading-relaxed italic z-10">
              "Consume segments to accelerate rhythm. Stay within the neon grid. Harmony is found in momentum."
            </p>
          </div>
        </div>

      </div>

      {/* Footer Branding */}
      <div className="mt-16 text-[#1a1a24] font-black text-6xl md:text-9xl uppercase tracking-tighter select-none pointer-events-none opacity-40">
        Cyber-Pulse
      </div>
    </div>
  );
}

// --- Helper Components ---

function StatCard({ label, value, icon, color }: { label: string; value: string; icon: ReactNode; color: string }) {
  return (
    <div className="bg-[#151619] rounded-2xl p-5 border border-[#1a1a24] group hover:border-opacity-50 transition-all shadow-xl" style={{ borderLeft: `4px solid ${color}` }}>
      <div className="flex items-center gap-2 text-[#8E9299] mb-1">
        <div style={{ color }}>{icon}</div>
        <span className="text-[10px] font-mono uppercase tracking-[0.2em]">{label}</span>
      </div>
      <div className="text-3xl font-black italic tracking-tighter" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

function ControlButton({ icon, onClick, active, color = '#00ffcc' }: { icon: ReactNode; onClick: () => void; active?: boolean; color?: string }) {
  return (
    <button 
      onPointerDown={(e) => { e.preventDefault(); onClick(); }}
      className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${
        active 
          ? `bg-opacity-100 text-black` 
          : `bg-[#151619] border border-[#1a1a24] text-[#f0f0f0] active:scale-95`
      }`}
      style={{ 
        backgroundColor: active ? color : undefined,
        borderColor: active ? color : undefined,
        boxShadow: active ? `0 0 15px ${color}` : undefined
      }}
    >
      {icon}
    </button>
  );
}

