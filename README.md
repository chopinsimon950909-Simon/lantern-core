# Lantern Core 🏮

A small, deterministic TypeScript library for corporate-action-adjusted price references and user-defined price-drop rules. Adapted from [Lantern](https://lantern.chopinsimon950909.workers.dev/en), a commitment device for long-term Taiwan ETF investors.

## Why this exists

Cash distributions and splits can change a quoted price without representing the same economic change. A naive price alert can misinterpret those events. Lantern Core provides reusable, inspectable calculations and refuses to evaluate references with unresolved corporate actions. It is designed for developers of personal finance tools, not for generating trading recommendations.

## Install and test

Requires Node.js 22+ and npm. This is a source release, not yet an npm registry package.

```sh
npm install
npm run typecheck
npm test
npm run build
```

## Example

```js
import { calculateAdjustedReference, evaluatePriceDrop } from './dist/index.js';

const normalized = calculateAdjustedReference(100, '2026-01-01', '2026-06-01', [
  { id: 1, action_type: 'cash_dividend', effective_date: '2026-03-01',
    status: 'confirmed', cash_amount: 2 }
]);
// normalized.adjustedReference === 98
const result = evaluatePriceDrop(normalized, 88.2, 10);
// result.status === 'ok', result.triggered === true
```

### API

- `calculateAdjustedReference(price, referenceDate, today, actions)`: adjusts for confirmed cash dividends, stock dividends and split ratios, returning `ok`, `invalid` or `unverified`, an action audit trail and the affine transform on success.
- `evaluatePriceDrop(normalization, closingPrice, dropPct)`: evaluates a user-selected percentage threshold, never a prediction or recommendation.
- `evaluateDownsideTracking(state, referenceDate, today, closingPrice, actions)`: evaluates a downward-only threshold ladder and proposes a new immutable state after a trigger. Persist that state atomically to prevent duplicate notifications across concurrent processes.
- `calculateTrackingTarget(reference, dropPct)`: computes a threshold, throwing on invalid arguments.

Dates must be valid calendar dates (`YYYY-MM-DD`). Each call must contain events for **one instrument only**, in a consistent currency and per-unit basis. The caller must deduplicate and verify the data, supply a complete action history, and establish the correct effective-date ordering. For events on the same day, this implementation applies cash amounts before ratios, then sorts by ID. This is a convention; verify against the issuer's terms. Only events after the reference date and through the evaluation date are included. Unverified in-window actions block evaluation.

## Scope and limitations

This is an early standalone release derived from the original Lantern algorithms; the public API is adapted and is not a drop-in replacement for the private application. It does not contain the LINE bot, payment integrations, production configuration, databases, customer records, private Git history, or a live market data feed. It does not discover corporate actions, guarantee their completeness, handle mergers or ticker changes, calculate total return or reinvestment, or provide financial advice. A valid result does not prove the supplied market data is accurate. JavaScript numbers use floating-point arithmetic; applications requiring exact decimal settlement must use an appropriate decimal implementation and validation. Test data is synthetic. Do not rely on this library as your only financial control.

## 繁體中文

Lantern Core 是從 Lantern 投資紀律工具的核心邏輯衍生出的開源 TypeScript 函式庫，提供現金股利、股票股利、分割與反分割的參考價格調整，以及使用者自行設定的跌幅條件判斷。未確認的公司行動會阻止條件判斷，以降低誤觸發風險。

本專案不包含 LINE 機器人、付費服務、正式環境設定或使用者資料，也不提供即時行情、投資建議或交易功能。開發者應自行確認資料來源、幣別、日期與公司行動的完整性。

使用 Node.js 22 以上版本，執行 `npm install`、`npm run typecheck`、`npm test` 即可開始開發。

## Contributing

Bug reports, test cases, documentation improvements and data-integrity discussions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Report sensitive vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

MIT licensed. See [LICENSE](LICENSE).
