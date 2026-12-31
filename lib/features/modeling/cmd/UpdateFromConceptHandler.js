import { getConcept } from '../../../util/ConceptUtil';

// the attribute of a relationship that its connexions keep as typeOption, for the rendering
var TYPE_OPTIONS = {
  Access: 'accessType',
  Association: 'isDirected',
  Influence: 'modifier'
};

/**
 * Draw a node or a connexion with the type of its element or relationship, that was changed from
 * another node or connexion.
 *
 * Context: { connection } or { shape }
 */
export default function UpdateFromConceptHandler() {}

UpdateFromConceptHandler.prototype.execute = function(context) {
  var element = context.connection || context.shape,
      concept = getConcept(element);

  context.oldAttrs = { type: element.type, typeOption: element.typeOption };

  element.type = concept.type;

  if (context.connection) {
    element.typeOption = TYPE_OPTIONS[concept.type] && concept[TYPE_OPTIONS[concept.type]];
  }

  return [ element ];
};

UpdateFromConceptHandler.prototype.revert = function(context) {
  var element = context.connection || context.shape;

  element.type = context.oldAttrs.type;
  element.typeOption = context.oldAttrs.typeOption;

  return [ element ];
};
