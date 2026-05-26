module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cabin', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif']
      }
    }
  },
  plugins: [require('daisyui')],
  daisyui: {
    themes: [
      {
        filefinder: {
          primary: '#79a957',
          'primary-content': '#ffffff',
          secondary: '#79a957',
          'secondary-content': '#ffffff',
          accent: '#79a957',
          'accent-content': '#ffffff',
          neutral: '#111827',
          'neutral-content': '#ffffff',
          'base-100': '#ffffff',
          'base-200': '#ffffff',
          'base-300': '#f3f4f6',
          'base-content': '#193d00',
          info: '#3abff8',
          'info-content': '#002b3d',
          success: '#36d399',
          'success-content': '#003321',
          warning: '#fbbd23',
          'warning-content': '#3a2b00',
          error: '#f87272',
          'error-content': '#3a0000'
        }
      }
    ]
  }
}
