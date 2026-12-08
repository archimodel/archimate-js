import { getAllowedNestingRelationships } from '../../util/NestingUtil';
import { NESTING_MENU } from '../modeling/behavior/NestingBehavior';

/**
 * The menu shown after a node is nested in another one: the relationships the nesting
 * can show (allowed by the metamodel), and "No relationship".
 */
export default function NestingMenuProvider(popupMenu, modeling, translate) {
  this._popupMenu = popupMenu;
  this._modeling = modeling;
  this._translate = translate;

  var self = this;

  popupMenu.registerProvider(NESTING_MENU, {
    getEntries: function(nesting) {
      return self.getEntries(nesting);
    }
  });
}

NestingMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate'
];

NestingMenuProvider.prototype.getEntries = function(nesting) {
  var modeling = this._modeling,
      popupMenu = this._popupMenu,
      translate = this._translate;

  var group = { id: 'nesting-relationships', name: translate('Nesting Relation') };

  var entries = getAllowedNestingRelationships(nesting.outer, nesting.nested).map(function(option) {
    return {
      id: 'nesting-' + option.type.toLowerCase(),
      label: translate(option.type),
      className: 'archimate-relation-' + option.type.toLowerCase(),
      group: group,
      action: function() {
        modeling.createRelationship(option.type, option.source, option.target);
      }
    };
  });

  entries.push({
    id: 'nesting-none',
    label: translate('No relationship'),
    group: group,

    // nothing to execute: the menu is closed here
    action: function() {
      popupMenu.close();
    }
  });

  return entries;
};
