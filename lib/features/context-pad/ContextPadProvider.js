import {
  assign,
  isArray,
  keys,
  forEach
} from 'min-dash';

import {
  hasPrimaryModifier
} from 'diagram-js/lib/util/Mouse';

import { is, isAny, NOTE, CONNECTION_RELATIONSHIP, CONNECTION_LINE, VIEW } from '../../util/ModelUtil';
import { isJunction, isJunctionConnection, getOtherJunctionType } from '../../util/JunctionUtil';
import { isLabel, isLabelExternal } from '../../util/LabelUtil';
import { RELATIONSHIP_JUNCTION_AND } from '../../metamodel/Concept';
import { COLOR_MENUS } from '../popup-menu/ColorMenuProvider';
import { ACCESS_TYPE_MENU } from '../popup-menu/AccessTypeMenuProvider';
import { RELATIONSHIP_ACCESS, RELATIONSHIP_ASSOCIATION, RELATIONSHIP_INFLUENCE } from '../../metamodel/Concept';

import { logger } from "../../util/Logger";
import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE } from '../../metamodel/Concept';
import { getBBox } from 'diagram-js/lib/util/Elements';

const colorImageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m12.5 5.5.3-.4 3.6-3.6c.5-.5 1.3-.5 1.7 0l1 1c.5.4.5 1.2 0 1.7l-3.6 3.6-.4.2v.2c0 1.4.6 2 1 2.7v.6l-1.7 1.6c-.2.2-.4.2-.6 0L7.3 6.6a.4.4 0 0 1 0-.6l.3-.3.5-.5.8-.8c.2-.2.4-.1.6 0 .9.5 1.5 1.1 3 1.1zm-9.9 6 4.2-4.2 6.3 6.3-4.2 4.2c-.3.3-.9.3-1.2 0l-.8-.8-.9-.8-2.3-2.9" /></svg>';
const textImageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 3.5 3 l 15 0 l 0 5 l -1.5 -2 l -12 0 l -1.5 2 m 9 -2 l 0 11.5 l 2 1.5 l -7 0 l 2 -1.5 l 0 -11.5" /></svg>';
// a wide brush, upright: the handle (with its hole), the ferrule, then the bristles
const brushImageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path fill-rule="evenodd" d="M 11 1 C 12.4 1 13 1.6 13 2.5 L 13 6 L 12.3 8.5 L 9.7 8.5 L 9 6 L 9 2.5 C 9 1.6 9.6 1 11 1 Z M 11 2.2 A 0.8 0.8 0 1 0 11 3.8 A 0.8 0.8 0 1 0 11 2.2 Z M 6 9.5 L 16 9.5 L 16 13 L 6 13 Z M 6 14 L 16 14 L 16.8 19 L 15.6 21 L 14.2 19.8 L 12.8 21.2 L 11 19.8 L 9.2 21.2 L 7.8 19.8 L 6.4 21 L 5.2 19 Z" /></svg>';
// 'R/W' (access type of an Access relationship) and '+/-' (strength of an Influence relationship):
// R or + at the top left, a bar from the bottom left to the top right, W or - at the bottom right
const DIAGONAL_BAR = '<path d="m 4 19 l 14 -16" stroke="black" stroke-width="1.6" stroke-linecap="round" fill="none" />';

const accessTypeImageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">' +
  '<text x="5.5" y="10" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="bold">R</text>' +
  DIAGONAL_BAR +
  '<text x="16" y="20" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="bold">W</text></svg>';

const strengthImageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22">' +
  '<path d="m 2 6 l 7 0 m -3.5 -3.5 l 0 7" stroke="black" stroke-width="2" stroke-linecap="round" fill="none" />' +
  DIAGONAL_BAR +
  '<path d="m 13 16.5 l 7 0" stroke="black" stroke-width="2" stroke-linecap="round" fill="none" /></svg>';

const nestedImageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="m 3 3 l 0 11 l 14 0 l 0 -12 l -14 0 m 6 5 l 12 0 l 0 11 l -12 0 l 0 -11 m -8 -7 l 18 0 l 0 16 l -18 0 l 0 -16" /></svg>';

/**
 * A provider for ArchiMate elements context pad
 */
export default function ContextPadProvider(
  config, injector, eventBus,
  contextPad, modeling, elementFactory,
  connect, create, popupMenu,
  canvas, rules, translate, autoPlace, selection) {

  config = config || {};

  contextPad.registerProvider(this);

  this._contextPad = contextPad;
  this._modeling = modeling;
  this._elementFactory = elementFactory;
  this._connect = connect;
  this._create = create;
  this._popupMenu = popupMenu;
  this._canvas = canvas;
  this._rules = rules;
  this._translate = translate;
  this._autoPlace = autoPlace;
  this._selection = selection;
  this._strengthPanel = injector.get('strengthPanel', false);
  this._unusedConcepts = injector.get('unusedConcepts');

  var self = this;

  /*if (config.autoPlace !== false) {
    this._autoPlace = injector.get('autoPlace', false);
  }
*/
  function connectEndedHandler(event) {
    const connection = event.context.connection;

    var title = isNesting(connection) ? 'Set Nesting Relation' : 'Set Relation';

    // a relationship of a junction has the type of the junction: nothing to choose
    if (connection && connection.type !== CONNECTION_LINE && !isJunctionConnection(connection)) {
      if (!popupMenu.isEmpty(connection, 'archimate-connection')) {
        self.openConnectionPopupMenu(event, connection, title);
      }
    }
  }

  eventBus.on('create.end', 250, function(event) {
    var context = event.context,
        shape = context.shape;

    if (!hasPrimaryModifier(event) || !contextPad.isOpen(shape)) {
      return;
    }

    var entries = contextPad.getEntries(shape);

    if (entries.setconnection) {
      entries.setconnection.action.click(event, shape);
    }
  });

  eventBus.on('connect.ended', 250, function(event) {
    connectEndedHandler(event);
  });

}

ContextPadProvider.$inject = [
  'config.contextPad',
  'injector',
  'eventBus',
  'contextPad',
  'modeling',
  'elementFactory',
  'connect',
  'create',
  'popupMenu',
  'canvas',
  'rules',
  'translate',
  'autoPlace',
  'selection'
];

ContextPadProvider.prototype.getContextPadEntries = function(element) {
  logger.log(element);

  const {
    _contextPad: contextPad,
    _rules: rules,
    _modeling: modeling,
    _elementFactory: elementFactory,
    _connect: connect,
    _create: create,
    _popupMenu: popupMenu,
    _translate: translate,
    _autoPlace: autoPlace,
    _canvas: canvas,
    _unusedConcepts: unusedConcepts
  } = this;

  var self = this;

  let actions = {};

  // a label (the name of a relationship or of a junction) is moved; its element has the actions
  if (isLabel(element)) {
    return actions;
  }

  // the elements and relationships left shown nowhere: removed or kept, see UnusedConcepts
  function removeElement(event, element) {
    unusedConcepts.removeElements([ element ]);
  }

  function setColor(color) {
    modeling.setColor(element, color);
  }

  function startConnect(event, element) {
    connect.start(event, element);
  }

  function insertJunction(event, element) {
    var junction = modeling.insertJunction(element);

    self._selection.select(junction);
  }

  /**
   * Create an append action
   *
   * @param {string} type
   * @param {string} className
   * @param {string} [title]
   * @param {Object} [options]
   *
   * @return {Object} descriptor
   */
  function appendAction(type, className, title, options) {

    if (typeof title !== 'string') {
      options = title;
      title = translate('Append {type}', { type: type.replace(/^archimate:/, '') });
    }

    function appendStart(event, element) {

      var shape = elementFactory.createShape(assign({ type: type }, options));
      create.start(event, shape, {
        source: element
      });

      /* shape = modeling.appendShape(element, shape, {
        x: 100,
        y: 100
      }); */
    }

    var append = autoPlace ? function(event, element) {
      var shape = elementFactory.createShape(assign({ type: type }, options));

      autoPlace.append(element, shape);
    } : appendStart;


    return {
      group: 'connect',
      className: className,
      title: title,
      action: {
        dragstart: appendStart,
        click: append
      }
    };
  }


  function createDeleteEntry(actions) {

    // delete element entry, only show if allowed by rules
    let deleteAllowed = true; //rules.allowed('elements.delete', { elements: [ element ] });

    if (isArray(deleteAllowed)) {

      // was the element returned as a deletion candidate?
      deleteAllowed = deleteAllowed[0] === element;
    }

    if (deleteAllowed) {
      assign(actions, {
        'delete': {
          group: 'delete',
          className: 'archimate-tool-trash',
          title: translate('Remove'),
          action: {
            click: removeElement
          }
        }
      });
    }
  }

  function createStartConnect(actions) {
    assign(actions, {
      'connect-element': {
        group: 'connect',
        className: 'archimate-relation-multi',
        title: translate('Create Relation'),
        action: {
          click: startConnect,
          dragstart: startConnect,
        },
      },
    });
  }

  function createSetConnection(actions) {

    var title = isNesting(element) ? 'Set Nesting Relation' : 'Set Relation';

    if (!popupMenu.isEmpty(element, 'archimate-connection')) {
      // Connection menu entry
      assign(actions, {
        'set-connection': {
          group: 'connect',
          className: 'archimate-tool-gear',
          title: translate(title),
          action: {
            click: function(event, element) {
              self.openConnectionPopupMenu(event, element, title);
            }
          }
        }
      });
    }
  }

  function createReplaceElementRef(actions) {

    if (!popupMenu.isEmpty(element, 'archimate-element-ref')) {
      // Set element reference menu entry
      assign(actions, {
        'set-element-ref': {
          group: 'connect',
          className: 'archimate-tool-gear',
          title: translate('Set Element Reference'),
          action: {
            click: function(event, element) {
              self.openElementRefPopupMenu(event, element);
            }
          }
        }
      });
    }
  }

  function createStartNoteConnect(actions) {
    assign(actions, {
      'connect-note': {
        group: 'connect',
        className: 'archimate-relation-line',
        title: translate('Connect Note'),
        action: {
          click: startConnect,
          dragstart: startConnect,
        },
      },
    });
  }

  /**
   * The attribute of the relationship type, saved in the exchange format:
   * Directed (Association, on or off at each click), R/W (Access, a menu), +/- (Influence, the strength)
   */
  function createRelationshipAttribute(actions) {
    var relationship = element.businessObject.relationshipRef;

    if (!relationship || element.businessObject.type !== CONNECTION_RELATIONSHIP) {
      return;
    }

    if (element.type === RELATIONSHIP_ASSOCIATION) {
      var isDirected = relationship.isDirected === true;

      assign(actions, {
        'toggle-directed': {
          group: 'connect',
          className: 'archimate-relation-association-directed' + (isDirected ? ' ajs-entry-active' : ''),
          title: translate('Directed'),
          action: {
            click: function(event, element) {
              modeling.updateRelationshipAttribute(element, 'isDirected', isDirected ? undefined : true);
            }
          }
        }
      });
    }

    if (element.type === RELATIONSHIP_ACCESS) {
      assign(actions, {
        'set-access-type': {
          group: 'connect',
          className: 'archimate-tool-access-type',
          title: translate('Read / Write'),
          imageUrl: getImageUrl(accessTypeImageSvg),
          action: {
            click: function(event, element) {
              popupMenu.open(element, ACCESS_TYPE_MENU, getMenuPosition(canvas, element));
            }
          }
        }
      });
    }

    if (element.type === RELATIONSHIP_INFLUENCE && self._strengthPanel) {
      assign(actions, {
        'set-strength': {
          group: 'connect',
          className: 'archimate-tool-strength',
          title: translate('Strength'),
          imageUrl: getImageUrl(strengthImageSvg),
          action: {
            click: function(event, element) {
              self._strengthPanel.open(element, getMenuPosition(canvas, element));
            }
          }
        }
      });
    }
  }

  /**
   * '->O': insert a junction at the end of any relationship (not a line, nor a relationship without a type yet)
   */
  function createInsertJunction(actions) {
    if (element.type === CONNECTION_RELATIONSHIP || element.businessObject.type !== CONNECTION_RELATIONSHIP) {
      return;
    }

    assign(actions, {
      'insert-junction': {
        group: 'connect',
        className: 'archimate-relation-junction',
        title: translate('Add Junction'),
        action: {
          click: insertJunction
        }
      }
    });
  }

  /**
   * The gear of a junction: each click changes it from And to Or, or back
   */
  function createSetJunction(actions) {
    assign(actions, {
      'set-junction': {
        group: 'connect',
        className: 'archimate-tool-gear',
        title: translate('Set Junction'),
        action: {
          click: function(event, element) {
            modeling.replaceJunctionType(element, getOtherJunctionType(element.type));
          }
        }
      }
    });
  }

  /**
   * The brush of a junction: the color of the disc (And),
   * or the color and the width of the circle (Or)
   */
  function createJunctionStyleOptions(actions) {
    assign(actions, {
      'set-style': {
        group: 'edit',
        className: 'archimate-tool-style',
        title: translate('Set Style'),
        imageUrl: getImageUrl(brushImageSvg),
        action: {
          click: function(event, element) {
            if (element.type === RELATIONSHIP_JUNCTION_AND) {
              popupMenu.open(element, COLOR_MENUS.line.id, getMenuPosition(canvas, element));
            } else {
              self.openStylePopupMenu(event, element);
            }
          }
        }
      }
    });
  }

  /*function createColoringEntries(actions) {

    forEach(keys(COLORS), key => {
      var color = COLORS[key];

      function getClassNames() {
        var classNames = [];

        // No getColor possible because fillColor is an rgba string 
        // and can't be equal to standard color of the contextPad
        if (color === getColor(element)) {

          classNames.push('ajs-color-entry-disabled');
        }

        classNames.push('ajs-color-entry-' + key);

        return classNames;
      }

      assign(actions, {
        ['color-' + key]: {
          group: 'edit',
          className: getClassNames(),
          title: translate('Set Color'),
          action: {
            click: (event) => setColor(color) // 
          }
        }
      });
    });
  }*/

  function createTextOptions(actions) {

    assign(actions, {
      'set-text': {
        group: 'edit',
        className: 'archimate-tool-text',
        title: translate('Set Text'),
        imageUrl: getImageUrl(textImageSvg),
        action: {
          click: (event, elements) => {
            self.openTextPopupMenu(event, elements); //, popupMenu, contextPad, translate, canvas);
          }
        }
      }
    });

  }

  function createStyleOptions(actions) {

    assign(actions, {
      'set-style': {
        group: 'edit',
        className: 'archimate-tool-style',
        title: translate('Set Style'),
        imageUrl: getImageUrl(brushImageSvg),
        action: {
          click: (event, elements) => {
            self.openStylePopupMenu(event, elements);
          }
        }
      }
    });
  }

  var bo = element.businessObject;

  // a junction: Create Relation and Set Junction; Set Style; Append Note and Remove
  if (isJunction(element)) {
    createStartConnect(actions);
    createSetJunction(actions);
    createTextOptions(actions);
    createJunctionStyleOptions(actions);

    assign(actions, {
      'append.note': assign(appendAction(NOTE, 'archimate-tool-note', translate('Append Note')), { group: 'delete' })
    });

    createDeleteEntry(actions);

    return actions;
  }

  // a row of the context pad by group, in the order of the entries:
  // Create Relation and Set Element Reference; Set Text and Set Style; Append Note and Remove
  if (isAny(bo, [ ARCHIMATE_NODE ])) {
    if (bo.type === NOTE) {
      createStartNoteConnect(actions);
    } else {
      createStartConnect(actions);
      createReplaceElementRef(actions);
    }

    createTextOptions(actions);
    createStyleOptions(actions);

    assign(actions, {
      'append.note': assign(appendAction(NOTE, 'archimate-tool-note', translate('Append Note')), { group: 'delete' })
    });
  }

  // a row by group: Set Relation, the attribute of the type and Add Junction; Set Style; Append Note and Remove
  if (isAny(bo, [ ARCHIMATE_CONNECTION ])) {
    createSetConnection(actions);
    createRelationshipAttribute(actions);
    createInsertJunction(actions);

    // the text of the name of a relationship; a line has no name
    if (bo.type !== CONNECTION_LINE) {
      createTextOptions(actions);
    }

    createStyleOptions(actions);

    if (bo.type !== CONNECTION_LINE) {
      assign(actions, {
        'append.note': assign(appendAction(NOTE, 'archimate-tool-note', translate('Append Note')), { group: 'delete' })
      });
    }
  }

  createDeleteEntry(actions);

  return actions;
};


/**
 * The context pad of several elements: the actions they share.
 * Elements only: Set Text and Set Style, then Remove. With a relationship: Set Style, then Remove.
 *
 * @param {Element[]} elements
 */
ContextPadProvider.prototype.getMultiElementContextPadEntries = function(elements) {
  const {
    _translate: translate,
    _unusedConcepts: unusedConcepts
  } = this;

  var self = this;

  var actions = {};

  // elements, relationships and junctions with a name; not a line
  var allTexts = elements.every(function(element) {
    return isAny(element.businessObject, [ ARCHIMATE_NODE ]) || isLabelExternal(element);
  });

  if (allTexts) {
    actions['set-text'] = {
      group: 'edit',
      className: 'archimate-tool-text',
      title: translate('Set Text'),
      imageUrl: getImageUrl(textImageSvg),
      action: {
        click: function(event, elements) {
          self.openTextPopupMenu(event, elements);
        }
      }
    };
  }

  actions['set-style'] = {
    group: 'edit',
    className: 'archimate-tool-style',
    title: translate('Set Style'),
    imageUrl: getImageUrl(brushImageSvg),
    action: {
      click: function(event, elements) {
        self.openStylePopupMenu(event, elements);
      }
    }
  };

  actions['delete'] = {
    group: 'delete',
    className: 'archimate-tool-trash',
    title: translate('Remove'),
    action: {
      click: function(event, elements) {
        unusedConcepts.removeElements(elements.slice());
      }
    }
  };

  return actions;
};


// PopupMenu //////////////////////

ContextPadProvider.prototype.openTextPopupMenu = function(event, elements) {
  const {
    _popupMenu: popupMenu,
    _canvas: canvas,
  } = this;

  var position = {
    ...getMenuPosition(canvas, elements),
    cursor: {
      x: event.x,
      y: event.y
    }
  };

  popupMenu.open(elements, 'text-options', position);

}

ContextPadProvider.prototype.openStylePopupMenu = function(event, elements) {
  const {
    _popupMenu: popupMenu,
    _canvas: canvas,
  } = this;

  popupMenu.open(elements, 'style-options', getMenuPosition(canvas, elements));
};

ContextPadProvider.prototype.openElementRefPopupMenu = function(event, element) {
  logger.log(event);

  const {
    _popupMenu: popupMenu,
    _translate: translate,
    _canvas: canvas,
  } = this;

  var position = {
    ...getMenuPosition(canvas, element),
    cursor: {
      x: element.x,
      y: element.y
    }
  };

  logger.log(position);

  popupMenu.open(element, 'archimate-element-ref', position, {
      //title: translate('Set Element Reference'),
      width: 300,
      search: true,
      showCategories: true
  });
}

ContextPadProvider.prototype.openConnectionPopupMenu = function (event, element, title) { 
  const {
    _popupMenu: popupMenu,
    _translate: translate,
    _canvas: canvas,
  } = this;


  var position = {
    ...getMenuPosition(canvas, element),
    cursor: {
      x: event.x,
      y: event.y
    }
  };

  popupMenu.open(element, 'archimate-connection', position, {
    title: translate(title),
    width: 300,
    search: true,
    showCategories: true
  });

}

// helpers //////////////////////

/**
 * A connexion between a node and the node it is nested in, in either direction.
 */
function isNesting(connection) {
  var source = connection.source,
      target = connection.target;

  return !!(source && target && (source.host === target || target.host === source));
}


/**
 * Where to open a popup menu for the target, in page coordinates: the popup
 * menu of diagram-js is `position: fixed`. A connection gets it at its end,
 * other elements below their bottom right corner, near their context pad.
 *
 * @param {Canvas} canvas
 * @param {Element|Element[]} target
 *
 * @return {Point}
 */
export function getMenuPosition(canvas, target) {

  var Y_OFFSET = 5;

  var viewbox = canvas.viewbox();
  var containerRect = canvas.getContainer().getBoundingClientRect();

  function toPage(point) {
    return {
      x: containerRect.left + (point.x - viewbox.x) * viewbox.scale,
      y: containerRect.top + (point.y - viewbox.y) * viewbox.scale
    };
  }

  var corner;

  if (!Array.isArray(target) && target.waypoints) {
    corner = toPage(target.waypoints[target.waypoints.length - 1]);
  } else {
    var bbox = getBBox(target);

    corner = toPage({ x: bbox.x + bbox.width, y: bbox.y + bbox.height });
  }

  return {
    x: corner.x,
    y: corner.y + Y_OFFSET
  };
}

function getImageUrl(svg) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function getColor(element) {
  var viewElement = element.businessObject;

  return viewElement.style.fillColor || element.color;
}
