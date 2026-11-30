export function discordCallbackUrl(request: Request) {
  const url = new URL(request.url);
  const configuredOrigin = process.env.DISCORD_ORIGIN;
  if (configuredOrigin) return new URL("/auth/discord/callback", configuredOrigin).href;
  const host = request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto");
  if (host) {
    const [hostname, port] = host.split(":");
    url.hostname = hostname;
    url.port = port ?? "";
  }
  if (protocol === "http" || protocol === "https") url.protocol = protocol;
  return new URL("/auth/discord/callback", url).href;
}
