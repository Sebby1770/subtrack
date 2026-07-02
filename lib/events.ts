// A minimal domain-event bus with a pluggable publisher.
//
// The default console publisher keeps dev and tests dependency-free. In
// production you select a Kafka / RabbitMQ / SQS publisher (same interface) via
// the EVENT_BUS env var so downstream consumers — renewal reminders, analytics
// roll-ups, webhooks — can react to `subscription.created` etc. asynchronously.
// See ARCHITECTURE.md and serverless/.
import { logger } from './logger';

export interface DomainEvent {
  type: string;
  payload: Record<string, unknown>;
  at: string;
}

export interface EventPublisher {
  publish(event: DomainEvent): Promise<void>;
}

class ConsolePublisher implements EventPublisher {
  async publish(event: DomainEvent): Promise<void> {
    logger.info('event.published', { type: event.type, ...event.payload });
  }
}

let publisher: EventPublisher = new ConsolePublisher();

/** Swap in a Kafka/RabbitMQ/SQS publisher at boot. */
export function setPublisher(next: EventPublisher): void {
  publisher = next;
}

export async function publishEvent(
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    await publisher.publish({ type, payload, at: new Date().toISOString() });
  } catch (err) {
    // Never let event publishing break the request path.
    logger.error('event.publish_failed', {
      type,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
