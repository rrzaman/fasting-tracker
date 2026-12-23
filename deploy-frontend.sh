#!/bin/bash
set -e
export AWS_PAGER=""

echo "Building frontend..."
cd frontend
# Without the API URL the build succeeds but every request in the live site fails.
if [ -z "$VITE_API_URL" ] && ! grep -qs '^VITE_API_URL=.' .env; then
    echo "ERROR: VITE_API_URL is not set. Add it to frontend/.env (see README)." >&2
    exit 1
fi
npm run build

echo "Deploying frontend to S3..."
for f in dist/assets/*.js; do
    aws s3 cp "$f" "s3://fasting-tracker-frontend/assets/$(basename "$f")" \
        --cache-control "public,max-age=31536000,immutable" \
        --content-type "application/javascript"
done

for f in dist/assets/*.css; do
    aws s3 cp "$f" "s3://fasting-tracker-frontend/assets/$(basename "$f")" \
        --cache-control "public,max-age=31536000,immutable" \
        --content-type "text/css"
done

# Browsers always revalidate; CloudFront keeps a copy until the invalidation below.
aws s3 cp dist/index.html s3://fasting-tracker-frontend/index.html \
    --cache-control "public,max-age=0,s-maxage=31536000,must-revalidate" \
    --content-type "text/html; charset=utf-8"

aws s3 sync dist/ s3://fasting-tracker-frontend/ \
    --exclude "*.js" --exclude "*.css" --exclude "*.html"

cd ..

aws cloudfront create-invalidation \
    --distribution-id EB3M9H9U2HHW1 \
    --paths "/*" \
    --no-cli-pager

echo "Frontend deployed: https://d225kyvnm52aug.cloudfront.net"
