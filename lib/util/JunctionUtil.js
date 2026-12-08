import {
  RELATIONSHIP_JUNCTION_AND,
  RELATIONSHIP_JUNCTION_OR
} from '../metamodel/Concept';

import { CONNECTION_RELATIONSHIP } from './ModelUtil';

/**
 * Junctions (And, Or): an element of the model (exchange format) that joins
 * relationships of the same type. On a view, a junction is a small circle,
 * always at an end of a relationship.
 */

export const JUNCTION_TYPES = [ RELATIONSHIP_JUNCTION_AND, RELATIONSHIP_JUNCTION_OR ];

// the size of a junction on a view
export const JUNCTION_SIZE = 15;

// the width of the name of a junction, drawn under its circle
export const JUNCTION_LABEL_WIDTH = 100;

/**
 * @param {string} type
 *
 * @return {boolean}
 */
export function isJunctionType(type) {
  return JUNCTION_TYPES.indexOf(type) !== -1;
}

/**
 * @param {djs.model.Base} element
 *
 * @return {boolean} is the element a junction shape?
 */
export function isJunction(element) {
  return !!element && !element.waypoints && isJunctionType(element.type);
}

/**
 * @param {string} type 'AndJunction' or 'OrJunction'
 *
 * @return {string} the other junction type
 */
export function getOtherJunctionType(type) {
  return type === RELATIONSHIP_JUNCTION_AND ? RELATIONSHIP_JUNCTION_OR : RELATIONSHIP_JUNCTION_AND;
}

/**
 * Is the connection an ArchiMate relationship (not a line to a note) with a type?
 *
 * @param {djs.model.Connection} connection
 */
function isTypedRelationship(connection) {
  return connection.businessObject &&
    connection.businessObject.type === CONNECTION_RELATIONSHIP &&
    connection.type !== CONNECTION_RELATIONSHIP;
}

/**
 * @param {djs.model.Shape} junction
 *
 * @return {Array<djs.model.Connection>} the relationships attached to the junction, lines excluded
 */
export function getJunctionRelationships(junction) {
  return (junction.incoming || []).concat(junction.outgoing || []).filter(isTypedRelationship);
}

/**
 * All the relationships of a junction have the same type: the type of the first one.
 *
 * @param {djs.model.Shape} junction
 * @param {djs.model.Connection} [excluded] a connection not to count, e.g. the one being reconnected
 *
 * @return {string|undefined} e.g. 'Serving'
 */
export function getJunctionRelationshipType(junction, excluded) {
  var relationship = getJunctionRelationships(junction).filter(function(connection) {
    return connection !== excluded;
  })[0];

  return relationship && relationship.type;
}

/**
 * Does the connection have a junction at one of its ends?
 *
 * @param {djs.model.Connection} connection
 */
export function isJunctionConnection(connection) {
  return isJunction(connection.source) || isJunction(connection.target);
}
