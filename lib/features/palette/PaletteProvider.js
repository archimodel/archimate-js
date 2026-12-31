import {
  assign
} from 'min-dash';

import { logger } from "../../util/Logger";
import * as CX from "../../metamodel/Concept";
import { APPLICATION_ELEMENT_MAP, BUSINESS_ELEMENT_MAP, IMP_MIG_ELEMENT_MAP, MOTIVATION_ELEMENT_MAP, NOTE, OTHER_ELEMENT_MAP, PHYSICAL_ELEMENT_MAP, STRATEGY_ELEMENT_MAP, TECHNOLOGY_ELEMENT_MAP } from '../../util/ModelUtil';

/**
 * A palette provider for Archimate elements: the ones of the viewpoint of the current view, all
 * of them without a viewpoint.
 */
export default function PaletteProvider(
    palette, create, elementFactory,
    spaceTool, lassoTool, handTool, translate,
    popupMenu, paletteGroups, viewpointFilter, eventBus) {

  this._palette = palette;
  this._create = create;
  this._elementFactory = elementFactory;
  this._spaceTool = spaceTool;
  this._lassoTool = lassoTool;
  this._handTool = handTool;
  this._translate = translate;
  this._popupMenu = popupMenu;
  this._paletteGroups = paletteGroups;
  this._viewpointFilter = viewpointFilter;

  // always wide enough for the names of the groups, even with the few elements of a viewpoint
  palette._needsCollapse = function() {
    return true;
  };

  palette.registerProvider(this);

  eventBus.on('viewpoint.changed', function() {
    palette._rebuild();
  });
}

PaletteProvider.$inject = [
  'palette',
  'create',
  'elementFactory',
  'spaceTool',
  'lassoTool',
  'handTool',
  'translate',
  'popupMenu',
  'paletteGroups',
  'viewpointFilter',
  'eventBus'
];


PaletteProvider.prototype.getPaletteEntries = function(element) {

  var actions = {},
    create = this._create,
    elementFactory = this._elementFactory,
    spaceTool = this._spaceTool,
    lassoTool = this._lassoTool,
    handTool = this._handTool,
    translate = this._translate,
    popupMenu = this._popupMenu,
    paletteGroups = this._paletteGroups,
    viewpointFilter = this._viewpointFilter;
  

  function createAction(type, group, className, title) {
    //'archimate:BusinessActor', 'groupe name', 'ajs-business-actor',
    //  translate('Create Business Actor'), { color: or something else... }

    function createListener(event) {
      var shape = elementFactory.createShape(assign({ type: type }));
      create.start(event, shape);
    }

    return {
      group: group,
      className: className,
      title: translate(title),
      action: {
        dragstart: createListener,
        click: createListener
      }
    };

  }

  function createPopupAction(type, value, group) {

    function openMenu(event) {
      var position = {
        x: event.x,
        y: event.y,
        cursor: {
          x: event.x,
          y: event.y
        }
      };
    
      var shape = elementFactory.createShape(assign({ type: type }, {event: event}));
    
      popupMenu.open(shape, 'archimate-element-ref', position, {
          //title: translate(''),
          width: 300,
          search: true,
          showCategories: true
      });
    }

    return {
      group: group,
      className: value.className,
      title: translate('Create {type}', {type: value.typeName}),
      action: {
        click: openMenu
      }
    };
  }

/*
  function createImage(event) {
    var shape = elementFactory.createShape({
      type: 'archimate:Image'
    });

    create.start(event, shape, {
      hints: { selectImage: true }
    });
  }
*/

  assign(actions, {
    'hand-tool': {
      group: 'tools',
      className: 'ajs-tool-hand',
      title: translate('Activate the hand tool'),
      action: {
        click: function(event) {
          handTool.activateHand(event);
        }
      }
    },
    'lasso-tool': {
      group: 'tools',
      className: 'ajs-tool-select',
      title: translate('Activate the select tool'),
      action: {
        click: function(event) {
          lassoTool.activateSelection(event);
        }
      }
    },
    /*'space-tool': {
      group: 'tools',
      className: 'ajs-tool-space',
      title: translate('Activate the create/remove space tool'),
      action: { 
        click: function(event) {
          spaceTool.activateSelection(event);
        }
      }
    },*/
    'create.note': createAction(
      NOTE, 'tools', 'archimate-menu-tool-note',
      translate('Create Note'))
  });

  // one group per ArchiMate layer, the less used ones collapsed at first;
  // the physical elements belong to the technology group
  [
    [ [ STRATEGY_ELEMENT_MAP ], CX.LAYER_STRATEGY, 'Strategy', true ],
    [ [ BUSINESS_ELEMENT_MAP ], CX.LAYER_BUSINESS, 'Business', false ],
    [ [ APPLICATION_ELEMENT_MAP ], CX.LAYER_APPLICATION, 'Application', false ],
    [ [ TECHNOLOGY_ELEMENT_MAP, PHYSICAL_ELEMENT_MAP ], CX.LAYER_TECHNOLOGY, 'Technology', false ],
    [ [ MOTIVATION_ELEMENT_MAP ], CX.LAYER_MOTIVATION, 'Motivation', true ],
    [ [ IMP_MIG_ELEMENT_MAP ], CX.LAYER_IMP_MIG, 'Migration', true ],
    [ [ OTHER_ELEMENT_MAP ], CX.LAYER_OTHER, 'Other', true ]
  ].forEach(([ elementMaps, group, label, collapsed ]) => {
    const elements = elementMaps
      .flatMap(elementMap => [ ...elementMap ])
      .filter(([ type ]) => viewpointFilter.isAllowed(type));

    if (!elements.length) {
      return;
    }

    // the few elements of a viewpoint are all shown at first
    actions['group.' + group] = paletteGroups.createHeader(
      group, translate(label), collapsed && !viewpointFilter.isActive());

    elements.forEach(([ type, value ]) => {
      actions['create.' + value.className] = createPopupAction(type, value, group);
    });
  });

/*
    'create.group': createAction(
      'archimate:Group', 'artifact', 'ajs-group',
      translate('Create Group')
    ),
    'create.image': {
      group: 'artifact',
      className: 'ajs-image',
      title: translate('Create Image'),
      action: {
        click: createImage,
        dragstart: createImage
      }
    } */
  //});

  return actions;
};
