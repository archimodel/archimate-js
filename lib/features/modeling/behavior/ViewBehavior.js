import inherits from 'inherits-browser';

import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

// before the handlers and the other behaviors, that use the current view
var HIGH_PRIORITY = 5000;

/**
 * Undo and redo show the view in which the change was made.
 */
export default function ViewBehavior(eventBus, canvas) {
  CommandInterceptor.call(this, eventBus);

  // context of a command -> root element
  var roots = new WeakMap();

  function showRoot(event) {
    var root = roots.get(event.context);

    if (root) {
      canvas.setRootElement(root);
    } else {
      roots.set(event.context, canvas.getRootElement());
    }
  }

  this.execute(HIGH_PRIORITY, showRoot);
  this.revert(HIGH_PRIORITY, showRoot);
}

inherits(ViewBehavior, CommandInterceptor);

ViewBehavior.$inject = [ 'eventBus', 'canvas' ];
