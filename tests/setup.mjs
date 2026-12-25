// Lets Node's built-in test runner load the app's TypeScript directly: resolves
// the `@/` alias and extensionless imports, and swaps native modules for stubs.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import CryptoJS from 'crypto-js';

process.env.TZ = 'Asia/Kolkata';

// Hermes has no global crypto, so this throws on a phone. Make it throw here too.
CryptoJS.lib.WordArray.random = () => {
  throw new Error('Native crypto module could not be used to get secure random number.');
};

const root = new URL('../', import.meta.url);
const stub = (name) => new URL(`./stubs/${name}.mjs`, import.meta.url).href;

const STUBS = {
  expo: stub('native'),
  'expo-constants': stub('constants'),
  'expo-crypto': stub('native'),
  'expo-file-system/legacy': stub('native'),
  'expo-local-authentication': stub('native'),
  'expo-notifications': stub('native'),
  'expo-secure-store': stub('native'),
  'expo-sharing': stub('native'),
  'expo-sqlite': stub('sqlite'),
  'react-native': stub('native'),
};

function withExtension(url) {
  const path = fileURLToPath(url);
  const hit = ['.ts', '.tsx', '/index.ts', '/index.tsx'].find((ext) => existsSync(path + ext));
  return hit ? pathToFileURL(path + hit).href : null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (STUBS[specifier]) return { url: STUBS[specifier], shortCircuit: true };
    const isAlias = specifier.startsWith('@/');
    const isSourceRelative =
      specifier.startsWith('.') && context.parentURL?.startsWith(new URL('src/', root).href);
    if (isAlias || isSourceRelative) {
      const url = isAlias
        ? new URL(`src/${specifier.slice(2)}`, root)
        : new URL(specifier, context.parentURL);
      const resolved = withExtension(url);
      if (resolved) return { url: resolved, format: 'module-typescript', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
