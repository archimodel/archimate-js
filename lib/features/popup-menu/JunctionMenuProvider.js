import { RELATIONSHIP_JUNCTION_AND } from '../../metamodel/Concept';

import { isJunction, getOtherJunctionType } from '../../util/JunctionUtil';

/**
 * The menu of the gear of a junction: change an And junction to Or, or back.
 */
export default function JunctionMenuProvider(popupMenu, modeling, translate) {
  this._modeling = modeling;
  this._translate = translate;

  popupMenu.registerProvider('archimate-junction', this);
}

JunctionMenuProvider.$inject = [
  'popupMenu',
  'modeling',
  'translate'
];

/**
 * @param {djs.model.Shape} element
 *
 * @return {Object} the entry of the other junction type
 */
JunctionMenuProvider.prototype.getPopupMenuEntries = function(element) {
  var modeling = this._modeling,
      translate = this._translate;

  if (!isJunction(element)) {
    return {};
  }

  var newType = getOtherJunctionType(element.type),
      isAnd = newType === RELATIONSHIP_JUNCTION_AND;

  return {
    'replace-junction': {
      label: translate(isAnd ? 'And Junction' : 'Or Junction'),
      className: isAnd ? 'archimate-relation-and-junction' : 'archimate-relation-or-junction',
      action: function() {
        modeling.replaceJunctionType(element, newType);
      }
    }
  };
};
