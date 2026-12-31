import inherits from 'inherits-browser';

import CoreModule from './core';
import TranslateModule from 'diagram-js/lib/i18n/translate';
import SelectionModule from 'diagram-js/lib/features/selection';
import OverlaysModule from 'diagram-js/lib/features/overlays';

import OpenViewsModule from './features/open-views';
import ViewpointModule from './features/viewpoint';

import BaseViewer from './BaseViewer';

/**
 * A read-only viewer of ArchiMate views: it opens a model, draws a view and
 * lets the user select elements. It has no navigation (see NavigatedViewer)
 * and no editing (see Modeler): modeling, commandStack, palette and context
 * pad are not available.
 *
 * @param {Object} [options] configuration options to pass to the viewer
 * @param {DOMElement} [options.container] the container to render the viewer in, defaults to body.
 * @param {string|number} [options.width] the width of the viewer
 * @param {string|number} [options.height] the height of the viewer
 * @param {Object} [options.moddleExtensions] extension packages to provide
 * @param {Array<didi.Module>} [options.modules] a list of modules to override the default modules
 * @param {Array<didi.Module>} [options.additionalModules] a list of modules to use with the default modules
 */
export default function Viewer(options) {
  BaseViewer.call(this, options);
}

inherits(Viewer, BaseViewer);

// modules the viewer is composed of
Viewer.prototype._modules = [
  CoreModule,
  TranslateModule,
  SelectionModule,
  OverlaysModule,
  OpenViewsModule,
  ViewpointModule
];

// default moddle extensions the viewer is composed of
Viewer.prototype._moddleExtensions = {};
