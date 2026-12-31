/**
 * The views that are drawn: the current one and the ones shown before it with
 * `BaseViewer#showView`. Each view is a root element of the canvas, with its own zoom and
 * scroll position.
 *
 * @param {EventBus} eventBus
 * @param {Canvas} canvas
 */
export default function OpenViews(eventBus, canvas) {
  this._canvas = canvas;

  var viewboxes = new WeakMap(),
      current = null;

  eventBus.on('diagram.clear', function() {
    current = null;
  });

  eventBus.on('root.set', function(event) {
    if (current) {

      // the canvas still has the viewbox of the view that it leaves
      viewboxes.set(current, canvas.viewbox());
    }

    current = event.element;

    var viewbox = viewboxes.get(current);

    if (viewbox) {
      var outer = canvas.getSize();

      // the size of the canvas may have changed
      canvas.viewbox({
        x: viewbox.x,
        y: viewbox.y,
        width: outer.width / viewbox.scale,
        height: outer.height / viewbox.scale
      });
    }
  });
}

OpenViews.$inject = [ 'eventBus', 'canvas' ];

/**
 * @param {ModdleElement} view
 *
 * @return {djs.model.Root|undefined} its root element, if the view is drawn
 */
OpenViews.prototype.getRoot = function(view) {
  return this._canvas.getRootElements().filter(function(root) {
    return root.businessObject === view;
  })[0];
};
