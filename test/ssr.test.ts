import { describe, expect, it, vi } from 'vitest'
import { h, type Component } from 'vue'

const renderWithoutDomGlobals = async (
  component: Component,
  props: Record<string, unknown>
): Promise<string> => {
  const { renderToString } = await import('@vue/server-renderer')

  return renderToString(h(component, props))
}

const stubServerGlobals = () => {
  vi.stubGlobal('__VERSION__', '0.0.0-test')
  vi.stubGlobal('window', undefined)
  vi.stubGlobal('document', undefined)
}

describe('SSR rendering', () => {
  it('renders ColorPicker safely without browser globals', async () => {
    stubServerGlobals()

    try {
      const { ColorPicker } = await import('../src/index')
      const html = await renderWithoutDomGlobals(ColorPicker, { modelValue: '#3b82f6' })

      expect(html).toContain('vue3-colorful')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('renders ColorPicker full feature surface safely without browser globals', async () => {
    stubServerGlobals()

    try {
      const { ColorPicker } = await import('../src/index')
      const html = await renderWithoutDomGlobals(ColorPicker, {
        modelValue: '#3b82f6',
        showAlpha: true,
        showInput: true,
        showEyedropper: true,
        clearable: true,
        showRecent: true,
        presets: ['#ff0000', '#00ff00'],
      })

      expect(html).toContain('vue3-colorful')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('renders specialized pickers safely without browser globals', async () => {
    stubServerGlobals()

    try {
      const { RgbColorPicker } = await import('../src/index')
      const html = await renderWithoutDomGlobals(RgbColorPicker, {
        modelValue: 'rgb(255, 0, 0)',
      })

      expect(html).toContain('vue3-colorful')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('renders HexColorInput safely without browser globals', async () => {
    stubServerGlobals()

    try {
      const { HexColorInput } = await import('../src/index')
      const html = await renderWithoutDomGlobals(HexColorInput, { modelValue: '#abc' })

      expect(html).toContain('vue3-colorful__input')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
