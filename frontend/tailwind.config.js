/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    theme: {
        extend: {
            colors: {
                // Futuristic dark theme colors
                background: 'hsl(222, 47%, 5%)',
                foreground: 'hsl(210, 40%, 98%)',
                card: {
                    DEFAULT: 'hsl(222, 47%, 8%)',
                    foreground: 'hsl(210, 40%, 98%)',
                },
                popover: {
                    DEFAULT: 'hsl(222, 47%, 8%)',
                    foreground: 'hsl(210, 40%, 98%)',
                },
                primary: {
                    DEFAULT: 'hsl(186, 100%, 50%)',
                    foreground: 'hsl(222, 47%, 5%)',
                },
                secondary: {
                    DEFAULT: 'hsl(280, 100%, 60%)',
                    foreground: 'hsl(210, 40%, 98%)',
                },
                muted: {
                    DEFAULT: 'hsl(215, 25%, 15%)',
                    foreground: 'hsl(215, 20%, 65%)',
                },
                accent: {
                    DEFAULT: 'hsl(142, 76%, 45%)',
                    foreground: 'hsl(210, 40%, 98%)',
                },
                destructive: {
                    DEFAULT: 'hsl(0, 84%, 60%)',
                    foreground: 'hsl(210, 40%, 98%)',
                },
                border: 'hsl(215, 25%, 20%)',
                input: 'hsl(215, 25%, 20%)',
                ring: 'hsl(186, 100%, 50%)',
                // Neon glow colors
                neon: {
                    cyan: '#22d3ee',
                    purple: '#a855f7',
                    green: '#22c55e',
                    pink: '#ec4899',
                    orange: '#f97316',
                },
            },
            borderRadius: {
                lg: '0.75rem',
                md: '0.5rem',
                sm: '0.25rem',
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
            },
            boxShadow: {
                glow: '0 0 20px rgba(34, 211, 238, 0.3)',
                'glow-lg': '0 0 40px rgba(34, 211, 238, 0.4)',
                'glow-purple': '0 0 20px rgba(168, 85, 247, 0.3)',
                'glow-green': '0 0 20px rgba(34, 197, 94, 0.3)',
                glass: '0 8px 32px 0 rgba(0, 0, 0, 0.36)',
            },
            backgroundImage: {
                'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
                'glass-gradient': 'linear-gradient(135deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05))',
            },
            backdropBlur: {
                xs: '2px',
            },
            animation: {
                'glow-pulse': 'glow-pulse 2s ease-in-out infinite',
                'float': 'float 3s ease-in-out infinite',
                'slide-up': 'slide-up 0.3s ease-out',
                'slide-down': 'slide-down 0.3s ease-out',
                'fade-in': 'fade-in 0.3s ease-out',
            },
            keyframes: {
                'glow-pulse': {
                    '0%, 100%': { boxShadow: '0 0 20px rgba(34, 211, 238, 0.3)' },
                    '50%': { boxShadow: '0 0 40px rgba(34, 211, 238, 0.6)' },
                },
                'float': {
                    '0%, 100%': { transform: 'translateY(0)' },
                    '50%': { transform: 'translateY(-10px)' },
                },
                'slide-up': {
                    '0%': { transform: 'translateY(10px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' },
                },
                'slide-down': {
                    '0%': { transform: 'translateY(-10px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' },
                },
                'fade-in': {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
            },
        },
    },
    plugins: [],
};
