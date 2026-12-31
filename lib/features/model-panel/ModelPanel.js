import { h } from '@bpmn-io/properties-panel/preact';

import { isArray } from 'min-dash';

import BasePanel from '../properties-panel/BasePanel';

import { is } from '../../util/ModelUtil';
import { ARCHIMATE_RELATIONSHIP, ARCHIMATE_VIEW } from '../../metamodel/Concept';
import { getConcept, getNameOrType } from '../../util/ConceptUtil';

import ModelPanelView, { GROUP_BY_FOLDER, GROUP_BY_LAYER } from './ModelPanelView';
import ModelTitle from './ModelTitle';
import { createLayerTree, createTree, findNode, getItemId } from './ModelTree';
import { getCreateViewChanges } from './ModelViews';
import { getCreateChanges, getRemoveChanges, getRenameChanges } from './ModelFolders';
import UpdateModelHandler from './UpdateModelHandler';

/**
 * The "Model" panel: the documentation and the properties of the model, and the tree of its
 * folders, elements, relationships and views. Its title is the name of the model, changed
 * with its pencil or a double-click.
 *
 * The objects are shown by layer, in folders that are always the same, or in the folders of the
 * model, that can be created (+), renamed (double-click or F2) and removed (bin or Delete).
 *
 * An object chosen in the tree is shown in the "Details" panel and selected in the current view;
 * the button of a view (or Enter) opens it, a double-click (or F2) renames an object, + on the folder
 * of the views creates one. The object selected in the view is shown in the tree.
 *
 * @param {Object} config config.modelPanel: { parent, open }
 */
export default class ModelPanel extends BasePanel {

  constructor(config, injector, eventBus, propertiesPanel) {
    super('modelPanel', 'Model', config, injector);

    this._propertiesPanel = propertiesPanel;
    this._tree = null;

    // kept from one model to another
    this._grouping = GROUP_BY_LAYER;

    // none in a Viewer: read-only
    this._commandStack = injector.get('commandStack', false);

    if (this._commandStack) {
      this._commandStack.registerHandler('model.update', UpdateModelHandler);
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
    if (is(object, ARCHIMATE_VIEW)) {
      await this._injector.get('archimatejs').showView(object);
    }
  }

  /**
   * @param {string|null} parentId a folder of the tree, null at the root
   * @param {string} name
   *
   * @return {string} the id of the new folder in the tree
   */
  createFolder(parentId, name) {
    const parent = parentId === null ? null : findNode(this._tree, parentId);

    const { item, changes } = getCreateChanges(
      this._getModel(), parent, name.trim(), this._injector.get('archimateFactory'));

    this._updateModel(changes);

    return getItemId(item);
  }

  /**
   * Create an empty view and open it.
   *
   * @param {string} name
   *
   * @return {Promise}
   */
  createView(name) {
    const { view, changes } = getCreateViewChanges(
      this._getModel(), name.trim(), this._injector.get('archimateFactory'));

    this._updateModel(changes);

    return this.open(view);
  }

  /**
   * @param {string} id of a folder of the tree
   * @param {string} name
   */
  renameFolder(id, name) {
    const folder = findNode(this._tree, id);

    if (folder && name.trim() && name.trim() !== folder.label) {
      this._updateModel(getRenameChanges(folder, name.trim()));
    }
  }

  /**
   * @param {ModdleElement} object a view, an element or a relationship
   * @param {string} name an empty one is ignored, but for a relationship: it may have no name
   *
   * @return {boolean} true if the name changed
   */
  renameObject(object, name) {
    const newName = name.trim();

    if (newName === (object.name || '') || !newName && !is(object, ARCHIMATE_RELATIONSHIP)) {
      return false;
    }

    this._injector.get('modeling').updateConcept(object, { name: newName });

    return true;
  }

  /**
   * Remove a folder, not the objects it holds: they go to the folder above it, or to the root.
   *
   * @param {string} id of a folder of the tree
   */
  removeFolder(id) {
    const folder = findNode(this._tree, id);

    if (folder) {
      this._updateModel(getRemoveChanges(this._getModel(), folder));
    }
  }

  /**
   * @param {string} grouping 'folder', the folders of the model, or 'layer'
   */
  setGrouping(grouping) {
    this._grouping = grouping;
    this._tree = null;
    this.update();
  }

  _updateModel(changes) {
    this._commandStack.execute('model.update', { changes });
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

    const isByFolder = this._grouping === GROUP_BY_FOLDER,
          canChange = this._commandStack && isByFolder;

    this._tree = this._tree || (isByFolder ? createTree : createLayerTree)(model);

    const element = this._propertiesPanel.getElement(),
          root = injector.get('canvas').getRootElement();

    return h(ModelPanelView, {

      // another model (it may have the same identifier), another tree
      key: model,
      model,
      tree: this._tree,
      grouping: this._grouping,
      onGroup: (grouping) => this.setGrouping(grouping),
      selected: element && !isArray(element) ? getConcept(element) : undefined,
      openedView: root && root.businessObject,
      onSelect: (object) => this.select(object),
      onOpen: (object) => this.open(object),
      onCreateFolder: canChange && ((parentId, name) => this.createFolder(parentId, name)),
      onCreateView: this._commandStack && !isByFolder && ((name) => this.createView(name)),
      onRenameFolder: canChange && ((id, name) => this.renameFolder(id, name)),
      onRenameObject: injector.get('modeling', false) && ((object, name) => this.renameObject(object, name)),
      onRemoveFolder: canChange && ((id) => this.removeFolder(id)),
      layout: this._layout,
      eventBus: this._eventBus,
      modeling: injector.get('modeling', false),
      debounce: injector.get('debounceInput'),
      translate: injector.get('translate')
    });
  }
}

ModelPanel.$inject = [ 'config.modelPanel', 'injector', 'eventBus', 'propertiesPanel' ];
