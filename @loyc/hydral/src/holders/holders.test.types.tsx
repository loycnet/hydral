import { hold, holdValue, holdWithUnit, mapHolder, type Holder, type ReadOnlyHolder } from './holders.js';
import type { nully } from '../all-purpose/types.js';
import { Unit } from '../all-purpose/units.js';
import { e } from '../react/framework/registry.js';

// Regression_2026_12_UnsafeWrites. Only tsc runs these checks.
const count = holdValue(1);
const maybeWritable: ReadOnlyHolder<number> = count;
// @ts-expect-error A wider setter would let callers store undefined in count.
const wider: Holder<number | undefined> = count;
// @ts-expect-error Optional setters have the same restriction.
const widerOptional: ReadOnlyHolder<number | undefined> = maybeWritable;
const readable: ReadOnlyHolder<number | undefined> = hold(1);

<e.TextBox value={holdValue('')}/>;
<e.TextBox value={holdValue<string | undefined>(undefined)}/>;
<e.TextBox value={count} parse={Number}/>;
// @ts-expect-error Raw text cannot be stored in a number.
<e.TextBox value={count}/>;
// @ts-expect-error A literal union cannot accept arbitrary text.
<e.TextArea value={holdValue<'a' | 'b'>('a')}/>;
// @ts-expect-error A ComboBox can also receive free text.
<e.ComboBox value={count} list={[1, 2]}/>;

const unit = new Unit('%', 100);
const plain: Holder<number> = holdWithUnit(count, unit);
const optional: Holder<number | undefined> = holdWithUnit(holdValue<number | undefined>(1), unit);
const nullable: Holder<number | null> = holdWithUnit(holdValue<number | null>(1), unit);
const both: Holder<number | nully> = holdWithUnit(holdValue<number | nully>(1), unit);
// @ts-expect-error A literal-only holder cannot accept arbitrary converted numbers.
holdWithUnit(holdValue<1>(1), unit);
const mapped: Holder<string> = mapHolder(count, String, Number);
// @ts-expect-error A forward conversion alone cannot store edits.
mapHolder(count, String).set('1');
