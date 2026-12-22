#!/usr/bin/env bash
set -euo pipefail

ENDPOINT="http://localhost:4566"
STACK_NAME="myhome-hard-case-stack"
REGION="ap-northeast-1"

export AWS_ACCESS_KEY_ID="test"
export AWS_SECRET_ACCESS_KEY="test"
export AWS_DEFAULT_REGION="$REGION"

echo "1. CloudFormation スタックを LocalStack にデプロイします..."
aws --endpoint-url="$ENDPOINT" cloudformation deploy \
  --stack-name "$STACK_NAME" \
  --template-file "$(dirname "$0")/template.yaml" \
  --capabilities CAPABILITY_NAMED_IAM

echo "2. 作成されたリソースを確認します..."
QUEUE_URL=$(aws --endpoint-url="$ENDPOINT" sqs get-queue-url --queue-name myhome-poc-task-queue --query 'QueueUrl' --output text)
echo "   Queue URL: $QUEUE_URL"

echo "3. SQS にテストメッセージを投入します..."
aws --endpoint-url="$ENDPOINT" sqs send-message \
  --queue-url "$QUEUE_URL" \
  --message-body '{"case":"hard-aws-sample","message":"金ありゃ本番AWSでやりますよｗ"}'

echo "4. 少し待ってから S3 バケットの中身を確認します..."
sleep 3
aws --endpoint-url="$ENDPOINT" s3 ls s3://myhome-poc-intake-bucket/logs/ || true

echo "✅ LocalStack 動作確認完了！"
