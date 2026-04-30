import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bg: '#070707',
        surface: '#0f0f0f',
        border: '#1c1c1c',
        text: '#ede8df',
        muted: '#6e6a64',
        accent: '#d4a96a',
      },
    },
  },
  plugins: [],
}

export default config
