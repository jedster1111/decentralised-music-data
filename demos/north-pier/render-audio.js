import { mkdirSync, writeFileSync } from 'node:fs'

// Original eight-bar demo, 100 bpm. Both masters use the same performance.
const rate = 24000
const frames = rate * 20
const beat = 0.6
const { sin, exp, PI } = Math
const mix = new Float32Array(frames)
const bells = new Float32Array(frames)

function play(bus, startBeat, seconds, sound) {
  const start = Math.round(startBeat * beat * rate)
  const length = Math.min(frames - start, Math.round(seconds * rate))
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, i / 80, (length - i) / 600)
    bus[start + i] += fade * sound(i / rate)
  }
}

function keys(start, midi, strength, bus = mix) {
  const pitch = 2 * PI * 440 * 2 ** ((midi - 69) / 12)
  play(bus, start, 2.4, (t) => {
    const phase = pitch * t
    const attack = 1.6 * exp(-9 * t) * sin(phase * 2.01)
    return strength * exp(-2.6 * t) * (sin(phase + attack) + 0.24 * sin(phase * 2.002))
  })
}

// Repeatable brushed percussion. Separate the noise from the low drum tone.
let seed = 31
function noise() {
  seed = (seed * 16807) % 2147483647
  return (seed / 2147483647) * 2 - 1
}

function drums(start) {
  for (const offset of [0, 1.75, 2.5]) {
    play(mix, start + offset, 0.45, (t) => 0.55 * exp(-10 * t) * sin(310 * t - 10 * exp(-34 * t)))
  }
  for (const offset of [1, 3]) {
    play(mix, start + offset, 0.35, (t) => 0.24 * exp(-17 * t) * (noise() + 0.55 * sin(1180 * t)))
  }
  for (let i = 0; i < 8; i++) {
    const offbeat = i % 2 === 1
    const volume = offbeat ? 0.12 : 0.05
    play(mix, start + i / 2 + (offbeat ? 0.035 : 0), 0.16, (t) => volume * noise() * exp(-33 * t))
  }
}

// Bass root and electric piano voicing in MIDI notes, followed by the bell phrase.
const score = [
  [38, [54, 57, 61, 64], [78, 81, 76, 73]],
  [37, [52, 57, 61, 66], [73, 76, 71]],
  [35, [54, 57, 62, 66], [74, 78, 81, 85]],
  [31, [50, 54, 59, 69], [83, 81, 78]],
  [38, [54, 57, 61, 64], [78, 81, 76, 73]],
  [33, [52, 55, 61, 64], [73, 76, 79, 81]],
  [31, [50, 54, 59, 69], [83, 81, 78, 76]],
  [38, [54, 57, 61, 64], [74]],
]

for (const [bar, [root, chord, melody]] of score.entries()) {
  const start = bar * 4
  if (bar < 7) drums(start)
  keys(start, root, 0.42)
  if (bar < 7) keys(start + 2.5, root + 12, 0.23)
  chord.forEach((note, i) => keys(start + i * 0.035, note, 0.15))
  melody.forEach((note, i) => keys(start + [0, 0.75, 1.5, 2.75][i], note, 0.28, bells))
}

function wavHeader(bytes) {
  const header = Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(bytes + 36, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20) // Linear PCM
  header.writeUInt16LE(2, 22) // Stereo
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 4, 28)
  header.writeUInt16LE(4, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(bytes, 40)
  return header
}

function render(name, { brightness, lead, echo }) {
  const pcm = Buffer.alloc(frames * 4)
  for (const channel of [0, 1]) {
    const delay = Math.round(rate * beat * (channel ? 1.5 : 0.75))
    let filtered = 0
    for (let i = 0; i < frames; i++) {
      const signal = mix[i] + lead * bells[i] + echo * (bells[i - delay] ?? 0)
      filtered += brightness * (signal - filtered)
      const sample = Math.tanh(1.45 * filtered) * Math.min(1, (frames - i) / rate)
      pcm.writeInt16LE(Math.round(26000 * sample), i * 4 + channel * 2)
    }
  }
  writeFileSync(
    new URL('./audio/' + name + '.wav', import.meta.url),
    Buffer.concat([wavHeader(pcm.length), pcm]),
  )
}

mkdirSync(new URL('./audio/', import.meta.url), { recursive: true })
render('studio', { brightness: 0.19, lead: 0.55, echo: 0.12 })
render('remaster', { brightness: 0.86, lead: 1.25, echo: 0.64 })
