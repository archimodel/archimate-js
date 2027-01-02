import { h } from '@bpmn-io/properties-panel/preact';

import { TextFieldEntry } from '@bpmn-io/properties-panel';

import EyeButton from './EyeButton';

/**
 * The name or the label of a relationship or a junction. The one that the view shows has an eye at
 * the end of its line: the label when there is one, else the name.
 *
 * @param {Object} props the ones of a TextFieldEntry, and:
 * @param {boolean} props.hasEye the eye comes and goes while the text is typed: the field stays the same
 * @param {boolean} props.hasText
 * @param {boolean} props.isShown
 * @param {(visible: boolean) => void} props.onShow
 */
export default function ShownTextEntry({ hasEye, hasText, isShown, onShow, ...props }) {
  const { disabled, translate } = props;

  return h('div', { class: 'ajs-eye-entry' },
    h(TextFieldEntry, props),
    hasEye && !disabled && h(EyeButton, {
      isShown,
      showTitle: translate('Show the text on the view'),
      hideTitle: translate('Hide the text on the view'),
      disabled: !hasText,
      onChange: onShow
    })
  );
}
