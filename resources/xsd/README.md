# XML schemas

Schemas of the ArchiMate® Model Exchange File Format, used to validate the XML
that archimate-js reads and writes.

| File | Source |
|---|---|
| `archimate3_Model.xsd`, `archimate3_View.xsd`, `archimate3_Diagram.xsd`, `dc.xsd` | The Open Group, ArchiMate Model Exchange File Format 3.1, <https://www.opengroup.org/xsd/archimate/3.1/> |
| `xml.xsd` | W3C, <https://www.w3.org/2001/xml.xsd> |
| `archimodel.xsd` | ArchiModel extension attributes (namespace `https://archimodel.net/xsd/1.0/`) |

The Open Group and W3C files are unmodified copies; they keep their own
copyright and license notices. ArchiMate® is a registered trademark of
The Open Group.

The test helper (`test/xsd.js`) loads them without network access: it points
the remote `xml.xsd` location to the local copy.
