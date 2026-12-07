import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { isJunction, getJunctionRelationships } from '../../../util/JunctionUtil';

/**
 * A junction cannot stay alone on a view: when its last relationship is removed,
 * or reconnected to another element, the junction is removed too.
 */
export default function JunctionBehavior(injector, modeling, elementRegistry) {

  injector.invoke(CommandInterceptor, this);

  // the junctions being removed: their relationships are removed first
  var removing = [];

  function removeIfAlone(element) {
    if (!isJunction(element) || removing.indexOf(element) !== -1 || !elementRegistry.get(element.id)) {
      return;
    }

    if (!getJunctionRelationships(element).length) {
      modeling.removeShape(element);
    }
  }

  this.preExecute('shape.delete', function(event) {
    var shape = event.context.shape;

    if (isJunction(shape)) {
      removing.push(shape);
    }
  });

  this.postExecuted('shape.delete', function(event) {
    var index = removing.indexOf(event.context.shape);

    if (index !== -1) {
      removing.splice(index, 1);
    }
  });

  this.postExecuted('connection.delete', function(event) {
    removeIfAlone(event.context.source);
    removeIfAlone(event.context.target);
  });

  this.postExecuted('connection.reconnect', function(event) {
    removeIfAlone(event.context.oldSource);
    removeIfAlone(event.context.oldTarget);
  });
}

inherits(JunctionBehavior, CommandInterceptor);

JunctionBehavior.$inject = [
  'injector',
  'modeling',
  'elementRegistry'
];
