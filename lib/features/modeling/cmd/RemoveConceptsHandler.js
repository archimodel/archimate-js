import { getElements, getRelationships } from '../../../util/ModelUtil';

/**
 * Remove elements and relationships from the model (<elements>, <relationships>),
 * with the relationships that start or end on them, and the <organizations> items
 * that refer to them. Undo puts everything back at its place.
 *
 * context: { concepts: Array<ModdleElement> }
 */
export default function RemoveConceptsHandler(canvas) {
  this._canvas = canvas;
}

RemoveConceptsHandler.$inject = [ 'canvas' ];

RemoveConceptsHandler.prototype.execute = function(context) {
  var model = this._canvas.getRootElement().modelRef,
      concepts = withRelationships(model, context.concepts),
      removed = [];

  concepts.forEach(function(concept) {
    removeFrom(getElements(model), concept, removed);
    removeFrom(getRelationships(model), concept, removed);
  });

  (model.organizations || []).forEach(function(organizations) {
    removeItems(organizations.item, concepts, removed);
  });

  context.removed = removed;

  return [];
};

RemoveConceptsHandler.prototype.revert = function(context) {
  context.removed.slice().reverse().forEach(function(entry) {
    entry.list.splice(entry.index, 0, entry.item);
  });

  return [];
};

// the relationships from or to a removed concept are removed too (a relationship can
// start or end on another relationship)
function withRelationships(model, concepts) {
  var all = concepts.slice(),
      relationships = getRelationships(model),
      added = true;

  while (added) {
    added = false;

    relationships.forEach(function(relationship) {
      if (all.indexOf(relationship) === -1 &&
          (all.indexOf(relationship.source) !== -1 || all.indexOf(relationship.target) !== -1)) {
        all.push(relationship);
        added = true;
      }
    });
  }

  return all;
}

function removeFrom(list, item, removed) {
  var index = list.indexOf(item);

  if (index !== -1) {
    list.splice(index, 1);
    removed.push({ list: list, index: index, item: item });
  }
}

// an organization item (a folder of the model) that refers to a removed concept
function removeItems(items, concepts, removed) {
  if (!items) {
    return;
  }

  for (var index = items.length - 1; index >= 0; index--) {
    var item = items[index];

    if (item.identifierRef && concepts.indexOf(item.identifierRef) !== -1) {
      items.splice(index, 1);
      removed.push({ list: items, index: index, item: item });
    } else {
      removeItems(item.item, concepts, removed);
    }
  }
}
