import { h } from '@bpmn-io/properties-panel/preact';
import { useContext, useEffect, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { EventContext } from '@bpmn-io/properties-panel';

import { getPropertyNames, getPropertyUses, getPropertyValues } from '../../util/ModelUtil';
import { getInitialValue } from '../../util/PropertyValueUtil';
import { getLockedProperties } from '../../util/SpecializationUtil';

import PropertiesList from './PropertiesList';
import { openPropertiesManager } from './PropertiesManager';
import PropertyItem from './PropertyItem';
import PropertyPicker from './PropertyPicker';

/**
 * The properties of the model, a view, an element or a relationship. A property with several
 * values is repeated in the exchange format, and shown once.
 *
 * The properties are defined for the whole model in the PropertiesManager: here, one of them is
 * chosen and gets its values.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {ModdleElement} props.concept
 * @param {ModdleElement} props.model
 * @param {Modeling} [props.modeling] without it, the properties are read-only
 * @param {Function} props.translate
 */
export default function PropertiesGroup(props) {
  const { id, label, concept, model, modeling, translate, element } = props;

  const { eventBus } = useContext(EventContext);

  const [ isPicking, setPicking ] = useState(false),
        [ openRows, setOpenRows ] = useState({}),

        // the name of the property just added, until it is drawn
        [ newName, setNewName ] = useState(null);

  const properties = getPropertyValues(concept),
        locked = getLockedProperties(concept),
        pickerId = 'bio-properties-panel-' + id + '-picker';

  const getKey = (property) => property.id || property.name,
        isOpen = (property) => openRows[getKey(property)] || property.name === newName,
        setOpen = (property, open) => setOpenRows((rows) => ({ ...rows, [getKey(property)]: open }));

  // the property just added is drawn open, with the focus, and stays open
  useEffect(() => {
    const property = properties.find(({ name }) => name === newName);

    if (property) {
      setOpen(property, true);
      setNewName(null);
    }
  }, [ newName, properties.length ]);

  const save = (newProperties) => {
    modeling.updateConceptProperties(concept, newProperties.flatMap(
      ({ name, values }) => values.map((value) => ({ name, value }))
    ));
  };

  const choose = (name) => {
    const property = properties.find((other) => other.name === name);

    setPicking(false);

    if (property) {
      return setOpen(property, true);
    }

    const { type } = getPropertyUses(model).find((use) => use.name === name);

    setNewName(name);
    save(properties.concat({ name, values: [ getInitialValue(type) ] }));
  };

  // defined in the manager, then added to this object
  const create = (name) => {
    setPicking(false);
    openPropertiesManager(eventBus, { element, newName: name, concept, onCreate: setNewName });
  };

  const items = properties.map((property) => h(PropertyItem, {
    key: getKey(property),
    id: id + '-' + getKey(property),
    property,
    isNew: property.name === newName,
    open: isOpen(property),
    onToggle: () => setOpen(property, !isOpen(property)),
    readOnly: !modeling || locked.has(property.name),
    lockedBy: locked.get(property.name)?.specialization.name,
    onChange: (values) => save(properties.map((other) => other === property ? { ...property, values } : other)),
    onRemove: () => save(properties.filter((other) => other !== property)),
    translate
  }));

  if (isPicking) {
    items.push(h(PropertyPicker, {
      key: 'picker',
      id: pickerId,
      names: getPropertyNames(model),
      usedNames: properties.map(({ name }) => name),
      onChoose: choose,
      onCreate: create,
      onClose: () => setPicking(false),
      translate
    }));
  }

  return h(PropertiesList, {
    id,
    label,
    items,
    count: properties.length,
    translate,
    onAdd: modeling && (() => setPicking(true)),
    onManage: modeling && ((button) => openPropertiesManager(eventBus, { element, sourceElement: button }))
  });
}
