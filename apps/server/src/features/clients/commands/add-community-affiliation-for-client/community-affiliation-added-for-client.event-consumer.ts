import { Injectable } from '@nestjs/common';
import { CommunityViewModel } from '../../../../features/communities/queries';
import {
  EventConsumer,
  OnEvent,
  type IQueryRepository,
} from '../../../../libs/cqrs-es';
import { TrueImpactError } from '../../../../libs/data-types';
import { InjectQueryRepository } from '../../../../postgresql/get-query-repository-injection-token';
import { ClientViewModel } from '../../queries';
import { CommunityAffiliationAddedForClient } from './community-affiliation-added-for-client.event';

@Injectable()
@OnEvent('COMMUNITY_AFFILIATION_ADDED_FOR_CLIENT')
export class CommunityAffiliationAddedForClientEventConsumer implements EventConsumer<CommunityAffiliationAddedForClient> {
  constructor(
    @InjectQueryRepository(ClientViewModel)
    private readonly clientQueryRepository: IQueryRepository<ClientViewModel>,
    @InjectQueryRepository(CommunityViewModel)
    private readonly communityQueryService: IQueryRepository<CommunityViewModel>,
  ) {}

  async handle(event: CommunityAffiliationAddedForClient): Promise<void> {
    const {
      payload: {
        aggregateCompositeIdentifier: { id: clientId },
        communityId,
      },
    } = event;

    /**
     * Here we eagerly join the community in to the client.
     * Note that we also have to update our local copy of the community
     * up to date using a denormalizer.
     *
     * Finally, note that this approach assumes that we share a database with the
     * community query service. If not, we would want to maintain a `client_community_cache` collection
     * and listen for the client events locally. In that case, we might only persist changes
     * that are relevant to client views.
     *
     * TODO Introduce a dedicated `ClientCommunityView`.
     */
    const community = await this.communityQueryService.fetchById({
      id: communityId,
    });

    if (!community) {
      // Trigger a retry until landing on the Dead Letter Queue
      throw new TrueImpactError(
        `Failed to handle ${event.type}. There is no existing view for community [${communityId}]`,
      );
    }

    await this.clientQueryRepository.upsert({
      id: clientId,
      community: community?.toClientDto(),
    });
  }
}
