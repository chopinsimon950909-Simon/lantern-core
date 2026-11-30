/** Public, storage-independent subset of Lantern's corporate-action model. */
export type CorporateActionStatus = 'discovered' | 'pending_verification' | 'confirmed' | 'rejected' | 'superseded';
export type PriceTransformAction = {
  id: number;
  effective_date: string;
  status: CorporateActionStatus;
} & (
  | { action_type: 'cash_dividend'; cash_amount: number }
  | { action_type: 'split' | 'reverse_split' | 'stock_dividend'; from_units: number; to_units: number }
);
export function isDate(value: string): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value;
}
export function positive(value: number): boolean { return Number.isFinite(value) && value > 0; }
