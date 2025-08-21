#!/bin/bash
# Simple backup check script: verify latest pg_backup file exists in artifacts dir
ARTIFACT_DIR=${1:-./backups}
if [ ! -d "$ARTIFACT_DIR" ]; then
  echo "Artifact dir not found: $ARTIFACT_DIR"
  exit 2
fi
LATEST=$(ls -1t "$ARTIFACT_DIR" | head -n1)
if [ -z "$LATEST" ]; then
  echo "No backup files found in $ARTIFACT_DIR"
  exit 1
fi
size=$(du -h "$ARTIFACT_DIR/$LATEST" | cut -f1)
echo "Latest backup: $LATEST (size: $size)"
exit 0
