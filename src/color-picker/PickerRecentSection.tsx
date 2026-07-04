import { defineComponent, PropType } from 'vue'
import Presets from './Presets'
import { ColorPickerLabels } from '../types'
import { getColorPickerLabel } from './labels'

export default defineComponent({
  name: 'PickerRecentSection',

  props: {
    showRecent: {
      type: Boolean,
      default: false,
    },
    recentColors: {
      type: Array as PropType<string[]>,
      default: () => [],
    },
    activeColor: {
      type: String,
      default: '',
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    readOnly: {
      type: Boolean,
      default: false,
    },
    labels: {
      type: Object as PropType<Partial<ColorPickerLabels>>,
      default: () => ({}),
    },
  },

  emits: ['colorSelect', 'colorSelectStart'],

  setup(props, { emit }) {
    return () => {
      if (!props.showRecent || props.recentColors.length === 0) {
        return null
      }

      return (
        <Presets
          presets={props.recentColors}
          activeColor={props.activeColor}
          disabled={props.disabled}
          readOnly={props.readOnly}
          sectionClass="vue3-colorful__recent"
          sectionLabel={getColorPickerLabel(props.labels, 'recentColors')}
          onSelectStart={() => emit('colorSelectStart')}
          onSelect={(color) => emit('colorSelect', color)}
        />
      )
    }
  },
})
