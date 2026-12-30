import {
  ARCHIMATE_RELATIONSHIP,
  ARCHIMATE_VIEW,
  LAYER_APPLICATION,
  LAYER_BUSINESS,
  LAYER_IMP_MIG,
  LAYER_MOTIVATION,
  LAYER_OTHER,
  LAYER_PHYSICAL,
  LAYER_STRATEGY,
  LAYER_TECHNOLOGY
} from '../../metamodel/Concept';

import {
  getElements,
  getLayerType,
  getRelationships,
  getTypeName,
  getViews,
  is,
  VIEW
} from '../../util/ModelUtil';

import { getConceptLabel } from '../../util/ConceptUtil';
import { normalize } from '../../util/TextUtil';
import { getShownConcepts } from '../../util/UsageUtil';

var FOLDER_TECHNOLOGY = 'Technology & Physical',
    FOLDER_RELATIONS = 'Relations',
    FOLDER_VIEWS = 'Views';

// the folders of a model without <organizations>, and of the objects it files in no folder
export var DEFAULT_FOLDERS = [
  LAYER_STRATEGY,
  LAYER_BUSINESS,
  LAYER_APPLICATION,
  FOLDER_TECHNOLOGY,
  LAYER_MOTIVATION,
  LAYER_IMP_MIG,
  LAYER_OTHER,
  FOLDER_RELATIONS,
  FOLDER_VIEWS
];

var collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * @typedef { {
 *   id: string,
 *   label: string,
 *   children?: Array<TreeNode>,  // a folder
 *   item?: ModdleElement,        // the <item> of a folder, none for a default folder
 *   parentItem?: ModdleElement,  // the <item> or <organizations> that holds it
 *   needed?: boolean,            // a folder that would come back if it were removed
 *   object?: ModdleElement,      // a view, an element or a relationship
 *   type?: string,               // e.g. 'BusinessActor', 'Serving', 'root' (a view)
 *   shown?: boolean,             // shown in a view (always true for a view)
 *   unfiled?: boolean            // in no folder of the model
 * } } TreeNode
 */

/**
 * The tree of a model: its folders (<organizations>) and what they hold. An object that is in
 * no folder is shown in the default folder of its layer, which is not saved in the model.
 *
 * @param {ModdleElement} model
 *
 * @return {Array<TreeNode>}
 */
export function createTree(model) {
  var objects = [].concat(getElements(model), getRelationships(model), getViews(model)),
      existing = new Set(objects),
      shown = getShownConcepts(model),
      filed = new Set();

  function createNode(object, path) {
    return {
      id: path + '/' + object.id,
      label: getConceptLabel(object),
      object: object,
      type: getObjectType(object),
      shown: is(object, ARCHIMATE_VIEW) || shown.has(object)
    };
  }

  function createNodes(parent, path) {
    var nodes = [];

    (parent.item || []).forEach(function(item) {
      var ref = item.identifierRef,
          id = getItemId(item);

      // an item is a folder, or the reference of an object
      if (!ref) {
        nodes.push({
          id: id,
          label: item.label || '',
          item: item,
          parentItem: parent,
          children: createNodes(item, id)
        });

        return;
      }

      if (existing.has(ref)) {
        filed.add(ref);
        nodes.push(createNode(ref, path));
      }

      nodes = nodes.concat(createNodes(item, id));
    });

    return sort(nodes);
  }

  var folders = (model.organizations || []).reduce(function(nodes, organizations) {
    return nodes.concat(createNodes(organizations, getItemId(organizations)));
  }, []);

  var hasFolders = folders.length > 0,
      unfiled = new Map();

  objects.forEach(function(object) {
    if (!filed.has(object)) {
      var name = getDefaultFolder(object);

      if (!unfiled.has(name)) {
        unfiled.set(name, []);
      }

      unfiled.get(name).push(object);
    }
  });

  DEFAULT_FOLDERS.forEach(function(name) {
    var folder = folders.find(function(node) {
      return node.children && collator.compare(node.label.trim(), name) === 0;
    });

    if (!folder) {

      // a model with its own folders only gets the default ones it needs
      if (hasFolders && !unfiled.has(name)) {
        return;
      }

      folder = { id: 'default/' + name, label: name, children: [] };
      folders.push(folder);
    }

    folder.children = sort(folder.children.concat((unfiled.get(name) || []).map(function(object) {
      return Object.assign(createNode(object, folder.id), { unfiled: true });
    })));

    // without this folder, its objects would be in no folder, and shown in the same one again
    folder.needed = folder.children.some(function(node) {
      return node.object && getDefaultFolder(node.object) === name;
    });
  });

  return folders;
}

/**
 * The objects whose name or type has the text, in their folders.
 *
 * @param {Array<TreeNode>} nodes
 * @param {string} text
 *
 * @return {Array<TreeNode>}
 */
export function filterTree(nodes, text) {
  var searched = normalize(text.trim());

  if (!searched) {
    return nodes;
  }

  function filter(nodes) {
    return nodes.reduce(function(result, node) {
      if (node.children) {
        var children = filter(node.children);

        return children.length ? result.concat(Object.assign({}, node, { children: children })) : result;
      }

      var matches = [ node.label, getTypeName(node.type) || '' ].some(function(value) {
        return normalize(value).indexOf(searched) !== -1;
      });

      return matches ? result.concat(node) : result;
    }, []);
  }

  return filter(nodes);
}

/**
 * The folders that lead to an object.
 *
 * @param {Array<TreeNode>} nodes
 * @param {ModdleElement} object
 *
 * @return {Array<string>|undefined} the ids of the folders, undefined if the object is not in the tree
 */
export function findFolders(nodes, object) {
  for (var i = 0; i < nodes.length; i++) {
    if (nodes[i].object === object) {
      return [];
    }

    var folders = nodes[i].children && findFolders(nodes[i].children, object);

    if (folders) {
      return [ nodes[i].id ].concat(folders);
    }
  }
}

/**
 * The rows of the tree on the screen: the content of a closed folder is left out.
 *
 * @param {Array<TreeNode>} nodes
 * @param {(node: TreeNode) => boolean} isOpen
 *
 * @return {Array<{ node: TreeNode, level: number, parent?: string }>}
 */
export function getRows(nodes, isOpen, level, parent) {
  var rows = [];

  nodes.forEach(function(node) {
    rows.push({ node: node, level: level || 0, parent: parent });

    if (node.children && isOpen(node)) {
      getRows(node.children, isOpen, (level || 0) + 1, node.id).forEach(function(row) {
        rows.push(row);
      });
    }
  });

  return rows;
}

/**
 * @param {Array<TreeNode>} nodes
 * @param {string} id
 *
 * @return {TreeNode|undefined}
 */
export function findNode(nodes, id) {
  for (var i = 0; i < nodes.length; i++) {
    var node = nodes[i].id === id ? nodes[i] : findNode(nodes[i].children || [], id);

    if (node) {
      return node;
    }
  }
}

// helpers //////////////////////

var itemIds = new WeakMap(),
    nextItemId = 0;

// an <item> may have no identifier: a folder keeps its state when another one is removed
function getItemId(item) {
  if (!itemIds.has(item)) {
    itemIds.set(item, 'folder-' + nextItemId++);
  }

  return itemIds.get(item);
}

function getObjectType(object) {
  return is(object, ARCHIMATE_VIEW) ? VIEW : object.type;
}

function getDefaultFolder(object) {
  if (is(object, ARCHIMATE_VIEW)) {
    return FOLDER_VIEWS;
  }

  if (is(object, ARCHIMATE_RELATIONSHIP)) {
    return FOLDER_RELATIONS;
  }

  var layer = getLayerType(object.type);

  if (layer === LAYER_TECHNOLOGY || layer === LAYER_PHYSICAL) {
    return FOLDER_TECHNOLOGY;
  }

  // a junction has no layer
  return layer || LAYER_OTHER;
}

// the folders first, in the order of the model, then the objects by name
function sort(nodes) {
  var folders = nodes.filter(function(node) { return node.children; }),
      objects = nodes.filter(function(node) { return !node.children; });

  return folders.concat(objects.sort(function(a, b) {
    return collator.compare(a.label, b.label);
  }));
}
