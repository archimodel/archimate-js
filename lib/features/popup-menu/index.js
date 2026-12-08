import PopupMenuModule from 'diagram-js/lib/features/popup-menu';
import CreateModule from 'diagram-js/lib/features/create'
//import ReplaceModule from '../replace';

import ConnectionMenuProvider from './ConnectionMenuProvider';
import ElementRefMenuProvider from './ElementRefMenuProvider';
import TextMenuProvider from './TextMenuProvider';
import ColorMenuProvider from './ColorMenuProvider';
import StyleMenuProvider from './StyleMenuProvider';
import AccessTypeMenuProvider from './AccessTypeMenuProvider';
import StrengthPanel from './StrengthPanel';
import NestingMenuProvider from './NestingMenuProvider';

export default {
  __depends__: [
    PopupMenuModule,
    CreateModule,
  //  ReplaceModule
  ],
  __init__: [
    'connectionMenuProvider',
    'elementRefMenuProvider',
    'textMenuProvider',
    'colorMenuProvider',
    'styleMenuProvider',
    'accessTypeMenuProvider',
    'strengthPanel',
    'nestingMenuProvider'
 ],
  connectionMenuProvider: [ 'type', ConnectionMenuProvider ],
  elementRefMenuProvider : [ 'type', ElementRefMenuProvider ],
  textMenuProvider: [ 'type', TextMenuProvider],
  colorMenuProvider: [ 'type', ColorMenuProvider ],
  styleMenuProvider: [ 'type', StyleMenuProvider ],
  accessTypeMenuProvider: [ 'type', AccessTypeMenuProvider ],
  strengthPanel: [ 'type', StrengthPanel ],
  nestingMenuProvider: [ 'type', NestingMenuProvider ]
};