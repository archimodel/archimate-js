import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { getNameLabel } from '../../../util/LabelUtil';

/**
 * A connexion that shows another relationship, or a relationship with another type, does not have
 * the same specialization any more: its text changes.
 */
export default function SpecializationBehavior(eventBus, modeling) {
  CommandInterceptor.call(this, eventBus);

  this.postExecuted([
    'relationship.replaceType',
    'connection.replaceRelationshipRef',
    'element.updateFromConcept'
  ], function(event) {
    var connection = event.context.connection;

    if (connection && getNameLabel(connection)) {
      modeling.updateName(connection, connection.name);
    }
  });
}

inherits(SpecializationBehavior, CommandInterceptor);

SpecializationBehavior.$inject = [ 'eventBus', 'modeling' ];
