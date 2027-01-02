import { canMoveToFolder } from '../../../util/ImageUtil';

/**
 * Put an image, or a folder of images, in a folder of the library.
 *
 * Context: { object, folder }
 *   - folder: nothing for the root
 */
export default function MoveImageHandler() {}

MoveImageHandler.prototype.canExecute = function(context) {
  return canMoveToFolder(context.object, context.folder);
};

MoveImageHandler.prototype.execute = function(context) {
  context.oldFolder = context.object.folderRef;
  setFolder(context.object, context.folder);

  return [];
};

MoveImageHandler.prototype.revert = function(context) {
  setFolder(context.object, context.oldFolder);

  return [];
};

export function setFolder(object, folder) {
  if (folder) {
    object.folderRef = folder;
  } else {
    delete object.folderRef;
  }
}
