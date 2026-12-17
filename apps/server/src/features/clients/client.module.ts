import { forwardRef } from '@nestjs/common';
import {
  CommandHandlerService,
  DomainEvent,
  EVENT_REPOSITORY_INJECTION_TOKEN,
  EventSourcedCommandRepository,
  IEventRepository,
  WithEventMetadata,
} from '../../libs/cqrs-es';
import { Module, ModuleRef } from '../../libs/framework';
import { EventFactory } from '../../postgresql/event-factory';
import { CommunityModule } from '../communities/community.module';
import { SurveyModule } from '../survey/survey.module';
import { UserModule } from '../users/user.module';
import { ClientController } from './client.controller';
import {
  AddCommunityAffiliationForClient,
  AddCommunityAffiliationForClientCommandHandler,
  ClientCreated,
  ClientFlagged,
  CommunityAffiliationAddedForClient,
  CreateClient,
  CreateClientCommandHandler,
  FlagClient,
  FlagClientCommandHandler,
} from './commands';

import { PostgresModule } from 'src/postgresql/postgres.module';
import { FlagModule } from '../flags/flag.module';
import { Client } from './client.aggregate-root';
import { CLIENT_AGGREGATE_TYPE } from './client.composite-identifier';
import { CommunityAffiliationAddedForClientEventConsumer } from './commands/add-community-affiliation-for-client/community-affiliation-added-for-client.event-consumer';
import { ClientCreatedEventConsumer } from './commands/create-client/client-created.event-consumer';
import { ClientFlaggedEventConsumer } from './commands/flag-client/client-flagged.event-consumer';
import { CLIENT_COMMAND_REPOSITORY_INJECTION_TOKEN } from './constants';
import { ClientViewModel } from './queries';
import { ClientValidationService } from './services';
import { ClientQueryService } from './services/client-query.service';

@Module({
  imports: [
    forwardRef(() => FlagModule),
    CommunityModule,
    UserModule,
    forwardRef(() => SurveyModule),
    PostgresModule.forFeatureQueries([ClientViewModel]),
  ],
  providers: [
    ClientQueryService,
    // Command Handlers
    CreateClientCommandHandler,
    FlagClientCommandHandler,
    AddCommunityAffiliationForClientCommandHandler,
    // Event Consumers
    ClientCreatedEventConsumer,
    ClientFlaggedEventConsumer,
    CommunityAffiliationAddedForClientEventConsumer,
    {
      provide: CLIENT_COMMAND_REPOSITORY_INJECTION_TOKEN,
      useFactory: (
        eventRepository: IEventRepository,
        eventFactory: EventFactory,
      ) => {
        eventFactory.register('CLIENT_CREATED', (doc) => {
          return ClientCreated.fromPersistenceDto(
            doc as unknown as WithEventMetadata<ClientCreated>,
          );
        });

        eventFactory.register(
          'COMMUNITY_AFFILIATION_ADDED_FOR_CLIENT',
          (doc) => {
            return CommunityAffiliationAddedForClient.fromPersistenceDto(
              doc as unknown as CommunityAffiliationAddedForClient,
            );
          },
        );

        eventFactory.register('CLIENT_FLAGGED', (doc) => {
          return ClientFlagged.fromPersistenceDto(
            doc as unknown as ClientFlagged,
          );
        });

        return new EventSourcedCommandRepository(
          eventRepository,
          CLIENT_AGGREGATE_TYPE,
          (eventHistory: Iterable<DomainEvent>) =>
            Client.fromEventHistory(eventHistory),
        );
      },
      inject: [EVENT_REPOSITORY_INJECTION_TOKEN, EventFactory],
    },
    {
      provide: CommandHandlerService,
      useFactory: (moduleRef: ModuleRef) => {
        const commandHandlerService = new CommandHandlerService({
          resolve(injectionToken) {
            return moduleRef.get(injectionToken);
          },
        });

        commandHandlerService
          .register({
            CommandPayloadCtor: CreateClient,
            CommandHandlerCtor: CreateClientCommandHandler,
          })
          .register({
            CommandHandlerCtor: FlagClientCommandHandler,
            CommandPayloadCtor: FlagClient,
          })
          .register({
            CommandHandlerCtor: AddCommunityAffiliationForClientCommandHandler,
            CommandPayloadCtor: AddCommunityAffiliationForClient,
          });

        return commandHandlerService;
      },
      inject: [ModuleRef],
    },
    ClientValidationService,
  ],
  exports: [ClientValidationService],
  controllers: [ClientController],
})
export class ClientModule {}
