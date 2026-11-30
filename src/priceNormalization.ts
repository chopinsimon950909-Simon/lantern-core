import { isDate, positive, type PriceTransformAction } from './corporateActions.js';
export interface AppliedActionSnapshot {
  id: number;
  actionType: PriceTransformAction['action_type'];
  effectiveDate: string;
  factorApplied?: number;
  amountApplied?: number;
}
export type NormalizationResult =
  | {status: 'ok'; adjustedReference: number; actionsApplied: AppliedActionSnapshot[]; factor: number; offset: number}
  | {status: 'unverified' | 'invalid'; adjustedReference: null; actionsApplied: AppliedActionSnapshot[]; reason: string};
/**
 * Adapted from Lantern's deterministic price normalization engine.
 * Dates use YYYY-MM-DD; actions must refer to one instrument only.
 * Apply confirmed actions in (referenceDate, today], cash before ratios on a shared date.
 * Also expose the affine transformation adjusted = raw * factor + offset.
 */
export function calculateAdjustedReference(referencePrice: number, referenceDate: string, today: string, actions: readonly PriceTransformAction[]): NormalizationResult {
  const snapshots: AppliedActionSnapshot[] = [];
  const invalid = (reason: string): NormalizationResult => ({status:'invalid', adjustedReference:null, actionsApplied:snapshots, reason});
  if (!positive(referencePrice)) return invalid('Invalid reference price');
  if (!isDate(referenceDate) || !isDate(today) || referenceDate > today) return invalid('Invalid date window');
  const statuses = ['confirmed','discovered','pending_verification','rejected','superseded'];
  for (const action of actions) {
    if (!isDate(action.effective_date) || !Number.isSafeInteger(action.id) || !statuses.includes(action.status)) return invalid('Invalid action metadata');
  }
  const windowActions = actions.filter(a => a.effective_date > referenceDate && a.effective_date <= today);
  const pending = windowActions.find(a => a.status === 'discovered' || a.status === 'pending_verification');
  if (pending) return {status:'unverified',adjustedReference:null,actionsApplied:[],reason:`Unverified action ${pending.id}`};
  const order = (a: PriceTransformAction) => a.action_type === 'cash_dividend' ? 0 : 1;
  const sorted = windowActions.filter(a => a.status === 'confirmed').sort((a,b) => a.effective_date.localeCompare(b.effective_date) || order(a)-order(b) || a.id-b.id);
  const seen = new Set<number>();
  let adjusted = referencePrice, factor = 1, offset = 0;
  for (const action of sorted) {
    if (seen.has(action.id)) return invalid('Duplicate confirmed action ID');
    seen.add(action.id);
    const snapshot = {id:action.id,actionType:action.action_type,effectiveDate:action.effective_date};
    if (action.action_type === 'cash_dividend') {
      if (!Number.isFinite(action.cash_amount) || action.cash_amount < 0) return invalid('Invalid cash amount');
      adjusted -= action.cash_amount; offset -= action.cash_amount;
      snapshots.push({...snapshot,amountApplied:action.cash_amount});
    } else if (['split','reverse_split','stock_dividend'].includes(action.action_type)) {
      if (!positive(action.from_units) || !positive(action.to_units)) return invalid('Invalid ratio units');
      const ratio = action.from_units/action.to_units;
      adjusted *= ratio; factor *= ratio; offset *= ratio;
      snapshots.push({...snapshot,factorApplied:ratio});
    } else return invalid('Unsupported corporate action');
    if (!positive(adjusted) || !positive(factor) || !Number.isFinite(offset)) return invalid('Non-positive or non-finite adjusted reference');
  }
  return {status:'ok',adjustedReference:adjusted,actionsApplied:snapshots,factor,offset};
}
