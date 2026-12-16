import { type IQueryRepository } from 'src/libs/cqrs-es';
import { InjectQueryRepository } from 'src/postgresql/get-query-repository-injection-token';
import {
  FlagQueryService,
  FlagViewModel,
} from '../../../features/flags/queries';
import { TrueImpactError } from '../../../libs/data-types';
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
    // private readonly surveyResponseQueryService: SurveyResponseQueryService,
  ) {}

  // TODO We may want to inject the user context for permissions.
  async fetchById(
    id: string,
  ): Promise<ClientViewModelClientDto | null | TrueImpactError> {
    const searchResult = await this.repository.fetchById({ id });

    if (!searchResult) {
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

    return searchResult.toClientDto({ flagsById });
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
