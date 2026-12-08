// TODO framework
import { EventPattern, Transport } from '@nestjs/microservices';
import { getQueryRepositoryInjectionToken } from 'src/postgresql/postgres.module';
import { EventConsumer, type IQueryRepository } from '../../../libs/cqrs-es';
import { Controller, Inject } from '../../../libs/framework';
import { FlagViewModel } from '../queries';
import { FlagCreated } from './flag-created.event';

@Controller()
export class FlagCreatedEventConsumer implements EventConsumer<FlagCreated> {
  constructor(
    // @InjectQueryRepository(FlagViewModel)
    @Inject(getQueryRepositoryInjectionToken(FlagViewModel))
    private readonly flagQueryRepository: IQueryRepository<FlagViewModel>,
  ) {}

  @EventPattern('FLAG_CREATED', Transport.KAFKA)
  async handle(event: FlagCreated): Promise<void> {
    const flag = FlagViewModel.fromFlagCreated(event);

    await this.flagQueryRepository.create(flag);
  }
}
