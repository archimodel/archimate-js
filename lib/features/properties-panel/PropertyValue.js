import { h } from '@bpmn-io/properties-panel/preact';
import { useLayoutEffect, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { isRedo, isUndo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import {
  CURRENCIES,
  formatValue,
  getCurrencySymbol,
  getFieldText,
  isTrue,
  parseCurrency,
  parseValue
} from '../../util/PropertyValueUtil';

import { PencilIcon } from './Icons';
import SelectList from './SelectList';

const INPUT_TYPES = { date: 'date', time: 'time', url: 'url' },
      INPUT_MODES = { integer: 'numeric', real: 'decimal', currency: 'decimal' };

// the choice of a currency that is not in the list
const OTHER = 'other';

/**
 * A value of a property: a switch for a boolean, a text for the other types. A double-click (or
 * Enter, F2) changes the text into a field, and the field is a text again when it loses the focus.
 * Its content is saved then, or with Enter, if it matches the type; Escape cancels.
 *
 * A web address is a link, changed with its pencil.
 *
 * @param {Object} props
 * @param {string} props.id of the node: the text, the field or the switch
 * @param {string} props.label for the screen readers
 * @param {string} props.type
 * @param {string} [props.format]
 * @param {string} props.value
 * @param {string} [props.currency] the code proposed for a new amount
 * @param {boolean} props.readOnly
 * @param {boolean} [props.isNew] starts as a field, with the focus
 * @param {(value: string) => void} props.onSave called when the value has changed
 * @param {Function} [props.onRefuse] called when the text of the field does not match the type
 * @param {Function} [props.onCancel] called when the field closes without change
 * @param {Function} props.translate
 */
export default function PropertyValue(props) {
  return h(props.type === 'boolean' ? BooleanValue : TextValue, props);
}

function BooleanValue({ id, label, value, readOnly, isNew, onSave, translate }) {
  const ref = useRef(null),
        isOn = isTrue(value),
        { error } = formatValue('boolean', undefined, value);

  useLayoutEffect(() => {
    if (isNew) {
      ref.current.focus();
    }
  }, []);

  return h('div', { class: 'ajs-switch-value' },
    h('button', {
      id,
      ref,
      type: 'button',
      role: 'switch',
      class: 'ajs-switch',
      'aria-checked': String(isOn),
      'aria-label': label,
      disabled: readOnly,
      onClick: () => onSave(String(!isOn))
    }),
    error ?
      h('span', { class: 'ajs-value-invalid', title: translate(error) }, value) :
      h('span', null, translate(isOn ? 'Yes' : 'No'))
  );
}

function TextValue(props) {
  const { id, label, type, format, value, currency, readOnly, isNew, onSave, onRefuse, onCancel, translate } = props;

  const [ isField, setField ] = useState(!readOnly && !!isNew),
        [ error, setError ] = useState(null);

  const ref = useRef(null),

        // the text of the field when it opened
        initial = useRef(null),
        takeFocus = useRef(!!isNew);

  // at once: the user may already be typing
  useLayoutEffect(() => {
    if (isField) {
      initial.current = readField(ref.current);
    }

    if (takeFocus.current) {
      const node = isField ? ref.current.querySelector('input') : ref.current;

      takeFocus.current = false;
      node.focus();

      if (isField) {
        node.select();
        node.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [ isField ]);

  const open = () => {
    takeFocus.current = true;
    setField(true);
  };

  const close = () => {

    // the removed field also loses the focus
    initial.current = null;
    setField(false);
    setError(null);
  };

  const save = (field) => {
    const text = readField(field),
          isIncomplete = field.querySelector('input').validity.badInput;

    if (initial.current === null) {
      return;
    }

    const parsed = isIncomplete ? { error: formatValue(type, format, '?').error } : parseValue(type, format, text);

    if (text === initial.current && !isIncomplete || parsed.value === value) {
      close();

      return onCancel && onCancel();
    }

    if (parsed.error) {
      setError(parsed.error);

      return onRefuse && onRefuse();
    }

    close();
    onSave(parsed.value);
  };

  const handleKeyDown = (event) => {
    const field = event.currentTarget;

    if (event.key === 'Enter') {
      event.preventDefault();
      takeFocus.current = true;
      save(field);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      takeFocus.current = true;
      close();

      if (onCancel) {
        onCancel();
      }
    } else if (readField(field) !== initial.current && (isUndo(event) || isRedo(event))) {

      // the undo of the field itself
      event.stopPropagation();
    }
  };

  if (isField) {
    return [
      h('div', {
        key: 'field',
        ref,
        class: 'ajs-value-field bio-properties-panel-entry' + (error ? ' has-error' : ''),
        onInput: () => error && setError(null),
        onKeyDown: handleKeyDown,
        onFocusOut: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            takeFocus.current = false;
            save(event.currentTarget);
          }
        }
      },
      type === 'currency' ?
        h(CurrencyField, { id, label, format, value, currency, error, onChange: () => setError(null), translate }) :
        h('input', {
          id,
          type: INPUT_TYPES[type] || 'text',
          inputMode: INPUT_MODES[type],
          class: 'bio-properties-panel-input',
          'aria-label': label,
          'aria-invalid': String(!!error),
          placeholder: translate('value'),
          defaultValue: getFieldText(type, format, value),
          spellCheck: false,
          autoComplete: 'off'
        })
      ),
      error && h('div', { key: 'error', class: 'bio-properties-panel-error', role: 'alert' }, translate(error))
    ];
  }

  const shown = formatValue(type, format, value);

  if (type === 'url' && value && !shown.error) {
    return [
      h('a', {
        key: 'link',
        id,
        ref,
        class: 'ajs-editable ajs-value-link',
        href: shown.text,
        target: '_blank',
        rel: 'noopener noreferrer',
        title: shown.text
      }, shown.text),
      !readOnly && h('button', {
        key: 'edit',
        type: 'button',
        class: 'ajs-edit-button',
        title: translate('Change'),
        onClick: open
      }, h(PencilIcon))
    ];
  }

  return h('div', {
    key: 'text',
    id,
    ref,
    class: [
      'ajs-editable',
      !value && 'ajs-editable-empty',
      !readOnly && 'ajs-editable-active',
      shown.error && 'ajs-value-invalid'
    ].filter(Boolean).join(' '),
    title: shown.error ? translate(shown.error) : value || undefined,
    ...(readOnly ? {} : {
      role: 'button',
      tabIndex: 0,
      'aria-label': label + ': ' + shown.text,
      'aria-description': translate(shown.error || 'Double-click to change'),
      onDblClick: open,
      onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === 'F2') {
          event.preventDefault();
          open();
        }
      }
    })
  }, shown.text || translate('value'));
}

// an amount, and its currency: one of the list, or the code of another one
function CurrencyField({ id, label, format, value, currency, error, onChange, translate }) {
  const saved = parseCurrency(value),
        code = saved && saved.code || currency || CURRENCIES[0].code;

  const [ choice, setChoice ] = useState(code),
        isOther = choice === OTHER,
        codeRef = useRef(null);

  useLayoutEffect(() => {
    if (isOther) {
      codeRef.current.focus();
    }
  }, [ isOther ]);

  const codes = CURRENCIES.map((other) => other.code);

  if (!codes.includes(code)) {
    codes.push(code);
  }

  return [
    h('input', {
      key: 'amount',
      id,
      type: 'text',
      inputMode: INPUT_MODES.currency,
      class: 'bio-properties-panel-input',
      'aria-label': label,
      'aria-invalid': String(!!error),
      placeholder: translate('value'),
      defaultValue: saved ? getFieldText('real', format, saved.amount) : value,
      spellCheck: false,
      autoComplete: 'off'
    }),
    h(SelectList, {
      key: 'currency',
      id: id + '-currency',
      class: 'ajs-currency',
      label: translate('Currency'),
      options: codes
        .map((other) => ({ value: other, label: getCurrencySymbol(other), title: other }))
        .concat({ value: OTHER, label: translate('Other…') }),
      value: choice,
      onChange: (newChoice) => {
        setChoice(newChoice);
        onChange();
      }
    }),
    isOther && h('input', {
      key: 'code',
      ref: codeRef,
      type: 'text',
      class: 'bio-properties-panel-input ajs-currency-code',
      'aria-label': translate('Code of the currency'),
      'aria-invalid': String(!!error),
      placeholder: 'CAD',
      maxLength: 3
    })
  ];
}

// the text of a field; an amount is followed by its currency
function readField(field) {
  const [ input, code ] = field.querySelectorAll('input'),
        currency = field.querySelector('.ajs-currency');

  if (!currency || !input.value.trim()) {
    return input.value;
  }

  return input.value.trim() + ' ' + (currency.value === OTHER ? (code ? code.value.trim() || '?' : '?') : currency.value);
}
