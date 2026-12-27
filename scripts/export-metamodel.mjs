/**
 * Write the rules of the metamodel to resources/metamodel.json (lib/metamodel/Export.js).
 * Run `npm run metamodel` after changing a map of lib/metamodel: a test checks the file.
 *
 * The library imports its modules without extension, as bundlers do: Node is told to try
 * `.js`.
 */
import { registerHooks } from 'node:module';
import { writeFileSync } from 'node:fs';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !specifier.endsWith('.js')) {
        return next(`${specifier}.js`, context);
      }
      throw error;
    }
  }
});

const { exportMetamodel } = await import('../lib/metamodel/Export.js');

const file = new URL('../resources/metamodel.json', import.meta.url);
writeFileSync(file, JSON.stringify(exportMetamodel(), null, 2) + '\n');
console.log(`written ${file.pathname}`);
