/**
 * Central environment configuration.
 *
 * All `process.env` access for application settings goes through
 * `loadAppConfig()` so values are validated once, in one place, with
 * clear error messages instead of failing later in unrelated code.
 */

export type NodeEnv = "development" | "test" | "production";

/** Firebase Cloud Messaging credentials, or null when push is disabled. */
export interface FirebaseConfig {
  projectId: string;
  clientEmail: string;
  /** PEM private key with real newlines (\n escapes already expanded). */
  privateKey: string;
}

export interface AppConfig {
  nodeEnv: NodeEnv;
  isProduction: boolean;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresIn: string;
  prismaLog: boolean;
  /**
   * Value passed to Nest's `enableCors({ origin })`:
   * - `true`  reflect any origin (local development default, or CORS_ORIGINS=*)
   * - `false` no cross-origin access (production default when unset)
   * - string[] explicit allow-list from CORS_ORIGINS
   */
  corsOrigins: boolean | string[];
  /**
   * Firebase push configuration. `null` means FCM push is disabled and
   * only in-app notifications are delivered (the default until the
   * FIREBASE_* variables are filled in).
   */
  firebase: FirebaseConfig | null;
}

/** Only ever used outside production so local development works out of the box. */
const DEVELOPMENT_JWT_SECRET = "development-only-change-me";

/** Placeholder shipped in .env.example; never acceptable in production. */
const EXAMPLE_JWT_SECRET = "change-this-to-a-long-random-secret";

const DURATION_PATTERN = /^\d+[smhd]$/;

function parseNodeEnv(raw: string | undefined): NodeEnv {
  const value = (raw || "development").trim().toLowerCase();
  if (value === "development" || value === "test" || value === "production") {
    return value;
  }
  throw new Error(
    `NODE_ENV must be "development", "test" or "production", got "${raw}".`,
  );
}

function parsePort(raw: string | undefined): number {
  if (!raw) return 3000;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 1 and 65535, got "${raw}".`,
    );
  }
  return port;
}

function parseDuration(
  name: string,
  raw: string | undefined,
  fallback: string,
): string {
  const value = (raw || fallback).trim();
  if (!DURATION_PATTERN.test(value)) {
    throw new Error(
      `${name} must look like "15m", "7d" or "3600s", got "${raw}".`,
    );
  }
  return value;
}

function parseBoolean(name: string, raw: string | undefined): boolean {
  if (raw === undefined || raw.trim() === "") return false;
  const value = raw.trim().toLowerCase();
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be "true" or "false", got "${raw}".`);
}

function parseJwtSecret(
  raw: string | undefined,
  isProduction: boolean,
): string {
  const secret = raw?.trim();
  if (!isProduction) {
    return secret || DEVELOPMENT_JWT_SECRET;
  }
  if (
    !secret ||
    secret === DEVELOPMENT_JWT_SECRET ||
    secret === EXAMPLE_JWT_SECRET
  ) {
    throw new Error(
      "JWT_SECRET must be set to a long random value when NODE_ENV=production. " +
        "Refusing to start with a missing or placeholder secret.",
    );
  }
  return secret;
}

function parseCorsOrigins(
  raw: string | undefined,
  isProduction: boolean,
): boolean | string[] {
  const value = raw?.trim();
  if (!value) {
    // Local development (Swagger, admin panel, mobile web previews) stays
    // frictionless; production fails closed until origins are allow-listed.
    return !isProduction;
  }
  if (value === "*") return true;
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (!origins.length) return !isProduction;
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error();
      }
    } catch {
      throw new Error(
        `CORS_ORIGINS entries must be http(s) origins like "https://app.example.com", got "${origin}".`,
      );
    }
  }
  return origins;
}

function parseFirebaseConfig(env: NodeJS.ProcessEnv): FirebaseConfig | null {
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim();
  const rawPrivateKey = env.FIREBASE_PRIVATE_KEY?.trim();

  const present = [projectId, clientEmail, rawPrivateKey].filter(Boolean);
  if (present.length === 0) {
    // Push disabled: in-app notifications keep working on their own.
    return null;
  }
  if (present.length !== 3) {
    // A half-filled Firebase config is always a mistake, in every
    // environment: fail loudly at startup instead of silently
    // dropping push notifications later.
    throw new Error(
      "Firebase push is partially configured. Set all of " +
        "FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and " +
        "FIREBASE_PRIVATE_KEY, or leave all three empty to disable push.",
    );
  }

  return {
    projectId: projectId as string,
    clientEmail: clientEmail as string,
    // .env files store the PEM key on one line with literal \n escapes.
    privateKey: (rawPrivateKey as string)
      .replace(/^"|"$/g, "")
      .replace(/\\n/g, "\n"),
  };
}

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = parseNodeEnv(env.NODE_ENV);
  const isProduction = nodeEnv === "production";

  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is required. Copy .env.example to .env and set the PostgreSQL URL.",
    );
  }

  return {
    nodeEnv,
    isProduction,
    port: parsePort(env.PORT),
    databaseUrl,
    jwtSecret: parseJwtSecret(env.JWT_SECRET, isProduction),
    jwtAccessExpiresIn: parseDuration(
      "JWT_ACCESS_EXPIRES_IN",
      env.JWT_ACCESS_EXPIRES_IN,
      "15m",
    ),
    jwtRefreshExpiresIn: parseDuration(
      "JWT_REFRESH_EXPIRES_IN",
      env.JWT_REFRESH_EXPIRES_IN,
      "7d",
    ),
    prismaLog: parseBoolean("PRISMA_LOG", env.PRISMA_LOG),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGINS, isProduction),
    firebase: parseFirebaseConfig(env),
  };
}
