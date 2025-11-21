"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Trophy, RefreshCcw, Play, Pause, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"

// Game constants
const GRID_SIZE = 20
const CELL_SIZE = 20 // Base cell size for calculations, canvas will scale
const INITIAL_SPEED = 100 // Faster initial speed for smoother feel
const MIN_SPEED = 40
const SPEED_DECREMENT = 2

type Point = { x: number; y: number }
type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT"
type GameState = "IDLE" | "PLAYING" | "PAUSED" | "GAME_OVER"

export default function SnakeGame() {
  // UI State (kept in React state for rendering UI overlays)
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(0)
  const [gameState, setGameState] = useState<GameState>("IDLE")
  const [level, setLevel] = useState(1)

  // Game Engine State (kept in refs for performance/mutability)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const requestRef = useRef<number>()
  const lastUpdateRef = useRef<number>(0)
  const scoreRef = useRef(0) // Ref for score to access in loop

  // Game State Refs
  const snakeRef = useRef<Point[]>([{ x: 10, y: 10 }])
  const prevSnakeRef = useRef<Point[]>([{ x: 10, y: 10 }])
  const foodRef = useRef<Point>({ x: 15, y: 10 })
  const directionRef = useRef<Direction>("RIGHT")
  const nextDirectionRef = useRef<Direction>("RIGHT")
  const speedRef = useRef(INITIAL_SPEED)
  const directionQueueRef = useRef<Direction[]>([]) // Queue for smooth inputs

  // Mobile Controls
  const handleDirectionClick = (dir: Direction) => {
    if (gameState !== "PLAYING") return
    changeDirection(dir)
  }

  const changeDirection = useCallback((newDir: Direction) => {
    const lastDir = directionQueueRef.current[directionQueueRef.current.length - 1] || directionRef.current

    // Prevent reversing direction
    if (newDir === "UP" && lastDir === "DOWN") return
    if (newDir === "DOWN" && lastDir === "UP") return
    if (newDir === "LEFT" && lastDir === "RIGHT") return
    if (newDir === "RIGHT" && lastDir === "LEFT") return

    // Limit queue size
    if (directionQueueRef.current.length >= 3) return

    // Optimization: Don't add if it's the same as the last queued item
    const lastQueued = directionQueueRef.current[directionQueueRef.current.length - 1]
    if (lastQueued !== newDir) {
      directionQueueRef.current.push(newDir)
    }
  }, [])

  // Initialize high score
  useEffect(() => {
    const savedHighScore = localStorage.getItem("snakeHighScore")
    if (savedHighScore) {
      setHighScore(Number.parseInt(savedHighScore))
    }
  }, [])

  // Generate random food
  const generateFood = useCallback((currentSnake: Point[]): Point => {
    let newFood: Point
    let isOnSnake
    do {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      }
      isOnSnake = currentSnake.some((segment) => segment.x === newFood.x && segment.y === newFood.y)
    } while (isOnSnake)
    return newFood
  }, [])

  // Reset game state
  const resetGame = () => {
    const startSnake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ]
    snakeRef.current = [...startSnake]
    prevSnakeRef.current = [...startSnake]
    foodRef.current = generateFood(snakeRef.current)
    directionRef.current = "RIGHT"
    nextDirectionRef.current = "RIGHT"
    directionQueueRef.current = []
    scoreRef.current = 0
    speedRef.current = INITIAL_SPEED

    setScore(0)
    setLevel(1)
    setGameState("PLAYING")
    lastUpdateRef.current = 0
  }

  // Game Over Logic
  const gameOver = () => {
    setGameState("GAME_OVER")
    if (scoreRef.current > highScore) {
      setHighScore(scoreRef.current)
      localStorage.setItem("snakeHighScore", scoreRef.current.toString())
    }
  }

  const lerp = (start: number, end: number, t: number) => {
    return start + (end - start) * t
  }

  // Main Game Loop
  const gameLoop = useCallback(
    (time: number) => {
      if (gameState !== "PLAYING") return

      // Calculate time delta
      if (!lastUpdateRef.current) lastUpdateRef.current = time
      const deltaTime = time - lastUpdateRef.current

      // Update game logic based on speed
      if (deltaTime >= speedRef.current) {
        prevSnakeRef.current = [...snakeRef.current]

        // Process input queue
        if (directionQueueRef.current.length > 0) {
          const next = directionQueueRef.current.shift()
          if (next) {
            // Prevent 180 degree turns
            const current = directionRef.current
            if (
              (next === "UP" && current !== "DOWN") ||
              (next === "DOWN" && current !== "UP") ||
              (next === "LEFT" && current !== "RIGHT") ||
              (next === "RIGHT" && current !== "LEFT")
            ) {
              directionRef.current = next
            }
          }
        }

        // Move Snake
        const head = { ...snakeRef.current[0] }
        switch (directionRef.current) {
          case "UP":
            head.y -= 1
            break
          case "DOWN":
            head.y += 1
            break
          case "LEFT":
            head.x -= 1
            break
          case "RIGHT":
            head.x += 1
            break
        }

        // Collision Detection
        // 1. Walls
        if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
          gameOver()
          return
        }
        // 2. Self
        if (snakeRef.current.some((s) => s.x === head.x && s.y === head.y)) {
          gameOver()
          return
        }

        // Update Snake Array
        const newSnake = [head, ...snakeRef.current]

        // Food Detection
        if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
          // Ate food
          scoreRef.current += 10
          setScore(scoreRef.current)

          // Level up logic
          if (scoreRef.current % 50 === 0) {
            setLevel((l) => l + 1)
            speedRef.current = Math.max(MIN_SPEED, speedRef.current - SPEED_DECREMENT)
          }

          foodRef.current = generateFood(newSnake)
          // Don't pop tail -> grow
        } else {
          newSnake.pop() // Remove tail -> move
        }

        snakeRef.current = newSnake
        lastUpdateRef.current = time
      }

      // Clamp to 1 to prevent overshooting if frame is late
      const progress = Math.min((time - lastUpdateRef.current) / speedRef.current, 1)

      renderFrame(progress)

      requestRef.current = requestAnimationFrame(gameLoop)
    },
    [gameState, generateFood, highScore],
  )

  // Render function using Canvas
  const renderFrame = (interpolation = 1) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Calculate scaling
    const scale = canvas.width / GRID_SIZE

    // Draw Grid (Optional, subtle)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)"
    ctx.lineWidth = 1
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath()
      ctx.moveTo(i * scale, 0)
      ctx.lineTo(i * scale, canvas.height)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i * scale)
      ctx.lineTo(canvas.width, i * scale)
      ctx.stroke()
    }

    // Draw Food (Neon Pink)
    const food = foodRef.current
    ctx.fillStyle = "#ff00ff"
    ctx.shadowColor = "#ff00ff"
    ctx.shadowBlur = 15
    ctx.beginPath()
    ctx.arc(food.x * scale + scale / 2, food.y * scale + scale / 2, scale / 2.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0 // Reset shadow for other elements if needed

    // Draw Snake
    snakeRef.current.forEach((segment, index) => {
      const isHead = index === 0

      if (isHead) {
        ctx.fillStyle = "#00ff9d" // Neon Green
        ctx.shadowColor = "#00ff9d"
        ctx.shadowBlur = 20
      } else {
        // Gradient fade for body
        ctx.fillStyle = `rgba(0, 255, 157, ${0.8 - (index / snakeRef.current.length) * 0.5})`
        ctx.shadowBlur = 0
      }

      // Draw rounded rect for segments
      const x = segment.x * scale
      const y = segment.y * scale
      const size = scale - 2 // Small gap between segments
      const radius = isHead ? 4 : 2

      ctx.beginPath()
      ctx.roundRect(x + 1, y + 1, size, size, radius)
      ctx.fill()
    })
  }

  // Handle Key Press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== "PLAYING") {
        if (e.key === "Enter" && (gameState === "IDLE" || gameState === "GAME_OVER")) {
          resetGame()
        }
        return
      }

      const keyMap: Record<string, Direction> = {
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
        w: "UP",
        s: "DOWN",
        a: "LEFT",
        d: "RIGHT",
      }

      const newDir = keyMap[e.key]
      if (newDir) {
        e.preventDefault()
        changeDirection(newDir) // use the shared function
      } else if (e.key === " ") {
        setGameState("PAUSED")
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [gameState])

  // Start/Stop Loop
  useEffect(() => {
    if (gameState === "PLAYING") {
      requestRef.current = requestAnimationFrame(gameLoop)
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current)
      // Render one last frame to show paused state/game over state static
      renderFrame(1)
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current)
    }
  }, [gameState, gameLoop])

  // Initial Render
  useEffect(() => {
    renderFrame(1)
  }, [])

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-4xl mx-auto p-4 gap-8">
      {/* Header / Stats */}
      <div className="flex w-full justify-between items-end max-w-md px-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground font-mono uppercase tracking-widest">Score</span>
          <span className="text-4xl font-bold font-mono text-neon-green glow-text">
            {score.toString().padStart(3, "0")}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <span className="text-xs text-muted-foreground font-mono uppercase tracking-widest">Level</span>
          <span className="text-xl font-bold font-mono text-neon-blue">{level}</span>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="text-xs text-muted-foreground font-mono uppercase tracking-widest flex items-center gap-1">
            High Score <Trophy className="w-3 h-3 text-yellow-500" />
          </span>
          <span className="text-2xl font-bold font-mono text-white">{highScore.toString().padStart(3, "0")}</span>
        </div>
      </div>

      {/* Game Board Container */}
      <div className="relative group">
        {/* Neon Border Effect */}
        <div className="absolute -inset-1 bg-gradient-to-r from-neon-green via-neon-blue to-neon-purple rounded-xl opacity-75 blur transition duration-1000 group-hover:opacity-100 group-hover:duration-200 animate-pulse"></div>

        <div className="relative bg-black rounded-lg p-1 border border-white/10 shadow-2xl">
          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            className="bg-black rounded-sm w-[min(80vw,400px)] h-[min(80vw,400px)] block"
          />

          {/* Overlays */}
          {gameState === "IDLE" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm rounded-lg z-20">
              <h1 className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-neon-green to-neon-blue mb-6 tracking-tighter">
                SNAKE
              </h1>
              <Button
                size="lg"
                onClick={resetGame}
                className="bg-white text-black hover:bg-neon-green hover:text-black font-bold text-lg px-8 py-6 rounded-full transition-all duration-300 hover:scale-105 hover:shadow-[0_0_20px_rgba(0,255,157,0.5)]"
              >
                <Play className="mr-2 w-5 h-5" /> START GAME
              </Button>
              <p className="mt-4 text-muted-foreground text-sm font-mono">Use Arrow Keys to Move</p>
            </div>
          )}

          {gameState === "GAME_OVER" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md rounded-lg z-20">
              <h2 className="text-4xl font-bold text-red-500 mb-2 tracking-widest">GAME OVER</h2>
              <p className="text-xl text-white mb-6 font-mono">Score: {score}</p>
              <Button
                size="lg"
                onClick={resetGame}
                className="bg-white text-black hover:bg-neon-blue hover:text-black font-bold text-lg px-8 py-6 rounded-full transition-all duration-300 hover:scale-105 hover:shadow-[0_0_20px_rgba(0,243,255,0.5)]"
              >
                <RefreshCcw className="mr-2 w-5 h-5" /> TRY AGAIN
              </Button>
            </div>
          )}

          {gameState === "PAUSED" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-sm rounded-lg z-20">
              <h2 className="text-3xl font-bold text-white mb-6 tracking-widest">PAUSED</h2>
              <Button
                size="lg"
                onClick={() => setGameState("PLAYING")}
                className="bg-neon-purple text-white hover:bg-neon-purple/80 font-bold text-lg px-8 py-6 rounded-full"
              >
                <Play className="mr-2 w-5 h-5" /> RESUME
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Controls / Footer */}
      <div className="flex flex-col items-center gap-4 w-full max-w-md">
        {/* Mobile Controls */}
        <div className="grid grid-cols-3 gap-2 md:hidden">
          <div />
          <Button
            variant="outline"
            size="icon"
            className="w-16 h-16 border-cyan-500/50 text-cyan-400 hover:bg-cyan-950/30 hover:text-cyan-300 active:bg-cyan-900/50 bg-transparent"
            onPointerDown={(e) => {
              e.preventDefault()
              handleDirectionClick("UP")
            }}
          >
            <ChevronUp className="w-8 h-8" />
          </Button>
          <div />
          <Button
            variant="outline"
            size="icon"
            className="w-16 h-16 border-cyan-500/50 text-cyan-400 hover:bg-cyan-950/30 hover:text-cyan-300 active:bg-cyan-900/50 bg-transparent"
            onPointerDown={(e) => {
              e.preventDefault()
              handleDirectionClick("LEFT")
            }}
          >
            <ChevronLeft className="w-8 h-8" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="w-16 h-16 border-cyan-500/50 text-cyan-400 hover:bg-cyan-950/30 hover:text-cyan-300 active:bg-cyan-900/50 bg-transparent"
            onPointerDown={(e) => {
              e.preventDefault()
              handleDirectionClick("DOWN")
            }}
          >
            <ChevronDown className="w-8 h-8" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="w-16 h-16 border-cyan-500/50 text-cyan-400 hover:bg-cyan-950/30 hover:text-cyan-300 active:bg-cyan-900/50 bg-transparent"
            onPointerDown={(e) => {
              e.preventDefault()
              handleDirectionClick("RIGHT")
            }}
          >
            <ChevronRight className="w-8 h-8" />
          </Button>
        </div>

        <div className="flex justify-between w-full items-center px-4 py-3 bg-white/5 rounded-xl border border-white/10 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-neon-green shadow-[0_0_5px_#00ff9d]"></div>
            <span className="text-xs text-muted-foreground font-mono">SNAKE</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-neon-pink shadow-[0_0_5px_#ff00ff] animate-pulse"></div>
            <span className="text-xs text-muted-foreground font-mono">FOOD</span>
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 hover:bg-white/10 hover:text-white"
              onClick={() =>
                setGameState((prev) => (prev === "PLAYING" ? "PAUSED" : prev === "PAUSED" ? "PLAYING" : prev))
              }
              disabled={gameState === "IDLE" || gameState === "GAME_OVER"}
            >
              {gameState === "PAUSED" ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
