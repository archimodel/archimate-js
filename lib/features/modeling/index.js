import CoreModule from '../../core';
import BehaviorModule from './behavior';
import RulesModule from '../rules';
import OrderingModule from '../ordering';
import ReplaceModule from '../replace';

import CommandModule from 'diagram-js/lib/command';
import TooltipsModule from 'diagram-js/lib/features/tooltips';
import LabelSupportModule from 'diagram-js/lib/features/label-support';
import AttachSupportModule from 'diagram-js/lib/features/attach-support';
import SelectionModule from 'diagram-js/lib/features/selection';
import ChangeSupportModule from 'diagram-js/lib/features/change-support';
import SpaceToolModule from 'diagram-js/lib/features/space-tool';
import CreateModule from 'diagram-js/lib/features/create'
// import Layouter from 'diagram-js/lib/layout/BaseLayouter';

import NodeUpdater from './NodeUpdater';
import ConnectionUpdater from './ConnectionUpdater';
import Modeling from './Modeling';
import ArchimateLayouter from './ArchimateLayouter';
import Specializations from './Specializations';
import UnusedConcepts from './UnusedConcepts';


export default {
  __init__: [
    'modeling',
    'nodeUpdater',
    'connectionUpdater',
    'unusedConcepts'
  ],
  __depends__: [
    CoreModule,
    BehaviorModule,
    RulesModule,
    CreateModule,
    OrderingModule,
    ReplaceModule,
    CommandModule,
    TooltipsModule,
    LabelSupportModule,
    AttachSupportModule,
    SelectionModule,
    ChangeSupportModule,
    SpaceToolModule
  ],
  nodeUpdater: [ 'type', NodeUpdater ],
  connectionUpdater: [ 'type', ConnectionUpdater ],
  modeling: [ 'type', Modeling ],
  specializations: [ 'type', Specializations ],
  unusedConcepts: [ 'type', UnusedConcepts ],
  layouter: [ 'type', ArchimateLayouter ]
};