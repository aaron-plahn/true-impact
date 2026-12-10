import { DomainEvent } from './event-repository.interface';

export const EVENT_CONSUMER_METADATA_KEY = '__EVENT_CONSUMER_METADTA__';

export type EventPredicate = (event: DomainEvent) => boolean;

export type EventMatcher = string | EventPredicate;

export type EventConsumerMetadata = {
  matcher: EventMatcher;
};

export function OnEvent(
  matcher: EventConsumerMetadata['matcher'],
): ClassDecorator {
  return (target: object) => {
    Reflect.defineMetadata(EVENT_CONSUMER_METADATA_KEY, { matcher }, target);
  };
}
