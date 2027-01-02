import { h } from '@bpmn-io/properties-panel/preact';
import { useState } from '@bpmn-io/properties-panel/preact/hooks';

import {
  getConceptSpecializations,
  getReplacedValues,
  getSpecializationProperties,
  getSpecializations,
  isSpecializationShown
} from '../../util/SpecializationUtil';

import { EyeClosedIcon, EyeIcon, GearIcon } from './Icons';
import ReplacedValues from './ReplacedValues';
import SelectList from './SelectList';

const NONE = '';

/**
 * The specialization of an element or a relationship, chosen among the ones of its type. At the end
 * of the line, the manager of the specializations, and an eye: whether the selected node or
 * connexion shows the name of the specialization.
 *
 * @param {Object} props
 * @param {string} props.id
 * @param {djs.model.Base} props.element
 * @param {ModdleElement} props.concept its element or relationship
 * @param {ModdleElement} props.model
 * @param {boolean} props.isDrawn false for an object that the view does not show
 * @param {Specializations} [props.specializations] without it, read-only
 * @param {(button: HTMLElement) => void} props.onManage
 * @param {Function} props.translate
 */
export default function SpecializationEntry(props) {
  const { id, element, concept, model, isDrawn, specializations, onManage, translate } = props;

  // the specialization that would replace values
  const [ asked, setAsked ] = useState(null);

  const [ current ] = getConceptSpecializations(concept),
        options = getSpecializations(model)
          .filter(({ type }) => type === concept.type)
          .sort((a, b) => a.name.localeCompare(b.name)),
        fieldId = 'bio-properties-panel-' + id,
        isShown = isSpecializationShown(element),
        question = asked && asked.concept === concept && options.includes(asked.specialization) ? asked : null;

  const getReplaced = (specialization) => getReplacedValues([ concept ], getSpecializationProperties(specialization));

  const choose = (value) => {
    const specialization = options.find((option) => option.id === value) || null;

    if (specialization && getReplaced(specialization).length) {
      return setAsked({ concept, specialization });
    }

    setAsked(null);
    specializations.assign(concept, specialization);
  };

  return h('div', { class: 'bio-properties-panel-entry', 'data-entry-id': id },
    h('label', { class: 'bio-properties-panel-label', for: fieldId }, translate('Specialization')),
    h('div', { class: 'ajs-specialization' },
      h(SelectList, {
        id: fieldId,
        options: [ { value: NONE, label: translate('None') }, ...options.map((option) => ({ value: option.id, label: option.name })) ],
        value: question ? question.specialization.id : current ? current.id : NONE,
        disabled: !specializations,
        onChange: choose
      }),
      specializations && h('button', {
        type: 'button',
        class: 'ajs-icon-button',
        title: translate('Specializations manager'),
        onClick: (event) => onManage(event.currentTarget)
      }, h(GearIcon)),
      specializations && isDrawn && h('button', {
        type: 'button',
        class: 'ajs-icon-button ajs-specialization-eye',
        title: translate(isShown ? 'Hide the specialization on the view' : 'Show the specialization on the view'),
        'aria-pressed': String(isShown),
        disabled: !current,
        onClick: () => specializations.setVisible(element, !isShown)
      }, h(isShown ? EyeIcon : EyeClosedIcon))
    ),
    question && h(ReplacedValues, {
      replaced: getReplaced(question.specialization),
      onReplace: () => {
        setAsked(null);
        specializations.assign(concept, question.specialization);
      },
      onCancel: () => setAsked(null),
      translate
    })
  );
}
