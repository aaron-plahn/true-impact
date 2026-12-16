import { plainToInstance } from 'class-transformer';
import { TrueImpactDataExample } from '../../../../../libs/data-types';
import {
  SurveyResponseCompositeIdentifier,
  SurveyResponseCompositeIdentifierValuedProp,
} from '../../models/survey-response-record.composite-identifier';

export class SurveySubmittedPayload {
  @SurveyResponseCompositeIdentifierValuedProp
  aggregateCompositeIdentifier: SurveyResponseCompositeIdentifier;
}

@TrueImpactDataExample<SurveySubmitted>({
  example: {
    type: 'SURVEY_SUBMITTED',
    payload: {
      aggregateCompositeIdentifier: {
        type: 'survey response record',
        id: '555',
      },
    },
    // TODO dummy date.now
    meta: { dateEffective: 12345 },
  },
})
export class SurveySubmitted {
  readonly type = 'SURVEY_SUBMITTED';

  readonly payload: SurveySubmittedPayload;

  readonly meta: {
    // Unix timestamp
    dateEffective: number;
  };

  constructor({
    meta,
    payload,
  }: {
    meta: { dateEffective: number };
    payload: SurveySubmittedPayload;
  }) {
    this.payload = plainToInstance(SurveySubmittedPayload, payload);

    this.meta = meta;
  }

  static fromPersistenceDto(dto: SurveySubmitted): SurveySubmitted {
    return new SurveySubmitted(dto);
  }
}
