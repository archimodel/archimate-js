export const MOTIVATION_ASSESSMENT = 'Assessment',
    MOTIVATION_CONSTRAINT = 'Constraint',
    MOTIVATION_DRIVER = 'Driver',
    MOTIVATION_GOAL = 'Goal',
    MOTIVATION_MEANING = 'Meaning',
    MOTIVATION_OUTCOME = 'Outcome',
    MOTIVATION_PRINCIPLE = 'Principle',
    MOTIVATION_REQUIREMENT = 'Requirement',
    MOTIVATION_STAKEHOLDER = 'Stakeholder',
    MOTIVATION_VALUE = 'Value';

export const STRATEGY_CAPABILITY = 'Capability',
    STRATEGY_VALUE_STREAM = 'ValueStream',
    STRATEGY_COURSE_OF_ACTION = 'CourseOfAction',
    STRATEGY_RESOURCE = 'Resource';

export const BUSINESS_ACTOR = 'BusinessActor',
    BUSINESS_COLLABORATION = 'BusinessCollaboration',
    BUSINESS_EVENT = 'BusinessEvent',
    BUSINESS_FUNCTION = 'BusinessFunction',
    BUSINESS_INTERACTION = 'BusinessInteraction',
    BUSINESS_INTERFACE = 'BusinessInterface',
    BUSINESS_OBJECT = 'BusinessObject',
    BUSINESS_PROCESS = 'BusinessProcess',
    BUSINESS_ROLE = 'BusinessRole',
    BUSINESS_SERVICE = 'BusinessService',
    BUSINESS_CONTRACT = 'Contract',
    BUSINESS_PRODUCT = 'Product',
    BUSINESS_REPRESENTATION = 'Representation';

export const APPLICATION_COLLABORATION = 'ApplicationCollaboration',
    APPLICATION_COMPONENT = 'ApplicationComponent',
    APPLICATION_EVENT = 'ApplicationEvent',
    APPLICATION_FUNCTION = 'ApplicationFunction',
    APPLICATION_INTERACTION = 'ApplicationInteraction',
    APPLICATION_INTERFACE = 'ApplicationInterface',
    APPLICATION_PROCESS = 'ApplicationProcess',
    APPLICATION_SERVICE = 'ApplicationService',
    APPLICATION_DATA_OBJECT = 'DataObject';

export const TECHNOLOGY_ARTIFACT = 'Artifact',
    TECHNOLOGY_COMMUNICATION_NETWORK = 'CommunicationNetwork',
    TECHNOLOGY_DEVICE = 'Device',
    TECHNOLOGY_NODE = 'Node',
    TECHNOLOGY_PATH = 'Path',
    TECHNOLOGY_SYSTEM_SOFTWARE = 'SystemSoftware',
    TECHNOLOGY_COLLABORATION = 'TechnologyCollaboration',
    TECHNOLOGY_EVENT = 'TechnologyEvent',
    TECHNOLOGY_FUNCTION = 'TechnologyFunction',
    TECHNOLOGY_INTERACTION = 'TechnologyInteraction',
    TECHNOLOGY_INTERFACE = 'TechnologyInterface',
    TECHNOLOGY_PROCESS = 'TechnologyProcess',
    TECHNOLOGY_SERVICE = 'TechnologyService';

export const PHYSICAL_DISTRIBUTION_NETWORK = 'DistributionNetwork',
    PHYSICAL_EQUIPMENT = 'Equipment',
    PHYSICAL_FACILITY = 'Facility',
    PHYSICAL_MATERIAL = 'Material';

export const IMP_MIG_DELIVERABLE = 'Deliverable',
    IMP_MIG_IMPLEMENTATION_EVENT = 'ImplementationEvent',
    IMP_MIG_WORK_PACKAGE = 'WorkPackage',
    IMP_MIG_GAP = 'Gap',
    IMP_MIG_PLATEAU = 'Plateau';

export const OTHER_LOCATION = 'Location',
    OTHER_GROUPING = 'Grouping';

export const RELATIONSHIP_COMPOSITION = 'Composition',
    RELATIONSHIP_AGGREGATION = 'Aggregation',
    RELATIONSHIP_ASSIGNMENT = 'Assignment',
    RELATIONSHIP_REALIZATION = 'Realization',
    RELATIONSHIP_ASSOCIATION = 'Association',
    RELATIONSHIP_INFLUENCE = 'Influence',
    RELATIONSHIP_ACCESS = 'Access',
    RELATIONSHIP_SERVING = 'Serving',
    RELATIONSHIP_TRIGGERING = 'Triggering',
    RELATIONSHIP_FLOW = 'Flow',
    RELATIONSHIP_SPECIALIZATION = 'Specialization',
    RELATIONSHIP_JUNCTION_AND = 'AndJunction',
    RELATIONSHIP_JUNCTION_OR = 'OrJunction';

export const RELATIONSHIP_TYPE_STRUCTURAL = 'Structural',
    RELATIONSHIP_TYPE_DEPENDENCY = 'Dependency',
    RELATIONSHIP_TYPE_DYNAMIC = 'Dynamic',
    RELATIONSHIP_TYPE_OTHER = 'Other',
    RELATIONSHIP_TYPE_CONNECTOR = 'Connector';

export const RELATIONSHIP_ACCESS_WRITE = 'Write',
    RELATIONSHIP_ACCESS_READ = 'Read',
    RELATIONSHIP_ACCESS_READWRITE = 'ReadWrite',
    RELATIONSHIP_ACCESS_NONE = 'Access'; // exchange format AccessTypeEnum: access without read or write

export const LAYER_MOTIVATION = 'Motivation',
    LAYER_STRATEGY = 'Strategy',
    LAYER_BUSINESS = 'Business',
    LAYER_APPLICATION = 'Application',
    LAYER_TECHNOLOGY = 'Technology',
    LAYER_PHYSICAL = 'Physical',
    LAYER_IMP_MIG = 'Implementation & Migration',
    LAYER_OTHER = 'Other';

export const ASPECT_PASSIVE = 'Passive structure',
    ASPECT_BEHAVIOR = 'Behavior',
    ASPECT_ACTIVE = 'Active structure',
    ASPECT_MOTIVATION = 'Motivation';

// moddle types of the ArchiMate Model Exchange File Format (lib/moddle/resources/archimate.json)
export const ARCHIMATE_MODEL = 'archimate:Model',
    ARCHIMATE_IDOBJECT = 'archimate:IdObject',
    ARCHIMATE_CONCEPT = 'archimate:Concept',
    ARCHIMATE_ELEMENT = 'archimate:ElementType', // abstract: the concrete type is the ArchiMate element type, e.g. 'archimate:BusinessActor'
    ARCHIMATE_ELEMENTS = 'archimate:Elements',
    ARCHIMATE_RELATIONSHIP = 'archimate:RelationshipType', // abstract: e.g. 'archimate:Assignment'
    ARCHIMATE_RELATIONSHIPS = 'archimate:Relationships',
    ARCHIMATE_VIEWS = 'archimate:Views',
    ARCHIMATE_DIAGRAMS = 'archimate:Diagrams',
    ARCHIMATE_VIEW = 'archimate:Diagram',
    ARCHIMATE_VIEW_ELEMENT = 'archimate:ViewConceptType',
    ARCHIMATE_NODE = 'archimate:ViewNodeType', // abstract: 'archimate:Element' (ArchiMate element) or 'archimate:Label' (note)
    ARCHIMATE_CONNECTION = 'archimate:ConnectionType', // abstract: 'archimate:Relationship' or 'archimate:Line'
    ARCHIMATE_BENDPOINT = 'archimate:LocationType',
    ARCHIMATE_STYLE = 'archimate:Style',
    ARCHIMATE_FILLCOLOR = 'archimate:RGBColor',
    ARCHIMATE_LINECOLOR = 'archimate:RGBColor',
    ARCHIMATE_FONT = 'archimate:Font',
    ARCHIMATE_PROPERTIES = 'archimate:Properties',
    ARCHIMATE_PROPERTY = 'archimate:Property',
    ARCHIMATE_PROPERTY_DEFINITIONS = 'archimate:PropertyDefinitions',
    ARCHIMATE_PROPERTY_DEFINITION = 'archimate:PropertyDefinition';

/**
 * @param {string} type an ArchiMate type, e.g. 'BusinessActor', 'Assignment', 'Element', 'Label', 'Line'
 *
 * @return {string} its moddle type, e.g. 'archimate:BusinessActor'
 */
export function toModdleType(type) {
  return 'archimate:' + type;
}

export const ARCHIMODEL_IMAGES = 'am:Images',
    ARCHIMODEL_IMAGE = 'am:Image',
    ARCHIMODEL_IMAGE_FOLDER = 'am:ImageFolder',
    ARCHIMODEL_SPECIALIZATIONS = 'am:Specializations',
    ARCHIMODEL_SPECIALIZATION = 'am:Specialization',
    ARCHIMODEL_PROPERTIES = 'am:Properties',
    ARCHIMODEL_PROPERTY = 'am:Property';
