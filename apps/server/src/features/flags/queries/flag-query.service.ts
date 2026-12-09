import { getQueryRepositoryInjectionToken } from 'src/postgresql/postgres.module';
import { TrueImpactError } from '../../../libs/data-types';
import { Inject } from '../../../libs/framework';
import { Flag } from '../models';
import type { IFlagQueryRepository } from './flag-query-repository.interface';
import { FlagViewModel, FlagViewModelClientDto } from './flag.view-model';

export class FlagQueryService {
  constructor(
    @Inject(getQueryRepositoryInjectionToken(FlagViewModel))
    private readonly flagQueryRepository: IFlagQueryRepository,
  ) {}

  async fetchById(
    id: string,
  ): Promise<FlagViewModelClientDto | TrueImpactError> {
    const searchResult = await this.flagQueryRepository.fetchById(id);

    if (!searchResult) {
      // TODO ensure this maps to a 404 in the response interceptor
      return new TrueImpactError(
        `Failed to fetch flag [${id}], as there is no flag with this ID.`,
      );
    }

    // TODO Inject the user
    return searchResult.toClientDto();
  }

  // TODO inject filters and the user
  async fetchMany(): Promise<FlagViewModelClientDto[] | TrueImpactError> {
    const domainModels = await this.flagQueryRepository.fetchMany();

    return domainModels.map((vm) => vm.toClientDto());
  }

  private buildViewModel(domainModel: Flag): FlagViewModelClientDto {
    return FlagViewModel.fromDomainModel(domainModel).toClientDto();
  }
}
