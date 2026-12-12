/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}', './lib/**/*.{js,jsx}'],
  theme: {
    extend: {
      // The whole site uses ONLY this palette (taken from the Wash House sample design).
      // Lighter/softer versions are made with opacity (for example bg-moss/15), never with new colours.
      colors: {
        cream: '#F6E8DB',        // page background
        paper: '#FAEEE4',        // cards and inputs (the lighter cream panel in the sample)
        olive: '#3A3619',        // headings and text
        moss: '#55592A',         // olive green
        terracotta: '#BC491D',   // main buttons and accents (rust orange)
        coral: '#D0604A',        // red-orange
        peach: '#E4A183',        // soft tile colour
        mustard: '#E2A53F',      // yellow
        lavender: '#CDBDD3',     // purple-grey bands
        plum: '#9D81A9',         // purple dot and wavy line
        cocoa: '#793F1B',        // brown for the top bar: the halfway mix of the sample's rust and dark olive
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'Cambria', 'serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: { soft: '0 6px 24px -10px rgba(58,54,25,0.25)' },
    },
  },
  plugins: [],
};
