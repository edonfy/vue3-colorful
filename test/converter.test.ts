import { describe, it, expect } from 'vitest'

import {
  DEFAULT_HSVA,
  createDefaultHsva,
  formatColor,
  formatColorValue,
  isEqualColorValue,
  normalizeColorForComparison,
  parseColor,
  parseColorValue,
} from '../src/utils/converter'
import type { HslaColor, RgbaColor } from '../src/types'

describe('ColorConverter', () => {
  describe('parseColor', () => {
    it('should parse hex colors', () => {
      expect(parseColor('#ffffff')).toEqual({ h: 0, s: 0, v: 100, a: 1 })
      expect(parseColor('ffffff')).toEqual({ h: 0, s: 0, v: 100, a: 1 })
    })

    it('should parse rgb colors', () => {
      expect(parseColor('rgb(255, 255, 255)')).toEqual({ h: 0, s: 0, v: 100, a: 1 })
      expect(parseColor('rgba(255, 255, 255, 0.5)')).toEqual({ h: 0, s: 0, v: 100, a: 0.5 })
    })

    it('should parse hsl colors', () => {
      expect(parseColor('hsl(0, 0%, 100%)')).toEqual({ h: 0, s: 0, v: 100, a: 1 })
    })

    it('should parse cmyk colors', () => {
      expect(parseColor('cmyk(0%, 0%, 0%, 0%)')).toEqual({ h: 0, s: 0, v: 100, a: 1 })
    })

    it('should handle empty input and throw for invalid format', () => {
      expect(parseColor('')).toEqual(DEFAULT_HSVA)
      expect(() => parseColor('invalid')).toThrow()
    })

    it('rejects colors with trailing invalid characters', () => {
      expect(() => parseColor('rgb(255, 0, 0)junk')).toThrow()
      expect(() => parseColor('hsl(0, 100%, 50%)junk')).toThrow()
      expect(() => parseColor('hsv(0, 100%, 100%)junk')).toThrow()
      expect(() => parseColor('hwb(0 0% 0%)junk')).toThrow()
      expect(() => parseColor('cmyk(0%, 100%, 100%, 0%)junk')).toThrow()
    })
  })

  describe('formatColor', () => {
    const hsva = { h: 0, s: 0, v: 100, a: 1 }

    it('should format to hex', () => {
      expect(formatColor(hsva, 'hex', false)).toBe('#ffffff')
    })

    it('omits alpha from hex strings when showAlpha is false', () => {
      expect(formatColor({ h: 0, s: 100, v: 100, a: 0.5 }, 'hex', false)).toBe('#ff0000')
      expect(formatColor({ h: 240, s: 100, v: 100, a: 0.25 }, 'hex', false)).toBe('#0000ff')
    })

    it('preserves nearby hex colors through parse and format round-trips', () => {
      expect(formatColor(parseColor('#6366f1'), 'hex', false)).toBe('#6366f1')
      expect(formatColor(parseColor('#6366f2'), 'hex', false)).toBe('#6366f2')
      expect(formatColor(parseColor('#3b82f6'), 'hex', false)).toBe('#3b82f6')
    })

    it('should format to rgb/rgba', () => {
      expect(formatColor(hsva, 'rgb', false)).toBe('rgb(255, 255, 255)')
      expect(formatColor(hsva, 'rgb', true)).toBe('rgba(255, 255, 255, 1)')
    })

    it('should format to hsl/hsla', () => {
      expect(formatColor(hsva, 'hsl', false)).toBe('hsl(0, 0%, 100%)')
      expect(formatColor(hsva, 'hsl', true)).toBe('hsla(0, 0%, 100%, 1)')
    })

    it('should format to hwb', () => {
      expect(formatColor({ h: 0, s: 100, v: 100, a: 1 }, 'hwb', false)).toBe('hwb(0 0% 0%)')
    })

    it('formats typed object values when valueType is object', () => {
      const objectHsva = { h: 180, s: 50, v: 50, a: 0.5 }

      expect(formatColorValue(objectHsva, 'rgb', false, 'object')).toEqual({
        r: 64,
        g: 128,
        b: 128,
      })
      expect(formatColorValue(objectHsva, 'rgb', true, 'object')).toEqual({
        r: 64,
        g: 128,
        b: 128,
        a: 0.5,
      })
      expect(formatColorValue(objectHsva, 'hsl', false, 'object')).toEqual({ h: 180, s: 33, l: 38 })
      expect(formatColorValue(objectHsva, 'hsv', true, 'object')).toEqual({
        h: 180,
        s: 50,
        v: 50,
        a: 0.5,
      })
    })
  })

  describe('Memoization', () => {
    it('should cache results in convert.ts', () => {
      // We can't easily check the private cache, but we can verify consistent results
      const hsva = { h: 180, s: 50, v: 50, a: 0.8 }
      const first = formatColor(hsva, 'rgb', true)
      const second = formatColor(hsva, 'rgb', true)
      expect(first).toBe(second)
    })
  })

  describe('formatColorValue object identity', () => {
    const hsva = { h: 180, s: 50, v: 50, a: 0.8 }

    it('returns fresh RGBA object identities', () => {
      const first = formatColorValue(hsva, 'rgb', true, 'object')
      const second = formatColorValue(hsva, 'rgb', true, 'object')

      expect(first).toEqual(second)
      expect(first).not.toBe(second)
    })

    it('isolates RGBA result mutations from the conversion cache', () => {
      const first = formatColorValue(hsva, 'rgb', true, 'object') as RgbaColor
      const original = first.r

      first.r = 0

      const second = formatColorValue(hsva, 'rgb', true, 'object') as RgbaColor
      expect(second.r).toBe(original)
    })

    it('returns fresh HSLA object identities', () => {
      const first = formatColorValue(hsva, 'hsl', true, 'object')
      const second = formatColorValue(hsva, 'hsl', true, 'object')

      expect(first).toEqual(second)
      expect(first).not.toBe(second)
    })

    it('isolates HSLA result mutations from the conversion cache', () => {
      const first = formatColorValue(hsva, 'hsl', true, 'object') as HslaColor
      const original = first.s

      first.s = 0

      const second = formatColorValue(hsva, 'hsl', true, 'object') as HslaColor
      expect(second.s).toBe(original)
    })
  })

  describe('default color helpers', () => {
    it('creates a fresh default HSVA object', () => {
      const first = createDefaultHsva()
      const second = createDefaultHsva()

      expect(first).toEqual(DEFAULT_HSVA)
      expect(second).toEqual(DEFAULT_HSVA)
      expect(first).not.toBe(second)
    })

    it('normalizes colors for preset comparison without treating blank as red', () => {
      expect(normalizeColorForComparison('RGB(255, 255, 255)')).toBe('#ffffff')
      expect(normalizeColorForComparison('')).toBe('')
    })

    it('parses object color values', () => {
      expect(parseColorValue({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, v: 100, a: 1 })
      expect(parseColorValue({ h: 120, s: 100, l: 50 })).toEqual({ h: 120, s: 100, v: 100, a: 1 })
      expect(parseColorValue({ h: 240, s: 100, v: 100, a: 0.5 })).toEqual({
        h: 240,
        s: 100,
        v: 100,
        a: 0.5,
      })
      expect(parseColorValue({ h: 0, w: 0, b: 0 })).toEqual({ h: 0, s: 100, v: 100, a: 1 })
    })

    it('clamps out-of-range object color values', () => {
      expect(parseColorValue({ r: 300, g: 0, b: -5 })).toEqual(
        parseColorValue({ r: 255, g: 0, b: 0 })
      )
      expect(parseColorValue({ h: 400, s: 50, l: 50 }).h).toBe(40)
    })

    it('treats semantically equivalent colors as equal across formats', () => {
      expect(isEqualColorValue('#fff', '#ffffff')).toBe(true)
      expect(isEqualColorValue(' rgba(255, 0, 0, 1) ', { r: 255, g: 0, b: 0, a: 1 })).toBe(true)
      expect(isEqualColorValue({ r: 255, g: 0, b: 0 }, { b: 0, g: 0, r: 255 })).toBe(true)
    })

    it('treats alpha differences as distinct', () => {
      expect(isEqualColorValue({ r: 255, g: 0, b: 0, a: 1 }, { r: 255, g: 0, b: 0, a: 0.5 })).toBe(
        false
      )
    })

    it('falls back to normalized string comparison for invalid values', () => {
      expect(isEqualColorValue(' Invalid ', 'invalid')).toBe(true)
      expect(isEqualColorValue('invalid', 'different-invalid')).toBe(false)
    })

    it('does not treat blank values as equivalent to the default color', () => {
      expect(isEqualColorValue('', '#ff0000')).toBe(false)
      expect(isEqualColorValue('', { r: 255, g: 0, b: 0 })).toBe(false)
    })
  })
})
