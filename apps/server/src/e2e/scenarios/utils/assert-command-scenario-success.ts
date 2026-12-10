import {
  PersistenceAcknowledgement,
  TestCommandStream,
} from '../../../libs/cqrs-es';
import { RestCommandStreamExecutor } from './rest-command-executor';
import { TestHttpClient } from './test-http-client';

// wait why is this here?
export * from './assert-command-scenario-success';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const assertCommandScenarioSuccess = async ({
  endpoint,
  stream,
  // name,
  onSuccess: assertSuccessResponse,
  httpClient,
  msToWiatForViewSync,
}: {
  endpoint: string;
  stream: TestCommandStream;
  // name: string;
  onSuccess?: (acks: PersistenceAcknowledgement[]) => void | Promise<void>;
  httpClient?: TestHttpClient;
  msToWiatForViewSync?: number;
}) => {
  const results: PersistenceAcknowledgement[] = [];

  const fsasAndResults = await stream.execute(
    new RestCommandStreamExecutor(endpoint, httpClient),
  );

  fsasAndResults.forEach(([_fsa, result]) => {
    if (!(result as PersistenceAcknowledgement).id) {
      console.log({ unexpectedFailingTestCommand: result });
    }

    const id = (result as PersistenceAcknowledgement).id;

    if (!id) {
      throw new Error(
        `Command Scenario (command: ${_fsa.type} ) Test Failed: ${JSON.stringify(result)}`,
      );
    }

    expect(id).toBeTruthy();

    results.push(result as PersistenceAcknowledgement);
  });

  if (typeof assertSuccessResponse == 'function') {
    /**
     * TODO remove this hack. It is meant to give the materialized views time to catch up.
     *
     * Options:
     * 1. Subscribe to a write notification in this test helper.
     * 2. Compare view revision number to command acknowledgements.
     */
    if (typeof msToWiatForViewSync === 'number') {
      await wait(msToWiatForViewSync);
    }

    await assertSuccessResponse(results);
  }
};
