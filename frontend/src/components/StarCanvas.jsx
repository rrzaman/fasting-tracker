import { useEffect, useRef } from 'react'

export default function StarCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let animationId

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      if (reducedMotion) draw()  // resizing clears the canvas and nothing else redraws it
    }

    // MOUSE TRACKING
    const mouse = { x: -1000, y: -1000 }
    let mouseSparkles = []

    const handleMouseMove = (e) => {
      // Support for both mouse AND mobile touch screens
      const point = e.touches?.[0] ?? e
      mouse.x = point.clientX
      mouse.y = point.clientY

      // Spawn only 1 particle per movement (down from 4), with an 80% chance
      if (Math.random() < 0.8) {
        mouseSparkles.push({
          x: mouse.x + (Math.random() - 0.5) * 10, // Tighter spread
          y: mouse.y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1,
          vy: Math.random() * 1 + 0.5,
          r: Math.random() * 1.5 + 0.5, // Much smaller radius
          life: 1,
          decay: Math.random() * 0.03 + 0.015 // Fades away faster
        })
      }
    }

    if (!reducedMotion) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('touchmove', handleMouseMove) // Added touch support
    }

    // One star drawn once and stamped each frame: building 150 gradients per
    // frame kept the main thread busy on an idle page.
    const SPRITE_R = 24
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = SPRITE_R * 2
    const sctx = sprite.getContext('2d')
    sctx.translate(SPRITE_R, SPRITE_R)
    const grad = sctx.createRadialGradient(0, 0, 0, 0, 0, SPRITE_R)
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
    grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.6)')
    grad.addColorStop(1, 'transparent')
    sctx.fillStyle = grad
    sctx.moveTo(0, -SPRITE_R)
    sctx.quadraticCurveTo(0, 0, SPRITE_R * 0.45, 0)
    sctx.quadraticCurveTo(0, 0, 0, SPRITE_R)
    sctx.quadraticCurveTo(0, 0, -SPRITE_R * 0.45, 0)
    sctx.quadraticCurveTo(0, 0, 0, -SPRITE_R)
    sctx.fill()
    sctx.beginPath()
    sctx.arc(0, 0, SPRITE_R * 0.25, 0, Math.PI * 2)
    sctx.fillStyle = 'white'
    sctx.fill()

    const drawCrossStar = (x, y, r, opacity) => {
      ctx.globalAlpha = Math.min(1, opacity)
      ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2)
      ctx.globalAlpha = 1
    }

    const isLowPower = navigator.hardwareConcurrency <= 4
    const STAR_COUNT = isLowPower ? 80 : 150

    const bgStars = Array.from({ length: STAR_COUNT }, () => {
      const startX = Math.random() * window.innerWidth
      const startY = Math.random() * window.innerHeight
      return {
        x: startX, y: startY,
        ox: startX, oy: startY,
        vx: 0, vy: 0,
        r: Math.random() * 3 + 3, // UPGRADED: Now between 3px and 6px wide
        baseOpacity: Math.random() * 0.4 + 0.4, // UPGRADED: Minimum brightness raised so they don't fade to black
        twinkleSpeed: Math.random() * 0.015 + 0.005,
        twinkleOffset: Math.random() * Math.PI * 2,
      }
    })

    class ShootingStar {
      constructor() { this.reset() }

      reset() {
        this.x = Math.random() * window.innerWidth * 0.7
        this.y = Math.random() * window.innerHeight * 0.4
        this.size = Math.random() * 0.8 + 0.4
        this.maxOpacity = Math.random() * 0.6 + 0.4
        this.speed = (Math.random() * 4 + 3) * (this.size * 0.8)
        this.angle = (Math.PI / 5) + (Math.random() - 0.5) * 0.2
        this.opacity = 0
        this.fadeIn = true
        this.trail = []
        this.active = false
        this.sparkles = []
        this.delay = Math.random() * 20000 + 8000
        setTimeout(() => { this.active = true }, this.delay)
      }

      update() {
        if (!this.active) return
        if (this.fadeIn && this.opacity < this.maxOpacity) {
          this.opacity += 0.05
        } else {
          this.fadeIn = false
        }

        this.trail.push({ x: this.x, y: this.y, opacity: this.opacity })
        if (this.trail.length > 25 * this.size) this.trail.shift()

        this.x += Math.cos(this.angle) * this.speed
        this.y += Math.sin(this.angle) * this.speed

        if (Math.random() < 0.4 * this.size) {
          this.sparkles.push({
            x: this.x + (Math.random() - 0.5) * 10 * this.size,
            y: this.y + (Math.random() - 0.5) * 10 * this.size,
            r: (Math.random() * 1.5 + 0.5) * this.size,
            life: 1,
            decay: Math.random() * 0.04 + 0.02,
          })
        }

        this.sparkles = this.sparkles
          .map(s => ({ ...s, life: s.life - s.decay }))
          .filter(s => s.life > 0)

        if (this.x > window.innerWidth + 100 || this.y > window.innerHeight + 100) {
          this.reset()
        }
      }

      draw(ctx) {
        if (!this.active || this.trail.length < 2) return

        ctx.beginPath()
        ctx.moveTo(this.trail[0].x, this.trail[0].y)
        for (let i = 1; i < this.trail.length; i++) {
          ctx.lineTo(this.trail[i].x, this.trail[i].y)
        }

        const grad = ctx.createLinearGradient(this.trail[0].x, this.trail[0].y, this.x, this.y)
        grad.addColorStop(0, 'transparent')
        grad.addColorStop(1, `rgba(255, 255, 220, ${this.opacity * 0.8})`)
        ctx.strokeStyle = grad
        ctx.lineWidth = 2 * this.size
        ctx.stroke()

        const headRadius = 8 * this.size
        const headGrad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, headRadius)
        headGrad.addColorStop(0, `rgba(255, 255, 255, ${this.opacity})`)
        headGrad.addColorStop(0.3, `rgba(240, 192, 64, ${this.opacity * 0.5})`)
        headGrad.addColorStop(1, 'transparent')

        ctx.beginPath()
        ctx.arc(this.x, this.y, headRadius, 0, Math.PI * 2)
        ctx.fillStyle = headGrad
        ctx.fill()

        this.sparkles.forEach(s => {
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(240, 192, 64, ${s.life * this.opacity})`
          ctx.fill()
        })
      }
    }

    const shootingStars = Array.from({ length: 2 }, (_, i) => {
      const star = new ShootingStar()
      star.delay = i * 8000 + Math.random() * 10000
      setTimeout(() => { star.active = true }, star.delay)
      return star
    })

    const CONSTELLATION_DIST = 130
    const CONSTELLATION_SQ = CONSTELLATION_DIST * CONSTELLATION_DIST

    let t = 0

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      t += 1

      // PHASE 1: physics — update positions and cache opacity
      bgStars.forEach(s => {
        const dx = mouse.x - s.x
        const dy = mouse.y - s.y
        const dist = Math.sqrt(dx * dx + dy * dy)

        if (dist > 0 && dist < 120) {  // 0 would divide by zero and lose the star for good
          const force = (120 - dist) / 120
          s.vx -= (dx / dist) * force * 0.6
          s.vy -= (dy / dist) * force * 0.6
        }

        s.vx += (s.ox - s.x) * 0.02
        s.vy += (s.oy - s.y) * 0.02
        s.vx *= 0.9
        s.vy *= 0.9
        s.x += s.vx
        s.y += s.vy

        const twinkle = Math.cos(t * s.twinkleSpeed + s.twinkleOffset) * Math.sin(t * s.twinkleSpeed * 0.5)
        s._opacity = Math.max(0, s.baseOpacity + twinkle * 0.4)
      })

      // PHASE 2: constellation lines (drawn under stars)
      ctx.save()
      ctx.lineWidth = 0.4
      ctx.strokeStyle = 'rgba(82,212,148,0.05)'
      ctx.beginPath()
      for (let i = 0; i < bgStars.length; i++) {
        const a = bgStars[i]
        for (let j = i + 1; j < bgStars.length; j++) {
          const b = bgStars[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          if (dx * dx + dy * dy < CONSTELLATION_SQ) {
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
          }
        }
      }
      ctx.stroke()
      ctx.restore()

      // PHASE 3: draw stars on top of lines
      bgStars.forEach(s => {
        drawCrossStar(s.x, s.y, s.r, s._opacity)
      })

      // MOUSE STARDUST
      mouseSparkles.forEach(s => {
        s.x += s.vx
        s.y += s.vy
        s.life -= s.decay

        if (s.life > 0) {
          // Inner core - slightly transparent now
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(255, 220, 100, ${s.life * 0.7})`
          ctx.fill()

          // Outer magical glow ring - smaller and much softer
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r * 1.8, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(240, 192, 64, ${s.life * 0.15})`
          ctx.fill()
        }
      })
      mouseSparkles = mouseSparkles.filter(s => s.life > 0)

      shootingStars.forEach(s => {
        s.update()
        s.draw(ctx)
      })

      if (!reducedMotion) animationId = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    if (!reducedMotion) draw()

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('touchmove', handleMouseMove)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: -1,
      }}
    />
  )
}