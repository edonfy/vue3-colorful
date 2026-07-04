import { defineComponent, PropType } from 'vue'
import Presets from './Presets'
import { ColorPickerLabels, PresetCollectionItem } from '../types'
import { getColorPickerLabel } from './labels'

export default defineComponent({
  name: 'PickerPresetsSection',

  props: {
    presets: {
      type: Array as PropType<PresetCollectionItem[]>,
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
      if (props.presets.length === 0) {
        return null
      }

      return (
        <Presets
          presets={props.presets}
          activeColor={props.activeColor}
          disabled={props.disabled}
          readOnly={props.readOnly}
          sectionLabel={getColorPickerLabel(props.labels, 'presets')}
          onSelectStart={() => emit('colorSelectStart')}
          onSelect={(color) => emit('colorSelect', color)}
        />
      )
    }
  },
})
