// @drop/live/validate — every server message checked against contracts/ws-events.schema.json (ajv, JSON Schema
// 2020-12): in tests and, from F05b, in development builds. Its own entry so ajv and the schema never ship in the
// mini-app's production bundle (entry.test.ts keeps the main entry free of it).
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import schema from "../../../contracts/ws-events.schema.json" with { type: "json" };

/** `null` for a valid server message, else why not (the type, then ajv's errors). */
export type MessageValidator = (message: unknown) => string | null;

// ajv-formats is CommonJS: a bundler hands over the function, Node's ESM loader the module object.
const addFormats = ((addFormatsModule as unknown as { default?: typeof addFormatsModule })
  .default ?? addFormatsModule) as typeof addFormatsModule;

export function createSchemaValidator(): MessageValidator {
  // strictRequired off: the schema's `base` requires `type`, which each message declares (contract request 006).
  const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
  addFormats(ajv);
  ajv.addSchema(schema);
  const validate = ajv.compile({ $ref: `${schema.$id}#/$defs/ServerMessage` });
  return (message) => {
    if (validate(message)) return null;
    const type =
      typeof message === "object" && message !== null && "type" in message
        ? String((message as { type: unknown }).type)
        : typeof message;
    return `${type}: ${ajv.errorsText(validate.errors)}`;
  };
}
