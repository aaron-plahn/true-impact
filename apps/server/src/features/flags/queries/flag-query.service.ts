import { type IQueryRepository } from '../../../libs/cqrs-es';
import { TrueImpactError } from '../../../libs/data-types';
import { InjectQueryRepository } from '../../../postgresql/get-query-repository-injection-token';
import { FlagViewModel } from './flag.view-model';

export class FlagQueryService {
  constructor(
    @InjectQueryRepository(FlagViewModel)
    private readonly flagQueryRepository: IQueryRepository<FlagViewModel>,
  ) {}

  async fetchById(id: string): Promise<FlagViewModel | TrueImpactError> {
    const searchResult = await this.flagQueryRepository.fetchById({ id });

    if (!searchResult) {
      // TODO ensure this maps to a 404 in the response interceptor
      // The place to do this will be in a dedicated `FlagQueries` test which we will write when we add complex filters.
      return new TrueImpactError(
        `Failed to fetch flag [${id}], as there is no flag with this ID.`,
      );
    }

    // TODO Inject the user
    return searchResult;
  }

  // TODO inject filters and the user
  async fetchMany(): Promise<FlagViewModel[] | TrueImpactError> {
    const domainModels = await this.flagQueryRepository.fetchMany();

    return domainModels.map((vm) => vm);
  }
}
