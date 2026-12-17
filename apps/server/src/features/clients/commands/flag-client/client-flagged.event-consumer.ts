import { Injectable } from '@nestjs/common';
import {
  EventConsumer,
  OnEvent,
  type IQueryRepository,
} from '../../../../libs/cqrs-es';
import { InjectQueryRepository } from '../../../../postgresql/get-query-repository-injection-token';
import { ClientViewModel } from '../../queries';
import { ClientFlagged } from './client-flagged.event';

@Injectable()
@OnEvent('CLIENT_FLAGGED')
export class ClientFlaggedEventConsumer implements EventConsumer<ClientFlagged> {
  constructor(
    @InjectQueryRepository(ClientViewModel)
    private readonly clientQueryRepository: IQueryRepository<ClientViewModel>,
  ) {}

  async handle({
    payload: {
      aggregateCompositeIdentifier: { id },
      flagId,
    },
  }: ClientFlagged): Promise<void> {
    await this.clientQueryRepository.append(
      { id },
      {
        path: ['flagIds'],
        valuesToAppend: [flagId],
      },
    );
  }
}
