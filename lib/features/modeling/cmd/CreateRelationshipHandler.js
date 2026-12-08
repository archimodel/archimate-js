import { remove as collectionRemove } from 'diagram-js/lib/util/Collections';

import { getRelationships } from '../../../util/ModelUtil';

/**
 * Add a relationship to the model, without a connexion: e.g. the one a nesting shows.
 *
 * context: { type, source, target } (source and target: elements of the model)
 */
export default function CreateRelationshipHandler(canvas, archimateFactory) {
  this._canvas = canvas;
  this._archimateFactory = archimateFactory;
}

CreateRelationshipHandler.$inject = [ 'canvas', 'archimateFactory' ];

CreateRelationshipHandler.prototype.execute = function(context) {
  var model = this._canvas.getRootElement().modelRef;

  var relationship = context.relationship || this._archimateFactory.createRelationship(context.type);

  relationship.source = context.source;
  relationship.target = context.target;

  this._archimateFactory.addRelationship(model, relationship);

  context.relationship = relationship;
  context.model = model;

  return [];
};

CreateRelationshipHandler.prototype.revert = function(context) {
  collectionRemove(getRelationships(context.model), context.relationship);

  return [];
};
