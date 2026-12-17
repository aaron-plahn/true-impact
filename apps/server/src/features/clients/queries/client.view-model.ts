import { FullName, FullNameDto } from '../../../common/full-name';
import { CommunityViewModelClientDto } from '../../../features/communities/queries';
import {
  FlagViewModel,
  FlagViewModelClientDto,
} from '../../../features/flags/queries';
import { SurveyResponseRecordViewModelClientDto } from '../../../features/survey/survey-completion/queries/survey-response-record.view-model';
import { WithEventMetadata } from '../../../libs/cqrs-es';
import type { YesNoOrUnknown } from '../../../libs/data-types';
import {
  deepConvertMapToObject,
  EnumeratedType,
  NestedDataType,
  NonEmptyString,
  NonNegativeInteger,
  TrueImpactDataExample,
} from '../../../libs/data-types';
import { LookupTable } from '../../../libs/data-types/schema-management/decorators/lookup-table.decorator';
import {
  buildCommandForm,
  TISduiCommand,
} from '../../../libs/server-driven-ui/commands';
import { CLIENT_AGGREGATE_TYPE } from '../client.composite-identifier';
import { AddCommunityAffiliationForClient, ClientCreated } from '../commands';

export class ClientIndexListRowViewDto {
  // do we want to mark this field as "hidden"?
  @NonEmptyString({
    label: 'ID',
    description: 'unique identifier for the client represented by this row',
  })
  id: string;

  // this should be an object with a route, label, and tooltip
  @NonEmptyString({
    label: 'link',
    description: 'relative link to the detail view for this client',
  })
  link: string;

  /**
   * We need to make dates sortable \ searchable. We also need to be able to filter
   * by date ranges. For now, we won't make date searchable to avoid awkward text
   * search of dates, which are just text as far as the client (UI) is concerned right now.
   */
  @NonEmptyString({
    label: 'DOB',
    description: `the client's date of birth (helpful if two clients have the same name)`,
  })
  dateOfBirth: string;

  @NonNegativeInteger({
    label: 'created at',
    description:
      'UNIX timestamp representing the time at which this client was added to the system',
  })
  createdAt: number;

  @EnumeratedType(
    {
      Yes: 'yes',
      No: 'no',
      Unknown: 'unknown',
    },
    {
      label: 'is Indigenous?',
      description: 'Is this client Indigenous (if known)?',
    },
  )
  isIndigenous: YesNoOrUnknown;

  // should this be a link?
  @NonEmptyString({
    label: 'community',
    description:
      'the Indigenous community to which this client is registered (if known and applicable)',
    isOptional: true,
  })
  community?: string;

  @NonEmptyString({
    label: 'First Name',
    description: `the client's first name`,
  })
  firstName: string;

  @NonEmptyString({
    label: 'Middle Initials',
    description: `the client's middle initials (if applicable), useful for distinguishing clients with the same first and last name`,
  })
  middleInitials?: string;

  @NonEmptyString({
    label: 'Last Name',
    description: `the client's last name`,
  })
  lastName: string;
}

@TrueImpactDataExample<ClientViewModelClientDto>({
  example: {
    id: '1',
    dateOfBirth: '10-11-2012',
    createdAt: 1793737061316,
    revision: '7',
    fullName: {
      firstName: 'John',
      middleNames: ['Bob'],
      lastName: 'Deer',
    },
    community: {
      id: '123',
      revision: '1',
      name: {
        items: {
          en: {
            original: {
              text: 'The Band',
            },
          },
        },
      },
      bandNumber: '3234',
    },
    isIndigenous: 'No',
    flagsById: {
      f123: {
        id: 'f123',
        revision: '7',
        label: 'friendly',
        description: 'is nice to others',
      },
    },
    surveyResponses: [],
  },
})
export class ClientViewModelClientDto {
  @NonEmptyString({
    label: 'ID',
    description: 'unique identifier for this client',
  })
  id: string;

  @NonEmptyString({
    label: 'date of birth',
    description: `the client's date of birth`,
  })
  dateOfBirth: string;

  @NonEmptyString({
    label: 'revision',
    description: 'tracks historical edits to this client',
  })
  revision: string;

  @NonNegativeInteger({
    label: 'created at',
    description:
      'UNIX timestamp for the date this client was first added to the database',
  })
  createdAt: number;

  @NestedDataType(() => FullNameDto, {
    label: 'full name',
    description: `the client's full name`,
  })
  /**
   * Note that this is an object so we can leverage consistent presentation for full names across all entitites
   * in detail views. We split the fields into individual columns in the index table.
   */
  fullName: FullNameDto;

  @EnumeratedType(
    {
      Yes: 'Yes',
      No: 'No',
      Unknown: 'Unknown',
    },
    {
      label: 'is Indigenous',
      description: 'Is this client Idigenous (if known)?',
    },
  )
  isIndigenous: YesNoOrUnknown;

  @NestedDataType(() => CommunityViewModelClientDto, {
    label: 'community',
    description: 'the community to which the client is registered',
  })
  // or an `Action` if not defined
  community?: CommunityViewModelClientDto | TISduiCommand;

  // flag client action
  @LookupTable(() => FlagViewModelClientDto, {
    label: 'flags by ID',
    description:
      'a lookup table holding all flags that have been applied to this client',
  })
  flagsById: Record<string, FlagViewModelClientDto>;

  @NestedDataType(() => SurveyResponseRecordViewModelClientDto, {
    label: 'surveys completed',
    description: 'a list of all survey responses submitted by this client',
    isArray: true,
    isOptional: true, // i.e., can be empty
  })
  // should this be a map?
  /**
   * TODO Group by survey and sort by attempt #
   */
  surveyResponses: SurveyResponseRecordViewModelClientDto[];
}

export type ClientViewModelCreationDto = {
  id: string;

  revision: string;

  createdAt: number;

  // modifiedAt

  fullName: FullName;

  isIndigenous: YesNoOrUnknown;

  community?: CommunityViewModelClientDto;

  flagIds: Set<string>;

  // these are sorted by completion date (most recent first)
  surveyResponses: SurveyResponseRecordViewModelClientDto[];

  dateOfBirth: string;
};

@TrueImpactDataExample<ClientViewModelCreationDto>({
  example: {
    id: '123',
    revision: '1',
    createdAt: 123456,
    fullName: FullName.fromDto({
      firstName: 'Brian',
      middleNames: [],
      lastName: 'McRyan',
    }),
    isIndigenous: 'Yes',
    flagIds: new Set(),
    surveyResponses: [],
    dateOfBirth: '',
  },
})
export class ClientViewModel {
  id: string;

  revision: string;

  createdAt: number;

  // modifiedAt

  fullName: FullName;

  isIndigenous: YesNoOrUnknown;

  community?: CommunityViewModelClientDto;

  flagIds = new Set<string>();

  // these are sorted by completion date (most recent first)
  surveyResponses: SurveyResponseRecordViewModelClientDto[];

  dateOfBirth: string;

  constructor({
    id,
    dateOfBirth,
    revision,
    createdAt,
    fullName,
    isIndigenous,
    community,
    flagIds,
    surveyResponses,
  }: {
    id: string;
    createdAt: number;
    dateOfBirth: string;
    revision: string;
    fullName: FullName;
    isIndigenous: YesNoOrUnknown;
    community?: CommunityViewModelClientDto;
    flagIds: Set<string> | string[];
    surveyResponses: SurveyResponseRecordViewModelClientDto[];
  }) {
    this.id = id;

    this.createdAt = createdAt;

    this.revision = revision;

    this.fullName = FullName.fromDto(fullName);

    this.isIndigenous = isIndigenous;

    this.community = community;

    if (flagIds instanceof Set) {
      this.flagIds = flagIds;
    }

    if (Array.isArray(flagIds)) {
      this.flagIds = new Set(flagIds);
    }

    this.surveyResponses = surveyResponses;

    this.dateOfBirth = dateOfBirth;
  }

  toClientDto(context: {
    /**
     * We provide these via a join because flags are "wide fan out" within our system. Many
     * clients will use the same flag so we choose read load over write load \ locking issues
     * with an eager denormalization approach.
     */
    flagsById: Map<string, FlagViewModel>;
    surveyResponsesByClientId: Map<
      string,
      SurveyResponseRecordViewModelClientDto[]
    >;
  }): ClientViewModelClientDto {
    const flagsById = new Map<string, FlagViewModelClientDto>();

    this.flagIds.forEach((flagId) => {
      // Note that additional context can be inject here necessarily
      const flagDto = context.flagsById.get(flagId)?.toClientDto();

      if (flagDto) {
        flagsById.set(flagId, flagDto);
      }
    });

    const isAddCommunityAvailable =
      !this.community && this.isIndigenous !== 'No';

    const surveyResponses =
      context.surveyResponsesByClientId.get(this.id) || [];

    const result: ClientViewModelClientDto = {
      id: this.id,
      createdAt: this.createdAt,
      dateOfBirth: this.dateOfBirth,
      revision: this.revision,
      fullName: this.fullName.toDto(),
      isIndigenous: this.isIndigenous,
      community: isAddCommunityAvailable
        ? buildCommandForm(
            AddCommunityAffiliationForClient,
            'clients/commands',
            // context
            {
              aggregateCompositeIdentifier: {
                type: CLIENT_AGGREGATE_TYPE,
                id: this.id,
              },
            },
            // TODO this should come from an annotation `@Command({label,description})`
            {
              label: `Add Community`,
              description:
                'add the community to which this client is officially registered',
            },
          )
        : // possibly `null`
          this.community,

      // {
      //   type: 'COMMAND',
      //   commandType: 'ADD_COMMUNITY_AFFILIATION_FOR_CLIENT',
      //   method: 'POST',
      //   path: '/clients/commands',
      //   label: 'Add Community',
      //   tooltip: 'Add community to which this client is officially registered',
      //   context: {
      //     // this.getCompositeIdentifier()
      //     aggregateCompositeIdentifier: {
      //       type: CLIENT_AGGREGATE_TYPE,
      //       id: this.id,
      //     },
      //   },
      //   fields: [
      //     {
      //       type: 'DYNAMIC_SELECTOR',
      //       name: 'communityId',
      //       label: 'Community',
      //       path: '/communities/select',
      //     },
      //   ],
      // },
      flagsById: deepConvertMapToObject(flagsById),
      surveyResponses,
    };

    return result;
  }

  toIndexTableRow(): ClientIndexListRowViewDto {
    return {
      id: this.id,
      dateOfBirth: this.dateOfBirth,
      // note that this must be relative
      link: `/clients/${this.id}`,
      createdAt: this.createdAt,
      isIndigenous: this.isIndigenous,
      community: this.community?.name?.items?.['en']?.['original']?.text,
      firstName: this.fullName.firstName,
      /**
       * While not that important a use case, this is interesting from a technical point of view in that
       * we may want to allow search of the underlying data independent of the rendered text. So we probably
       * want to search full middle names, but only show initials. We don't want to match a generated ".". We
       * might want to match a minimum number of middle names, such as "length(middleNames)> 0" or "length(middleNames) === 1".
       */
      middleInitials:
        this.fullName.middleNames.length > 0
          ? this.fullName.middleNames.join('.')
          : // '-' ?
            '',
      lastName: this.fullName.lastName,
    };
  }

  static fromClientCreated(creationEvent: WithEventMetadata<ClientCreated>) {
    const {
      payload: {
        aggregateCompositeIdentifier: { id },
        fullName,
        isIndigenous,
        // TODO we might want to emit 2 events from the creation command in case the community is added for the client
        // communityId,
        dateOfBirth,
      },
      revision,
      meta: { dateEffective },
    } = creationEvent;

    return new ClientViewModel({
      id,
      createdAt: dateEffective,
      revision: revision.toString(),
      fullName: FullName.fromDto(fullName),
      isIndigenous: isIndigenous || 'Unknown',
      // New IDs will be added here on events.
      flagIds: new Set(),
      dateOfBirth,
      surveyResponses: [],
    });
  }

  static fromPersistenceDto(dto: ClientViewModelCreationDto) {
    return new ClientViewModel(dto);
  }
}
