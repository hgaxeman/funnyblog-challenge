import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "pentest/.next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    // Static HTML5 UP reference template (not app code).
    "template/**",
  ]),
]);

export default eslintConfig;
