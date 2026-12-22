import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as rules from '../lib/rules.mjs';
const vectors=JSON.parse(await readFile(new URL('../../../test/vectors/rules-vectors.json',import.meta.url),'utf8'));
const camel=s=>s.replace(/_([a-z])/g,(_,c)=>c.toUpperCase());
for(const c of vectors.cases.filter(c=>['rules','answer'].includes(c.scope)))test(c.id,()=>assert.deepEqual(rules[camel(c.fn)](...c.args),c.expect));
