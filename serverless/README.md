# subtrack — serverless tier

The Next.js app handles synchronous requests. Time-based and fan-out work
belongs off the request path, on **AWS Lambda**. This folder is a real,
deployable Serverless Framework project (kept separate from the Next build; it's
excluded from the app's `tsconfig.json`).

```
EventBridge (cron, daily) ──► renewalReminder (Lambda)
                                     │ finds subscriptions due in ≤3 days
                                     ▼
                                 SQS queue  ──► reminderWorker (Lambda)
                                                    │ sends the reminder
                                                    ▼  (email/push — SES/SNS)

EventBridge (cron, nightly) ─► dailyBackup (Lambda) ──► S3 (encrypted export)

DynamoDB table `subtrack-ratelimit` — shared token buckets across all replicas
(the distributed version of lib/rate-limit.ts), TTL-expired automatically.
```

| Piece | Concept |
|-------|---------|
| `renewalReminder`, `reminderWorker`, `dailyBackup` | **Serverless, Lambda, deployments** |
| SQS queue between producer/consumer | **SQS** (decoupling, retries, DLQ) |
| S3 bucket for encrypted exports | **S3** (+ **Encryption** — blobs from `lib/crypto.ts`) |
| DynamoDB `subtrack-ratelimit` | **DynamoDB** (shared **rate limiting**) |
| EventBridge schedules | cron / **deployments** |
| Swap SQS→MSK for streaming | **Kafka / RabbitMQ** (see `lib/events.ts`) |

## Deploy

```sh
cd serverless
npm install
npx serverless deploy --stage prod
```

Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `APP_ENCRYPTION_KEY` in your
deploy environment (the same values the web app uses).
