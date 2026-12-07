import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// 前のテストで描いた画面を消す。
afterEach(() => cleanup());
