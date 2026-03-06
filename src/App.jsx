import { useRef, useState, useEffect } from 'react'
import tankImg from './tank.png'
import avatar from './avatar.png'
import EnemySpider from './EnemySpider.jsx'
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
  const [kills, setKills] = useState(0)

  tankRef.current = tank
  enemiesRef.current = enemies
  sizeRef.current = size

  // Center tank on first size known
  useEffect(() => {
    if (size.w && size.h && tank.x === 0 && tank.y === 0) {
      setTank((t) => ({ ...t, x: size.w / 2, y: size.h / 2 }))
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
        setEnemies((prev) =>
          prev
            .map((e) => {
              const dx = cx - e.x
              const dy = cy - e.y
              const dist = Math.hypot(dx, dy)
              if (dist < ENEMY_ARRIVAL) return null
              const step = Math.min(ENEMY_SPEED, dist)
              return { ...e, x: e.x + (dx / dist) * step, y: e.y + (dy / dist) * step }
            })
            .filter(Boolean)
        )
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
          setKills((k) => k + 1)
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
      <div className="kills" aria-live="polite">
        Kills: {kills}
      </div>
      {enemies.map((e) => {
        const cx = size.w / 2
        const cy = size.h / 2
        const angle = (Math.atan2(cy - e.y, cx - e.x) * 180) / Math.PI
        return (
          <div
            key={e.id}
            className="enemy enemy-spider-wrap"
            style={{ left: e.x, top: e.y }}
            aria-hidden
          >
            <EnemySpider angle={angle} />
          </div>
        )
      })}
      <main className="card">
        <img src={avatar} alt="Stefan Bruins" className="avatar" />
        <h1>Stefan Bruins</h1>
        <p className="role">Developer</p>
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
