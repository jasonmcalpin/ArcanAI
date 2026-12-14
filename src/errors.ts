import type { ErrorCategory, GenerateResult, PluginFailureEvidence } from './types.js';

/** Safe adapter error. Include protocol codes/status, never raw headers, bodies or credentials. */
export class ProviderError extends Error {
  constructor(readonly code: string, message: string, readonly partial?: PluginFailureEvidence) {
    super(message); this.name='ProviderError';
  }
}
export function errorDetails(code: string, cause?: unknown): Partial<NonNullable<GenerateResult['error']>> {
  const match=/^HTTP_([1-5][0-9]{2})$/.exec(code);
  if(match) {
    const httpStatus=Number(match[1]);
    const category: ErrorCategory=httpStatus===401?'authentication':httpStatus===403?'authorization':
      httpStatus===429?'rate-limit':httpStatus===507||httpStatus===413?'resource':httpStatus===408?'timeout':
      httpStatus===404||httpStatus>=500?'unavailable':'invalid-request';
    // Retryability applies to this HTTP outcome, never authorizes an automatic retry.
    return {category,httpStatus,...([429,502,503,504,529].includes(httpStatus)?{retryable:true}:
      httpStatus<500||[501,505].includes(httpStatus)?{retryable:false}:{})};
  }
  const categories: Record<string,ErrorCategory>={INVALID_STRUCTURED_OUTPUT:'invalid-request',OPTION_CONFLICT:'invalid-request',STRUCTURED_VALIDATOR_UNAVAILABLE:'unsupported',OUTPUT_SCHEMA_UNSUPPORTED:'unsupported',CANCELLED:'cancelled',IDLE_TIMEOUT:'timeout',EXECUTION_TIMEOUT:'timeout',
    UNSUPPORTED_CAPABILITY:'unsupported',UNSUPPORTED_OPTION:'unsupported',UNSUPPORTED_CONTENT:'unsupported',
    UNSUPPORTED_MESSAGE_ROLE:'unsupported',INVALID_OPTIONS:'invalid-request',INVALID_TOOL_HISTORY:'invalid-request',
    INVALID_RESPONSE:'malformed-response',STREAM_INCOMPLETE:'transport',PROVIDER_TRANSPORT_ERROR:'transport',
    CONTEXT_LIMIT:'context-limit',INSTANCE_BUSY:'resource',OUTPUT_LIMIT:'resource',REASONING_LIMIT:'resource',
    TOOL_CALL_LIMIT:'resource',TOOL_ARGUMENT_LIMIT:'resource',PLUGIN_NOT_FOUND:'unavailable',INVALID_USAGE:'malformed-response'};
  // Arbitrary transport errors do not establish whether the remote operation completed.
  return {category:categories[code]??'provider'};
}

/** Known configured credentials are redacted at the adapter boundary, not guessed by core. */
export function sanitizeProviderError(error: unknown, secrets: readonly string[]): Error {
  const redact=(value:string)=>secrets.filter(Boolean).reduce((text,secret)=>text.split(secret).join('[REDACTED]'),value).slice(0,1024);
  const object=error&&typeof error==='object'?error as {code?:unknown;message?:unknown;partial?:PluginFailureEvidence}:{};
  const code=typeof object.code==='string'&&/^[A-Z][A-Z0-9_]{0,63}$/.test(object.code)?object.code:'PROVIDER_TRANSPORT_ERROR';
  // An arbitrary transport exception does not own provider evidence. Prefixes already emitted remain in core.
  return new ProviderError(code,redact(typeof object.message==='string'?object.message:'Provider execution failed'));
}
