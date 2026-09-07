import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Inject, Injectable, OnModuleInit } from "@nestjs/common";
import { renderTemplate, type SmsLookupTokens } from "./lookup-tokens";
import { SMS_TEMPLATES, type SmsTemplateKey } from "./sms.constants";
import { SMS_SENDER, type SmsSender } from "./sms-sender";

export type LoadedSmsTemplate = {
  key: string;
  name: string;
  text: string;
};

@Injectable()
export class SmsTemplatesService implements OnModuleInit {
  private readonly templates = new Map<string, LoadedSmsTemplate>();

  constructor(@Inject(SMS_SENDER) private readonly sender: SmsSender) {}

  async onModuleInit() {
    this.loadFromDisk();
    for (const key of Object.values(SMS_TEMPLATES)) this.require(key);
    try {
      await this.sender.ensureTemplates([...this.templates.values()].map(({ name, text }) => ({ name, text })));
    } catch {
      // Local templates still send; Kavenegar lookup can wait until the next boot.
    }
  }

  require(key: SmsTemplateKey | string) {
    const template = this.templates.get(key);
    if (!template) throw new Error(`SMS template "${key}" was not loaded`);
    return template;
  }

  render(key: SmsTemplateKey | string, tokens: SmsLookupTokens) {
    return renderTemplate(this.require(key).text, tokens);
  }

  private loadFromDisk() {
    const dir = this.resolveDir();
    this.templates.clear();
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".txt")).sort()) {
      const parsed = parseTemplateFile(file, readFileSync(join(dir, file), "utf8"));
      this.templates.set(parsed.key, parsed);
    }
  }

  private resolveDir() {
    const candidates = [join(__dirname, "templates"), join(process.cwd(), "src/sms/templates")];
    const dir = candidates.find((path) => existsSync(path));
    if (!dir) throw new Error("SMS templates folder was not found");
    return dir;
  }
}

function parseTemplateFile(filename: string, raw: string): LoadedSmsTemplate {
  const body = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trimEnd();
  const parts = body.split("\n---\n");
  if (parts.length < 2) {
    throw new Error(`${filename} must start with "name: TemplateName" then a --- line`);
  }
  const name = parts[0].match(/^name:\s*([A-Za-z][A-Za-z0-9]*)\s*$/m)?.[1];
  if (!name) throw new Error(`${filename} needs an English template name without spaces or _`);
  const text = parts.slice(1).join("\n---\n").trim();
  if (!text.includes("%token")) throw new Error(`${filename} must include %token`);
  return { key: filename.replace(/\.txt$/i, ""), name, text };
}
