import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TOROB_WEBHOOK_URL } from "./torob.constants";
import { TorobService } from "./torob.service";

@Injectable()
export class TorobWebhookService {
  private readonly logger = new Logger(TorobWebhookService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly torob: TorobService,
  ) {}

  private token() {
    return this.config.get<string>("TOROB_WEBHOOK_TOKEN")?.trim() || "";
  }

  /** Fire-and-forget notify by product id; never throws to callers. */
  notifyProducts(productIds: string[]) {
    const unique = [...new Set(productIds.filter(Boolean))];
    if (!unique.length || !this.token()) return;
    void this.torob
      .webhookItems(unique)
      .then((items) => this.sendItems(items))
      .catch((error) => {
        this.logger.warn(`Torob webhook failed: ${error instanceof Error ? error.message : String(error)}`);
      });
  }

  /** Fire-and-forget notify with explicit URLs (e.g. after delete). */
  notifyItems(items: { page_unique: string; page_url: string }[]) {
    if (!items.length || !this.token()) return;
    void this.sendItems(items).catch((error) => {
      this.logger.warn(`Torob webhook failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  private async sendItems(items: { page_unique: string; page_url: string }[]) {
    if (!items.length) return;

    for (let i = 0; i < items.length; i += 100) {
      const batch = items.slice(i, i + 100);
      const res = await fetch(TOROB_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${this.token()}`,
        },
        body: JSON.stringify({ items: batch }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${text.slice(0, 200)}`);
      }
    }
  }
}
