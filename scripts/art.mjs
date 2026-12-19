import { Buffer } from 'node:buffer'
// Original garden illustration. Regenerate with node scripts/art.mjs.
import sharp from 'sharp'
import { writeFile } from 'node:fs/promises'
const logo =
  '<g fill="#32644e"><path d="M49 88Q46 52 11 46Q11 76 45 78L49 88ZM49 66Q47 20 90 15Q90 57 55 62Q59 47 76 30Q53 45 49 66Z"/><path d="M45 82Q46 57 61 46Q49 62 51 86Z"/></g><circle cx="28" cy="26" r="9" fill="#d77b52"/>'
const svg = (body, w = 100, h = 100) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
  w +
  ' ' +
  h +
  '" width="' +
  w +
  '" height="' +
  h +
  '">' +
  body +
  '</svg>'
await writeFile('public/sprout.svg', svg(logo))
for (const size of [180, 192, 512]) {
  const icon = svg(
    '<rect width="100" height="100" fill="#f8f6ea"/><g transform="translate(8 8) scale(.84)">' +
      logo +
      '</g>',
  )
  await sharp(Buffer.from(icon), { density: 500 })
    .resize(size)
    .png()
    .toFile('public/icon-' + size + '.png')
}
let seed = 58
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
let art = ''
const path = (d, c, extra = '') => (art += '<path d="' + d + '" fill="' + c + '" ' + extra + '/>')
const oval = (x, y, a, b, c, o = 1) =>
  (art +=
    '<ellipse cx="' +
    x +
    '" cy="' +
    y +
    '" rx="' +
    a +
    '" ry="' +
    b +
    '" fill="' +
    c +
    '" opacity="' +
    o +
    '"/>')
const begin = (x, y, k = 1, opacity = 1) =>
  (art += '<g opacity="' + opacity + '" transform="translate(' + x + ' ' + y + ') scale(' + k + ')">')
const end = () => (art += '</g>')
function cluster(x, y, w, h, c, light) {
  for (let i = 0; i < 85; i++) {
    const u = rand() * 2 - 1,
      v = (rand() * 2 - 1) * Math.sqrt(1 - u * u)
    const r = (0.04 + 0.16 * rand()) * w
    oval(x + u * w, y + v * h, r, r * 0.53, i > 63 && v < -0.2 ? light : c, 0.58 + 0.4 * rand())
  }
}
function ridge(points, c, k = 2) {
  let d = 'M' + points[0].join(' ')
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [b, t] = points[i]
    for (let j = x; j < b; j += 2)
      d += 'L' + j + ' ' + (y + ((t - y) * (j - x)) / (b - x) + rand() * k + 1.2 * Math.sin(j * 0.34))
  }
  path(d + 'V330H0Z', c)
}
function pagoda(x, y, scale) {
  begin(x, y, scale)
  const dark = '#37554c',
    roof = '#476457'
  path('M-2 0V-92L0-130L2-90V0Z', dark)
  for (let i = 0; i < 7; i++) oval(0, -116 + i * 3, 2 + i * 0.32, 1, dark)
  for (let i = 0; i < 4; i++) {
    begin(0, -93 + i * 24, 0.82 + i * 0.1)
    path('M-21 0H21V26H-21Z', dark)
    for (let n = -18; n <= 18; n += 6) path('M' + n + ' 10h3v9h-3Z', '#c7b78c')
    path('M-44 0 Q-29 7 -4 -12H4Q27 7 44 0L38 6Q0 12 -38 6Z', roof)
    path('M-39 5Q0 10 39 5L24 11H-24Z', dark)
    path('M-24 20H24V22H-24Z', roof)
    end()
  }
  end()
}
function pine(x, y, k, body, deep, mid, light) {
  begin(x, y, k)
  path(
    'M0 0 Q12-52 -14-84 Q-33-115 -8-142 Q-4-148 -5-173 Q-1-148 -4-140 Q-19-116 -12-104 Q-1-79 9-70 Q20-47 19-11 L25 2Z',
    body,
  )
  path(
    'M1-66 Q-23-90 -51-84 Q-73-84 -95-112 Q-71-86 -44-92 Q-25-95 -2-81Z M-16-117 Q20-102 50-136 Q34-104 -15-109Z M-8-136 Q-18-149 -45-145 L-76-158 Q-48-142 -4-150Z M9-49 Q47-68 53-90 Q46-58 10-41Z',
    body,
  )
  for (const [a, b, w, h] of [
    [-5, -172, 42, 14],
    [-34, -161, 37, 11],
    [23, -154, 26, 9],
    [-77, -148, 25, 9],
    [53, -136, 32, 12],
    [23, -123, 30, 9],
    [-59, -117, 30, 10],
    [-99, -109, 30, 10],
    [-35, -98, 27, 10],
    [56, -92, 37, 13],
    [-102, -91, 46, 8],
    [18, -80, 27, 7],
    [75, -70, 35, 10],
    [-52, -62, 23, 7],
  ]) {
    cluster(a, b, w, h, deep, mid)
    cluster(a - 4, b - h * 0.57, w * 0.94, h * 0.9, mid, light)
  }
  end()
}
art +=
  '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#e4ecdf"/><stop offset=".55" stop-color="#f9f3df"/><stop offset="1" stop-color="#f5f1dc"/></linearGradient><linearGradient id="water" x2=".1" y2="1"><stop stop-color="#c2d6c5"/><stop offset="1" stop-color="#f5efd7"/></linearGradient><linearGradient id="mist"><stop stop-color="white" stop-opacity="0"/><stop offset=".32" stop-color="white"/></linearGradient><mask id="fade"><rect width="920" height="360" fill="url(#mist)"/></mask></defs><g mask="url(#fade)">'
path('M0 0H920V360H0Z', 'url(#sky)')
oval(498, 92, 42, 42, '#e49369', 0.92)
for (let i = 0; i < 35; i++)
  oval(rand() * 920, 70 + rand() * 84, 25 + rand() * 107, rand() * 2, '#fffbea', 0.58)
ridge(
  [
    [0, 157],
    [99, 139],
    [201, 168],
    [294, 129],
    [318, 132],
    [388, 102],
    [445, 128],
    [494, 148],
    [579, 116],
    [664, 70],
    [689, 84],
    [781, 36],
    [838, 67],
    [920, 40],
  ],
  '#d3dfcf',
)
ridge(
  [
    [0, 146],
    [124, 160],
    [256, 123],
    [322, 144],
    [382, 140],
    [482, 181],
    [568, 142],
    [633, 127],
    [723, 92],
    [800, 117],
    [920, 119],
  ],
  '#b5cdbc',
  3,
)
ridge(
  [
    [0, 200],
    [121, 172],
    [250, 196],
    [378, 151],
    [442, 172],
    [518, 196],
    [582, 173],
    [651, 190],
    [920, 63],
  ],
  '#91b1a0',
  5,
)
for (let i = 0; i < 70; i++) oval(rand() * 920, 152 + rand() * 55, 120, rand() * 3, '#fbf9e6', 0.25)
for (let i = 0; i < 155; i++) {
  const x = rand() * 920,
    y = 198 + 14 * Math.sin(x * 0.018) + rand() * 13
  cluster(x, y, 5 + rand() * 14, rand() * 17, '#759887', '#92a88c')
}
pagoda(624, 211, 1.12)
for (let i = 0; i < 110; i++) {
  const x = rand() * 920,
    y = 219 + 11 * Math.sin(x * 0.022) + rand() * 9
  cluster(x, y, 8 + rand() * 14, 7 + rand() * 15, '#527d68', '#799471')
}
for (let i = 0; i < 7; i++) {
  let x = 318 + rand() * 130,
    y = 54 + rand() * 44
  begin(x, y, 0.55 + rand() * 0.6)
  path('M-10-4 Q-4-4 0 0Q4-6 12-7Q4-4 0 3Z', '#526255')
  end()
}
path('M0 225H920V360H0Z', 'url(#water)')
for (let i = 0; i < 600; i++) {
  const x = rand() * 920,
    y = 225 + rand() * 135
  oval(
    x,
    y,
    rand() * 36,
    0.2 + rand() * 0.84,
    Math.abs(x - 500) < 30 ? '#fff8dc' : rand() > 0.5 ? '#fffbea' : '#709888',
    rand() * 0.55,
  )
}
path('M0 214Q245 195 373 245Q295 258 0 265Z', '#5d8166')
path('M495 240Q664 184 920 190V290Q784 247 495 240Z', '#54755a')
for (let i = 0; i < 55; i++) {
  const x = 550 + rand() * 375
  cluster(
    x,
    235 - (x - 545) * 0.09 - rand() * 20,
    10 + rand() * 18,
    7 + rand() * 10,
    '#567451',
    '#a5af67',
  )
}
pine(720, 233, 0.55, '#374d3b', '#3c6049', '#4c7354', '#809559')
pine(269, 244, 0.45, '#46513b', '#436c4d', '#507654', '#879f64')
// Footbridge and its reflection
for (const flip of [true, false]) {
  art +=
    '<g transform="translate(332 248) scale(1 ' +
    (flip ? -0.7 : 1) +
    ')" opacity="' +
    (flip ? 0.17 : 1) +
    '">'
  path('M0 0Q99-58 198 0L184 4Q99-42 14 4Z', '#754d37')
  path('M0-3Q99-61 198-3V1Q99-57 0 1Z', '#ad5737')
  for (let i = 0; i <= 12; i++) {
    const x = i * 16.5,
      y = ((-116 * i) / 12) * (1 - i / 12)
    path('M' + (x - 1.5) + ' ' + y + 'v-15h3v15Z', '#90462e')
    oval(x, y - 15, 2, 2, '#6f472d')
  }
  path('M-4-13Q99-74 202-13V-10Q99-71-4-10Z', '#b95c39')
  end()
}
for (let i = 0; i < 24; i++)
  oval(440 + rand() * 100 - 50, 251 + rand() * 27, rand() * 47, 0.9, '#e4e7d0', 0.75)
for (const [x, y] of [
  [314, 251],
  [551, 247],
  [680, 250],
  [729, 266],
  [812, 291],
  [200, 252],
]) {
  cluster(x, y - 9, 37, 12, '#49674c', '#8a9b5a')
  oval(x + 10, y, 48, 3, '#465c47')
}
pine(886, 317, 1.52, '#3a4537', '#254a3b', '#335d46', '#608053')
path('M515 360Q589 323 721 311Q802 275 920 245V360Z', '#304d39')
for (let i = 0; i < 45; i++) {
  const x = 570 + rand() * 350,
    y = 366 - (x - 570) * 0.27 - rand() * 32
  cluster(x, y, 17 + rand() * 20, 13 + rand() * 11, rand() > 0.5 ? '#456849' : '#648342', '#96a756')
}
for (let i = 0; i < 16; i++) {
  const x = 686 + rand() * 256,
    y = 307 + rand() * 70
  begin(x, y, 0.35 + rand())
  path('M-50 10L-41-13L-19-24L18-19L41-9L48 11Z', '#364738')
  path('M-50 10L-41-13L-19-24L18-19L-18-12Z', '#70816a')
  end()
}
for (let i = 0; i < 150; i++) {
  const x = 510 + rand() * 410,
    y = 341 + rand() * 31
  begin(x, y, 0.6 + rand())
  path('M0 0 Q-3-18 -19-32Q0-22 0 0Q5-16 18-18Q8-11 0 0', rand() > 0.6 ? '#567340' : '#2c5039')
  if (i % 6 === 0) oval(-14, -24, 3, 3, '#e3b87a')
  end()
}
end()
const pixels = await sharp(Buffer.from(svg(art, 920, 360)), { density: 144 })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
for (let i = 0; i < pixels.data.length; i += 4) {
  const noise = (rand() - 0.5) * 16
  for (let j = 0; j < 3; j++) pixels.data[i + j] = Math.min(255, Math.max(0, pixels.data[i + j] + noise))
}
await sharp(pixels.data, { raw: pixels.info }).webp({ quality: 90 }).toFile('public/garden.webp')
