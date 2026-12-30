import { DebounceInputModule, FeelPopupModule } from '@bpmn-io/properties-panel';

import SelectionModule from 'diagram-js/lib/features/selection';
import TranslateModule from 'diagram-js/lib/i18n/translate';

import ArchimatePropertiesProvider from './ArchimatePropertiesProvider';
import PropertiesPanel from './PropertiesPanel';

/**
 * The "Details" panel. Add it to a Modeler, or to a Viewer (read-only):
 *
 *   new Modeler({
 *     additionalModules: [ PropertiesPanelModule ],
 *     propertiesPanel: { parent: '#details' }
 *   });
 *
 * with assets/properties-panel.css.
 */
export default {
  __depends__: [
    DebounceInputModule,

    // the large editor of a text area
    FeelPopupModule,
    SelectionModule,
    TranslateModule
  ],
  __init__: [
    'propertiesPanel',
    'archimatePropertiesProvider'
  ],
  propertiesPanel: [ 'type', PropertiesPanel ],
  archimatePropertiesProvider: [ 'type', ArchimatePropertiesProvider ]
};
