import { ARCHIMATE_CONNECTION, ARCHIMATE_NODE, RELATIONSHIP_ACCESS, RELATIONSHIP_AGGREGATION, 
    RELATIONSHIP_ASSIGNMENT, RELATIONSHIP_ASSOCIATION, RELATIONSHIP_COMPOSITION, 
    RELATIONSHIP_FLOW, RELATIONSHIP_INFLUENCE,RELATIONSHIP_REALIZATION, 
    RELATIONSHIP_SERVING, RELATIONSHIP_SPECIALIZATION, RELATIONSHIP_TRIGGERING } from "../metamodel/Concept";  

import { is, getRelationshipMap, getTypeName } from "./ModelUtil";
import { logger } from "./Logger";

const s = RELATIONSHIP_SPECIALIZATION,
    c = RELATIONSHIP_COMPOSITION,
    g = RELATIONSHIP_AGGREGATION,
    i = RELATIONSHIP_ASSIGNMENT,
    r = RELATIONSHIP_REALIZATION,
    v = RELATIONSHIP_SERVING,
    a = RELATIONSHIP_ACCESS,
    n = RELATIONSHIP_INFLUENCE,
    t = RELATIONSHIP_TRIGGERING,
    f = RELATIONSHIP_FLOW,
    o = RELATIONSHIP_ASSOCIATION;

// the letter of each relationship in the maps of lib/metamodel
export const RELATIONSHIP_LETTERS = {'s' : RELATIONSHIP_SPECIALIZATION,
    'c' : RELATIONSHIP_COMPOSITION,
    'g' : RELATIONSHIP_AGGREGATION,
    'i' : RELATIONSHIP_ASSIGNMENT,
    'r' : RELATIONSHIP_REALIZATION,
    'v' : RELATIONSHIP_SERVING,
    'a' : RELATIONSHIP_ACCESS,
    'n' : RELATIONSHIP_INFLUENCE,
    't' : RELATIONSHIP_TRIGGERING,
    'f' : RELATIONSHIP_FLOW,
    'o' : RELATIONSHIP_ASSOCIATION
};

export function getRelationshipsAllowed(sourceElementType, targetElementType, excludedRelationType) {
    var relationshipsAllowed = [];
    // logger.log({sourceElementType, targetElementType});
    if (sourceElementType && targetElementType) {
      var sourceRelationshipMap = getRelationshipMap(sourceElementType);
      var relationshipsAllowedString = sourceRelationshipMap.get(targetElementType);
      if (relationshipsAllowedString) {
        var relationship = null;
        for (const char of relationshipsAllowedString) {
            // relationship = eval(char);
            relationship = RELATIONSHIP_LETTERS[char];
            if (relationship !== excludedRelationType) {
                relationshipsAllowed.push(relationship);
            }   
        }
      }
    }
    return relationshipsAllowed;
}

/*
export function getReverseRelationshipsAllowed(sourceElementType, targetElementType) {
    var reverseRelationshipsAllowed = [];

    if (sourceElementType && targetElementType) {
        var sourceRelationshipMap = getRelationshipMap(targetElementType);
        var relationshipsAllowedString = sourceRelationshipMap.get(sourceElementType);
        if (relationshipsAllowedString) {
            var menuDef = null;
            for (const char of relationshipsAllowedString) {
                menuDef = eval('REVERSE_RELATIONSHIP_MENU_MAP.get('+char+')');
                menuDef.group.name = 'From ' + getTypeName(targetElementType) + ' to ' + getTypeName(sourceElementType);
                reverseRelationshipsAllowed.push(menuDef);
            }
        }
    }
    return reverseRelationshipsAllowed;
}
*/
  
export function isRelationshipAllowed(sourceType, targetType, relationshipType) {

    if (sourceType && targetType) {
        var sourceRelationshipMap = getRelationshipMap(sourceType);
        var relationshipsAllowedString = sourceRelationshipMap && sourceRelationshipMap.get(targetType);

        if (!relationshipsAllowedString) {
            return false;
        }

        var relationship = null;
        for (const char of relationshipsAllowedString) {
            // relationship = eval(char);
            relationship = RELATIONSHIP_LETTERS[char];
            if (relationship === relationshipType) {
                return true;
            }
        }
    }
    return false;
}

/**
 * @param {Array<ModdleElement>} relationships the relationships of the model
 */
export function getExistingRelationships(source, target, relationships, currentRelationshipRef) {

    function filterNode(array, sourceId, targetId, relationshipRefId) {
        //logger.log({sourceId, targetId, relationshipRefId});
        return array.filter((element) => {
            //logger.log(element);
            return element.source && element.source.id === sourceId && element.target && element.target.id === targetId && element.id !== relationshipRefId;
        }); 
    }

    var existingRelationships = [];
    var sourceRefId, targetRefId;

    if (is(source.businessObject, ARCHIMATE_NODE)) {
        sourceRefId = source.businessObject.elementRef && source.businessObject.elementRef.id;
    }
    if (is(source.businessObject, ARCHIMATE_CONNECTION)) {
        sourceRefId = source.businessObject.relationshipRef && source.businessObject.relationshipRef.id;
    }
    if (is(target.businessObject, ARCHIMATE_NODE)) {
        targetRefId = target.businessObject.elementRef && target.businessObject.elementRef.id;
    }
    if (is(target.businessObject, ARCHIMATE_CONNECTION)) {
        targetRefId = target.businessObject.relationshipRef && target.businessObject.relationshipRef.id;
    }

    if (sourceRefId && targetRefId) {
        existingRelationships = filterNode(relationships || [], sourceRefId, targetRefId, currentRelationshipRef);
    }

    return existingRelationships;



}


  
