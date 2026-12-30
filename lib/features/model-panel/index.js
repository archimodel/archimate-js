import PropertiesPanelModule from '../properties-panel';

import ModelPanel from './ModelPanel';

/**
 * The "Model" panel, with the "Details" panel that it needs:
 *
 *   new Modeler({
 *     additionalModules: [ ModelPanelModule ],
 *     modelPanel: { parent: '#model' },
 *     propertiesPanel: { parent: '#details' }
 *   });
 *
 * with assets/properties-panel.css.
 */
export default {
  __depends__: [ PropertiesPanelModule ],
  __init__: [ 'modelPanel' ],
  modelPanel: [ 'type', ModelPanel ]
};
