import { h } from '@bpmn-io/properties-panel/preact';
import { useEffect, useRef, useState } from '@bpmn-io/properties-panel/preact/hooks';

import { ArrowIcon, DeleteIcon } from '@bpmn-io/properties-panel';

import { FolderIcon, getIcon } from '../properties-panel/Icons';

import { getTypeName } from '../../util/ModelUtil';

import { findFolders, getRows } from './ModelTree';
import NameInput from './NameInput';

// up to this number of objects, all the folders of a model are open at first
const OPEN_LIMIT = 100;

/**
 * The tree of a model. Keyboard: arrows to move, open and close the folders, Enter to open a view,
 * F2 to rename a folder, Delete to remove it.
 *
 * @param {Object} props
 * @param {Array<TreeNode>} props.nodes
 * @param {boolean} props.filtered all the folders are open
 * @param {ModdleElement} [props.selected]
 * @param {ModdleElement} [props.openedView] the current view
 * @param {(object: ModdleElement) => void} props.onSelect
 * @param {(object: ModdleElement) => void} props.onOpen
 * @param {(id: string, name: string) => void} [props.onRenameFolder] none: read-only
 * @param {(id: string) => void} [props.onRemoveFolder] none: read-only
 * @param {Function} props.translate
 */
export default function TreeView(props) {
  const { nodes, filtered, selected, openedView, onSelect, onOpen, onRenameFolder, onRemoveFolder, translate } = props;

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
  }, [ selected ]);

  const selectedId = selectedRow && selectedRow.node.id;

  useEffect(() => {
    const row = selectedId && ref.current.querySelector('[aria-selected="true"]');

    if (row) {
      row.scrollIntoView({ block: 'nearest' });
    }
  }, [ selectedId ]);

  const toggle = (node, open = !isOpen(node)) => setFolders({ ...folders, [node.id]: open });

  const rename = (node) => onRenameFolder && node.children && setRenamed(node.id),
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
            isSelected = !isFolder && node.object === selected;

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
          if (node.object) {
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
      node.id === renamed ?
        h(NameInput, {
          name: node.label,
          label: translate('Folder name'),
          onSave: (name) => onRenameFolder(node.id, name),
          onClose: () => setRenamed(null)
        }) :
        h('span', { class: 'ajs-tree-label' }, node.label),
      isFolder && onRemoveFolder && node.id !== renamed && h('button', {
        type: 'button',
        class: 'bio-properties-panel-remove-entry ajs-tree-remove',
        tabIndex: -1,
        disabled: node.needed,
        title: translate(node.needed ?
          'This folder cannot be deleted: its objects have no other folder' :
          'Delete the folder, not its objects'),
        onClick: (event) => {
          event.stopPropagation();
          remove(node);
        },
        onDblClick: (event) => event.stopPropagation()
      }, h(DeleteIcon))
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
