import assert from 'node:assert/strict';
import {test} from 'node:test';
import {matchesAccountVisibility} from '../src/BLL/services/accountListVisibility.ts';
const statuses=['active','inactive','locked'];
test('All Statuses includes all accounts, including inactive',()=>{
 assert.deepEqual(statuses.filter(s=>matchesAccountVisibility(s,'All')),statuses);
});
test('specific status filters apply independently of search',()=>{
 for(const status of statuses) for(const filter of statuses)
  assert.equal(matchesAccountVisibility(status,filter),status===filter);
});
test('confirmed transitions stay visible in All and leave nonmatching specific filters',()=>{
 for(const status of statuses) assert.equal(matchesAccountVisibility(status,'All'),true);
 assert.equal(matchesAccountVisibility('inactive','active'),false);
 assert.equal(matchesAccountVisibility('locked','active'),false);
});
