import type { CodegenConfig } from "@graphql-codegen/cli";

// 購買 API の schema.graphql から、画面のクエリに型を付ける。
const config: CodegenConfig = {
  schema: "../api/schema.graphql",
  documents: ["app/**/*.{ts,tsx}", "!app/gql/**/*"],
  generates: {
    "app/gql/": {
      preset: "client",
      config: { enumsAsTypes: false, useTypeImports: true },
      presetConfig: { fragmentMasking: false },
    },
  },
};

export default config;
