/**
 * am:unusedConcepts of <model>: 'remove' or 'keep' the elements and relationships
 * no view shows any more, without asking; undefined: ask.
 *
 * context: { policy }
 */
export default function SetUnusedConceptsHandler(canvas) {
  this._canvas = canvas;
}

SetUnusedConceptsHandler.$inject = [ 'canvas' ];

SetUnusedConceptsHandler.prototype.execute = function(context) {
  var model = this._canvas.getRootElement().modelRef;

  context.model = model;
  context.oldPolicy = model.unusedConcepts;

  set(model, context.policy);

  return [];
};

SetUnusedConceptsHandler.prototype.revert = function(context) {
  set(context.model, context.oldPolicy);

  return [];
};

function set(model, policy) {
  if (policy) {
    model.unusedConcepts = policy;
  } else {
    delete model.unusedConcepts;
  }
}
