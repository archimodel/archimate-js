import { h } from '@bpmn-io/properties-panel/preact';

import { find, isArray } from 'min-dash';

import BasePanel from './BasePanel';
import ImageLibrary, { IMAGE_LIBRARY } from './ImageLibrary';
import ObjectTitle from './ObjectTitle';
import PropertiesManager, { PROPERTIES_MANAGER } from './PropertiesManager';
import PropertiesPanelView from './PropertiesPanelView';
import SpecializationsManager, { SPECIALIZATIONS_MANAGER } from './SpecializationsManager';

import { VIEW, is } from '../../util/ModelUtil';
import { ARCHIMATE_VIEW } from '../../metamodel/Concept';
import { getConcept, getDrawnElements, getNameOrType, isInModel } from '../../util/ConceptUtil';

const DEFAULT_PRIORITY = 1000,
      HIGH_PRIORITY = 2000;

// the fields of the "Details" and "Model" panels
const DOCUMENTATION_FIELDS = [ 'documentation', 'model-documentation' ];

/**
 * The "Details" panel: the attributes of the selection, of the view when nothing is selected,
 * or of an object of the model that the current view does not show (`showConcept`).
 *
 * As in bpmn-js-properties-panel, the groups come from providers:
 * `getGroups(element) => (groups) => groups`.
 *
 * Fires `propertiesPanel.updated` ({ element }) when it shows another element.
 *
 * @param {Object} config config.propertiesPanel: { parent, open }
 */
export default class PropertiesPanel extends BasePanel {

  constructor(config, injector, eventBus, feelPopup) {
    super('propertiesPanel', 'Details', config, injector);

    this._element = null;

    // the open groups, kept from one element to another
    this._layout = {};

    eventBus.on('selection.changed', ({ newSelection }) => {
      if (newSelection.length > 1) {
        return this._show(newSelection);
      }

      this._show(newSelection[0] || this._getRoot());
    });

    eventBus.on([ 'root.set', 'import.render.complete' ], () => this._show(this._getRoot()));

    eventBus.on([ 'commandStack.changed', 'elements.changed' ], () => this._refresh());

    eventBus.on('propertiesPanel.providersChanged', () => this.update());

    feelPopup.registerProvider(PROPERTIES_MANAGER, (props) => h(PropertiesManager, { ...props, injector }));
    feelPopup.registerProvider(IMAGE_LIBRARY, (props) => h(ImageLibrary, { ...props, injector }));
    feelPopup.registerProvider(SPECIALIZATIONS_MANAGER, (props) => h(SpecializationsManager, { ...props, injector }));

    // the title of the large editor, before it is drawn
    eventBus.on('propertiesPanelPopup.open', HIGH_PRIORITY, ({ config }) => {
      if (DOCUMENTATION_FIELDS.includes(config.entryId)) {
        config.title = getNameOrType(getConcept(config.element)) + ' - ' + injector.get('translate')('Documentation');
      }
    });
  }

  /**
   * @return {djs.model.Base|Array<djs.model.Base>|null} what the panel shows
   */
  getElement() {
    return this._element;
  }

  /**
   * Show an object of the model: an element, a relationship or a view. The nodes and connexions
   * of the current view that show it are selected.
   *
   * @param {ModdleElement} concept
   */
  showConcept(concept) {
    const canvas = this._injector.get('canvas'),
          selection = this._injector.get('selection'),
          drawn = getDrawnElements(this._injector.get('elementRegistry'), concept)
            .filter((element) => canvas.findRoot(element) === canvas.getRootElement());

    if (drawn.length) {
      selection.select(drawn[0]);
      canvas.scrollToElement(drawn[0]);

      return;
    }

    selection.select(null);

    if (concept !== getConcept(this._getRoot())) {

      // no node nor connexion: only the attributes of the object itself
      this._show({
        id: concept.id,
        type: is(concept, ARCHIMATE_VIEW) ? VIEW : concept.type,
        businessObject: concept
      });
    }
  }

  /**
   * @param {number} [priority]
   * @param {{ getGroups: Function }} provider
   */
  registerProvider(priority, provider) {
    if (!provider) {
      provider = priority;
      priority = DEFAULT_PRIORITY;
    }

    this._eventBus.on('propertiesPanel.getProviders', priority, (event) => {
      event.providers.push(provider);
    });

    this._eventBus.fire('propertiesPanel.providersChanged');
  }

  // nothing or several elements: the name of the panel
  renderTitle() {
    const element = this._element;

    return element && !isArray(element) ?
      h(ObjectTitle, { element, translate: this._injector.get('translate') }) :
      super.renderTitle();
  }

  renderContent() {
    const element = this._element;

    return h(PropertiesPanelView, {
      element,
      groups: element && !isArray(element) ? this._getGroups(element) : [],
      layout: this._layout,
      onLayoutChanged: (layout) => { this._layout = layout; },
      eventBus: this._eventBus,
      translate: this._injector.get('translate')
    });
  }

  _getGroups(element) {
    const event = this._eventBus.createEvent({
      type: 'propertiesPanel.getProviders',
      providers: []
    });

    this._eventBus.fire(event);

    return event.providers.reduce((groups, provider) => provider.getGroups(element)(groups), []);
  }

  _getRoot() {
    const root = this._injector.get('canvas').getRootElement();

    // before a view is opened
    return root && !root.isImplicit && root.businessObject ? root : null;
  }

  _show(element) {
    if (element && !isArray(element)) {

      // the name or the strength of a relationship: its connexion
      element = element.labelTarget || element;
    }

    this._element = element;

    this.update();

    this._eventBus.fire('propertiesPanel.updated', { element });
  }

  _refresh() {
    const element = this._element;

    if (!element || isArray(element)) {
      return this.update();
    }

    const elementRegistry = this._injector.get('elementRegistry'),
          drawn = find(elementRegistry.getAll(), (other) => other === element);

    // removed from the view or from the model
    if (!drawn && !isInModel(this._injector.get('archimatejs').getModel(), element.businessObject)) {
      return this._show(this._getRoot());
    }

    this.update();
  }
}

PropertiesPanel.$inject = [ 'config.propertiesPanel', 'injector', 'eventBus', 'feelPopup' ];
