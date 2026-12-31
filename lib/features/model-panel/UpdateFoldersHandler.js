/**
 * Change the folders of the model (<organizations>), with the changes of ModelFolders.
 *
 * Context:
 *   - changes: Array<{ object: ModdleElement, attribute: string, value: any }>,
 *     an undefined value removes the attribute
 */
export default function UpdateFoldersHandler() {}

UpdateFoldersHandler.prototype.execute = function(context) {
  context.oldValues = context.changes.map(function(change) {
    var oldValue = change.object[change.attribute];

    setAttribute(change.object, change.attribute, change.value);

    return oldValue;
  });

  return [];
};

UpdateFoldersHandler.prototype.revert = function(context) {
  for (var i = context.changes.length - 1; i >= 0; i--) {
    setAttribute(context.changes[i].object, context.changes[i].attribute, context.oldValues[i]);
  }

  return [];
};

function setAttribute(object, attribute, value) {
  if (value === undefined) {
    delete object[attribute];
  } else {
    object[attribute] = value;
  }
}
