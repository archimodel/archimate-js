import { h } from '@bpmn-io/properties-panel/preact';
import { useLayoutEffect, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { normalize } from '../../util/TextUtil';

import { useListPosition } from './ListPosition';

const MAX_HEIGHT = 280,

      // the letters typed within this time make a single word
      TYPING_DELAY = 700;

/**
 * The drop-down list of the panels: a native <select> has another look in each browser, and cannot
 * have the one of the other lists. The field is a button, whose `value` is the chosen one.
 *
 * Keyboard, as a native list: arrows, Home, End, first letters, Enter or Space to choose, Escape to
 * close without change.
 *
 * @param {Object} props
 * @param {string} [props.id] of the field
 * @param {string} [props.label] for the screen readers, without a <label>
 * @param {string} [props.class]
 * @param {Array<Object>} props.options { value, label, title }, or a group of them: { label, children }
 * @param {string} props.value
 * @param {boolean} [props.disabled]
 * @param {(value: string) => void} props.onChange called with another value than the current one
 * @param {{ current: HTMLElement }} [props.fieldRef]
 */
export default function SelectList(props) {
  const { id, label, value, disabled, onChange, options: entries } = props;

  const ownRef = useRef(null),
        ref = props.fieldRef || ownRef,
        listRef = useRef(null),
        typing = useRef({ text: '', time: 0 });

  const [ isOpen, setOpen ] = useState(false),
        [ activeIndex, setActiveIndex ] = useState(-1);

  const position = useListPosition(ref, isOpen, MAX_HEIGHT);

  const options = entries.flatMap((entry) => entry.children || entry),
        selectedIndex = options.findIndex((option) => option.value === value),
        selected = options[selectedIndex];

  const getOptionId = (index) => (id || 'ajs-select') + '-option-' + index;

  // the list opens on the current value, and follows the arrows
  useLayoutEffect(() => {
    if (position) {
      listRef.current.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }
  }, [ activeIndex, !!position ]);

  const open = (index = Math.max(0, selectedIndex)) => {
    setActiveIndex(index);
    setOpen(true);
  };

  const choose = (option) => {
    setOpen(false);

    if (option && option.value !== value) {
      onChange(option.value);
    }
  };

  const typeLetter = (letter) => {
    const isSameWord = Date.now() - typing.current.time < TYPING_DELAY,
          text = (isSameWord ? typing.current.text : '') + letter;

    typing.current = { text, time: Date.now() };

    // the same letter again: the next option that starts with it
    const current = isOpen ? activeIndex : selectedIndex,
          isRepeated = [ ...text ].every((other) => other === letter),
          word = normalize(isRepeated ? letter : text),
          first = isRepeated ? current + 1 : Math.max(0, current);

    const index = options
      .map((_, offset) => (first + offset) % options.length)
      .find((other) => normalize(options[other].label).startsWith(word));

    if (index !== undefined) {
      open(index);
    }
  };

  const handleKeyDown = (event) => {
    const { key } = event;

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const last = options.length - 1;

    // without the list, Enter is the click of a button, or the key of the form around it
    const actions = isOpen ? {
      ArrowDown: () => setActiveIndex(Math.min(last, activeIndex + 1)),
      ArrowUp: () => setActiveIndex(Math.max(0, activeIndex - 1)),
      Home: () => setActiveIndex(0),
      End: () => setActiveIndex(last),
      Enter: () => choose(options[activeIndex]),
      ' ': () => choose(options[activeIndex]),
      Escape: () => setOpen(false)
    } : {
      ArrowDown: () => open(),
      ArrowUp: () => open(),
      ' ': () => open()
    };

    const action = actions[key] || (key.length === 1 && key !== ' ' && (() => typeLetter(key)));

    if (action) {
      event.preventDefault();
      event.stopPropagation();
      action();
    }
  };

  const renderOption = (option) => {
    const index = options.indexOf(option);

    return h('li', {
      key: 'option-' + option.value,
      id: getOptionId(index),
      role: 'option',
      class: index === selectedIndex ? 'ajs-suggest-current' : undefined,
      'aria-selected': String(index === activeIndex),
      'data-value': option.value,
      title: option.title || option.label,
      onClick: () => choose(option)
    }, option.label);
  };

  return [
    h('button', {
      key: 'field',
      id,
      ref,
      type: 'button',
      role: 'combobox',
      class: [ 'bio-properties-panel-input ajs-select', props.class ].filter(Boolean).join(' '),
      value,
      disabled,
      title: selected && (selected.title || selected.label),
      'aria-label': label,
      'aria-haspopup': 'listbox',
      'aria-expanded': String(isOpen),
      'aria-activedescendant': isOpen ? getOptionId(activeIndex) : undefined,

      // Safari does not give the focus to a clicked button
      onMouseDown: (event) => {
        event.preventDefault();
        ref.current.focus();
      },
      onClick: () => isOpen ? setOpen(false) : open(),
      onKeyDown: handleKeyDown,

      // Firefox clicks when Space is released
      onKeyUp: (event) => event.key === ' ' && event.preventDefault(),
      onBlur: () => setOpen(false)
    }, h('span', null, selected ? selected.label : value)),
    position && h('div', {
      key: 'list',
      ref: listRef,
      class: 'ajs-suggest-list',
      style: position,

      // the field keeps the focus
      onMouseDown: (event) => event.preventDefault()
    },
    h('ul', { role: 'listbox', 'aria-label': label }, entries.map((entry) => entry.children ?
      h('li', { key: 'group-' + entry.label, role: 'presentation', class: 'ajs-suggest-group' },
        h('span', null, entry.label),
        h('ul', { role: 'group', 'aria-label': entry.label }, entry.children.map(renderOption))
      ) : renderOption(entry))))
  ];
}

/**
 * A list with its label, as the entries of @bpmn-io/properties-panel.
 *
 * @param {Object} props the ones of SelectEntry: id, label, getOptions, getValue, setValue, disabled
 */
export function SelectListEntry({ id, label, getOptions, getValue, setValue, disabled }) {
  const fieldId = 'bio-properties-panel-' + id;

  return h('div', { class: 'bio-properties-panel-entry', 'data-entry-id': id },
    h('label', { class: 'bio-properties-panel-label', for: fieldId }, label),
    h(SelectList, { id: fieldId, options: getOptions(), value: getValue(), onChange: setValue, disabled })
  );
}
