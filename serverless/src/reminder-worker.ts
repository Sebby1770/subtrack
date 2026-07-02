// SQS consumer: one record per subscription due soon. Here we just log; wire in
// SES (email) or SNS (push) to actually notify. Throwing returns the message to
// the queue for retry, and after maxReceiveCount it lands in the DLQ.
import type { SQSEvent } from 'aws-lambda';

interface DueSubscription {
  id: string;
  user_id: string;
  name: string;
  price: number;
  next_charge_date: string;
}

export async function handler(event: SQSEvent) {
  for (const record of event.Records) {
    const sub = JSON.parse(record.body) as DueSubscription;
    // TODO: send via SES/SNS. For now, structured log for observability.
    console.log(
      JSON.stringify({
        msg: 'reminder.send',
        userId: sub.user_id,
        subscription: sub.name,
        amount: sub.price,
        chargesOn: sub.next_charge_date,
      }),
    );
  }
  return { processed: event.Records.length };
}
