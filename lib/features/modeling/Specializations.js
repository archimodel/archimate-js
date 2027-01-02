import {
  ARCHIMODEL_PROPERTIES,
  ARCHIMODEL_PROPERTY,
  ARCHIMODEL_SPECIALIZATION,
  ARCHIMODEL_SPECIALIZATIONS
} from '../../metamodel/Concept';

import { newIdentifier } from '../../util/IdUtil';

import {
  addMissingProperties,
  getConceptSpecializations,
  getOwnProperties,
  getSpecializationBranch,
  getSpecializationProperties,
  getSpecializations,
  getSpecializedConcepts
} from '../../util/SpecializationUtil';

/**
 * The specializations of the model, see SpecializationUtil: create, change, remove, and give one to
 * an element or a relationship. Each call is undone in one step.
 */
export default function Specializations(canvas, commandStack, moddle) {
  this._canvas = canvas;
  this._commandStack = commandStack;
  this._moddle = moddle;
}

Specializations.$inject = [ 'canvas', 'commandStack', 'moddle' ];

/**
 * @param {string} type of its elements or relationships, e.g. 'ApplicationComponent'
 * @param {string} name not empty, nor the one of another specialization of this type
 *
 * @param {Object} [options]
 * @param {ModdleElement|null} [options.parent] a specialization of this type
 * @param {ModdleElement} [options.image]
 * @param {Array<Object>} [options.properties] see setProperties
 *
 * @return {ModdleElement}
 */
Specializations.prototype.add = function(type, name, options) {
  options = options || {};

  this._checkName(type, name);
  checkParent(type, options.parent);

  var model = this._getModel(),
      specialization = this._moddle.create(ARCHIMODEL_SPECIALIZATION, { name: name.trim(), type: type });

  specialization.identifier = newIdentifier(this._moddle.ids, specialization);

  if (options.parent) {
    specialization.parentRef = options.parent;
  }

  if (options.image) {
    specialization.imageRef = options.image;
  }

  if (options.properties && options.properties.length) {
    specialization.properties = this._createProperties(specialization, options.properties);
  }

  this._change({ changes: [ this._getListChange(model, getSpecializations(model).concat(specialization)) ] });

  return specialization;
};

/**
 * @param {ModdleElement} specialization
 * @param {string} name
 */
Specializations.prototype.rename = function(specialization, name) {
  this._checkName(specialization.type, name, specialization);
  this._update(specialization, 'name', name.trim());
};

/**
 * @param {ModdleElement} specialization
 * @param {ModdleElement|null} image of the library (see modeling.addImage); null: the one of its parent, or the icon of the type
 */
Specializations.prototype.setImage = function(specialization, image) {
  this._update(specialization, 'imageRef', image || undefined);
};

/**
 * Give a parent to a specialization, in place of the one it has: it has the properties and the image
 * of the new one, and not the ones of the old one any more. Its elements or relationships keep their
 * values, and get the missing properties and the locked values.
 *
 * @param {ModdleElement} specialization
 * @param {ModdleElement|null} parent of the same type, and not below the specialization
 */
Specializations.prototype.setParent = function(specialization, parent) {
  checkParent(specialization.type, parent);

  if (parent && getSpecializationBranch(this._getModel(), specialization).includes(parent)) {
    throw new Error('<' + parent.name + '> is below <' + specialization.name + '>');
  }

  this._changeProperties(
    { object: specialization, attribute: 'parentRef', value: parent || undefined },
    { specialization: specialization, parent: parent || null }
  );
};

/**
 * Replace the own properties of a specialization, without the ones that its parent gives (see
 * getOwnProperties). Its elements or relationships, and the ones of the specializations below it, get
 * the new properties and the locked values, and keep the other values.
 *
 * @param {ModdleElement} specialization
 * @param {Array<{ name: string, values: Array<string>, locked: boolean }>} properties defined in the model
 */
Specializations.prototype.setProperties = function(specialization, properties) {
  this._changeProperties(
    { object: specialization, attribute: 'properties', value: this._createProperties(specialization, properties) },
    { specialization: specialization, properties: properties }
  );
};

/**
 * Remove a specialization. Its elements or relationships keep their properties. The specializations
 * just below it go to its parent, and keep the properties and the image that it gave them.
 *
 * @param {ModdleElement} specialization
 */
Specializations.prototype.remove = function(specialization) {
  var self = this,
      model = this._getModel(),
      concepts = getSpecializedConcepts(model, specialization);

  function isOther(other) {
    return other !== specialization;
  }

  var children = getSpecializations(model).filter(function(other) {
    return isOther(other) && other.parentRef === specialization;
  });

  this._change({
    changes: children.flatMap(function(child) {
      return [
        { object: child, attribute: 'parentRef', value: isOther(specialization.parentRef) ? specialization.parentRef : undefined },
        { object: child, attribute: 'imageRef', value: child.imageRef || specialization.imageRef },
        { object: child, attribute: 'properties', value: self._createProperties(child, getKeptProperties(child, specialization)) }
      ];
    }).concat(concepts.map(function(concept) {
      return getRefsChange(concept, getConceptSpecializations(concept).filter(isOther));
    })).concat(this._getListChange(model, getSpecializations(model).filter(isOther))),
    concepts: concepts
  });
};

/**
 * Give a specialization to an element or a relationship, in place of the one it has: it gets the
 * properties it does not have, and the locked values.
 *
 * @param {ModdleElement} concept
 * @param {ModdleElement|null} specialization null: none; the properties stay
 */
Specializations.prototype.assign = function(concept, specialization) {
  if (specialization && specialization.type !== concept.type) {
    throw new Error('<' + specialization.name + '> is not a specialization of <' + concept.type + '>');
  }

  this._change({
    changes: [ getRefsChange(concept, specialization ? [ specialization ] : []) ],
    concepts: [ concept ],
    properties: specialization ? [ {
      concept: concept,
      properties: addMissingProperties(concept, getSpecializationProperties(specialization))
    } ] : []
  });
};

/**
 * Show or hide the name of the specialization on a node or a connexion.
 *
 * @param {djs.model.Base} element
 * @param {boolean} visible
 */
Specializations.prototype.setVisible = function(element, visible) {
  this._change({
    changes: [ { object: element.businessObject, attribute: 'showSpecialization', value: visible ? undefined : false } ],
    elements: [ element ]
  });
};

/**
 * @param {string} type
 * @param {string} name
 * @param {ModdleElement} [specialization] the one that is renamed
 *
 * @return {boolean} false for an empty name, or the one of another specialization of this type
 */
Specializations.prototype.canName = function(type, name, specialization) {
  var newName = (name || '').trim();

  return !!newName && !getSpecializations(this._getModel()).some(function(other) {
    return other !== specialization && other.type === type && other.name === newName;
  });
};

Specializations.prototype._checkName = function(type, name, specialization) {
  if (!this.canName(type, name, specialization)) {
    throw new Error('specialization <' + name + '>: empty or already used');
  }
};

Specializations.prototype._getModel = function() {
  return this._canvas.getRootElement().modelRef;
};

Specializations.prototype._update = function(specialization, attribute, value) {
  this._change({
    changes: [ { object: specialization, attribute: attribute, value: value } ],
    concepts: this._getBranchConcepts(specialization)
  });
};

// the elements or relationships of a specialization and of the ones below it
Specializations.prototype._getBranchConcepts = function(specialization) {
  var model = this._getModel();

  return Array.from(new Set(getSpecializationBranch(model, specialization).flatMap(function(other) {
    return getSpecializedConcepts(model, other);
  })));
};

/**
 * @param {{ object, attribute, value }} change
 * @param {Draft} draft the same change, see SpecializationUtil
 */
Specializations.prototype._changeProperties = function(change, draft) {
  var model = this._getModel(),
      concepts = this._getBranchConcepts(draft.specialization),
      added = new Map();

  getSpecializationBranch(model, draft.specialization).forEach(function(specialization) {
    var oldNames = getSpecializationProperties(specialization).map(function(property) {
      return property.name;
    });

    added.set(specialization, getSpecializationProperties(specialization, draft).filter(function(property) {
      return !oldNames.includes(property.name);
    }));
  });

  this._change({
    changes: [ change ],

    // another parent can give another image
    concepts: change.attribute === 'parentRef' ? concepts : [],
    properties: concepts.map(function(concept) {
      return {
        concept: concept,
        properties: addMissingProperties(concept, getConceptSpecializations(concept).flatMap(function(specialization) {
          return added.get(specialization) || [];
        }))
      };
    })
  });
};

Specializations.prototype._change = function(context) {
  this._commandStack.execute('specialization.change', context);
};

// a new list at each change; the file has no empty one
Specializations.prototype._getListChange = function(model, specializations) {
  var list;

  if (specializations.length) {
    list = this._moddle.create(ARCHIMODEL_SPECIALIZATIONS, { specialization: specializations });
    list.$parent = model;

    specializations.forEach(function(specialization) {
      specialization.$parent = list;
    });
  }

  return { object: model, attribute: 'specializations', value: list };
};

Specializations.prototype._createProperties = function(specialization, properties) {
  if (!properties.length) {
    return;
  }

  var moddle = this._moddle,
      definitions = this._getModel().propertyDefinitions.propertyDefinition,
      list = moddle.create(ARCHIMODEL_PROPERTIES);

  list.$parent = specialization;

  properties.forEach(function(property) {
    var definition = definitions.find(function(other) {
      return other.name === property.name;
    });

    if (!definition) {
      throw new Error('property <' + property.name + '> is not defined in the model');
    }

    property.values.forEach(function(value) {
      var item = moddle.create(ARCHIMODEL_PROPERTY, { propertyDefinitionRef: definition, value: value });

      if (property.locked) {
        item.locked = true;
      }

      item.$parent = list;
      list.get('property').push(item);
    });
  });

  return list;
};

function checkParent(type, parent) {
  if (parent && parent.type !== type) {
    throw new Error('<' + parent.name + '> is not a specialization of <' + type + '>');
  }
}

// the properties of a specialization when one of its parents is removed: its own, and the ones that
// this parent gave
function getKeptProperties(specialization, removed) {
  var own = getOwnProperties(specialization);

  var kept = getSpecializationProperties(specialization).filter(function(property) {
    return property.source === specialization || property.source === removed;
  });

  // the own ones that a parent further up locks
  return kept.concat(own.filter(function(property) {
    return !kept.some(function(other) {
      return other.name === property.name;
    });
  }));
}

function getRefsChange(concept, specializations) {
  return {
    object: concept,
    attribute: 'specializationRefs',
    value: specializations.length ? specializations : undefined
  };
}
