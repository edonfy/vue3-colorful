import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Eyedropper from '../src/color-picker/Eyedropper'

class MockEyeDropper {
  open = vi.fn<() => Promise<{ sRGBHex: string }>>().mockResolvedValue({ sRGBHex: '#123456' })
}

describe('Eyedropper', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('marks the control unsupported when EyeDropper is unavailable', () => {
    const wrapper = mount(Eyedropper)
    const button = wrapper.find('button')

    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('title')).toBe('EyeDropper not supported in this browser')
  })

  it('emits the selected screen color when supported', async () => {
    vi.stubGlobal('EyeDropper', MockEyeDropper)
    const wrapper = mount(Eyedropper)

    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted('select')?.[0]?.[0]).toBe('#123456')
    expect(wrapper.find('button').attributes('title')).toBe('Pick color from screen')
  })

  it('does not open when disabled or read-only', async () => {
    const open = vi.fn<() => Promise<{ sRGBHex: string }>>()
    class DisabledEyeDropper {
      open = open
    }
    vi.stubGlobal('EyeDropper', DisabledEyeDropper)

    const disabledWrapper = mount(Eyedropper, { props: { disabled: true } })
    const readOnlyWrapper = mount(Eyedropper, { props: { readOnly: true } })

    await disabledWrapper.find('button').trigger('click')
    await readOnlyWrapper.find('button').trigger('click')

    expect(open).not.toHaveBeenCalled()
    expect(disabledWrapper.emitted('select')).toBeUndefined()
    expect(readOnlyWrapper.emitted('select')).toBeUndefined()
  })

  it('swallows cancelled eyedropper selections', async () => {
    class CancelledEyeDropper {
      open = vi.fn<() => Promise<{ sRGBHex: string }>>().mockRejectedValue(new Error('cancelled'))
    }
    vi.stubGlobal('EyeDropper', CancelledEyeDropper)
    const wrapper = mount(Eyedropper)

    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted('select')).toBeUndefined()
  })
})
