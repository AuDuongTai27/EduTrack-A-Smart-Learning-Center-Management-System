import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const reactUrl = new URL('../node_modules/react/index.js', import.meta.url).href;
const jsxUrl = new URL('../node_modules/react/jsx-runtime.js', import.meta.url).href;
const modelUrl = dataUrl(ts.transpileModule(fs.readFileSync('src/GUIs/components/Common/userSelectionModel.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText);
const initialsModelUrl = dataUrl(ts.transpileModule(fs.readFileSync('src/GUIs/components/Common/initialsAvatarModel.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const avatarUrl = dataUrl(ts.transpileModule(fs.readFileSync('src/GUIs/components/Common/InitialsAvatar.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
}).outputText.replaceAll('"react/jsx-runtime"', JSON.stringify(jsxUrl)).replaceAll("'./initialsAvatarModel'", JSON.stringify(initialsModelUrl)).replace(/import ['"].*\.css['"];?/g, ''));
let source = ts.transpileModule(fs.readFileSync('src/GUIs/components/Common/UserSelectionPicker.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
source = source.replaceAll('"react/jsx-runtime"', JSON.stringify(jsxUrl)).replaceAll("'react'", JSON.stringify(reactUrl))
  .replaceAll("'./userSelectionModel'", JSON.stringify(modelUrl))
  .replaceAll("'./InitialsAvatar'", JSON.stringify(avatarUrl))
  .replaceAll("'./DataState'", JSON.stringify(dataUrl(`import React from ${JSON.stringify(reactUrl)}; export const DataState = props => React.createElement('p', null, props.title, props.message);`)))
  .replace(/import ['"].*\.css['"];?/g, '');
const { default: Picker } = await import(dataUrl(source));
const { normalizeUserSearch } = await import(modelUrl);
const { userInitials } = await import(initialsModelUrl);
const users = [{ id: 1, fullName: 'Nguyễn Đăng', code: 'TCH001', secondary: 'English' }, { id: 2, fullName: 'Linh Phạm', code: 'TCH002', disabled: true, reason: 'Inactive teacher' }];
const render = props => renderToStaticMarkup(React.createElement(Picker, { mode: 'single', users, selected: [], onChange() {}, label: 'Search teachers', placeholder: 'Search teachers by name or code...', ...props }));

test('picker search normalizes Vietnamese names, composed accents, case and codes', () => {
  assert.equal(normalizeUserSearch('  Nguyễn ĐĂNG  '), 'nguyen dang');
  assert.equal(normalizeUserSearch('Nguyễn'), 'nguyen');
  assert.equal(normalizeUserSearch(' TCH001 '), 'tch001');
});
test('single picker presents one radio group with identities, initials and disabled explanation', () => {
  const markup = render({ selected: [1] });
  assert.equal((markup.match(/type="radio"/g) || []).length, 2);
  assert.match(markup, /is-selected/); assert.match(markup, /checked=""/);
  assert.match(markup, /TCH001/); assert.match(markup, /English/); assert.match(markup, /Inactive teacher/);
  assert.match(markup, /disabled=""/); assert.match(markup, /aria-describedby=/);
});
test('multiple picker retains selections and exposes the batch limit without enabling other candidates', () => {
  const markup = render({ mode: 'multiple', selected: [1], maxSelected: 1 });
  assert.equal((markup.match(/type="checkbox"/g) || []).length, 2);
  assert.match(markup, /1 selected · maximum 1 per batch/);
  assert.match(markup, /disabled=""/);
});
test('loading, failed reads and confirmed empty results remain distinct', () => {
  assert.match(render({ loading: true }), /Loading users/);
  assert.doesNotMatch(render({ loading: true }), /type="radio"/);
  assert.match(render({ error: 'Candidate read failed' }), /Candidate read failed/);
  assert.doesNotMatch(render({ error: 'Candidate read failed' }), /No users available/);
  assert.match(render({ users: [], emptyMessage: 'No eligible teachers.' }), /No eligible teachers/);
});
test('pending presentation disables candidates and ignores existing profile images', () => {
  const markup = render({ disabled: true, users: [{ ...users[0], avatarUrl: '/avatars/1.png' }] });
  assert.doesNotMatch(markup, /<img|\/avatars\/1\.png/);
  assert.match(markup, /class="initials-avatar[^>]*aria-hidden="true">NĐ/);
  assert.match(markup, /type="radio"[^>]*disabled=""/);
});

test('initials use the last two name words and preserve Vietnamese letters', () => {
  for (const [name, expected] of [['Nguyễn Thị Ánh', 'TÁ'], ['Trần Đức Đạt', 'ĐĐ'], ['Olivia Nguyen', 'ON'], ['  Linh  ', 'L'], ['Nguyễn Đăng', 'NĐ'], [null, '#'], [undefined, '#'], ['', '#'], ['   ', '#']]) assert.equal(userInitials(name), expected, String(name));
});

test('initials ignore academic titles and honorifics at either end of a name', () => {
  for (const [name, expected] of [['Dr. Linh', 'L'], ['Prof. Dr. Nguyễn Đăng, Ph.D.', 'NĐ'], ['PGS.TS. Trần An', 'TA'], ['Thạc sĩ Nguyễn An', 'NA'], ['Phó giáo sư Tiến sĩ Đạt', 'Đ'], ['Cô Lan', 'L'], ['Mr. John Smith MSc', 'JS'], ['Dr. PhD', '#']]) assert.equal(userInitials(name), expected, name);
});
