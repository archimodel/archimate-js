import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { getConcept, getDrawnElements } from '../../../util/ConceptUtil';

/**
 * An element or a relationship can be drawn several times, in the current view or in the other
 * open ones: a new name, type or attribute is drawn everywhere.
 */
export default function SameConceptBehavior(eventBus, elementRegistry, modeling) {
  CommandInterceptor.call(this, eventBus);

  function getOthers(element) {
    element = element.labelTarget || element;

    var concept = getConcept(element);

    return concept ? getDrawnElements(elementRegistry, concept).filter(function(other) {
      return other !== element;
    }) : [];
  }

  this.postExecuted('element.updateLabel', function(event) {
    var context = event.context;

    if (context.attr !== 'name') {
      return;
    }

    getOthers(context.element).forEach(function(other) {
      if ((other.name || '') !== (context.newLabel || '')) {
        modeling.updateName(other, context.newLabel);
      }
    });
  });

  this.postExecuted([
    'relationship.replaceType',
    'relationship.updateAttribute',
    'junction.replaceType'
  ], function(event) {
    getOthers(event.context.connection || event.context.shape).forEach(function(other) {
      modeling.updateFromConcept(other);
    });
  });
}

inherits(SameConceptBehavior, CommandInterceptor);

SameConceptBehavior.$inject = [ 'eventBus', 'elementRegistry', 'modeling' ];
