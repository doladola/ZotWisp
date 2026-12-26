// SPDX-License-Identifier: GPL-3.0-or-later
import js from "@eslint/js";
import globals from "globals";

const sourceFiles = ["src/**/*.js", "scripts/**/*.mjs"];
const macroSourceFiles = ["src/shared/**/*.js", "src/macro/**/*.js"];

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "coverage/**",
      ".local/**",
      ".artifacts/**",
      "package-lock.json",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-console": "off",
      "no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          caughtErrors: "all",
        },
      ],
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
    },
  },
  {
    files: macroSourceFiles,
    languageOptions: {
      globals: {
        ...globals.es2021,
      },
    },
    rules: {
      "no-var": "off",
      "prefer-const": "off",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Network access is forbidden in the plugin runtime." },
        { name: "XMLHttpRequest", message: "Network access is forbidden in the plugin runtime." },
        { name: "WebSocket", message: "Network access is forbidden in the plugin runtime." },
        {
          name: "ActiveXObject",
          message: "ActiveX automation is forbidden in the plugin runtime.",
        },
        {
          name: "CreateObject",
          message: "External COM automation is forbidden in the plugin runtime.",
        },
        { name: "navigator", message: "The plugin runtime must not depend on browser globals." },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Dynamic import is forbidden in the plugin runtime.",
        },
        {
          selector: "AwaitExpression",
          message:
            "Keep macro source synchronous; async/await is not supported by the build target.",
        },
        {
          selector: "YieldExpression",
          message: "Generators are not supported by the macro build target.",
        },
        {
          selector: "ClassDeclaration, ClassExpression",
          message: "Keep macro source ES5-simple; avoid classes.",
        },
        {
          selector: "SpreadElement, RestElement",
          message: "Avoid spread/rest in macro source to keep ES5 lowering trivial.",
        },
        {
          selector: "ChainExpression",
          message: "Avoid optional chaining in macro source.",
        },
        {
          selector: "AssignmentExpression[operator='??='], LogicalExpression[operator='??']",
          message: "Avoid nullish coalescing in macro source.",
        },
      ],
    },
  },
  {
    files: sourceFiles,
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Build and runtime code must not access the network." },
        { name: "XMLHttpRequest", message: "Build and runtime code must not access the network." },
        { name: "WebSocket", message: "Build and runtime code must not access the network." },
      ],
    },
  },
  {
    files: ["src/macro/jsa-host.js"],
    languageOptions: {
      globals: {
        Application: "readonly",
        Shell: "readonly",
        alert: "readonly",
        FileSystem: "readonly",
        ffi: "readonly",
        FFI: "readonly",
      },
    },
  },
];
