import {
  is
} from '../util/ModelUtil';

import {
  ARCHIMATE_BENDPOINT,
  ARCHIMATE_ELEMENTS,
  ARCHIMATE_IDOBJECT,
  ARCHIMATE_RELATIONSHIPS,
  toModdleType
} from '../metamodel/Concept';

/**
 * Creates the moddle objects of an ArchiMate model (exchange format), with an identifier.
 */
export default function ArchimateFactory(moddle) {
  this._moddle = moddle;
}

ArchimateFactory.$inject = [ 'moddle' ];

ArchimateFactory.prototype._needsId = function(element) {
  return is(element, ARCHIMATE_IDOBJECT);
};

ArchimateFactory.prototype._ensureId = function(element) {

  // identifiers are xs:ID: they must not start with a digit
  var prefix = 'id-';

  if (!element.identifier && this._needsId(element)) {
    element.identifier = this._moddle.ids.nextPrefixed(prefix, element);
  }
};

/**
 * @param {string} type moddle type, e.g. 'archimate:BusinessActor'
 * @param {Object} [attrs]
 *
 * @return {ModdleElement}
 */
ArchimateFactory.prototype.create = function(type, attrs) {
  var element = this._moddle.create(type, attrs || {});

  this._ensureId(element);

  return element;
};

/**
 * Create a model element (<element xsi:type="...">).
 *
 * @param {string} elementType ArchiMate element type, e.g. 'BusinessActor'
 * @param {Object} [attrs]
 */
ArchimateFactory.prototype.createElement = function(elementType, attrs) {
  return this.create(toModdleType(elementType), attrs);
};

/**
 * Create a model relationship (<relationship xsi:type="...">).
 *
 * @param {string} relationshipType ArchiMate relationship type, e.g. 'Assignment'
 * @param {Object} [attrs]
 */
ArchimateFactory.prototype.createRelationship = function(relationshipType, attrs) {
  return this.create(toModdleType(relationshipType), attrs);
};

/**
 * Create a view node (<node xsi:type="...">).
 *
 * @param {string} nodeType 'Element', 'Label' or 'Container'
 * @param {Object} [attrs]
 */
ArchimateFactory.prototype.createNode = function(nodeType, attrs) {
  return this.create(toModdleType(nodeType), attrs);
};

/**
 * Create a view connection (<connection xsi:type="...">).
 *
 * @param {string} connectionType 'Relationship' or 'Line'
 * @param {Object} [attrs]
 */
ArchimateFactory.prototype.createConnection = function(connectionType, attrs) {
  return this.create(toModdleType(connectionType), attrs);
};

/**
 * Create the <bendpoint> list of a connection from its diagram-js waypoints:
 * the first and the last waypoints are the docking points on the source and
 * the target, they are not bendpoints.
 *
 * @param {Array<Point>} waypoints
 *
 * @return {Array<ModdleElement>}
 */
ArchimateFactory.prototype.createBendpoints = function(waypoints) {
  var self = this;

  return (waypoints || []).slice(1, -1).map(function(waypoint) {
    // coordinates are xs:nonNegativeInteger (negative ones are shifted when saving)
    return self.create(ARCHIMATE_BENDPOINT, {
      x: Math.round(waypoint.x),
      y: Math.round(waypoint.y)
    });
  });
};

/**
 * Add an element to <elements> of the model, creating <elements> if needed.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} element
 */
ArchimateFactory.prototype.addElement = function(model, element) {
  if (!model.elements) {
    model.elements = this.create(ARCHIMATE_ELEMENTS);
    model.elements.$parent = model;
  }

  addOnce(model.elements.get('element'), element);
  element.$parent = model.elements;
};

/**
 * Add a relationship to <relationships> of the model, creating <relationships> if needed.
 *
 * @param {ModdleElement} model
 * @param {ModdleElement} relationship
 */
ArchimateFactory.prototype.addRelationship = function(model, relationship) {
  if (!model.relationships) {
    model.relationships = this.create(ARCHIMATE_RELATIONSHIPS);
    model.relationships.$parent = model;
  }

  addOnce(model.relationships.get('relationship'), relationship);
  relationship.$parent = model.relationships;
};

function addOnce(collection, object) {
  if (collection.indexOf(object) === -1) {
    collection.push(object);
  }
}
