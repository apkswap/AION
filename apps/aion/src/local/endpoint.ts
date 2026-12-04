export type EndpointContext = {
  user: { id: string; email: string; name: string; role?: string } | null;
};

export class AionError extends Error {
  code: string;
  userFacingMessage?: string;

  constructor(options: { code: string; message: string; userFacingMessage?: string }) {
    super(options.message);
    this.name = "AionError";
    this.code = options.code;
    this.userFacingMessage = options.userFacingMessage;
  }
}

export type EndpointDefinition = {
  description?: string;
  inputSchema?: { parse(value: unknown): any };
  outputSchema?: unknown;
  execute: (params: { input: any; context: EndpointContext; step?: unknown }) => Promise<any> | any;
};

export function createEndpoint<T extends EndpointDefinition>(definition: T): T {
  return definition;
}
