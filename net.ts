/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyMap = { [x: string]: any };
type FormalMethod = "GET" | "POST" | "PUT" | "DELETE" | "HEAD" |
    "PATCH" | "OPTIONS" | "CONNECT" | "TRACE" | "QUERY";
type InformalMethod = Lowercase<FormalMethod> | FormalMethod;

interface NativeDTMap {
    text: string;
    varchar: string;
    varbinary: string;
    bit: 0 | 1 | null;
    json: object;
    uuid: string;
    date: `${string}-${string}-${string}`;
    time: `${number}${number}:${number}${number}:${number}${number}`;
}

type __PostgreSQLRawTime = `${number}${number}:${number}${number}` | `${number}${number}`;
type __PostgreSQLTimeZone = `+${__PostgreSQLRawTime}` | `-${__PostgreSQLRawTime}`;

interface SQLDTMap extends NativeDTMap {
    timestamp: number;
    datetime: `${NativeDTMap["date"]} ${NativeDTMap["time"]}`;
    numeric: number;
    datetime2: `${NativeDTMap["date"]} ${NativeDTMap["time"]}` | `${NativeDTMap["date"]} ${NativeDTMap["time"]}.${number}`;
    smalldatetime: `${NativeDTMap["date"]} ${NativeDTMap["time"]}`;
    datetimeoffset: `${NativeDTMap["date"]} ${NativeDTMap["time"]}${__PostgreSQLTimeZone}`;
}

interface MySQLDTMap extends NativeDTMap {
    timestamp: `${NativeDTMap["date"]} ${NativeDTMap["time"]}`;
    datetime: `${NativeDTMap["date"]} ${NativeDTMap["time"]}`;
    bool: boolean;
    boolean: boolean;
    decimal: number;
    year: string;
}

interface PostgreSQLDTMap extends Omit<NativeDTMap, "time"> {
    time: NativeDTMap["time"] | `${NativeDTMap["time"]}.${number}`;
    timetz: `${PostgreSQLDTMap["time"]}${__PostgreSQLTimeZone}`;
    timestamp: `${NativeDTMap["date"]} ${PostgreSQLDTMap["time"]}`;
    timestamptz: `${PostgreSQLDTMap["timestamp"]}${__PostgreSQLTimeZone}`;
    numeric: number;
    bool: boolean;
    bytea: string;
    jsonb: object;
}

interface DataTypesMap {
    sql: SQLDTMap;
    mysql: MySQLDTMap;
    postgresql: PostgreSQLDTMap;
}

type DataTypes = {
    [M in keyof DataTypesMap]: keyof DataTypesMap[M];
};

// Correlated mapped type (add `?` after `]` if T only needs a subset of SQL types)
type SQLTypeRecord<M extends keyof DataTypesMap> = {
    [K in keyof DataTypesMap[M]]: DataTypesMap[M][K];
};

type FromTypeMap<
    M extends keyof DataTypesMap,
    T extends SQLTypeRecord<M>
> = { [X in keyof T]: X };

interface BasicDataTypesMap {
    string: string;
    num: number;
    bool: boolean;
    json: BasicTypeRecord | Record<string, unknown>; // Fallback for untyped JSON
}
interface MoreDataTypesMap {
    email: `${string}@${string}.${string}`;
}

type SQLTypeMapDef = {
    [M in keyof DataTypesMap]: {
        readonly style: M;
        readonly map: Readonly<Record<string, DataTypes[M]>>;
    };
}[keyof DataTypesMap];

type BasicTypeMapDef = {
    readonly style: "basic";
    readonly map: BasicTypeRecord;
};
type MoreTypesMapDef = {
    readonly style: "more";
    readonly map: MoreDataTypesMap;
};

type TypeMapDef = SQLTypeMapDef | BasicTypeMapDef | MoreTypesMapDef;

// Each route is either a response schema or a [bodySchema, responseSchema] tuple
type RouteDef = TypeMapDef | readonly [TypeMapDef, TypeMapDef] | readonly [TypeMapDef, TypeMapDef, InformalMethod];
type RoutesSchema = Readonly<Record<string, RouteDef>>;

type Prettify<T> = { [K in keyof T]: T[K] } & {};

type DefFieldType<T> = Extract<keyof T, string | number> | `${Extract<keyof T, string | number>}[]` | `${Extract<keyof T, string | number>}?`;

type BasicFieldType = DefFieldType<BasicDataTypesMap>;

type BasicTypeRecord = {
    readonly [key: string]: BasicFieldType | BasicTypeRecord;
};

type MoreFieldType = DefFieldType<MoreDataTypesMap>;
type MoreTypeRecord = {
    readonly [x: string]: MoreFieldType | MoreTypeRecord;
};

type ResolveBasicValue<V> =
    V extends `${infer Base extends keyof BasicDataTypesMap}[]`
        ? BasicDataTypesMap[Base][]
        : V extends `${infer Base extends keyof BasicDataTypesMap}?`
            ? BasicDataTypesMap[Base]
            : V extends keyof BasicDataTypesMap
                ? BasicDataTypesMap[V]
                : V extends BasicTypeRecord
                    ? FromBasicTypeMap<V>
                    : never;
type ResolveMoreValue<V> =
    V extends `${infer Base extends keyof MoreDataTypesMap}[]`
        ? MoreDataTypesMap[Base][]
        : V extends `${infer Base extends keyof MoreDataTypesMap}?`
            ? MoreDataTypesMap[Base]
            : V extends keyof MoreDataTypesMap
                ? MoreDataTypesMap[V]
                : V extends MoreTypeRecord
                    ? FromMoreTypeMap<V>
                    : never;

type FromBasicTypeMap<T extends BasicTypeRecord> = Prettify<
    {
        -readonly [X in keyof T as T[X] extends `${string}?` ? never : X]: ResolveBasicValue<T[X]>;
    } & {
        -readonly [X in keyof T as T[X] extends `${string}?` ? X : never]?: ResolveBasicValue<T[X]>;
    }
>;
type FromMoreTypeMap<T extends MoreTypeRecord> = Prettify<
    {
        -readonly [X in keyof T as T[X] extends `${string}?` ? never : X]: ResolveMoreValue<T[X]>;
    } & {
        -readonly [X in keyof T as T[X] extends `${string}?` ? X : never]?: ResolveMoreValue<T[X]>;
    }
>;

type SQLFieldType<M extends keyof DataTypesMap> = DataTypes[M] | `${DataTypes[M]}?`;

type ResolveSQLValue<M extends keyof DataTypesMap, V> =
    V extends `${infer Base extends DataTypes[M]}?`
        ? DataTypesMap[M][Base]
        : V extends DataTypes[M]
            ? DataTypesMap[M][V]
            : never;

type FromSchemaMap<
    M extends keyof DataTypesMap,
    T extends Readonly<Record<string, SQLFieldType<M>>>
> = Prettify<
    {
        -readonly [X in keyof T as T[X] extends `${string}?` ? never : X]: ResolveSQLValue<M, T[X]>;
    } & {
        -readonly [X in keyof T as T[X] extends `${string}?` ? X : never]?: ResolveSQLValue<M, T[X]>;
    }
>;

type ResolveTypeMapDef<D extends TypeMapDef> =
    D extends { readonly style: "basic"; readonly map: infer M extends BasicTypeRecord }
        ? FromBasicTypeMap<M>
        : D extends { readonly style: "more"; readonly map: infer M extends MoreTypeRecord } ?
        FromMoreTypeMap<M>
        : {
              [S in keyof DataTypesMap]: D extends {
                  readonly style: S;
                  readonly map: infer M extends Readonly<Record<string, DataTypes[S]>>;
              }
                  ? FromSchemaMap<S, M>
                  : never;
          }[keyof DataTypesMap];

// 1. Check route values homomorphically so both `type` and `interface` work
type IsRoutesSchema<T> = keyof T extends never
    ? false
    : { [K in keyof T]: T[K] extends RouteDef ? true : false }[keyof T] extends true
        ? true
        : false;

type FromRoutesSchema<S> = {
    -readonly [K in keyof S]: S[K] extends readonly [
        infer Pay extends TypeMapDef,
        infer Res extends TypeMapDef
    ]
        ? [ResolveTypeMapDef<Pay>, ResolveTypeMapDef<Res>]
        : S[K] extends TypeMapDef
            ? ResolveTypeMapDef<S[K]>
            : never;
};

// 2. Remove `& AnyMap` so literal keys are preserved
type ResolveRoutes<T extends object> =
    0 extends 1 & T[keyof T]
        ? T
        : IsRoutesSchema<T> extends true
            ? FromRoutesSchema<T>
            : T;

type Url = string | URL;
type Headers = RequestInit | AnyMap;

type FetchResolution = "raw" | "text" | "json" | "buf" | "bytes" | "form" | "blob";
type FetchResult<T> = {
    raw: Response;
    text: string;
    json: T;
    buf: ArrayBuffer;
    bytes: Uint8Array;
    form: FormData;
    blob: Blob;
};
interface FetchBuilder<T, U = Url> {
    __url: U;
    __method: FormalMethod;
    __header: RequestInit;
    __resolve: FetchResolution;
    url(url: U): this;
    method(method: InformalMethod): this;
    header(header: RequestInit): this;
    get(): this;
    post(): this;
    put(): this;
    del(): this;
    head(): this;
    patch(): this;
    opt(): this;
    con(): this;
    trace(): this;
    query(): this;
    raw(): this;
    text(): this;
    json(): this;
    buf(): this;
    bytes(): this;
    form(): this;
    blob(): this;
    send(): Promise<FetchResult<T>[this["__resolve"]]>;
}
interface NetFetchBuilder extends FetchBuilder<any> {}

/**
 * Source for requests through the Fetch API.
 * 
 * Useful for reducing overhead boilerplate and streamlining requests.
 * 
 * @example Using `Net` with a server.
 * ```
 * import { Net } from "@beanthealien/net";
 * // create a Net object with the base URL
 * // pointing to the BeanTheAlien Server
 * const net = new Net("https://beanthealien-server.onrender.com/");
 * // assuming we're logged in on BeanTheAlien.github.io
 * // printing "/getuser" should print the active user
 * // since "/getuser" returns a JSON object, we can use
 * // the json method to get a JSON object returned
 * const user = await net.json("getuser");
 * console.log(user);
 * ```
 */
class Net {
    /**
     * The base URL to use.
     * 
     * @example Pointing the URL to different locations.
     * ```
     * import { Net } from "@beanthealien/net";
     * const net = new Net();
     * // point at BeanTheAlien Server
     * net.url = "https://beanthealien-server.onrender.com/";
     * // ...now point at Cool Math Games
     * net.url = "https://coolmathgames.com/";
     * // ...finally, point at BeanTheAlien
     * net.url = "https://beanthealien.github.io/";
     * ```
     */
    url: string;
    /**
     * The default headers to use.
     * 
     * @example Setting default headers.
     * ```
     * import { Net } from "@beanthealien/net";
     * const net = new Net();
     * // use some default headers
     * net.headers = {
     *  "credentials": "include",
     *  "headers": {
     *      "Content-Type": "application/json"
     *  }
     * };
     * ```
     */
    headers: RequestInit;
    /**
     * Creates a net object.
     * @default url ""
     * @default headers { "credentials": "include", "headers": { "Content-Type": "application/json" } }
     */
    constructor();
    /**
     * Creates a net object with a URL.
     * @param baseURL The URL to use.
     * @default headers { "credentials": "include", "headers": { "Content-Type": "application/json" } }
     */
    constructor(baseURL: Url);
    /**
     * Creates a net object with headers.
     * @param defaultHeaders The headers to use.
     * @default url ""
     */
    constructor(defaultHeaders: Headers);
    /**
     * Creates a net object with a URL and headers.
     * @param baseURL The URL to use.
     * @param defaultHeaders The headers to use.
     */
    constructor(baseURL: Url, defaultHeaders: Headers);
    constructor(urlOrHeader?: Url | Headers, header?: Headers) {
        this.url = "";
        this.headers = {
            "credentials": "include",
            "headers": {
                "Content-Type": "application/json"
            }
        };
        if(urlOrHeader) {
            if(typeof urlOrHeader == "string" || urlOrHeader instanceof URL) {
                this.url = urlOrHeader.toString();
            } else if(this.isRequestInit(urlOrHeader)) {
                this.headers = urlOrHeader;
            }
        }
        if(header) {
            if(this.isRequestInit(header)) {
                this.headers = header;
            }
        }
    }
    isRequestInit(h: AnyMap): h is RequestInit {
        return "method" in h || "headers" in h || "body" in h || "credentials" in h;
    }
    isMethod(m: any): m is InformalMethod {
        return typeof m == "string" && m.toLowerCase() in ["get", "post", "put", "delete"];
    }
    formURL(url: string) {
        return `${this.url}${url}`
    }
    formHeaders(method: FormalMethod, headers?: RequestInit): RequestInit {
        return {
            "method": method,
            ...this.headers,
            ...(headers ?? {})
        }
    }
    /**
     * Sends a GET request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    get(url: Url): Promise<Response>;
    /**
     * Sends a GET request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    get(url: Url, headers: RequestInit): Promise<Response>;
    get(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("GET", headers));
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    post(url: Url): Promise<Response>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    post(url: Url, headers: RequestInit): Promise<Response>;
    post(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("POST", headers));
    }
    /**
     * Sends a PUT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    put(url: Url): Promise<Response>;
    /**
     * Sends a PUT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    put(url: Url, headers: RequestInit): Promise<Response>;
    put(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("PUT", headers));
    }
    /**
     * Sends a DELETE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    del(url: Url): Promise<Response>;
    /**
     * Sends a DELETE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    del(url: Url, headers: RequestInit): Promise<Response>;
    del(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("DELETE", headers));
    }
    /**
     * Sends a HEAD request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    head(url: Url): Promise<Response>;
    /**
     * Sends a HEAD request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    head(url: Url, headers: RequestInit): Promise<Response>;
    head(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("HEAD", headers));
    }
    /**
     * Sends a PATCH request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    patch(url: Url): Promise<Response>;
    /**
     * Sends a PATCH request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    patch(url: Url, headers: RequestInit): Promise<Response>;
    patch(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("PATCH", headers));
    }
    /**
     * Sends a OPTIONS request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    opt(url: Url): Promise<Response>;
    /**
     * Sends a OPTIONS request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    opt(url: Url, headers: RequestInit): Promise<Response>;
    opt(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("OPTIONS", headers));
    }
    /**
     * Sends a CONNECT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    con(url: Url): Promise<Response>;
    /**
     * Sends a CONNECT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    con(url: Url, headers: RequestInit): Promise<Response>;
    con(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("CONNECT", headers));
    }
    /**
     * Sends a TRACE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    trace(url: Url): Promise<Response>;
    /**
     * Sends a TRACE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    trace(url: Url, headers: RequestInit): Promise<Response>;
    trace(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("TRACE", headers));
    }
    /**
     * Sends a QUERY request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    query(url: Url): Promise<Response>;
    /**
     * Sends a QUERY request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    query(url: Url, headers: RequestInit): Promise<Response>;
    query(url: Url, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("QUERY", headers));
    }
    __prepare(arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): [InformalMethod, RequestInit] {
        let method: InformalMethod = "POST"; // Default method
        let options: RequestInit = {};

        // Sort out the arguments
        if(this.isMethod(arg1)) {
            method = arg1;
            if(arg2 && !this.isMethod(arg2)) options = arg2;
        } else if(arg1) {
            options = arg1;
            if(this.isMethod(arg2)) method = arg2;
        }
        return [method, options];
    }
    __send(url: Url, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit) {
        const [method, opts] = this.__prepare(arg1, arg2);
        return fetch(this.formURL(url.toString()), this.formHeaders(method.toString().toUpperCase() as FormalMethod, opts));
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     */
    text(url: Url): Promise<string>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    text(url: Url, headers: RequestInit): Promise<string>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    text(url: Url, method: InformalMethod): Promise<string>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    text(url: Url, headers: RequestInit, method: InformalMethod): Promise<string>;
    async text(url: Url, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<string> {
        return (await this.__send(url, arg1, arg2)).text();
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * 
     * JSON Guard added in v2.2.1.
     * @param url The URL to request.
     */
    json(url: Url): Promise<any>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * 
     * JSON Guard added in v2.2.1.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    json(url: Url, headers: RequestInit): Promise<any>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * 
     * JSON Guard added in v2.2.1.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    json(url: Url, method: InformalMethod): Promise<any>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * 
     * JSON Guard added in v2.2.1.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    json(url: Url, headers: RequestInit, method: InformalMethod): Promise<any>;
    async json(url: Url, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<any> {
        const text = await this.text(url, arg1 as any, arg2 as any);
        if(text.length) return JSON.parse(text);
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     */
    buf(url: Url): Promise<ArrayBuffer>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    buf(url: Url, headers: RequestInit): Promise<ArrayBuffer>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    buf(url: Url, method: InformalMethod): Promise<ArrayBuffer>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    buf(url: Url, headers: RequestInit, method: InformalMethod): Promise<ArrayBuffer>;
    async buf(url: Url, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<ArrayBuffer> {
        return (await this.__send(url, arg1, arg2)).arrayBuffer();
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     */
    formData(url: Url): Promise<FormData>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    formData(url: Url, headers: RequestInit): Promise<FormData>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    formData(url: Url, method: InformalMethod): Promise<FormData>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    formData(url: Url, headers: RequestInit, method: InformalMethod): Promise<FormData>;
    async formData(url: Url, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<FormData> {
        return (await this.__send(url, arg1, arg2)).formData();
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     */
    blob(url: Url): Promise<Blob>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    blob(url: Url, headers: RequestInit): Promise<Blob>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    blob(url: Url, method: InformalMethod): Promise<Blob>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    blob(url: Url, headers: RequestInit, method: InformalMethod): Promise<Blob>;
    async blob(url: string | URL, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<Blob> {
        return (await this.__send(url, arg1, arg2)).blob();
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     */
    bytes(url: Url): Promise<Uint8Array>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    bytes(url: Url, headers: RequestInit): Promise<Uint8Array>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    bytes(url: Url, method: InformalMethod): Promise<Uint8Array>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    bytes(url: Url, headers: RequestInit, method: InformalMethod): Promise<Uint8Array>;
    async bytes(url: Url, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<Uint8Array> {
        return (await this.__send(url, arg1, arg2)).bytes();
    }
    /**
     * Constructs a new, forked `Net` from this `Net`
     * with the URL appending the `urlPart` supplied.
     * @param urlPart The URL-part to append.
     */
    fork(urlPart: Url) {
        return new Net(this.url + urlPart.toString());
    }
    build(): NetFetchBuilder {
        return {
            __url: "",
            __method: "GET",
            __header: {},
            __resolve: "raw",
            url: function(url: Url) {
                this.__url = url;
                return this;
            },
            method: function(method: InformalMethod) {
                this.__method = method.toUpperCase() as FormalMethod;
                return this;
            },
            header: function(header: RequestInit) {
                this.__header = header;
                return this;
            },
            get: function() {
                return this.method("get");
            },
            post: function() {
                return this.method("post");
            },
            put: function() {
                return this.method("put");
            },
            del: function() {
                return this.method("delete");
            },
            head: function() {
                return this.method("head");
            },
            patch: function() {
                return this.method("patch");
            },
            opt: function() {
                return this.method("options");
            },
            con: function() {
                return this.method("connect");
            },
            trace: function() {
                return this.method("trace");
            },
            query: function() {
                return this.method("query");
            },
            raw: function() {
                this.__resolve = "raw";
                return this;
            },
            text: function() {
                this.__resolve = "text";
                return this;
            },
            json: function() {
                this.__resolve = "json";
                return this;
            },
            buf: function() {
                this.__resolve = "buf";
                return this;
            },
            bytes: function() {
                this.__resolve = "bytes";
                return this;
            },
            form: function() {
                this.__resolve = "form";
                return this;
            },
            blob: function() {
                this.__resolve = "blob";
                return this;
            },
            send: async function() {
                const f = await fetch(this.__url, {
                    method: this.__method,
                    ...this.__header
                });
                return this.__resolve == "raw" ? f : await (
                    this.__resolve == "blob" ? f.blob() :
                    this.__resolve == "buf" ? f.arrayBuffer() :
                    this.__resolve == "bytes" ? f.bytes() :
                    this.__resolve == "form" ? f.formData() :
                    this.__resolve == "json" ? f.json() :
                    f.text()
                );
            }
        };
    }
}
type Key<T> = Extract<keyof T, string>;
/**
 * Created as part of the Net API for mapped-out routes.
 * 
 * Useful for when you already have routes setup.
 * 
 * @example Using `NetMap` with a server.
 * ```
 * import { NetMap } from "@beanthealien/net";
 * // define some routes (sourced from BeanTheAlien Server)
 * interface Routes {
 *  getuser: { u: object };
 * }
 * // net object with mappings
 * const net = new NetMap<Routes>("https://beanthealien-server.onrender.com/");
 * // we can now see <"getuser", { u: object }> show up
 * // (promises a result of { u: object } as well)
 * const user = await net.json("getuser");
 * // user is an object
 * console.log(user);
 * ```
 */
class NetMap<R extends AnyMap> extends Net {
    constructor();
    constructor(baseURL: Url | Key<R>);
    constructor(defaultHeaders: RequestInit);
    constructor(baseURL: Url | Key<R>, defaultHeaders: RequestInit);
    constructor(urlOrHeaders?: Url | Key<R> | RequestInit, headers?: RequestInit) {
        super(urlOrHeaders as any, headers as any);
    }
    /**
     * Sends a GET request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    get<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a GET request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    get<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    get<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("GET", headers));
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    post<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    post<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    post<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("POST", headers));
    }
    /**
     * Sends a PUT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    put<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a PUT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    put<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    put<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("PUT", headers));
    }
    /**
     * Sends a DELETE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    del<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a DELETE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    del<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    del<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("DELETE", headers));
    }
    /**
     * Sends a HEAD request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    head<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a HEAD request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    head<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    head<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("HEAD", headers));
    }
    /**
     * Sends a PATCH request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    patch<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a PATCH request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    patch<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    patch<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("PATCH", headers));
    }
    /**
     * Sends a OPTIONS request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    opt<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a OPTIONS request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    opt<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    opt<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("OPTIONS", headers));
    }
    /**
     * Sends a CONNECT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    con<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a CONNECT request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    con<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    con<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("CONNECT", headers));
    }
    /**
     * Sends a TRACE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    trace<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a TRACE request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    trace<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    trace<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("TRACE", headers));
    }
    /**
     * Sends a QUERY request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     */
    query<U extends Key<R>>(url: U): Promise<Response>;
    /**
     * Sends a QUERY request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    query<U extends Key<R>>(url: U, headers: RequestInit): Promise<Response>;
    query<U extends Key<R>>(url: U, headers?: RequestInit) {
        return fetch(this.formURL(url.toString()), this.formHeaders("QUERY", headers));
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     */
    text<U extends Key<R>>(url: U): Promise<string>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    text<U extends Key<R>>(url: U, headers: RequestInit): Promise<string>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    text<U extends Key<R>>(url: U, method: InformalMethod): Promise<string>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's text.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    text<U extends Key<R>>(url: U, headers: RequestInit, method: InformalMethod): Promise<string>;
    async text<U extends Key<R>>(url: U, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<string> {
        return super.text(url as any, arg1 as any, arg2 as any);
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * @param url The URL to request.
     */
    json<U extends Key<R>, O extends R[U]>(url: U): Promise<O>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    json<U extends Key<R>, O extends R[U]>(url: U, headers: RequestInit): Promise<O>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    json<U extends Key<R>, O extends R[U]>(url: U, method: InformalMethod): Promise<O>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's JSON.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    json<U extends Key<R>, O extends R[U]>(url: U, headers: RequestInit, method: InformalMethod): Promise<O>;
    async json<U extends Key<R>, O extends R[U]>(url: U, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<O> {
        return super.json(url as any, arg1 as any, arg2 as any);
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     */
    buf<U extends Key<R>>(url: U): Promise<ArrayBuffer>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    buf<U extends Key<R>>(url: U, headers: RequestInit): Promise<ArrayBuffer>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    buf<U extends Key<R>>(url: U, method: InformalMethod): Promise<ArrayBuffer>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `ArrayBuffer`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    buf<U extends Key<R>>(url: U, headers: RequestInit, method: InformalMethod): Promise<ArrayBuffer>;
    async buf<U extends Key<R>>(url: U, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<ArrayBuffer> {
        return super.buf(url as any, arg1 as any, arg2 as any);
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     */
    formData<U extends Key<R>>(url: U): Promise<FormData>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    formData<U extends Key<R>>(url: U, headers: RequestInit): Promise<FormData>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    formData<U extends Key<R>>(url: U, method: InformalMethod): Promise<FormData>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `FormData`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    formData<U extends Key<R>>(url: U, headers: RequestInit, method: InformalMethod): Promise<FormData>;
    async formData<U extends Key<R>>(url: U, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<FormData> {
        return super.formData(url as any, arg1 as any, arg2 as any);
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     */
    blob<U extends Key<R>>(url: U): Promise<Blob>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    blob<U extends Key<R>>(url: U, headers: RequestInit): Promise<Blob>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    blob<U extends Key<R>>(url: U, method: InformalMethod): Promise<Blob>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Blob`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    blob<U extends Key<R>>(url: U, headers: RequestInit, method: InformalMethod): Promise<Blob>;
    async blob<U extends Key<R>>(url: U, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<Blob> {
        return super.blob(url as any, arg1 as any, arg2 as any);
    }
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     */
    bytes<U extends Key<R>>(url: U): Promise<Uint8Array>;
    /**
     * Sends a POST request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     * @param headers The headers to include.
     */
    bytes<U extends Key<R>>(url: U, headers: RequestInit): Promise<Uint8Array>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     * @param method The method to use (GET/POST).
     */
    bytes<U extends Key<R>>(url: U, method: InformalMethod): Promise<Uint8Array>;
    /**
     * Sends a request to the URL provided.
     * 
     * Uses the syntax `${baseURL}${url}`.
     * 
     * Returns the response's `Uint8Array`.
     * @param url The URL to request.
     * @param headers The headers to include.
     * @param method The method to use (GET/POST).
     */
    bytes<U extends Key<R>>(url: U, headers: RequestInit, method: InformalMethod): Promise<Uint8Array>;
    async bytes<U extends Key<R>>(url: U, arg1?: InformalMethod | RequestInit, arg2?: InformalMethod | RequestInit): Promise<Uint8Array> {
        return super.bytes(url as any, arg1 as any, arg2 as any);
    }
    /**
     * Constructs a new, forked `Net` from this `Net`
     * with the URL appending the `urlPart` supplied.
     * @param urlPart The URL-part to append.
     */
    fork<T extends AnyMap>(urlPart: Url) {
        return new NetMap<T>(this.url + urlPart.toString());
    }
}

type Simple<R> = { [K in keyof R]: R[K] extends any[] ? never : R[K] extends AnyMap ? K : never }[keyof R] & string;
type Tuple<R> = { [K in keyof R]: R[K] extends [any, AnyMap] ? K : never }[keyof R] & string;
type Result<R, K extends keyof R> = R[K] extends [any, infer Res] ? Res : R[K];
type Payload<R, K extends keyof R> = R[K] extends [infer Pay, any] ? Pay : never;
type JsonOptions<R, K extends keyof R> = R[K] extends [infer Pay, any] ? { body: Pay, headers?: RequestInit, method?: InformalMethod } : R[K] extends [infer Pay, any, infer Method] ? { body: Pay, headers?: RequestInit, method: Method } : { headers?: RequestInit, method?: InformalMethod };
/**
 * Created as part of the Net API for mapped-out routes which may or may not contain a required body.
 * 
 * Interfaces used with `AdvancedNetMap` should be `AnyMap` | [any, `RequestInit` | `AnyMap`]
 * 
 * In a tuple, element 0 is the required body, element 1 is the return type.
 * 
 * @example Using `AdvancedNetMap` with a server.
 * ```
 * import { AdvancedNetMap } from "@beanthealien/net";
 * // define some routes (sourced from BeanTheAlien Server)
 * interface Routes {
 *  signup: [{ username: string, email: string, password: string }, { success: boolean, message?: string }];
 * }
 * // net object with mappings
 * const net = new AdvancedNetMap<Routes>("https://beanthealien-server.onrender.com/");
 * // throws an error (property 'username' of type 'number' cannot be assigned to type 'string')
 * const out = net.json("signup", { username: 42, email: "hi", password: "123" });
 * // if username were a string, then we can print the output
 * console.log(out.success); // sample output: true
 * ```
 */
class AdvancedNetMap<const T extends AnyMap | RoutesSchema = AnyMap, R extends AnyMap = ResolveRoutes<T>> extends NetMap<R> {
    constructor(url: Url);
    constructor(url: Url, routes: T);
    constructor(urlOrHeaders?: Url | Key<R>, _?: T) {
        super(urlOrHeaders as any);
    }
    json<K extends Key<R>>(url: K, body: Payload<R, K>): Promise<Result<R, K>>;
    json<K extends Key<R>>(url: K, options: JsonOptions<R, K>): Promise<Result<R, K>>;
    // compatibility overload (matches base class chaos)
    json<K extends Key<R>>(url: K, arg1?: RequestInit | InformalMethod, arg2?: InformalMethod | RequestInit): Promise<Result<R, K>>;
    async json<K extends Key<R>>(url: K, arg1?: any, arg2?: any): Promise<Result<R, K>> {
        // detect "modern" usage
        if(arg1 && typeof arg1 == "object" && !("method" in arg1) && !("headers" in arg1)) {
            // this is your tuple/body case fallback if needed
            return super.json(url as any, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(arg1)
            });
        }
        // detect options object
        if(arg1 && typeof arg1 == "object" && ("body" in arg1 || "headers" in arg1 || "method" in arg1)) {
            const options = arg1;
            const req: RequestInit = {
                headers: {
                    "Content-Type": "application/json",
                    ...(options.headers || {}),
                },
                ...(options.body ? { body: typeof options.body == "string" ? options.body : JSON.stringify(options.body) } : {})
            };
            return super.json(url as any, req);
        }
        // fallback: behave exactly like base class
        return super.json(url as any, arg1, arg2);
    }
    /**
     * Constructs a new, forked `AdvancedNetMap` from this `AdvancedNetMap`
     * with the URL appending the `urlPart` supplied.
     * @param urlPart The URL-part to append.
     * @param routes The routes to be included.
     */
    fork<const U extends AnyMap | RoutesSchema = AnyMap>(urlPart: Url, routes?: U) {
        return new AdvancedNetMap<U>(this.url + urlPart.toString());
    }
}
function defRoutes<const T extends RoutesSchema>(routes: T) {
    return routes;
}
export { Net, NetMap, AdvancedNetMap, defRoutes };