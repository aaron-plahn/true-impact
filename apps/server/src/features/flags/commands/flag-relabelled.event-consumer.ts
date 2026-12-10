import { Inject, Injectable } from '@nestjs/common';
import { getQueryRepositoryInjectionToken } from 'src/postgresql/get-query-repository-injection-token';
import {
  EventConsumer,
  OnEvent,
  type IQueryRepository,
} from '../../../libs/cqrs-es';
import { FlagViewModel } from '../queries';
import { FlagRelabelled } from './flag-relabelled.event';

@Injectable()
@OnEvent('FLAG_RELABELLED')
export class FlagRelabelledEventConsumer implements EventConsumer<FlagRelabelled> {
  constructor(
    @Inject(getQueryRepositoryInjectionToken(FlagViewModel))
    private readonly flagQueryRepository: IQueryRepository<FlagViewModel>,
  ) {}

  async handle({
    payload: {
      newLabel,
      aggregateCompositeIdentifier: { id },
    },
  }: FlagRelabelled): Promise<void> {
    console.log(
      'HANDLING FLAG RELABELLED CLEANUPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP',
    );

    // TODO ensure revision is incremented
    await this.flagQueryRepository.replace(
      { id },
      { path: ['label'], newValue: newLabel },
    );
  }
}
