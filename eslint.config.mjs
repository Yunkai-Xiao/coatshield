import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Marketing and template pages must stay light and server-only: no AI models, no storage.
  {
    files: ["src/components/marketing/**", "src/content/**", "src/lib/seo/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@tensorflow/*",
                "@tensorflow-models/*",
                "@/lib/vision-breed-detector",
                "@/lib/ai-provider",
                "@/lib/store",
              ],
              message: "Marketing and template pages must not load AI models or server storage",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
