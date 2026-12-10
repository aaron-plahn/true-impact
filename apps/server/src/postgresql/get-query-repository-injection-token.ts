import { UniquelyIdentifiable } from '../libs/cqrs-es';
import { Ctor } from '../libs/data-types';

export const getQueryRepositoryInjectionToken = (
  ViewModelCtor: Ctor<UniquelyIdentifiable>,
) => {
  return `${ViewModelCtor.name}_QUERY_REPOSITORY_INJECTION_TOKEN`;
};
