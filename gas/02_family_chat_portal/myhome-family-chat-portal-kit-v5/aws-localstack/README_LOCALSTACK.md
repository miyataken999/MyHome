# かたい案件向け AWS サンプルセット（SQS + S3 + Lambda + CloudFormation / LocalStack 対応）

「かたい案件では AWS 構成もちゃんと見せてほしい」というときのための、**Git 管理＆LocalStack で即動く AWS 最小構成一式**です。

> **Q. LocalStack と本番 AWS の違いは？**  
> **A. 技術的な違いじゃなくて、うちは金がないだけです！ 金ありゃそのまま本番 AWS でやりますよｗ**  
> （CloudFormation テンプレート・Lambda・SQS・S3 の設計自体はそのまま本番 AWS へ流用できます）

## 📦 同梱ファイル

- `template.yaml` : CloudFormation テンプレート（S3 + SQS + IAM Role + Lambda Function + SQS EventSourceMapping）
- `lambda/handler.py` : 単体テスト・手動パッケージング用の Python 3.12 Lambda コード
- `docker-compose.yml` : LocalStack 起動用定義
- `test_localstack.sh` : CloudFormation デプロイ → SQS 投入 → S3 出力確認までの一発検証スクリプト

## 🚀 LocalStack での動かし方

```bash
cd aws-localstack
docker compose up -d
bash test_localstack.sh
```

## 🏠 MYHOME 本来の進め方とのセット運用

- **まず優先するのは MYHOME PoC**（`gas/` の 1GSS + 1GAS + 1HTML 顔チャット）：維持費 0 円・最短即日で現場が動く試作をみんなで作ります。
- **かたい案件・本番移行の受け皿が `aws-localstack/`**：PoC で価値を確かめたあと、予算や要件に応じてこちらを本番 AWS へ流します。
