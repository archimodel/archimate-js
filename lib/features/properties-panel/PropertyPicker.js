import { h } from '@bpmn-io/properties-panel/preact';
import { useLayoutEffect, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { ArrowIcon } from '@bpmn-io/properties-panel';

import { normalize } from '../../util/TextUtil';

import { useListPosition } from './ListPosition';

const MAX_HEIGHT = 200;

/**
 * The choice of the property to add to an object: a field, and under it the properties defined in
 * the model, filtered by the typed text. The last row creates the property that does not exist.
 * Keyboard: arrows, Enter to choose, Escape to close.
 *
 * @param {Object} props
 * @param {string} props.id of the field
 * @param {Array<string>} props.names defined in the model
 * @param {Array<string>} props.usedNames the ones the object already has, only proposed when fully typed
 * @param {(name: string) => void} props.onChoose
 * @param {(name: string) => void} props.onCreate
 * @param {Function} props.onClose nothing is chosen
 * @param {Function} props.translate
 */
export default function PropertyPicker(props) {
  const { id, names, usedNames, onChoose, onCreate, onClose, translate } = props;

  const [ text, setText ] = useState(''),
        [ activeIndex, setActiveIndex ] = useState(-1);

  const ref = useRef(null),
        position = useListPosition(ref, true, MAX_HEIGHT);

  const name = text.trim(),
        listId = id + '-list',
        options = getOptions(names, usedNames, name);

  useLayoutEffect(() => {
    ref.current.focus();
    ref.current.scrollIntoView({ block: 'nearest' });
  }, []);

  useLayoutEffect(() => {
    document.getElementById(listId + '-' + activeIndex)?.scrollIntoView({ block: 'nearest' });
  }, [ activeIndex ]);

  const choose = (option) => option.isNew ? onCreate(option.name) : onChoose(option.name);

  const handleInput = ({ target }) => {
    const typed = target.value.trim();

    setText(target.value);

    // Enter chooses the property typed, or the first one that matches
    setActiveIndex(typed ? Math.max(0, getOptions(names, usedNames, typed).findIndex(
      (option) => option.name === typed && !option.isNew
    )) : -1);
  };

  const handleKeyDown = (event) => {
    const move = (offset) => options.length && setActiveIndex(
      activeIndex < 0 ? (offset > 0 ? 0 : options.length - 1) : (activeIndex + offset + options.length) % options.length
    );

    const actions = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Enter: () => options[activeIndex] && choose(options[activeIndex]),
      Escape: onClose
    };

    if (actions[event.key]) {
      event.preventDefault();
      event.stopPropagation();
      actions[event.key]();
    }
  };

  return h('div', { class: 'ajs-property-picker' },

    // the one of the property to come
    h('span', { class: 'bio-properties-panel-arrow bio-properties-panel-collapsible-entry-arrow', 'aria-hidden': 'true' },
      h(ArrowIcon, { class: 'bio-properties-panel-arrow-right' })
    ),
    h('input', {
      id,
      ref,
      type: 'text',
      class: 'bio-properties-panel-input',
      placeholder: translate('name'),
      spellCheck: false,
      autoComplete: 'off',
      role: 'combobox',
      'aria-label': translate('Name of the property'),
      'aria-autocomplete': 'list',
      'aria-expanded': 'true',
      'aria-controls': listId,
      'aria-activedescendant': activeIndex < 0 ? undefined : listId + '-' + activeIndex,
      value: text,
      onInput: handleInput,
      onKeyDown: handleKeyDown,
      onBlur: onClose
    }),
    position && h('div', {
      class: 'ajs-suggest-list',
      style: position,

      // the field keeps the focus
      onMouseDown: (event) => event.preventDefault()
    },
    h('ul', { id: listId, role: 'listbox', 'aria-label': translate('Properties') },
      options.map((option, index) => h('li', {
        key: option.isNew ? 'new' : 'name-' + option.name,
        id: listId + '-' + index,
        role: 'option',
        class: option.isNew ? 'ajs-suggest-new' : undefined,
        'aria-selected': String(index === activeIndex),
        title: option.name,
        onClick: () => choose(option)
      }, option.isNew ? translate('Create "{name}"…', { name: option.name }) : option.name))
    ),
    !options.length && h('p', null, translate('Type a name to create a property.')))
  );
}

function getOptions(names, usedNames, typed) {
  const text = normalize(typed);

  const options = names
    .filter((name) => (!usedNames.includes(name) || name === typed) && normalize(name).includes(text))
    .map((name) => ({ name }));

  return typed && !names.includes(typed) ? options.concat({ name: typed, isNew: true }) : options;
}
