import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('questionGenerator.ts exports parseOfflineQaText', () => {
  const src = fs.readFileSync(
    path.resolve('src/utils/questionGenerator.ts'),
    'utf8'
  );
  assert.ok(src.includes('export function parseOfflineQaText'));
});
