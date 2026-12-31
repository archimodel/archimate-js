import ViewTabs from './ViewTabs';

/**
 * The tabs of the open views:
 *
 *   new Modeler({
 *     additionalModules: [ ViewTabsModule ],
 *     viewTabs: { parent: '#tabs' }
 *   });
 *
 * with assets/properties-panel.css.
 */
export default {
  __init__: [ 'viewTabs' ],
  viewTabs: [ 'type', ViewTabs ]
};
