import { hold, holdValue, type Holder, type HolderGet } from './holders.js';
import { e } from './react/registry.js';

// Regression_2026_12_UnsafeWrites. Only tsc runs these checks.
const count = holdValue(1);
const maybeWritable: HolderGet<number> = count;
// @ts-expect-error A wider setter would let callers store undefined in count.
const wider: Holder<number | undefined> = count;
// @ts-expect-error Optional setters have the same restriction.
const widerOptional: HolderGet<number | undefined> = maybeWritable;
const readable: HolderGet<number | undefined> = hold(1);

<e.TextBox value={holdValue('')}/>;
<e.TextBox value={holdValue<string | undefined>(undefined)}/>;
<e.TextBox value={count} parse={Number}/>;
// @ts-expect-error Raw text cannot be stored in a number.
<e.TextBox value={count}/>;
// @ts-expect-error A literal union cannot accept arbitrary text.
<e.TextArea value={holdValue<'a' | 'b'>('a')}/>;
// @ts-expect-error A ComboBox can also receive free text.
<e.ComboBox value={count} list={[1, 2]}/>;
