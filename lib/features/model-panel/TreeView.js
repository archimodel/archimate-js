import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useLayoutEffect, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { ArrowIcon, CreateIcon, DeleteIcon } from '@bpmn-io/properties-panel';

import { FolderIcon, getIcon, OpenIcon } from '../properties-panel/Icons';

import { getTypeName, VIEW } from '../../util/ModelUtil';

import { findFolders, getRows, insertNode } from './ModelTree';
import NameInput from './NameInput';

// up to this number of objects, all the folders of a model are open at first
const OPEN_LIMIT = 100;

// the folder or the view being created, until it has a name
const NEW_FOLDER = { id: 'new-folder', label: '', children: [] },
      NEW_VIEW = { id: 'new-view', label: '', type: VIEW, shown: true };

/**
 * The tree of a model. Keyboard: arrows to move, open and close the folders, Enter to open a view,
 * + to create a folder in another one, or a view in the folder of the views, F2 to rename, Delete to remove a folder. A
 * double-click renames; in a viewer, it opens a view.
 *
 * @param {Object} props
 * @param {Array<TreeNode>} props.nodes
 * @param {string} props.grouping another one: another tree, with the same selection
 * @param {boolean} props.filtered all the folders are open
 * @param {ModdleElement} [props.selected]
 * @param {ModdleElement} [props.openedView] the current view
 * @param {(object: ModdleElement) => void} props.onSelect
 * @param {(object: ModdleElement) => void} props.onOpen
 * @param {(id: string, name: string) => void} [props.onRenameFolder] none: read-only
 * @param {(object: ModdleElement, name: string) => boolean} [props.onRenameObject] true if the name changed,
 *   none: read-only
 * @param {string|null} [props.newIn] the folder in which a folder or a view is being created, null at
 *   the root
 * @param {(parentId: string) => void} props.onStartNew
 * @param {Function} props.onStopNew
 * @param {(parentId: string|null, name: string) => string} [props.onCreateFolder] returns its id
 * @param {(name: string) => void} [props.onCreateView] opens it
 * @param {(id: string) => void} [props.onRemoveFolder] none: read-only
 * @param {Function} props.translate
 */
export default function TreeView(props) {
  const {
    grouping, filtered, selected, openedView, onSelect, onOpen, newIn, onStartNew, onStopNew,
    onCreateFolder, onCreateView, onRenameFolder, onRenameObject, onRemoveFolder, translate
  } = props;

  const newNode = onCreateFolder ? NEW_FOLDER : NEW_VIEW,
        isCreating = !!(onCreateFolder || onCreateView) && newIn !== undefined,
        nodes = isCreating ? insertNode(props.nodes, newIn, newNode) : props.nodes;

  const canCreateIn = (node) => !!node.children && node !== newNode &&
    !!(onCreateFolder || onCreateView && node.holdsViews);

  const ref = useRef(null);

  // the folders the user, or a selection, opened or closed
  const [ folders, setFolders ] = useState({}),
        [ openAll ] = useState(() => countObjects(nodes) <= OPEN_LIMIT),
        [ focused, setFocused ] = useState(null),
        [ renamed, setRenamed ] = useState(null);

  const isOpen = (node) => filtered || (node.id in folders ? folders[node.id] : openAll);

  const rows = getRows(nodes, isOpen);

  const selectedRow = rows.find(({ node }) => selected && node.object === selected),
        activeRow = rows.find(({ node }) => node.id === focused) || selectedRow || rows[0],
        activeId = activeRow && activeRow.node.id;

  // show the object selected in the view or in the "Details" panel
  useEffect(() => {
    const path = selected && findFolders(nodes, selected);

    if (path) {
      setFolders((folders) => path.reduce((result, id) => ({ ...result, [id]: true }), folders));
    }
  }, [ selected, grouping ]);

  const selectedId = selectedRow && selectedRow.node.id;

  useEffect(() => {
    const row = selectedId && ref.current.querySelector('[aria-selected="true"]');

    if (row) {
      row.scrollIntoView({ block: 'nearest' });
    }
  }, [ selectedId ]);

  // the name of the new folder or view had the focus
  const wasCreating = useRef(false);

  useLayoutEffect(() => {
    if (wasCreating.current && !isCreating && document.activeElement === document.body) {
      ref.current.querySelector('[tabindex="0"]')?.focus();
    }

    wasCreating.current = isCreating;
  }, [ isCreating ]);

  // a renamed object takes its place in the order of the names: its row loses the focus
  const moved = useRef(false);

  useLayoutEffect(() => {
    if (moved.current && document.activeElement === document.body) {
      ref.current.querySelector('[tabindex="0"]')?.focus();
    }

    moved.current = false;
  }, [ props.nodes ]);

  const toggle = (node, open = !isOpen(node)) => setFolders({ ...folders, [node.id]: open });

  const rename = (node) => (node.children ? onRenameFolder : onRenameObject) && setRenamed(node.id),
        create = (node) => {
          if (canCreateIn(node)) {
            toggle(node, true);
            onStartNew(node.id);
          }
        },
        remove = (node) => onRemoveFolder && node.children && onRemoveFolder(node.id);

  const choose = (node) => {
    setFocused(node.id);

    if (node.object) {
      onSelect(node.object);
    }
  };

  const moveTo = (id) => {
    const index = rows.findIndex(({ node }) => node.id === id);

    if (index !== -1) {
      choose(rows[index].node);
      ref.current.children[index].focus();
    }
  };

  const handleKeyDown = (event) => {
    const index = rows.findIndex(({ node }) => node.id === activeId),
          { node, parent } = rows[index],
          neighbour = (offset) => rows[index + offset] && rows[index + offset].node.id;

    const actions = {
      ArrowDown: () => moveTo(neighbour(1)),
      ArrowUp: () => moveTo(neighbour(-1)),
      ArrowRight: () => node.children && (isOpen(node) ? node.children.length && moveTo(neighbour(1)) : toggle(node, true)),
      ArrowLeft: () => node.children && isOpen(node) && !filtered ? toggle(node, false) : moveTo(parent),
      Enter: () => node.children ? toggle(node) : onOpen(node.object),
      '+': () => create(node),
      F2: () => rename(node),
      Delete: () => remove(node)
    };

    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  };

  return h('div', { class: 'ajs-tree', role: 'tree', 'aria-label': translate('Model'), ref, onKeyDown: handleKeyDown },
    rows.map(({ node, level }) => {
      const isFolder = !!node.children,
            isSelected = !!node.object && node.object === selected;

      return h('div', {
        key: node.id,
        role: 'treeitem',
        tabIndex: node.id === activeId ? 0 : -1,
        'aria-level': level + 1,
        'aria-expanded': isFolder ? String(isOpen(node)) : undefined,
        'aria-selected': String(isSelected),
        'data-object-id': node.object && node.object.id,
        class: [
          'ajs-tree-row',
          isSelected ? 'ajs-tree-selected' : '',
          isFolder || node.shown ? '' : 'ajs-tree-unused',
          node.object && node.object === openedView ? 'ajs-tree-opened' : ''
        ].filter(Boolean).join(' '),
        style: { paddingLeft: 4 + level * 16 + 'px' },
        title: getTitle(node, translate),
        onClick: () => {
          choose(node);

          if (isFolder && !filtered) {
            toggle(node);
          }
        },
        onDblClick: (event) => {
          if (node.object && !onRenameObject) {
            onOpen(node.object);
          } else if (!event.target.closest('.ajs-tree-arrow')) {
            rename(node);
          }
        }
      },
      h('span', { class: 'ajs-tree-arrow' },
        isFolder && node.children.length > 0 && h(ArrowIcon, {
          class: isOpen(node) ? 'bio-properties-panel-arrow-down' : 'bio-properties-panel-arrow-right'
        })
      ),
      h(isFolder ? FolderIcon : getIcon(node.type), {}),
      node === newNode ?
        h(NameInput, {
          key: 'new',
          name: '',
          label: translate(isFolder ? 'Folder name' : 'Name'),
          placeholder: translate('name'),
          onSave: (name) => {
            if (name.trim()) {
              if (isFolder) {
                setFocused(onCreateFolder(newIn, name));
              } else {

                // the new view is the selected row
                setFocused(null);
                onCreateView(name);
              }
            }
          },
          onClose: onStopNew
        }) : node.id === renamed ?
        h(NameInput, {
          // the label of a relationship also has its ends
          name: isFolder ? node.label : node.object.name || '',
          label: translate(isFolder ? 'Folder name' : 'Name'),
          placeholder: isFolder ? undefined : translate(getTypeName(node.type) || node.type),
          onSave: (name) => {
            if (isFolder) {
              onRenameFolder(node.id, name);
            } else {
              moved.current = onRenameObject(node.object, name);
            }
          },
          onClose: () => setRenamed(null)
        }) :
        h('span', { class: 'ajs-tree-label' }, node.label),
      // a click on the row only selects the view, a double-click renames it
      node.type === VIEW && node !== newNode && node.object !== openedView && node.id !== renamed && h('span', {
        class: 'ajs-tree-actions',
        onClick: (event) => event.stopPropagation(),
        onDblClick: (event) => event.stopPropagation()
      },
      h('button', {
        type: 'button',
        class: 'ajs-edit-button ajs-tree-open',
        tabIndex: -1,
        title: translate('Open the view'),
        onClick: () => {
          choose(node);
          onOpen(node.object);
        }
      }, h(OpenIcon))),
      canCreateIn(node) && node.id !== renamed && h('span', {
        class: 'ajs-tree-actions',
        onClick: (event) => event.stopPropagation(),
        onDblClick: (event) => event.stopPropagation()
      },
      h('button', {
        type: 'button',
        class: 'ajs-edit-button ajs-tree-add',
        tabIndex: -1,
        title: translate(node.holdsViews ? 'Create a view' : 'Create a folder in this one'),
        onClick: () => create(node)
      }, h(CreateIcon)),
      onRemoveFolder && h('button', {
        type: 'button',
        class: 'bio-properties-panel-remove-entry ajs-tree-remove',
        tabIndex: -1,
        title: translate('Delete the folder, not its objects'),
        onClick: () => remove(node)
      }, h(DeleteIcon)))
      );
    })
  );
}

function getTitle(node, translate) {
  if (node.children) {
    return node.label;
  }

  const title = node.label + ' [' + translate(getTypeName(node.type) || node.type) + ']';

  return node.shown ? title : title + ' - ' + translate('in no view');
}

function countObjects(nodes) {
  return nodes.reduce((count, node) => count + (node.children ? countObjects(node.children) : 1), 0);
}
