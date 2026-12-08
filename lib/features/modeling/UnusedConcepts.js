import { is } from '../../util/ModelUtil';
import { isJunction } from '../../util/JunctionUtil';
import { getUnused } from '../../util/UsageUtil';
import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../metamodel/Concept';

/**
 * Fired when removing nodes or connexions, or Set Element Reference, leaves elements
 * or relationships shown in no view, and the model has no choice saved (am:unusedConcepts).
 * A listener that returns true answers later: answer(remove, remember).
 * Without such a listener, they are kept.
 */
export var UNUSED_CONCEPTS_EVENT = 'unusedConcepts.ask';

/** am:unusedConcepts of <model>: what to do with them, without asking */
export var UNUSED_REMOVE = 'remove';
export var UNUSED_KEEP = 'keep';

/**
 * What happens to the elements and relationships no view shows any more, after the user
 * removes nodes or connexions, or changes the element of a node (Set Element Reference):
 * removed or kept, as the model says, or as the user answers.
 */
export default function UnusedConcepts(eventBus, canvas, modeling) {
  this._eventBus = eventBus;
  this._canvas = canvas;
  this._modeling = modeling;
}

UnusedConcepts.$inject = [ 'eventBus', 'canvas', 'modeling' ];

UnusedConcepts.prototype._getModel = function() {
  return this._canvas.getRootElement().modelRef;
};

/**
 * @return {string|undefined} 'remove', 'keep', or undefined: ask
 */
UnusedConcepts.prototype.getPolicy = function() {
  var model = this._getModel();

  return model && model.unusedConcepts;
};

/**
 * Remove nodes and connexions chosen by the user.
 *
 * @param {Array<djs.model.Base>} elements
 */
UnusedConcepts.prototype.removeElements = function(elements) {
  var modeling = this._modeling,
      removed = getRemoved(elements, this._canvas),
      unused = getUnused(this._getModel(), getConcepts(removed), getViewElements(removed));

  this._decide(unused, function(removeUnused, policy) {
    modeling.removeElementsAndUnused(elements, { removeUnused: removeUnused, policy: policy });
  });
};

/**
 * Set Element Reference: the node shows another element, its connexions follow.
 *
 * @param {djs.model.Shape} shape
 * @param {ModdleElement} newElementRef
 */
UnusedConcepts.prototype.setElementRef = function(shape, newElementRef) {
  var modeling = this._modeling,
      changed = getChangedConnections(shape),
      excluded = getViewElements([ shape ].concat(changed)),
      candidates = [ shape.businessObject.elementRef ].concat(changed.map(function(connection) {
        return connection.businessObject.relationshipRef;
      })),
      unused = getUnused(this._getModel(), candidates.filter(Boolean), excluded);

  this._decide(unused, function(removeUnused, policy) {
    modeling.setElementRef(shape, newElementRef, { removeUnused: removeUnused, policy: policy });
  });
};

UnusedConcepts.prototype._decide = function(unused, done) {
  if (!unused.elements.length && !unused.relationships.length) {
    return done(false);
  }

  var policy = this.getPolicy();

  if (policy === UNUSED_REMOVE || policy === UNUSED_KEEP) {
    return done(policy === UNUSED_REMOVE);
  }

  var answered = false;

  var handled = this._eventBus.fire(UNUSED_CONCEPTS_EVENT, {
    elements: unused.elements,
    relationships: unused.relationships,
    answer: function(remove, remember) {
      if (answered) {
        return;
      }

      answered = true;
      done(!!remove, remember ? (remove ? UNUSED_REMOVE : UNUSED_KEEP) : undefined);
    }
  });

  // nobody asks the user: they are kept
  if (handled !== true && !answered) {
    answered = true;
    done(false);
  }
};

// helpers //////////////////////

/**
 * The shapes and connexions that go with the given ones: their connexions, their nested
 * nodes, and the junctions left without relationship.
 */
export function getRemoved(elements, canvas) {
  var removed = [];

  function visit(element) {
    if (!element || removed.indexOf(element) !== -1) {
      return;
    }

    removed.push(element);

    (element.incoming || []).forEach(visit);
    (element.outgoing || []).forEach(visit);
    (element.children || []).forEach(visit);
    (element.attachers || []).forEach(visit);
  }

  elements.forEach(visit);

  // a junction left without relationship goes too (JunctionBehavior)
  var added = true;

  while (added) {
    added = false;

    removed.slice().forEach(function(element) {
      [ element.source, element.target ].forEach(function(end) {
        if (end && isJunction(end) && removed.indexOf(end) === -1 &&
            end.incoming.concat(end.outgoing).every(function(connection) {
              return removed.indexOf(connection) !== -1;
            })) {
          visit(end);
          added = true;
        }
      });
    });
  }

  return removed.filter(function(element) {
    return element !== canvas.getRootElement();
  });
}

/**
 * The connexions of a node that show a relationship of its element, and the connexions
 * attached to them: their relationship changes with the element.
 */
export function getChangedConnections(shape) {
  var changed = [];

  function visit(element) {
    (element.incoming || []).concat(element.outgoing || []).forEach(function(connection) {
      if (changed.indexOf(connection) === -1 && is(connection.businessObject, ARCHIMATE_CONNECTION) &&
          connection.businessObject.relationshipRef) {
        changed.push(connection);
        visit(connection);
      }
    });
  }

  visit(shape);

  return changed;
}

function getConcepts(elements) {
  var concepts = [];

  elements.forEach(function(element) {
    var viewElement = element.businessObject,
        concept = is(viewElement, ARCHIMATE_NODE) ? viewElement.elementRef :
          is(viewElement, ARCHIMATE_CONNECTION) ? viewElement.relationshipRef : null;

    if (concept && concepts.indexOf(concept) === -1) {
      concepts.push(concept);
    }
  });

  return concepts;
}

function getViewElements(elements) {
  return new Set(elements.map(function(element) {
    return element.businessObject;
  }).filter(Boolean));
}
