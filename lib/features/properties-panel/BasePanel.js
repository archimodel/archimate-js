import { Component, h, render } from '@bpmn-io/properties-panel/preact';

import { ArrowIcon } from '@bpmn-io/properties-panel';

import { domify, event as domEvent, query as domQuery } from 'min-dom';

import { isRedo, isUndo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import { CloseIcon } from './Icons';

const DEFAULT_WIDTH = 300,
      MIN_WIDTH = 200,
      MIN_CANVAS_WIDTH = 200,
      KEYBOARD_STEP = 20;

/**
 * A panel at the right of the canvas: a title bar and a content. Closed, it is a narrow bar with its
 * title, that opens it again. Its left edge changes its width. Sub classes give the content with `renderContent`.
 *
 * Fires `<name>.attach`, `<name>.detach` and `<name>.toggle` ({ open }).
 */
export default class BasePanel {

  /**
   * @param {string} name name of the service, prefix of its events
   * @param {string} title
   * @param {{ parent?: HTMLElement|string, open?: boolean, width?: number }} [config]
   * @param {Injector} injector
   */
  constructor(name, title, config, injector) {
    this._name = name;
    this._title = title;
    this._injector = injector;
    this._eventBus = injector.get('eventBus');
    this._open = !config || config.open !== false;
    this._width = config && config.width || DEFAULT_WIDTH;
    this._root = null;

    this._container = domify('<div class="ajs-panel" tabindex="-1"></div>');

    const parent = config && config.parent;

    this._eventBus.on('diagram.init', () => {
      if (parent) {
        this.attachTo(parent);
      }
    });

    this._eventBus.on('diagram.destroy', () => {
      this.detach();
      render(null, this._container);
      this._root = null;
    });

    setupKeyboard(this._container, injector);
  }

  /**
   * @param {HTMLElement|string} parent a node, or its CSS selector
   */
  attachTo(parent) {
    const parentNode = typeof parent === 'string' ? domQuery(parent) : parent;

    if (!parentNode) {
      throw new Error('parent of <' + this._name + '> not found');
    }

    this.detach();

    parentNode.appendChild(this._container);

    this.update();

    this._eventBus.fire(this._name + '.attach');
  }

  detach() {
    if (this._container.parentNode) {
      this._container.parentNode.removeChild(this._container);

      this._eventBus.fire(this._name + '.detach');
    }
  }

  isOpen() {
    return this._open;
  }

  /**
   * @param {boolean} [open] by default, the other state
   */
  toggle(open = !this._open) {
    if (open === this._open) {
      return;
    }

    this._open = open;

    this.update();

    // the canvas takes the place left by the panel
    this._injector.get('canvas').resized();

    this._eventBus.fire(this._name + '.toggle', { open });
  }

  getWidth() {
    return this._width;
  }

  /**
   * @param {number} width in pixels; the panel and the canvas keep a minimal width
   */
  setWidth(width) {
    const canvas = this._injector.get('canvas'),
          maxWidth = this._container.offsetWidth + canvas.getContainer().clientWidth - MIN_CANVAS_WIDTH;

    this._width = Math.round(Math.max(MIN_WIDTH, Math.min(width, maxWidth)));

    this.update();

    // now, and not with the next drawing: the canvas reads its new size
    this._container.style.width = this._width + 'px';

    canvas.resized();
  }

  /** Draw the panel again, e.g. after a change of the model */
  update() {
    if (this._root) {
      return this._root.forceUpdate();
    }

    if (this._container.parentNode) {
      render(h(PanelRoot, {
        ref: (root) => { this._root = root; },
        panel: this
      }), this._container);
    }
  }

  /**
   * @return {string} the text of the title
   */
  getTitle() {
    return this._injector.get('translate')(this._title);
  }

  /**
   * @return {preact.VNode}
   */
  renderTitle() {
    return h('span', null, this.getTitle());
  }

  /**
   * @return {preact.VNode|null}
   */
  renderContent() {
    return null;
  }
}

class PanelRoot extends Component {
  render() {
    const panel = this.props.panel,
          translate = panel._injector.get('translate'),
          title = translate(panel._title);

    panel._container.classList.toggle('ajs-panel-closed', !panel.isOpen());
    panel._container.style.width = panel.isOpen() ? panel.getWidth() + 'px' : '';

    if (!panel.isOpen()) {
      return h('button', {
        type: 'button',
        class: 'ajs-panel-open',
        title: translate('Open {title}', { title }),
        onClick: () => panel.toggle(true)
      }, h(ArrowIcon, { class: 'ajs-panel-open-arrow' }), h('span', null, panel.getTitle()));
    }

    return [
      h(ResizeHandle, { key: 'resize', panel, label: translate('Resize {title}', { title }) }),
      h('div', { class: 'ajs-panel-title', key: 'title' },
        panel.renderTitle(),
        h('button', {
          type: 'button',
          class: 'ajs-panel-close',
          title: translate('Close'),
          onClick: () => panel.toggle(false)
        }, h(CloseIcon))
      ),
      h('div', { class: 'ajs-panel-content', key: 'content' }, panel.renderContent())
    ];
  }
}

// the left edge of a panel: dragged, or moved with the arrow keys
function ResizeHandle({ panel, label }) {
  const start = (event) => {
    if (event.button) {
      return;
    }

    const handle = event.currentTarget,
          offset = event.clientX + panel.getWidth();

    // no text is selected, and the edge does not get the focus: it would stay blue
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);

    const move = ({ clientX }) => panel.setWidth(offset - clientX);

    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true });
  };

  const handleKeyDown = (event) => {
    const step = { ArrowLeft: KEYBOARD_STEP, ArrowRight: -KEYBOARD_STEP }[event.key];

    if (step) {
      event.preventDefault();
      panel.setWidth(panel.getWidth() + step);
    }
  };

  return h('div', {
    class: 'ajs-panel-resize',
    role: 'separator',
    tabIndex: 0,
    title: label,
    'aria-label': label,
    'aria-orientation': 'vertical',
    'aria-valuenow': panel.getWidth(),
    'aria-valuemin': MIN_WIDTH,
    onPointerDown: start,
    onKeyDown: handleKeyDown
  });
}

// undo and redo from a field of a panel, as on the canvas
export function setupKeyboard(container, injector) {
  const commandStack = injector.get('commandStack', false);

  if (!commandStack) {
    return;
  }

  domEvent.bind(container, 'keydown', (event) => {
    if (isUndo(event)) {
      commandStack.undo();
    } else if (isRedo(event)) {
      commandStack.redo();
    } else {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
  });
}
