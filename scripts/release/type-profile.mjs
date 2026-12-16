/** Isolated strict compiler check. Emits every diagnostic; does not disable library checking. */
import ts from 'typescript';
import path from 'node:path';
import { realpathSync } from 'node:fs';
const filename = realpathSync(path.resolve(process.argv[2]));
const config = ts.readConfigFile(filename, ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(filename));
const program = ts.createProgram(parsed.fileNames, parsed.options);
const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)].map(d => ({
  file: d.file ? path.relative(path.dirname(filename), d.file.fileName).split(path.sep).join('/') : null,
  code: d.code,
  message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
  ...(d.file && d.start !== undefined ? { location: d.file.getLineAndCharacterOfPosition(d.start) } : {}),
}));
console.log(JSON.stringify(diagnostics));
