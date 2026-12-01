import DrawModule from '../draw';
import ImportModule from '../import';

import ArchimateFactory from './ArchimateFactory';
import ElementFactory from './ElementFactory';

/**
 * What every diagram needs to open and draw a model: rendering, import and
 * the factories turning model objects into diagram elements.
 * No editing (see features/modeling).
 */
export default {
  __depends__: [
    DrawModule,
    ImportModule
  ],
  archimateFactory: [ 'type', ArchimateFactory ],
  elementFactory: [ 'type', ElementFactory ]
};
