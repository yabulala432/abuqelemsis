const DEFAULT_API_PORT = 3000;
const DEFAULT_API_PATH = "/api";

const getRuntimeHostname = () => {
  if (typeof window === "undefined") return "localhost";
  // If served over file://, hostname can be empty.
  return window.location.hostname || "localhost";
};

const replaceHostPlaceholder = (value: string) => {
  const host = getRuntimeHostname();
  return value
    .replace(/\$\{HOST\}/g, host) // for compatibility if it appears in runtime string
    .replace(/\{HOST\}/g, host) // avoids dotenv ${...} expansion
    .replace(/__HOST__/g, host);
};

export const getApiBaseUrl = () => {
  const raw = import.meta.env.VITE_API_URL as string | undefined;
  const fromEnv = raw?.trim();
  if (fromEnv) {
    const candidate = replaceHostPlaceholder(fromEnv);
    try {
      // Guard against values like "http://:3000/api" which can happen with dotenv expansion.
      // eslint-disable-next-line no-new
      new URL(candidate);
      return candidate;
    } catch {
      // fall through to runtime-derived URL
    }
  }

  if (typeof window === "undefined") {
    return `http://localhost:${DEFAULT_API_PORT}${DEFAULT_API_PATH}`;
  }

  const host = getRuntimeHostname();
  return `${window.location.protocol}//${host}:${DEFAULT_API_PORT}${DEFAULT_API_PATH}`;
};
