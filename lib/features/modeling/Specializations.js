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
 * @return {ModdleElement}
 */
Specializations.prototype.add = function(type, name) {
  this._checkName(type, name);

  var model = this._getModel(),
      specialization = this._moddle.create(ARCHIMODEL_SPECIALIZATION, { name: name.trim(), type: type });

  specialization.identifier = newIdentifier(this._moddle.ids, specialization);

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
 * @param {ModdleElement|null} image of the library (see modeling.addImage); null: the icon of the type
 */
Specializations.prototype.setImage = function(specialization, image) {
  this._update(specialization, 'imageRef', image || undefined);
};

/**
 * Replace the properties of a specialization. Its elements or relationships get the new ones and the
 * locked values, and keep the other values.
 *
 * @param {ModdleElement} specialization
 * @param {Array<{ name: string, values: Array<string>, locked: boolean }>} properties defined in the model
 */
Specializations.prototype.setProperties = function(specialization, properties) {
  var model = this._getModel(),
      concepts = getSpecializedConcepts(model, specialization),
      oldNames = getSpecializationProperties(specialization).map(function(property) {
        return property.name;
      });

  var added = properties.filter(function(property) {
    return !oldNames.includes(property.name);
  });

  this._change({
    changes: [ { object: specialization, attribute: 'properties', value: this._createProperties(specialization, properties) } ],
    properties: concepts.map(function(concept) {
      return { concept: concept, properties: addMissingProperties(concept, added) };
    })
  });
};

/**
 * Remove a specialization. Its elements or relationships keep their properties.
 *
 * @param {ModdleElement} specialization
 */
Specializations.prototype.remove = function(specialization) {
  var model = this._getModel(),
      concepts = getSpecializedConcepts(model, specialization);

  function isOther(other) {
    return other !== specialization;
  }

  this._change({
    changes: concepts.map(function(concept) {
      return getRefsChange(concept, getConceptSpecializations(concept).filter(isOther));
    }).concat(this._getListChange(model, getSpecializations(model).filter(isOther))),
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
    concepts: getSpecializedConcepts(this._getModel(), specialization)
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

function getRefsChange(concept, specializations) {
  return {
    object: concept,
    attribute: 'specializationRefs',
    value: specializations.length ? specializations : undefined
  };
}
