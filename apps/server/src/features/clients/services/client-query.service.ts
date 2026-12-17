import {
  FlagQueryService,
  FlagViewModel,
} from '../../../features/flags/queries';
import { SurveyResponseQueryService } from '../../../features/survey/survey-completion/queries';
import { SurveyResponseRecordViewModelClientDto } from '../../../features/survey/survey-completion/queries/survey-response-record.view-model';
import { type IQueryRepository } from '../../../libs/cqrs-es';
import { TrueImpactError } from '../../../libs/data-types';
import { InjectQueryRepository } from '../../../postgresql/get-query-repository-injection-token';
import { CLIENT_AGGREGATE_TYPE } from '../client.composite-identifier';
import {
  ClientIndexListRowViewDto,
  ClientViewModel,
  ClientViewModelClientDto,
} from '../queries';

export class ClientQueryService {
  // For now, we project off the domain (command) models. In the future, we may have a query DB separate from our operational DB.
  constructor(
    @InjectQueryRepository(ClientViewModel)
    private readonly repository: IQueryRepository<ClientViewModel>,
    private readonly flagQueryService: FlagQueryService,
    // TODO denormalize survey responses
    private readonly surveyResponseQueryService: SurveyResponseQueryService,
  ) {}

  async createForTest(dtos: ClientViewModel[]) {
    // TODO[test-performance] expose a create-many to the db
    for (const dto of dtos) {
      await this.repository.create(dto);
    }
  }

  // TODO We may want to inject the user context for permissions.
  async fetchById(
    id: string,
  ): Promise<ClientViewModelClientDto | null | TrueImpactError> {
    const searchResult = await this.repository.fetchById({ id });

    if (!searchResult) {
      console.log({
        id,
        message: 'WAH MARIOOOOOOOOOOOOOOOOOOOOO',
      });

      return null;
    }

    const flagsById = new Map<string, FlagViewModel>();

    const flags = await this.flagQueryService.fetchMany();

    if (flags instanceof TrueImpactError) {
      return flags;
    }

    flags.forEach((f) => {
      flagsById.set(f.id, f);
    });

    const reportsForClient =
      await this.surveyResponseQueryService.forParticipant({
        type: CLIENT_AGGREGATE_TYPE,
        id,
      });

    if (reportsForClient instanceof Error) {
      return new TrueImpactError(
        `Failed to fetch client [${id}]. Failed to fetch survey responses for this client.`,
        [reportsForClient],
      );
    }

    const surveyResponsesByClientId = new Map<
      string,
      SurveyResponseRecordViewModelClientDto[]
    >().set(
      id,
      reportsForClient.map((r) => r.toClientDto()),
    );

    return searchResult.toClientDto({ flagsById, surveyResponsesByClientId });
  }

  // TODO inject `user` and user filter \ pagination options
  async fetchMany(): Promise<ClientIndexListRowViewDto[] | TrueImpactError> {
    const domainModels = await this.repository.fetchMany();

    const flagsById = new Map<string, FlagViewModel>();

    const flags = await this.flagQueryService.fetchMany();

    if (flags instanceof TrueImpactError) {
      return flags;
    }

    flags.forEach((f) => {
      flagsById.set(f.id, f);
    });

    const viewModels = domainModels.map((vm) => vm.toIndexTableRow());

    return viewModels;
  }
}
