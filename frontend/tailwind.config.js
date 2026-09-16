/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Deep indigo — trust, institutions, education
        brand: {
          50: "#eef1f8",
          100: "#dbe1f0",
          200: "#b0bede",
          500: "#2c3e6b",
          600: "#1f2e52",
          700: "#182444",
        },
        // Marigold — opportunity, the "setu" (bridge) being crossed
        accent: {
          50: "#fdf4e3",
          100: "#faE6bc",
          400: "#eeab3f",
          500: "#e8a33d",
          600: "#c9852a",
        },
        paper: "#faf8f3",
        ink: "#1c2130",
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
