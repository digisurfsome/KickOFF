/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as ai from "../ai.js";
import type * as auth from "../auth.js";
import type * as authGate from "../authGate.js";
import type * as documents from "../documents.js";
import type * as email from "../email.js";
import type * as github from "../github.js";
import type * as githubTokens from "../githubTokens.js";
import type * as http from "../http.js";
import type * as intake from "../intake.js";
import type * as lib_seedContent from "../lib/seedContent.js";
import type * as lib_steps from "../lib/steps.js";
import type * as lib_templates from "../lib/templates.js";
import type * as lib_validation from "../lib/validation.js";
import type * as operator from "../operator.js";
import type * as operatorSettings from "../operatorSettings.js";
import type * as password from "../password.js";
import type * as projectLinks from "../projectLinks.js";
import type * as projectNotes from "../projectNotes.js";
import type * as projects from "../projects.js";
import type * as provisionHttp from "../provisionHttp.js";
import type * as provisioning from "../provisioning.js";
import type * as seed from "../seed.js";
import type * as standardText from "../standardText.js";
import type * as stepProgress from "../stepProgress.js";
import type * as testSupport from "../testSupport.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  ai: typeof ai;
  auth: typeof auth;
  authGate: typeof authGate;
  documents: typeof documents;
  email: typeof email;
  github: typeof github;
  githubTokens: typeof githubTokens;
  http: typeof http;
  intake: typeof intake;
  "lib/seedContent": typeof lib_seedContent;
  "lib/steps": typeof lib_steps;
  "lib/templates": typeof lib_templates;
  "lib/validation": typeof lib_validation;
  operator: typeof operator;
  operatorSettings: typeof operatorSettings;
  password: typeof password;
  projectLinks: typeof projectLinks;
  projectNotes: typeof projectNotes;
  projects: typeof projects;
  provisionHttp: typeof provisionHttp;
  provisioning: typeof provisioning;
  seed: typeof seed;
  standardText: typeof standardText;
  stepProgress: typeof stepProgress;
  testSupport: typeof testSupport;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
