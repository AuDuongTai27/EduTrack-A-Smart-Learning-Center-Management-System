import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canManageAccount, statusActions, transitionLabel, validStatusReason } from '../src/BLL/services/accountStatusPolicy.ts';

test('account status menu exposes exactly the four approved transitions', () => {
  assert.deepEqual(statusActions('active').map(a => [a.label, a.target]), [['Deactivate Account', 'inactive'], ['Lock Account', 'locked']]);
  assert.deepEqual(statusActions('inactive').map(a => [a.label, a.target]), [['Reactivate Account', 'active']]);
  assert.deepEqual(statusActions('locked').map(a => [a.label, a.target]), [['Unlock Account', 'active']]);
  for (const status of ['on_hold', 'blocked', '', 'unknown']) assert.deepEqual(statusActions(status), []);
});
test('required reason validation matches the backend 500 character contract', () => {
  for (const value of ['', ' ', '\t\n', 'a'.repeat(501)]) assert.equal(validStatusReason(value), false);
  for (const value of [' Reason ', 'a'.repeat(500)]) assert.equal(validStatusReason(value), true);
});
test('permissions honor every target role including mixed staff/student accounts', () => {
  assert.equal(canManageAccount(null, {roles:['student']}), false);
  assert.equal(canManageAccount({roles:['center_manager']}, {roles:['teacher','student']}), true);
  assert.equal(canManageAccount({roles:['admin_staff']}, {roles:['student','parent']}), true);
  for (const role of ['teacher','teaching_assistant','ta','center_manager','admin_staff','unknown'])
    assert.equal(canManageAccount({roles:['admin_staff']}, {roles:['student',role]}), false);
  for (const role of ['student','parent','teacher','teaching_assistant'])
    assert.equal(canManageAccount({roles:[role]}, {roles:['student']}), false);
  assert.equal(canManageAccount({roles:['admin_staff']}, {roles:[]}), false);
});
test('history labels distinguish unlock and reactivation', () => {
  assert.equal(transitionLabel('locked','active'),'Unlock Account');
  assert.equal(transitionLabel('inactive','active'),'Reactivate Account');
});
