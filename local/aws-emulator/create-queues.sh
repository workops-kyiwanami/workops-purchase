#!/bin/bash
# AWS Emulator は止めると中身が消えるため、起動のたびに承認キューを作る。
# 起動直後は資格情報のファイルがまだないので、作れるまで待つ。
set -u
for _ in $(seq 1 60); do
  if aws sqs create-queue --queue-name purchase-approval --output text; then
    exit 0
  fi
  sleep 2
done
echo "承認キューを作れませんでした。" >&2
exit 1
