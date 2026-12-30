import * as CX from './Concept';

import {
  APPLICATION_ELEMENT_MAP,
  BUSINESS_ELEMENT_MAP,
  FULL_ELEMENT_MAP,
  PHYSICAL_ELEMENT_MAP,
  TECHNOLOGY_ELEMENT_MAP
} from '../util/ModelUtil';

/**
 * The example viewpoints of ArchiMate 3.2 (specification C226, appendix C) and the element
 * types of each one. Their names are the values of `viewpoint` in the exchange format
 * (ViewpointsEnum, resources/xsd/archimate3_View.xsd).
 *
 * The specification gives no list of elements for the other values of ViewpointsEnum
 * (Application Platform, Goal Contribution, Principles): they are not proposed, and a view that
 * has one of them, or a viewpoint of its own, is not filtered.
 */

const BUSINESS_BEHAVIOR = [ CX.BUSINESS_PROCESS, CX.BUSINESS_FUNCTION, CX.BUSINESS_INTERACTION ],
      BUSINESS_ACTIVE = [ CX.BUSINESS_ACTOR, CX.BUSINESS_ROLE, CX.BUSINESS_COLLABORATION ],
      TECHNOLOGY_BEHAVIOR = [ CX.TECHNOLOGY_PROCESS, CX.TECHNOLOGY_FUNCTION, CX.TECHNOLOGY_INTERACTION ];

const APPLICATION = [ ...APPLICATION_ELEMENT_MAP.keys() ],
      TECHNOLOGY = [ ...TECHNOLOGY_ELEMENT_MAP.keys() ];

// the core layers; the physical elements belong to the Technology layer (chapter 3)
const CORE = [ ...BUSINESS_ELEMENT_MAP.keys(), ...APPLICATION, ...TECHNOLOGY, ...PHYSICAL_ELEMENT_MAP.keys() ];

export const VIEWPOINT_CATEGORIES = [
  {
    name: 'Basic',
    viewpoints: {
      'Organization': [ ...BUSINESS_ACTIVE, CX.BUSINESS_INTERFACE, CX.OTHER_LOCATION ],
      'Application Structure': [
        CX.APPLICATION_COMPONENT, CX.APPLICATION_INTERFACE, CX.APPLICATION_COLLABORATION, CX.APPLICATION_DATA_OBJECT
      ],
      'Information Structure': [
        CX.BUSINESS_OBJECT, CX.BUSINESS_REPRESENTATION, CX.APPLICATION_DATA_OBJECT, CX.TECHNOLOGY_ARTIFACT,
        CX.MOTIVATION_MEANING
      ],
      'Technology': [ ...TECHNOLOGY, CX.OTHER_LOCATION ],
      'Layered': CORE,
      'Physical': [
        CX.OTHER_LOCATION, CX.TECHNOLOGY_NODE, CX.TECHNOLOGY_DEVICE, CX.PHYSICAL_EQUIPMENT, CX.PHYSICAL_FACILITY,
        CX.TECHNOLOGY_PATH, CX.TECHNOLOGY_COMMUNICATION_NETWORK, CX.PHYSICAL_DISTRIBUTION_NETWORK, CX.PHYSICAL_MATERIAL
      ],
      'Product': [
        ...BUSINESS_ACTIVE, CX.BUSINESS_INTERFACE, ...BUSINESS_BEHAVIOR, CX.BUSINESS_EVENT, CX.BUSINESS_SERVICE,
        CX.BUSINESS_OBJECT, CX.BUSINESS_PRODUCT, CX.BUSINESS_CONTRACT, ...APPLICATION,
        CX.TECHNOLOGY_SERVICE, CX.TECHNOLOGY_ARTIFACT, CX.PHYSICAL_MATERIAL, CX.MOTIVATION_VALUE
      ],
      'Application Usage': [
        ...BUSINESS_ACTIVE, ...BUSINESS_BEHAVIOR, CX.BUSINESS_EVENT, CX.BUSINESS_OBJECT, ...APPLICATION
      ],
      'Technology Usage': [
        CX.APPLICATION_COMPONENT, CX.APPLICATION_COLLABORATION, CX.APPLICATION_PROCESS, CX.APPLICATION_FUNCTION,
        CX.APPLICATION_INTERACTION, CX.APPLICATION_EVENT, CX.APPLICATION_DATA_OBJECT, ...TECHNOLOGY
      ],
      'Business Process Cooperation': [
        ...BUSINESS_ACTIVE, CX.OTHER_LOCATION, CX.BUSINESS_INTERFACE, ...BUSINESS_BEHAVIOR, CX.BUSINESS_EVENT,
        CX.BUSINESS_SERVICE, CX.BUSINESS_OBJECT, CX.BUSINESS_REPRESENTATION, ...APPLICATION
      ],
      'Application Cooperation': [ CX.OTHER_LOCATION, ...APPLICATION ],
      'Service Realization': [
        ...BUSINESS_ACTIVE, CX.BUSINESS_INTERFACE, ...BUSINESS_BEHAVIOR, CX.BUSINESS_EVENT, CX.BUSINESS_SERVICE,
        CX.BUSINESS_OBJECT, CX.BUSINESS_REPRESENTATION, ...APPLICATION
      ],
      'Implementation and Deployment': [
        ...APPLICATION, CX.TECHNOLOGY_SYSTEM_SOFTWARE, CX.TECHNOLOGY_INTERFACE, CX.TECHNOLOGY_PATH,
        ...TECHNOLOGY_BEHAVIOR, CX.TECHNOLOGY_SERVICE, CX.TECHNOLOGY_ARTIFACT
      ]
    }
  },
  {
    name: 'Motivation',
    viewpoints: {
      'Stakeholder': [
        CX.MOTIVATION_STAKEHOLDER, CX.MOTIVATION_DRIVER, CX.MOTIVATION_ASSESSMENT, CX.MOTIVATION_GOAL,
        CX.MOTIVATION_OUTCOME
      ],
      'Goal Realization': [
        CX.MOTIVATION_GOAL, CX.MOTIVATION_PRINCIPLE, CX.MOTIVATION_REQUIREMENT, CX.MOTIVATION_CONSTRAINT,
        CX.MOTIVATION_OUTCOME
      ],
      'Requirements Realization': [
        CX.MOTIVATION_GOAL, CX.MOTIVATION_PRINCIPLE, CX.MOTIVATION_REQUIREMENT, CX.MOTIVATION_CONSTRAINT,
        CX.MOTIVATION_OUTCOME, CX.MOTIVATION_VALUE, CX.MOTIVATION_MEANING, ...CORE, CX.STRATEGY_COURSE_OF_ACTION,
        CX.STRATEGY_RESOURCE, CX.STRATEGY_CAPABILITY, CX.STRATEGY_VALUE_STREAM
      ],
      'Motivation': [
        CX.MOTIVATION_STAKEHOLDER, CX.MOTIVATION_DRIVER, CX.MOTIVATION_ASSESSMENT, CX.MOTIVATION_GOAL,
        CX.MOTIVATION_PRINCIPLE, CX.MOTIVATION_REQUIREMENT, CX.MOTIVATION_CONSTRAINT, CX.MOTIVATION_OUTCOME,
        CX.MOTIVATION_VALUE, CX.MOTIVATION_MEANING
      ]
    }
  },
  {
    name: 'Strategy',
    viewpoints: {
      'Strategy': [
        CX.STRATEGY_COURSE_OF_ACTION, CX.STRATEGY_CAPABILITY, CX.STRATEGY_VALUE_STREAM, CX.STRATEGY_RESOURCE,
        CX.MOTIVATION_OUTCOME
      ],
      'Capability Map': [ CX.MOTIVATION_OUTCOME, CX.STRATEGY_CAPABILITY, CX.STRATEGY_RESOURCE ],
      'Value Stream': [
        CX.STRATEGY_VALUE_STREAM, CX.STRATEGY_CAPABILITY, CX.MOTIVATION_OUTCOME, CX.MOTIVATION_STAKEHOLDER
      ],
      'Outcome Realization': [
        CX.STRATEGY_CAPABILITY, CX.STRATEGY_VALUE_STREAM, CX.STRATEGY_RESOURCE, CX.MOTIVATION_OUTCOME,
        CX.MOTIVATION_VALUE, CX.MOTIVATION_MEANING, ...CORE
      ],
      'Resource Map': [ CX.STRATEGY_RESOURCE, CX.STRATEGY_CAPABILITY, CX.IMP_MIG_WORK_PACKAGE ]
    }
  },
  {
    name: 'Implementation and Migration',
    viewpoints: {
      'Project': [
        CX.MOTIVATION_GOAL, CX.MOTIVATION_OUTCOME, CX.IMP_MIG_WORK_PACKAGE, CX.IMP_MIG_IMPLEMENTATION_EVENT,
        CX.IMP_MIG_DELIVERABLE, CX.BUSINESS_ACTOR, CX.BUSINESS_ROLE
      ],
      'Migration': [ CX.IMP_MIG_PLATEAU, CX.IMP_MIG_GAP ],
      'Implementation and Migration': [
        CX.MOTIVATION_GOAL, CX.MOTIVATION_REQUIREMENT, CX.MOTIVATION_CONSTRAINT, CX.IMP_MIG_WORK_PACKAGE,
        CX.IMP_MIG_IMPLEMENTATION_EVENT, CX.IMP_MIG_DELIVERABLE, CX.IMP_MIG_PLATEAU, CX.IMP_MIG_GAP,
        CX.OTHER_LOCATION, ...CORE
      ]
    }
  }
];

const TYPES = new Map(VIEWPOINT_CATEGORIES.flatMap(({ viewpoints }) =>
  Object.entries(viewpoints).map(([ name, types ]) => [ name, new Set(types) ])
));

/**
 * @param {string} [viewpoint]
 *
 * @return {boolean} do we know the element types of this viewpoint?
 */
export function isKnownViewpoint(viewpoint) {
  return TYPES.has(viewpoint);
}

/**
 * Whether a viewpoint has an element type. Grouping and the junctions are in all of them, the
 * notes too; the relationships are not filtered.
 *
 * @param {string} [viewpoint]
 * @param {string} type e.g. 'BusinessActor'
 *
 * @return {boolean}
 */
export function isInViewpoint(viewpoint, type) {
  const definition = FULL_ELEMENT_MAP.get(type);

  return !isKnownViewpoint(viewpoint) ||
    type === CX.OTHER_GROUPING ||

    // not an element
    !definition || !definition.layer ||
    TYPES.get(viewpoint).has(type);
}
