import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import rootConfig from "../../eslint.config.mjs";

// Root rules go last so the typescript-eslint parser wins over Next's parser on TS files.
const config = [...nextCoreWebVitals, ...rootConfig];

export default config;
