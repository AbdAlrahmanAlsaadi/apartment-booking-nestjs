#!/bin/sh
set -e
# Apply pending Prisma migrations, then start the API.
# `migrate deploy` is idempotent: already-applied migrations are skipped.
echo "Applying database migrations..."
./node_modules/.bin/prisma migrate deploy
echo "Starting Apartment Booking API..."
exec node dist/main.js
