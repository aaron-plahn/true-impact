import { Inject } from '@nestjs/common';
import { UniquelyIdentifiable } from '../libs/cqrs-es';
import { Ctor } from '../libs/data-types';

export const getQueryRepositoryInjectionToken = (
  ViewModelCtor: Ctor<UniquelyIdentifiable>,
) => {
  return `${ViewModelCtor.name}_QUERY_REPOSITORY_INJECTION_TOKEN`;
};

export function InjectQueryRepository(
  ViewModelCtor: Ctor<UniquelyIdentifiable>,
): ParameterDecorator {
  return Inject(getQueryRepositoryInjectionToken(ViewModelCtor));
}
