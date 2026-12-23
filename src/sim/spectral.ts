/** Complex numbers as separate real and imaginary lists. */
export interface Complex {
  re: number[]
  im: number[]
}

/**
 * Radix-2 FFT: X_k = sum x_n e^(-2 pi i k n / N), N a power of 2. The even and odd samples are
 * transformed separately, then joined: X_k = E_k + w^k O_k and X_(k+N/2) = E_k - w^k O_k.
 */
export function fft({ re, im }: Complex): Complex {
  const n = re.length
  if (n === 1) return { re: [...re], im: [...im] }
  if (n % 2) throw new Error('FFT length must be a power of 2')
  const half = (start: number) => {
    const part: Complex = { re: new Array(n / 2), im: new Array(n / 2) }
    for (let i = 0; i < n / 2; i++) {
      part.re[i] = re[2 * i + start]
      part.im[i] = im[2 * i + start]
    }
    return fft(part)
  }
  const [even, odd] = [half(0), half(1)]
  const out: Complex = { re: new Array(n), im: new Array(n) }
  for (let k = 0; k < n / 2; k++) {
    const c = Math.cos((2 * Math.PI * k) / n)
    const s = -Math.sin((2 * Math.PI * k) / n)
    const re1 = c * odd.re[k] - s * odd.im[k]
    const im1 = c * odd.im[k] + s * odd.re[k]
    out.re[k] = even.re[k] + re1
    out.im[k] = even.im[k] + im1
    out.re[k + n / 2] = even.re[k] - re1
    out.im[k + n / 2] = even.im[k] - im1
  }
  return out
}

/**
 * Welch averaging: cut both signals into half-overlapping segments, fade each with a Hann window,
 * and average the spectra. Returns, for each frequency from 0 to half the sample rate:
 *   gain      |Sxy| / Sxx, how much the output amplifies the input
 *   coherence |Sxy|^2 / (Sxx Syy), 1 where the output is explained by the input
 *   inPower, outPower  Sxx and Syy, in arbitrary units
 */
export function transferFunction(input: number[], output: number[], sampleRateHz: number, segment: number) {
  const bins = segment / 2 + 1
  const [sxx, syy, re, im] = Array.from({ length: 4 }, () => new Array<number>(bins).fill(0))
  const spectrum = (x: number[], start: number) => {
    const part = x.slice(start, start + segment)
    const mean = part.reduce((s, v) => s + v, 0) / segment
    return fft({
      re: part.map((v, i) => (v - mean) * 0.5 * (1 - Math.cos((2 * Math.PI * i) / segment))),
      im: part.map(() => 0),
    })
  }
  for (let start = 0; start + segment <= Math.min(input.length, output.length); start += segment / 2) {
    const X = spectrum(input, start)
    const Y = spectrum(output, start)
    for (let k = 0; k < bins; k++) {
      sxx[k] += X.re[k] ** 2 + X.im[k] ** 2
      syy[k] += Y.re[k] ** 2 + Y.im[k] ** 2
      re[k] += X.re[k] * Y.re[k] + X.im[k] * Y.im[k]
      im[k] += X.re[k] * Y.im[k] - X.im[k] * Y.re[k]
    }
  }
  return {
    frequency: sxx.map((_, k) => (k * sampleRateHz) / segment),
    gain: sxx.map((s, k) => Math.hypot(re[k], im[k]) / s),
    coherence: sxx.map((s, k) => (re[k] ** 2 + im[k] ** 2) / (s * syy[k])),
    inPower: sxx,
    outPower: syy,
  }
}
