// Scheduled Lambda: find subscriptions charging in the next 3 days and enqueue
// a reminder per subscription onto SQS. Decoupling the "find" from the "send"
// means a slow email provider can never back up the scan.
import { SQSClient, SendMessageBatchCommand } from '@aws-sdk/client-sqs';
import { createClient } from '@supabase/supabase-js';

const sqs = new SQSClient({});
const QUEUE_URL = process.env.REMINDER_QUEUE_URL!;

export async function handler() {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );

  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  const soonDate = soon.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, user_id, name, price, next_charge_date')
    .lte('next_charge_date', soonDate)
    .gte('next_charge_date', new Date().toISOString().split('T')[0]);

  if (error) throw error;
  const due = data ?? [];
  if (due.length === 0) return { enqueued: 0 };

  // SQS SendMessageBatch takes up to 10 entries per call.
  for (let i = 0; i < due.length; i += 10) {
    const batch = due.slice(i, i + 10);
    await sqs.send(
      new SendMessageBatchCommand({
        QueueUrl: QUEUE_URL,
        Entries: batch.map((s) => ({
          Id: s.id,
          MessageBody: JSON.stringify(s),
        })),
      }),
    );
  }

  return { enqueued: due.length };
}
