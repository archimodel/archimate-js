import {
  RELATIONSHIP_ACCESS_READ,
  RELATIONSHIP_ACCESS_WRITE,
  RELATIONSHIP_ACCESS_READWRITE
} from '../../metamodel/Concept';

export var ACCESS_TYPE_MENU = 'access-type-options';

/**
 * The menu of the 'R/W' entry of the context pad of an Access relationship:
 * Read, Write, Read/Write. A click on the current one goes back to a plain access.
 */
export default function AccessTypeMenuProvider(popupMenu, modeling, translate) {
  this._modeling = modeling;
  this._translate = translate;

  var self = this;

  popupMenu.registerProvider(ACCESS_TYPE_MENU, {
    getEntries: function(connection) {
      return self.getAccessTypeEntries(connection);
    }
  });
}

AccessTypeMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate'
];

AccessTypeMenuProvider.prototype.getAccessTypeEntries = function(connection) {
  var modeling = this._modeling,
      translate = this._translate;

  var current = connection.businessObject.relationshipRef.accessType;

  return [
    { accessType: RELATIONSHIP_ACCESS_READ, label: 'Read', className: 'archimate-relation-access-read' },
    { accessType: RELATIONSHIP_ACCESS_WRITE, label: 'Write', className: 'archimate-relation-access-write' },
    { accessType: RELATIONSHIP_ACCESS_READWRITE, label: 'Read/Write', className: 'archimate-relation-access-readwrite' }
  ].map(function(option) {
    var active = option.accessType === current;

    return {
      id: 'access-type-' + option.accessType.toLowerCase(),
      label: translate(option.label),
      // the current type is framed
      className: option.className + (active ? ' ajs-access-type-current' : ''),
      group: { id: 'access-types' },
      action: function() {
        modeling.updateRelationshipAttribute(connection, 'accessType', active ? undefined : option.accessType);
      }
    };
  });
};
