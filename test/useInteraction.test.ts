import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref, defineComponent, h, PropType } from 'vue'
import { mount } from '@vue/test-utils'
import { useInteraction, type Interaction } from '../src/composables/useInteraction'

describe('useInteraction composable', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) =>
      setTimeout(() => fn(Date.now()), 16)
    )
    vi.stubGlobal('cancelAnimationFrame', (id: number | undefined) => clearTimeout(id))
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  const TestComponent = defineComponent({
    props: {
      onMove: {
        type: Function as PropType<(i: Interaction) => void>,
        default: undefined,
      },
      onMoveEnd: {
        type: Function as PropType<() => void>,
        default: undefined,
      },
      onKey: {
        type: Function as PropType<(e: KeyboardEvent) => void>,
        default: undefined,
      },
    },
    setup(props) {
      const rootRef = ref<HTMLElement>()
      const { interaction, start, handleKeyDown } = useInteraction(rootRef, {
        onMove: props.onMove!,
        onMoveEnd: props.onMoveEnd,
        onKey: props.onKey,
      })
      return { rootRef, interaction, start, handleKeyDown }
    },
    render() {
      // Correct way to bind a template ref in a render function
      return h('div', { ref: 'rootRef', class: 'root' })
    },
  })

  interface TestVm {
    rootRef: HTMLElement
    interaction: Interaction
    start: (e: PointerEvent | MouseEvent | TouchEvent) => void
  }

  const mockRect = (element: HTMLElement) => {
    element.getBoundingClientRect = vi.fn(
      () =>
        ({
          left: 0,
          top: 0,
          width: 100,
          height: 100,
          bottom: 100,
          right: 100,
        }) as DOMRect
    )
  }

  const mountInteraction = (props: {
    onMove?: (interaction: Interaction) => void
    onMoveEnd?: () => void
    onKey?: (event: KeyboardEvent) => void
  }) => {
    const wrapper = mount(TestComponent, { props })
    const vm = wrapper.vm as unknown as TestVm
    mockRect(vm.rootRef)

    return { wrapper, vm }
  }

  it('initializes with zero values', () => {
    const onMove = vi.fn()
    const wrapper = mount(TestComponent, { props: { onMove } })
    const vm = wrapper.vm as { interaction: { left: number; top: number } }
    expect(vm.interaction.left).toBe(0)
    expect(vm.interaction.top).toBe(0)
  })

  it('updates position on start (mousedown)', async () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })

    const event = new MouseEvent('mousedown', { clientX: 50, clientY: 50, bubbles: true })
    vm.start(event)

    expect(onMove).toHaveBeenCalledWith({ left: 0.5, top: 0.5 })
  })

  it('handles pointermove after start', async () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })

    vm.start(new MouseEvent('mousedown', { clientX: 10, clientY: 10, bubbles: true }))
    onMove.mockClear()

    const moveEvent = new PointerEvent('pointermove', { clientX: 90, clientY: 90, bubbles: true })
    window.dispatchEvent(moveEvent)

    vi.runAllTimers()
    expect(onMove).toHaveBeenCalledWith({ left: 0.9, top: 0.9 })
  })

  it('stops updating after pointerup', async () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })

    vm.start(new MouseEvent('mousedown', { clientX: 10, clientY: 10 }))
    window.dispatchEvent(new PointerEvent('pointerup'))
    onMove.mockClear()

    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 90, clientY: 90 }))
    vi.runAllTimers()
    expect(onMove).not.toHaveBeenCalled()
  })

  it('coalesces pointermoves into one animation frame with the latest position', () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })

    vm.start(new MouseEvent('mousedown', { clientX: 10, clientY: 10 }))
    onMove.mockClear()

    for (const [clientX, clientY] of [
      [20, 20],
      [30, 30],
      [40, 40],
      [50, 50],
      [90, 80],
    ]) {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }))
    }

    vi.runAllTimers()

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ left: 0.9, top: 0.8 })
  })

  it('emits moveEnd once on pointerup', () => {
    const onMove = vi.fn()
    const onMoveEnd = vi.fn()
    const { vm } = mountInteraction({ onMove, onMoveEnd })

    vm.start(new MouseEvent('mousedown', { clientX: 10, clientY: 10 }))
    window.dispatchEvent(new PointerEvent('pointerup'))
    window.dispatchEvent(new PointerEvent('pointerup'))

    expect(onMoveEnd).toHaveBeenCalledTimes(1)
  })

  it('emits moveEnd on pointercancel', () => {
    const onMove = vi.fn()
    const onMoveEnd = vi.fn()
    const { vm } = mountInteraction({ onMove, onMoveEnd })

    vm.start(new MouseEvent('mousedown', { clientX: 10, clientY: 10 }))
    window.dispatchEvent(new PointerEvent('pointercancel'))

    expect(onMoveEnd).toHaveBeenCalledTimes(1)
  })

  it('does not emit moveEnd without an active drag', () => {
    const onMove = vi.fn()
    const onMoveEnd = vi.fn()
    mountInteraction({ onMove, onMoveEnd })

    window.dispatchEvent(new PointerEvent('pointerup'))

    expect(onMoveEnd).not.toHaveBeenCalled()
  })

  it('reads touch coordinates when starting interaction from a touch event', () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })
    const touchEvent = {
      touches: [{ clientX: 25, clientY: 75 }],
      preventDefault: vi.fn(),
    } as unknown as TouchEvent

    vm.start(touchEvent)

    expect(onMove).toHaveBeenCalledWith({ left: 0.25, top: 0.75 })
  })

  it('ignores non-left mouse buttons', () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })

    vm.start(new MouseEvent('mousedown', { button: 2, clientX: 50, clientY: 50 }))

    expect(onMove).not.toHaveBeenCalled()
  })

  it('cancels a pending animation frame on unmount', () => {
    const onMove = vi.fn()
    const { wrapper, vm } = mountInteraction({ onMove })

    vm.start(new MouseEvent('mousedown', { clientX: 10, clientY: 10 }))
    onMove.mockClear()

    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 90, clientY: 90 }))
    wrapper.unmount()
    vi.runAllTimers()

    expect(onMove).not.toHaveBeenCalled()
  })

  it('clamps interaction positions to the element edges', () => {
    const onMove = vi.fn()
    const { vm } = mountInteraction({ onMove })

    vm.start(new MouseEvent('mousedown', { clientX: -50, clientY: 250 }))

    expect(onMove).toHaveBeenCalledWith({ left: 0, top: 1 })
  })
})
