declare module "kavenegar" {
  export interface KavenegarSendParams {
    receptor: string;
    message: string;
    sender?: string;
    localid?: string;
  }

  export interface KavenegarEntry {
    messageid: number;
    message: string;
    status: number;
    statustext: string;
    sender: string;
    receptor: string;
    date: number;
    cost: number;
  }

  export type KavenegarCallback = (
    entries: KavenegarEntry[] | string | null,
    status?: number,
    message?: string,
  ) => void;

  export interface KavenegarApiInstance {
    Send(data: KavenegarSendParams, callback: KavenegarCallback): void;
  }

  export function KavenegarApi(options: { apikey: string }): KavenegarApiInstance;
}
