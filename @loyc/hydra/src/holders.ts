/** A wrapper around a value. `TSet` is the type accepted by `set`, which is
 *  normally the same as `T` but can differ, e.g. a holder that normalizes its
 *  input could be `Holder<string, string|number>`. */
export type Holder<T, TSet = T> = {
  get: () => T;
  /** Stores a new value. Must be called as a method (`holder.set(v)`), not detached. */
  set(this: HolderGet<T, TSet>, newValue: TSet): void;
  /** The name of the held value, e.g. the property name for holders made by `holdProps` or the
   *  dotted path for `holdTree`. Widgets use it to find validation messages (`ValidationIssues`). */
  readonly $name?: string;
}

/** A wrapper around a value. It's like Holder<T, TSet> except that the `set` 
 *  function is optional. If there's no `set` function, the holder is read-only. */
export type HolderGet<T, TSet = T> = {
  get: () => T;
  set?(this: HolderGet<T, TSet>, newValue: TSet): void;
  /** The name of the held value; see `Holder.$name`. */
  readonly $name?: string;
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
  | string | number | boolean | symbol | bigint | null | undefined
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
    NonNullable<T>[P] | (Extract<T, null | undefined> extends never ? never : undefined)>;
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

/** Options of `holdProp`, `holdProps`, `holdAllProps` and `holdTree`. */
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

interface PropHolder_<M, P extends keyof M> {
  new(attr: P): Holder<M[P]>
}
function NewPropHolderClass<M, Props extends keyof M, This>(
  model: M,
  onChange: OnChanging<This, M[Props], Props>|undefined,
  delayedWrite: boolean|undefined,
  onChangeThis: This,
  prefix = '')
  : PropHolder_<M, Props>
{
  class PropHolder implements Holder<M[Props]>
  {
    model() { return model; } // to help users debug
    
    constructor(public attr: Props) { }

    // A getter, so that the prefix is concatenated only when a widget asks for the name
    get $name() {
      return prefix + String(this.attr);
    }
    
    get() {
      return this.model()[this.attr];
    }
    set(newValue: M[Props]) {
      writeProp(() => this.get(), v => { model[this.attr] = v; }, newValue,
                onChange, delayedWrite, onChangeThis, this.attr);
    }
  }
  return PropHolder;
}

/** A helper function that bundles a getter and setter into a Holder object.
 *  For example, `holdProp(model, "foo").get()` returns the value of `model.foo`, 
 *  and `holdProp(model, "foo").set("newVal")` changes the value of `model.foo`
 *  to "newVal". If a third argument `onChange` is provided, it is called 
 *  before, after, or instead of updating the model. For example, the 
 *  following code creates a reference called `foo` so that if you write 
 *  `foo.set("YES")`, the callback prints a message describing the change:
 *  
 *      var onChange = (attr:any, newVal:any, oldVal:any) => {
 *        console.log(attr + " changed from " + oldVal + " to " + newVal);
 *      };
 *      var foo = holdProp(this.state, "foo", onChange, false);
 * 
 *  If you want holders for several properties, and the same change handler 
 *  can be used for all of them, call holdProps instead (it saves memory).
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
  const o = getHoldOptions(onChanging, delayedWrite, onChangingThis);
  return new (NewPropHolderClass(model, o.onChanging, o.delayedWrite, o.onChangingThis || model as any, o.prefix))(attr);
}

interface Component<State> {
  state: State;
  setState: (s:any/*Readonly<Partial<State>>*/)=>any;
}
interface StateHolder_<C extends Component<State>, Attrs extends keyof State, State = C["state"]> {
  new(attr: Attrs): Holder<State[Attrs]>
}

function NewStateHolderClass<C extends Component<State>, Attrs extends keyof State, State = C["state"]>
  (component: C, onChange?: OnChanging<C, State[Attrs], Attrs>, delayedWrite?: boolean): StateHolder_<C, Attrs>
{
  class StateHolder implements Holder<State[Attrs]>
  {
    component() { return component; } // debugging helper
    
    constructor(public readonly attr: Attrs) { }

    get $name() {
      return String(this.attr);
    }
    
    get() {
      return this.component().state[this.attr];
    }
    setState(newValue: State[Attrs]) {
      return this.component().setState({ [this.attr]: newValue });
    }
    set(newValue: State[Attrs]) {
      writeProp(() => this.get(), v => { this.setState(v); }, newValue,
                onChange, delayedWrite, component, this.attr);
    }
  }
  return StateHolder;
}

/**
 * A helper function for making holders representing React state. If you write 
 * 
 *     let held = holdStates(this as MyClass, ["foo", "bar"]); // cast as its own type
 * 
 * where MyClass is the type of this (TypeScript fails to infer it), it is equivalent to
 * 
 *     function onChange(attr:any, newVal:any) => {
 *       this.setState({ [attr]: newVal });
 *       return this.state[attr]; // tell the holder not to change state[attr]
 *     };
 *     let held = {
 *       foo: holdProp(this.state, "foo", onChange);
 *       bar: holdProp(this.state, "bar", onChange);
 *     }
 */
export function holdStates<C extends Component<State>, Attr extends keyof State, State=C["state"]>
  (component: C, stateNames: Attr[], onChange?: OnChanging<C, State[Attr], Attr>, delayedWrite?: boolean):
  { [A in Attr]-?: Holder<State[A]> }
{
  let HolderClass = NewStateHolderClass(component, onChange, delayedWrite);
  return stateNames.reduce((out, k) => (out[k] = new HolderClass(k), out), {} as { [A in Attr]-?: Holder<State[A]> });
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
  const o = getHoldOptions(onChange, delayedWrite, onChangeThis);
  let HolderClass = NewPropHolderClass(model, o.onChanging, o.delayedWrite, o.onChangingThis || model as any, o.prefix);
  return propNames.reduce((out, k) => (out[k] = new HolderClass(k), out), {} as { [P in Props]-?: Holder<M[P]> });
}

/** Given an object, constructs a new object with a Holder wrapping each 
 *  enumerable property of the original object. This function is the same
 *  as `holdProps` except that the `propNames` parameter is left out. */
export function holdAllProps<M extends {}, This>(model: M, onChange?: (<A extends keyof M> (this: M, newValue: M[A], oldValue: M[A], attr: A) => M[A]|void), delayedWrite?: boolean): Holders<M>;
export function holdAllProps<M extends {}, This>(model: M, onChange?: (<A extends keyof M> (this: This, newValue: M[A], oldValue: M[A], attr: A) => M[A]|void), delayedWrite?: boolean, onChangeThis?: This): Holders<M>;
export function holdAllProps<M extends {}, This = M>(model: M, options: HoldOptions<This, M[keyof M], keyof M>): Holders<M>;
export function holdAllProps<M extends {}, This>
  (model: M,
   onChange?: (<A extends keyof M> (this: This, newValue: M[A], oldValue: M[A], attr: A) => M[A]|void)
              | HoldOptions<This, M[keyof M], keyof M>,
   delayedWrite?: boolean,
   onChangeThis?: This
  ): Holders<M>
{
  const o = getHoldOptions(onChange, delayedWrite, onChangeThis);
  return holdProps(model, Object.keys(model) as (keyof M)[], { ...o, onChangingThis: o.onChangingThis || model as any });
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
  const o: HoldTreeOptions<This> = options ?? {};
  return makeTreeProxy({} as HeldTree<M>, () => model, '', o, (o.onChangingThis ?? model) as This);
}

/** Shares property access and reflection between the `holdTree` root and its holder nodes. */
function makeTreeProxy<T extends object, This>(
  target: T, read: () => unknown, path: string, o: HoldTreeOptions<This>, onChangingThis: This,
): T {
  const children = new Map<string | symbol, Holder<unknown>>();
  return new Proxy(target, {
    get(t, prop) {
      if (Object.prototype.hasOwnProperty.call(t, prop))
        return Reflect.get(t, prop, t);
      const model = getTreeObject(read());
      // Preserve JavaScript protocols unless the model explicitly declares the property.
      if ((typeof prop === 'symbol' || prop in Object.prototype || prop === 'then') &&
          !hasTreeProperty(model, prop))
        return Reflect.get(t, prop, t);
      return getChild(prop);
    },
    has(t, prop) {
      const model = getTreeObject(read());
      return prop in t || !!model && prop in model;
    },
    ownKeys(t) {
      return [...new Set([...Reflect.ownKeys(t), ...Reflect.ownKeys(getTreeObject(read()) ?? {})])];
    },
    getOwnPropertyDescriptor(t, prop) {
      const own = Reflect.getOwnPropertyDescriptor(t, prop);
      if (own)
        return { ...own, enumerable: false };
      const model = getTreeObject(read());
      const descriptor = model && Reflect.getOwnPropertyDescriptor(model, prop);
      if (descriptor)
        return { enumerable: descriptor.enumerable, configurable: true, value: getChild(prop) };
    },
  });

  function getChild(prop: string | symbol): Holder<unknown> {
    let child = children.get(prop);
    if (!child) {
      child = makeTreeNode(read, prop, path ? path + '.' + String(prop) : String(prop), o, onChangingThis);
      children.set(prop, child);
    }
    return child;
  }
}

/** Creates a `holdTree` holder that resolves its parent again on each read and write. */
function makeTreeNode<This>(
  getParent: () => unknown,
  attr: string | symbol,
  path: string,
  o: HoldTreeOptions<This>,
  onChangingThis: This,
): Holder<unknown> {
  const target: Holder<unknown> = {
    get $name() {
      return (o.prefix ?? '') + path;
    },
    get() {
      const parent = getTreeObject(getParent());
      return parent && Reflect.get(parent, attr);
    },
    set(newValue: unknown) {
      getWritableParent();
      writeProp(target.get, writeValue, newValue, o.onChanging, o.delayedWrite, onChangingThis, path);

      function writeValue(value: unknown): void {
        if (!Reflect.set(getWritableParent(), attr, value))
          throw new TypeError(`Cannot set '${path}': property is not writable`);
      }
      function getWritableParent(): object {
        const parent = getParent();
        if (parent === null || (typeof parent !== 'object' && typeof parent !== 'function'))
          throw new Error(`Cannot set '${path}': parent object is ${String(parent)}`);
        return parent;
      }
    },
  };
  return makeTreeProxy(target, target.get, path, o, onChangingThis);
}

function getTreeObject(value: unknown): object | undefined {
  return value == null ? undefined : Object(value);
}

/** Distinguishes model properties from the default JavaScript protocols on `Object.prototype`. */
function hasTreeProperty(model: object | undefined, prop: string | symbol): boolean {
  for (let source = model; source && source !== Object.prototype;
       source = Reflect.getPrototypeOf(source) ?? undefined) {
    if (Object.prototype.hasOwnProperty.call(source, prop))
      return true;
  }
  return false;
}

/** Applies the shared callback timing and replacement rules for property and state holders. */
function writeProp<This, T, Name>(
  read: () => T, write: (v: T) => void, newValue: T,
  onChanging: OnChanging<This, T, Name> | undefined, delayedWrite: boolean | undefined,
  onChangingThis: This, name: Name): void
{
  const oldValue = read();
  if (onChanging) {
    if (!delayedWrite)
      write(newValue);
    const result = onChanging.call(onChangingThis, newValue, oldValue, name);
    if (result !== undefined)
      newValue = result;
    else if (!delayedWrite)
      return;
  }
  if (read() !== newValue)
    write(newValue);
}

/** Accepts either the old positional arguments or a `HoldOptions` object. */
function getHoldOptions<This, T, Name>(
  onChangingOrOptions: OnChanging<This, T, Name> | HoldOptions<This, T, Name> | undefined,
  delayedWrite: boolean | undefined, onChangingThis: This | undefined): HoldOptions<This, T, Name>
{
  return typeof onChangingOrOptions === 'object' && onChangingOrOptions !== null ? onChangingOrOptions
    : { onChanging: onChangingOrOptions, delayedWrite, onChangingThis };
}
