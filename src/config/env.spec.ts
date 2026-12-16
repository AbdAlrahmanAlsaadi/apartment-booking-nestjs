import { loadAppConfig } from "./env";

const baseEnv = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db?schema=public",
};

describe("loadAppConfig", () => {
  it("applies development defaults", () => {
    const config = loadAppConfig({ ...baseEnv });
    expect(config.nodeEnv).toBe("development");
    expect(config.port).toBe(3000);
    expect(config.jwtAccessExpiresIn).toBe("15m");
    expect(config.corsOrigins).toBe(true);
  });

  it("requires DATABASE_URL", () => {
    expect(() => loadAppConfig({})).toThrow(/DATABASE_URL is required/);
  });

  it("refuses a missing or placeholder JWT_SECRET in production", () => {
    expect(() => loadAppConfig({ ...baseEnv, NODE_ENV: "production" })).toThrow(
      /JWT_SECRET/,
    );
    expect(() =>
      loadAppConfig({
        ...baseEnv,
        NODE_ENV: "production",
        JWT_SECRET: "change-this-to-a-long-random-secret",
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it("fails closed on CORS in production until origins are allow-listed", () => {
    const config = loadAppConfig({
      ...baseEnv,
      NODE_ENV: "production",
      JWT_SECRET: "a-real-production-secret-value",
    });
    expect(config.corsOrigins).toBe(false);
  });

  it("parses an explicit CORS allow-list", () => {
    const config = loadAppConfig({
      ...baseEnv,
      CORS_ORIGINS: "https://app.example.com, http://localhost:5173",
    });
    expect(config.corsOrigins).toEqual([
      "https://app.example.com",
      "http://localhost:5173",
    ]);
  });

  it("disables Firebase push when no FIREBASE_* vars are set", () => {
    expect(loadAppConfig({ ...baseEnv }).firebase).toBeNull();
    expect(
      loadAppConfig({
        ...baseEnv,
        FIREBASE_PROJECT_ID: "",
        FIREBASE_CLIENT_EMAIL: "",
        FIREBASE_PRIVATE_KEY: "",
      }).firebase,
    ).toBeNull();
  });

  it("parses a complete Firebase config and expands key newlines", () => {
    const config = loadAppConfig({
      ...baseEnv,
      FIREBASE_PROJECT_ID: "demo-project",
      FIREBASE_CLIENT_EMAIL:
        "firebase-adminsdk@demo-project.iam.gserviceaccount.com",
      FIREBASE_PRIVATE_KEY:
        "-----BEGIN PRIVATE KEY-----\\ndemo\\n-----END PRIVATE KEY-----\\n",
    });
    expect(config.firebase).toEqual({
      projectId: "demo-project",
      clientEmail: "firebase-adminsdk@demo-project.iam.gserviceaccount.com",
      privateKey:
        "-----BEGIN PRIVATE KEY-----\ndemo\n-----END PRIVATE KEY-----\n",
    });
  });

  it("rejects a partially configured Firebase group", () => {
    expect(() =>
      loadAppConfig({ ...baseEnv, FIREBASE_PROJECT_ID: "demo-project" }),
    ).toThrow(/partially configured/);
    expect(() =>
      loadAppConfig({
        ...baseEnv,
        NODE_ENV: "production",
        JWT_SECRET: "a-long-random-production-secret-value",
        FIREBASE_PROJECT_ID: "demo-project",
        FIREBASE_CLIENT_EMAIL: "a@b.iam.gserviceaccount.com",
      }),
    ).toThrow(/partially configured/);
  });

  it("rejects invalid PORT and token durations", () => {
    expect(() => loadAppConfig({ ...baseEnv, PORT: "abc" })).toThrow(/PORT/);
    expect(() =>
      loadAppConfig({ ...baseEnv, JWT_ACCESS_EXPIRES_IN: "soon" }),
    ).toThrow(/JWT_ACCESS_EXPIRES_IN/);
  });
});
