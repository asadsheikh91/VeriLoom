/* Next.js only auto-loads postcss.config.js / .cjs / .json — NOT .mjs (see next/dist/lib/find-config.js). */
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
