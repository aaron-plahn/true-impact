import { Inject, OnModuleInit, Sse, UseGuards } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { buildTableNameFromViewModelCtor } from 'src/postgresql/postgres-query-repository';
import { AdminRbacAuthGuard } from '../../auth/guards';
import type { ICommandFsa } from '../../libs/cqrs-es';
import { CommandHandlerService, CommandResult } from '../../libs/cqrs-es';
import {
  buildTestInstance,
  convertToOpenApiSchema,
  getDataSchemaFromClassCtor,
  TrueImpactBadUserInputError,
  TrueImpactError,
  TrueImpactRuntimeException,
} from '../../libs/data-types';
import {
  BadUserInputFilter,
  Body,
  Controller,
  DetailQueryEndpoint,
  IdParam,
  IndexQueryEndpoint,
  NotificationService,
  Post,
  QueryResponseInterceptor,
  ResourceNotFoundFilter,
  TestSetupEndpoint,
  UseFilters,
  UseInterceptors,
} from '../../libs/framework';
import {
  FLAG_AGGREGATE_TYPE,
  FLAG_COMMAND_REPOSITORY_DEPENDENCY_TOKEN,
} from './constants';
import {
  FlagQueryService,
  FlagViewModel,
  FlagViewModelClientDto,
} from './queries';
import type { IFlagCommandRepository } from './repositories';

const schema = convertToOpenApiSchema(
  getDataSchemaFromClassCtor(FlagViewModelClientDto),
);

const example = buildTestInstance(FlagViewModelClientDto);

@UseFilters(ResourceNotFoundFilter, BadUserInputFilter)
@UseInterceptors(QueryResponseInterceptor)
@Controller('flags')
export class FlagController implements OnModuleInit {
  constructor(
    private readonly flagQueryService: FlagQueryService,
    private readonly commandHandlerService: CommandHandlerService,
    @Inject(FLAG_COMMAND_REPOSITORY_DEPENDENCY_TOKEN)
    private readonly flagCommandRepository: IFlagCommandRepository,
    private readonly updateNotificationService: NotificationService,
  ) {}

  // TODO @CommandExecutionEndpoint
  @UseGuards(AdminRbacAuthGuard)
  @Post('commands')
  async executeCommand(@Body() fsa: ICommandFsa): Promise<CommandResult> {
    const result = await this.commandHandlerService.execute(fsa);

    if (!(result instanceof Error)) {
      return result;
    }

    if (!(result instanceof TrueImpactBadUserInputError)) {
      return new TrueImpactBadUserInputError([result]);
    }

    return result;
  }

  @UseGuards(AdminRbacAuthGuard)
  @DetailQueryEndpoint()
  @ApiOkResponse({
    schema,
    example,
  })
  async fetchById(
    @IdParam()
    id: string,
  ): Promise<FlagViewModelClientDto | TrueImpactError | null> {
    const result = await this.flagQueryService.fetchById(id);

    if (!result || result instanceof Error) {
      return result;
    }

    return result.toClientDto();
  }

  @UseGuards(AdminRbacAuthGuard)
  @Sse('updates/:id')
  @ApiOkResponse({
    description:
      'Server-Sent Events containing PATH JSON updates to the given view',
    content: {
      'text/event-stream': {
        // TODO include this
        schema: {},
      },
    },
  })
  streamUpdates(@IdParam() id: string): Observable<MessageEvent> {
    const channelKey = `${buildTableNameFromViewModelCtor(FlagViewModel)}/${id}`;

    return this.updateNotificationService.subscribe(channelKey);
  }

  // TODO do we want to use an interceptor to convert view models to client-facing DTOs insead of doing it explicitly lower down?
  @UseGuards(AdminRbacAuthGuard)
  @IndexQueryEndpoint()
  @ApiOkResponse({
    isArray: true,
    schema,
    example: [example],
  })
  async fetchMany(): Promise<FlagViewModelClientDto[] | TrueImpactError> {
    const result = await this.flagQueryService.fetchMany();

    if (result instanceof Error) {
      return result;
    }

    return result.map((v) => v.toClientDto());
  }

  @TestSetupEndpoint()
  async testSetup(): Promise<'OK'> {
    if (process.env.NODE_ENV !== 'test' && process.env.NODE_ENV !== 'e2e') {
      throw new TrueImpactRuntimeException([
        new TrueImpactError(
          `You cannot access test setup helpers in the environment [${process.env.NODE_ENV}]`,
        ),
      ]);
    }

    /**
     * TODO If we break out a separate command controller, move clearing the flag events there.
     */
    // @ts-expect-error This will only works because the private, concrete implementation has a `clear` method
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    await this.flagCommandRepository.clear(FLAG_AGGREGATE_TYPE);

    await /**
     * We don't expose this via the interface because the current call site is the only use case.
     */
    // @ts-expect-error This is a bit magic.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    this.flagQueryService.flagQueryRepository.clear();

    return 'OK';
  }

  onModuleInit() {
    this.commandHandlerService.buildApiDocs(FlagController);
  }
}
