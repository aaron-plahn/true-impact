import { HttpStatusCode } from 'axios';
import { CreateFlag } from '../../../features/flags/commands';
import { TestCommandStream } from '../../../libs/cqrs-es';
import { assertCommandScenarioSuccess } from '../utils';
import { signInAsAdmin, signOut } from '../utils/sign-in';
import { TestHttpClient } from '../utils/test-http-client';

const port = process.env.API_PORT;

const baseEndpoint = `http://localhost:${port}`;

const baseFlagEndpoint = `${baseEndpoint}/flags`;

const testSetupEndpoint = `${baseFlagEndpoint}/test-setup`;

const notificationsEndpoint = `${baseFlagEndpoint}/updates`;

const flagCommandsEndpoint = `${baseFlagEndpoint}/commands`;

const buildEndpoint = (id: string) => `${notificationsEndpoint}/${id}`;

describe(`Flag update notifications`, () => {
  const adminHttpClient = new TestHttpClient();

  let flagId: string;

  beforeAll(async () => {
    await signInAsAdmin(adminHttpClient);

    await adminHttpClient.patch(testSetupEndpoint);

    // we only need one flag for each request
    await assertCommandScenarioSuccess({
      httpClient: adminHttpClient,
      endpoint: flagCommandsEndpoint,
      stream: TestCommandStream.first(CreateFlag),
      onSuccess: (acks) => {
        flagId = acks[0].id;
      },
    });
  });

  afterAll(async () => {
    await signOut(adminHttpClient);
  });

  describe(`when the user does not have permission to receive updates`, () => {
    it(`should return not authorized`, async () => {
      const result = await new TestHttpClient()
        .get(buildEndpoint(flagId))
        .catch((e) => {
          return e as { status: number };
        });

      expect(result.status).toBe(HttpStatusCode.Forbidden);
    });
  });
});
