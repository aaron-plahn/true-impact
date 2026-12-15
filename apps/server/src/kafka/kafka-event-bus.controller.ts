import { DiscoveryService, Reflector } from '@nestjs/core';
import { EventPattern } from '@nestjs/microservices';
import { FLAG_AGGREGATE_TYPE } from 'src/features/flags/constants';
import { type DomainEvent, EventConsumer } from '../libs/cqrs-es';
import {
  EVENT_CONSUMER_METADATA_KEY,
  EventConsumerMetadata,
  EventMatcher,
  EventPredicate,
} from '../libs/cqrs-es/on-event.decorator';
import { Controller, OnModuleInit } from '../libs/framework';

/**
 * TODO We might want a separate event bus per feature \ topic.
 */
@Controller()
export class EventDispatchController implements OnModuleInit {
  // TODO include `unsubscribe` callback?
  private readonly subscriptions: [EventPredicate, EventConsumer][] = [];

  /**
   * TODO Consider injecting a `resolver` as in the `CommandHandlerService`.
   * This would allow us to have scoped event handlers.
   */
  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly reflector: Reflector,
  ) {}

  // We need to find a way to register feature modules' event topics in a plugin style to avoid coupling this controller to all feature modules
  @EventPattern([FLAG_AGGREGATE_TYPE])
  async handle(event: DomainEvent): Promise<void> {
    for (const [doesMatch, handler] of this.subscriptions) {
      console.log({
        foundEventttttttttttttttttttTTTTT: JSON.stringify(event),
      });

      if (doesMatch(event)) {
        console.log({
          handlingEventTTTTTTTTTTTTTTTTTTTT: JSON.stringify(event),
          with: handler,
        });

        await handler.handle(event);
      }
      // unhandled event types queue for diagnostics?
      // else {
      //   console.log(`No handler found for: ${event.type}`);
      // }
    }
  }

  register(
    pattern: EventMatcher,
    eventConsumer: EventConsumer,
  ): EventDispatchController {
    this.subscriptions.push([
      typeof pattern === 'string' ? (event) => event.type === pattern : pattern,
      eventConsumer,
    ]);

    return this;
  }

  onModuleInit() {
    const providers = this.discoveryService.getProviders();

    for (const wrapper of providers) {
      const { instance } = wrapper as { instance: EventConsumer };

      if (!instance || typeof instance !== 'object') {
        continue;
      }

      const meta = this.reflector.get<EventConsumerMetadata>(
        EVENT_CONSUMER_METADATA_KEY,
        instance.constructor,
      );

      if (!meta) {
        continue;
      }

      const { matcher } = meta;

      // TODO what if we want request-scoped consumers?
      this.register(matcher, instance);
    }
  }
}
