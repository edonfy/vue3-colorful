import { onMounted, onUnmounted, reactive, Ref } from 'vue'
import { clamp } from '../utils/clamp'

export interface Interaction {
  left: number
  top: number
}

interface PointerCoordinates {
  clientX: number
  clientY: number
}

const getEventPointer = (event: PointerEvent | MouseEvent | TouchEvent): PointerCoordinates => {
  const pointer = 'touches' in event ? event.touches[0] : (event as MouseEvent)

  return {
    clientX: pointer.clientX,
    clientY: pointer.clientY,
  }
}

const positionFromPoint = (node: HTMLElement, pointer: PointerCoordinates): Interaction => {
  const rect = node.getBoundingClientRect()

  return {
    left: clamp((pointer.clientX - rect.left) / rect.width),
    top: clamp((pointer.clientY - rect.top) / rect.height),
  }
}

const getRelativePosition = (node: HTMLElement, event: PointerEvent | MouseEvent | TouchEvent) => {
  return positionFromPoint(node, getEventPointer(event))
}

export interface UseInteractionOptions {
  onMove: (interaction: Interaction) => void
  onMoveEnd?: () => void
  onKey?: (event: KeyboardEvent) => void
}

export interface UseInteractionReturn {
  interaction: Interaction
  start: (e: PointerEvent | MouseEvent | TouchEvent) => void
  handleKeyDown: (e: KeyboardEvent) => void
}

export const useInteraction = (
  rootRef: Ref<HTMLElement | undefined>,
  options: UseInteractionOptions
): UseInteractionReturn => {
  const { onMove, onMoveEnd, onKey } = options
  const interaction = reactive<Interaction>({
    left: 0,
    top: 0,
  })

  let isStart = false
  let frameId: number | null = null
  let latestPointer: PointerCoordinates | null = null

  const updatePosition = (position: Interaction) => {
    interaction.left = position.left
    interaction.top = position.top
    onMove(position)
  }

  const start = (e: PointerEvent | MouseEvent | TouchEvent) => {
    if (!rootRef.value) return
    if ('button' in e && e.button !== 0) return
    e.preventDefault()
    isStart = true

    if (
      'pointerId' in e &&
      'setPointerCapture' in rootRef.value &&
      typeof rootRef.value.setPointerCapture === 'function'
    ) {
      try {
        rootRef.value.setPointerCapture(e.pointerId)
      } catch (err) {
        if (
          typeof process !== 'undefined' &&
          process.env &&
          process.env.NODE_ENV !== 'production'
        ) {
          console.warn('[vue3-colorful] setPointerCapture failed', err)
        }
      }
    }

    const position = getRelativePosition(rootRef.value, e)
    updatePosition(position)
  }

  const move = (e: PointerEvent | MouseEvent | TouchEvent) => {
    if (isStart && rootRef.value) {
      e.preventDefault()
      latestPointer = getEventPointer(e)

      if (frameId === null) {
        frameId = requestAnimationFrame(() => {
          if (latestPointer && rootRef.value) {
            updatePosition(positionFromPoint(rootRef.value, latestPointer))
          }
          frameId = null
        })
      }
    }
  }

  const end = (e?: PointerEvent | MouseEvent | TouchEvent) => {
    const shouldEmitMoveEnd = isStart
    isStart = false
    if (
      rootRef.value &&
      e &&
      'pointerId' in e &&
      'releasePointerCapture' in rootRef.value &&
      typeof rootRef.value.releasePointerCapture === 'function'
    ) {
      try {
        rootRef.value.releasePointerCapture(e.pointerId)
      } catch (err) {
        if (
          typeof process !== 'undefined' &&
          process.env &&
          process.env.NODE_ENV !== 'production'
        ) {
          console.warn('[vue3-colorful] releasePointerCapture failed', err)
        }
      }
    }
    if (frameId !== null) {
      cancelAnimationFrame(frameId)
      frameId = null
    }
    if (shouldEmitMoveEnd) {
      onMoveEnd?.()
    }
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    onKey?.(e)
  }

  onMounted(() => {
    window.addEventListener('pointermove', move as EventListener)
    window.addEventListener('pointerup', end as EventListener)
    window.addEventListener('pointercancel', end as EventListener)
  })

  onUnmounted(() => {
    if (frameId !== null) {
      cancelAnimationFrame(frameId)
    }
    window.removeEventListener('pointermove', move as EventListener)
    window.removeEventListener('pointerup', end as EventListener)
    window.removeEventListener('pointercancel', end as EventListener)
  })

  return {
    interaction,
    start,
    handleKeyDown,
  }
}
