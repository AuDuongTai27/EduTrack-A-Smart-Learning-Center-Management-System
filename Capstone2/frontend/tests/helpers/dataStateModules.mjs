import fs from 'node:fs';
import ts from 'typescript';

// Resolve the real state components for Node rendering tests without Vite or CSS.
export function dataStateModule(name = 'DataState') {
  const extension = name === 'dataStateModel' ? '.ts' : '.tsx';
  const source = fs.readFileSync(new URL('../../src/GUIs/components/Common/' + name + extension, import.meta.url), 'utf8');
  let compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext } }).outputText;
  compiled = compiled.replace(/import ['"][^'"]+\.css['"];?/g, '');
  compiled = compiled.replace(/from ['"]([^'"]+)['"]/g, (_, specifier) => `from ${JSON.stringify(specifier.startsWith('./') ? dataStateModule(specifier.slice(2)) : import.meta.resolve(specifier))}`);
  return 'data:text/javascript;base64,' + Buffer.from(compiled).toString('base64');
}
