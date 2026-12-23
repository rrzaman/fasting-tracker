#!/bin/bash
# Runs every check CI runs. Use before committing: ./check.sh
set -e
cd "$(dirname "$0")"

if [ -x "venv/Scripts/python.exe" ]; then PY="venv/Scripts/python.exe"
elif [ -x "venv/bin/python" ]; then PY="venv/bin/python"
else PY="python"; fi

echo "== pytest";  "$PY" -m pytest -q
echo "== mypy";    "$PY" -m mypy lambda_function/ ingestion/ --ignore-missing-imports --explicit-package-bases
cd frontend
echo "== vitest";  npx vitest run
echo "== eslint";  npx eslint .
echo "== build";   npx vite build --logLevel error
cd ..
echo "== terraform"
terraform fmt -check -recursive terraform/
(cd terraform/environments/prod && terraform validate -no-color)
echo "ALL CHECKS PASSED"
