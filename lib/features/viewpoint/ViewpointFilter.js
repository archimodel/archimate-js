import { getVisual } from 'diagram-js/lib/util/GraphicsUtil';

import { isInViewpoint, isKnownViewpoint } from '../../metamodel/Viewpoints';

var OUTSIDE_OPACITY = 0.3;

/**
 * Applies the viewpoint of the current view: the elements that are not in it, and the
 * connexions from or to them, are drawn semi-transparent (in the exported SVG too).
 *
 * Fires `viewpoint.changed` ({ viewpoint }) when the current view has another viewpoint: the
 * palette only keeps its elements.
 */
export default function ViewpointFilter(eventBus, canvas, elementRegistry) {
  this._eventBus = eventBus;
  this._canvas = canvas;
  this._elementRegistry = elementRegistry;
  this._viewpoint = undefined;

  var self = this;

  // another view, the same one once it is drawn
  eventBus.on([ 'root.set', 'import.render.complete' ], function() {
    self._update();
  });

  eventBus.on('commandStack.changed', function(event) {

    // the view is being closed
    if (event.trigger === 'clear') {
      return;
    }

    var changed = self._update();

    if (changed.length) {

      // e.g. for the minimap
      eventBus.fire('elements.changed', { elements: changed });
    }
  });
}

ViewpointFilter.$inject = [ 'eventBus', 'canvas', 'elementRegistry' ];

/**
 * @return {boolean} does the current view have a viewpoint that limits its elements?
 */
ViewpointFilter.prototype.isActive = function() {
  return isKnownViewpoint(this._viewpoint);
};

/**
 * @param {string} type e.g. 'BusinessActor'
 *
 * @return {boolean} is the element type in the viewpoint of the current view?
 */
ViewpointFilter.prototype.isAllowed = function(type) {
  return isInViewpoint(this._viewpoint, type);
};

/**
 * @param {djs.model.Base} element
 *
 * @return {boolean} is the element, or an end of the connexion, out of the viewpoint?
 */
ViewpointFilter.prototype.isOutside = function(element) {

  // the name of a relationship
  element = element.labelTarget || element;

  if (element.waypoints) {
    return [ element.source, element.target ].some(function(end) {
      return !!end && this.isOutside(end);
    }, this);
  }

  return !this.isAllowed(element.type);
};

ViewpointFilter.prototype._update = function() {
  var canvas = this._canvas,
      root = canvas.getRootElement(),
      view = root.businessObject,
      viewpoint = view && view.viewpoint;

  if (viewpoint !== this._viewpoint) {
    this._viewpoint = viewpoint;
    this._eventBus.fire('viewpoint.changed', { viewpoint: viewpoint });
  }

  // the visual stays when an element is drawn again, and does not hold the nested elements
  return this._elementRegistry.filter(function(element, gfx) {
    // the other open views have their own viewpoint
    var visual = element.parent && canvas.findRoot(element) === root && getVisual(gfx),
        isOutside = !!visual && this.isOutside(element);

    if (!visual || visual.hasAttribute('opacity') === isOutside) {
      return false;
    }

    if (isOutside) {
      visual.setAttribute('opacity', OUTSIDE_OPACITY);
    } else {
      visual.removeAttribute('opacity');
    }

    return true;
  }.bind(this));
};
