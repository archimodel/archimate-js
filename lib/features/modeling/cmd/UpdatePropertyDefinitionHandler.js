import { getPropertyType, getTypeAttributes, isPropertyFormat, isPropertyType } from '../../../metamodel/PropertyTypes';
import { getPropertyNames, getPropertyUses } from '../../../util/ModelUtil';

/**
 * Change a property in the whole model: its name, its type, its format, or remove it with all its values.
 *
 * Context:
 *   - name: the name of the property
 *   - newName: its new name
 *   - newType: its new type, see PropertyTypes; the values stay as they are
 *   - newFormat: its new format
 *   - remove: true to remove it
 */
export default function UpdatePropertyDefinitionHandler(canvas) {
  this._canvas = canvas;
}

UpdatePropertyDefinitionHandler.$inject = [ 'canvas' ];

UpdatePropertyDefinitionHandler.prototype.canExecute = function(context) {
  var model = this._canvas.getRootElement().modelRef,
      use = findUse(model, context.name);

  if (!use) {
    return false;
  }

  // a boolean has one value
  if ('newType' in context) {
    return isPropertyType(context.newType) && (context.newType !== 'boolean' || !use.multivalued.length);
  }

  if ('newFormat' in context) {
    return isPropertyFormat(use.type, context.newFormat);
  }

  // a new name is not empty, nor the one of another property
  if ('newName' in context) {
    return !!context.newName && !getPropertyNames(model).includes(context.newName);
  }

  return !!context.remove;
};

UpdatePropertyDefinitionHandler.prototype.execute = function(context) {
  var model = context.model = context.model || this._canvas.getRootElement().modelRef,
      changes = context.changes = [];

  // an undefined value removes the attribute
  function change(object, attribute, value) {
    changes.push({ object: object, attribute: attribute, oldValue: object[attribute] });
    setAttribute(object, attribute, value);
  }

  var use = findUse(model, context.name);

  if (!use) {
    return [];
  }

  // the values refer to the definition: they follow
  use.definitions.forEach(function(definition) {
    if (context.newName) {
      change(definition, 'name', context.newName);
    }

    if (context.newType || context.newFormat) {
      var attributes = getTypeAttributes(context.newType || getPropertyType(definition), context.newFormat);

      change(definition, 'type', attributes.type);
      change(definition, 'dataType', attributes.dataType);
      change(definition, 'format', attributes.format);
    }
  });

  if (!context.remove) {
    return [];
  }

  use.concepts.forEach(function(concept) {
    removeFrom(concept, 'properties', 'property', function(property) {
      return use.definitions.includes(property.propertyDefinitionRef);
    });
  });

  removeFrom(model, 'propertyDefinitions', 'propertyDefinition', function(definition) {
    return use.definitions.includes(definition);
  });

  // the exchange format has no empty list
  function removeFrom(owner, listName, itemName, isRemoved) {
    var list = owner[listName],
        items = list[itemName].filter(function(item) {
          return !isRemoved(item);
        });

    if (items.length) {
      change(list, itemName, items);
    } else {
      change(owner, listName, undefined);
    }
  }

  return [];
};

UpdatePropertyDefinitionHandler.prototype.revert = function(context) {
  context.changes.slice().reverse().forEach(function(change) {
    setAttribute(change.object, change.attribute, change.oldValue);
  });

  return [];
};

function findUse(model, name) {
  return getPropertyUses(model).find(function(use) {
    return use.name === name;
  });
}

function setAttribute(object, attribute, value) {
  if (value === undefined) {
    delete object[attribute];
  } else {
    object[attribute] = value;
  }
}
