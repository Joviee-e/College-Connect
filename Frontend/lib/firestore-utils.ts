// utility helpers for Firestore subscriptions

/**
 * Call an unsubscribe function safely, catching and logging any errors.
 *
 * Accepts undefined or null values so callers don't have to guard separately.
 */
export function safeUnsubscribe(fn?: (() => void) | null) {
  if (typeof fn !== "function") return
  try {
    fn()
  } catch (err) {
    console.warn("Firestore unsubscribe error:", err)
  }
}
