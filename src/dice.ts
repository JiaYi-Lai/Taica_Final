import type { Reply } from '../shared/rules'

type Point = [number, number, number]
const phi = (1 + Math.sqrt(5)) / 2
const vertices: Point[] = []
for (const a of [1, -1]) {
  for (const b of [phi, -phi]) {
    vertices.push([0, a, b], [a, b, 0], [b, 0, a])
  }
}

// 將第一個三角面轉向鏡頭，其頂點朝上。
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (p: Point) => p.map((x) => x / Math.hypot(...p)) as Point
const right = unit([phi - 1, -phi, 1])
const down = unit([1 + phi, phi - 2, 1 - 2 * phi])
const front = unit([1, 1, 1])
const points = vertices.map(
  (p) => [dot(p, right), dot(p, down), dot(p, front)] as Point,
)
const adjacent = (i: number, j: number) =>
  Math.abs(dot(vertices[i], vertices[j]) - phi) < 1e-6
const faces: Point[] = []
for (let a = 0; a < 12; a++)
  for (let b = a + 1; b < 12; b++)
    for (let c = b + 1; c < 12; c++) {
      if (!adjacent(a, b) || !adjacent(a, c) || !adjacent(b, c)) continue
      // 保持一致的頂點繞序，以便投影後剔除背面。
      const [x, y, z] = points[b],
        [u, v, w] = points[c]
      const orientation = dot(points[a], [
        y * w - z * v,
        z * u - x * w,
        x * v - y * u,
      ])
      faces.push(orientation > 0 ? [a, c, b] : [a, b, c])
    }

function project([x, y, z]: Point, remaining: number): Point {
  const pitch = remaining * 8.4,
    yaw = remaining * 11.7,
    spin = remaining * 3.7
  const v = y * Math.cos(pitch) - z * Math.sin(pitch)
  const w = y * Math.sin(pitch) + z * Math.cos(pitch)
  const u = x * Math.cos(yaw) + w * Math.sin(yaw)
  const depth = w * Math.cos(yaw) - x * Math.sin(yaw)
  const scale = 365 / (8 - depth)
  return [
    (u * Math.cos(spin) - v * Math.sin(spin)) * scale,
    (u * Math.sin(spin) + v * Math.cos(spin)) * scale,
    depth,
  ]
}

function createDie(svg: SVGSVGElement, die: number) {
  svg.replaceChildren()
  const parts = faces.map((_, i) => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    const polygon = document.createElementNS(group.namespaceURI, 'polygon')
    const label = document.createElementNS(group.namespaceURI, 'text')
    // 僅為各面配置數字，動畫不使用亂數或重新判定。
    label.textContent = String(1 + ((die - 1 + i * 7) % 20))
    group.append(polygon, label)
    svg.append(group)
    return { group, polygon, label }
  })
  return (remaining: number) => {
    const p = points.map((point) => project(point, remaining))
    faces.forEach(([a, b, c], i) => {
      const { group, polygon, label } = parts[i]
      const top = p[a]
      const left = p[b],
        right = p[c]
      const area =
        (right[0] - top[0]) * (left[1] - top[1]) -
        (right[1] - top[1]) * (left[0] - top[0])
      group.style.display = area > 0 ? '' : 'none'
      if (area <= 0) return
      const x = (top[0] + left[0] + right[0]) / 3
      const y = (top[1] + left[1] + right[1]) / 3
      polygon.setAttribute(
        'points',
        [top, left, right].map(([u, v]) => u + ',' + v).join(' '),
      )
      polygon.setAttribute(
        'fill',
        `hsl(194 52% ${23 + area / 1100 - x * 0.1 - y * 0.16}%)`,
      )
      const matrix = [
        (right[0] - left[0]) / 100,
        (right[1] - left[1]) / 100,
        (x - top[0]) / 57.735,
        (y - top[1]) / 57.735,
        x,
        y,
      ]
      label.setAttribute('transform', 'matrix(' + matrix.join(' ') + ')')
      label.setAttribute('opacity', i === 0 ? '1' : '0.68')
    })
  }
}

export function animateRoll(r: Reply['resolution'], signal: AbortSignal) {
  const modal = document.querySelector<HTMLDialogElement>('#roll')!
  if (!r.die || signal.aborted || typeof modal.showModal !== 'function') return
  const score = document.getElementById('roll-score')!
  const skip = document.getElementById('skip')!
  const draw = createDie(document.querySelector<SVGSVGElement>('#die')!, r.die)
  document.getElementById('roll-title')!.textContent =
    r.skill + '判定　·　門檻 ' + r.threshold
  score.textContent = '擲骰中　D20 + ' + r.bonus
  score.className = ''
  skip.textContent = '略過動畫'
  draw(1)
  modal.showModal()
  return new Promise<void>((resolve) => {
    let frame = 0
    const start = performance.now()
    const finish = () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      skip.onclick = null
      modal.oncancel = null
      modal.close()
      resolve()
    }
    const timer = window.setTimeout(finish, 1850)
    skip.onclick = finish
    modal.oncancel = (e) => {
      e.preventDefault()
      finish()
    }
    signal.addEventListener('abort', finish, { once: true })
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 1000))
      draw((1 - t) ** 2)
      if (t < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      score.textContent = `${r.die} + ${r.bonus} = ${r.die! + r.bonus!}　${r.success ? '成功' : '失敗'}`
      score.className = r.success ? 'pass' : 'miss'
      skip.textContent = '繼續'
    }
    frame = requestAnimationFrame(tick)
  })
}
