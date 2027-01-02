/**
 * Context: { image, name }
 *   - image: an image, or a folder of images
 */
export default function RenameImageHandler() {}

RenameImageHandler.prototype.canExecute = function(context) {
  return !!context.name;
};

RenameImageHandler.prototype.execute = function(context) {
  context.oldName = context.image.name;
  context.image.name = context.name;

  return [];
};

RenameImageHandler.prototype.revert = function(context) {
  context.image.name = context.oldName;

  return [];
};
