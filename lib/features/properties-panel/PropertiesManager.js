import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { CreateIcon, DeleteIcon, Popup } from '@bpmn-io/properties-panel';

import { isRedo, isUndo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import {
  DATE_FORMATS,
  DEFAULT_PROPERTY_TYPE,
  MAX_DECIMALS,
  NUMBER_STYLES,
  PROPERTY_TYPES,
  createNumberFormat,
  getPropertyFormat,
  getTypeAttributes,
  hasNumberFormat,
  parseNumberFormat
} from '../../metamodel/PropertyTypes';
import { getConceptLabel, getNameOrType } from '../../util/ConceptUtil';
import { getPropertyUses } from '../../util/ModelUtil';
import { formatValue } from '../../util/PropertyValueUtil';

import { setupKeyboard } from './BasePanel';
import { CheckIcon, CloseIcon } from './Icons';
import SelectList from './SelectList';

// the type of this window for the `feelPopup` service, that opens the large editors too
export const PROPERTIES_MANAGER = 'propertiesManager';

const WIDTH = 720,
      HEIGHT = 400,
      MAX_LISTED = 3;

// how the formats are shown in their lists
const DATE_SAMPLE = '2026-12-30',
      NUMBER_SAMPLE = '1234.5';

/**
 * @param {EventBus} eventBus
 * @param {Object} options
 * @param {Object} options.element
 * @param {HTMLElement} [options.sourceElement] gets the focus back
 * @param {string} [options.newName] the name of a property to create
 * @param {ModdleElement} [options.concept] the object that gets this property
 * @param {(name: string) => void} [options.onCreate] called once it is created; the window is closed
 */
export function openPropertiesManager(eventBus, options) {
  eventBus.fire('propertiesPanel.openPopup', {
    ...options,
    type: PROPERTIES_MANAGER,
    entryId: PROPERTIES_MANAGER
  });
}

/**
 * The window of the properties of the whole model: create, rename, remove with all the values,
 * choose the type and the format, see how many times each one is used.
 *
 * @param {Object} props the options of openPropertiesManager, and:
 * @param {Injector} props.injector
 * @param {EventBus} props.eventBus
 * @param {Function} props.onClose
 * @param {number} [props.width]
 * @param {number} [props.height]
 * @param {{ top: number, left: number }} [props.position]
 */
export default function PropertiesManager(props) {
  const { injector, eventBus, newName, concept, onCreate, onClose, width = WIDTH, height = HEIGHT, position } = props;

  const translate = injector.get('translate'),
        modeling = injector.get('modeling'),
        model = injector.get('archimatejs').getModel(),
        title = getNameOrType(model) + ' - ' + translate('Properties Manager');

  const ref = useRef(null),
        [ , update ] = useReducer(count => count + 1, 0),
        [ isCreating, setCreating ] = useState(!!newName);

  const uses = useStableOrder(getPropertyUses(model)),
        names = uses.map(use => use.name);

  useEffect(() => {
    const events = [ 'commandStack.changed', 'import.render.complete' ];

    eventBus.on(events, update);

    // the keys of the window do not reach the panels
    setupKeyboard(ref.current, injector);

    if (!newName) {
      ref.current.focus();
    }

    return () => eventBus.off(events, update);
  }, []);

  const remove = (name) => {
    modeling.removeProperty(name);

    // the button that had the focus is removed
    ref.current.focus();
  };

  const create = (definition) => {

    // closed first: an open window keeps the focus, that goes to the value of the new property
    if (onCreate) {
      onClose();
      modeling.createProperty(definition, concept);

      return onCreate(definition.name);
    }

    modeling.createProperty(definition);

    setCreating(false);
    ref.current.focus();
  };

  return h(Popup, {
    className: 'ajs-properties-manager',
    title,
    width,
    height,
    position,
    resizable: true,
    returnFocus: false,
    delayInitialFocus: false,
    onClose
  },
  h(Popup.Title, {
    title,
    showCloseButton: true,
    closeButtonTooltip: translate('Close'),
    onClose,
    draggable: true
  }),
  h(Popup.Body, null,

    // the class of the panels gives the colours of the fields
    h('div', { class: 'bio-properties-panel ajs-properties-manager-content', tabIndex: -1, ref },
      h('table', null,
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, translate('Name')),
          h('th', { scope: 'col', class: 'ajs-properties-manager-type' }, translate('Type')),
          h('th', { scope: 'col', class: 'ajs-properties-manager-format' }, translate('Format')),
          h('th', { scope: 'col', class: 'ajs-properties-manager-uses' }, translate('Uses')),
          h('th', { class: 'ajs-properties-manager-actions' })
        )),
        h('tbody', null, uses.map((use) => h(PropertyRow, {
          key: use.id,
          use,
          names,
          modeling,
          onRemove: () => remove(use.name),
          translate
        })))
      ),
      !uses.length && !isCreating && h('p', null, translate('The model has no property.')),
      h('div', { class: 'ajs-properties-manager-new' },
        isCreating ?
          h(NewProperty, {
            name: newName,
            names,
            onCreate: create,
            onCancel: onCreate ? onClose : () => {
              setCreating(false);
              ref.current.focus();
            },
            translate
          }) :
          h('button', {
            type: 'button',
            class: 'ajs-properties-manager-add',
            onClick: () => setCreating(true)
          }, h(CreateIcon), translate('New property'))
      )
    )
  ));
}

function PropertyRow({ use, names, modeling, onRemove, translate }) {
  const { name, type, format, count, multivalued } = use;

  // the text being typed, saved with Enter or when the field loses the focus
  const [ text, setText ] = useState(null),
        [ refused, setRefused ] = useState(false);

  const newName = (text ?? name).trim(),
        nameError = newName === name ? null : getNameError(newName, names, translate),
        typeError = refused && multivalued.length ? translate('A boolean has one value. Several values on: {objects}', {
          objects: listObjects(multivalued, translate)
        }) : null;

  const save = () => {
    if (text === null || nameError) {
      return;
    }

    setText(null);

    if (newName !== name) {
      modeling.renameProperty(name, newName);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      save();
    } else if (text !== null && event.key === 'Escape') {

      // the first Escape cancels the text, the next one closes the window
      event.stopPropagation();
      setText(null);
    } else if (text !== null && (isUndo(event) || isRedo(event))) {

      // the undo of the field itself
      event.stopPropagation();
    }
  };

  const changeType = (newType) => {
    const isRefused = newType === 'boolean' && multivalued.length > 0;

    setRefused(isRefused);

    if (!isRefused) {
      modeling.updatePropertyType(name, newType);
    }
  };

  const removeLabel = translate(
    count === 0 ? 'Delete this property' :
      count === 1 ? 'Delete this property and its value' : 'Delete this property and its {count} values', { count });

  return h('tr', null,
    h('td', { class: 'bio-properties-panel-entry' + (nameError ? ' has-error' : '') },
      h('input', {
        type: 'text',
        class: 'bio-properties-panel-input',
        'aria-label': translate('Name'),
        'aria-invalid': !!nameError,
        spellCheck: false,
        autoComplete: 'off',
        value: text ?? name,
        onInput: (event) => setText(event.target.value),
        onKeyDown: handleKeyDown,
        onBlur: save
      }),
      (nameError || typeError) && h('div', { class: 'bio-properties-panel-error', role: 'alert' }, nameError || typeError)
    ),
    h('td', null, h(TypeSelect, { type, onChange: changeType, translate })),
    h('td', null, h(FormatSelect, {
      type,
      format,
      onChange: (newFormat) => modeling.updatePropertyFormat(name, newFormat),
      translate
    })),
    h('td', { class: 'ajs-properties-manager-uses' },
      h('span', { class: 'bio-properties-panel-list-badge' }, count)
    ),
    h('td', null,
      h('button', {
        type: 'button',
        class: 'bio-properties-panel-remove-entry',
        title: removeLabel,
        onClick: onRemove
      }, h(DeleteIcon))
    )
  );
}

function NewProperty({ name: initialName = '', names, onCreate, onCancel, translate }) {
  const [ name, setName ] = useState(initialName),
        [ type, setType ] = useState(DEFAULT_PROPERTY_TYPE),
        [ format, setFormat ] = useState(undefined),

        // no error before the first try
        [ isTried, setTried ] = useState(false);

  const nameRef = useRef(null),
        typeRef = useRef(null);

  useLayoutEffect(() => {

    // the name is known: only its type is missing
    (initialName ? typeRef : nameRef).current.focus();
    nameRef.current.scrollIntoView({ block: 'nearest' });
  }, []);

  const newName = name.trim(),
        nameError = newName || isTried ? getNameError(newName, names, translate) : null;

  const create = (event) => {
    event.preventDefault();
    setTried(true);

    if (getNameError(newName, names, translate)) {
      return nameRef.current.focus();
    }

    onCreate({ name: newName, type, format });
  };

  return h('form', {
    onSubmit: create,
    onKeyDown: (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    }
  },
  h('div', { class: 'bio-properties-panel-entry' + (nameError ? ' has-error' : '') },
    h('input', {
      ref: nameRef,
      type: 'text',
      class: 'bio-properties-panel-input',
      'aria-label': translate('Name'),
      'aria-invalid': !!nameError,
      placeholder: translate('name'),
      spellCheck: false,
      autoComplete: 'off',
      value: name,
      onInput: (event) => setName(event.target.value)
    }),
    nameError && h('div', { class: 'bio-properties-panel-error', role: 'alert' }, nameError)
  ),
  h('div', { class: 'ajs-properties-manager-type' }, h(TypeSelect, {
    fieldRef: typeRef,
    type,
    onChange: (newType) => {
      setType(newType);
      setFormat(undefined);
    },
    translate
  })),
  h('div', { class: 'ajs-properties-manager-format' }, h(FormatSelect, {
    type,
    format: format || getPropertyFormat(getTypeAttributes(type)),
    onChange: setFormat,
    translate
  })),
  h('div', { class: 'ajs-properties-manager-buttons' },
    h('button', { type: 'submit', class: 'ajs-icon-button ajs-icon-button-primary', title: translate('Create') }, h(CheckIcon)),
    h('button', { type: 'button', class: 'ajs-icon-button', title: translate('Cancel'), onClick: onCancel }, h(CloseIcon))
  ));
}

function TypeSelect({ fieldRef, type, onChange, translate }) {
  return h(SelectList, {
    fieldRef,
    label: translate('Type'),
    options: PROPERTY_TYPES.map((propertyType) => ({ value: propertyType.type, label: translate(propertyType.label) })),
    value: type,
    onChange
  });
}

// a date is chosen by its look; a number has separators, and a number of decimals
function FormatSelect({ type, format, onChange, translate }) {
  const select = (label, value, options, onSelect) => h(SelectList, {
    label: translate(label),
    options: options.map(([ option, text ]) => ({ value: option, label: text })),
    value,
    onChange: onSelect
  });

  if (type === 'date') {
    return select('Format', format, DATE_FORMATS.map(
      (option) => [ option, formatValue('date', option, DATE_SAMPLE).text ]
    ), onChange);
  }

  if (!hasNumberFormat(type)) {
    return h('span', { class: 'ajs-properties-manager-none' }, '–');
  }

  const { style, decimals } = parseNumberFormat(format);

  const decimalOptions = Array.from({ length: MAX_DECIMALS + 1 }, (_, count) => [ String(count), String(count) ]);

  return h('div', { class: 'ajs-properties-manager-number' },
    select('Separators', style, NUMBER_STYLES.map(
      (option) => [ option, formatValue('real', createNumberFormat(option, null), NUMBER_SAMPLE).text ]
    ), (newStyle) => onChange(createNumberFormat(newStyle, decimals))),
    select('Number of decimals', decimals === null ? '' : String(decimals), [ [ '', translate('Auto') ], ...decimalOptions ],
      (count) => onChange(createNumberFormat(style, count === '' ? null : Number(count))))
  );
}

function getNameError(name, names, translate) {
  if (!name) {
    return translate('Property name must be defined.');
  }

  return names.includes(name) ? translate('Another property has this name.') : null;
}

function listObjects(concepts, translate) {
  const labels = concepts.slice(0, MAX_LISTED).map((concept) => concept.source ? getConceptLabel(concept) : getNameOrType(concept)),
        others = concepts.length - labels.length;

  return labels.join(', ') + (others ? ' ' + translate('and {others} more', { others }) : '');
}

// a renamed property stays at its place while the window is open
function useStableOrder(uses) {
  const order = useRef([]).current;

  uses.forEach(({ id }) => {
    if (!order.includes(id)) {
      order.push(id);
    }
  });

  return uses.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
