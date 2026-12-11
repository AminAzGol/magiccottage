export class OauthProtocolError extends Error {
  constructor(
    readonly error: string,
    readonly description: string,
    readonly status: number,
  ) {
    super(description);
  }
}

export class RefreshReuseError extends Error {
  constructor() {
    super("refresh token reuse");
  }
}
