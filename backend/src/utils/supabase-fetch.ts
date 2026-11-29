import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

interface CachedDnsEntry {
  address: string;
  expiresAt: number;
}

const DNS_CACHE_TTL_MS = 120_000;
const REQUEST_TIMEOUT_MS = 15_000;
const dnsCache = new Map<string, CachedDnsEntry>();

/**
 * Dedicated IPv4 DNS resolver backed by public anycast resolvers (Cloudflare + Google).
 * Prevents 10s+ `getaddrinfo` timeouts when an ISP router advertises unreachable IPv6
 * nameservers ahead of IPv4 nameservers (causing Node's default `undici` 10s connectTimeout
 * to fail with `TypeError: fetch failed` / `UND_ERR_CONNECT_TIMEOUT`).
 */
const publicIpv4Resolver = new dns.Resolver();
publicIpv4Resolver.setServers(['1.1.1.1', '8.8.8.8', '1.0.0.1', '8.8.4.4']);

function resolveViaPublicDns(hostname: string): Promise<string> {
  return new Promise((resolve, reject) => {
    publicIpv4Resolver.resolve4(hostname, (err, addresses) => {
      if (err || !addresses || addresses.length === 0) {
        reject(err ?? new Error(`No IPv4 record returned for ${hostname}`));
        return;
      }
      resolve(addresses[0]!);
    });
  });
}

function resolveViaOsIpv4(hostname: string): Promise<string> {
  return new Promise((resolve, reject) => {
    dns.lookup(hostname, { family: 4 }, (err, address) => {
      if (err || !address) {
        reject(err ?? new Error(`OS IPv4 lookup failed for ${hostname}`));
        return;
      }
      resolve(address);
    });
  });
}

async function resolveHostnameIpv4(hostname: string): Promise<string> {
  const ipVersion = net.isIP(hostname);
  if (ipVersion === 4 || ipVersion === 6) {
    return hostname;
  }
  if (hostname === 'localhost') {
    return '127.0.0.1';
  }

  const now = Date.now();
  const cached = dnsCache.get(hostname);
  if (cached && cached.expiresAt > now) {
    return cached.address;
  }

  const address = await Promise.any([
    resolveViaOsIpv4(hostname),
    resolveViaPublicDns(hostname),
  ]);

  dnsCache.set(hostname, {
    address,
    expiresAt: now + DNS_CACHE_TTL_MS,
  });

  return address;
}

const fastIpv4Lookup: net.LookupFunction = (hostname, options, callback) => {
  const wantsAll = typeof options === 'object' && options !== null && options.all === true;

  resolveHostnameIpv4(hostname)
    .then((address) => {
      const family = net.isIP(address) || 4;
      if (wantsAll) {
        callback(null, [{ address, family }]);
      } else {
        callback(null, address, family);
      }
    })
    .catch((err: unknown) => {
      const error =
        err instanceof Error ? err : new Error(`DNS resolution failed for ${hostname}`);
      callback(error as NodeJS.ErrnoException, '', 4);
    });
};

const ipv4HttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 32,
  family: 4,
  lookup: fastIpv4Lookup,
});

const ipv4HttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
  maxSockets: 32,
  family: 4,
  lookup: fastIpv4Lookup,
});

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];
type FetchBody = NonNullable<FetchInit>['body'];

async function normalizeBodyBuffer(body: FetchBody | null | undefined): Promise<Buffer | null> {
  if (body === undefined || body === null) {
    return null;
  }
  if (typeof body === 'string') {
    return Buffer.from(body, 'utf-8');
  }
  if (Buffer.isBuffer(body)) {
    return body;
  }
  if (body instanceof URLSearchParams) {
    return Buffer.from(body.toString(), 'utf-8');
  }
  if (body instanceof ArrayBuffer) {
    return Buffer.from(body);
  }
  if (ArrayBuffer.isView(body)) {
    return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    const arr = await body.arrayBuffer();
    return Buffer.from(arr);
  }
  return Buffer.from(String(body), 'utf-8');
}

function executeSingleRequest(
  targetUrl: URL,
  method: string,
  headersRecord: Record<string, string>,
  bodyBuffer: Buffer | null,
  signal?: AbortSignal | null,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'));
      return;
    }

    const isHttps = targetUrl.protocol === 'https:';
    const transport = isHttps ? https : http;
    const outgoingHeaders: Record<string, string> = { ...headersRecord };

    if (bodyBuffer && outgoingHeaders['content-length'] === undefined) {
      outgoingHeaders['content-length'] = String(bodyBuffer.byteLength);
    }

    const req = transport.request(
      targetUrl,
      {
        method,
        headers: outgoingHeaders,
        agent: isHttps ? ipv4HttpsAgent : ipv4HttpAgent,
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        const chunks: Buffer[] = [];

        res.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });

        res.on('end', () => {
          const rawBody = Buffer.concat(chunks);
          const responseHeaders = new Headers();

          for (const [key, value] of Object.entries(res.headers)) {
            if (Array.isArray(value)) {
              for (const item of value) {
                responseHeaders.append(key, item);
              }
            } else if (typeof value === 'string') {
              responseHeaders.set(key, value);
            }
          }

          const status = res.statusCode ?? 500;
          const isNullBodyStatus = status === 204 || status === 205 || status === 304;

          resolve(
            new Response(isNullBodyStatus ? null : rawBody, {
              status,
              statusText: res.statusMessage ?? '',
              headers: responseHeaders,
            }),
          );
        });

        res.on('error', reject);
      },
    );

    const onAbort = () => {
      req.destroy(
        signal?.reason instanceof Error
          ? signal.reason
          : new DOMException('The operation was aborted.', 'AbortError'),
      );
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.on('timeout', () => {
      req.destroy(
        new Error(`Upstream Supabase request timed out after ${REQUEST_TIMEOUT_MS}ms`),
      );
    });

    req.on('error', (err) => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      reject(err);
    });

    req.on('close', () => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    });

    if (bodyBuffer && bodyBuffer.byteLength > 0) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}

/**
 * Drop-in `fetch` implementation for `@supabase/supabase-js` using persistent IPv4 TLS sockets
 * and raced OS + public IPv4 DNS resolution.
 */
export async function resilientSupabaseFetch(
  input: FetchInput,
  init?: FetchInit,
): Promise<Response> {
  const isRequestObject = typeof Request !== 'undefined' && input instanceof Request;
  const targetUrl =
    input instanceof URL
      ? input
      : new URL(isRequestObject ? input.url : String(input));

  const method = (init?.method ?? (isRequestObject ? input.method : 'GET')).toUpperCase();
  const mergedHeaders = new Headers(isRequestObject ? input.headers : undefined);

  if (init?.headers) {
    const incoming = new Headers(init.headers);
    incoming.forEach((value, key) => {
      mergedHeaders.set(key, value);
    });
  }

  const headersRecord: Record<string, string> = {};
  mergedHeaders.forEach((value, key) => {
    headersRecord[key] = value;
  });

  let bodyBuffer: Buffer | null = null;
  if (init?.body !== undefined) {
    bodyBuffer = await normalizeBodyBuffer(init.body);
  } else if (isRequestObject && method !== 'GET' && method !== 'HEAD') {
    const arr = await input.clone().arrayBuffer();
    bodyBuffer = arr.byteLength > 0 ? Buffer.from(arr) : null;
  }

  const signal = init?.signal ?? (isRequestObject ? input.signal : undefined);

  try {
    return await executeSingleRequest(targetUrl, method, headersRecord, bodyBuffer, signal);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    const isTransientSocketError =
      code === 'ECONNRESET' ||
      code === 'EPIPE' ||
      code === 'ETIMEDOUT' ||
      code === 'EAI_AGAIN';

    if (isTransientSocketError && !signal?.aborted) {
      dnsCache.delete(targetUrl.hostname);
      return executeSingleRequest(targetUrl, method, headersRecord, bodyBuffer, signal);
    }

    throw err;
  }
}
