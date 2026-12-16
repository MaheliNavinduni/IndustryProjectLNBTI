// Loads every module folder that exists. Each member's module registers its
// own routes, so nobody has to edit a shared routes file and cause conflicts.
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const here = import.meta.dirname;
// Order matters only for readability; modules do not depend on it at run time.
const NAMES = ['admin', 'inventory', 'payments', 'sales', 'customer', 'business'];

export async function loadModules() {
  const loaded = [];
  for (const name of NAMES) {
    const file = path.join(here, name, 'index.js');
    if (!existsSync(file)) continue;
    const { default: module } = await import(pathToFileURL(file).href);
    loaded.push({ name, ...module });
  }
  return loaded;
}
