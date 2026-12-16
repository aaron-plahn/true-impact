import { Injectable } from '@nestjs/common';
import { InjectQueryRepository } from 'src/postgresql/get-query-repository-injection-token';
import {
  EventConsumer,
  type IQueryRepository,
  OnEvent,
  WithEventMetadata,
} from '../../../../libs/cqrs-es';
import { ClientViewModel } from '../../queries';
import { ClientCreated } from './client-created.event';

@Injectable()
@OnEvent('CLIENT_CREATED')
export class ClientCreatedEventConsumer implements EventConsumer<ClientCreated> {
  constructor(
    @InjectQueryRepository(ClientViewModel)
    private readonly clientQueryRepository: IQueryRepository<ClientViewModel>,
  ) {}

  async handle(event: WithEventMetadata<ClientCreated>): Promise<void> {
    const client = ClientViewModel.fromClientCreated(event);

    await this.clientQueryRepository.create(client);
  }
}
