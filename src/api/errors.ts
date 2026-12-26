import { isAxiosError } from 'axios'

/** What callers need to tell a failed request apart; axios itself stays inside src/api. */
export { AxiosError, isAxiosError } from 'axios'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const textOrNull = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null

/** "field: message", or the message alone when Talos names no field; null without a message. */
const fieldErrorText = (error: unknown): string | null => {
  if (!isRecord(error)) return null
  const message = textOrNull(error.message)
  const field = textOrNull(error.field)
  return message && field ? `${field}: ${message}` : message
}

/** The texts of an `errors` list in the order sent; null when it holds none. */
const fieldErrorsText = (errors: unknown): string | null => {
  if (!Array.isArray(errors)) return null
  return textOrNull(errors.flatMap((error) => fieldErrorText(error) ?? []).join('; '))
}

/**
 * The reason Talos gives in `detail`, as sent: its `errors`, else its `message` (as for a
 * duplicate slave id), else `detail` itself when it is a text. Null when it gives none, also
 * when the request got no answer.
 */
export const getRefusalReason = (error: unknown): string | null => {
  if (!isAxiosError<unknown>(error)) return null
  const body = error.response?.data
  const detail = isRecord(body) ? body.detail : undefined
  if (!isRecord(detail)) return textOrNull(detail)
  return fieldErrorsText(detail.errors) ?? textOrNull(detail.message)
}
