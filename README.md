# workops-purchase

WorkOps Platform の購買アプリです。承認済みで「購買手配あり」の申請を、購買担当が発注・入荷・検収まで進めます。要件と設計は Notion の購買要件定義・購買設計にあります。

## 構成

| ディレクトリ | 中身 | 置き場所 |
| --- | --- | --- |
| `api/` | Rails 8.1 の GraphQL API（`/graphql`）。発注書 PDF と見積書は REST | AWS：API Gateway（HTTP API）→ VPC Link → 内部 ALB → ECS |
| `web/` | React Router 8（Framework Mode、SSR） | Cloudflare Pages（Pages Functions） |
| `infra/terraform/bootstrap/` | Terraform の state 置き場と、GitHub Actions の OIDC ロール | 手元から一度だけ apply |
| `infra/terraform/dev/` | ALB・API Gateway・ECS・RDS・ECR・SQS・S3・購買用の Cognito App Client | GitHub Actions が apply |

- WorkOps の基盤からは、VPC・サブネット・Cognito User Pool・workops-api の Resource Server を SSM Parameter Store 経由で借ります。
- WorkOps → 購買：承認を SQS で受け取り、Solid Queue の定期ジョブ（`ReceiveApprovalsJob`、1分ごと）が取り出します。
- 購買 → WorkOps：workops-api を Cognito のクライアントクレデンシャルで呼びます（申請の詳細・購買状況・資産の候補・利用者の写し）。

## 手元で動かす

Ruby は手元に入れず、Docker で動かします。

```powershell
docker compose up -d mysql
docker compose run --rm api bash -c "bundle install && bin/rails db:prepare && bundle exec rspec"
```

Web は Node 24 で動かします。

```powershell
cd web
npm ci
npm run typecheck
npm test
npm run dev:pages
```

`npm run dev:pages` は workerd で SSR し、dev の Cognito でログインします。`web/.env.cognito` に、下の「Cloudflare Pages の環境変数」と同じ名前で値を入れます（コミットしません）。

`web/.dev.vars` は置きません。Pages の手元の開発では、`.dev.vars` があると `--env-file` で渡したファイルが読まれないためです。

### 手元で購買だけを動かす

手元の開発環境では、WorkOps を起動せずに購買だけで動かします。WorkOps とのつなぎ目は、development 環境のときだけモックに置き換えます。

- ログイン：Cognito のログインを飛ばし、WorkOps の local と同じ疑似ユーザー（既定は kthm-manager）として動かします。
  - Web：`web/.env.local` の `LOCAL_LOGIN=1` で切り替えます。
  - API：トークンを確かめません。利用者を変えるときは、`WORKOPS_LOCAL_COGNITO_SUB` を設定します。
- workops-api：呼ばずに、手元用のスタブ（`api/app/services/workops/local_api_client.rb`）を使います。
  - 利用者は、WorkOps の local の初期データと同じ人を返します。
  - 購買状況の通知と受け入れ待ちの登録は、WorkOps へ送らずにログだけ残します。
- 承認キュー（SQS）：AWS Emulator（AWS 公式のローカルエミュレーター）で代わりを立てます。
  - AWS Emulator は公式の Dockerfile（`local/aws-emulator/Dockerfile`）から組み立て、API と一緒に起動します。
  - 止めると中身が消えるため、`aws-emulator-init` が起動のたびに承認キュー（`purchase-approval`）を作ります。
  - 証明書は `127.0.0.1` 向けにしか作られないため、API は AWS Emulator と同じネットワークに入ります。API の 3000番は `aws-emulator` が公開します。
- 画面のデータ：`api/db/seeds.rb` が、仕入先・手配待ち・発注済みで一部入荷した発注を入れます（development のときだけ）。

次の順に起動します。

1. 購買の API を起動し、初期データを入れます。

   ```powershell
   docker compose up -d mysql api
   docker compose exec api bin/rails db:seed
   ```

2. Web を起動します。

   ```powershell
   cd web
   Copy-Item .env.local.example .env.local
   npm run dev:local
   ```

API のスキーマを変えたら、`schema.graphql` を書き出してコミットします。Web の型はここから作ります。

```powershell
docker compose run --rm api bin/rails graphql:dump
```

## dev への反映

1. WorkOps 側（workops-infra・workops-db・workops-web）を dev に反映しておく。`/workops/dev/identity/api-resource-server-identifier` が要る。
2. 土台を手元から apply する。

   ```powershell
   aws sso login
   cd infra/terraform/bootstrap
   terraform init
   terraform apply
   ```

   GitHub の Variables に `AWS_PLAN_ROLE_ARN`・`AWS_APPLY_ROLE_ARN`・`TF_STATE_BUCKET`（出力の値）を入れる。
3. dev 環境を apply する。最初はイメージがないため `-var api_desired_count=0` で作り、`api` のワークフローでイメージを push してから既定の 1 に戻す。
4. Cloudflare Pages のプロジェクト `workops-purchase` を、ダッシュボードの「Connect to Git」で GitHub の `workops-kyiwanami/workops-purchase` とつないで作る。push のたびに Cloudflare がビルドして配信するため、GitHub に Cloudflare のトークンは置かない。

   | 設定 | 値 |
   | --- | --- |
   | Production branch | `dev` |
   | Root directory | `web` |
   | Build command | `npm ci && npm run build` |
   | Build output directory | `build/client` |
   | 環境変数（ビルド） | `NODE_VERSION` = `24` |

5. `scripts/setup-pages.ps1` で、下の環境変数とシークレットを入れる。

### Cloudflare Pages の環境変数

| 名前 | 値 |
| --- | --- |
| `API_BASE_URL` | Terraform の出力 `api_url` |
| `WORKOPS_WEB_URL` | Terraform の出力 `workops_web_url`（共通ヘッダーから WorkOps へのリンク） |
| `COGNITO_DOMAIN_BASE_URL` | Terraform の出力 `cognito_domain_base_url` |
| `COGNITO_CLIENT_ID` | Terraform の出力 `cognito_web_client_id` |
| `COGNITO_CLIENT_SECRET` | Terraform の出力 `cognito_web_client_secret`（シークレット） |
| `SESSION_SECRET` | Cookie の暗号化の鍵。十分に長い乱数（シークレット） |

すべて `wrangler pages secret put <名前> --project-name workops-purchase` で入れます。
