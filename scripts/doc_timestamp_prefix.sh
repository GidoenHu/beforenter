#!/usr/bin/env bash
# 打印本地墙钟的 YYYYMMDDHHmm，用于 docs 命名约定（与仓库内已有文件名对齐）。
# 用法:
#   ./scripts/doc_timestamp_prefix.sh           # 仅时间戳，如 202605161430
#   ./scripts/doc_timestamp_prefix.sh my-topic # 202605161430-my-topic
set -euo pipefail
ts="$(date '+%Y%m%d%H%M')"
if [[ $# -ge 1 ]]; then
  slug="$*"
  slug="${slug// /-}"
  printf '%s-%s\n' "$ts" "$slug"
else
  printf '%s\n' "$ts"
fi
