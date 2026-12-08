import inherits from 'inherits-browser';

import {
  is, isAny, getElementRef, VIEW, NOTE, NODE_ELEMENT, CONNECTION_RELATIONSHIP, CONNECTION_LINE } from '../../util/ModelUtil';

import { isRelationshipAllowed } from '../../util/RelationshipUtil';

import { isLabel } from '../../util/LabelUtil';

import { isJunction, getJunctionRelationships, getJunctionRelationshipType } from '../../util/JunctionUtil';

import RuleProvider from 'diagram-js/lib/features/rules/RuleProvider';

import { logger } from "../../util/Logger";
import { ARCHIMATE_CONNECTION, ARCHIMATE_ELEMENT, ARCHIMATE_ELEMENTS, ARCHIMATE_NODE } from '../../metamodel/Concept';

/**
 * Archimate specific modeling rule
 */
export default function ArchimateRules(eventBus) {
  RuleProvider.call(this, eventBus);
}

inherits(ArchimateRules, RuleProvider);

ArchimateRules.$inject = [ 'eventBus' ];

ArchimateRules.prototype.init = function() {

  this.addRule('connection.create', function(context) {
    var source = context.source,
        target = context.target;

    return canConnect(source, target);
  });

  this.addRule('connection.reconnect', function(context) {
    var connection = context.connection,
        source = context.source,
        target = context.target;

    return canConnect(source, target, connection);
  });

  this.addRule('connection.updateWaypoints', function(context) {
    const connection = context.connection;

    return {
      type: connection.type,
      businessObject: connection.businessObject
    };
  });

  this.addRule('shape.resize', function(context) {

    var shape = context.shape,
        newBounds = context.newBounds;

    return canResize(shape, newBounds);
  });

  this.addRule('elements.create', function(context) {
    var elements = context.elements,
        position = context.position,
        target = context.target;

    var allowed = elements.map(function(element) {
      if (element.host) {
        return canAttach(element, element.host, null, position);
      }

      return canCreate(element, target, null, position);
    });

    // one element created on a node: 'attach', it is nested in it
    if (allowed.length === 1) {
      return allowed[0];
    }

    return allowed.every(Boolean);
  });

  this.addRule('elements.move', function(context) {

    var target = context.target,
        shapes = context.shapes,
        position = context.position;

    return canAttach(shapes, target, null, position) ||
           canMove(shapes, target, position);
  });

  this.addRule('shape.create', function(context) {
    return canCreate(
      context.shape,
      context.target,
      context.source,
      context.position
    );
  });

  this.addRule('shape.attach', function(context) {

    return canAttach(
      context.shape,
      context.target,
      null,
      context.position
    );
  });

  this.addRule('element.copy', function(context) {
    var element = context.element,
        elements = context.elements;

    return canCopy(elements, element);
  });
};

ArchimateRules.prototype.canMove = canMove;

ArchimateRules.prototype.canAttach = canAttach;

ArchimateRules.prototype.canDrop = canDrop;

ArchimateRules.prototype.canCreate = canCreate;

ArchimateRules.prototype.canReplace = canReplace;

ArchimateRules.prototype.canResize = canResize;

ArchimateRules.prototype.canCopy = canCopy;

ArchimateRules.prototype.canConnect = canConnect;

/**
 * Utility functions for rule checking
 */

function isSame(a, b) {
  return a === b;
}

function getParents(element) {

  var parents = [];

  while (element) {
    element = element.parent;

    if (element) {
      parents.push(element);
    }
  }

  return parents;
}

function isParent(possibleParent, element) {
  var allParents = getParents(element);
  return allParents.indexOf(possibleParent) !== -1;
}

function isGroup(element) {
  var elementRef = getElementRef(element);
  return is(elementRef, 'archimate:Group') && !element.labelTarget;
}

/**
 * Can an element be dropped into the target element
 *
 * @return {Boolean}
 */
function canDrop(element, target) {

  // can move labels
  if (isLabel(element) || isGroup(element)) {
    return true;
  }


  // drop elements onto board

  if (is(getElementRef(element), ARCHIMATE_ELEMENT) && is(getElementRef(target), ARCHIMATE_ELEMENTS)) {
    return true;
  }

  return false;
}

function canReplace(elements, target) {

  if (!target) {
    return false;
  }

  return true;
}


function canAttach(elements, target) {
logger.log(target);

  if (!Array.isArray(elements)) {
    elements = [ elements ];
  }

  // only (re-)attach one element at a time
  if (elements.length !== 1) {
    return false;
  }

  var element = elements[0];

  // do not attach labels
  if (isLabel(element)) {
    return false;
  }

  if (target && target.type === NOTE) {
    return false;
  }

  // a junction stays on the view, it is not nested in an element
  if (isJunction(element) && target && target.type !== VIEW) {
    return false;
  }

  return 'attach';
}


/**
 * Can elements be moved together (one element is attached by canAttach):
 * on the view, they leave the elements they were nested in;
 * on the element they are all nested in, they stay nested ('attach' keeps their host,
 * diagram-js attaches only one element at a time). Not onto another element.
 */
function canMove(elements, target) {

  // allow default move check to start move operation
  if (!target) {
    return true;
  }

  if (target.type === VIEW) {
    return true;
  }

  // connections and labels follow the shapes
  var shapes = elements.filter(function(element) {
    return !element.waypoints && !isLabel(element);
  });

  if (shapes.length && shapes.every(function(shape) { return shape.host === target; })) {
    return 'attach';
  }

  return false;
}

function canCreate(shape, target, source, position) {

  if (!target) {
    return false;
  }

  if (isLabel(shape) || isGroup(shape)) {
    return true;
  }

  if (isSame(source, target)) {
    return false;
  }

  // ensure we do not drop the element
  // into source
  if (source && isParent(source, target)) {
    return false;
  }

  // created on a node: nested in it, as when an element is moved into it
  if (target.type !== VIEW && is(target.businessObject, ARCHIMATE_NODE)) {
    return canAttach(shape, target);
  }

  return canDrop(shape, target, position);
}

function canResize(shape, newBounds) {

  // a junction has a fixed size
  if (isJunction(shape)) {
    return false;
  }

  
  if (isAny(shape.businessObject, [ ARCHIMATE_NODE ])) {
    return !newBounds || (newBounds.width >= 5 && newBounds.height >= 5);
  }

  if (is(shape, 'archimate:Group')) {
    return true;
  }

  if (is(shape, 'archimate:Image')) {
    return true;
  }

  return false;
}

function canCopy(elements, element) {
  return false;
}

function canConnect(source, target, connection) {
  logger.log({source, target, connection});

  if (!source || !target ) {
    return false;
  }

  if (source.type === VIEW || target.type === VIEW) {
    return false;
  }

  if (isJunction(source) || isJunction(target)) {
    return canConnectJunction(source, target, connection);
  }

  if (source.businessObject.type === NODE_ELEMENT) { //is(source.businessObject, ARCHIMATE_NODE)) {
    if (target.businessObject.type === NODE_ELEMENT) { //is(target.businessObject, ARCHIMATE_NODE)) {
      // connection.reconnect call
      if (connection) {
        if (isRelationshipAllowed(source.type, target.type, connection.type)) {
          return { type: connection.type};
        } else {
          return false;
        }
      } else {
        return { type: CONNECTION_RELATIONSHIP };
      }
    }
    if (is(target.businessObject, ARCHIMATE_CONNECTION)) { //target.businessObject.type === CONNECTION_RELATIONSHIP) {
      if (connection && connection.type !== 'Association') {
        return false;
      }
      return { type: 'Association' };
    }
    if (target.type === NOTE) {
      return { type: CONNECTION_LINE };
    }
  }
  if (is(source.businessObject, ARCHIMATE_CONNECTION)) {
    if (target.businessObject.type === NODE_ELEMENT) { //is(target.businessObject, ARCHIMATE_NODE)) {
      if (connection && connection.type !== 'Association') {
        return false;
      }
      return { type: 'Association' };
    }
    if (target.type === NOTE) {
      return { type: CONNECTION_LINE };
    }
  }

  if (source.type === NOTE) {
    if (is(target.businessObject, ARCHIMATE_NODE)) { // if (is(target.businessObject, ARCHIMATE_NODE) || target.type === NOTE)) {
      return { type: CONNECTION_LINE };
    }
  }

  return false;

}

/**
 * A relationship from or to a junction has the type of the other relationships
 * of the junction. It is allowed if a relationship of this type is allowed
 * between the elements it joins: the sources of the junction and the new target,
 * or the new source and the targets of the junction.
 * Two junctions connect if their relationships have the same type.
 * A junction connects to a relationship with an association, if its relationships are associations.
 * A note connects to a junction with a line.
 */
function canConnectJunction(source, target, connection) {

  if (isJunction(source) && isJunction(target)) {
    return canConnectJunctions(source, target, connection);
  }

  var junction = isJunction(source) ? source : target,
      other = junction === source ? target : source;

  if (other.type === NOTE) {
    return { type: CONNECTION_LINE };
  }

  var type = getJunctionRelationshipType(junction, connection);

  if (is(other.businessObject, ARCHIMATE_CONNECTION)) {
    return other.businessObject.type === CONNECTION_RELATIONSHIP && type === 'Association' &&
      (!connection || connection.type === type) ? { type: type } : false;
  }

  if (!other.businessObject || other.businessObject.type !== NODE_ELEMENT) {
    return false;
  }

  if (!type || (connection && connection.type !== type)) {
    return false;
  }

  var allowed = getJunctionRelationships(junction).every(function(relationship) {
    if (relationship === connection) {
      return true;
    }

    // the new relationship goes out of the junction: check from the sources of the junction
    if (junction === source && relationship.target === junction) {
      return isJunction(relationship.source) || isRelationshipAllowed(relationship.source.type, other.type, type);
    }

    // the new relationship comes into the junction: check to the targets of the junction
    if (junction === target && relationship.source === junction) {
      return isJunction(relationship.target) || isRelationshipAllowed(other.type, relationship.target.type, type);
    }

    return true;
  });

  return allowed ? { type: type } : false;
}

function canConnectJunctions(source, target, connection) {
  var sourceType = getJunctionRelationshipType(source, connection),
      targetType = getJunctionRelationshipType(target, connection),
      type = sourceType || targetType;

  if (!type || (sourceType && targetType && sourceType !== targetType) || (connection && connection.type !== type)) {
    return false;
  }

  return { type: type };
}
