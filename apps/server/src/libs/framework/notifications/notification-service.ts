import { filter, map, Observable, Subject } from 'rxjs';
import { Injectable } from '../controllers/injectable.decorator';

export type JsonPatchOperation =
  | { op: 'add' | 'replace' | 'test'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'move' | 'copy'; from: string; path: string };

type AggregateUpdatePayload = {
  updates: JsonPatchOperation[];
};

type AggregateUpdateMessage = {
  // aggregateType/aggregateId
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

    console.log({ publisheddddddddddddddddDDD: { channelKey, payload } });
  }

  subscribe(channelKey: string): Observable<MessageEvent> {
    return this.event$.asObservable().pipe(
      filter((event) => {
        const isForMe = event.channelKey === channelKey;

        console.log({
          survivesFILTERRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR: isForMe,
          channelKey,
          eventChannelKey: event.channelKey,
        });

        return isForMe;
      }),
      map((event) => {
        console.log({
          MAPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP: event,
        });

        return { data: event.payload } as MessageEvent;
      }),
    );
  }
}
