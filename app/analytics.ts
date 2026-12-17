import type { BeforeSendFn } from 'posthog-js';

// Facebook's in-app browser injects a script (iabjs://navigation_performance_logger_android) that fails with this
// message when the visitor leaves the in-app browser. The page is fine; the script is not ours, so drop the event.
const injectedBridgeError = /Error invoking postMessage: Java object is gone/;

export const dropInjectedBridgeErrors: BeforeSendFn = event =>
  event?.event === '$exception' && (event.properties.$exception_values as string[] | undefined)?.some(value => injectedBridgeError.test(value)) ? null : event;
