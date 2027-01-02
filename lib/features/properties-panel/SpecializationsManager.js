import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { ArrowIcon, CreateIcon, DeleteIcon, Popup } from '@bpmn-io/properties-panel';

import { isRedo, isUndo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import { getConcept, getConceptLabel, getNameOrType } from '../../util/ConceptUtil';
import { getImageUrl } from '../../util/ImageUtil';
import { FULL_ELEMENT_MAP, getElements, getPictoRef, getPropertyNames, getPropertyUses, getRelationships, getTypeName, RELATIONSHIP_ELEMENT_MAP } from '../../util/ModelUtil';
import { getInitialValue } from '../../util/PropertyValueUtil';
import { isJunctionType } from '../../util/JunctionUtil';
import { normalize } from '../../util/TextUtil';

import {
  getDraftReplacedValues,
  getInheritedImage,
  getOwnProperties,
  getSpecializationBranch,
  getSpecializationCopy,
  getSpecializationParents,
  getSpecializationProperties,
  getSpecializationTree,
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

const NONE = '';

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
 * @param {string} [options.filter] the text of the filter
 * @param {Set<ModdleElement>} [options.closed] the specializations whose children are hidden
 */
export function openSpecializationsManager(eventBus, options) {
  eventBus.fire('propertiesPanel.openPopup', {
    ...options,
    type: SPECIALIZATIONS_MANAGER,
    entryId: SPECIALIZATIONS_MANAGER
  });
}

/**
 * The window of the specializations of the model: their tree at the left, and at the right the
 * name, the parent, the image and the properties of the selected one. A padlock tells whether a value is the same on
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

  const tree = getSpecializationTree(model),
        all = tree.map(({ specialization }) => specialization);

  const ref = useRef(null),

        // for the first specialization shown, and once
        newPropertyRef = useRef(newProperty),
        [ , update ] = useReducer(count => count + 1, 0),
        [ chosen, setChosen ] = useState(props.specialization || all.find(({ type }) => type === defaultType)),
        [ isCreating, setCreating ] = useState(!all.length),
        [ filter, setFilter ] = useState(props.filter || ''),
        [ closed, setClosed ] = useState(props.closed || new Set()),
        isFiltered = !!filter.trim(),
        rows = getRows(tree, filter, closed);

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
  const reopen = (options) => openSpecializationsManager(eventBus, { element, sourceElement, defaultType, specialization: selected, filter, closed, ...options });

  const create = (type, name, options) => {
    setChosen(service.add(type, name, options));
    setCreating(false);

    // shown in the tree, which the filter or a closed parent could prevent
    setFilter('');
    setClosed(without(closed, options.parent ? [ options.parent, ...getSpecializationParents(options.parent) ] : []));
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
        all.length > 0 && h('div', { class: 'ajs-model-filter' },
          h('input', {
            type: 'search',
            class: 'bio-properties-panel-input',
            placeholder: translate('Filter by name or type'),
            'aria-label': translate('Filter by name or type'),
            value: filter,
            onInput: (event) => setFilter(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Escape' && filter) {

                // the first Escape empties the filter, the next one closes the window
                event.preventDefault();
                event.stopPropagation();
                setFilter('');
              }
            }
          })
        ),
        h('ul', { class: tree.some(({ depth }) => depth) ? 'ajs-specializations-tree' : undefined }, rows.map(({ specialization, depth, hasChildren, isOpen }) => h(ListRow, {
          key: specialization.id,
          specialization,
          depth,
          hasChildren,
          isOpen,
          count: getSpecializedConcepts(model, specialization).length,
          isSelected: specialization === selected,

          // the filter opens all
          onToggle: isFiltered ? undefined : () => setClosed(
            isOpen ? new Set(closed).add(specialization) : without(closed, [ specialization ])
          ),
          onSelect: () => {
            setCreating(false);
            setChosen(specialization);
          },
          onRemove: () => remove(specialization),
          translate
        }))),
        isFiltered && !rows.length && h('p', null, translate('No specialization matches the filter.')),
        h('button', {
          type: 'button',
          class: 'ajs-properties-manager-add',
          onClick: () => setCreating(true)
        }, h(CreateIcon), translate('New specialization'))
      ),
      isCreating && h(NewSpecialization, {
        defaultType,
        concept: getConcept(element),
        model,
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
        newPropertyRef,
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

function ListRow({ specialization, depth, hasChildren, isOpen, count, isSelected, onToggle, onSelect, onRemove, translate }) {
  const removeTitle = hasChildren ?
    'Delete this specialization: the ones below it go up one level and keep their properties, and so do its objects' :
    count ? 'Delete this specialization: its objects keep their properties' : 'Delete this specialization';

  return h('li', {
    'data-specialization-id': specialization.id,
    class: isSelected ? 'selected' : undefined,
    style: { paddingLeft: depth * 16 + 'px' }
  },
    hasChildren ? h('button', {
      type: 'button',
      class: 'ajs-specializations-arrow',
      title: translate(isOpen ? 'Hide the specializations below' : 'Show the specializations below'),
      'aria-expanded': String(isOpen),
      disabled: !onToggle,
      onClick: onToggle
    }, h(ArrowIcon, {
      class: isOpen ? 'bio-properties-panel-arrow-down' : 'bio-properties-panel-arrow-right'
    })) : h('span', { class: 'ajs-specializations-arrow' }),
    h('button', {
      type: 'button',
      class: 'ajs-specializations-select',
      'aria-current': isSelected ? 'true' : undefined,
      title: specialization.name + ' – ' + (getTypeName(specialization.type) || specialization.type),
      onClick: onSelect
    }, h(TypeIcon, { type: specialization.type }), h('span', null, specialization.name)),
    h('span', {
      class: 'bio-properties-panel-list-badge',
      title: translate('Objects with this specialization: {count}', { count })
    }, count),
    h('button', {
      type: 'button',
      class: 'bio-properties-panel-remove-entry',
      title: translate(removeTitle),
      onClick: onRemove
    }, h(DeleteIcon))
  );
}

/**
 * @param {ModdleElement} [props.concept] the one of the selected node or connexion, the first to copy
 */
function NewSpecialization({ defaultType, concept, model, service, onCreate, onCancel, translate }) {
  const groups = getTypeGroups(translate),
        [ type, setType ] = useState(defaultType || groups[0].children[0].value),
        [ name, setName ] = useState(''),
        [ parentId, setParentId ] = useState(NONE),
        [ sourceId, setSourceId ] = useState(NONE),

        // no error before the first try
        [ isTried, setTried ] = useState(false),
        nameRef = useRef(null),
        error = (isTried || name.trim()) && getNameError(service, type, name, undefined, translate);

  const parents = getSpecializations(model).filter((other) => other.type === type),
        sources = getSources(model, type, concept),

        // a relationship has no image
        copyLabel = translate(getPictoRef(type) ? 'Copy the properties and the image of' : 'Copy the properties of');

  useLayoutEffect(() => nameRef.current.focus(), []);

  return h('form', {
    class: 'ajs-specialization-details',
    onSubmit: (event) => {
      event.preventDefault();
      setTried(true);

      if (!service.canName(type, name)) {
        return nameRef.current.focus();
      }

      const parent = parents.find(({ id }) => id === parentId) || null,
            source = sources.find(({ id }) => id === sourceId);

      onCreate(type, name, { parent, ...(source && getSpecializationCopy(model, source, parent)) });
    },
    onKeyDown: (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    }
  },
  h(Field, { label: translate('Type') }, h(SelectList, { label: translate('Type'), options: groups, value: type, onChange: (newType) => {
    setType(newType);
    setParentId(NONE);
    setSourceId(NONE);
  } })),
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
  h(Field, { label: translate('Parent') }, h(SelectList, {
    label: translate('Parent'),
    options: getParentOptions(parents, translate),
    value: parentId,
    disabled: !parents.length,
    onChange: setParentId
  })),
  h(Field, { label: copyLabel }, h(SelectList, {
    label: copyLabel,
    options: [ { value: NONE, label: translate('None') }, ...sources.map((source) => ({ value: source.id, label: getConceptLabel(source) })) ],
    value: sourceId,
    disabled: !sources.length,
    onChange: setSourceId
  })),
  h('div', { class: 'ajs-dialog-buttons' },
    h('button', { type: 'submit', class: 'ajs-button ajs-button-primary' }, translate('Create')),
    h('button', { type: 'button', class: 'ajs-button', onClick: onCancel }, translate('Cancel'))
  ));
}

function Specialization(props) {
  const { specialization, model, service, newPropertyRef, onChooseImage, onCreateProperty, translate } = props;

  const [ isPicking, setPicking ] = useState(false),

        // the property just added: its value takes the focus
        [ newName, setNewName ] = useState(null),

        // the change that would replace values: { properties } or { parent }
        [ asked, setAsked ] = useState(null);

  const properties = getSpecializationProperties(specialization),
        hasImage = !!getPictoRef(specialization.type),
        ownProperties = getOwnProperties(specialization),
        parent = specialization.parentRef,
        parentImage = parent && getInheritedImage(parent),
        ownImage = specialization.imageRef,
        image = ownImage || parentImage,
        branch = getSpecializationBranch(model, specialization),
        parents = getSpecializations(model).filter((other) => other.type === specialization.type && !branch.includes(other));

  const getReplaced = (draft) => getDraftReplacedValues(model, { specialization, ...draft });

  const apply = (draft) => {
    setAsked(null);

    if (draft.properties) {
      service.setProperties(specialization, draft.properties);
    } else {
      service.setParent(specialization, draft.parent);
    }
  };

  const save = (draft) => getReplaced(draft).length ? setAsked(draft) : apply(draft);

  // the own ones only; a changed property of a parent becomes an own one
  const change = (property, attributes) => {
    const newProperty = { ...property, ...attributes };

    save({
      properties: ownProperties.some(({ name }) => name === property.name) ?
        ownProperties.map((other) => other.name === property.name ? newProperty : other) :
        ownProperties.concat(newProperty)
    });
  };

  const add = (name) => {
    setPicking(false);

    if (!properties.some((property) => property.name === name)) {
      const { type } = getPropertyUses(model).find((use) => use.name === name);

      setNewName(name);
      save({ properties: ownProperties.concat({ name, values: [ getInitialValue(type) ], locked: false }) });
    }
  };

  // created in the other window
  useEffect(() => {
    if (newPropertyRef.current) {
      add(newPropertyRef.current);
      newPropertyRef.current = null;
    }
  }, []);

  return h('div', { class: 'ajs-specialization-details' },
    h(NameField, { specialization, service, translate }),
    h(Field, { label: translate('Type') }, h('div', { class: 'ajs-specialization-type' },
      h(TypeIcon, { type: specialization.type }), getTypeName(specialization.type) || specialization.type
    )),
    h(Field, { label: translate('Parent') }, h(SelectList, {
      label: translate('Parent'),
      options: getParentOptions(parents, translate),
      value: (asked && asked.parent !== undefined ? asked.parent : parent)?.id || NONE,
      disabled: !parents.length || !!asked,
      onChange: (id) => save({ parent: parents.find((other) => other.id === id) || null })
    })),
    hasImage && h(Field, { label: translate('Image') }, h('div', { class: 'ajs-specialization-image' },
      image && h('img', { src: getImageUrl(image), alt: '' }),
      h('button', { type: 'button', class: 'ajs-button', title: translate('Open the image library'), onClick: onChooseImage },
        ownImage ? ownImage.name : translate('Choose an image…')),
      ownImage && h('button', {
        type: 'button',
        class: 'ajs-icon-button',
        title: translate(parentImage ? 'Use the image of the parent' : 'Use the icon of the type'),
        onClick: () => service.setImage(specialization, null)
      }, h(CloseIcon))
    )),
    h('div', { class: 'ajs-specialization-properties' },
      h('div', { class: 'bio-properties-panel-label' }, translate('Properties')),
      h('ul', null, properties.map((property) => h(PropertyRow, {
        key: property.name,
        property,
        isInherited: property.source !== specialization,

        // another value of the parent comes back with the bin
        isChanged: property.source === specialization && !!parent &&
          getSpecializationProperties(parent).some(({ name }) => name === property.name),
        isNew: property.name === newName,
        disabled: !!asked,
        onChange: (attributes) => change(property, attributes),
        onRemove: () => save({ properties: ownProperties.filter(({ name }) => name !== property.name) }),
        translate
      }))),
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
      onReplace: () => apply(asked),
      onCancel: () => setAsked(null),
      translate
    })
  );
}

function PropertyRow({ property, isInherited, isChanged, isNew, disabled, onChange, onRemove, translate }) {
  const { id, name, type, format, values, locked, source } = property,

        // by the parent: nothing to change here
        isFixed = isInherited && locked;

  const lockTitle = isFixed ? 'Locked by the specialization «{name}»' :
    locked ? 'Locked: the same value on all its objects. Click to unlock' :
      'Unlocked: each object can change its value. Click to lock';

  return h('li', { 'data-property': name, class: isInherited ? 'ajs-inherited' : undefined },
    h('span', { title: isInherited ? translate('{property}, from «{name}»', { property: name, name: source.name }) : name }, name),
    h('div', null, values.map((value, index) => h(PropertyValue, {
      key: type + index,
      id: 'ajs-specialization-' + id + '-' + index,
      label: name,
      type,
      format,
      value,
      readOnly: disabled || isFixed,
      isNew,
      onSave: (newValue) => onChange({ values: Object.assign(values.slice(), { [index]: newValue }) }),
      translate
    }))),
    h('button', {
      type: 'button',
      class: 'ajs-icon-button ajs-specialization-lock',
      title: translate(lockTitle, { name: source.name }),
      'aria-pressed': String(locked),
      disabled: disabled || isFixed,
      onClick: () => onChange({ locked: !locked })
    }, h(locked ? LockIcon : UnlockIcon)),
    !isInherited && h('button', {
      type: 'button',
      class: 'bio-properties-panel-remove-entry',
      title: translate(isChanged ?
        'Use the value of the parent again' :
        'Remove this property from the specialization: its objects keep it'),
      disabled,
      onClick: onRemove
    }, h(DeleteIcon))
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

/**
 * The rows of the tree on the screen: without the ones below a closed specialization, or the ones
 * whose name and type do not have the text of the filter. The parents of a match stay.
 *
 * @param {Array<{ specialization: ModdleElement, depth: number }>} tree see getSpecializationTree
 * @param {string} filter
 * @param {Set<ModdleElement>} closed ignored with a filter
 */
function getRows(tree, filter, closed) {
  const searched = normalize(filter.trim());

  const matches = tree.map(({ specialization }) => specialization).filter(({ name, type }) =>
    [ name, getTypeName(type) || type ].some((text) => normalize(text).includes(searched)));

  const shown = new Set(matches.flatMap((specialization) => [ specialization, ...getSpecializationParents(specialization) ]));

  return tree
    .filter(({ specialization }) => searched ?
      shown.has(specialization) :
      !getSpecializationParents(specialization).some((parent) => closed.has(parent)))
    .map((row) => ({
      ...row,
      hasChildren: tree.some(({ specialization }) => specialization.parentRef === row.specialization && (!searched || shown.has(specialization))),
      isOpen: !!searched || !closed.has(row.specialization)
    }));
}

function without(set, values) {
  return new Set([ ...set ].filter((value) => !values.includes(value)));
}

function getParentOptions(parents, translate) {
  return [ { value: NONE, label: translate('None') } ].concat(parents.slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ id, name }) => ({ value: id, label: name })));
}

// the elements or relationships of a type: the selected one, then by name
function getSources(model, type, selected) {
  return getElements(model).concat(getRelationships(model))
    .filter((concept) => concept.type === type)
    .sort((a, b) => (b === selected) - (a === selected) || getConceptLabel(a).localeCompare(getConceptLabel(b)));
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
