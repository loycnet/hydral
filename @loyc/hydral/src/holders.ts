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

/** A wrapper around a value. It's like Holder<T, TSet> except that the `set` 
 *  function is optional. If there's no `set` function, the holder is read-only. */
export type HolderGet<T, TSet = T> = {
  get: () => T;
  set?: (this: { get(): unknown }, newValue: TSet) => void;
  /** The name of the held value; see `Holder.$name`. */
  readonly $name?: string;
}

/** Either missing value. */
export type nully = null | undefined;

/** Maps reads through `read` and writes through `write`, preserving the binding's name.
 *  The result is read-only if the source is read-only or you omit `write`.
 *  @example
 *  ```ts
 *  const percent = mapHolder(ratio, x => x * 100, x => x / 100);
 *  ``` */
export function mapHolder<T, U, S = T>(
    source: Holder<T, S>, read: (value: T) => U, write: (value: U) => S): Holder<U>;
export function mapHolder<T, U, S = T>(
    source: HolderGet<T, S>, read: (value: T) => U, write?: (value: U) => S): HolderGet<U>;
export function mapHolder<T, U, S = T>(
    source: HolderGet<T, S>, read: (value: T) => U, write?: (value: U) => S): HolderGet<U> {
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

/** Options of `holdTree`. `onChanging` receives the unprefixed dotted path as its third
 *  argument; `prefix` affects only `$name`. */
export type HoldTreeOptions<This = unknown> = HoldOptions<This, unknown, string>;

/** This is the type of user-defined change handlers in this library. If your change handler
 *  returns something other than `undefined`, it is assigned to the underlying model instead of 
 *  `newValue`. However, the standard holders will not alter the value in the underlying model 
 *  if the change handler returns whatever value is the current value.
 * 
 *  @param attr The name of the attribute on the underlying model. If the holder came from
 *              holdValue then this parameter is always "value".
 * 
 *  Note: TypeScript does not require you to accept all four parameters.
 */
export type OnChanging<This, T, Name> = 
  (this: This, newValue: T, oldValue: T, attr: Name) => T|void;

/** Options of `holdProp`, `holdProps` and `holdTree`. */
export interface HoldOptions<This, T, Name> {
  /** Text placed before each property name to form the holder's `$name`, such as
   *  `'hydraulics.'`, so that widgets find validation messages about a nested object. */
  prefix?: string;
  /** Called when `set()` is called; see the documentation of `OnChanging`. */
  onChanging?: OnChanging<This, T, Name>;
  /** If true, changes are not written immediately but only after `onChanging` is called,
   *  and only if the new value is !== the current value. */
  delayedWrite?: boolean;
  /** The value of `this` inside `onChanging` (the model by default). */
  onChangingThis?: This;
}

// Save memory by storing the `delayedWrite` bit on the prototype, not each instance
let EagerValueHolder = NewValueHolderClass(false);
let DelayedValueHolder = NewValueHolderClass(true);

function NewValueHolderClass(delayedWrite: boolean)
  : { new(value: any, onChanging?: OnChanging<Holder<any>, any, "value">, onChangingThis?: any): Holder<any> }
{
  class ValueHolder<T> implements Holder<T>
  {
    onChangingThis?: any;

    /** Initializes the ValueHolder. */
    constructor(protected value: T, protected onChanging?: OnChanging<Holder<T>, T, "value">, onChangingThis?: any) {
      this.onChanging = onChanging;
      if (onChangingThis)
        this.onChangingThis = onChangingThis;
    }
    get() {
      return this.value;
    }
    set(newValue: T) {
      let oldValue = this.value;
      if (this.onChanging) {
        if (!delayedWrite)
          this.value = newValue;
        let result = this.onChanging.call(this.onChangingThis || this, newValue, oldValue, "value");
        if (result !== undefined)
          newValue = result;
      }
      if (this.value !== newValue)
        this.value = newValue;
    }
  }
  return ValueHolder;
}

/** Returns a trivial read-only holder whose `get()` returns `value`. */
export function hold<T>(value: T) {
  return { get() { return value; } };
}

/** Creates a wrapper around a value, implementing Holder<T> and providing change 
 *  notification. The change logic for a value-holder is the same as a prop-holder
 *  returned from holdProps(): the onChanging handler can change the value written,
 *  and it is called after or before the change is made, depending on whether the
 *  delayedWrite constructor parameter is truthy.
 * 
 *  @param initialValue Initial value returned by `get()` on the returned Holder<T>.
 *  @param onChanging Change handler (see documentation of OnChanging)
 *  @param delayedWrite If true, changes are not written immediately but
 *         only after `onChanging` is called, and only if the new value is different (!==).
 *  @param onChangingThis The value of `this` inside `onChanging`; if this parameter
 *         is missing/undefined, `this` will be the Holder itself.
 */
export function holdValue<T>(initialValue: T, onChanging?: OnChanging<Holder<T>, T, "value">, delayedWrite?: boolean): Holder<T>
export function holdValue<T, This>(initialValue: T, onChanging?: OnChanging<Holder<T>, T, "value">, delayedWrite?: boolean, onChangingThis?: This): Holder<T>
export function holdValue<T, This>(initialValue: T, 
  onChanging?: OnChanging<Holder<T>, T, "value">,
  delayedWrite?: boolean,
  onChangingThis?: This): Holder<T>
{
  return (delayedWrite
    ? new DelayedValueHolder(initialValue, onChanging, onChangingThis) 
    : new EagerValueHolder(initialValue, onChanging, onChangingThis));
}

let runWrite = (write: () => void) => write();

/** Sets a function that runs every `set()` (and its `onChanging`) of the holders from `holdProp`,
 *  `holdProps` and `holdTree`. It must call `write` once before it returns.
 *  `installReactivityAdapter` passes the adapter's `runInAction`, so that `set()` works anywhere on
 *  a MobX model; call this only to use such holders without `@loyc/hydral/react`. */
export function setWriteRunner(run: (write: () => void) => void): void {
  runWrite = run;
}

/** What holders of the property `attr` of `model` have in common. `Name` is the type of the name
 *  that `onChanging` gets. */
abstract class PropWriter<M, P extends keyof M, This, Name> {
  abstract readonly model: M;
  abstract readonly attr: P;
  abstract readonly options: HoldOptions<This, M[P], Name>;

  /** Sets the property, with the callback timing and replacement rules of `HoldOptions`. This is a
   *  method because class bodies are always strict code, in which writing to a read-only property
   *  throws, even in a script that a bundler made of this module. */
  protected writeProp(newValue: M[P], name: Name, defaultThis: unknown): void {
    const { attr, options: { onChanging, delayedWrite, onChangingThis } } = this;
    // Reads `this.model` each time, since `onChanging` may replace objects in a tree
    runWrite(() => {
      const oldValue = this.model[attr];
      if (onChanging) {
        if (!delayedWrite)
          this.model[attr] = newValue;
        const result = onChanging.call((onChangingThis ?? defaultThis) as This, newValue, oldValue, name);
        if (result !== undefined)
          newValue = result;
        else if (!delayedWrite)
          return;
      }
      if (this.model[attr] !== newValue)
        this.model[attr] = newValue;
    });
  }
}

/** The holder returned by `holdProp` and `holdProps`. */
class PropHolder<M, P extends keyof M, This> extends PropWriter<M, P, This, P> implements Holder<M[P]> {
  constructor(readonly model: M, readonly attr: P, readonly options: HoldOptions<This, M[P], P>) {
    super();
  }

  // A getter, so that the prefix is concatenated only when a widget asks for the name
  get $name() {
    return (this.options.prefix ?? '') + String(this.attr);
  }
  get() {
    return this.model[this.attr];
  }
  set(newValue: M[P]) {
    this.writeProp(newValue, this.attr, this.model);
  }
}

/** A helper function that bundles a getter and setter into a Holder object.
 *  For example, `holdProp(model, "foo").get()` returns the value of `model.foo`, 
 *  and `holdProp(model, "foo").set("newVal")` changes the value of `model.foo`
 *  to "newVal". If a third argument `onChange` is provided, it is called 
 *  before, after, or instead of updating the model. For example, the 
 *  following code creates a reference called `foo` so that if you write 
 *  `foo.set("YES")`, the callback prints a message describing the change:
 *  
 *      var onChange = (newVal:any, oldVal:any, attr:any) => {
 *        console.log(attr + " changed from " + oldVal + " to " + newVal);
 *      };
 *      var foo = holdProp(this.state, "foo", onChange, false);
 * 
 *  If you want holders for several properties, and the same change handler 
 *  can be used for all of them, call holdProps instead.
 * 
 *  @param model An object that contains a property you want to bind.
 *  @param attr  The name of a property of `model` that you want to bind.
 *  @param onChanging A function that will be called later, when `set()` is called on
 *         the returned holder. `onChanging` can change the value to be assigned by
 *         returning the desired value, or it can return `undefined` to accept the
 *         default change behavior, which is `model[attr] = newValue`.
 *         See the documentation of `OnChanging` for details.
 *  @param delayedWrite If true, changes are not written immediately but only after
 *         `onChanging` is called, and only if the new value is !== model[attr].
 *  @param onChangingThis The value of `this` inside `onChanging`; if this parameter
 *         is missing/undefined, `this` will be `model`.
 */
export function holdProp<M, Attr extends keyof M>      (model: M, attr: Attr, onChanging?: OnChanging<M, M[Attr], Attr> | undefined, delayedWrite?: boolean): Holder<M[Attr]>;
export function holdProp<M, Attr extends keyof M, This>(model: M, attr: Attr, onChanging?: OnChanging<This, M[Attr], Attr> | undefined, delayedWrite?: boolean, onChangingThis?: This): Holder<M[Attr]>;
export function holdProp<M, Attr extends keyof M, This = M>(model: M, attr: Attr, options: HoldOptions<This, M[Attr], Attr>): Holder<M[Attr]>;
export function holdProp<M, Attr extends keyof M, This>(model: M, attr: Attr, 
  onChanging?: OnChanging<This, M[Attr], Attr> | HoldOptions<This, M[Attr], Attr> | undefined,
  delayedWrite?: boolean,
  onChangingThis?: This
  ): Holder<M[Attr]>
{
  return new PropHolder(model, attr, getHoldOptions(onChanging, delayedWrite, onChangingThis));
}

/** Given an object and a list of property names, constructs a new 
 *  object with a Holder wrapping each property of the object.
 * 
 *  @param model An object that contains properties you want to wrap in holders.
 *  @param propNames Names of properties of `model` that you want holders for.
 *  @param onChanging A function that will be called later, when `set()` is called on
 *         any of the holders. `onChanging` can change the value to be assigned by
 *         returning the desired value, or it can return `undefined` to accept the
 *         default change behavior, which is `model[attr] = newValue` (where `attr` 
 *         is an element of `propNames` and is the third parameter to `onChanging`.)
 *         See the documentation of `OnChanging` for details.
 *  @param delayedWrite If true, changes are not written immediately but only after
 *         `onChanging` is called, and only if the new value is !== model[attr].
 *  @param onChangingThis The value of `this` inside `onChanging`; if this parameter
 *         is missing/undefined, `this` will be `model`.
 **/
export function holdProps<M, Props extends keyof M>      (model: M, propNames: Props[], onChange?: OnChanging<M, M[Props], Props>, delayedWrite?: boolean) : { [P in Props]-?: Holder<M[P]> };
export function holdProps<M, Props extends keyof M, This>(model: M, propNames: Props[], onChange?: OnChanging<This, M[Props], Props>, delayedWrite?: boolean, onChangeThis?: This) : { [P in Props]-?: Holder<M[P]> };
export function holdProps<M, Props extends keyof M, This = M>(model: M, propNames: Props[], options: HoldOptions<This, M[Props], Props>) : { [P in Props]-?: Holder<M[P]> };
export function holdProps<M, Props extends keyof M, This>
  (model: M,
   propNames: Props[],
   onChange?: OnChanging<This, M[Props], Props> | HoldOptions<This, M[Props], Props>,
   delayedWrite?: boolean,
   onChangeThis?: This):
  { [P in Props]-?: Holder<M[P]> }
{
  const options = getHoldOptions(onChange, delayedWrite, onChangeThis);
  const holders = {} as { [P in Props]-?: Holder<M[P]> };
  for (const name of propNames)
    holders[name] = new PropHolder(model, name, options);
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
  return new Proxy<object>(new TreeNode(options ?? noOptions, model), treeHandler) as HeldTree<M>;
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
    this.writeProp(newValue, this.path, this.root);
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

/** The options of holders made without any, shared to save memory. */
const noOptions = {};

/** Accepts either the old positional arguments or a `HoldOptions` object. */
function getHoldOptions<This, T, Name>(
  onChangingOrOptions: OnChanging<This, T, Name> | HoldOptions<This, T, Name> | undefined,
  delayedWrite: boolean | undefined, onChangingThis: This | undefined): HoldOptions<This, T, Name>
{
  return typeof onChangingOrOptions === 'function'
    ? { onChanging: onChangingOrOptions, delayedWrite, onChangingThis }
    : onChangingOrOptions ?? noOptions;
}
