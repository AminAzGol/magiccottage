import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import { Logger } from "@nestjs/common";
import { OAUTH_SCOPE_IDS, type OauthScope } from "@magic-cottage/shared";
import { AppModule } from "../src/app.module";
import { OauthService } from "../src/oauth/oauth.service";

function values(name: string) {
  const found: string[] = [];
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] !== `--${name}`) continue;
    const next = args[i + 1];
    if (!next || next.startsWith("--")) found.push("true");
    else {
      found.push(next);
      i += 1;
    }
  }
  return found;
}

function help() {
  console.log(`Register or revoke an OAuth client.

  npx tsx scripts/register-oauth-client.ts --name "Trello Guy" \\
    --redirect "https://assistant.example/oauth/callback" \\
    --scope articles:write --scope products:read --scope products:write

  --public          public client (no secret; PKCE only)
  --revoke <id>     revoke by client_id or internal id
`);
}

async function main() {
  if (process.argv.includes("--help")) {
    help();
    return;
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error", "warn"] });
  const oauth = app.get(OauthService);
  try {
    const revoke = values("revoke")[0];
    if (revoke && revoke !== "true") {
      const client = await oauth.revokeClient(revoke, {});
      if (!client) {
        console.error("Client not found");
        process.exitCode = 1;
        return;
      }
      console.log(`Revoked ${client.clientId} (${client.name})`);
      return;
    }
    const name = values("name")[0];
    const redirectUris = values("redirect").filter((item) => item !== "true");
    const scopes = values("scope").filter((item) => item !== "true");
    if (!name || name === "true" || redirectUris.length === 0 || scopes.length === 0) {
      help();
      process.exitCode = 1;
      return;
    }
    const unknown = scopes.filter((scope) => !OAUTH_SCOPE_IDS.includes(scope as OauthScope));
    if (unknown.length) {
      console.error(`Unknown scope: ${unknown.join(", ")}`);
      console.error(`Allowed: ${OAUTH_SCOPE_IDS.join(" ")}`);
      process.exitCode = 1;
      return;
    }
    const created = await oauth.registerClient(
      {
        name,
        redirectUris,
        scopes: scopes as OauthScope[],
        grantTypes: ["authorization_code", "refresh_token"],
        isConfidential: !values("public").length,
      },
      {},
    );
    console.log(`client_id=${created.clientId}`);
    console.log(created.clientSecret ? `client_secret=${created.clientSecret}` : "client_secret=(public client)");
    console.log("The secret is shown once. Store it now.");
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  Logger.error(error instanceof Error ? error.message : String(error), "register-oauth-client");
  process.exitCode = 1;
});
