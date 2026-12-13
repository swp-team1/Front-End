import { parsePaymentId } from '@/shared/constants/routes';

export interface CounterHandoff {
  memberId: number;
  subscriptionId: number;
}

function readCounterHandoffFromState(state: unknown): CounterHandoff | null {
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

function readCounterHandoffFromSearch(search: string | undefined): CounterHandoff | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const memberId = parsePaymentId(params.get('collectMemberId'));
  const subscriptionId = parsePaymentId(params.get('collectSubscriptionId'));
  return memberId !== null && subscriptionId !== null ? { memberId, subscriptionId } : null;
}

export function readCounterHandoff(state: unknown, search?: string): CounterHandoff | null {
  const fromState = readCounterHandoffFromState(state);
  const params = new URLSearchParams(search);
  if (!params.has('collectMemberId') && !params.has('collectSubscriptionId')) return fromState;
  if (
    params.getAll('collectMemberId').length !== 1 ||
    params.getAll('collectSubscriptionId').length !== 1
  )
    return null;
  const fromSearch = readCounterHandoffFromSearch(search);
  if (
    !fromSearch ||
    (fromState &&
      (fromState.memberId !== fromSearch.memberId ||
        fromState.subscriptionId !== fromSearch.subscriptionId))
  )
    return null;
  return fromSearch;
}
