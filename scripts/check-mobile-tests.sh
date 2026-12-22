#!/usr/bin/env bash
set -euo pipefail
shopt -s globstar nullglob
suites=(tests/**/*.test.mjs)
if (( ${#suites[@]} == 0 )); then
  echo "::error::No mobile tests found"
  exit 1
fi

summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
report=$(mktemp)
trap 'rm -f "$report"' EXIT
failed=0
{
  echo "### Mobile tests ($TZ)"
  echo 'Native services are simulated. GPS, tab switching and animation smoothness need device checks.'
  echo 'Issues #6 and #8 cover estimates and stop ordering. Expense tracking and location-based pricing remain unverified.'
} >> "$summary"

for suite in "${suites[@]}"; do
  echo "::group::$suite"
  # Node can count an empty module as a passing file. Require a named case too.
  if node "$@" --test --test-reporter=tap "$suite" | tee "$report" &&
     grep -E '^ok [0-9]+ - ' "$report" | grep -Ev '\.test\.mjs$' > /dev/null &&
     grep -Eq '^# pass [1-9][0-9]*$' "$report" &&
     ! grep -Eq '^# (skipped|todo) [1-9]' "$report"; then
    status=Passed
  else
    status=Failed
    failed=1
    echo "::error file=$suite::Check failed, skipped, pending or empty tests"
  fi
  echo "::endgroup::"
  {
    echo "#### $suite — $status"
    echo '~~~text'
    grep -E '^(not ok |ok |# (tests|pass|fail|skipped|todo) )' "$report" || echo 'No test results'
    echo '~~~'
  } >> "$summary"
done
exit "$failed"
