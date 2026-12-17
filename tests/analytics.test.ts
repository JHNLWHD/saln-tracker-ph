import assert from 'node:assert/strict';
import test from 'node:test';
import type { CaptureResult } from 'posthog-js';
import { dropInjectedBridgeErrors } from '../app/analytics';

const capture = (event: string, values?: string[]): CaptureResult => ({ uuid: 'u', event, properties: values ? { $exception_values: values } : {} });

test('the Facebook in-app browser bridge error is dropped, and every other event is kept', () => {
  assert.equal(dropInjectedBridgeErrors(capture('$exception', ['Error invoking postMessage: Java object is gone'])), null);
  assert.equal(dropInjectedBridgeErrors(capture('$exception', ['Other error', 'Error invoking postMessage: Java object is gone'])), null);

  for (const event of [capture('$exception', ['TypeError: x is undefined']), capture('$exception', ['Error invoking postMessage: something else']), capture('$exception'), capture('$pageview', ['Error invoking postMessage: Java object is gone'])]) {
    assert.equal(dropInjectedBridgeErrors(event), event);
  }
  assert.equal(dropInjectedBridgeErrors(null), null);
});
