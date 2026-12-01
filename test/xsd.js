/**
 * Validates XML against the ArchiMate Model Exchange File Format (XSD 3.1)
 * and the ArchiModel extension schema, with xmllint compiled to WebAssembly.
 */
import { validateXML } from 'xmllint-wasm';

import modelXsd from '../resources/xsd/archimate3_Model.xsd?raw';
import viewXsd from '../resources/xsd/archimate3_View.xsd?raw';
import diagramXsd from '../resources/xsd/archimate3_Diagram.xsd?raw';
import dcXsd from '../resources/xsd/dc.xsd?raw';
import xmlXsd from '../resources/xsd/xml.xsd?raw';
import archimodelXsd from '../resources/xsd/archimodel.xsd?raw';

// xmllint-wasm does no network access: point remote schema locations to the preloaded copies
function local(xsd) {
  return xsd.replace(/schemaLocation="http:\/\/www\.w3\.org\/2001\/xml\.xsd"/g, 'schemaLocation="xml.xsd"');
}

// one entry schema importing every namespace a model may use
const MAIN_XSD = `<?xml version="1.0" encoding="UTF-8"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="urn:archimodel:validation">
  <xs:import namespace="http://www.opengroup.org/xsd/archimate/3.0/" schemaLocation="archimate3_Diagram.xsd"/>
  <xs:import namespace="http://purl.org/dc/elements/1.1/" schemaLocation="dc.xsd"/>
  <xs:import namespace="https://archimodel.net/xsd/1.0/" schemaLocation="archimodel.xsd"/>
</xs:schema>`;

const PRELOAD = [
  { fileName: 'archimate3_Model.xsd', contents: local(modelXsd) },
  { fileName: 'archimate3_View.xsd', contents: viewXsd },
  { fileName: 'archimate3_Diagram.xsd', contents: diagramXsd },
  { fileName: 'dc.xsd', contents: local(dcXsd) },
  { fileName: 'xml.xsd', contents: xmlXsd },
  { fileName: 'archimodel.xsd', contents: archimodelXsd }
];

/**
 * @param {string} xml
 * @return {Promise<string[]>} the validation errors, empty when the XML is valid
 */
export async function validate(xml) {
  const result = await validateXML({
    xml: [ { fileName: 'model.xml', contents: xml } ],
    schema: [ { fileName: 'main.xsd', contents: MAIN_XSD } ],
    preload: PRELOAD
  });

  return result.errors.map(error => error.rawMessage);
}
