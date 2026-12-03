import { DomainEvent } from './event-repository.interface';

export interface EventConsumer<T extends DomainEvent = DomainEvent> {
  handle(event: T): Promise<void>;
}
