import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#171717",
        muted: "#77736d",
        paper: "#f7f6f3",
        accent: "#c79a58",
        "accent-dark": "#9f7438"
      },
      boxShadow: {
        soft: "0 12px 40px rgba(28, 25, 23, 0.06)"
      }
    }
  },
  plugins: []
};

export default config;
