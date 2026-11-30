import { NETWORK_ERROR_MESSAGE, errorMessage, serverMessage } from './apiErrors'
import { REASONS } from './apiReasonCodes'

// What the backend's reason codes mean to the person at the counter (the table is in apiReasonCodes)

// The server's message, with its reason code put in plain words
export function describeError(error: unknown, fallback: string) {
  const message =
    serverMessage(error) ?? errorMessage(error as Parameters<typeof errorMessage>[0], fallback) ?? NETWORK_ERROR_MESSAGE
  const code = Object.keys(REASONS).find((key) => message.includes(key))
  return code ? REASONS[code] : message
}
