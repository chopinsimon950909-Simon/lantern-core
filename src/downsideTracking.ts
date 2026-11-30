import { isDate, positive, type PriceTransformAction } from './corporateActions.js';
import { calculateAdjustedReference, type NormalizationResult } from './priceNormalization.js';
export interface TrackingState {
  tracking_mode: 'fixed' | 'downside_tracking';
  tracking_reference_price: number;
  next_tracking_drop_pct: number;
  tracking_step_count: number;
  last_tracking_triggered_date: string | null;
}
export type RuleResult =
  | {status:'invalid'|'unverified'; triggered:false; reason:string}
  | {status:'ok'; triggered:boolean; adjustedReference:number; targetPrice:number; reason?:string};
export function calculateTrackingTarget(adjustedTrackingRef: number, dropPct: number): number {
  if (!positive(adjustedTrackingRef) || !positive(dropPct) || dropPct >= 100) throw new RangeError('Invalid reference or drop percentage');
  return adjustedTrackingRef * (1-dropPct/100);
}
export function evaluatePriceDrop(normalization: NormalizationResult, closingPrice: number, dropPct: number): RuleResult {
  if (normalization.status !== 'ok') return {status:normalization.status,triggered:false,reason:normalization.reason};
  if (!positive(closingPrice) || !positive(dropPct) || dropPct >= 100 || !positive(normalization.adjustedReference)) return {status:'invalid',triggered:false,reason:'Invalid closing price, reference or percentage'};
  const targetPrice = calculateTrackingTarget(normalization.adjustedReference,dropPct);
  if (!positive(targetPrice)) return {status:'invalid',triggered:false,reason:'Invalid target'};
  return {status:'ok',triggered:closingPrice <= targetPrice || (closingPrice-targetPrice)/targetPrice <= Number.EPSILON*8,adjustedReference:normalization.adjustedReference,targetPrice};
}
export type TrackingResult = RuleResult & {newState?: TrackingState};
/**
 * Adapted from Lantern's downside state machine. Pure: caller must atomically persist newState.
 * Invert the full affine transform, including cash offsets, rather than approximating it as a ratio.
 */
export function evaluateDownsideTracking(state: TrackingState, referenceDate: string, today: string, closingPrice: number, actions: readonly PriceTransformAction[]): TrackingResult {
  if (state.tracking_mode !== 'downside_tracking' || !Number.isSafeInteger(state.tracking_step_count) || state.tracking_step_count < 0 || state.tracking_step_count >= Number.MAX_SAFE_INTEGER || !isDate(today) || (state.last_tracking_triggered_date !== null && (!isDate(state.last_tracking_triggered_date) || state.last_tracking_triggered_date > today))) return {status:'invalid',triggered:false,reason:'Invalid tracking state or date'};
  const normalization = calculateAdjustedReference(state.tracking_reference_price, referenceDate, today, actions);
  const result = evaluatePriceDrop(normalization,closingPrice,state.next_tracking_drop_pct);
  if (normalization.status !== 'ok' || result.status !== 'ok') return result;
  if (state.last_tracking_triggered_date === today) return {...result,triggered:false,reason:'already_triggered_today'};
  if (!result.triggered) return result;
  const raw = (result.targetPrice-normalization.offset)/normalization.factor;
  if (!positive(raw) || raw >= state.tracking_reference_price) return {status:'invalid',triggered:false,reason:'Invalid next raw reference'};
  return {...result,newState:{...state,tracking_reference_price:raw,tracking_step_count:state.tracking_step_count+1,last_tracking_triggered_date:today}};
}
