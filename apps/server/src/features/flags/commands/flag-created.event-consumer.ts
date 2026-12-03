// TODO framework
import { EventPattern, Transport } from '@nestjs/microservices';
import { EventConsumer } from '../../../libs/cqrs-es';
import { Controller } from '../../../libs/framework';
import { FlagCreated } from './flag-created.event';

@Controller()
export class FlagCreatedEventConsumer implements EventConsumer<FlagCreated> {
  @EventPattern('FLAG_CREATED', Transport.KAFKA)
  async handle(event: FlagCreated): Promise<void> {
    /**
     * This is a placeholder to help us prop up our messaging queue.
     * Once we implement a QueryRepository, we should inject it here
     * and create a view of the new flag.
     */
    console.log({ event });

    await Promise.resolve();
  }
}
