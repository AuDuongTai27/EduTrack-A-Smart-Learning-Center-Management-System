import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const cache = new Map();
function load(name) {
  if (cache.has(name)) return cache.get(name);
  const ext = name === 'dataStateModel' ? '.ts' : '.tsx';
  const source = fs.readFileSync(new URL('../src/GUIs/components/Common/' + name + ext, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function('require', 'exports', js)(specifier => specifier.endsWith('.css') ? {} : specifier.startsWith('./') ? load(specifier.slice(2)) : require(specifier), exports);
  cache.set(name, exports); return exports;
}
const { classifyDataError, dataError } = load('dataStateModel');
const { DataState, StateRecoveryContext } = load('DataState');
const html = props => renderToStaticMarkup(React.createElement(StateRecoveryContext.Provider, {
  value: { dashboard: { label: 'Back to Dashboard', href: '/teacher/dashboard' } },
}, React.createElement(DataState, props)));

test('KAN-120 retains known status and network classification through the legacy string API', () => {
  for (const [error, expected] of [[new Error('HTTP 500'), 'error'], [new TypeError('Failed to fetch'), 'network'],
    [new Error('HTTP 401'), 'unauthorized'], [new Error('HTTP 403'), 'forbidden'], [new Error('HTTP 501'), 'unavailable']]) {
    assert.equal(classifyDataError(error), expected);
    assert.equal(classifyDataError(dataError(error)), expected);
  }
  assert.equal(classifyDataError({ status: 403 }), 'forbidden');
  assert.equal(classifyDataError(new Error('Record unavailable')), 'error');
  assert.equal(classifyDataError(new Error('Invalid permissions/Class information from server.')), 'error');
  assert.equal(classifyDataError(new Error('Account does not have the required role for the current page.')), 'forbidden');
  assert.equal(classifyDataError(new Error('HTTP 404')), 'error');
  assert.equal(classifyDataError(new Error('Request 1401 failed')), 'error');
});

test('KAN-120 recovery follows semantics; empty and permission states never offer retry', () => {
  for (const variant of ['empty', 'forbidden', 'unauthorized', 'unavailable', 'not-found']) {
    const markup = html({ variant, onRetry() {} });
    assert.doesNotMatch(markup, /Try Again/);
    assert.match(markup, new RegExp(`data-state="${variant}"`));
  }
  assert.match(html({ variant: 'unauthorized' }), /Sign In/);
  assert.match(html({ variant: 'forbidden' }), /Back to Dashboard/);
  assert.match(html({ error: true, message: dataError(new Error('HTTP 403')), onRetry() {} }), /Access denied/);
  assert.match(html({ variant: 'network', onRetry() {}, retrying: true }), /disabled=""/);
});

test('KAN-120 supports context copy, accessible actions, polite announcements and all sizes', () => {
  for (const size of ['page', 'section', 'compact']) {
    const markup = html({ variant: 'empty', size, title: 'No classes assigned yet', description: 'Your assigned classes will appear here.' });
    assert.match(markup, /No classes assigned yet/);
    assert.match(markup, new RegExp(`et-state-${size}`));
    assert.match(markup, /aria-live="polite"/);
    assert.match(markup, /aria-hidden="true"/);
  }
  assert.match(html({ variant: 'not-found', action: { label: 'Go Home', href: '/' } }), /<a[^>]+href="\/"/);
});

test('KAN-120 compact contexts use one static inline icon and a discreet retry', () => {
  const markup = html({ variant: 'error', size: 'compact', title: 'Center information unavailable', onRetry() {} });
  assert.match(markup, /data-state-size="compact"/);
  assert.match(markup, /et-state-inline-icon/);
  assert.match(markup, />Retry<\/button>/);
  assert.doesNotMatch(markup, /et-state-art|et-state-float|et-state-description/);
  assert.match(html({ variant: 'empty', size: 'section', message: 'No classes assigned yet' }), /et-state-art/);
  for (const [status, variant] of [[401, 'unauthorized'], [403, 'forbidden']]) {
    const narrow = html({ error: true, size: 'compact', message: dataError(new Error(`HTTP ${status}`)), title: 'Account information unavailable', onRetry() {} });
    assert.match(narrow, new RegExp(`data-state="${variant}"`));
    assert.doesNotMatch(narrow, />Retry<\/button>/);
  }
});

test('KAN-120 aggregation groups compatible failures while preserving distinct semantics and business errors', () => {
  const { groupReadFailures, countFailureImpacts } = load('dataStateModel');
  const failures = [{ key: 'invoices', impact: 'finance', error: 'HTTP 502' }, { key: 'payments', impact: 'finance', error: 'HTTP Error 502: Bad Gateway' }];
  assert.equal(groupReadFailures(failures).length, 1);
  assert.equal(countFailureImpacts(failures), 1);
  assert.equal(groupReadFailures([...failures, { key: 'account', error: 'HTTP 401' }, { key: 'classes', error: 'HTTP 403' }, { key: 'schedule', error: 'Failed to fetch' }]).length, 4);
  assert.equal(groupReadFailures([...failures, { key: 'validation', error: 'Invalid invoice data; reconciliation required' }]).length, 2);
  assert.equal(classifyDataError(new Error('HTTP 502: Failed to fetch upstream')), 'error');
});

test('KAN-120 contextual read errors do not expose HTTP exception strings or internal addresses', () => {
  const markup = html({ error: true, context: 'classes', size: 'page', message: 'HTTP Error 502: Bad Gateway http://internal.example/private\n at Server.doRead' });
  assert.match(markup, /load classes/);
  assert.doesNotMatch(markup, /HTTP|Bad Gateway|internal\.example|Server\.doRead/);
  const forbidden = html({ error: true, context: 'classes', message: 'HTTP 403' });
  assert.match(forbidden, /Access denied/);
  assert.doesNotMatch(forbidden, /load classes/);
});

test('KAN-120 grouped recovery targets the represented compatible resources only', async () => {
  const { ReadFailureNotice } = load('ReadFailureNotice');
  const retried = [];
  const view = ReadFailureNotice({ title: 'Class reference information unavailable', failures: [
    { key: 'classes', error: 'HTTP 502' }, { key: 'subjects', error: 'HTTP 502' },
    { key: 'grades', error: 'HTTP 403' }, { key: 'students', error: null },
  ], onRetry: keys => { retried.push(keys); } });
  const serverState = view.props.children.find(child => child.props.variant === 'error');
  await serverState.props.onRetry();
  assert.deepEqual(retried, [['classes', 'subjects']]);
  assert.equal(view.props.children.find(child => child.props.variant === 'forbidden').props.variant, 'forbidden');
});
test('KAN-120 collapsed navigation exposes a static accessible status without visible copy or recovery controls', () => {
  const markup = html({size:'compact',collapsed:true,error:true,title:'Child profiles unavailable',message:'HTTP 502 Bad Gateway',onRetry:()=>{}});
  assert.match(markup,/class="et-state-collapsed"/);
  assert.match(markup,/tabindex="0"/i);
  assert.match(markup,/aria-label="Child profiles unavailable"/);
  assert.match(markup,/Expand the sidebar for recovery options/);
  assert.doesNotMatch(markup,/<button|<h2|<p(?:\s|>)|et-state-float|Bad Gateway/);
  const auth = html({size:'compact',collapsed:true,error:true,title:'Child profiles unavailable',message:'HTTP 401'});
  assert.match(auth,/aria-label="Sign in required"/);
});

test('KAN-120 dashboard blocking requires confirmed failure of every primary business capability', () => {
  const { dashboardUnavailable, dashboardFailureMessage } = load('dataStateModel');
  assert.equal(dashboardUnavailable([]), false);
  assert.equal(dashboardUnavailable([{ available: false }]), false, 'initial pending is unknown');
  assert.equal(dashboardUnavailable([{ available: false, error: 'HTTP 502' }, { available: false }]), false);
  assert.equal(dashboardUnavailable([{ available: false, error: 'HTTP 502' }, { available: false, error: 'HTTP 500' }]), true);
  assert.equal(dashboardUnavailable([{ available: true }, { available: false, error: 'HTTP 502' }]), false, 'zero/empty success and partial recovery remain usable');
  assert.equal(dashboardFailureMessage(['HTTP 502', 'HTTP 403']), 'HTTP 403');
  for (const message of ['HTTP 502', 'HTTP 401', 'HTTP 403', 'Failed to fetch']) {
    const markup = html({ context: 'dashboard', size: 'page', error: true, message, onRetry() {} });
    if (message === 'HTTP 502') {
      assert.match(markup, /Couldn&#x27;t load your dashboard/);
      assert.match(markup, /Your dashboard data is temporarily unavailable. Please try again./);
    } else assert.doesNotMatch(markup, /Couldn&#x27;t load your dashboard/);
  }
});
