import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { is, CONNECTION_RELATIONSHIP, CONNECTION_LINE } from '../../../util/ModelUtil';
import { ARCHIMATE_NODE } from '../../../metamodel/Concept';
import {
  getAllowedNestingRelationships,
  getNestedElement,
  getNestingRelationships
} from '../../../util/NestingUtil';
import { getMenuPosition } from '../../context-pad/ContextPadProvider';

export var NESTING_MENU = 'nesting-relationship';


/**
 * A node nested in another node (moved or created into it):
 *
 * - it is drawn above it, with the nodes nested in it (see ArchimateOrderingProvider);
 * - the name of the container, in the middle, goes to the top: the nested node does not
 *   hide it (the text menu changes it back);
 * - without a relationship of the model the nesting shows, and with relationships the
 *   metamodel allows, a menu offers them, and "No relationship" (ArchiMate 3.2, 5.1:
 *   nesting can show several relationships, the user chooses);
 * - a connexion drawn between a node and its container is hidden once its type is
 *   chosen, as when the node is nested: the nesting shows the relationship, which stays.
 */
export default function NestingBehavior(eventBus, injector, modeling, canvas) {

  CommandInterceptor.call(this, eventBus);

  // the nestings of the command being executed, asked about when it is done
  var pending = [];

  function reorder(shape) {
    if (!shape.parent) {
      return;
    }

    // a move of zero: the ordering puts it at its place, its nested nodes after it
    modeling.moveShape(shape, { x: 0, y: 0 }, shape.parent, undefined, { layout: false });

    (shape.attachers || []).forEach(reorder);
  }

  this.postExecute('element.updateAttachment', function(event) {
    var context = event.context,
        shape = context.shape,
        newHost = context.newHost;

    // moved inside the node it is nested in: nothing changes, nothing to ask
    if (!newHost || newHost === context.oldHost || !is(shape.businessObject, ARCHIMATE_NODE)) {
      return;
    }

    reorder(shape);

    // the name of the container goes to the top, above what it holds (when in the middle)
    if (is(newHost.businessObject, ARCHIMATE_NODE) && newHost.style && newHost.style.textPosition === 'middle') {
      modeling.updateStyle([ newHost ], { textPosition: 'top' });
    }

    // a new node gets its element after it is nested: checked when the command is done
    if (is(newHost.businessObject, ARCHIMATE_NODE)) {
      pending.push({ outer: newHost, nested: shape });
    }
  });

  // a connexion between a node and its container: the nesting shows its relationship
  this.postExecuted([
    'relationship.replaceType',
    'connection.replaceRelationshipRef',
    'connection.reconnect'
  ], function(event) {
    var connection = event.context.connection;

    if (connection.parent && isNestingConnection(connection)) {
      modeling.removeConnection(connection, { keepRelationship: true });
    }
  });

  // the whole user action is done (not on undo or redo): ask about the last nesting,
  // once the new selection and its context pad are shown (they close popup menus)
  eventBus.on('commandStack.changed', function(event) {
    var nesting = pending.pop();

    pending = [];

    if (!nesting || event.trigger === 'undo' || event.trigger === 'redo') {
      return;
    }

    var outer = nesting.outer,
        nested = nesting.nested,
        model = canvas.getRootElement().modelRef;

    // the nesting may have been undone, or already show a relationship; a note shows none
    if (nested.host !== outer || !getNestedElement(outer) || !getNestedElement(nested) ||
        getNestingRelationships(model, outer, nested).length) {
      return;
    }

    if (!getAllowedNestingRelationships(outer, nested).length) {
      return;
    }

    var popupMenu = injector.get('popupMenu', false);

    if (popupMenu) {
      setTimeout(function() {
        if (nested.host === outer) {
          popupMenu.open(nesting, NESTING_MENU, getMenuPosition(canvas, nested));
        }
      }, 0);
    }
  });
}

inherits(NestingBehavior, CommandInterceptor);

NestingBehavior.$inject = [
  'eventBus',
  'injector',
  'modeling',
  'canvas'
];


// helpers //////////////////////

/**
 * A connexion of a relationship, with its type chosen, between a node and the node it is
 * nested in.
 */
function isNestingConnection(connection) {
  var source = connection.source,
      target = connection.target;

  if (connection.type === CONNECTION_RELATIONSHIP || connection.type === CONNECTION_LINE) {
    return false;
  }

  if (!source || !target || !is(source.businessObject, ARCHIMATE_NODE) || !is(target.businessObject, ARCHIMATE_NODE)) {
    return false;
  }

  return source.host === target || target.host === source;
}
