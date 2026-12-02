// TODO framework
import { EventPattern, Transport } from '@nestjs/microservices';
import { EventConsumer } from '../../../libs/cqrs-es';
import { Controller } from '../../../libs/framework';
import { FlagCreated } from './flag-created.event';

@Controller()
export class FlagCreatedEventConsumer implements EventConsumer<FlagCreated> {
  @EventPattern('FLAG_CREATED', Transport.KAFKA)
  async handle(event: FlagCreated): Promise<void> {
    console.log({ event });

    await Promise.resolve();
  }
}
