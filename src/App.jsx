import { useRef, useState, useEffect } from 'react'
import tankImg from './tank.png'
import avatar from './avatar.png'
import './App.css'

const SPEED = 2
const TURN_SPEED = 0.08
const ARRIVAL_THRESHOLD = 4
const PROJECTILE_SPEED = 0.025
const IMPACT_DURATION = 0.35
const ENEMY_SPEED = 0.8
const SPAWN_INTERVAL_MS = 2200
const HIT_RADIUS = 22
const ENEMY_MARGIN = 40
const MAX_ENEMIES = 2
const ENEMY_ARRIVAL = 45
const MAX_AVATAR_HEALTH = 5
const TANK_START_BELOW_CARD = 200

function getFireParticles(hits) {
  const count = 32 + (hits - 3) * 24
  const sizeBoost = hits >= 4 ? 1.5 : 1
  return Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * 360,
    delay: (i % 6) * 0.05,
    duration: 0.9 + (i % 4) * 0.12,
    size: (3 + (i % 4)) * sizeBoost,
    radius: 70 + (i % 4) * 6 + (hits - 3) * 4,
  }))
}

function getExplosionParticles() {
  return Array.from({ length: 56 }, (_, i) => ({
    id: i,
    angle: (i / 56) * 360 + Math.random() * 20,
    delay: Math.random() * 0.08,
    duration: 0.5 + Math.random() * 0.25,
    distance: 80 + Math.random() * 60,
    size: 4 + Math.random() * 6,
  }))
}

let nextId = 1

export default function App() {
  const fieldRef = useRef(null)
  const tankRef = useRef({ x: 0, y: 0, angle: 0 })
  const enemiesRef = useRef([])
  const lastSpawnRef = useRef(0)
  const sizeRef = useRef({ w: 0, h: 0 })
  const [tank, setTank] = useState({ x: 0, y: 0, angle: 0 })
  const [target, setTarget] = useState(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [projectile, setProjectile] = useState(null)
  const [impact, setImpact] = useState(null)
  const [enemies, setEnemies] = useState([])
  const [health, setHealth] = useState(MAX_AVATAR_HEALTH)
  const healthRef = useRef(MAX_AVATAR_HEALTH)
  healthRef.current = health
  const [shakeTrigger, setShakeTrigger] = useState(0)
  const [explosionParticles, setExplosionParticles] = useState(null)
  const [showGameOver, setShowGameOver] = useState(false)

  const exploded = health <= 0

  useEffect(() => {
    if (health <= 0 && !explosionParticles) {
      setExplosionParticles(getExplosionParticles())
    }
  }, [health, explosionParticles])

  useEffect(() => {
    if (!exploded) return
    const t = setTimeout(() => setShowGameOver(true), 1200)
    return () => clearTimeout(t)
  }, [exploded])

  tankRef.current = tank
  enemiesRef.current = enemies
  sizeRef.current = size

  // Start tank centered horizontally, vertically below the card
  useEffect(() => {
    if (size.w && size.h && tank.x === 0 && tank.y === 0) {
      setTank((t) => ({
        ...t,
        x: size.w / 2,
        y: size.h / 2 + TANK_START_BELOW_CARD,
      }))
    }
  }, [size.w, size.h])

  // Resize observer
  useEffect(() => {
    const el = fieldRef.current
    if (!el) return
    const update = () => setSize({ w: el.offsetWidth, h: el.offsetHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Spawn up to MAX_ENEMIES from edges; they walk toward center (avatar)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (healthRef.current <= 0) {
        raf = requestAnimationFrame(tick)
        return
      }
      const { w, h } = sizeRef.current
      if (w && h) {
        const cx = w / 2
        const cy = h / 2
        const now = Date.now()
        if (now - lastSpawnRef.current >= SPAWN_INTERVAL_MS) {
          lastSpawnRef.current = now
          setEnemies((prev) => {
            if (prev.length >= MAX_ENEMIES) return prev
            const edge = Math.floor(Math.random() * 4)
            const margin = ENEMY_MARGIN
            let x, y
            if (edge === 0) {
              x = Math.random() * w
              y = -margin
            } else if (edge === 1) {
              x = w + margin
              y = Math.random() * h
            } else if (edge === 2) {
              x = Math.random() * w
              y = h + margin
            } else {
              x = -margin
              y = Math.random() * h
            }
            return [...prev, { id: nextId++, x, y }]
          })
        }
        setEnemies((prev) => {
          const result = prev.map((e) => {
            const dx = cx - e.x
            const dy = cy - e.y
            const dist = Math.hypot(dx, dy)
            if (dist < ENEMY_ARRIVAL) return null
            const step = Math.min(ENEMY_SPEED, dist)
            return { ...e, x: e.x + (dx / dist) * step, y: e.y + (dy / dist) * step }
          })
          const arrived = result.filter((x) => x === null).length
          if (arrived > 0) {
            setHealth((h) => Math.max(0, h - arrived))
            setShakeTrigger((s) => s + 1)
          }
          return result.filter(Boolean)
        })
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Game loop: move and rotate tank towards target
  useEffect(() => {
    if (!target) return

    let raf = 0
    const tick = () => {
      setTank((t) => {
        const dx = target.x - t.x
        const dy = target.y - t.y
        const dist = Math.hypot(dx, dy)
        if (dist < ARRIVAL_THRESHOLD) {
          setTarget(null)
          return t
        }

        // Desired angle: sprite "up" = (0,-1), we want atan2(dx, -dy)
        const desired = Math.atan2(dx, -dy)
        let a = t.angle
        let da = desired - a
        while (da > Math.PI) da -= 2 * Math.PI
        while (da < -Math.PI) da += 2 * Math.PI
        const newAngle = a + da * TURN_SPEED

        const step = Math.min(SPEED, dist)
        const nx = t.x + (dx / dist) * step
        const ny = t.y + (dy / dist) * step

        return { x: nx, y: ny, angle: newAngle }
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])

  const handleFieldClick = (e) => {
    const el = fieldRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setTarget({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    })
  }

  const handleContextMenu = (e) => {
    e.preventDefault()
    const el = fieldRef.current
    if (!el || projectile) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const { x: tx, y: ty } = tankRef.current
    setProjectile({ startX: tx, startY: ty, endX: x, endY: y, progress: 0 })
  }

  // Projectile flight and enemy hit check
  useEffect(() => {
    if (!projectile) return
    let raf = 0
    const tick = () => {
      setProjectile((p) => {
        if (!p) return null
        const next = p.progress + PROJECTILE_SPEED
        const px = p.startX + (p.endX - p.startX) * next
        const py = p.startY + (p.endY - p.startY) * next
        const list = enemiesRef.current
        const hit = list.find((e) => Math.hypot(e.x - px, e.y - py) < HIT_RADIUS)
        if (hit) {
          setEnemies((prev) => prev.filter((e) => e.id !== hit.id))
          setHealth((h) => Math.min(MAX_AVATAR_HEALTH, h + 1))
          setImpact({ x: hit.x, y: hit.y, progress: 0 })
          return null
        }
        if (next >= 1) {
          setImpact({ x: p.endX, y: p.endY, progress: 0 })
          return null
        }
        return { ...p, progress: next }
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [!!projectile])

  // Impact animation (run loop only when impact starts)
  useEffect(() => {
    if (!impact) return
    let raf = 0
    const tick = () => {
      setImpact((i) => {
        if (!i) return null
        const next = i.progress + 1 / (IMPACT_DURATION * 60)
        if (next >= 1) return null
        return { ...i, progress: next }
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [!!impact])

  const deg = (tank.angle * 180) / Math.PI

  return (
    <div
      ref={fieldRef}
      className="battlefield"
      onClick={handleFieldClick}
      onContextMenu={handleContextMenu}
      role="application"
      aria-label="Click to move tank, right-click to fire"
    >
      <div className="top-bar">
        <span className="health-label">Health</span>
        <div
          className={`health-bar-wrap ${health <= 2 ? 'health-low' : ''} ${health === 0 ? 'health-critical' : ''}`}
          aria-label={`Health ${health} of ${MAX_AVATAR_HEALTH}`}
        >
          <div className="health-bar" style={{ width: `${(health / MAX_AVATAR_HEALTH) * 100}%` }} />
        </div>
      </div>
      {enemies.map((e) => {
        const cx = size.w / 2
        const cy = size.h / 2
        const dx = cx - e.x
        const dy = cy - e.y
        const angle = (Math.atan2(dx, -dy) * 180) / Math.PI
        return (
          <div
            key={e.id}
            className="enemy enemy-tank"
            style={{
              left: e.x,
              top: e.y,
              transform: `translate(-50%,-50%) rotate(${angle}deg)`,
            }}
            aria-hidden
          >
            <img src={tankImg} alt="" />
          </div>
        )
      })}
      <main className="card">
        <div key={shakeTrigger} className="avatar-wrap">
          {!exploded && (
            <img src={avatar} alt="Stefan Bruins" className={`avatar ${shakeTrigger > 0 ? 'avatar-shake' : ''}`} />
          )}
          {health >= 1 && health <= 2 && (
            <div className="avatar-fire" aria-hidden>
              {getFireParticles(MAX_AVATAR_HEALTH - health).map((p, i) => (
                <div
                  key={i}
                  className="fire-particle"
                  style={{
                    '--angle': `${p.angle}deg`,
                    '--delay': `${p.delay}s`,
                    '--duration': `${p.duration}s`,
                    '--size': `${p.size}px`,
                    '--radius': `${p.radius}px`,
                  }}
                />
              ))}
            </div>
          )}
          {exploded && explosionParticles && (
            <>
              <div className="avatar-explosion" aria-hidden>
                {explosionParticles.map((p) => (
                  <div
                    key={p.id}
                    className="explosion-particle"
                    style={{
                      '--angle': `${p.angle}deg`,
                      '--delay': `${p.delay}s`,
                      '--duration': `${p.duration}s`,
                      '--distance': `${p.distance}px`,
                      '--size': `${p.size}px`,
                    }}
                  />
                ))}
              </div>
              <div className="card-explosion" aria-hidden>
                {explosionParticles.slice(0, 24).map((p) => (
                  <div
                    key={`card-${p.id}`}
                    className="explosion-particle"
                    style={{
                      '--angle': `${p.angle + 30}deg`,
                      '--delay': `${p.delay + 0.05}s`,
                      '--duration': `${p.duration * 0.8}s`,
                      '--distance': `${(p.distance || 100) * 0.7}px`,
                      '--size': `${(p.size || 5) * 0.8}px`,
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        {!exploded && (
          <>
            <h1>Stefan Bruins</h1>
            <p className="role">Developer</p>
          </>
        )}
        {showGameOver && (
          <p className="game-over">Game over</p>
        )}
      </main>
      <div
        className="tank"
        style={{
          left: tank.x,
          top: tank.y,
          transform: `translate(-50%,-50%) rotate(${deg}deg)`,
        }}
      >
        <img src={tankImg} alt="Tank" />
      </div>
      {target && (
        <div
          className="target-marker"
          style={{ left: target.x, top: target.y }}
        />
      )}
      {projectile && (
        <div
          className="projectile"
          style={{
            left: projectile.startX + (projectile.endX - projectile.startX) * projectile.progress,
            top: projectile.startY + (projectile.endY - projectile.startY) * projectile.progress,
            transform: 'translate(-50%,-50%)',
          }}
        />
      )}
      {impact && (
        <div
          className="impact"
          style={{
            left: impact.x,
            top: impact.y,
            opacity: 1 - impact.progress,
            transform: `translate(-50%,-50%) scale(${0.5 + impact.progress * 2})`,
          }}
        />
      )}
    </div>
  )
}
