# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

* `FEAT`: "Details" panel (`lib/features/properties-panel`), based on `@bpmn-io/properties-panel`: the name and the type of the selection in its title, General, Documentation, Appearance and Properties of the selection, and Analysis (the views that show an element or a relationship, and its relationships), read-only in a Viewer; its left edge changes its width
* `FEAT`: the panels and their windows have the look of the properties panel of ArchiModel, without MUI (`assets/panel-theme.css`); all the lists of the panels are the same component, `SelectList.js`, with the same look in every browser
* `FEAT`: "Model" panel (`lib/features/model-panel`): its title is the name of the model, changed with its pencil or a double-click; sections Documentation, Properties and Explorer, with a filter and the tree of the elements, relationships and views, in two tabs: by layer, or in the folders of the model (`<organizations>`), the objects in no folder at the root; its left edge changes its width; the objects that no view shows are grey; the button of a view (or Enter) opens it, a double-click (or F2) renames an object or a folder; + creates a view in the folder of the views; a folder can be created (+) and removed without its objects (bin, Delete)
* `FEAT`: `showView` shows a view and keeps the other open ones: each has its zoom, the history of the changes is common, and undo shows the view of the change; `openView` does not change
* `FEAT`: tabs of the open views (`lib/features/view-tabs`)
* `FIX`: a new name, type or attribute is drawn on all the nodes and connexions of the element or relationship, not only on the changed one
* `FEAT`: `modeling.updateConcept` changes the name, the documentation or another attribute of the model, a view, an element or a relationship, shown in the current view or not; undoable
* `FEAT`: "Properties Manager" window, opened with the gear of a list of properties: the properties of the whole model, with their type, their format and how many times each one is used; create, rename, or remove with all the values; undoable (`modeling.createProperty`, `renameProperty`, `updatePropertyType`, `updatePropertyFormat`, `removeProperty`)
* `FEAT`: types of the properties (`lib/metamodel/PropertyTypes.js`): the ones of ArchiMate 3.2 (String, Integer, Real, Boolean, Currency, Date, URL) and Time. The exchange format has no integer nor URL: they are saved as `number` and `string`, with `am:dataType`; the format of the dates and numbers is saved in `am:format` (`resources/xsd/archimodel.xsd`)
* `FEAT`: in the panels, a property is chosen among the ones of the model, or created in the manager, and has one or several values: a field for each type, that refuses an incorrect value (`lib/util/PropertyValueUtil.js`), a switch for a boolean, a currency for each amount, a link for a web address. A property with several values is repeated in the file, with the same definition
* `FEAT`: figure of an element (ArchiMate 3.2): a box with the icon in its corner, or this same icon enlarged (with the size of a box and the name in it when the drawing has room for it), chosen in the "Figure" section of "Details" (`modeling.setFigure`, undoable) and saved in `am:figure` (`resources/xsd/archimodel.xsd`); a figure with the name in it is resized freely, without stretching its bands and corners, the others keep their proportions; the connexions stop on its outline, and the name of the others is above, in the middle of or under the figure, from the text position (a name in the middle goes under the figure when it is chosen)
* `FEAT`: library of images of the model ("Image Library" window, opened from the "Figure" section of "Details"): load SVG, PNG and JPEG files, file them in folders by drag and drop (`<am:folder>`, `folderRef`), filter, rename, remove, and give one to the node with Apply; a node shows an image in place of the icon of its element, in the corner of the box or as the figure (`modeling.addImage`, `renameImage`, `removeImage`, `moveImage`, `addImageFolder`, `removeImageFolder`, third argument of `setFigure`, undoable). An image is saved once in the model (`<am:images>`), as SVG, and its nodes refer to it (`am:imageRef`, `resources/xsd/archimodel.xsd`); the scripts and the links to other sites of an SVG file are removed, and a PNG or JPEG image is reduced to 256 px (`lib/util/ImageUtil.js`)
* `FEAT`: an eye in the "General" section of "Details" shows or hides the text of a relationship or a junction, in place of the "Show label" box; it is at the end of the line of the shown text, its label or else its name. As the one of the menu of the text, it is struck through when the text is shown, and open when it is hidden. It does not hide the specialization, which has its own eye
* `FEAT`: specializations of the elements and relationships (ArchiMate 3.2, 14.2), chosen in the "General" section of "Details" and managed in the "Specializations Manager" window, opened with the gear of this line: a type, a name, an image (elements only) and properties. A locked value is the same on all the specialized objects, which cannot change it; a question is asked before it replaces other values. A specialization can have a parent of the same type (`parentRef`): it has its properties, locked values and image, and can add others. The manager shows them in a tree, with a filter by name or type. A new one can copy the properties and the image of an element or a relationship, without a link to it. The title of "Details" shows the specialization in place of the type. The view shows `«name»` above the name of the node or connexion, unless the eye of the line hides it, and the image replaces the icon of the type. Service `specializations` (`add`, `rename`, `setParent`, `setImage`, `setProperties`, `remove`, `assign`, `setVisible`, undoable); saved in `<am:specializations>`, `am:specializationRefs` and `am:showSpecialization` (`resources/xsd/archimodel.xsd`)
* `FEAT`: viewpoint of a view (`viewpoint` of the exchange format), chosen in "Details" among the 25 example viewpoints of ArchiMate 3.2 (`lib/metamodel/Viewpoints.js`): the palette only keeps its elements, and the other elements of the view are drawn semi-transparent (`lib/features/viewpoint`)
* `FEAT`: Quicksand is in the package (`assets/quicksand-font`, SIL Open Font License): the styles load nothing from Google Fonts nor Adobe Fonts any more, and the menus and the search use it too
* `CHORE`: example page (`npm start`): a new model, open an XML file, export to XML, SVG and PNG, grid (`diagram-js-grid`), minimap (`diagram-js-minimap`), full screen, open and close the panels
* `FIX`: undo of a move, a nesting or a removal puts the nodes and the connexions back at their place in the XML, whose order is the drawing order; they went after the others

## 0.6.2

* `FEAT`: a new element, relationship, node, connection, model or view gets `id-` and a UUID v4 (`crypto.randomUUID()`, `lib/util/IdUtil.js`), unique in a whole repository of models; the short random ids of the `ids` library could collide. Loaded objects keep their identifiers

## 0.6.1

* `FEAT`: the rules of the metamodel are exported as JSON, `resources/metamodel.json` (`lib/metamodel/Export.js`, `npm run metamodel`): the element types with their layer, the relationship types, and the relationships allowed from each type to each other type; a test keeps the file in step with the maps of `lib/metamodel`
* `FIX`: an Association from an Assignment to a Realization was refused (its rule held the digit `0` instead of the letter `o`)

## 0.6.0

* `FEAT`: And and Or junctions (`AndJunction`, `OrJunction`): `->O` in the context pad of a relationship inserts an Or junction (A -> B becomes A -> junction -> B); the gear switches And and Or; a junction is removed with its last relationship; its name is edited under the circle
* `FEAT`: the attributes of the relationship types are saved: Directed (Association), Read / Write (Access, `R/W` menu), Strength (Influence, `+/-` panel), in the first row of the relationship context pad (`modeling.updateRelationshipAttribute`)
* `FEAT`: the name of a relationship or a junction is a movable label, drawn with the font of its relationship (`am:labelX`, `am:labelY`); the strength of an influence has its own movable label above it (`am:strengthX`, `am:strengthY`)
* `FEAT`: a node or a connexion can show its own label in place of the name (`<label>`, `modeling.updateViewLabel`); Show Label hides the label of a connexion or a junction (`am:showLabel`, eye in the text menu); the label of a new connexion is edited once its type is chosen
* `FEAT`: unused elements and relationships: when removing nodes or connexions, or Set Element Reference, leaves elements or relationships shown in no view, the app is asked (`unusedConcepts.ask`) or the model setting is followed (`am:unusedConcepts`: `remove` or `keep`); one undo puts everything back
* `FEAT`: Set Element Reference moves the connexions of the node to the new element
* `FEAT`: nesting by mouse: a node created on a node, or moved into it, is nested in it, drawn above it, and follows it; a menu "Nesting Relation" offers the relationships the nesting can show (ArchiMate 3.2: composition, aggregation, assignment, realization, access, specialization) and "No relationship" (`modeling.createRelationship`)
* `FEAT`: the name of a container, in the middle, goes to the top when a node is nested in it
* `FEAT`: a connexion drawn between a node and its container is hidden once its type is chosen, as when the node is nested; the relationship stays
* `FIX`: a view without `<style>` gets the default style of each type (it was drawn black, with invisible lines)
* `FIX`: Set Relation and reconnecting keep the identifier of the relationship; no orphan relationship is left in `<relationships>`
* `FIX`: a reconnected relationship saves the new `source` and `target` of its connexion; a new relationship can be undone
* `FIX`: nodes moved with others onto the view, or by the keyboard, stay in the `<node>` list of the view (they were left out of the saved XML)
* `FIX`: a node moved out of its container shows the same relationship again, not a copy
* `FIX`: no browser outline around the canvas when it gets the focus
* `CHORE`: new XML attributes declared in `archimodel.xsd`: `am:labelX`, `am:labelY`, `am:showLabel`, `am:strengthX`, `am:strengthY`, `am:unusedConcepts`

### Breaking Changes

* Removing a connexion or a node keeps its relationship or element in the model, unless the app answers `unusedConcepts.ask` with remove, or the model has `am:unusedConcepts="remove"`. `modeling.removeElements` alone keeps them
* `AdaptiveLabelPositioningBehavior` is removed
* Labels have no `businessObject`: `getLabel` / `setLabel` resolve to the label target

## 0.5.0

* `FEAT`: the font color button of the text menu opens a font color menu at the same place: a palette of 24 colors (the current one framed), and "Default" for black (`ColorMenuProvider`, `PALETTE_COLORS`)
* `FEAT`: a brush in the context pad of an element opens a style menu: Fill Color and Line Color open the same palette (with "Default" for the color of a new element of its type), Line Width opens a menu of 1 to 5 px (`StyleMenuProvider`)
* `FEAT`: the context pad of an element shows three rows: Create Relation and Set Element Reference; Set Text and Set Style; Append Note and Remove. "Append Label" is renamed "Append Note"
* `FEAT`: the context pad of a relationship shows three rows: Set Relation; Set Style (Line Color, black by default, and Line Width); Append Note and Remove
* `FEAT`: the context pad of several selected elements shows their common actions: Set Text, Set Style and Remove for elements; Set Style and Remove when relationships are selected. The fill color changes the elements only
* `FIX`: several selected elements can be moved together: on the view they leave the element they were nested in, inside that element they stay nested; they cannot be dropped onto another element
* `FIX`: a selection with relationships can be moved: the ids of the arrow markers had a `#` and a `.`, which broke the preview of the move
* `CHORE`: `getFontColor` and `DEFAULT_FONT_COLOR` move to `StyleUtil`, with `getStyleColor`, `getDefaultStyleColor`, `getLineWidth` and `DEFAULT_LINE_WIDTH`

### Breaking Changes

* The `textMenu.fontColor` event (`FONT_COLOR_EVENT`) is removed: an application cannot open its own color dialog any more, the font color menu replaces it

## 0.4.2

* `FIX`: a Note appended to an element from the context pad (click) is saved; it was drawn but left out of the view, so only its link was saved, without a target
* `FIX`: popup menus (relationship type after a connection, text menu, element reference) open next to their element; diagram-js places them in page coordinates

## 0.4.1

* `DEPS`: update to `mathjs@15.3.0` (from 13), which fixes a high-severity advisory reported by `npm audit`

## 0.4.0

* `DEPS`: update to `diagram-js@15.30.1` (from 12), `diagram-js-direct-editing@3.6.0`, `min-dash@5`, `min-dom@5`, `tiny-svg@4`, `object-refs@0.4`
* `FIX`: the palette group headers write their label themselves; diagram-js 15 no longer sets the `title` attribute of palette entries
* `FEAT`: palette entries show the tooltip of diagram-js (name and shortcut)

### Breaking Changes

* `NavigatedViewer` has no touch gestures any more: diagram-js 14 removed its touch module
* `keyboard.bindTo` is no longer supported: the keyboard is bound to the canvas, which takes the focus when clicked. Shortcuts work while the canvas has the focus. Pass `keyboard: { bind: false }` to switch them off
* Ctrl+click no longer adds to the selection; use Shift+click

## 0.3.2

* `FEAT`: italic text; bold and italic are switched on and off, in the text menu too (`hasFontStyle`, `toggleFontStyle` in `StyleUtil`; `plain` when none is left)
* `FEAT`: the text is drawn in its font color, and kept while it is edited
* `FEAT`: font of the model: the text is drawn in the font of the exchange format (`<font name size>`, size in points); a font the computer does not have falls back to Quicksand, keeping size and style, and its name is kept in the model (`FontUtil`: common fonts and sizes, `isFontAvailable`, `getAvailableFonts`)
* `FEAT`: the default font is Quicksand 10 pt (13.33 px) instead of 13 px
* `FEAT`: text at the bottom of a shape (`am:textAlign` `x-bottom`), Bottom in the text menu
* `FEAT`: line width of shapes and connections (`lineWidth` of `<style>`); the arrows of a relationship grow with its line (x1.5 at 3 px, x2 at 5 px)
* `FEAT`: the text menu has three rows (style, position, alignment) and a font color button; a click fires `textMenu.fontColor` (`FONT_COLOR_EVENT`) for the application, else the color dialog of the browser opens
* `FIX`: undoing a change of style gave back the font color as an rgba object
* `FIX`: undoing a change of line width works for shapes too

## 0.3.1

* `FIX`: Motivation elements have their four corners cut at 45 degrees; their pictogram moves left, away from the cut corner
* `FIX`: Grouping has a dashed border
* `FIX`: Location is filled in light pink, rgb(234, 210, 227), instead of orange (shapes already saved keep their color)
* `FIX`: the palette shows the physical elements in the Technology group; there is no Physical group any more
* `FIX`: pictograms: tighter loop for Work Package, filled center for Outcome, smaller circle and thicker handle for Assessment; Principle, Location and Goal are as high as Application Component

## 0.3.0

* `FEAT`: the whole ArchiMate 3.2 notation: pictograms of the physical (Equipment, Facility, Distribution Network, Material), motivation (Stakeholder, Driver, Assessment, Goal, Outcome, Principle, Requirement, Constraint, Meaning, Value), implementation & migration (Work Package, Deliverable, Plateau, Gap) and other (Grouping, Location) elements
* `FEAT`: the palette offers every ArchiMate 3.2 element type, by layer
* `FEAT`: each layer of the palette can be collapsed and expanded (remembered in the browser); Note is now next to the tools, at the top
* `FEAT`: default colors of the Other layer (Grouping in white, Location in orange) and of Plateau (light green)
* `FEAT`: Business Role has the same pictogram shape as Stakeholder
* `FEAT`: a pictogram can have several parts, each one filled with the element color, solid or transparent, with a plain or dashed line

## 0.2.0

* `TEST`: conformity tests to the ArchiMate Model Exchange File Format (The Open Group, XSD 3.1):
   * the XML written by archimate-js is validated against the Open Group schemas with `xmllint-wasm`
   * the Open Group example models are test fixtures
   * the cases archimate-js does not support yet are marked `it.fails`
* `FEAT`: `resources/xsd`: the exchange format schemas, and `archimodel.xsd` for the ArchiModel extension attributes (`am:textAlign` on view nodes)
* `FEAT`: models are read and written in the ArchiMate Model Exchange File Format (ArchiMate 3.2, XSD 3.1, valid against the Open Group schemas):
   * default namespace `http://www.opengroup.org/xsd/archimate/3.0/`, `identifier` attributes, types in `xsi:type` (`<element xsi:type="BusinessActor">`, `<view xsi:type="Diagram">`, `<node xsi:type="Element">`, `<connection xsi:type="Relationship">`)
   * connections store their `<bendpoint>`s only: their ends are docked on the source and target when the model is opened
   * the text alignment of a node is the extension attribute `am:textAlign` (namespace `https://archimodel.net/xsd/1.0/`)
   * coordinates are written as integers >= 0 (a view drawn at negative coordinates is shifted)
   * metadata (Dublin Core), organizations and property definitions are kept
   * a model without view opens on a new empty view
   * the ArchiMate types without pictogram yet are drawn as a box with their name, so that any model opens
* `FEAT`: properties (name / value pairs) of the model, elements, relationships and views:
   * `modeling.updateConceptProperties(concept, [{ name, value }])`, undoable: properties with the same name share their `<propertyDefinition>` (type `string`), a new name adds one
   * `getConceptProperties(concept)` (`lib/util/ModelUtil`) returns them as `[{ name, value }]`
* `BREAKING`: the previous archimate-js XML format (`<archimate:model>`, `id`, `type`, `<waypoints>`) is no longer read
* `BREAKING`: model API, for applications using the moddle objects:
   * `model.elements.element`, `model.relationships.relationship`, `model.views.diagrams.view` (were `elementsNode.baseElements`, `relationshipsNode.relationships`, `views.diagrams.viewsList`)
   * `view.node` and `view.connection` (were `view.viewElements`), `node.node` (was `node.nodes`), `connection.bendpoint` (was `connection.waypointsNode`)
   * `type` is read-only, given by the moddle type: changing the type of an element or relationship creates a new one
   * `id` remains available as an alias of `identifier`
* `KNOWN LIMITATION`: `name`, `documentation`, `label` and property values keep one language: when a file has several (`xml:lang`), the last one is kept

## 0.1.0

* `FEAT`: read-only `Viewer` and `NavigatedViewer`, on the bpmn-js model:
   * `Viewer`: opens a model, draws a view, selection and overlays; no editing service (`modeling`, `commandStack`, palette, context pad, direct editing…) and no navigation
   * `NavigatedViewer`: `Viewer` + navigation (move the canvas, zoom with the wheel, touch, arrow keys)
   * `Modeler`: `NavigatedViewer` + modeling, unchanged
* `BREAKING`: `Viewer` no longer includes navigation nor the modeling module: use `NavigatedViewer` for a viewer the user can move around in
* `CHORE`: `ElementFactory` and `ArchimateFactory` move to `lib/core` (import and rendering need them, not editing)

## 0.0.5

* `FIX`: open a view other than the first one (`importXML(xml, viewId)`, `openView(viewId)`)
* `FIX`: references to undefined variables (Group rendering, shape replace, direct editing, layout, label logs)
* `FIX`: `saveSVG` exported the layers in the wrong order
* `CHORE`: tests in headless Chromium (Vitest browser mode) with sample models, ESLint 9, GitHub Actions CI
* `CHORE`: remove unused development dependencies (webpack, loaders, puppeteer)

Known gap, documented by the tests: the Physical, Motivation, Implementation & Migration and Other elements (except Implementation Event) have no pictogram and cannot be drawn.

## 0.0.4

* `FEAT`: text properties supported
   * Vertical alignment
   * Horizontal alignment
   * Bold
* `CORE`: all ArchiMate elements from Strategy, Business, Application and Technolgy layers supported
* `CORE`: all ArchiMate relationships supported except Junction

## 0.0.3

Initial release

* `FEAT`: create Note
* `CORE`: ArchiMate elements supported
    * Bussiness layer : Actor, Interface, Function, Process
    * Application layer : Interface, Function, Process
    * Technology layer : Interface, Function, Process
* `CORE`: ArchiMate relationships supported
    * Association
