import { garages } from '../../world/quarter.ts'
import type { Mesh } from './geometry.ts'
import { paint, random } from './materials.ts'

// Hand-drawn strokes in road view, from left to right.
const tags = [
  {
    // КИНО
    ink: '#19191d',
    width: 15,
    angle: -0.035,
    strokes:
      'M49 85L45 191 M106 81L51 137L106 193 M128 87L126 189L188 83L187 191 M214 84L212 192 M265 85L266 189 M212 138L267 132 M326 92C274 86 270 192 320 189C374 189 377 93 326 92Z',
    accent:
      'M324 64L326 43 M351 71L362 53 M371 95L386 84 M375 135L392 132 M369 172L385 182 M346 200L357 220 M315 212L312 234 M292 202L278 218',
  },
  {
    // Цой жив
    ink: '#962821',
    width: 10,
    angle: -0.09,
    strokes:
      'M80 48L68 120L137 117L146 44 M128 117L149 116L145 145 M193 73C164 63 152 125 181 120C204 118 218 67 189 72 M232 69Q210 166 277 66L267 120 M242 39Q254 61 277 38 M96 157L121 183L81 208 M134 149L119 213 M174 149L126 184L159 212 M196 154Q172 259 245 151L234 207 M265 208L277 151C342 142 300 180 272 180C338 170 309 219 265 208',
    accent: 'M74 236Q160 219 343 231L270 240',
  },
  {
    // Metallica
    ink: '#1e1a20',
    outline: '#e4dac3',
    width: 11,
    angle: -0.04,
    strokes:
      'M28 222L56 52L80 140L110 77L91 184 M112 152L144 137L136 120L114 136L108 169L119 182L141 166 M173 93L153 182L173 174 M151 122L185 117 M208 132L199 120L184 140L179 171L188 180L211 126L204 178 M244 86L220 180 M270 82L242 179 M277 126L264 179 M282 101L285 93 M319 128L307 119L288 147L286 175L297 180L315 165 M352 131L342 121L326 143L322 173L330 180L352 129L346 174L375 219',
    accent: 'M30 216L39 183L21 192L49 99 M348 175L378 191L366 190L381 223',
  },
  {
    // prodigy
    ink: '#20211e',
    outline: '#bbc451',
    width: 16,
    angle: -0.12,
    strokes:
      'M64 94L37 204 M59 117C112 52 114 155 56 152 M122 96L109 157Q131 85 155 101 M182 100C158 89 136 166 167 158C198 153 204 91 179 98 M254 61L232 161 M242 110C221 66 181 177 220 157L235 141 M274 106L259 162 M281 78L283 73 M327 114C306 79 265 173 303 158L326 129 M331 105Q311 248 258 199 M356 111Q330 206 386 112Q363 206 327 216',
    accent: 'M52 189L233 178L170 193L209 197',
  },
  {
    // Маша шлюха
    ink: '#213660',
    width: 9,
    angle: 0.045,
    strokes:
      'M63 130L79 48L101 113L147 43L131 128 M194 90C171 53 131 149 173 122L195 88L189 124 M223 81L215 128L272 124L282 75 M250 79L241 126 M333 89C315 54 273 146 313 119L335 83L331 124 M50 159L41 207L100 204L109 158 M79 157L70 205 M119 207L151 156L165 207 M195 154L187 208 M191 182L217 179 M241 156C216 142 201 212 231 205C256 199 263 149 236 155 M272 151L306 208 M310 154L263 207 M362 164C343 126 296 229 342 199L362 161L358 203',
  },
]

export function garageGraffiti(mesh: Mesh, concrete: HTMLCanvasElement) {
  const rand = random(1992)
  const wall = paint(400 * tags.length, 280, (c) => {
    for (const [i, tag] of tags.entries()) {
      c.save()
      c.translate(i * 400, 0)
      c.beginPath()
      c.rect(0, 0, 400, 280)
      c.clip()
      c.drawImage(concrete, 0, 0, 400, 280)
      c.save()
      c.translate(200, 140)
      c.rotate(tag.angle)
      c.translate(-200, -140)
      const strokes = new Path2D(tag.strokes)
      c.lineJoin = c.lineCap = 'round'
      c.shadowBlur = 6
      c.shadowColor = tag.ink
      if (tag.outline) {
        c.lineWidth = tag.width + 12
        c.strokeStyle = tag.outline
        c.stroke(strokes)
      }
      c.strokeStyle = c.fillStyle = tag.ink
      c.lineWidth = tag.width
      c.stroke(strokes)
      c.shadowBlur = 0
      const transform = c.getTransform()
      for (let j = 0; j < 80; j++) {
        const x = 400 * rand(),
          y = 280 * rand(),
          point = transform.transformPoint({ x, y })
        if (c.isPointInStroke(strokes, point.x, point.y))
          c.fillRect(x, y, 1 + rand() * 2, 9 + rand() * 35)
      }
      c.lineWidth = tag.width * 0.48
      if (tag.accent) c.stroke(new Path2D(tag.accent))
      c.restore()
      c.globalAlpha = 0.22
      c.drawImage(concrete, 0, 0, 400, 280)
      c.globalAlpha = 1
      const shade = c.createLinearGradient(0, 0, 0, 280)
      shade.addColorStop(0, '#372e2480')
      shade.addColorStop(0.2, '#73533b15')
      shade.addColorStop(0.76, '#73533b15')
      shade.addColorStop(1, '#28251991')
      c.fillStyle = shade
      c.fillRect(0, 0, 400, 280)
      c.restore()
    }
  })
  for (const [i, { x, z, w, d }] of garages.entries()) {
    const back = z - d / 2 - 0.008
    const right = x - w / 2,
      left = x + w / 2
    mesh.quad(
      [left, 0, back],
      [right, 0, back],
      [right, 2.85, back],
      [left, 2.85, back],
      wall,
      1 - i / tags.length,
      1,
      1 - (i + 1) / tags.length,
    )
  }
}
