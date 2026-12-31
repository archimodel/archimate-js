import { h } from '@bpmn-io/properties-panel/preact';

import { isArray } from 'min-dash';

import BasePanel from '../properties-panel/BasePanel';

import { is } from '../../util/ModelUtil';
import { ARCHIMATE_VIEW } from '../../metamodel/Concept';
import { getConcept, getNameOrType } from '../../util/ConceptUtil';

import ModelPanelView from './ModelPanelView';
import ModelTitle from './ModelTitle';
import { createTree, findNode } from './ModelTree';
import { getRemoveChanges, getRenameChanges } from './ModelFolders';
import UpdateFoldersHandler from './UpdateFoldersHandler';

/**
 * The "Model" panel: the documentation and the properties of the model, and the tree of its
 * folders, elements, relationships and views. Its title is the name of the model, changed
 * with its pencil or a double-click.
 *
 * The folders can be renamed (double-click or F2) and removed (bin or Delete).
 *
 * An object chosen in the tree is shown in the "Details" panel and selected in the current view;
 * a double-click on a view opens it. The object selected in the view is shown in the tree.
 *
 * @param {Object} config config.modelPanel: { parent, open }
 */
export default class ModelPanel extends BasePanel {

  constructor(config, injector, eventBus, propertiesPanel) {
    super('modelPanel', 'Model', config, injector);

    this._propertiesPanel = propertiesPanel;
    this._tree = null;

    // none in a Viewer: read-only
    this._commandStack = injector.get('commandStack', false);

    if (this._commandStack) {
      this._commandStack.registerHandler('folders.update', UpdateFoldersHandler);
    }

    // the open sections, kept from one model to another
    const sections = {};

    this._layout = {
      getLayoutForKey: (path, defaultValue) => sections[path] ?? defaultValue,
      setLayoutForKey: (path, value) => {
        sections[path] = value;
        this.update();
      }
    };

    eventBus.on([ 'import.render.complete', 'commandStack.changed' ], () => {
      this._tree = null;
      this.update();
    });

    eventBus.on('propertiesPanel.updated', () => this.update());
  }

  /**
   * Show an object of the model in the "Details" panel.
   *
   * @param {ModdleElement} object a view, an element or a relationship
   */
  select(object) {
    this._propertiesPanel.showConcept(object);
  }

  /**
   * Open a view; nothing to do for the other objects.
   *
   * @param {ModdleElement} object
   *
   * @return {Promise}
   */
  async open(object) {
    const canvas = this._injector.get('canvas');

    if (!is(object, ARCHIMATE_VIEW) || canvas.getRootElement().businessObject === object) {
      return;
    }

    await this._injector.get('archimatejs').openView(object);

    canvas.zoom('fit-viewport');
  }

  /**
   * @param {string} id of a folder of the tree
   * @param {string} name
   */
  renameFolder(id, name) {
    const folder = findNode(this._tree, id);

    if (folder && name.trim() && name.trim() !== folder.label) {
      this._updateFolders(getRenameChanges, folder, name.trim());
    }
  }

  /**
   * Remove a folder, not the objects it holds: they go to the folder above it, or to the
   * default folder of their type.
   *
   * @param {string} id of a folder of the tree
   */
  removeFolder(id) {
    const folder = findNode(this._tree, id);

    if (folder && !folder.needed) {
      this._updateFolders(getRemoveChanges, folder);
    }
  }

  _updateFolders(getChanges, ...args) {
    const model = this._getModel(),
          factory = this._injector.get('archimateFactory');

    this._commandStack.execute('folders.update', { changes: getChanges(model, this._tree, ...args, factory) });
  }

  /**
   * @param {string} name an empty one is ignored: the model keeps its name
   */
  renameModel(name) {
    const model = this._getModel();

    if (name.trim() && name.trim() !== model.name) {
      this._injector.get('modeling').updateConcept(model, { name: name.trim() });
    }
  }

  // before a model is opened: the name of the panel
  getTitle() {
    const model = this._getModel();

    return model && model.name && model.name.trim() ? getNameOrType(model) : super.getTitle();
  }

  renderTitle() {
    const model = this._getModel();

    return h(ModelTitle, {
      key: model,
      name: this.getTitle(),
      onRename: model && this._injector.get('modeling', false) && ((name) => this.renameModel(name)),
      translate: this._injector.get('translate')
    });
  }

  _getModel() {
    return this._injector.get('archimatejs').getModel();
  }

  renderContent() {
    const injector = this._injector,
          model = this._getModel();

    // before a model is opened
    if (!model) {
      return null;
    }

    this._tree = this._tree || createTree(model);

    const element = this._propertiesPanel.getElement(),
          root = injector.get('canvas').getRootElement();

    return h(ModelPanelView, {

      // another model (it may have the same identifier), another tree
      key: model,
      model,
      tree: this._tree,
      selected: element && !isArray(element) ? getConcept(element) : undefined,
      openedView: root && root.businessObject,
      onSelect: (object) => this.select(object),
      onOpen: (object) => this.open(object),
      onRenameFolder: this._commandStack && ((id, name) => this.renameFolder(id, name)),
      onRemoveFolder: this._commandStack && ((id) => this.removeFolder(id)),
      layout: this._layout,
      eventBus: this._eventBus,
      modeling: injector.get('modeling', false),
      debounce: injector.get('debounceInput'),
      translate: injector.get('translate')
    });
  }
}

ModelPanel.$inject = [ 'config.modelPanel', 'injector', 'eventBus', 'propertiesPanel' ];
