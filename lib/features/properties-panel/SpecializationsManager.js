import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { CreateIcon, DeleteIcon, Popup } from '@bpmn-io/properties-panel';

import { isRedo, isUndo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import { getNameOrType } from '../../util/ConceptUtil';
import { getImageUrl } from '../../util/ImageUtil';
import { FULL_ELEMENT_MAP, getPictoRef, getPropertyNames, getPropertyUses, getTypeName, RELATIONSHIP_ELEMENT_MAP } from '../../util/ModelUtil';
import { getInitialValue } from '../../util/PropertyValueUtil';
import { isJunctionType } from '../../util/JunctionUtil';

import {
  getReplacedValues,
  getSpecializationProperties,
  getSpecializations,
  getSpecializedConcepts
} from '../../util/SpecializationUtil';

import { setupKeyboard } from './BasePanel';
import { CloseIcon, LockIcon, UnlockIcon, getIcon } from './Icons';
import { openImageLibrary } from './ImageLibrary';
import { openPropertiesManager } from './PropertiesManager';
import PropertyPicker from './PropertyPicker';
import PropertyValue from './PropertyValue';
import ReplacedValues from './ReplacedValues';
import SelectList from './SelectList';

// the type of this window for the `feelPopup` service, as the PropertiesManager
export const SPECIALIZATIONS_MANAGER = 'specializationsManager';

const WIDTH = 760,
      HEIGHT = 460;

/**
 * @param {EventBus} eventBus
 * @param {Object} options
 * @param {djs.model.Base} options.element
 * @param {HTMLElement} [options.sourceElement] gets the focus back
 * @param {string} [options.defaultType] the type proposed for a new specialization
 * @param {ModdleElement} [options.specialization] the one to show
 * @param {string} [options.newProperty] the name of a property that it gets
 */
export function openSpecializationsManager(eventBus, options) {
  eventBus.fire('propertiesPanel.openPopup', {
    ...options,
    type: SPECIALIZATIONS_MANAGER,
    entryId: SPECIALIZATIONS_MANAGER
  });
}

/**
 * The window of the specializations of the model: the list at the left, and at the right the name,
 * the image and the properties of the selected one. A padlock tells whether a value is the same on
 * all its elements or relationships.
 *
 * @param {Object} props the options of openSpecializationsManager, and:
 * @param {Injector} props.injector
 * @param {EventBus} props.eventBus
 * @param {Function} props.onClose
 * @param {number} [props.width]
 * @param {number} [props.height]
 * @param {{ top: number, left: number }} [props.position]
 */
export default function SpecializationsManager(props) {
  const { injector, eventBus, element, sourceElement, defaultType, newProperty, onClose, width = WIDTH, height = HEIGHT, position } = props;

  const translate = injector.get('translate'),
        service = injector.get('specializations'),
        model = injector.get('archimatejs').getModel(),
        title = getNameOrType(model) + ' - ' + translate('Specializations Manager');

  const all = getSpecializations(model).slice().sort(
    (a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type)
  );

  const ref = useRef(null),
        [ , update ] = useReducer(count => count + 1, 0),
        [ chosen, setChosen ] = useState(props.specialization || all.find(({ type }) => type === defaultType)),
        [ isCreating, setCreating ] = useState(!all.length);

  // not one that was removed since
  const selected = isCreating ? null : all.includes(chosen) ? chosen : all[0];

  useEffect(() => {
    const events = [ 'commandStack.changed', 'import.render.complete' ];

    eventBus.on(events, update);

    // the keys of the window do not reach the panels
    setupKeyboard(ref.current, injector);

    if (!isCreating && !newProperty) {
      ref.current.focus();
    }

    return () => eventBus.off(events, update);
  }, []);

  // one window at a time: this one opens again after the other one
  const reopen = (options) => openSpecializationsManager(eventBus, { element, sourceElement, defaultType, specialization: selected, ...options });

  const create = (type, name) => {
    setChosen(service.add(type, name));
    setCreating(false);
    ref.current.focus();
  };

  const remove = (specialization) => {
    service.remove(specialization);

    // the button that had the focus is removed
    ref.current.focus();
  };

  return h(Popup, {
    className: 'ajs-specializations-manager',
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
    h('div', { class: 'bio-properties-panel ajs-specializations-manager-content', tabIndex: -1, ref },
      h('div', { class: 'ajs-specializations-list' },
        h('ul', null, all.map((specialization) => h(ListRow, {
          key: specialization.id,
          specialization,
          count: getSpecializedConcepts(model, specialization).length,
          isSelected: specialization === selected,
          onSelect: () => {
            setCreating(false);
            setChosen(specialization);
          },
          onRemove: () => remove(specialization),
          translate
        }))),
        h('button', {
          type: 'button',
          class: 'ajs-properties-manager-add',
          onClick: () => setCreating(true)
        }, h(CreateIcon), translate('New specialization'))
      ),
      isCreating && h(NewSpecialization, {
        defaultType,
        service,
        onCreate: create,
        onCancel: all.length ? () => {
          setCreating(false);
          ref.current.focus();
        } : onClose,
        translate
      }),
      selected && h(Specialization, {
        key: selected.id,
        specialization: selected,
        model,
        service,
        newProperty,
        onChooseImage: () => openImageLibrary(eventBus, {
          element,
          getImage: () => selected.imageRef,
          onApply: (image) => service.setImage(selected, image),
          onClosed: () => reopen()
        }),

        // without onCreate called, the window of the properties was closed: nothing is added
        onCreateProperty: (name) => openPropertiesManager(eventBus, {
          element,
          sourceElement,
          newName: name,
          onCreate: (created) => reopen({ newProperty: created })
        }),
        translate
      })
    )
  ));
}

function ListRow({ specialization, count, isSelected, onSelect, onRemove, translate }) {
  return h('li', { 'data-specialization-id': specialization.id, class: isSelected ? 'selected' : undefined },
    h('button', {
      type: 'button',
      class: 'ajs-specializations-select',
      'aria-current': isSelected ? 'true' : undefined,
      title: getTypeName(specialization.type) || specialization.type,
      onClick: onSelect
    }, h(TypeIcon, { type: specialization.type }), h('span', null, specialization.name)),
    h('span', {
      class: 'bio-properties-panel-list-badge',
      title: translate('Objects with this specialization: {count}', { count })
    }, count),
    h('button', {
      type: 'button',
      class: 'bio-properties-panel-remove-entry',
      title: translate(count ? 'Delete this specialization: its objects keep their properties' : 'Delete this specialization'),
      onClick: onRemove
    }, h(DeleteIcon))
  );
}

function NewSpecialization({ defaultType, service, onCreate, onCancel, translate }) {
  const groups = getTypeGroups(translate),
        [ type, setType ] = useState(defaultType || groups[0].children[0].value),
        [ name, setName ] = useState(''),

        // no error before the first try
        [ isTried, setTried ] = useState(false),
        nameRef = useRef(null),
        error = (isTried || name.trim()) && getNameError(service, type, name, undefined, translate);

  useLayoutEffect(() => nameRef.current.focus(), []);

  return h('form', {
    class: 'ajs-specialization-details',
    onSubmit: (event) => {
      event.preventDefault();
      setTried(true);

      if (!service.canName(type, name)) {
        return nameRef.current.focus();
      }

      onCreate(type, name);
    },
    onKeyDown: (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    }
  },
  h(Field, { label: translate('Type') }, h(SelectList, { label: translate('Type'), options: groups, value: type, onChange: setType })),
  h(Field, { label: translate('Name'), error }, h('input', {
    ref: nameRef,
    type: 'text',
    class: 'bio-properties-panel-input',
    'aria-label': translate('Name'),
    'aria-invalid': String(!!error),
    spellCheck: false,
    autoComplete: 'off',
    value: name,
    onInput: (event) => setName(event.target.value)
  })),
  h('div', { class: 'ajs-dialog-buttons' },
    h('button', { type: 'submit', class: 'ajs-button ajs-button-primary' }, translate('Create')),
    h('button', { type: 'button', class: 'ajs-button', onClick: onCancel }, translate('Cancel'))
  ));
}

function Specialization(props) {
  const { specialization, model, service, newProperty, onChooseImage, onCreateProperty, translate } = props;

  const [ isPicking, setPicking ] = useState(false),

        // the property just added: its value takes the focus
        [ newName, setNewName ] = useState(null),

        // the properties that would replace values
        [ asked, setAsked ] = useState(null);

  const properties = getSpecializationProperties(specialization),
        hasImage = !!getPictoRef(specialization.type),
        image = specialization.imageRef;

  const getReplaced = (newProperties) => getReplacedValues(getSpecializedConcepts(model, specialization), newProperties);

  const save = (newProperties) => {
    if (getReplaced(newProperties).length) {
      return setAsked(newProperties);
    }

    setAsked(null);
    service.setProperties(specialization, newProperties);
  };

  const change = (property, attributes) => save(properties.map(
    (other) => other === property ? { ...property, ...attributes } : other
  ));

  const add = (name) => {
    setPicking(false);

    if (!properties.some((property) => property.name === name)) {
      const { type } = getPropertyUses(model).find((use) => use.name === name);

      setNewName(name);
      save(properties.concat({ name, values: [ getInitialValue(type) ], locked: false }));
    }
  };

  // created in the other window
  useEffect(() => {
    if (newProperty) {
      add(newProperty);
    }
  }, []);

  return h('div', { class: 'ajs-specialization-details' },
    h(NameField, { specialization, service, translate }),
    h(Field, { label: translate('Type') }, h('div', { class: 'ajs-specialization-type' },
      h(TypeIcon, { type: specialization.type }), getTypeName(specialization.type) || specialization.type
    )),
    hasImage && h(Field, { label: translate('Image') }, h('div', { class: 'ajs-specialization-image' },
      image && h('img', { src: getImageUrl(image), alt: '' }),
      h('button', { type: 'button', class: 'ajs-button', title: translate('Open the image library'), onClick: onChooseImage },
        image ? image.name : translate('Choose an image…')),
      image && h('button', {
        type: 'button',
        class: 'ajs-icon-button',
        title: translate('Use the icon of the type'),
        onClick: () => service.setImage(specialization, null)
      }, h(CloseIcon))
    )),
    h('div', { class: 'ajs-specialization-properties' },
      h('div', { class: 'bio-properties-panel-label' }, translate('Properties')),
      h('ul', null, properties.map((property) => h('li', { key: property.id, 'data-property': property.name },
        h('span', { title: property.name }, property.name),
        h('div', null, property.values.map((value, index) => h(PropertyValue, {
          key: property.type + index,
          id: 'ajs-specialization-' + property.id + '-' + index,
          label: property.name,
          type: property.type,
          format: property.format,
          value,
          readOnly: !!asked,
          isNew: property.name === newName,
          onSave: (newValue) => change(property, { values: Object.assign(property.values.slice(), { [index]: newValue }) }),
          translate
        }))),
        h('button', {
          type: 'button',
          class: 'ajs-icon-button ajs-specialization-lock',
          title: translate(property.locked ?
            'Locked: the same value on all its objects. Click to unlock' :
            'Unlocked: each object can change its value. Click to lock'),
          'aria-pressed': String(property.locked),
          disabled: !!asked,
          onClick: () => change(property, { locked: !property.locked })
        }, h(property.locked ? LockIcon : UnlockIcon)),
        h('button', {
          type: 'button',
          class: 'bio-properties-panel-remove-entry',
          title: translate('Remove this property from the specialization: its objects keep it'),
          disabled: !!asked,
          onClick: () => save(properties.filter((other) => other !== property))
        }, h(DeleteIcon))
      ))),
      isPicking ? h(PropertyPicker, {
        id: 'ajs-specialization-picker',
        names: getPropertyNames(model),
        usedNames: properties.map(({ name }) => name),
        onChoose: add,
        onCreate: (name) => {
          setPicking(false);
          onCreateProperty(name);
        },
        onClose: () => setPicking(false),
        translate
      }) : !asked && h('button', { type: 'button', class: 'ajs-properties-manager-add', onClick: () => setPicking(true) },
        h(CreateIcon), translate('Add a property'))
    ),
    asked && h(ReplacedValues, {
      replaced: getReplaced(asked),
      onReplace: () => {
        setAsked(null);
        service.setProperties(specialization, asked);
      },
      onCancel: () => setAsked(null),
      translate
    })
  );
}

function NameField({ specialization, service, translate }) {

  // the text being typed, saved with Enter or when the field loses the focus
  const [ text, setText ] = useState(null);

  const { name, type } = specialization,
        error = text !== null && getNameError(service, type, text, specialization, translate);

  const save = () => {
    if (text === null || error) {
      return;
    }

    setText(null);

    if (text.trim() !== name) {
      service.rename(specialization, text);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();

      if (!error) {

        // leaves the field, which saves the text
        event.target.closest('[tabindex]').focus();
      }
    } else if (text !== null && event.key === 'Escape') {

      // the first Escape cancels the text, the next one closes the window
      event.stopPropagation();
      setText(null);
    } else if (text !== null && (isUndo(event) || isRedo(event))) {

      // the undo of the field itself
      event.stopPropagation();
    }
  };

  return h(Field, { label: translate('Name'), error }, h('input', {
    type: 'text',
    class: 'bio-properties-panel-input',
    'aria-label': translate('Name'),
    'aria-invalid': String(!!error),
    spellCheck: false,
    autoComplete: 'off',
    value: text ?? name,
    onInput: (event) => setText(event.target.value),
    onKeyDown: handleKeyDown,
    onBlur: save
  }));
}

function Field({ label, error, children }) {
  return h('div', { class: 'bio-properties-panel-entry' + (error ? ' has-error' : '') },
    h('div', { class: 'bio-properties-panel-label' }, label),
    children,
    error && h('div', { class: 'bio-properties-panel-error', role: 'alert' }, error)
  );
}

function TypeIcon({ type }) {
  return FULL_ELEMENT_MAP.has(type) ? h(getIcon(type)) : null;
}

function getNameError(service, type, name, specialization, translate) {
  if (!name.trim()) {
    return translate('A specialization has a name.');
  }

  return service.canName(type, name, specialization) ? null : translate('Another specialization of this type has this name.');
}

// the elements by layer, then the relationships; not the junctions
function getTypeGroups(translate) {
  const groups = new Map();

  FULL_ELEMENT_MAP.forEach(({ layer, typeName }, type) => {
    const isRelationship = RELATIONSHIP_ELEMENT_MAP.has(type) && !isJunctionType(type),
          label = isRelationship ? 'Relationships' : layer;

    if (label) {
      groups.set(label, (groups.get(label) || []).concat({ value: type, label: translate(typeName) }));
    }
  });

  return Array.from(groups, ([ label, children ]) => ({ label: translate(label), children }));
}
