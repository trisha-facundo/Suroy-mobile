#!/usr/bin/env bash
set -euo pipefail
runner="$PWD/scripts/check-mobile-tests.sh"
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
cd "$fixture"
mkdir -p tests/nested
export GITHUB_STEP_SUMMARY="$fixture/summary"
export TZ=Asia/Manila
echo "import test from 'node:test'; test('failure', () => { throw Error('intentional') })" > tests/a.test.mjs
echo "import test from 'node:test'; test('success', () => {})" > tests/nested/b.test.mjs
touch tests/c.test.mjs
echo "import test from 'node:test'; test.skip('pending', () => {})" > tests/d.test.mjs
if bash "$runner" > log; then
  echo 'Expected runner to reject the invalid suites'
  exit 1
fi
grep -F 'tests/a.test.mjs — Failed' summary
grep -F 'tests/c.test.mjs — Failed' summary
grep -F 'tests/d.test.mjs — Failed' summary
grep -F 'tests/nested/b.test.mjs — Passed' summary
