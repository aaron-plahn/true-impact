import { filter, map, Observable, Subject } from 'rxjs';
import { Injectable } from '../controllers/injectable.decorator';

export type ReplaceOperation = {
  op: 'add' | 'replace' | 'test';
  path: string;
  value: unknown;
};

export type JsonPatchOperation =
  | ReplaceOperation
  | { op: 'add' | 'test'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'move' | 'copy'; from: string; path: string };

type AggregateUpdatePayload = {
  updates: JsonPatchOperation[];
};

type AggregateUpdateMessage = {
  // viewTableName/aggregateId
  channelKey: string;
  payload: AggregateUpdatePayload;
};

@Injectable()
export class NotificationService {
  private event$ = new Subject<AggregateUpdateMessage>();

  publish(channelKey: string, payload: AggregateUpdatePayload) {
    this.event$.next({
      channelKey,
      payload,
    });
  }

  subscribe(channelKey: string): Observable<MessageEvent> {
    return this.event$.asObservable().pipe(
      filter((event) => event.channelKey === channelKey),
      map((event) => ({ data: event.payload }) as MessageEvent),
    );
  }
}
