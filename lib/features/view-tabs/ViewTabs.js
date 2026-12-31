import { h, render } from '@bpmn-io/properties-panel/preact';

import { domify, query as domQuery } from 'min-dom';

import { ARCHIMATE_VIEW } from '../../metamodel/Concept';
import { getNameOrType } from '../../util/ConceptUtil';
import { getViews, is } from '../../util/ModelUtil';

import { setupKeyboard } from '../properties-panel/BasePanel';

import ViewTabsView from './ViewTabsView';

/**
 * A tab for each open view: showing a view adds its tab, a tab shows its view again. A view
 * whose tab is closed stays in the model, and its changes can still be undone: that opens it
 * again.
 *
 * @param {Object} config config.viewTabs: { parent }
 */
export default class ViewTabs {

  constructor(config, injector, eventBus) {
    this._injector = injector;
    this._views = [];
    this._container = domify('<div class="ajs-view-tabs" tabindex="-1"></div>');

    const parent = config && config.parent;

    eventBus.on('diagram.init', () => parent && this.attachTo(parent));

    eventBus.on('diagram.destroy', () => {
      render(null, this._container);
      this._container.remove();
    });

    // another model
    eventBus.on('diagram.clear', () => {
      this._views = [];
      this._update();
    });

    eventBus.on('root.set', ({ element }) => {
      const view = element.businessObject;

      if (is(view, ARCHIMATE_VIEW) && !this._views.includes(view)) {
        this._views = [ ...this._views, view ];
      }

      this._update();
    });

    // a new name, or a view that is no longer in the model
    eventBus.on('commandStack.changed', () => {
      const views = getViews(injector.get('archimatejs').getModel());

      this._views = this._views.filter(view => views.includes(view));
      this._update();
    });

    setupKeyboard(this._container, injector);
  }

  /**
   * @param {HTMLElement|string} parent a node, or its CSS selector
   */
  attachTo(parent) {
    const parentNode = typeof parent === 'string' ? domQuery(parent) : parent;

    if (!parentNode) {
      throw new Error('parent of <viewTabs> not found');
    }

    parentNode.appendChild(this._container);
    this._update();
  }

  /**
   * @return {Array<ModdleElement>} the views that have a tab
   */
  getViews() {
    return this._views.slice();
  }

  /**
   * Close the tab of a view; the last one stays.
   *
   * @param {ModdleElement} view
   *
   * @return {Promise}
   */
  async close(view) {
    const index = this._views.indexOf(view);

    if (index === -1 || this._views.length === 1) {
      return;
    }

    const isCurrent = view === this._getCurrent();

    this._views = this._views.filter(other => other !== view);

    if (isCurrent) {
      await this._show(this._views[Math.min(index, this._views.length - 1)]);
    }

    this._update();
  }

  _show(view) {
    return this._injector.get('archimatejs').showView(view);
  }

  _getCurrent() {
    const root = this._injector.get('canvas').getRootElement();

    return root && root.businessObject;
  }

  _update() {
    if (!this._container.parentNode) {
      return;
    }

    // not getRootElement: it would create a root while the diagram is cleared
    const current = this._views.length ? this._getCurrent() : null;

    render(h(ViewTabsView, {
      tabs: this._views.map(view => ({ view, id: view.id, name: getNameOrType(view) })),
      current,
      onShow: (view) => this._show(view),
      onClose: (view) => this.close(view),
      translate: this._injector.get('translate')
    }), this._container);
  }
}

ViewTabs.$inject = [ 'config.viewTabs', 'injector', 'eventBus' ];
