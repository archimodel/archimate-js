import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { PALETTE_COLORS } from '../popup-menu/ColorMenuProvider';

const HEX_COLOR = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * A color: its hexadecimal code (#rrggbb, or #rrggbbaa with its opacity), and a sample that
 * opens the colors of the context pad menus.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {Function} props.getValue
 * @param {Function} props.setValue
 * @param {string} props.defaultColor
 * @param {boolean} [props.disabled]
 * @param {Function} props.translate
 */
export default function ColorEntry(props) {
  const { id, label, getValue, setValue, defaultColor, disabled, translate } = props;

  const value = getValue();

  const [ text, setText ] = useState(value),
        [ open, setOpen ] = useState(false);

  // another color: undo, a menu of the context pad...
  useEffect(() => setText(value), [ value ]);

  const commit = (color) => {
    if (color !== value) {
      setValue(color);
    }
  };

  const commitText = ({ target }) => {
    const color = target.value.trim();

    if (HEX_COLOR.test(color)) {
      commit(color);
    } else {

      // not a color: the field shows the current one again
      target.value = value;
      setText(value);
    }
  };

  const pick = (color) => {
    setOpen(false);
    commit(color);
  };

  const inputId = 'bio-properties-panel-' + id;

  return h('div', { class: 'bio-properties-panel-entry', 'data-entry-id': id },
    h('label', { class: 'bio-properties-panel-label', for: inputId }, label),
    h('div', { class: 'ajs-color' },
      h('button', {
        type: 'button',
        class: 'ajs-color-sample',
        title: translate('Choose a color'),
        'aria-expanded': String(open),
        disabled,
        onClick: () => setOpen(!open)
      }, h('span', { style: { backgroundColor: value } })),
      h('input', {
        id: inputId,
        type: 'text',
        class: 'bio-properties-panel-input',
        spellcheck: false,
        autocomplete: 'off',
        value: text,
        disabled,
        onInput: (event) => setText(event.target.value),
        onBlur: commitText,
        onKeyDown: (event) => event.key === 'Enter' && commitText(event)
      })
    ),
    open && !disabled && h('div', { class: 'ajs-color-palette' },
      PALETTE_COLORS.map((color) => h('button', {
        key: color,
        type: 'button',
        title: color,
        class: isSameColor(color, value) ? 'ajs-color-selected' : '',
        style: { backgroundColor: color },
        onClick: () => pick(color)
      })),
      h('button', {
        type: 'button',
        class: 'ajs-color-reset',
        title: translate('Default color'),
        onClick: () => pick(defaultColor)
      }, translate('Default'))
    )
  );
}

function isSameColor(a, b) {
  const opaque = (color) => color.toLowerCase().replace(/^(#.{6})ff$/, '$1');

  return opaque(a) === opaque(b);
}
