import SnakeGame from "@/components/snake-game"

export default function Home() {
  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-background relative overflow-hidden">
      {/* Background Ambient Effects */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-neon-purple/10 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-neon-blue/10 rounded-full blur-[100px] animate-pulse delay-1000" />
        <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] bg-neon-green/5 rounded-full blur-[80px] animate-pulse delay-500" />
      </div>

      <div className="z-10 w-full">
        <SnakeGame />
      </div>

      <footer className="absolute bottom-4 text-center w-full z-10">
        <p className="text-xs text-muted-foreground/50 font-mono">PRESS SPACE TO PAUSE • ARROWS TO MOVE</p>
        <br /><br />
        <p className="text-xs text-muted-foreground/50 font-mono">Made by Ranggaaarya</p>
      </footer>
    </main>
  )
}
