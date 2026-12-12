export interface CounterHandoff {
  memberId: number;
  subscriptionId: number;
}

export function readCounterHandoff(state: unknown): CounterHandoff | null {
  if (!state || typeof state !== 'object' || !('from' in state) || state.from !== 'memberships')
    return null;
  if (!('memberId' in state) || !('subscription' in state)) return null;
  const { memberId, subscription } = state;
  if (!subscription || typeof subscription !== 'object' || !('id' in subscription)) return null;
  const subscriptionId = subscription.id;
  return typeof memberId === 'number' &&
    Number.isSafeInteger(memberId) &&
    memberId > 0 &&
    typeof subscriptionId === 'number' &&
    Number.isSafeInteger(subscriptionId) &&
    subscriptionId > 0
    ? { memberId, subscriptionId }
    : null;
}
