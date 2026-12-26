#!/bin/sh
set -eu

# Docker mounts named volumes after the image is built, so fix the mounted
# SQLite directory before dropping privileges for the application process.
chown -R appuser:appgroup /data

exec su-exec appuser "$@"
