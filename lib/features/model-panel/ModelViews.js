import { ARCHIMATE_DIAGRAMS, ARCHIMATE_VIEW, ARCHIMATE_VIEWS } from '../../metamodel/Concept';
import { getViews } from '../../util/ModelUtil';

/**
 * What to change in the model to add an empty view, see UpdateModelHandler.
 *
 * @param {ModdleElement} model
 * @param {string} name
 * @param {ArchimateFactory} factory
 *
 * @return {{ view: ModdleElement, changes: Array<Change> }}
 */
export function getCreateViewChanges(model, name, factory) {
  var view = factory.create(ARCHIMATE_VIEW, { name: name }),
      views = model.views,
      diagrams = views && views.diagrams,
      changes = [];

  if (!views) {
    views = factory.create(ARCHIMATE_VIEWS);
    views.$parent = model;
    changes.push({ object: model, attribute: 'views', value: views });
  }

  if (!diagrams) {
    diagrams = factory.create(ARCHIMATE_DIAGRAMS);
    diagrams.$parent = views;
    changes.push({ object: views, attribute: 'diagrams', value: diagrams });
  }

  view.$parent = diagrams;
  changes.push({ object: diagrams, attribute: 'view', value: getViews(model).concat(view) });

  return { view: view, changes: changes };
}
