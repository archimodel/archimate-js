import { is } from '../../util/ModelUtil';

var ITEM = 'archimate:Item',
    ORGANIZATIONS = 'archimate:Organizations';

/**
 * What to change in the model to rename or to remove a folder of its tree.
 *
 * The default folders are only on the screen (see ModelTree): the first change of a folder in a
 * model without folders saves them all, so that the tree stays the same.
 *
 * @typedef { { object: ModdleElement, attribute: string, value: any } } Change
 */

/**
 * @param {ModdleElement} model
 * @param {Array<TreeNode>} tree the whole tree, not filtered
 * @param {TreeNode} folder
 * @param {string} name
 * @param {ArchimateFactory} factory
 *
 * @return {Array<Change>}
 */
export function getRenameChanges(model, tree, folder, name, factory) {
  var item = folder.item;

  if (!item) {
    return saveDefaultFolders(model, tree, folder, factory, function(node) {
      return node === folder ? name : node.label;
    });
  }

  var changes = [ { object: item, attribute: 'label', value: name } ],
      unfiled = folder.children.filter(function(node) { return node.unfiled; });

  // shown in the folder because of its name: with another name, they stay in it
  if (unfiled.length) {
    changes.push({
      object: item,
      attribute: 'item',
      value: getItems(item).concat(createReferences(unfiled, item, factory))
    });
  }

  return changes;
}

/**
 * Only the folder is removed: what it holds goes to the folder above it. Without one, the
 * objects go to the default folder of their type.
 *
 * @param {ModdleElement} model
 * @param {Array<TreeNode>} tree the whole tree, not filtered
 * @param {TreeNode} folder
 * @param {ArchimateFactory} factory
 *
 * @return {Array<Change>}
 */
export function getRemoveChanges(model, tree, folder, factory) {
  var item = folder.item,
      parent = folder.parentItem;

  if (!item) {
    return saveDefaultFolders(model, tree.filter(function(node) {
      return node !== folder;
    }), folder, factory);
  }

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

function saveDefaultFolders(model, tree, folder, factory, getName) {
  var organizations = model.organizations && model.organizations[0],
      hasFolders = tree.some(function(node) { return node.item || node.object; }),
      parent = organizations || factory.create(ORGANIZATIONS);

  if (!organizations) {
    parent.$parent = model;
  }

  var items = (hasFolders ? [ folder ] : tree).map(function(node) {
    var item = factory.create(ITEM, { label: getName ? getName(node) : node.label });

    item.$parent = parent;
    item.item = createReferences(node.children, item, factory);

    return item;
  });

  var changes = [ { object: parent, attribute: 'item', value: getItems(parent).concat(items) } ];

  return organizations ? changes : changes.concat({ object: model, attribute: 'organizations', value: [ parent ] });
}

function createReferences(nodes, parent, factory) {
  return nodes.map(function(node) {
    var item = factory.create(ITEM, { identifierRef: node.object });

    item.$parent = parent;

    return item;
  });
}

function getItems(item) {
  return item.item || [];
}
