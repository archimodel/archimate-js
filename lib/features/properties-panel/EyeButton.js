import { h } from '@bpmn-io/properties-panel/preact';

import { EyeIcon, EyeOffIcon } from './Icons';

/**
 * The button that shows or hides a text on the view, at the end of its line. As in the menu of the
 * text of a relationship, the icon is what a click does: an open eye when the text is hidden, a
 * struck-through one when it is shown.
 *
 * @param {Object} props
 * @param {boolean} props.isShown
 * @param {string} props.showTitle
 * @param {string} props.hideTitle
 * @param {boolean} [props.disabled] without a text
 * @param {(visible: boolean) => void} props.onChange
 */
export default function EyeButton({ isShown, showTitle, hideTitle, disabled, onChange }) {
  return h('button', {
    type: 'button',
    class: 'ajs-icon-button ajs-eye',
    title: isShown ? hideTitle : showTitle,
    disabled,
    onClick: () => onChange(!isShown)
  }, h(isShown ? EyeOffIcon : EyeIcon));
}
