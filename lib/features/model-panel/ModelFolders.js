import { is } from '../../util/ModelUtil';

var ITEM = 'archimate:Item',
    ORGANIZATIONS = 'archimate:Organizations';

/**
 * What to change in the model to create, to rename or to remove a folder of its tree.
 *
 * @typedef { { object: ModdleElement, attribute: string, value: any } } Change
 */

/**
 * @param {ModdleElement} model
 * @param {TreeNode} [parentFolder] none: at the root
 * @param {string} name
 * @param {ArchimateFactory} factory
 *
 * @return {{ item: ModdleElement, changes: Array<Change> }} the new folder
 */
export function getCreateChanges(model, parentFolder, name, factory) {
  var item = factory.create(ITEM, { label: name }),
      parent = parentFolder ? parentFolder.item : model.organizations && model.organizations[0],
      changes = [];

  if (!parent) {
    parent = factory.create(ORGANIZATIONS);
    parent.$parent = model;

    changes.push({ object: model, attribute: 'organizations', value: [ parent ] });
  }

  item.$parent = parent;

  changes.push({ object: parent, attribute: 'item', value: getItems(parent).concat(item) });

  return { item: item, changes: changes };
}

/**
 * @param {TreeNode} folder
 * @param {string} name
 *
 * @return {Array<Change>}
 */
export function getRenameChanges(folder, name) {
  return [ { object: folder.item, attribute: 'label', value: name } ];
}

/**
 * Only the folder is removed: what it holds goes to the folder above it, or to the root.
 *
 * @param {ModdleElement} model
 * @param {TreeNode} folder
 *
 * @return {Array<Change>}
 */
export function getRemoveChanges(model, folder) {
  var item = folder.item,
      parent = folder.parentItem;

  var siblings = getItems(parent),
      isTop = is(parent, ORGANIZATIONS);

  var content = getItems(item).filter(function(child) {
    return !child.identifierRef || !isTop && !siblings.some(function(sibling) {
      return sibling.identifierRef === child.identifierRef;
    });
  });

  var items = siblings.reduce(function(result, sibling) {
    return result.concat(sibling === item ? content : sibling);
  }, []);

  // <organizations> has at least one item
  if (isTop && !items.length) {
    var others = model.organizations.filter(function(organizations) { return organizations !== parent; });

    return [ { object: model, attribute: 'organizations', value: others.length ? others : undefined } ];
  }

  return [ { object: parent, attribute: 'item', value: items } ].concat(content.map(function(child) {
    return { object: child, attribute: '$parent', value: parent };
  }));
}

// helpers //////////////////////

function getItems(item) {
  return item.item || [];
}
