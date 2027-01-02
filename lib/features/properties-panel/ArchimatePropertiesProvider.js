import {
  CheckboxEntry,
  TextAreaEntry,
  TextFieldEntry,
  isCheckboxEntryEdited,
  isTextAreaEntryEdited,
  isTextFieldEntryEdited
} from '@bpmn-io/properties-panel';

import { ARCHIMATE_CONCEPT, ARCHIMATE_VIEW, RELATIONSHIP_INFLUENCE, RELATIONSHIP_JUNCTION_AND } from '../../metamodel/Concept';

import { VIEWPOINT_CATEGORIES, isKnownViewpoint } from '../../metamodel/Viewpoints';

import { getConcept } from '../../util/ConceptUtil';
import { COMMON_FONT_SIZES, FONTNAME_DEFAULT, FONTSIZE_DEFAULT_PT, getAvailableFonts } from '../../util/FontUtil';
import { canHaveFigure, isFigureShown, FIGURE_ICON } from '../../util/FigureUtil';
import { isJunctionType } from '../../util/JunctionUtil';
import { isLabelExternal, isLabelShown } from '../../util/LabelUtil';
import { CONNECTION_LINE, NOTE, VIEW, is } from '../../util/ModelUtil';
import { getConceptSpecializations } from '../../util/SpecializationUtil';

import {
  getDefaultStyleColor,
  getLineWidth,
  getStyleColor,
  hasFontStyle,
  toggleFontStyle
} from '../../util/StyleUtil';

import { getLabelAttr } from '../label-editing/LabelUtil';
import { STRENGTH_PLACEHOLDER } from '../popup-menu/StrengthPanel';

import AnalysisGroup from './AnalysisGroup';
import ColorEntry from './ColorEntry';
import FigureEntry from './FigureEntry';
import { openImageLibrary } from './ImageLibrary';
import PropertiesGroup from './PropertiesGroup';
import { SelectListEntry } from './SelectList';
import ShownTextEntry from './ShownTextEntry';
import SpecializationEntry from './SpecializationEntry';
import { openSpecializationsManager } from './SpecializationsManager';

const LINE_WIDTHS = [ 1, 2, 3, 4, 5 ];

const TEXT_ALIGNMENTS = [ 'left', 'center', 'right' ],
      TEXT_POSITIONS = [ 'top', 'middle', 'bottom' ];

/**
 * The groups of the "Details" panel: General, Documentation, Figure, Appearance, Properties and Analysis.
 * Without modeling (Viewer), the fields are read-only.
 */
export default class ArchimatePropertiesProvider {

  constructor(propertiesPanel, injector, translate, debounceInput) {
    this._propertiesPanel = propertiesPanel;
    this._injector = injector;
    this._translate = translate;
    this._debounce = debounceInput;

    propertiesPanel.registerProvider(this);
  }

  getGroups(element) {
    return (groups) => groups.concat([
      this._getGeneralGroup(element),
      this._getDocumentationGroup(element),
      this._getFigureGroup(element),
      this._getAppearanceGroup(element),
      this._getPropertiesGroup(element),
      this._getAnalysisGroup(element)
    ].filter(Boolean));
  }

  _getGeneralGroup(element) {
    const concept = getConcept(element),
          modeling = this._getModeling(),
          isNote = element.type === NOTE;

    const entries = [];

    if (concept) {
      entries.push(this._text('name', 'Name', {
        getValue: () => concept.name,
        setValue: (name) => modeling.updateConcept(concept, { name }),
        ...this._getEye(element, 'name', concept.name)
      }));
    }

    if (element.type === VIEW) {
      entries.push({
        id: 'viewpoint',
        component: SelectListEntry,
        label: this._translate('Viewpoint'),
        disabled: !modeling,
        getOptions: () => this._getViewpointOptions(concept.viewpoint),
        getValue: () => concept.viewpoint || '',
        setValue: (viewpoint) => modeling.updateConcept(concept, { viewpoint })
      });
    }

    if (element.type === RELATIONSHIP_INFLUENCE) {
      entries.push(this._text('strength', 'Strength', {
        placeholder: STRENGTH_PLACEHOLDER,
        getValue: () => concept.modifier,
        setValue: (modifier) => isDrawn(element) ?
          modeling.updateRelationshipAttribute(element, 'modifier', modifier) :
          modeling.updateConcept(concept, { modifier })
      }));
    }

    // the text of a note, or the text that a node or a connexion shows in place of the name
    if (isDrawn(element) && (isNote || concept)) {
      entries.push(this._text('label', 'Label', {
        component: isNote ? TextAreaEntry : TextFieldEntry,
        isEdited: isNote ? isTextAreaEntryEdited : isTextFieldEntryEdited,
        getValue: () => element.businessObject.label,
        setValue: (label) => modeling.updateViewLabel(element, label || ''),
        ...this._getEye(element, 'text', element.businessObject.label)
      }));
    }

    if (concept && is(concept, ARCHIMATE_CONCEPT) && !isJunctionType(element.type)) {
      entries.push(this._getSpecializationEntry(element, concept));
    }

    return entries.length > 0 && {
      id: 'general',
      label: this._translate('General'),
      shouldOpen: true,
      entries
    };
  }

  // the text of a relationship or a junction can be hidden: the eye is at the end of the one that the
  // view shows, 'text' (the label) or 'name'
  _getEye(element, attribute, text) {
    return isDrawn(element) && isLabelExternal(element) && {
      component: ShownTextEntry,
      hasEye: getLabelAttr(element) === attribute,
      hasText: !!text,
      isShown: isLabelShown(element),
      onShow: (visible) => this._getModeling().setLabelVisible(element, visible)
    };
  }

  _getSpecializationEntry(element, concept) {
    const specializations = this._injector.get('specializations', false);

    return {
      id: 'specialization',
      component: SpecializationEntry,
      element,
      concept,
      model: this._injector.get('archimatejs').getModel(),
      isDrawn: isDrawn(element),
      specializations,
      onManage: (button) => openSpecializationsManager(this._injector.get('eventBus'), {
        element,
        sourceElement: button,
        defaultType: concept.type,
        specialization: getConceptSpecializations(concept)[0]
      }),
      translate: this._translate
    };
  }

  _getViewpointOptions(viewpoint) {
    const option = (value) => ({ value, label: this._translate(value) });

    return [
      { value: '', label: this._translate('None') },

      // a viewpoint of the model that is not in the list is kept
      ...(viewpoint && !isKnownViewpoint(viewpoint) ? [ option(viewpoint) ] : []),
      ...VIEWPOINT_CATEGORIES.map(({ name, viewpoints }) => ({
        label: this._translate(name),
        children: Object.keys(viewpoints).map(option)
      }))
    ];
  }

  _getDocumentationGroup(element) {
    const concept = getConcept(element);

    return concept && {
      id: 'documentation',
      label: this._translate('Documentation'),
      shouldOpen: true,
      entries: [
        this._text('documentation', 'Documentation', {
          component: TextAreaEntry,
          isEdited: isTextAreaEntryEdited,
          getValue: () => concept.documentation,
          setValue: (documentation) => this._getModeling().updateConcept(concept, { documentation })
        })
      ]
    };
  }

  // a box or the icon of the element, or an image in place of this icon
  _getFigureGroup(element) {
    return canHaveFigure(element) && {
      id: 'figure',
      label: this._translate('Figure'),
      entries: [
        {
          id: 'figure',
          component: FigureEntry,
          element,
          disabled: !this._getModeling(),
          translate: this._translate,
          getValue: () => isFigureShown(element) ? FIGURE_ICON : undefined,
          setValue: (figure) => this._getModeling().setFigure(element, figure),
          onChooseImage: (button) => openImageLibrary(this._injector.get('eventBus'), {
            element,
            sourceElement: button,
            getImage: () => element.businessObject.imageRef,
            onApply: (image) => this._applyImage(element, image)
          }),
          onRemoveImage: () => this._getModeling().setFigure(element, element.businessObject.figure, null)
        }
      ]
    };
  }

  _applyImage(element, image) {

    // removed by an undo in the window
    if (this._injector.get('elementRegistry').get(element.id) !== element) {
      return;
    }

    // the first image is shown as the figure; after that, the box stays when it was chosen
    const { imageRef, figure } = element.businessObject;

    this._getModeling().setFigure(element, imageRef ? figure : FIGURE_ICON, image);
  }

  _getAppearanceGroup(element) {
    if (!isDrawn(element)) {
      return;
    }

    const isConnection = !!element.waypoints,
          isJunction = isJunctionType(element.type),
          isShape = !isConnection && !isJunction,
          hasFont = element.type !== CONNECTION_LINE;

    const entries = [];

    if (isShape) {
      entries.push(this._color(element, 'fill', 'Fill color'));
    }

    // And: a black disc, without line
    const isAndJunction = element.type === RELATIONSHIP_JUNCTION_AND;

    entries.push(this._color(element, 'line', isAndJunction ? 'Color' : 'Line color'));

    if (!isAndJunction) {
      entries.push(this._select(element, 'lineWidth', 'Line width', {
        options: withValue(LINE_WIDTHS, getLineWidth(element)).map((width) => [ width, width + ' px' ]),
        getValue: () => getLineWidth(element),
        parse: Number
      }));
    }

    if (hasFont) {
      entries.push(this._color(element, 'font', 'Font color'));
    }

    // the user moves the name of a relationship or of a junction
    if (isShape) {
      entries.push(
        this._select(element, 'textAlignment', 'Text alignment', {
          options: TEXT_ALIGNMENTS.map((value) => [ value, capitalize(value) ])
        }),
        this._select(element, 'textPosition', 'Text position', {
          options: TEXT_POSITIONS.map((value) => [ value, capitalize(value) ])
        })
      );
    }

    if (hasFont) {
      entries.push(...this._getFontEntries(element));
    }

    return {
      id: 'appearance',
      label: this._translate('Appearance'),
      entries
    };
  }

  _getFontEntries(element) {
    const { fontName = FONTNAME_DEFAULT, fontSize = FONTSIZE_DEFAULT_PT, fontStyle } = element.style,
          fonts = getAvailableFonts();

    return [
      this._select(element, 'fontName', 'Font', {

        // a font of the model that this computer does not have is kept
        options: (fonts.includes(fontName) ? fonts : [ fontName ].concat(fonts)).map((font) => [ font, font ]),
        getValue: () => fontName
      }),
      this._select(element, 'fontSize', 'Font size', {
        options: withValue(COMMON_FONT_SIZES, fontSize).map((size) => [ size, size + ' pt' ]),
        getValue: () => fontSize,
        parse: Number
      }),
      ...[ 'bold', 'italic' ].map((style) => this._checkbox(style, capitalize(style), {
        getValue: () => hasFontStyle(fontStyle, style),
        setValue: () => this._updateStyle(element, { fontStyle: toggleFontStyle(fontStyle, style) })
      }))
    ];
  }

  _getPropertiesGroup(element) {
    const concept = getConcept(element);

    return concept && {
      id: 'properties',
      component: PropertiesGroup,
      label: this._translate('Properties'),
      concept,
      model: this._injector.get('archimatejs').getModel(),
      modeling: this._getModeling(),
      translate: this._translate
    };
  }

  // an element or a relationship, shown in the current view or not
  _getAnalysisGroup(element) {
    const concept = getConcept(element);

    return concept && element.type !== VIEW && {
      id: 'analysis',
      component: AnalysisGroup,
      label: this._translate('Analysis'),
      concept,
      model: this._injector.get('archimatejs').getModel(),
      onOpen: (object) => this._open(object, concept),
      translate: this._translate
    };
  }

  // a view with the concept selected in it, or the details of a relationship
  async _open(object, concept) {
    const canvas = this._injector.get('canvas');

    if (!is(object, ARCHIMATE_VIEW)) {
      return this._propertiesPanel.showConcept(object);
    }

    if (canvas.getRootElement().businessObject !== object) {
      await this._injector.get('archimatejs').showView(object);
    }

    this._propertiesPanel.showConcept(concept);
  }

  // entries //////////////////////

  _text(id, label, options) {
    return {
      id,
      component: TextFieldEntry,
      isEdited: isTextFieldEntryEdited,
      label: this._translate(label),
      debounce: this._debounce,
      disabled: !this._getModeling(),
      translate: this._translate,
      ...options
    };
  }

  _checkbox(id, label, options) {
    return {
      id,
      component: CheckboxEntry,
      isEdited: isCheckboxEntryEdited,
      label: this._translate(label),
      disabled: !this._getModeling(),
      ...options
    };
  }

  _select(element, attribute, label, { options, getValue, parse }) {
    return {
      id: attribute,
      component: SelectListEntry,
      label: this._translate(label),
      disabled: !this._getModeling(),
      getOptions: () => options.map(([ value, text ]) => ({ value: String(value), label: this._translate(text) })),
      getValue: () => String(getValue ? getValue() : element.style[attribute]),
      setValue: (value) => this._updateStyle(element, { [attribute]: parse ? parse(value) : value })
    };
  }

  _color(element, kind, label) {
    return {
      id: kind + 'Color',
      component: ColorEntry,
      label: this._translate(label),
      disabled: !this._getModeling(),
      translate: this._translate,
      defaultColor: getDefaultStyleColor(element, kind),
      getValue: () => getStyleColor(element, kind),
      setValue: (color) => this._updateStyle(element, { [kind + 'Color']: color })
    };
  }

  _updateStyle(element, style) {
    this._getModeling().updateStyle(element, style);
  }

  // none in a Viewer: read-only
  _getModeling() {
    return this._injector.get('modeling', false);
  }
}

ArchimatePropertiesProvider.$inject = [ 'propertiesPanel', 'injector', 'translate', 'debounceInput' ];

// helpers //////////////////////

// a node or a connexion of the current view, not the view nor an object shown from the model
function isDrawn(element) {
  return element.type !== VIEW && getConcept(element) !== element.businessObject;
}

// a value of the model that is not in the list is kept
function withValue(values, value) {
  return values.includes(value) ? values : values.concat(value).sort((a, b) => a - b);
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
