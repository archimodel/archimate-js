import {
  elementToString
} from './Util';

import { logger } from "../util/Logger";
import { getViews } from '../util/ModelUtil';
import { ARCHIMATE_DIAGRAMS, ARCHIMATE_VIEW, ARCHIMATE_VIEWS } from '../metamodel/Concept';

/**
 * The displayGraphicalView result.
 *
 * @typedef {Object} importArchimateDiagramResult
 *
 * @property {Array<string>} warnings
 */

/**
* The displayGraphicalView error.
*
* @typedef {Error} importArchimateDiagramError
*
* @property {Array<string>} warnings
*/

/**
 * Import the definitions into a BaseViewer (inherits from diagram-js).
 *
 * Errors and warnings are reported through the specified callback.
 *
 * @param  {BaseViewer} baseViewer
 * @param  {ModdleElement<Model>} model
 * @param  {ModdleElement<View>} [view] the archimate view to be rendered (if not provided, the first one will be rendered)
 *
 * Returns {Promise<importArchimateDiagramResult, importArchimateDiagramError>}
 */
export function displayGraphicalView(baseViewer, model, view) {

  var ArchimateImporter,
      eventBus,
      translate;

  var error,
      warnings = [];

  function renderViewElements(model, viewId) {

    logger.log('renderViewElements(model, viewId)');
    logger.log({ model, viewId });

    // get all views from the model
    var views = getViews(model),
        view;

    if (viewId) {

      // viewId is the <view> to display (BaseViewer#openView resolves ids)
      if (views.indexOf(viewId) === -1) {
        throw new Error(translate('can\'t find this view in model'));
      }

      view = viewId;
    } else {

      // no view given: display the first view of the model
      view = views[0];
    }

    // a model without view (allowed by the exchange format): add an empty one to draw on
    if (!view) {
      view = addDefaultView(model);
    }

    logger.log('found a view to display:');
    logger.log(view);

    var rootShape = ArchimateImporter.addRoot(view, model);

    // nodes first (connections need their source and target), parents before children
    (view.node || []).forEach(function(node) {
      try {
        exploreNodeTree(node, rootShape, rootShape);
      } catch (e) {
        console.error('failed to import {element}', { element: elementToString(node) });
        console.error(e);
      }
    });

    // a connection can connect another connection: add them once their ends are drawn
    var pending = (view.connection || []).slice(),
        added;

    do {
      added = false;

      pending = pending.filter(function(connection) {
        if (!ArchimateImporter.canAddConnection(connection)) {
          return true;
        }

        try {
          ArchimateImporter.addConnection(connection);
        } catch (e) {
          console.error('failed to import {element}', { element: elementToString(connection) });
          console.error(e);
        }

        added = true;

        return false;
      });
    } while (added && pending.length);

    pending.forEach(function(connection) {
      warnings.push(translate('connection {element} has no source or target', {
        element: elementToString(connection)
      }));
    });

    function exploreNodeTree(node, parentShape, rootShape) {

      var shape = ArchimateImporter.addElement(node, rootShape);
      shape.host = parentShape;

      (node.node || []).forEach(function(child) {
        exploreNodeTree(child, shape, rootShape);
      });
    }
  }

  function addDefaultView(model) {
    var archimateFactory = baseViewer.get('archimateFactory');

    if (!model.views) {
      model.views = archimateFactory.create(ARCHIMATE_VIEWS);
      model.views.$parent = model;
    }

    if (!model.views.diagrams) {
      model.views.diagrams = archimateFactory.create(ARCHIMATE_DIAGRAMS);
      model.views.diagrams.$parent = model.views;
    }

    var view = archimateFactory.create(ARCHIMATE_VIEW, { name: translate('Default View') });
    view.$parent = model.views.diagrams;
    model.views.diagrams.get('view').push(view);

    return view;
  }

  return new Promise(function(resolve, reject) {
    try {
      // init ArchimateImporter, eventBus and translate from baseViewer
      ArchimateImporter = baseViewer.get('ArchimateImporter');
      eventBus = baseViewer.get('eventBus');
      translate = baseViewer.get('translate');

      // eventBus.fire('import.render.start', { definitions: definitions });
      eventBus.fire('import.render.start', { model: model });

      //render(model, view);
      renderViewElements(model, view);

      eventBus.fire('import.render.complete', {
        error: error,
        warnings: warnings
      });

      return resolve({ warnings: warnings });
    } catch (e) {
      return reject(e);
    }
  });
}


