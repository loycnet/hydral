import type { nully } from '../all-purpose/types.js';
import type { Unit } from '../all-purpose/units.js';
import { runInAction } from './reactivity.js';

// Function properties let strictFunctionTypes check setter inputs. A minimal receiver
// forbids detached calls while allowing a wider read type, e.g. T[] to readonly T[].
/** A wrapper around a value. `TSet` is the type accepted by `set`, which is
 *  normally the same as `T` but can differ, e.g. a holder that normalizes its
 *  input could be `Holder<string, string|number>`. */
export type Holder<T, TSet = T> = {
  get: () => T;
  /** Stores a new value. Must be called as a method (`holder.set(v)`), not detached. */
  set: (this: { get(): unknown }, newValue: TSet) => void;
  /** The name of the held value, e.g. the property name for holders made by `holdProps` or the
   *  dotted path for `holdTree`. Widgets use it to find validation messages (`ValidationIssues`). */
  readonly $name?: string;
}

/** A wrapper around a value. Like `Holder<T, TSet>`, except that `set` is optional; without `set`,
 *  the holder is read-only. */
export type ReadOnlyHolder<T, TSet = T> = {
  get: () => T;
  set?: (this: { get(): unknown }, newValue: TSet) => void;
  /** The name of the held value; see `Holder.$name`. */
  readonly $name?: string;
}

/** Converts between the values of a holder (`T`) and the values that an editor works with (`V`),
 *  such as a DateBox's `Date`s, so that the editor can edit a holder of another type. */
export interface Codec<T, V> {
  /** Gets the editor's value for the holder's value, or undefined if it is blank. */
  decode(value: T): V | undefined;
  /** Gets the holder's value for the editor's value; `oldValue` is the holder's value before. */
  encode(value: V, oldValue: T): T;
}

/** Maps reads through `read` and writes through `write`, preserving the binding's name.
 *  The result is read-only if the source is read-only or you omit `write`.
 *  @example
 *  ```ts
 *  const percent = mapHolder(ratio, x => x * 100, x => x / 100);
 *  ``` */
export function mapHolder<T, U, S = T>(
    source: Holder<T, S>, read: (value: T) => U, write: (value: U) => S): Holder<U>;
export function mapHolder<T, U, S = T>(
    source: ReadOnlyHolder<T, S>, read: (value: T) => U, write?: (value: U) => S): ReadOnlyHolder<U>;
export function mapHolder<T, U, S = T>(
    source: ReadOnlyHolder<T, S>, read: (value: T) => U, write?: (value: U) => S): ReadOnlyHolder<U> {
    return {
        $name: source.$name,
        get: () => read(source.get()),
        set: source.set && write ? value => source.set!(write(value)) : undefined,
    };
}

/** Maps an interface to a collection of Holders. For example,
 *  `Holders<{ foo: number, bar: string }>` means 
 *  `{ foo: Holder<number>, bar: Holder<string> }`. */
export type Holders<Model> = {
  // "-?" avoids the default behavior that `foo?:T` maps to 
  // `foo?:Holder<T|undefined>` instead of `foo:Holder<T|undefined>`
  [P in keyof Model]-?: Holder<Model[P]>;
}

/** Value types whose child properties are omitted from `HeldTreeChildren`. */
type TreeLeaf =
  | string | number | boolean | symbol | bigint | nully
  | Date | RegExp | Error | Map<unknown, unknown> | Set<unknown>
  | readonly unknown[] | ((...args: never[]) => unknown);

/** A holder that also exposes child holders for object properties, except `get`, `set` and
 *  `$name`, which belong to the holder. Read those model properties through `get()` instead.
 *  `TGet` includes undefined when an ancestor can be missing; `set` still accepts only `T`. */
export type HeldTreeNode<T, TGet = T> = Holder<TGet, T> & Omit<HeldTreeChildren<TGet>, keyof Holder<T>>;

/** Child holders exposed on a `holdTree` root or nested object node. Descendant values include
 *  `undefined` when an intermediate object can be null or undefined. */
export type HeldTreeChildren<T> = [NonNullable<T>] extends [TreeLeaf] ? {} : {
  readonly [P in keyof NonNullable<T>]-?: HeldTreeNode<NonNullable<T>[P],
    NonNullable<T>[P] | (Extract<T, nully> extends never ? never : undefined)>;
};

/** The root returned by `holdTree(model)`: exposes a `HeldTreeNode` for each property of `model`.
 *  The root itself is not a `Holder`, so top-level `get`/`set` properties do not collide. */
export type HeldTree<M extends object> = HeldTreeChildren<M>;

/** Options of `holdTree`. `onChanging` and `onChanged` receive the unprefixed dotted path as their
 *  third argument; `prefix` affects only `$name`. */
export type HoldTreeOptions<This = unknown> = HoldOptions<This, unknown, string>;

/** A handler that a holder's `set()` calls before it writes `newValue`. It can refuse the value by
 *  throwing an error, or return something other than `undefined` to write that instead.
 *
 *  @param oldValue The current value.
 *  @param attr The name of the property on the underlying model. If the holder came from
 *              `holdValue` then this parameter is always "value".
 */
export type OnChanging<This, T, Name> =
  (this: This, newValue: T, oldValue: T, attr: Name) => T|void;

/** A handler that a holder's `set()` calls after it changed the value, unless the value is still
 *  equal (`===`) to `oldValue`.
 *
 *  @param newValue The value that the model has now.
 *  @param attr As for `OnChanging`.
 */
export type OnChanged<This, T, Name> =
  (this: This, newValue: T, oldValue: T, attr: Name) => void;

/** Options of `holdProp`, `holdProps` and `holdTree`. */
export interface HoldOptions<This, T, Name> {
  /** Text placed before each property name to form the holder's `$name`, such as
   *  `'hydraulics.'`, so that widgets find validation messages about a nested object. */
  prefix?: string;
  /** Called before `set()` writes a value, which it can replace or refuse; see `OnChanging`. */
  onChanging?: OnChanging<This, T, Name>;
  /** Called after `set()` changed the value; see `OnChanged`. */
  onChanged?: OnChanged<This, T, Name>;
  /** Whether `set()` does its work in the `runInAction` of the installed `ReactivityAdapter`, so
   *  that it can change a MobX model anywhere (default true). False makes `set()` faster, for a
   *  model that is not reactive. */
  runInAction?: boolean;
  /** The value of `this` inside `onChanging` and `onChanged` (the model by default). */
  handlerThis?: This;
}

/** Returns a trivial read-only holder whose `get()` returns `value`. */
export function hold<T>(value: T) {
  return { get() { return value; } };
}

/** Creates a wrapper around a value, implementing `Holder<T>` and providing change notification,
 *  like that of `holdProp`.
 *
 *  @param initialValue Initial value returned by `get()` on the returned Holder<T>.
 *  @param onChanging Called before `set()` writes a value, which it can replace or refuse (see
 *         `OnChanging`).
 *  @param onChanged Called after `set()` changed the value (see `OnChanged`).
 *  @param handlerThis The value of `this` inside the handlers; if this parameter is
 *         missing/undefined, `this` will be the Holder itself.
 */
export function holdValue<T>(initialValue: T,
  onChanging?: OnChanging<Holder<T>, T, "value">,
  onChanged?: OnChanged<Holder<T>, T, "value">): Holder<T>
export function holdValue<T, This>(initialValue: T,
  onChanging: OnChanging<This, T, "value"> | undefined,
  onChanged: OnChanged<This, T, "value"> | undefined,
  handlerThis: This): Holder<T>
export function holdValue<T, This>(initialValue: T,
  onChanging?: OnChanging<This, T, "value">,
  onChanged?: OnChanged<This, T, "value">,
  handlerThis?: This): Holder<T>
{
  return new ValueHolder(initialValue, onChanging, onChanged, handlerThis);
}

/** What holders of the property `attr` of `model` have in common. `Name` is the type of the name
 *  that the handlers get. */
abstract class PropWriter<M, P extends keyof M, This, Name> {
  abstract readonly model: M;
  abstract readonly attr: P;

  /** Sets the property as the arguments say (see `HoldOptions`). This is a method because class
   *  bodies are always strict code, in which writing to a read-only property throws, even in a
   *  script that a bundler made of this module. */
  protected writeProp(newValue: M[P], name: Name, onChanging: OnChanging<This, M[P], Name> | undefined,
                      onChanged: OnChanged<This, M[P], Name> | undefined, inAction: boolean | undefined,
                      handlerThis: unknown): void {
    const { attr } = this;
    // Reads `this.model` each time, since `onChanging` may replace objects in a tree
    const write = () => {
      if (onChanging) {
        const result = onChanging.call(handlerThis as This, newValue, this.model[attr], name);
        if (result !== undefined)
          newValue = result;
      }
      const oldValue = this.model[attr];
      if (oldValue !== newValue) {
        this.model[attr] = newValue;
        if (onChanged) {
          // The model's own setter may have changed or ignored the value
          newValue = this.model[attr];
          if (oldValue !== newValue)
            onChanged.call(handlerThis as This, newValue, oldValue, name);
        }
      }
    };
    if (inAction ?? true)
      runInAction(write);
    else
      write();
  }
}

/** The holder returned by `holdValue`: its model is itself. */
class ValueHolder<T, This> extends PropWriter<{ value: T }, 'value', This, 'value'> implements Holder<T> {
  constructor(public value: T, private _onChanging: OnChanging<This, T, 'value'> | undefined,
              private _onChanged: OnChanged<This, T, 'value'> | undefined, private _handlerThis: This | undefined) {
    super();
  }

  get model() {
    return this;
  }
  get attr() {
    return 'value' as const;
  }
  get() {
    return this.value;
  }
  set(newValue: T) {
    this.writeProp(newValue, 'value', this._onChanging, this._onChanged, false, this._handlerThis ?? this);
  }
}

/** The holder returned by `holdProp` and `holdProps`. */
class PropHolder<M, P extends keyof M, This> extends PropWriter<M, P, This, P> implements Holder<M[P]> {
  // To save memory, a holder has only the fields that differ from the defaults, so `declare`
  // prevents the others from being initialized to undefined
  declare private _prefix?: string;
  declare private _onChanging?: OnChanging<This, M[P], P>;
  declare private _onChanged?: OnChanged<This, M[P], P>;
  declare private _runInAction?: boolean;
  declare private _handlerThis?: This;

  /** The parameters are those of `holdProp`. */
  constructor(readonly model: M, readonly attr: P,
              options: HoldOptions<This, M[P], P> | OnChanging<This, M[P], P> | undefined,
              onChanged: OnChanged<This, M[P], P> | undefined, runInAction: boolean | undefined,
              handlerThis: This | undefined) {
    super();
    let prefix: string | undefined, onChanging: OnChanging<This, M[P], P> | undefined;
    if (typeof options === 'function')
      onChanging = options;
    else if (options)
      ({ prefix, onChanging, onChanged = onChanged, runInAction = runInAction, handlerThis = handlerThis } = options);
    if (prefix)
      this._prefix = prefix;
    if (onChanging)
      this._onChanging = onChanging;
    if (onChanged)
      this._onChanged = onChanged;
    if (runInAction === false)
      this._runInAction = false;
    if (handlerThis !== undefined)
      this._handlerThis = handlerThis;
  }

  // A getter, so that the prefix is concatenated only when a widget asks for the name
  get $name() {
    return (this._prefix ?? '') + String(this.attr);
  }
  get() {
    return this.model[this.attr];
  }
  set(newValue: M[P]) {
    this.writeProp(newValue, this.attr, this._onChanging, this._onChanged, this._runInAction,
      this._handlerThis ?? this.model);
  }
}

/** A helper function that bundles a getter and setter into a Holder object.
 *  For example, `holdProp(model, "foo").get()` returns the value of `model.foo`, 
 *  and `holdProp(model, "foo").set("newVal")` changes the value of `model.foo`
 *  to "newVal". You can provide handlers to call before and after the change. For example, the
 *  following code creates a reference called `foo` so that if you write
 *  `foo.set("YES")`, the callback prints a message describing the change:
 *
 *      const foo = holdProp(model, "foo", undefined, (newVal, oldVal, attr) => {
 *        console.log(attr + " changed from " + oldVal + " to " + newVal);
 *      });
 *
 *  If you want holders for several properties, and the same handlers
 *  can be used for all of them, call holdProps instead.
 * 
 *  @param model An object that contains a property you want to bind.
 *  @param attr  The name of a property of `model` that you want to bind.
 *  @param optionsOrOnChanging `HoldOptions`, or just its `onChanging`: a function that
 *         `set()` calls before it writes a value, which it can replace or refuse (see
 *         `OnChanging`). Options override the parameters of the same names.
 *  @param onChanged Called after `set()` changed the value (see `OnChanged`).
 *  @param runInAction Whether `set()` does its work in the `runInAction` of the installed
 *         `ReactivityAdapter` (default true). False makes `set()` faster, for a model that is
 *         not reactive.
 *  @param handlerThis The value of `this` inside the handlers; if this parameter
 *         is missing/undefined, `this` will be `model`.
 */
export function holdProp<M, Attr extends keyof M, This = M>(model: M, attr: Attr, 
  optionsOrOnChanging?: HoldOptions<This, M[Attr], Attr> | OnChanging<This, M[Attr], Attr> | undefined,
  onChanged?: OnChanged<This, M[Attr], Attr>,
  runInAction?: boolean,
  handlerThis?: This
  ): Holder<M[Attr]>
{
  return new PropHolder(model, attr, optionsOrOnChanging, onChanged, runInAction, handlerThis);
}

/** Given an object and a list of property names, constructs a new 
 *  object with a Holder wrapping each property of the object.
 * 
 *  @param model An object that contains properties you want to wrap in holders.
 *  @param propNames Names of properties of `model` that you want holders for.
 *  @param optionsOrOnChanging As for `holdProp`, and shared by all the holders: the third
 *         parameter to the handlers is an element of `propNames`.
 *  @param onChanged As for `holdProp`.
 *  @param runInAction As for `holdProp`.
 *  @param handlerThis As for `holdProp`.
 **/
export function holdProps<M, Props extends keyof M, This = M>
  (model: M,
   propNames: Props[],
   optionsOrOnChanging?: HoldOptions<This, M[Props], Props> | OnChanging<This, M[Props], Props>,
   onChanged?: OnChanged<This, M[Props], Props>,
   runInAction?: boolean,
   handlerThis?: This):
  { [P in Props]-?: Holder<M[P]> }
{
  const holders = {} as { [P in Props]-?: Holder<M[P]> };
  for (const name of propNames)
    holders[name] = new PropHolder(model, name, optionsOrOnChanging, onChanged, runInAction, handlerThis);
  return holders;
}

/** Returns child holders for `model`; the root itself is not a holder. Nested object holders
 *  expose child holders too, except for the reserved names in `HeldTreeNode`. For example,
 *  `const t = holdTree(tank)` gives `t.name` (`$name: 'name'`) and `t.hydraulics.pumpSize`
 *  (`$name: 'hydraulics.pumpSize'`). Child proxies are cached per path and read their parent
 *  dynamically, so replacing `tank.hydraulics` updates `t.hydraulics.pumpSize` automatically.
 *  Missing intermediate objects make descendant reads return undefined; writes require a parent.
 *  Arrays and built-in values listed in `TreeLeaf` expose only the holder API in TypeScript.
 *  Absent `then`, symbol and `Object.prototype` properties keep normal JavaScript behavior. */
export function holdTree<M extends object, This = M>(model: M, options?: HoldTreeOptions<This>): HeldTree<M> {
  return new Proxy<object>(new TreeNode((options ?? {}) as HoldTreeOptions, model), treeHandler) as HeldTree<M>;
}

/** Wraps a holder of a number in a base unit, to get and set the number in `unit`.
 *  Null and undefined pass through unchanged. */
export function holdWithUnit<T extends number | null | undefined>(
    holder: Holder<number | T>, unit: Unit,
): Holder<number | T> {
    return mapHolder(holder,
        base => base == null ? base : unit.toDisplay(base, true),
        display => display == null ? display : unit.toBase(display));
}

type TreeObject = Record<string | symbol, unknown>;

/** The target of a proxy made by `holdTree`: the root, or the holder of a property at any depth. */
class TreeNode extends PropWriter<TreeObject, string | symbol, unknown, string> {
  /** The proxies of the properties used so far. */
  children?: Map<string | symbol, object>;
  // The proxy's `get` and `set`, made when first used
  get?: () => unknown;
  set?: (newValue: unknown) => void;

  /** The root has no `parent` and `attr`. */
  constructor(readonly options: HoldTreeOptions, readonly root: object,
              readonly parent?: TreeNode, readonly attr: string | symbol = '') {
    super();
  }

  /** The names of the properties from the root to this one, e.g. 'hydraulics.pumpSize'. */
  get path(): string {
    return (this.parent?.parent ? this.parent.path + '.' : '') + String(this.attr);
  }
  /** The parent's value, which has the property `attr`; null or undefined if it is missing. */
  get model(): TreeObject {
    return this.parent!.read() as TreeObject;
  }
  /** Reads the value, from the root down, since any object on the way may have been replaced. */
  read(): unknown {
    return this.parent ? this.model?.[this.attr] : this.root;
  }
  write(newValue: unknown) {
    if (Object(this.model) !== this.model)
      throw new Error(`Cannot set '${this.path}': parent object is ${this.model}`);
    const { onChanging, onChanged, runInAction, handlerThis } = this.options;
    this.writeProp(newValue, this.path, onChanging, onChanged, runInAction, handlerThis ?? this.root);
  }
}

/** Presents a `TreeNode` as a holder (unless it is the root) with a child for each property. */
const treeHandler: ProxyHandler<TreeNode> = {
  get(node, prop) {
    if (isHolderProp(node, prop))
      return prop === 'get' ? node.get ??= () => node.read()
        : prop === 'set' ? node.set ??= value => node.write(value)
        : (node.options.prefix ?? '') + node.path;
    let child = node.children?.get(prop);
    if (!child) {
      // Preserve JavaScript protocols unless the model explicitly declares the property.
      if ((typeof prop === 'symbol' || prop in Object.prototype || prop === 'then')
          && !hasTreeProperty(getTreeObject(node), prop))
        return Reflect.get(Object.prototype, prop);
      child = new Proxy(new TreeNode(node.options, node.root, node, prop), treeHandler);
      (node.children ??= new Map()).set(prop, child);
    }
    return child;
  },
  // Lets an app replace a holder's `get` or `set`, but no other field of the `TreeNode`
  set(node, prop, value) {
    return isHolderProp(node, prop) && Reflect.set(node, prop, value);
  },
  has(node, prop) {
    return isHolderProp(node, prop) || prop in getTreeObject(node);
  },
  ownKeys(node) {
    return Reflect.ownKeys(getTreeObject(node)).filter(prop => !isHolderProp(node, prop));
  },
  getOwnPropertyDescriptor(node, prop) {
    const descriptor = Reflect.getOwnPropertyDescriptor(getTreeObject(node), prop);
    if (descriptor && !isHolderProp(node, prop))
      return { enumerable: descriptor.enumerable, configurable: true, value: treeHandler.get!(node, prop, node) };
  },
};

function isHolderProp(node: TreeNode, prop: string | symbol): boolean {
  return (prop === 'get' || prop === 'set' || prop === '$name') && !!node.parent;
}

function getTreeObject(node: TreeNode): object {
  return Object(node.read() ?? {});
}

/** Distinguishes model properties from the default JavaScript protocols on `Object.prototype`. */
function hasTreeProperty(model: object, prop: string | symbol): boolean {
  for (let source: object | null = model; source && source !== Object.prototype;
       source = Reflect.getPrototypeOf(source)) {
    if (Reflect.getOwnPropertyDescriptor(source, prop))
      return true;
  }
  return false;
}

