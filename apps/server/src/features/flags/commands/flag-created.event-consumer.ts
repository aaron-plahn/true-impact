// TODO framework
import {
  EventConsumer,
  OnEvent,
  type IQueryRepository,
} from '../../../libs/cqrs-es';
import { Inject, Injectable } from '../../../libs/framework';
import { getQueryRepositoryInjectionToken } from '../../../postgresql/get-query-repository-injection-token';
import { FlagViewModel } from '../queries';
import { FlagCreated } from './flag-created.event';

@Injectable()
@OnEvent('FLAG_CREATED')
export class FlagCreatedEventConsumer implements EventConsumer<FlagCreated> {
  constructor(
    // @InjectQueryRepository(FlagViewModel)
    @Inject(getQueryRepositoryInjectionToken(FlagViewModel))
    private readonly flagQueryRepository: IQueryRepository<FlagViewModel>,
  ) {}

  async handle(event: FlagCreated): Promise<void> {
    const flag = FlagViewModel.fromFlagCreated(event);

    await this.flagQueryRepository.create(flag);
  }
}
