import datetime
import json
import os
import boto3


def lambda_handler(event, context):
    """
    MYHOME かたい案件向けサンプル Lambda Function
    SQS からのイベントを受け取り、S3 バケットへ JSON として保存する最小構成。
    LocalStack / 本番 AWS の両方でそのまま動作します。
    """
    bucket = os.environ.get("BUCKET_NAME", "")
    endpoint_url = os.environ.get("AWS_ENDPOINT_URL")
    s3 = boto3.client("s3", endpoint_url=endpoint_url) if endpoint_url else boto3.client("s3")

    records = event.get("Records", [])
    if not records and event:
        records = [{"body": json.dumps(event, ensure_ascii=False)}]

    saved = []
    for idx, rec in enumerate(records):
        body = rec.get("body", "{}")
        ts = datetime.datetime.utcnow().strftime("%Y%m%dT%H%M%S")
        key = f"logs/{ts}_{idx}.json"
        if bucket:
            s3.put_object(
                Bucket=bucket,
                Key=key,
                Body=json.dumps({"received_at": ts, "body": body}, ensure_ascii=False).encode("utf-8"),
            )
        saved.append(key)

    return {
        "statusCode": 200,
        "processed": len(records),
        "saved_keys": saved,
    }
