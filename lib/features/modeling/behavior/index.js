import AppendBehavior from './AppendBehavior';
import FigureBehavior from './FigureBehavior';
import FixHoverBehavior from './FixHoverBehavior';
import ImportDockingFix from './ImportDockingFix';
import LabelBehavior from './LabelBehavior';
import StrengthLabelBehavior from './StrengthLabelBehavior';
import ReplaceElementBehaviour from './ReplaceElementBehaviour';
import UnclaimIdBehavior from './UnclaimIdBehavior';
import ConnectionToConnectionBehavior from './ConnectionToConnectionBehavior';
import AttachmentBehavior from './AttachmentBehavior';
import JunctionBehavior from './JunctionBehavior';
import NestingBehavior from './NestingBehavior';
import SameConceptBehavior from './SameConceptBehavior';
import SpecializationBehavior from './SpecializationBehavior';
import ViewBehavior from './ViewBehavior';

export default {

  __depends__: [
      // PopupMenuModule
    ],

  __init__: [
    'appendBehavior',
    'figureBehavior',
    'fixHoverBehavior',
    'importDockingFix',
    'labelBehavior',
    'strengthLabelBehavior',
    'replaceElementBehaviour',
    'unclaimIdBehavior',
    'connectionToConnectionBehavior',
    'attachmentBehavior',
    'junctionBehavior',
    'nestingBehavior',
    'sameConceptBehavior',
    'specializationBehavior',
    'viewBehavior',
  ],
  appendBehavior: [ 'type', AppendBehavior ],
  figureBehavior: [ 'type', FigureBehavior ],
  fixHoverBehavior: [ 'type', FixHoverBehavior ],
  importDockingFix: [ 'type', ImportDockingFix ],
  labelBehavior: [ 'type', LabelBehavior ],
  strengthLabelBehavior: [ 'type', StrengthLabelBehavior ],
  replaceElementBehaviour: [ 'type', ReplaceElementBehaviour ],
  unclaimIdBehavior: [ 'type', UnclaimIdBehavior ],
  connectionToConnectionBehavior: [ 'type', ConnectionToConnectionBehavior ],
  attachmentBehavior: [ 'type', AttachmentBehavior ],
  junctionBehavior: [ 'type', JunctionBehavior ],
  nestingBehavior: [ 'type', NestingBehavior ],
  sameConceptBehavior: [ 'type', SameConceptBehavior ],
  specializationBehavior: [ 'type', SpecializationBehavior ],
  viewBehavior: [ 'type', ViewBehavior ],
};
