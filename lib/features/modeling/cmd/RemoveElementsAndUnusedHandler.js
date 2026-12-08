import { getRemoved } from '../UnusedConcepts';
import { getUnused } from '../../../util/UsageUtil';
import { is } from '../../../util/ModelUtil';
import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../../metamodel/Concept';

/**
 * Remove nodes and connexions; with removeUnused, the elements and relationships
 * no view shows any more leave the model too. With policy, the model keeps the choice
 * (am:unusedConcepts). One command: one undo.
 *
 * context: { elements, removeUnused, policy }
 */
export default function RemoveElementsAndUnusedHandler(modeling, canvas) {
  this._modeling = modeling;
  this._canvas = canvas;
}

RemoveElementsAndUnusedHandler.$inject = [ 'modeling', 'canvas' ];

RemoveElementsAndUnusedHandler.prototype.preExecute = function(context) {
  var modeling = this._modeling;

  if (context.policy) {
    modeling.setUnusedConceptsPolicy(context.policy);
  }

  // the concepts shown by what goes: some may be left unused
  context.candidates = [];

  getRemoved(context.elements, this._canvas).forEach(function(element) {
    var viewElement = element.businessObject,
        concept = is(viewElement, ARCHIMATE_NODE) ? viewElement.elementRef :
          is(viewElement, ARCHIMATE_CONNECTION) ? viewElement.relationshipRef : null;

    if (concept) {
      context.candidates.push(concept);
    }
  });

  modeling.removeElements(context.elements.slice());
};

RemoveElementsAndUnusedHandler.prototype.execute = function() {
  return [];
};

RemoveElementsAndUnusedHandler.prototype.revert = function() {
  return [];
};

RemoveElementsAndUnusedHandler.prototype.postExecute = function(context) {
  if (!context.removeUnused) {
    return;
  }

  var unused = getUnused(this._canvas.getRootElement().modelRef, context.candidates);
  var concepts = unused.elements.concat(unused.relationships);

  if (concepts.length) {
    this._modeling.removeConcepts(concepts);
  }
};
